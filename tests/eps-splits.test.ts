import test from "node:test";
import assert from "node:assert/strict";

import { epsOnTodaysShares } from "../lib/eps-splits";

/** Finnhub'ın 25 Aralık 2026 yanıtları, olduğu gibi. */
const rows = (...list: [string, number, number][]) => list.map(([period, epsActual, epsEstimate]) => ({ period, epsActual, epsEstimate }));
const TODAY = "2026-12-25";
const actuals = (list: { epsActual: number | null }[]) => list.map((row) => row.epsActual);

test("SNDK 8:1: atlanan çeyrek bölünme öncesi değeriyle yazılmaz, çevrilenlere dokunulmaz", () => {
  const sndk = rows(["2026-09-30", 6.18875, 5.8935], ["2026-06-30", 4.90625, 4.3924], ["2026-03-31", 2.92625, 1.8534], ["2025-12-31", 6.2, 3.5172]);
  const fixed = epsOnTodaysShares(sndk, "SNDK", [{ symbol: "SNDK", exDate: "2026-11-20", ratio: 8 }], TODAY);
  assert.deepEqual(actuals(fixed), [6.18875, 4.90625, 2.92625, null]);
  assert.equal(fixed[3].epsEstimate, null);
});

test("çevrilmiş geçmiş olduğu gibi kalır (KLAC 10:1, BKNG 25:1, APH 2:1)", () => {
  const cases = [
    { symbol: "KLAC", exDate: "2026-06-12", ratio: 10, list: rows(["2026-09-30", 1.22, 1.2], ["2026-06-30", 1.05, 1.02], ["2026-03-31", 0.94, 0.93], ["2025-12-31", 0.885, 0.9]) },
    { symbol: "BKNG", exDate: "2026-04-06", ratio: 25, list: rows(["2026-09-30", 4.66, 4.6], ["2026-06-30", 2.54, 2.5], ["2026-03-31", 1.14, 1.1], ["2025-12-31", 1.952, 1.98]) },
    { symbol: "APH", exDate: "2026-09-03", ratio: 2, list: rows(["2026-09-30", 0.8, 0.73], ["2026-06-30", 0.675, 0.6], ["2026-03-31", 0.53, 0.48], ["2025-12-31", 0.485, 0.47]) },
  ];
  for (const { list, ...split } of cases) assert.deepEqual(epsOnTodaysShares(list, split.symbol, [split], TODAY), list);
});

test("oran kadar büyük satır bölünür; birleşmeye ve gelecekteki bölünmeye dokunulmaz", () => {
  const raw = rows(["2026-09-30", 1.05, 1], ["2026-06-30", 9.4, 9.32], ["2026-03-31", 8.8, 9]);
  const split = { symbol: "X", exDate: "2026-08-01", ratio: 10 };
  assert.deepEqual(actuals(epsOnTodaysShares(raw, "X", [split], TODAY)).map((v) => v && Math.round(v * 1000) / 1000), [1.05, 0.94, 0.88]);
  assert.deepEqual(epsOnTodaysShares(raw, "X", [{ ...split, ratio: 0.5 }], TODAY), raw);
  assert.deepEqual(epsOnTodaysShares(raw, "X", [{ ...split, exDate: "2027-02-01" }], TODAY), raw);
});
