import test from "node:test";
import assert from "node:assert/strict";
import { classifyDbError, classifyDbStatus, DbUnavailableError, isDbUnavailable } from "../lib/db-errors";
import { dbBlock, dbUsage, lastDbObservation, noteDbResponse, noteDbThrow, recordDbQuery, resetDbMonitor } from "../lib/db-monitor";
import { memoShared, noteTableWrite, resetSharedMemo, writtenTables } from "../lib/shared-memo";
import { PROBE_FAIL_TTL_MS, PROBE_OK_TTL_MS, reuseProbe } from "../lib/health-probe";

/* 4 Aralık 2026 — Neon kotası doldu (her istek HTTP 402). Sınıflama,
   kesici, sorgu sayacı, paylaşılan okuma notu ve sağlık yoklamasının
   yeniden kullanımı. */

const MIN = 60_000;

function quiet<T>(run: () => T): T {
  const error = console.error;
  const warn = console.warn;
  console.error = () => {};
  console.warn = () => {};
  try {
    return run();
  } finally {
    console.error = error;
    console.warn = warn;
  }
}

/* ---- Sınıflama ---- */

test("Neon 402 is quota, through Drizzle's cause chain", () => {
  const neon = new Error('Server error (HTTP status 402): {"message":"Your account or project has exceeded the compute time quota."}');
  const drizzle = Object.assign(new Error("Failed query: select 1"), { cause: neon });
  assert.equal(classifyDbError(neon), "quota");
  assert.equal(classifyDbError(drizzle), "quota");
  assert.equal(isDbUnavailable(drizzle), true);
});

test("network, timeout and 5xx are unavailable; SQL errors are not", () => {
  const network = Object.assign(new Error("Error connecting to database: TypeError: fetch failed"), {
    sourceError: new TypeError("fetch failed"),
  });
  assert.equal(classifyDbError(network), "connection");
  const timeout = Object.assign(new Error("Error connecting to database: TimeoutError"), {
    sourceError: Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }),
  });
  assert.equal(classifyDbError(timeout), "timeout");
  assert.equal(classifyDbError(new Error("Server error (HTTP status 503): compute unavailable")), "connection");
  const missing = Object.assign(new Error('relation "telegram_posts" does not exist'), { code: "42P01" });
  assert.equal(classifyDbError(missing), "error");
  assert.equal(isDbUnavailable(missing), false);
  /* Değer içinde geçen 402 kota sayılmaz. */
  assert.equal(classifyDbError(new Error("invalid input syntax for type integer: \"402x\"")), "error");
  assert.equal(classifyDbError(null), null);
});

test("breaker's own error keeps its kind, also when Neon wraps it", () => {
  const own = new DbUnavailableError("quota");
  assert.equal(classifyDbError(own), "quota");
  const wrapped = Object.assign(new Error(`Error connecting to database: ${own}`), { sourceError: own });
  assert.equal(classifyDbError(Object.assign(new Error("Failed query"), { cause: wrapped })), "quota");
});

test("HTTP status classes", () => {
  assert.equal(classifyDbStatus(200), null);
  assert.equal(classifyDbStatus(400), null);
  assert.equal(classifyDbStatus(402), "quota");
  assert.equal(classifyDbStatus(504), "timeout");
  assert.equal(classifyDbStatus(503), "connection");
});

/* ---- Kesici ---- */

test("402 opens the breaker for 10 minutes, a success closes it", () => {
  const t0 = Date.UTC(2026, 11, 4, 9, 40);
  resetDbMonitor(t0);
  quiet(() => noteDbResponse(402, t0));
  assert.deepEqual(dbBlock(t0 + MIN), { kind: "quota", until: t0 + 10 * MIN });
  assert.equal(dbBlock(t0 + 10 * MIN), null);
  quiet(() => noteDbResponse(200, t0 + 11 * MIN));
  assert.equal(dbBlock(t0 + 11 * MIN), null);
  assert.deepEqual(lastDbObservation(t0 + 11 * MIN), { ok: true, at: t0 + 11 * MIN });
});

