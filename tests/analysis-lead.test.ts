import { test } from "node:test";
import assert from "node:assert/strict";
import { leadEps, leadRevenue, revenueSurprisePct } from "../lib/analysis-lead";

test("gelir sapması beklentiye göre hesaplanır", () => {
  const pct = revenueSurprisePct(63.61e9, 62.18e9);
  assert.ok(pct !== null && Math.abs(pct - 2.2998) < 0.01);
});

test("başka para birimindeki beklenti kullanılmaz", () => {
  // TSM: gelir dolar, sağlayıcı beklentisi TWD (~32 kat).
  assert.equal(revenueSurprisePct(33e9, 1.05e12), null);
  assert.equal(revenueSurprisePct(10e9, 4e9), null);
  assert.equal(revenueSurprisePct(10e9, 0), null);
  assert.equal(revenueSurprisePct(null, 5e9), null);
});

test("beklenti yoksa gelir hapı yıllık büyümeye düşer", () => {
  assert.deepEqual(leadRevenue({ revenue: 63.61e9, revenueYoyPct: 366 }, null), {
    actual: 63.61e9,
    estimate: null,
    pct: 366,
    basis: "yoy",
  });
  const withEstimate = leadRevenue({ revenue: 63.61e9, revenueYoyPct: 366 }, 62.18e9);
  assert.equal(withEstimate.basis, "estimate");
  assert.equal(withEstimate.estimate, 62.18e9);
  assert.equal(leadRevenue({ revenue: null, revenueYoyPct: null }, null).basis, null);
});

test("HBK beklentisi kayıttan geri çözülür", () => {
  const eps = leadEps({ eps: 39.93, epsSurprisePct: 3.9 });
  assert.equal(eps.basis, "estimate");
  assert.ok(eps.estimate !== null && Math.abs(eps.estimate - 38.43) < 0.01);
  assert.equal(leadEps({ eps: -0.2, epsSurprisePct: 10 }).estimate, null);
});
