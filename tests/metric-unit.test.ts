import assert from "node:assert/strict";
import { test } from "node:test";
import { bandsOverlap, dropUnreliable, metricFactor, scaleMetrics, scaleSeries } from "../lib/metric-unit";
import { formatLevelPercent } from "../lib/utils";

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

const q = (period: string, v = 1) => [{ period, v }];
const RAW = { roeTTM: 575, pb: 2558, "totalDebt/totalEquityQuarterly": 186, bookValuePerShareQuarterly: 0.07, revenueGrowthTTMYoy: 7.9, epsTTM: 8 };

test("özkaynağı eksiye düşen şirkette donmuş oranlar boşalır (PM, Mart 2012)", () => {
  const out = dropUnreliable(RAW, { bookValue: q("2012-03-31"), totalDebtToTotalAsset: q("2026-09-30"), salesPerShare: q("2026-09-30") });
  assert.equal(out.roeTTM, null);
  assert.equal(out.pb, null);
  assert.equal(out["totalDebt/totalEquityQuarterly"], null);
  assert.equal(out.negativeEquity, true);
  assert.equal(out.epsTTM, 8);
  assert.equal(out.revenueGrowthTTMYoy, 7.9);
});

test("satış serisi olmayan bankada gelir büyümesi bilinmiyor, özkaynak oranları kalır (JPM)", () => {
  const out = dropUnreliable(RAW, { bookValue: q("2026-09-30"), totalDebtToTotalAsset: q("2026-09-30") });
  assert.equal(out.revenueGrowthTTMYoy, null);
  assert.equal(out.roeTTM, 575);
});

test("güncel serili ya da serisiz şirkete dokunulmaz", () => {
  const live = { bookValue: q("2026-09-30"), totalDebtToTotalAsset: q("2026-06-30"), salesPerShare: q("2026-09-30") };
  assert.deepEqual(dropUnreliable(RAW, live), RAW);
  assert.deepEqual(dropUnreliable(RAW, {}), RAW);
  assert.deepEqual(dropUnreliable(RAW, null), RAW);
});

test("zarar marjı eksi yazılır", () => {
  assert.equal(formatLevelPercent(-41.2, "tr"), "−%41,2");
  assert.equal(formatLevelPercent(41.2, "tr"), "%41,2");
});
