import test from "node:test";
import assert from "node:assert/strict";
import { dayRangeZone, rangePosition } from "../lib/day-range";

/* Şirket kartının gün içi aralık sözü (21 Aralık 2026): yüzde yerine bölge. */

test("bölge: uçlar, yakınlar ve orta", () => {
  assert.equal(dayRangeZone(1), "atHigh");
  assert.equal(dayRangeZone(0.95), "atHigh");
  assert.equal(dayRangeZone(0.843), "nearHigh");
  assert.equal(dayRangeZone(0.67), "nearHigh");
  assert.equal(dayRangeZone(0.5), "middle");
  assert.equal(dayRangeZone(0.34), "middle");
  assert.equal(dayRangeZone(1 / 3), "nearLow");
  assert.equal(dayRangeZone(0.2), "nearLow");
  assert.equal(dayRangeZone(0.05), "atLow");
  assert.equal(dayRangeZone(0), "atLow");
});

test("konum: aralık içi, dışı ve geçersiz", () => {
  assert.equal(rangePosition(338, 336, 340), 0.5);
  assert.equal(rangePosition(336, 336, 340), 0);
  assert.equal(rangePosition(340, 336, 340), 1);
  assert.equal(rangePosition(335, 336, 340), null);
  assert.equal(rangePosition(341, 336, 340), null);
  assert.equal(rangePosition(null, 336, 340), null);
  assert.equal(rangePosition(338, 340, 340), null);
  assert.equal(rangePosition(Number.NaN, 336, 340), null);
});
