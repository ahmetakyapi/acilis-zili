import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { driverFor, isWriteSql, neonBodySql, poolSettings, readOnlyMode } from "../lib/db-driver";
import { classifyDbError, DbReadOnlyError, isDbReadOnly, isDbUnavailable } from "../lib/db-errors";
import { dbBlock, noteDbResult, resetDbMonitor } from "../lib/db-monitor";
import { writtenTablesOfSql } from "../lib/shared-memo";

/* 4 Aralık 2026 — ana veritabanı VPS'te yerel Postgres, Neon yedek. Sürücü
   seçimi, pg hata sınıflaması, salt okunur kip ve `runBatch`in Postgres
   yolu (sahte havuzla: BEGIN → deyimler → COMMIT, düşen deyimde ROLLBACK). */

const URL = "postgres://acilis:x@127.0.0.1:5432/acilis";
process.env.DATABASE_URL = URL;

function quiet<T>(run: () => T): T {
  const error = console.error;
  console.error = () => {};
  try {
    return run();
  } finally {
    console.error = error;
  }
}

/* ---- Sürücü seçimi ---- */

test("neon.tech hosts use the HTTP driver; everything else node-postgres", () => {
  assert.equal(driverFor("postgresql://u:p@ep-cool-name-123.eu-central-1.aws.neon.tech/neondb?sslmode=require"), "neon-http");
  assert.equal(driverFor("postgresql://u:p@ep-x-pooler.neon.tech/db"), "neon-http");
  /* Ölçüm aracının sahte Neon'u (.claude/skills/olcum/SKILL.md) HTTP yolunda kalmalı. */
  assert.equal(driverFor("postgres://u:p@ep-x.mockdb.test/db"), "neon-http");
  assert.equal(driverFor(URL), "pg");
  assert.equal(driverFor("postgres://u:p@localhost/db"), "pg");
  /* Ana bilgisayar adı neon.tech İLE BİTMELİ — alt dizgesi yetmez. */
  assert.equal(driverFor("postgres://u:p@neon.tech.example.com/db"), "pg");
  assert.equal(driverFor("postgres://u:p@notneon.tech/db"), "pg");
  assert.equal(driverFor("çözülemez adres"), "pg");
});

test("pool settings are small and bounded", () => {
  const base = poolSettings({});
  assert.equal(base.max, 6);
  assert.equal(base.statement_timeout, 25_000);
  assert.ok(base.idleTimeoutMillis > 0 && base.connectionTimeoutMillis > 0);
  assert.equal(poolSettings({ DB_POOL_MAX: "3" }).max, 3);
  assert.equal(poolSettings({ DB_POOL_MAX: "500" }).max, 20);
  assert.equal(poolSettings({ DB_POOL_MAX: "-1" }).max, 6);
});

/* ---- Salt okunur kip ---- */

test("write detection covers DML, CTE inserts, upserts and row locks", () => {
  for (const text of [
    'insert into "news" ("id") values ($1)',
    'update "users" set "role" = $1 where "id" = $2',
    'delete from "password_resets" where "user_id" = $1',
    "with yeni as (insert into users (username) values ($1) returning id) select id from yeni",
    'select "id" from "portfolio_sales" where "sale_id" = $1 for update',
    "select pg_advisory_xact_lock(hashtext($1))",
    "create table x ()",
    "truncate news",
  ]) {
    assert.equal(isWriteSql(text), true, text);
  }
  for (const text of ["select 1", 'select "updated_at" from "stories"', "begin", "commit", "rollback", 'select count(*) from "users"']) {
    assert.equal(isWriteSql(text), false, text);
  }
});

test("neon body parsing reads single and batched queries", () => {
  assert.deepEqual(neonBodySql(JSON.stringify({ query: "select 1", params: [] })), ["select 1"]);
  assert.deepEqual(neonBodySql(JSON.stringify({ queries: [{ query: "begin" }, { query: "insert into a values (1)" }] })), ["begin", "insert into a values (1)"]);
  assert.deepEqual(neonBodySql("değil json"), []);
  assert.deepEqual(neonBodySql(undefined), []);
});

