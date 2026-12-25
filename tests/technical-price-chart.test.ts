import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPriceChart, buildPriceLens, CHART_SESSIONS, LENS_PAD, lensLabelSlots, priceTicks, toggleChartLevel } from "../components/technical/price-chart";
import type { Bar } from "../lib/providers/types";
import type { Level } from "../lib/technical";

/* Teknik analiz kapağındaki fiyat grafiğinin saf hesabı (14 Kasım 2026). */

const DAY = 86_400;
function series(count: number, close: (index: number) => number): Bar[] {
  const start = Date.UTC(2026, 0, 5) / 1000;
  return Array.from({ length: count }, (_, index) => {
    const value = close(index);
    return { time: start + index * DAY, open: value, high: value, low: value, close: value, volume: 1 };
  });
}

test("pencere son altı ay, ortalamalar bütün seriden hesaplanır", () => {
  const bars = series(254, (index) => 100 + index * 0.5);
  const model = buildPriceChart(bars, null, [], false);
  assert.ok(model);
  assert.equal(model.closes.length, CHART_SESSIONS);
  assert.equal(model.dates.length, CHART_SESSIONS);
  const ma200 = model.averages.find((average) => average.window === 200);
  /* 254 barda 200 günlük ancak son 55 seansta var; önce kesip sonra
     hesaplasaydık hiç çizilmezdi. */
  assert.ok(ma200);
  assert.equal(ma200.values.filter((value) => value !== null).length, 55);
  assert.equal(ma200.values[ma200.values.length - 1], ma200.last);
  // Kotasyon çizginin ucunu değiştirir, ortalamayı değiştirmez.
  const live = buildPriceChart(bars, 500, [], false);
  assert.equal(live?.closes.at(-1), 500);
  assert.equal(live?.averages.find((average) => average.window === 200)?.last, ma200.last);
});

test("son nokta kotasyondur: başlıktaki fiyat ile çizginin ucu aynı sayı", () => {
  const bars = series(60, () => 50);
  const model = buildPriceChart(bars, 57.25, [], false);
  assert.ok(model);
  assert.equal(model.closes[model.closes.length - 1], 57.25);
  assert.ok(model.priceY !== null && model.priceY > 0 && model.priceY < 1);
});

test("az bar varsa grafik hiç kurulmaz", () => {
  assert.equal(buildPriceChart(series(12, () => 10), 10, [], false), null);
  assert.equal(buildPriceChart([], 10, [], false), null);
});

test("seviyeler alanın içinde; bölge bant olarak, SAT'ta hedef satış seviyesi", () => {
  const bars = series(120, (index) => 100 + Math.sin(index / 5) * 4);
  const levels: Level[] = [
    { kind: "target", price: 112, order: 1 },
    { kind: "entry", price: 96, high: 99 },
    { kind: "stop", price: 90 },
  ];
  const model = buildPriceChart(bars, 101, levels, false);
  assert.ok(model);
  for (const level of model.levels) assert.ok(level.y > 0 && level.y < 1, `${level.kind} alanın dışında`);
  const entry = model.levels.find((level) => level.kind === "entry");
  assert.ok(entry && entry.yTop !== undefined && entry.yBottom !== undefined && entry.yTop < entry.yBottom);
  /* Yukarıdaki seviye yukarıda çizilir: hedef < fiyat < stop (y aşağı artar). */
  const y = (kind: string) => model.levels.find((level) => level.kind === kind)!.y;
  assert.ok(y("target") < model.priceY! && model.priceY! < y("stop"));
  assert.equal(model.levels.find((level) => level.kind === "target")!.tone, "target");
  const sell = buildPriceChart(bars, 101, levels, true);
  assert.equal(sell!.levels.find((level) => level.kind === "target")!.tone, "sellLevel");
});

test("çok uzak seviye ekseni sıkıştırmaz, sayılır", () => {
  const bars = series(120, () => 100);
  const model = buildPriceChart(bars, 100, [{ kind: "resistance", price: 190 }, { kind: "support", price: 95 }], false);
  assert.ok(model);
  assert.equal(model.levels.length, 1);
  assert.equal(model.offScale, 1);
  assert.ok(model.domain.max < 150);
});

test("ay başları eksende, ilk seans sayılmaz", () => {
  const model = buildPriceChart(series(90, () => 20), 20, [], false);
  assert.ok(model);
  assert.ok(model.months.length >= 2);
  for (const tick of model.months) assert.ok(tick.x > 0 && tick.x <= 1);
});

test("yakın etiketler ayrılır, sıra korunur, sütunun dışına çıkmaz", () => {
  const ys = [0.5, 0.505, 0.51, 0.9];
  const slots = lensLabelSlots(ys, 0.08);
  for (let i = 1; i < 3; i++) assert.ok(slots[i]! - slots[i - 1]! >= 0.08 - 1e-9);
  assert.ok(slots.every((slot) => slot >= 0 && slot <= 1));
  assert.equal(slots[3], 0.9);
  /* Sığmayacak kadar çok etikette pay eşit bölünür, üst üste binmez. */
  const many = lensLabelSlots(Array.from({ length: 21 }, () => 0.5), 0.08);
  const sorted = [...many].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i]! - sorted[i - 1]! > 0.04);
  assert.ok(sorted[0]! >= 0 && sorted[sorted.length - 1]! <= 1 + 1e-9);
  assert.deepEqual(lensLabelSlots([], 0.08), []);
});

