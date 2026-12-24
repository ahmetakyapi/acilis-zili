import assert from "node:assert/strict";
import { test } from "node:test";
import { bandsOverlap, metricFactor, scaleMetrics, scaleSeries } from "../lib/metric-unit";

test("yalnız hisse başı tutarlar çevrilir, oran ve büyüme aynı kalır", () => {
  // TSM: 25 TWD kâr, 1 ADS = 5 pay, 1 $ = 33,14 TWD.
  const factor = 5 / 33.14;
  const out = scaleMetrics({ epsTTM: 98.3, bookValuePerShareQuarterly: 200, peTTM: 23.5, epsGrowthTTMYoy: 40, forwardPE: null }, factor);
  assert.ok(Math.abs((out.epsTTM as number) - 14.83) < 0.01);
  assert.ok(Math.abs((out.bookValuePerShareQuarterly as number) - 30.17) < 0.01);
  assert.equal(out.peTTM, 23.5);
  assert.equal(out.epsGrowthTTMYoy, 40);
  assert.equal(out.forwardPE, null);
});

test("seride yalnız hisse başı alan çevrilir", () => {
  const out = scaleSeries({ eps: [{ period: "2026-09-30", v: 10 }], netMargin: [{ period: "2026-09-30", v: 0.4 }], cashPerShareTTM: [{ period: "2026-09-30", v: 3 }] }, 2);
  assert.equal(out.eps![0]!.v, 20);
  assert.equal(out.netMargin![0]!.v, 0.4);
  assert.equal(out.cashPerShareTTM![0]!.v, 6);
});

test("dolar ve tek pay kur istemeden geçer; bilinmeyen para dolar sayılmaz", async () => {
  assert.deepEqual(await metricFactor("USD", 1), { currency: "USD", factor: 1, conversion: null });
  assert.equal((await metricFactor(null, 1)).currency, null);
});

test("sınıf karışması: hiç kesişmeyen bant başka payın rakamıdır", () => {
  assert.equal(bandsOverlap({ low: 455, high: 600 }, 698_000, 806_102), false);
  assert.equal(bandsOverlap({ low: 340, high: 492 }, 345, 499), true);
  assert.equal(bandsOverlap({ low: 1, high: 2 }, null, 5), true);
});
