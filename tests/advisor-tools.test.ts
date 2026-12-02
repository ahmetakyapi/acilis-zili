import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { chartSummary, concentrationWhatIf, createToolbox, MAX_TOOL_CALLS, TOOL_SCHEMAS, trendOf, type ToolSpec } from "../lib/advisor-tools";
import { ungroundedNumbers } from "../lib/ai-grounding";
import { finalText, runToolLoop, type LoopMessage, type LoopResponse } from "../lib/ai-tool-loop";
import { decidePortfolioAnswer, OWNER_MAX_PARAGRAPHS } from "../lib/portfolio-question-core";

/**
 * Danışmanın araçları (lib/advisor-tools.ts) ve araç döngüsü
 * (lib/ai-tool-loop.ts). Canlı model yok: `send` sahte modeldir.
 */

const echo: ToolSpec<{ symbol: string }> = {
  name: "teknik_analiz",
  description: "test",
  schema: TOOL_SCHEMAS.symbol,
  run: async ({ symbol }) => ({ symbol, stop: "164,50 $" }),
};
const broken: ToolSpec<Record<string, never>> = { name: "bozuk", description: "test", schema: TOOL_SCHEMAS.none as never, run: async () => Promise.reject(new Error("x")) };
const box = (max?: number) => createToolbox([echo, broken] as unknown as ToolSpec<never>[], { maxCalls: max });

test("tanımlar: JSON şeması nesne, $schema yok", () => {
  const defs = box().definitions;
  assert.deepEqual(defs.map((d) => d.name), ["teknik_analiz", "bozuk"]);
  assert.equal(defs[0]!.input_schema.type, "object");
  assert.ok("properties" in defs[0]!.input_schema);
  assert.ok(!("$schema" in defs[0]!.input_schema));
});

test("dağıtıcı: doğrular, büyük harfe çevirir, çıktıyı izinli metne kaydeder", async () => {
  const b = box();
  const ok = await b.dispatch("teknik_analiz", { symbol: "nvda" });
  assert.equal(ok.isError, false);
  assert.match(ok.content, /"NVDA"/);
  assert.deepEqual(b.outputs, [ok.content]);
  const bad = await b.dispatch("teknik_analiz", { symbol: "<script>" });
  assert.equal(bad.isError, true);
  const unknown = await b.dispatch("yok", {});
  assert.equal(unknown.isError, true);
  const failed = await b.dispatch("bozuk", {});
  assert.equal(failed.isError, true);
  assert.equal(b.outputs.length, 1, "hatalı çağrının çıktısı izinli metne girmez");
  assert.deepEqual(b.calls.map((c) => c.ok), [true, false, false]);
});

test("çağrı sınırı: yanıt başına en çok altı araç", async () => {
  assert.equal(MAX_TOOL_CALLS, 6);
  const b = box(2);
  await b.dispatch("teknik_analiz", { symbol: "A" });
  await b.dispatch("teknik_analiz", { symbol: "B" });
  const third = await b.dispatch("teknik_analiz", { symbol: "C" });
  assert.equal(third.isError, true);
  assert.match(third.content, /sınır/);
  assert.equal(b.outputs.length, 2);
});

test("bütçe ve değişiklik şemaları", () => {
  assert.equal(TOOL_SCHEMAS.budget.safeParse({ budget_usd: 39000, symbols: ["nvda", "mu"] }).success, true);
  assert.equal(TOOL_SCHEMAS.budget.safeParse({ budget_usd: -1, symbols: ["NVDA"] }).success, false);
  assert.equal(TOOL_SCHEMAS.budget.safeParse({ budget_usd: 1, symbols: [] }).success, false);
  assert.equal(TOOL_SCHEMAS.changes.safeParse({ changes: [{ symbol: "MU", amount_usd: -5000 }] }).success, true);
  assert.equal(TOOL_SCHEMAS.symbols.safeParse({ symbols: Array.from({ length: 9 }, () => "A") }).success, false);
  assert.ok(z.toJSONSchema(TOOL_SCHEMAS.budget, { io: "input" }));
});

test("grafik özeti: trend, ortalamaya uzaklık, 52 haftalık konum, biçimli sayılar", () => {
  const closes = Array.from({ length: 260 }, (_, i) => 100 + i * 0.5);
  const s = chartSummary(
    {
      symbol: "NVDA",
      session: "2026-12-01",
      closes,
      snapshot: { sma20: 224, sma50: 216, sma200: 180, rsi14: 72.4, macd: { macd: 1, signal: 0.5, histogram: 0.5, crossSessions: 3 }, atr14: 4.5, avgVolume20: 1000, lastVolume: 1500, high52: 230, low52: 110, pivots: null, cross: { kind: "golden", sessions: 12 }, swingHighs: [230], swingLows: [210, 200] },
    },
    "tr",
  );
  assert.equal(s.trend, "yükseliş");
  assert.equal(s.rsi14?.zone, "aşırı alım");
  assert.ok(String(s.lastClose).startsWith("229,50"));
  assert.equal(s.week52.positionInRange, "%100");
  assert.equal(s.volume?.lastVsAverage20, "%150");
  assert.equal(s.chartLevels.supportsBelow.length, 2);
  assert.equal(trendOf(90, 100, 110), "down");
  assert.equal(trendOf(105, 100, 110), "mixed");
  assert.equal(trendOf(105, null, 110), null);
});