test("connection failure blocks 30 s; a SQL error (400) does not block", () => {
  const t0 = Date.UTC(2026, 11, 4, 10);
  resetDbMonitor(t0);
  quiet(() => noteDbThrow(new TypeError("fetch failed"), t0));
  assert.equal(dbBlock(t0 + 29_000)?.kind, "connection");
  assert.equal(dbBlock(t0 + 30_000), null);
  noteDbResponse(400, t0 + 31_000);
  assert.equal(dbBlock(t0 + 31_000), null);
});

test("breaker logs on state change and at most hourly while failing", () => {
  const t0 = Date.UTC(2026, 11, 4, 10);
  resetDbMonitor(t0);
  const lines: string[] = [];
  const error = console.error;
  console.error = (line: string) => lines.push(line);
  try {
    for (let minute = 0; minute < 120; minute += 5) noteDbResponse(402, t0 + minute * MIN);
  } finally {
    console.error = error;
  }
  assert.equal(lines.length, 2);
  assert.match(lines[0], /quota/);
});

/* ---- Sayaç ---- */

test("counter: queries per hour, wakes after 5 idle minutes, awake time", () => {
  const t0 = Date.UTC(2026, 11, 4, 0);
  resetDbMonitor(t0);
  /* Eski alarm taraması: beş dakikada bir, iki sorgu — işlem birimi hiç uyumaz. */
  quiet(() => {
    for (let minute = 0; minute < 60; minute += 5) {
      recordDbQuery(t0 + minute * MIN);
      recordDbQuery(t0 + minute * MIN + 200);
    }
  });
  let usage = dbUsage(t0 + 59 * MIN);
  assert.equal(usage.last24h.queries, 24);
  assert.equal(usage.last24h.wakes, 1, "5 dakikadan kısa aralık uyandırma sayılmaz");
  assert.ok(usage.last24h.awakeMinutes >= 59, String(usage.last24h.awakeMinutes));
  /* Yeni hâl: iki seyrek okuma, araları uzun — her biri bir uyanma, ~5 dk. */
  resetDbMonitor(t0);
  recordDbQuery(t0);
  recordDbQuery(t0 + 30 * MIN);
  usage = dbUsage(t0 + 59 * MIN);
  assert.equal(usage.last24h.wakes, 2);
  assert.equal(usage.last24h.awakeMinutes, 10);
  assert.equal(usage.hours.length, 1);
});

test("counter warns once per hour over the threshold", () => {
  const t0 = Date.UTC(2026, 11, 4, 3);
  resetDbMonitor(t0);
  process.env.DB_QUERY_WARN_PER_HOUR = "10";
  const lines: string[] = [];
  const warn = console.warn;
  console.warn = (line: string) => lines.push(line);
  try {
    for (let i = 0; i < 30; i++) recordDbQuery(t0 + i * 1000);
  } finally {
    console.warn = warn;
    delete process.env.DB_QUERY_WARN_PER_HOUR;
  }
  assert.equal(lines.filter((line) => line.includes("bu saat")).length, 1);
});

/* ---- Paylaşılan okuma notu ---- */

test("write SQL names its table (single and batch bodies)", () => {
  assert.deepEqual(writtenTables(JSON.stringify({ query: 'insert into "price_alerts" ("id") values ($1)', params: [] })), ["price_alerts"]);
  assert.deepEqual(writtenTables(JSON.stringify({ query: 'update "stories" set "title" = $1', params: [] })), ["stories"]);
  assert.deepEqual(
    writtenTables(JSON.stringify({ queries: [{ query: 'delete from "percent_alerts" where 1', params: [] }, { query: "select 1", params: [] }] })),
    ["percent_alerts"],
  );
  assert.deepEqual(writtenTables(JSON.stringify({ query: 'select * from "stories"', params: [] })), []);
  assert.deepEqual(writtenTables(undefined), []);
});

test("memo serves until a write to its table, then reloads", async () => {
  resetSharedMemo();
  let loads = 0;
  const load = async () => [{ id: ++loads, at: new Date(0) }];
  const opts = { ttlMs: 60 * MIN, tables: ["price_alerts"] };
  const first = await memoShared("k", opts, load);
  const second = await memoShared("k", opts, load);
  assert.equal(loads, 1);
  assert.ok(second[0].at instanceof Date, "Date korunur");
  assert.notEqual(first, second, "dizi sığ kopya");
  noteTableWrite("stories");
  await memoShared("k", opts, load);
  assert.equal(loads, 1, "başka tabloya yazma notu düşürmez");
  noteTableWrite("price_alerts");
  const third = await memoShared("k", opts, load);
  assert.equal(loads, 2);
  assert.equal(third[0].id, 2);
});

