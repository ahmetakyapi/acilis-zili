import test from "node:test";
import assert from "node:assert/strict";
import { SYMBOL_ALIASES } from "../db/seed/aliases";
import { ungroundedNumbers } from "../lib/ai-grounding";
import {
  allocate,
  formatAllocation,
  formatBudget,
  levelsBelow,
  parseAmountToken,
  parseBudget,
  resolveSymbols,
  roundedSplit,
  stagesFor,
  type Candidate,
} from "../lib/portfolio-question-budget";
import type { PlanLevel } from "../lib/portfolio-scan-model";

/* Sahibin 2 Aralık 2026 sorusu — "doğrulanamadı" iki kez düşen cümle. */
const OWNER_QUESTION =
  "39k dolar ile bu portföye ne ekleyebilirim sence nvidia spacex tesla micron eklemeyi düşünüyorum kademeli olarak hangilerini kaç aralığından anlamak lazım";

test("bütçe: sahibin sorusu ve yaygın yazımlar", () => {
  assert.deepEqual(parseBudget(OWNER_QUESTION), { amount: 39000, currency: "USD", source: "39k dolar" });
  assert.equal(parseBudget("39 bin ile ne alırım")?.amount, 39000);
  assert.equal(parseBudget("39.000 $ bütçem var")?.amount, 39000);
  assert.equal(parseBudget("I have $39,000 to invest")?.amount, 39000);
  assert.equal(parseBudget("39000 dolarlık alım")?.amount, 39000);
  assert.equal(parseBudget("1,5 milyon dolar")?.amount, 1_500_000);
  assert.equal(parseBudget("with 1.5 million")?.amount, 1_500_000);
  assert.equal(parseBudget("39,5k ile")?.amount, 39_500);
  assert.equal(parseBudget("USD 12,000")?.amount, 12_000);
});

test("bütçe: TL işareti para birimini değiştirir", () => {
  assert.deepEqual(parseBudget("500 bin TL ile ne eklerim"), { amount: 500_000, currency: "TRY", source: "500 bin TL" });
  assert.equal(parseBudget("₺250.000 var")?.currency, "TRY");
  assert.equal(parseBudget("100k ile, lira olarak")?.currency, "TRY");
});

test("bütçe: para işareti yoksa sayı bütçe değildir", () => {
  assert.equal(parseBudget("2026'da NVDA'yı %10 eklesem"), null);
  assert.equal(parseBudget("3 kademede almak istiyorum"), null);
  assert.equal(parseBudget("MU'yu %25'e indirsem"), null);
  assert.equal(parseBudget("2 mu 3 mü"), null);
});

test("bütçe: birden çok tutar varsa en büyüğü", () => {
  assert.equal(parseBudget("39k ile, her birine 5k olacak şekilde")?.amount, 39_000);
});

test("tutar dizisi: binlik ve ondalık ayraç", () => {
  assert.equal(parseAmountToken("39.000"), 39000);
  assert.equal(parseAmountToken("39,000"), 39000);
  assert.equal(parseAmountToken("1.234.567"), 1234567);
  assert.equal(parseAmountToken("1,5"), 1.5);
  assert.equal(parseAmountToken("1.234,5"), 1234.5);
  assert.equal(parseAmountToken("1,234.5"), 1234.5);
});

const TABLE = [
  { symbol: "NVDA", name: "NVIDIA Corporation" },
  { symbol: "TSLA", name: "Tesla, Inc." },
  { symbol: "MU", name: "Micron Technology, Inc." },
  { symbol: "SPCX", name: "Space Exploration Technologies Corp" },
  { symbol: "AMD", name: "Advanced Micro Devices" },
  { symbol: "AXP", name: "American Express" },
  { symbol: "AAL", name: "American Airlines" },
  { symbol: "SNDK", name: "Sandisk Corp" },
  { symbol: "ON", name: "ON Semiconductor" },
  { symbol: "AI", name: "C3.ai" },
];