test("read-only flag accepts common truthy spellings", () => {
  assert.equal(readOnlyMode({ DB_READ_ONLY: "1" }), true);
  assert.equal(readOnlyMode({ DB_READ_ONLY: "true" }), true);
  assert.equal(readOnlyMode({ DB_READ_ONLY: "0" }), false);
  assert.equal(readOnlyMode({}), false);
});

test("plain SQL write tables mirror the Neon body pattern", () => {
  assert.deepEqual(writtenTablesOfSql('insert into "news" ("id") values ($1)'), ["news"]);
  assert.deepEqual(writtenTablesOfSql('update "Quotes_Cache" set x = 1'), ["quotes_cache"]);
  assert.deepEqual(writtenTablesOfSql("delete from stories where id = $1"), ["stories"]);
  assert.deepEqual(writtenTablesOfSql("select * from news"), []);
});

/* ---- pg hata sınıflaması ---- */

test("node-postgres errors: network and SQLSTATE classes", () => {
  const refused = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), { code: "ECONNREFUSED" });
  assert.equal(classifyDbError(refused), "connection");
  assert.equal(classifyDbError(Object.assign(new Error("Failed query"), { cause: refused })), "connection");
  assert.equal(classifyDbError(Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014" })), "timeout");
  assert.equal(classifyDbError(new Error("timeout exceeded when trying to connect")), "timeout");
  assert.equal(classifyDbError(new Error("Connection terminated unexpectedly")), "connection");
  assert.equal(classifyDbError(Object.assign(new Error("terminating connection due to administrator command"), { code: "57P01" })), "connection");
  assert.equal(classifyDbError(Object.assign(new Error("sorry, too many clients already"), { code: "53300" })), "connection");
  /* Sorgu hataları veritabanının ayakta olduğunu gösterir. */
  assert.equal(classifyDbError(Object.assign(new Error("duplicate key value"), { code: "23505" })), "error");
  assert.equal(classifyDbError(Object.assign(new Error("division by zero"), { code: "22012" })), "error");
  assert.equal(isDbUnavailable(Object.assign(new Error("x"), { code: "42P01" })), false);
});

test("read-only rejection is a query error, never opens the breaker", () => {
  resetDbMonitor(0);
  const rejected = new DbReadOnlyError();
  assert.equal(classifyDbError(rejected), "error");
  assert.equal(isDbReadOnly(Object.assign(new Error("Failed query"), { cause: rejected })), true);
  noteDbResult(rejected, 1000);
  assert.equal(dbBlock(1001), null);
});

test("pg results drive the breaker: connection error opens, success closes", () => {
  resetDbMonitor(0);
  quiet(() => noteDbResult(Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }), 1000));
  assert.equal(dbBlock(1001)?.kind, "connection");
  assert.equal(dbBlock(1000 + 31_000), null);
  quiet(() => noteDbResult(null, 40_000));
  assert.equal(dbBlock(40_001), null);
  noteDbResult(Object.assign(new Error("duplicate"), { code: "23505" }), 50_000);
  assert.equal(dbBlock(50_001), null);
});

/* ---- runBatch: Postgres yolu, sahte havuz ---- */

type Call = { text: string; client: number };

/* Drizzle'ın `instanceof Pool` denetimi adı "Pool" içeren kurucuyu da kabul ediyor. */
class FakePool {
  calls: Call[] = [];
  failOn: string | null = null;
  private next = 0;
  on() {
    return this;
  }
  private run(text: string, client: number) {
    this.calls.push({ text, client });
    if (this.failOn && text.includes(this.failOn)) {
      return Promise.reject(Object.assign(new Error("division by zero"), { code: "22012" }));
    }
    return Promise.resolve({ rows: [{ text }], rowCount: 1, fields: [], command: "SELECT" });
  }
  query(config: string | { text: string }) {
    return this.run(typeof config === "string" ? config : config.text, 0);
  }
  connect() {
    const id = ++this.next;
    return Promise.resolve({
      query: (config: string | { text: string }) => this.run(typeof config === "string" ? config : config.text, id),
      release: () => {},
    });
  }
}

