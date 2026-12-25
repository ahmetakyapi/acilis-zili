import assert from "node:assert/strict";
import { test } from "node:test";
import { rowUnits } from "../lib/listing";
import { forwardEpsOf, forwardPeOf } from "../lib/forward-eps";

const row = (reportDate: string, year: number, quarter: number, epsEstimate: number | null, epsActual: number | null = null) => ({
  symbol: "NVDA", reportDate, hour: null, epsEstimate, epsActual, revenueEstimate: null, revenueActual: null, quarter, year,
});
const four = [row("2027-11-15", 2028, 3, 4.5), row("2027-08-24", 2028, 2, 3.9), row("2027-05-18", 2028, 1, 3.4), row("2027-02-23", 2027, 4, 2.9)];

test("ileri kâr: ardışık dört çeyreğin beklentisi, açıklanmış çeyrek sayılmaz", () => {
  const eps = forwardEpsOf([row("2026-12-25", 2027, 3, 2, 2.1), ...four], "2026-12-25");
  assert.equal(Math.round(eps! * 10) / 10, 14.7);
  assert.equal(Math.round(forwardPeOf(147, eps)! * 10) / 10, 10);
});

test("ileri kâr: eksik beklenti, atlanan çeyrek ya da zarar beklentisi oran vermez", () => {
  assert.equal(forwardEpsOf(four.slice(1), "2026-12-25"), null);
  assert.equal(forwardEpsOf([...four.slice(0, 3), row("2027-02-23", 2027, 4, null)], "2026-12-25"), null);
  assert.equal(forwardEpsOf([...four.slice(0, 3), row("2027-02-23", 2027, 3, 2.9)], "2026-12-25"), null);
  assert.equal(forwardEpsOf(four.map((r) => ({ ...r, epsEstimate: -0.03 })), "2026-12-25"), null);
  assert.equal(forwardPeOf(null, 3), null);
});

test("ileri kâr: satırda yapılan sınıf çevrimi ikinci kez uygulanmaz", () => {
  assert.equal(rowUnits("BRK.B"), 1 / 1500);
  assert.equal(rowUnits("TSM"), 1);
  assert.equal(rowUnits("NVDA"), 1);
});