test("memo expires after ttl and shares an in-flight load", async () => {
  resetSharedMemo();
  let now = 0;
  let loads = 0;
  const opts = { ttlMs: MIN, tables: ["t"], now: () => now };
  const load = async () => ++loads;
  const [a, b] = await Promise.all([memoShared("x", opts, load), memoShared("x", opts, load)]);
  assert.equal(a, 1);
  assert.equal(b, 1);
  now = MIN + 1;
  assert.equal(await memoShared("x", opts, load), 2);
});

test("a write during the load does not freeze the old rows", async () => {
  resetSharedMemo();
  let loads = 0;
  const opts = { ttlMs: 60 * MIN, tables: ["t"] };
  await memoShared("w", opts, async () => {
    loads += 1;
    noteTableWrite("t");
    return "eski";
  });
  assert.equal(await memoShared("w", opts, async () => (loads += 1, "yeni")), "yeni");
  assert.equal(loads, 2);
});

test("errors are not memoised; outage serves the last good value", async () => {
  resetSharedMemo();
  let now = 0;
  const opts = { ttlMs: MIN, tables: ["t"], now: () => now };
  await assert.rejects(memoShared("e", opts, async () => { throw new Error("syntax"); }));
  assert.equal(await memoShared("e", opts, async () => "iyi"), "iyi");
  now = 2 * MIN;
  const quota = new DbUnavailableError("quota");
  assert.equal(await memoShared("e", opts, async () => { throw quota; }), "iyi", "kota: eski değer");
  await assert.rejects(memoShared("e", opts, async () => { throw new Error("syntax"); }), /syntax/);
  resetSharedMemo();
  await assert.rejects(memoShared("e", opts, async () => { throw quota; }), "elde değer yoksa hata");
});

test("keep: only empty results are memoised (alarm retry list)", async () => {
  resetSharedMemo();
  let rows: number[] = [1];
  let loads = 0;
  const opts = { ttlMs: 60 * MIN, tables: ["price_alert_state"], keep: (found: number[]) => found.length === 0 };
  const load = async () => (loads += 1, rows);
  await memoShared("r", opts, load);
  await memoShared("r", opts, load);
  assert.equal(loads, 2, "dolu sonuç her tur taze");
  rows = [];
  await memoShared("r", opts, load);
  await memoShared("r", opts, load);
  assert.equal(loads, 3, "boş sonuç notlanır");
  noteTableWrite("price_alert_state");
  await memoShared("r", opts, load);
  assert.equal(loads, 4);
});

/* ---- Sağlık yoklaması ---- */

test("health probe reuses the newest observation or cached probe", () => {
  const now = Date.UTC(2026, 11, 4, 10);
  assert.equal(reuseProbe(now, null, null, false), null, "hiçbir şey yok: canlı yokla");
  assert.deepEqual(reuseProbe(now, { ok: true, at: now - 30_000 }, null, false), { ok: true, latencyMs: null, source: "observed", ageSec: 30 });
  assert.equal(reuseProbe(now, { ok: true, at: now - PROBE_OK_TTL_MS }, null, false), null, "başarı 10 dk geçerli");
  const cachedOk = { result: { ok: true as const, latencyMs: 40 }, at: now - 5 * MIN };
  assert.deepEqual(reuseProbe(now, null, cachedOk, false), { ok: true, latencyMs: 40, source: "cache", ageSec: 300 });
  /* Daha yeni hata eski başarıyı yener. */
  assert.deepEqual(reuseProbe(now, { ok: false, kind: "quota", at: now - 10_000 }, cachedOk, false), {
    ok: false,
    reason: "quota",
    source: "observed",
    ageSec: 10,
  });
  /* Hata 60 sn geçerli; kesici açıksa süresi boyunca. */
  const oldFail = { ok: false as const, kind: "quota" as const, at: now - PROBE_FAIL_TTL_MS - 1 };
  assert.equal(reuseProbe(now, oldFail, null, false), null);
  assert.equal(reuseProbe(now, oldFail, null, true)?.ok, false);
});
