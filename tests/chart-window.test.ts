import assert from "node:assert/strict";
import test from "node:test";
import { closeDay, windowBars, windowStart } from "../lib/chart-window";
import { windowPoints } from "../lib/compare-note-core";

const at = (iso: string, close = 1) => ({ time: Date.parse(iso) / 1000, close });

test("dönem başlangıcı takvimle; ay sonu taşmaz, YBB 31 Aralık", () => {
  assert.equal(windowStart("1M", "2026-03-31"), "2026-02-28");
  assert.equal(windowStart("6M", "2026-12-24"), "2026-06-24");
  assert.equal(windowStart("1Y", "2028-02-29"), "2027-02-28");
  assert.equal(windowStart("5Y", "2026-12-24"), "2021-12-24");
  assert.equal(windowStart("YTD", "2026-12-24"), "2025-12-31");
  assert.equal(windowStart("1W", "2026-12-24"), "2026-12-17");
  assert.equal(windowStart("1D", "2026-12-24"), null);
});

test("pay kırpılır, seri dönem başındaki son kapanıştan başlar ve yeniden kırpınca değişmez", () => {
  // 24 Ekim cumartesi: taban 23 Ekim.
  const bars = ["2026-10-16", "2026-10-22", "2026-10-23", "2026-10-26", "2026-11-24"].map((d) => at(`${d}T04:00:00Z`));
  const cut = windowBars(bars, "1M");
  assert.deepEqual(cut, { bars: bars.slice(2), full: true });
  assert.deepEqual(windowBars(cut.bars, "1M"), cut);
});

test("dönemden kısa seri kırpılmaz ve öyle olduğunu söyler", () => {
  const bars = ["2026-11-20", "2026-12-24"].map((d) => at(`${d}T05:00:00Z`));
  assert.deepEqual(windowBars(bars, "6M"), { bars, full: false });
  assert.deepEqual(windowBars([], "6M"), { bars: [], full: true });
});

test("haftalık taban cumanın kapanışı, gün içi taban seansın kapanışı", () => {
  const weekly = ["2021-12-13", "2021-12-20", "2021-12-27", "2026-12-21"].map((d) => at(`${d}T05:00:00Z`));
  // Son hafta 25 Aralık'ta biter; 24 Aralık 2021'de biten hafta tabandır.
  assert.equal(windowBars(weekly, "5Y").bars[0], weekly[1]);
  const intraday = [
    at("2026-12-17T20:30:00Z"), // 15:30 ET, seansın son barı
    at("2026-12-17T23:00:00Z"), // 18:00 ET, akşam seansı
    at("2026-12-18T15:00:00Z"),
    at("2026-12-24T15:00:00Z"),
  ];
  assert.equal(windowBars(intraday, "1W").bars[0], intraday[0]);
});

test("karşılaştırma notu ekranla aynı pencereyi ölçer", () => {
  const points = [{ date: "2026-10-16", close: 90 }, { date: "2026-10-23", close: 100 }, { date: "2026-11-24", close: 110 }];
  assert.deepEqual(windowPoints(points, "1M"), points.slice(1));
});

test("5Y: not ile ekran hafta ortasında da aynı haftayı taban alır", () => {
  const weeks = ["2021-12-13", "2021-12-20", "2026-12-14", "2026-12-21"];
  const screen = windowBars(weeks.map((d) => at(`${d}T05:00:00Z`)), "5Y").bars[0]!;
  const points = weeks.map((date) => ({ date, close: 1 }));
  points[3] = { date: "2026-12-22", close: 1 };
  assert.equal(new Date(screen.time * 1000).toISOString().slice(0, 10), "2021-12-20");
  assert.equal(windowPoints(points, "5Y")[0]!.date, "2021-12-24");
});

test("1H tabanı yarım günde 13:00 kapanışı, akşam seansı değil", () => {
  const holidays = [{ date: "2026-12-24", nameTr: "", nameEn: "", earlyCloseEt: "13:00" }];
  const bars = [at("2026-12-24T17:30:00Z", 100), at("2026-12-24T20:30:00Z", 105), at("2026-12-31T15:00:00Z", 110)];
  assert.equal(windowBars(bars, "1W", holidays).bars[0]!.close, 100);
});

test("haftalık kapanışın kuru cumanın; süren haftada bugünün", () => {
  const time = Date.parse("2021-12-20T05:00:00Z") / 1000;
  assert.equal(closeDay(time, "5Y", "2026-12-25"), "2021-12-24");
  assert.equal(closeDay(time, "5Y", "2021-12-22"), "2021-12-22");
  assert.equal(closeDay(time, "1Y"), "2021-12-20");
});
