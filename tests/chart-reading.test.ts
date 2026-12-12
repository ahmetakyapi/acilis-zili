import assert from "node:assert/strict";
import test from "node:test";
import { comparableSeries, compareLinePath, compareTimeline, nearestBarIndex } from "../components/markets/CompareTimeline";
import { barKeyIndex, canPlotVolume } from "../components/stock/chart-reading";
import { periodChangePct } from "../lib/compare";

test("ortak tarih ekseni hafta sonunu ve sembolde eksik günü fiyatlandırmaz", () => {
  const friday = Date.parse("2026-12-04T05:00:00Z") / 1000;
  const days = (n: number) => friday + n * 86400;
  const a = { symbol: "A", times: [friday, days(3), days(4)], closes: [100, 103, 107] };
  const b = { symbol: "B", times: [friday - 3600, days(4)], closes: [50, 46] };
  const c = { symbol: "C", times: [days(3), days(4)], closes: [80, 80] };
  const t = compareTimeline([a, b, c]);
  assert.equal(t.days.length, 3);
  assert.equal(nearestBarIndex(t.days, t.days[0] + 2), 1);
  assert.equal(nearestBarIndex(t.days, t.days[0] - 2), 0);
  assert.equal(nearestBarIndex(t.days, t.days[2] + 2), 2);
  assert.equal(t.lines[0].values.get(t.days[1]), 3);
  assert.equal(t.lines[1].values.get(t.days[1]), undefined);
  assert.equal(t.lines[2].values.get(t.days[0]), undefined);
  assert.equal(t.lines[2].values.get(t.days[2]), 0);
  assert.deepEqual(t.lines.map((line) => line.last), [a, b, c].map(periodChangePct));
});

test("eksik gün çizgiyle doldurulmaz, uçlarda ve arada tek kalan gerçek fiyat görünür", () => {
  const days = [1, 2, 3, 4, 5, 8, 9, 10];
  const values = new Map([[1, 0], [3, -2], [5, 3], [8, 4], [10, 0]]);
  assert.equal(compareLinePath(days, values, 90, value => 10 - value),
    "M0.00,10.00h0M20.00,12.00h0M40.00,7.00L70.00,6.00M90.00,10.00h0");
  assert.equal(compareLinePath([], values, 90, value => value), "");
});

test("hatalı taban, yinelenen gün ve eksik zamanlı serinin getirisi çizilmez", () => {
  const row = { symbol: "A", times: [86400, 172800], closes: [25, 24] };
  assert.equal(comparableSeries(row), true);
  assert.equal(comparableSeries({ ...row, closes: [0, 24] }), false);
  assert.equal(comparableSeries({ ...row, closes: [25, NaN] }), false);
  assert.equal(comparableSeries({ ...row, times: [86400, 86500] }), false);
  assert.equal(comparableSeries({ ...row, times: [86400] }), false);
});

test("hacim yalnızca aynı kaynaklı, ölçülebilen günlük ve haftalık barlarda çizilir", () => {
  const bars = [{ volume: 300 }, { volume: 0 }];
  assert.equal(canPlotVolume("1D", bars), false);
  assert.equal(canPlotVolume("1W", bars), false);
  assert.equal(canPlotVolume("1M", bars), true);
  assert.equal(canPlotVolume("5Y", bars), true);
  assert.equal(canPlotVolume("YTD", [bars[0]]), false);
  assert.equal(canPlotVolume("1Y", [...bars, { volume: NaN }]), false);
  assert.equal(canPlotVolume("1Y", [bars[1], bars[1]]), false);
});

test("klavye ilk ve son barda durur, Escape temizler, Tab gezinmeyi sürdürür", () => {
  assert.equal(barKeyIndex("ArrowLeft", null, 10), 9);
  assert.equal(barKeyIndex("ArrowRight", null, 10), 0);
  assert.equal(barKeyIndex("ArrowLeft", 1, 10, true), 0);
  assert.equal(barKeyIndex("ArrowRight", 5, 10, true), 9);
  assert.equal(barKeyIndex("ArrowRight", 1, 10, true), 6);
  assert.equal(barKeyIndex("Home", 2, 10), 0);
  assert.equal(barKeyIndex("End", 2, 10), 9);
  assert.equal(barKeyIndex("Escape", 4, 10), null);
  assert.equal(barKeyIndex("Tab", 4, 10), undefined);
});
