import test from "node:test";
import assert from "node:assert/strict";
import { allocationSlices, pricedCount, sliceLengths } from "../components/portfolio/allocation";

const row = (symbol: string, valueUsd: number | null) => ({ symbol, valueUsd, logoUrl: null });

test("aynı sembolün partileri birleşir, fiyatı eksik ve geçersiz kayıt paydada yok", () => {
  const slices = allocationSlices([row("A", 50), row("B", 20), row("A", 30), row("X", null), row("Y", NaN)], "Diğer");
  assert.equal(pricedCount(slices), 2);
  assert.deepEqual(slices.map(s => [s.label, s.pct]), [["A", 80], ["B", 20]]);
  assert.deepEqual(allocationSlices([row("X", null)], "Diğer"), []);
});

test("tek dilim tam çevre, küçük pay ve diğerleri de görünür", () => {
  const full = allocationSlices([row("A", 42)], "Diğer");
  assert.deepEqual(sliceLengths(full), [{ start: 0, length: 100 }]);
  const slices = allocationSlices([9000, 700, 290, 7, 2, 1].map((v, i) => row(String(i), v)), "Diğer");
  assert.equal(pricedCount(slices), 6);
  assert.equal(slices.at(-1)?.restCount, 2);
  const arcs = sliceLengths(slices);
  assert.ok(arcs.every((arc, index) => arc.length > 0 && arc.length <= slices[index].pct));
  assert.ok(Math.abs(arcs[4].start - 99.97) < 1e-8);
});
