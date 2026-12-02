import test from "node:test";
import assert from "node:assert/strict";
import { advisorInput, advisorPrice, checkAdvisor, monthlyMeasures, REFERENCE_WEIGHTS } from "../lib/portfolio-advisor-model";
import { planLevels, scanRows, type ScanHoldingInput } from "../lib/portfolio-scan-model";

/** Portföy danışmanı — saf hesap (lib/portfolio-advisor-model.ts). */

const holding = (symbol: string, closes: number[], quantity = 10): ScanHoldingInput => ({
  symbol,
  name: symbol,
  sector: null,
  quantity,
  cost: quantity * 100,
  bars: closes.map((close) => ({ close, high: close, low: close })),
  earnings: null,
  technical: null,
  news: [],
});
/* 23 kapanış: 22. eskiden (21 seans önce) sona. */
const series = (start: number, end: number) => [...Array.from({ length: 22 }, () => start), end];

test("aylık: ağırlıklı 21 seans getirisi, SPY karşılaştırması, katkı sırası", () => {
  const rows = scanRows([holding("A", series(100, 110), 30), holding("B", series(100, 90), 10)]);
  const m = monthlyMeasures(rows, series(100, 102));
  assert.ok(m.portfolio !== null && m.sp500 !== null);
  assert.equal(Math.round(m.sp500 * 10) / 10, 2);
  /* A 3.300 (%78,6), B 900 (%21,4): +10 × .786 − 10 × .214 */
  assert.ok(Math.abs(m.portfolio - (10 * (3300 / 4200) - 10 * (900 / 4200))) < 1e-9);
  assert.deepEqual(m.contributions.map((c) => c.symbol), ["A", "B"]);
  assert.ok(m.contributions[1]!.points < 0);
});

test("aylık: 21 seans yoksa SPY getirisi yok", () => {
  const rows = scanRows([holding("A", series(100, 110))]);
  assert.equal(monthlyMeasures(rows, [100, 101]).sp500, null);
});

test("girdide başvuru ağırlıkları var; model yalnız onları yazabilir", () => {
  const rows = scanRows([holding("A", series(100, 110))]);
  const input = advisorInput("daily", rows, null, null, "tr", "11 Kasım Çarşamba");
  const parsed = JSON.parse(input);
  assert.equal(parsed.referenceWeights.length, REFERENCE_WEIGHTS.length);
  const base = { summary: "Özet.", actions: [], risks: [], outlook: "", followUps: [] };
  assert.equal(checkAdvisor({ ...base, headline: "A'yı %25'e indir" }, input, ["A"]).ok, true);
  assert.equal(checkAdvisor({ ...base, headline: "A'yı %23'e indir" }, input, ["A"]).ok, false);
});

test("denetim: bilinmeyen sembol düşer, boş eylem atılır, en çok 5 eylem", () => {
  const rows = scanRows([holding("A", series(100, 110))]);
  const input = advisorInput("daily", rows, null, null, "tr", "x");
  const action = (symbol: string | null, title = "Başlık") => ({ kind: "trim" as const, symbol, title, detail: "Ayrıntı.", level: null });
  const out = {
    headline: "Başlık",
    summary: "Özet.",
    actions: [action("a"), action("ZZZ"), action(null, ""), action(null), action(null), action(null), action(null)],
    risks: [],
    outlook: "",
    followUps: ["A'yı %25'e indirsem ne olur?", "A'yı %23'e indirsem?", "A'yı %25'e indirsem ne olur?"],
  };
  const checked = checkAdvisor(out, input, ["A"]);
  assert.equal(checked.ok, true);
  if (checked.ok) {
    assert.equal(checked.text.actions.length, 5);
    assert.equal(checked.text.actions[0]!.symbol, "A");
    assert.equal(checked.text.actions[1]!.symbol, null);
    /* Takip soruları: girdide olmayan sayı (23) ve tekrar düşer. */
    assert.deepEqual(checked.text.followUps, ["A'yı %25'e indirsem ne olur?"]);
  }
});

test("somut seviye (2 Aralık 2026): girdide son kapanış ve seçilebilir seviyeler; eylem yalnız kendi listesinden seçer", () => {
  const withLevels: ScanHoldingInput = {
    ...holding("A", series(100, 110)),
    levels: { stop: 95, entryLow: 102, entryHigh: 104, targets: [120], supports: [98], resistances: [115] },
  };
  const rows = scanRows([withLevels, holding("B", series(50, 55))]);
  const input = advisorInput("daily", rows, null, null, "tr", "x");
  const parsed = JSON.parse(input);
  const a = parsed.positions.find((p: { symbol: string }) => p.symbol === "A");
  assert.ok(a.lastClose.startsWith("110"));
  assert.ok(a.allowedLevels.some((l: { level: string; kind: string }) => l.kind === "target" && l.level.startsWith("120")));
  const price = advisorPrice("tr");
  const levels = new Map(rows.map((r) => [r.symbol, planLevels(r, price)]));
  const target = levels.get("A")!.find((l) => l.source === "target")!.label;
  const bLabel = levels.get("B")![0]!.label;
  const out = {
    headline: "Başlık",
    summary: "Özet.",
    actions: [
      { kind: "trim" as const, symbol: "A", title: "Kâr Al", detail: `A'da ${target} seviyesinde kâr al.`, level: target },
      { kind: "trim" as const, symbol: "A", title: "Yanlış Seviye", detail: "Ayrıntı.", level: bLabel },
      { kind: "add" as const, symbol: "A", title: "Uydurma", detail: "Ayrıntı.", level: "123,45 $" },
    ],
    risks: [],
    outlook: "",
    followUps: [],
  };
  const checked = checkAdvisor(out, input, ["A", "B"], "tr", levels);
  assert.equal(checked.ok, true);
  if (checked.ok) {
    assert.deepEqual(checked.text.actions[0]!.level, { label: target, kind: "target" });
    assert.equal(checked.text.actions[1]!.level, null, "başka hissenin seviyesi düşer");
    assert.equal(checked.text.actions[2]!.level, null, "listede olmayan seviye düşer");
  }
});

test("sayı denetiminden düşen not eksik sayıları döner (kendini düzeltme notu için)", () => {
  const rows = scanRows([holding("A", series(100, 110))]);
  const input = advisorInput("daily", rows, null, null, "tr", "x");
  const checked = checkAdvisor({ headline: "A'yı 137 $'dan sat", summary: "Özet.", actions: [], risks: [], outlook: "", followUps: [] }, input, ["A"]);
  assert.equal(checked.ok, false);
  if (!checked.ok) assert.deepEqual(checked.missing, ["137"]);
});
