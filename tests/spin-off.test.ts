import assert from "node:assert/strict";
import { test } from "node:test";
import { dropAfterSpinOff, isMaterialSpinOff } from "../lib/spin-off";

/* Ölçüm: ayrılmadan önceki son kapanış, yalnız bölünme ve ayrılma düzeltmesiyle. */
test("fiyatın onda birini götüren ayrılma belirgindir", () => {
  assert.equal(isMaterialSpinOff(464.42, 243.41), true); // HON
  assert.equal(isMaterialSpinOff(77.65, 11.65), true); // CTVA
  assert.equal(isMaterialSpinOff(32.73, 29.27), true); // IP
  assert.equal(isMaterialSpinOff(407.26, 385.21), false); // SPGI
  assert.equal(isMaterialSpinOff(29.54, 27.67), false); // CMCSA
  assert.equal(isMaterialSpinOff(null, 27.67), false);
});

test("ayrılmadan sonra son 12 ay ölçüleri düşer, brüt marj ve beta kalır", () => {
  const metric = { epsTTM: 22.13, peTTM: 10.3, epsGrowthTTMYoy: 90, netProfitMarginTTM: 40, roeTTM: 50, grossMarginTTM: 37, beta: 1, "52WeekHigh": 260, bookValuePerShareQuarterly: 70.6, pbQuarterly: 3.3 };
  const fresh = dropAfterSpinOff(metric, "2026-06-29", "2026-09-30");
  assert.deepEqual([fresh.epsTTM, fresh.peTTM, fresh.epsGrowthTTMYoy, fresh.netProfitMarginTTM, fresh.roeTTM], [null, null, null, null, null]);
  const sales = dropAfterSpinOff({ revenuePerShareTTM: 60, psTTM: 1, operatingMarginTTM: 20 }, "2026-06-29", "2026-09-30");
  assert.deepEqual(Object.values(sales), [null, null, null]);
  assert.deepEqual([fresh.grossMarginTTM, fresh.beta, fresh["52WeekHigh"], fresh.bookValuePerShareQuarterly, fresh.pbQuarterly], [37, 1, 260, 70.6, 3.3]);
  const old = dropAfterSpinOff(metric, "2026-10-01", "2026-09-30");
  assert.deepEqual([old.bookValuePerShareQuarterly, old.pbQuarterly], [null, null]);
});
