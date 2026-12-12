import assert from "node:assert/strict";
import test from "node:test";
import { getMarketStatus } from "../lib/market-hours";
import { watchDistribution, watchReading } from "../components/watchlist/session";

const status = getMarketStatus(new Date("2026-10-20T12:45:00Z"));
const bar = (day: number, minute: number, close: number) => ({ time: Date.UTC(2026, 9, day, 12, minute) / 1000, close });
const quote = (day: number, changePct: number) => ({ tradedAt: new Date(Date.UTC(2026, 9, day, 12, 30)), changePct, prevClose: 100 });
const bars = [bar(19, 10, 99), bar(20, 5, 100), bar(20, 10, 101)];

test("favori çizgisi aynı seansın en az iki gerçek barını gerektirir", () => {
  assert.deepEqual(watchReading(quote(20, 1), bars, status, false).spark, [100, 101]);
  assert.equal(watchReading(quote(19, -1), bars, status, false).spark, null);
  assert.equal(watchReading(quote(20, 1), bars, status, true).spark, null);
  assert.equal(watchReading(quote(20, 1), bars.slice(0, 2), status, false).spark, null);
  assert.equal(watchReading({ ...quote(20, 0), tradedAt: null }, bars, status, false).changePct, null);
});

test("favori dağılımı tekil sembolleri aynı tarihte sayar, sıfırı eksikten ayırır", () => {
  const quotes = {
    A: watchReading(quote(20, 0), bars, status, false),
    B: watchReading(quote(20, -2), bars, status, false),
    C: watchReading(quote(19, 10), bars, status, false),
    D: watchReading(quote(16, -12), bars, status, false),
  };
  const live = watchDistribution(["A", "B", "B", "C", "E"], quotes);
  assert.equal(live.day, "2026-10-20");
  assert.deepEqual([live.total, live.counted, live.up, live.down, live.flat], [4, 2, 0, 1, 1]);
  assert.equal(live.lead?.symbol, "B");
  const old = watchDistribution(["C", "D"], quotes);
  assert.equal(old.day, "2026-10-19");
  assert.equal(old.counted, 1);
  assert.equal(old.lead?.symbol, "C");
  assert.equal(watchDistribution(["E"], quotes).day, null);
});