/* Tek havuz: `db` bağlantıyı ilk kullanımda kurup tutar (süreç başına bir havuz, lib/db.ts). */
let fake: FakePool | null = null;

async function withFakePool<T>(run: (pool: FakePool) => Promise<T>): Promise<T> {
  if (!fake) {
    const { monitorPoolForTest } = await import("../lib/db");
    fake = new FakePool();
    (globalThis as { __azPgPool?: unknown }).__azPgPool = { url: URL, pool: monitorPoolForTest(fake as never) };
  }
  fake.calls = [];
  fake.failOn = null;
  return run(fake);
}

test("runBatch on Postgres: one transaction on one client, results in order", async () => {
  resetDbMonitor();
  await withFakePool(async (pool) => {
    const { runStatements, dbDriver } = await import("../lib/db");
    assert.equal(dbDriver(), "pg");
    const results = (await runStatements([sql`select 1 as a`, sql`select 2 as b`])) as { rows: { text: string }[] }[];
    assert.deepEqual(
      pool.calls.map((c) => c.text),
      ["begin", "select 1 as a", "select 2 as b", "commit"],
    );
    assert.equal(new Set(pool.calls.map((c) => c.client)).size, 1, "hepsi aynı bağlantıda");
    assert.ok(pool.calls[0]!.client > 0, "havuzdan alınmış işlem bağlantısı");
    assert.equal(results.length, 2);
    assert.equal(results[1]!.rows[0]!.text, "select 2 as b");
  });
});

test("runBatch on Postgres: a failing guard rolls everything back and surfaces the SQLSTATE", async () => {
  resetDbMonitor();
  await withFakePool(async (pool) => {
    const { runStatements } = await import("../lib/db");
    pool.failOn = "1 / 0";
    await assert.rejects(runStatements([sql`delete from a`, sql`select 1 / 0`, sql`insert into b values (1)`]), (error: unknown) => {
      let current = error as { code?: string; cause?: unknown } | undefined;
      for (let i = 0; i < 4 && current; i++) {
        if (current.code === "22012") return true;
        current = current.cause as typeof current;
      }
      return false;
    });
    assert.deepEqual(
      pool.calls.map((c) => c.text),
      ["begin", "delete from a", "select 1 / 0", "rollback"],
    );
    /* Sorgu hatası kesiciyi açmaz. */
    assert.equal(dbBlock(), null);
  });
});

test("read-only mode rejects writes before they reach Postgres, reads pass", async () => {
  resetDbMonitor();
  await withFakePool(async (pool) => {
    const { db } = await import("../lib/db");
    process.env.DB_READ_ONLY = "1";
    try {
      await assert.rejects(db.execute(sql`delete from news where id = 1`), (error: unknown) => isDbReadOnly(error));
      await db.execute(sql`select 1`);
      assert.deepEqual(pool.calls.map((c) => c.text), ["select 1"]);
    } finally {
      delete process.env.DB_READ_ONLY;
    }
  });
});

test("open breaker: the pool is not touched at all", async () => {
  resetDbMonitor();
  await withFakePool(async (pool) => {
    const { db, runStatements } = await import("../lib/db");
    quiet(() => noteDbResult(Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" })));
    await assert.rejects(db.execute(sql`select 1`), (error: unknown) => classifyDbError(error) === "connection");
    await assert.rejects(runStatements([sql`select 1`]), (error: unknown) => classifyDbError(error) === "connection");
    assert.deepEqual(pool.calls, []);
    resetDbMonitor();
  });
});
