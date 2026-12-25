import assert from "node:assert/strict";
import test from "node:test";
import { isFundName } from "../components/earnings/fund-name";
import { DAY_MAIN_FLOOR, DAY_MAIN_MAX, splitDayRows } from "../components/earnings/week/day-split";

const row = (symbol: string, marketCap: number | null) => ({ symbol, marketCap });

test("büyükler (≥ 1 Mr $) piyasa değerine göre üstte, en çok sekiz; kalanlar açılırda aynı sırayla", () => {
  const rows = [
    row("SMALL", 2e8), ...Array.from({ length: 10 }, (_, i) => row("B" + i, (i + 1) * 1e10)),
    row("NULL", null), row("MID", 5e8),
  ];
  const { main, others } = splitDayRows(rows);
  assert.equal(main.length, DAY_MAIN_MAX);
  assert.deepEqual(main.map((r) => r.symbol), ["B9", "B8", "B7", "B6", "B5", "B4", "B3", "B2"]);
  assert.deepEqual(others.map((r) => r.symbol), ["B1", "B0", "MID", "SMALL", "NULL"]);
});

test("büyük şirketi olmayan günde en büyük üçü tam satır", () => {
  const { main, others } = splitDayRows([row("A", 1e6), row("B", 3e8), row("C", null), row("D", 2e8), row("E", 5e7)]);
  assert.equal(main.length, DAY_MAIN_FLOOR);
  assert.deepEqual(main.map((r) => r.symbol), ["B", "D", "E"]);
  assert.deepEqual(others.map((r) => r.symbol), ["A", "C"]);
});

test("aynı sembol bir kez; az şirketli ve boş gün", () => {
  const { main, others } = splitDayRows([row("X", 1e6), row("X", 1e6)]);
  assert.deepEqual(main.map((r) => r.symbol), ["X"]);
  assert.equal(others.length, 0);
  assert.deepEqual(splitDayRows([]), { main: [], others: [] });
});

test("sakin günde baştaki üç satır beklentisi olan şirketlerden seçilir", () => {
  const fund = (symbol: string, marketCap: number) => ({ symbol, marketCap, epsEstimate: null, revenueEstimate: null });
  const day = [fund("HTD", 788e6), fund("PDT", 600e6), { symbol: "FIRMA", marketCap: 50e6, epsEstimate: 0.1, revenueEstimate: null }];
  const { main, others } = splitDayRows(day);
  assert.deepEqual(main.map((r) => r.symbol), ["FIRMA"]);
  assert.deepEqual(others.map((r) => r.symbol), ["HTD", "PDT"]);
});

test("kapalı uçlu fon şirketlerin arkasında; banka ve gayrimenkul ortaklığı fon sayılmaz", () => {
  assert.ok(isFundName("John Hancock Tax Advantaged Dividend Income Fund"));
  assert.ok(isFundName("Eaton Vance Senior Floating-Rate Trust"));
  assert.ok(!isFundName("Northern Trust"));
  assert.ok(!isFundName("Camden Property Trust"));
  const { main } = splitDayRows([{ ...row("HTD", 788e6), name: "Dividend Income Fund" }, { ...row("KUCUK", 5e6), name: "Küçük Şirket" }]);
  assert.deepEqual(main.map((r) => r.symbol), ["KUCUK", "HTD"]);
});