/* Seviye merceği (26 Kasım 2026): altı ayın tepesi seviyeleri grafiğin alt
   bandına sıkıştırınca (MU: 591–691 bandı, tepe ~900) sağ sütun kendi
   ölçeğiyle o bandı büyütür. */
test("mercek seviyeleri ve fiyatı kendi ölçeğinde açar, grafikteki bandı gösterir", () => {
  /* Tepesi 900 olan, sonra 615'e inen seri; seviyeler 591–691. */
  const bars = series(160, (index) => (index < 60 ? 600 + index * 5 : Math.max(600, 900 - (index - 60) * 3)));
  const levels: Level[] = [
    { kind: "resistance", price: 691.21 },
    { kind: "target", price: 660.5, order: 3 },
    { kind: "target", price: 610.65, order: 1 },
    { kind: "support", price: 591.51 },
  ];
  const model = buildPriceChart(bars, 615.28, levels, true);
  assert.ok(model);
  const lens = buildPriceLens(model);
  assert.ok(lens);
  /* Grafikte bant dar (alt bölümde), mercekte bütün yüksekliği kaplıyor. */
  assert.ok(lens.chartBottom - lens.chartTop < 0.5);
  assert.ok(lens.zoom > 2);
  const ys = [...lens.levelYs, lens.priceY!];
  assert.ok(Math.abs(Math.min(...ys) - LENS_PAD) < 1e-9, "en üst seviye payın kenarında");
  assert.ok(Math.abs(Math.max(...ys) - (1 - LENS_PAD)) < 1e-9, "en alt seviye payın kenarında");
  /* Sıra korunur: direnç en üstte, destek en altta, fiyat satış 1'in üstünde. */
  assert.ok(lens.levelYs[0]! < lens.levelYs[1]! && lens.priceY! < lens.levelYs[2]! && lens.levelYs[2]! < lens.levelYs[3]!);
});

test("seviyesiz grafikte mercek yok; tek yakın seviyede alan en dar hâlinde", () => {
  const flat = buildPriceChart(series(60, () => 100), 100, [], false)!;
  assert.equal(buildPriceLens(flat), null);
  const near = buildPriceChart(series(60, () => 100), 100, [{ kind: "support", price: 99.99 }], false)!;
  const lens = buildPriceLens(near)!;
  assert.ok(lens.domain.max - lens.domain.min >= 4 - 1e-9);
  assert.ok(Math.abs(lens.levelYs[0]! - lens.priceY!) < 0.01);
  const zone = buildPriceChart(series(60, () => 100), 100, [{ kind: "entry", price: 96, high: 98 }], false)!;
  const band = buildPriceLens(zone)!.bands[0]!;
  assert.ok(band.top < band.bottom);
});

test("mercek satırları pay içinde kalır ve ayrılır", () => {
  const slots = lensLabelSlots([0.05, 0.06, 0.07, 0.95], 0.1);
  assert.ok(slots.every((slot) => slot >= LENS_PAD - 1e-9 && slot <= 1 - LENS_PAD + 1e-9));
  for (let i = 1; i < 3; i++) assert.ok(slots[i]! - slots[i - 1]! >= 0.1 - 1e-9);
  assert.deepEqual(lensLabelSlots([], 0.1), []);
});

test("tek eksende sıkışan on seviye için yalnız seçilen referans etkin", () => {
  const bars = series(254, (i) => i < 175 ? 900 : 900 - (i - 175) * 3.5);
  const levels = Array.from({ length: 10 }, (_, i): Level => ({ kind: "support", price: 612 + i * .01 }));
  const model = buildPriceChart(bars, 615.28, levels, true)!;
  const markers = model.levels;
  assert.equal(markers.length, 10);
  assert.ok(markers[0].y - markers[9].y < .001);
  let active = toggleChartLevel(null, "a");
  assert.equal(active, "a");
  active = toggleChartLevel(active, "b");
  assert.equal(active, "b");
  assert.equal(toggleChartLevel(active, "b"), null);
  assert.ok(model.domain.max >= 900);
  assert.equal(model.closes.at(-1), 615.28);
});

test("fiyat işaretleri verinin ölçeğinde, ayrık ve okunur kalır", () => {
  for (const domain of [{ min: 581.1, max: 933.32 }, { min: .011, max: .012 }, { min: 98, max: 104 }]) {
    const ticks = priceTicks(domain);
    assert.ok(ticks.length >= 2 && ticks.length <= 6);
    assert.equal(new Set(ticks.map((tick) => tick.value.toFixed(tick.digits))).size, ticks.length);
    ticks.forEach(({ y, value }, i) => {
      assert.ok(y >= 0 && y <= 1);
      assert.ok(Math.abs(domain.max - y * (domain.max - domain.min) - value) < 1e-9);
      if (i > 0) assert.ok(ticks[i - 1].y - y >= .19);
    });
  }
  assert.deepEqual(priceTicks({ min: 50, max: 50 }), []);
});

test("geçersiz fiyat son kapanışı kotasyon olarak etiketlemez, ters bant çizilmez", () => {
  const bars = series(50, () => 42);
  const model = buildPriceChart(bars, Number.NaN, [{ kind: "entry", price: 41, high: 39 }], false)!;
  assert.equal(model.priceY, null);
  assert.equal(model.closes.at(-1), 42);
  assert.equal(model.levels.length, 0);
  assert.equal(model.offScale, 0);
});