test("yoğunlaşma: alım ve satım önce/sonra, satış sıfırın altına inmez", () => {
  const holdings = [
    { symbol: "SNDK", value: 50000, sector: "Teknoloji" },
    { symbol: "MU", value: 30000, sector: "Teknoloji" },
    { symbol: "KO", value: 20000, sector: "Temel Tüketim" },
  ];
  const r = concentrationWhatIf(holdings, [{ symbol: "SNDK", amountUsd: -25000 }, { symbol: "XOM", amountUsd: 25000, sector: "Enerji" }], "tr");
  assert.equal(r.before?.largest, "SNDK %50,0");
  assert.equal(r.after?.largest, "MU %30,0");
  assert.deepEqual(r.symbols.map((x) => x.weightAfter), ["%25,0", "%25,0"]);
  assert.ok(r.sectors.some((x) => x.sector === "Enerji" && x.weightBefore === "%0,0"));
  const all = concentrationWhatIf(holdings, [{ symbol: "KO", amountUsd: -999999 }], "tr");
  assert.equal(all.after?.positionCount, 2);
});

/* ---- Döngü ---- */

const toolUse = (id: string, name: string, input: unknown): LoopResponse => ({ stop_reason: "tool_use", content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "tool_use", id, name, input }] });
const done = (text: string): LoopResponse => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });

function scripted(replies: LoopResponse[]) {
  const seen: (readonly LoopMessage[])[] = [];
  let i = 0;
  return { seen, send: async (messages: readonly LoopMessage[]) => (seen.push([...messages]), replies[i++] ?? done("{}")) };
}

test("döngü: araç turu → son yanıt; asistan içeriği değişmeden geri gider", async () => {
  const b = box();
  const model = scripted([toolUse("t1", "teknik_analiz", { symbol: "NVDA" }), done('{"ok":true}')]);
  const r = await runToolLoop({ messages: [{ role: "user", content: "soru" }], send: model.send, dispatch: b.dispatch });
  assert.equal(r.rounds, 2);
  assert.equal(r.toolCalls, 1);
  assert.equal(finalText(r.final), '{"ok":true}');
  const second = model.seen[1]!;
  assert.equal(second.length, 3);
  assert.equal((second[1]!.content as { type: string }[])[0]!.type, "thinking", "düşünme bloğu korunur");
  const results = second[2]!.content as { type: string; tool_use_id: string; content: string }[];
  assert.equal(results[0]!.tool_use_id, "t1");
  assert.match(results[0]!.content, /164,50/);
});

test("döngü: paralel çağrıların sonuçları tek okur mesajında", async () => {
  const b = box();
  const both: LoopResponse = { stop_reason: "tool_use", content: [{ type: "tool_use", id: "a", name: "teknik_analiz", input: { symbol: "A" } }, { type: "tool_use", id: "b", name: "teknik_analiz", input: { symbol: "B" } }] };
  const model = scripted([both, done("{}")]);
  await runToolLoop({ messages: [{ role: "user", content: "q" }], send: model.send, dispatch: b.dispatch });
  const results = model.seen[1]![2]!.content as { tool_use_id: string }[];
  assert.deepEqual(results.map((x) => x.tool_use_id), ["a", "b"]);
});

test("döngü: tur sınırı — son şans turunda araç çalışmaz, model yine isterse çıktı yok", async () => {
  const b = box();
  const always = Array.from({ length: 10 }, (_, i) => toolUse(`t${i}`, "teknik_analiz", { symbol: "A" }));
  const r = await runToolLoop({ messages: [{ role: "user", content: "q" }], send: scripted(always).send, dispatch: b.dispatch, maxRounds: 3 });
  assert.equal(r.final, null);
  assert.equal(r.rounds, 3);
  assert.equal(r.toolCalls, 1, "üçüncü turdan önceki tur 'son şans': araç çalışmadı");
});

test("döngü: süre dolunca araç çalışmaz, sınır notuyla son tur", async () => {
  const b = box();
  const model = scripted([toolUse("t1", "teknik_analiz", { symbol: "A" }), done("{}")]);
  const r = await runToolLoop({ messages: [{ role: "user", content: "q" }], send: model.send, dispatch: b.dispatch, deadline: 0, now: () => 1, limitMessage: "sınır" });
  assert.equal(r.toolCalls, 0);
  assert.equal(finalText(r.final), "{}");
  const result = (model.seen[1]![2]!.content as { content: string; is_error: boolean }[])[0]!;
  assert.equal(result.is_error, true);
  assert.match(result.content, /sınır/);
});

test("izinli sayılar: araç çıktısındaki seviye yanıtta yazılabilir, araçsız yazılamaz", async () => {
  const b = box();
  const input = JSON.stringify({ portfolio: { weight: "%31,2" } });
  const answer = { verdict: "answered" as const, paragraphs: ["**NVDA'yı kademeli al:** ilk kademe şimdi, zarar kes 164,50 $ altında."], measures: [], partial: false, followUps: [] };
  const before = decidePortfolioAnswer(answer, input, "tr", { adviceAllowed: true, maxParagraphs: OWNER_MAX_PARAGRAPHS });
  assert.equal(before.kind, "rejected");
  await b.dispatch("teknik_analiz", { symbol: "NVDA" });
  const allowed = `${input}\n${b.outputs.join("\n")}`;
  assert.deepEqual(ungroundedNumbers(answer.paragraphs[0]!, allowed), []);
  assert.equal(decidePortfolioAnswer(answer, allowed, "tr", { adviceAllowed: true, maxParagraphs: OWNER_MAX_PARAGRAPHS }).kind, "answered");
});
