import test from "node:test";
import assert from "node:assert/strict";
import { centeredSpan, gapLimit, macdLimit, pivotScale, pricePlace } from "../lib/technical-snapshot-view";

/* Sahibinin ekran görüntüsündeki sayılar (21 Aralık 2026): fiyat S2'nin altında. */
const PIVOTS = { s2: 221.13, s1: 230.87, p: 237.44, r1: 247.18, r2: 253.75 };

test("pivotScale: eksen fiyatı kapsar, ATR bandı eksene kırpılır, etiket çentiğinde kalır", () => {
  const scale = pivotScale(PIVOTS, 219.8, 21.1);
  assert.ok(scale);
  const ats = scale.levels.map((level) => level.at);
  assert.deepEqual([...ats].sort((a, b) => a - b), ats);
  assert.ok(scale.price);
  assert.ok(scale.price.at < scale.levels[0]!.at, "fiyat S2'nin solunda");
  assert.ok(scale.band);
  assert.ok(scale.band.from >= 0 && scale.band.to <= 1);
  assert.ok(Math.abs(scale.band.from - 0.06) < 1e-9, "bandın alt ucu eksenin başı");
  assert.ok(scale.band.from <= scale.price.at && scale.price.at < scale.band.to);
  assert.ok(scale.supportZone.to === scale.resistanceZone.from, "kuşaklar P'de birleşir");
  for (const level of scale.levels) {
    assert.ok(Math.abs(level.labelAt - level.at) < 0.05, `${level.key} etiketi çentiğinden kopmaz`);
  }
});

test("pivotScale: etiketler en az aralıkla itilir ve kutuda kalır", () => {
  const tight = { s2: 100, s1: 100.1, p: 100.2, r1: 100.3, r2: 140 };
  const scale = pivotScale(tight, null, null, 0.16);
  assert.ok(scale);
  assert.equal(scale.price, null);
  assert.equal(scale.band, null);
  const labels = scale.levels.map((level) => level.labelAt);
  for (let i = 1; i < labels.length; i++) assert.ok(labels[i]! - labels[i - 1]! >= 0.16 - 1e-9);
  assert.ok(labels[0]! >= 0.08 - 1e-9 && labels.at(-1)! <= 0.92 + 1e-9);
});

test("pivotScale: eksik pivot çizilmez", () => {
  assert.equal(pivotScale({ ...PIVOTS, p: Number.NaN }, 230, 5), null);
});

test("pricePlace: altında, arasında, üstünde, seviyede", () => {
  assert.deepEqual(pricePlace(PIVOTS, 219.8), { kind: "below", key: "s2" });
  assert.deepEqual(pricePlace(PIVOTS, 233), { kind: "between", low: "s1", high: "p" });
  assert.deepEqual(pricePlace(PIVOTS, 260), { kind: "above", key: "r2" });
  assert.deepEqual(pricePlace(PIVOTS, 237.5), { kind: "at", key: "p" });
  assert.equal(pricePlace(PIVOTS, null), null);
});

test("centeredSpan: sıfır ortada, uçlar kırpılır", () => {
  assert.deepEqual(centeredSpan(0, 5, 10), { left: 0.5, width: 0.25 });
  const macd = centeredSpan(-11.81, -4.54, macdLimit(-4.54, -11.81));
  assert.ok(macd);
  assert.ok(macd.left + macd.width < 0.5, "iki çizgi de sıfırın altında");
  assert.deepEqual(centeredSpan(0, -50, 10), { left: 0, width: 0.5 });
  assert.equal(centeredSpan(0, 1, 0), null);
});

test("gapLimit ve macdLimit", () => {
  assert.equal(gapLimit(4), 10);
  assert.ok(Math.abs(gapLimit(8.09) - 10.1125) < 1e-9);
  assert.equal(gapLimit(-20), 25);
  assert.ok(Math.abs(macdLimit(-4.54, -11.81) - 11.81 * 1.15) < 1e-9);
  assert.equal(macdLimit(0, 0), 1);
});
