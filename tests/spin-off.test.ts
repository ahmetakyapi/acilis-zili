import assert from "node:assert/strict";
import { test } from "node:test";
import { dropAfterSpinOff, isMaterialSpinOff, quoteOnExDate, rebaseOnSpinOff } from "../lib/spin-off";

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

test("ayrılma gününde yüzde düzeltilmiş kapanıştan; düzeltme yoksa bilinmiyor, fiyat kalır", () => {
  const at = new Date("2026-06-29T18:00:00Z");
  const raw = { price: 250, change: -214.42, changePct: -46.2, prevClose: 464.42, tradedAt: at };
  const fixed = rebaseOnSpinOff(raw, 243.41);
  assert.equal(fixed.prevClose, 243.41);
  assert.ok(Math.abs(fixed.changePct! - 2.707) < 0.01);
  for (const missing of [null, 464.42]) {
    const unknown = rebaseOnSpinOff(raw, missing);
    assert.deepEqual([unknown.price, unknown.change, unknown.changePct, unknown.prevClose], [250, null, null, null]);
  }
  const day = (date: Date) => date.toISOString().slice(0, 10);
  assert.equal(quoteOnExDate(raw, "2026-06-29", day), true);
  assert.equal(quoteOnExDate(raw, "2026-06-26", day), false, "ertesi günün kotasyonu düzeltilmiş barla zaten doğru");
});
