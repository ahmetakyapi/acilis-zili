import test from "node:test";
import assert from "node:assert/strict";
import { byCapDesc, dayBadge, FEATURED_MAX, splitDay, SPARSE_FEATURED } from "../lib/earnings-day-list";

const row = (symbol: string, marketCap: number | null, pinned = false) => ({ symbol, marketCap, pinned });

test("tam satır: ≥ 1 Mr $ olanlar piyasa değerine göre, kalanlar katlamada", () => {
  const { featured, rest } = splitDay([row("SMALL", 4e8), row("MID", 3e9), row("BIG", 2e11), row("NONE", null)]);
  assert.deepEqual(featured.map((r) => r.symbol), ["BIG", "MID"]);
  assert.deepEqual(rest.map((r) => r.symbol), ["SMALL", "NONE"]);
});

test("tam satır en fazla sekiz; fazlası katlamanın başında", () => {
  const rows = Array.from({ length: 11 }, (_, i) => row(`S${i}`, (20 - i) * 1e9));
  const { featured, rest } = splitDay(rows);
  assert.equal(featured.length, FEATURED_MAX);
  assert.equal(rest[0].symbol, "S8");
  assert.equal(featured.length + rest.length, rows.length);
});

test("büyük şirketi olmayan gün: en büyük üçü tam satır", () => {
  const rows = [row("A", 1e8), row("B", 5e8), row("C", null), row("D", 3e8), row("E", 2e7)];
  const { featured, rest } = splitDay(rows);
  assert.equal(featured.length, SPARSE_FEATURED);
  assert.deepEqual(featured.map((r) => r.symbol), ["B", "D", "A"]);
  assert.deepEqual(rest.map((r) => r.symbol), ["E", "C"]);
});

test("işaretli (takip/spotlight) şirket değer şartı olmadan tam satır, sırası değerinden", () => {
  const { featured, rest } = splitDay([row("BIG", 5e10), row("TINY", 2e8, true), row("SMALL", 4e8), row("ONDS", null, true)]);
  assert.deepEqual(featured.map((r) => r.symbol), ["BIG", "TINY", "ONDS"]);
  assert.deepEqual(rest.map((r) => r.symbol), ["SMALL"]);
});

test("sıralama: bilinmeyen değer sonda, eşitlikte sembol", () => {
  const sorted = [row("Z", 1e9), row("A", 1e9), row("N", null)].sort(byCapDesc).map((r) => r.symbol);
  assert.deepEqual(sorted, ["A", "Z", "N"]);
});

test("gün rozeti yalnız bugün, yarın ve dün", () => {
  assert.equal(dayBadge(0), "today");
  assert.equal(dayBadge(1), "tomorrow");
  assert.equal(dayBadge(-1), "yesterday");
  assert.equal(dayBadge(2), null);
  assert.equal(dayBadge(-4), null);
});

test("beklentisi olmayan büyük fon tam satıra girmez; yalnız fon günü tam satırsız", () => {
  const rows = [
    { symbol: "FND", marketCap: 2e9, hasEstimate: false },
    { symbol: "CO", marketCap: 1.5e9, hasEstimate: true },
  ];
  assert.deepEqual(splitDay(rows).featured.map((r) => r.symbol), ["CO"]);
  const funds = [
    { symbol: "A", marketCap: 5e8, hasEstimate: false },
    { symbol: "B", marketCap: 4e8, hasEstimate: false },
  ];
  assert.equal(splitDay(funds).featured.length, 0);
  assert.equal(splitDay(funds).rest.length, 2);
});