test("adaylar: şirket adı, takma ad ve sembol, soru sırasıyla", () => {
  assert.deepEqual(resolveSymbols(OWNER_QUESTION, TABLE, SYMBOL_ALIASES), ["NVDA", "SPCX", "TSLA", "MU"]);
  assert.deepEqual(resolveSymbols("NVDA ve TSLA'dan hangisi?", TABLE, SYMBOL_ALIASES), ["NVDA", "TSLA"]);
  assert.deepEqual(resolveSymbols("nvidia'yı mı micron'u mu", TABLE, SYMBOL_ALIASES), ["NVDA", "MU"]);
  assert.deepEqual(resolveSymbols("Should I add amd or nvda?", TABLE, SYMBOL_ALIASES), ["AMD", "NVDA"]);
});

test("adaylar: kısa sözcük, genel ad ve kısaltma aday olmaz", () => {
  /* "mu" soru eki; "american" iki şirkete düşer; "AI" ve "on" sözcük. */
  assert.deepEqual(resolveSymbols("bunu almalı mıyım mu yoksa beklemeli mi", TABLE, SYMBOL_ALIASES), []);
  assert.deepEqual(resolveSymbols("american hisseleri ve AI temalı on hisse", TABLE, SYMBOL_ALIASES), []);
  assert.deepEqual(resolveSymbols("MU'yu ekleyeyim mi", TABLE, SYMBOL_ALIASES), ["MU"]);
});

const lv = (label: string, value: number, source: PlanLevel["source"]): PlanLevel => ({ label, value, source });

test("bölüştürme: yuvarlanmış paylar toplamı bütçeye eşit", () => {
  assert.deepEqual(roundedSplit(39000, [1, 1, 1, 1]), [9800, 9800, 9700, 9700]);
  const odd = roundedSplit(39000, [1, 1, 1]);
  assert.equal(odd.reduce((a, b) => a + b, 0), 39000);
  assert.ok(odd.every((v) => v % 100 === 0));
  assert.deepEqual(roundedSplit(1000, [1, 1, 1]), [334, 333, 333]);
});

test("kademeli: son kapanışın altındaki iki seviye, aralarında pay", () => {
  const levels = [lv("190,00 $", 190, "resistance"), lv("176,00 $", 176, "support"), lv("175,00 $", 175, "entry"), lv("160,00 $", 160, "stop"), lv("150,00 $", 150, "low3m")];
  assert.deepEqual(levelsBelow(180, levels).map((l) => l.value), [176, 160]);
  const stages = stagesFor(9750, 180, levels);
  assert.deepEqual(stages.map((s) => s.share), [40, 30, 30]);
  assert.equal(stages.reduce((sum, s) => sum + s.amount, 0), 9750);
  assert.equal(stages[0]!.level, null);
  assert.equal(stages[1]!.level?.value, 176);
  assert.equal(stages[1]!.shares, Math.floor(stages[1]!.amount / 176));
  assert.deepEqual(stagesFor(5000, 100, [lv("98,00 $", 98, "support")]).map((s) => s.share), [50, 50], "kapanışa çok yakın seviye kademe sayılmaz");
});

const CANDIDATES: Candidate[] = [
  { symbol: "NVDA", close: 180, sector: "Teknoloji", stance: "buy", weightNow: 0, levels: [lv("170,00 $", 170, "support"), lv("160,00 $", 160, "stop")] },
  { symbol: "TSLA", close: 400, sector: "Tüketim", stance: "sell", weightNow: 0, levels: [] },
  { symbol: "MU", close: 100, sector: "Teknoloji", stance: "hold", weightNow: 30, levels: [lv("95,00 $", 95, "support")] },
];
const HOLDINGS = [
  { symbol: "MU", value: 30000, sector: "Teknoloji" },
  { symbol: "SNDK", value: 50000, sector: "Teknoloji" },
  { symbol: "AMD", value: 20000, sector: "Teknoloji" },
];

test("bölüştürme: eşit, ağırlıklı ve kademeli senaryo", () => {
  const a = allocate(39000, CANDIDATES, HOLDINGS)!;
  assert.deepEqual(a.equal.rows.map((r) => r.amount), [13000, 13000, 13000]);
  assert.equal(a.equal.rows[0]!.shares, 72);
  /* Ağırlıklı: AL ve portföyde olmayan NVDA en çok, SAT ve ağır MU en az. */
  const w = Object.fromEntries(a.weighted.rows.map((r) => [r.symbol, r.amount]));
  assert.ok(w.NVDA! > w.TSLA! && w.TSLA! > 0 && w.NVDA! > w.MU!);
  assert.equal(a.weighted.rows.reduce((s, r) => s + r.amount, 0), 39000);
  /* Sonra: toplam 139.000; MU 43.000 → %30,9. */
  assert.ok(Math.abs(a.equal.rows[2]!.weightAfter - (43000 / 139000) * 100) < 1e-9);
  assert.equal(a.before?.largest.symbol, "SNDK");
  assert.equal(a.staged.length, 3);
  assert.deepEqual(a.staged[1]!.stages.map((s) => s.level), [null, null], "seviyesi olmayan aday zamana yayılır");
  assert.equal(allocate(0, CANDIDATES, HOLDINGS), null);
  assert.equal(allocate(1000, [], HOLDINGS), null);
});

test("biçim: modelin yazacağı her tutar, adet ve seviye girdide", () => {
  const a = allocate(39000, CANDIDATES, HOLDINGS)!;
  const budget = formatBudget({ amount: 39000, currency: "USD", source: "39k dolar" }, "tr", null);
  const view = formatAllocation(a, budget, "tr", new Map(CANDIDATES.map((c) => [c.symbol, c.close])));
  const input = JSON.stringify(view);
  const s = view.scenarios.staged[0]!;
  const answer = `Bütçen ${view.budget.amount}. NVDA'ya ${s.amount}: ${s.steps[0]!.share} ${s.steps[0]!.at}, ${s.steps[1]!.share} ${s.steps[1]!.at} seviyesinde, yaklaşık ${s.steps[1]!.approxShares} adet.`;
  assert.deepEqual(ungroundedNumbers(answer, input), []);
  assert.match(view.budget.amount, /^39\.000/);
});

test("biçim: TL bütçe kurla dolara çevrilir", () => {
  const b = formatBudget({ amount: 1_000_000, currency: "TRY", source: "1 milyon TL" }, "tr", 40);
  assert.ok(b.amountUsd?.startsWith("25.000"));
  assert.ok(b.usdTry?.startsWith("40"));
});

test("kök neden (2 Aralık 2026): bölüştürme bloğu olmadan aynı yanıt sayı denetiminden düşer, blokla geçer", () => {
  const a = allocate(39000, CANDIDATES, HOLDINGS)!;
  const view = formatAllocation(a, formatBudget(parseBudget(OWNER_QUESTION)!, "tr", null), "tr", new Map(CANDIDATES.map((c) => [c.symbol, c.close])));
  const nvda = view.scenarios.staged[0]!;
  const answer = `${view.budget.amount} bütçeyle NVDA'ya ${nvda.amount}: ${nvda.steps[0]!.share} şimdi, ${nvda.steps[1]!.share} ${nvda.steps[1]!.at} seviyesinde.`;
  /* Eski girdi: yalnız portföyün yüzdeleri (adaylar, bütçe ve seviyeler yok). */
  const before = JSON.stringify({ positions: [{ symbol: "SNDK", weight: "%50" }, { symbol: "MU", weight: "%30" }] });
  assert.ok(ungroundedNumbers(answer, before).length >= 3, "eski girdide bütçe, tutar ve seviye yok");
  assert.deepEqual(ungroundedNumbers(answer, JSON.stringify({ positions: [], allocation: view })), []);
});
