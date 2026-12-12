import { test } from "node:test";
import assert from "node:assert/strict";
import { barDomain } from "../components/article/bar-scale";

test("yazıdaki kayıp ve kazanç aynı sıfırdan zıt yönlerde aynı ölçekle okunur", () => {
  const bars = barDomain([-3, -1, 0, 1]);
  assert.equal(bars.zero, 75);
  assert.deepEqual(bars.position(-3), { left: 0, width: 75 });
  assert.deepEqual(bars.position(-1), { left: 50, width: 25 });
  assert.deepEqual(bars.position(1), { left: 75, width: 25 });
  assert.deepEqual(bars.position(0), { left: 75, width: 0 });
});

test("tek yönlü ve yatay grafikte sıfır, küçük sayılarda ölçek korunur", () => {
  assert.equal(barDomain([-30, -1]).zero, 100);
  assert.equal(barDomain([1, 30]).zero, 0);
  assert.deepEqual(barDomain([0, 0]).position(0), { left: 0, width: 0 });
  assert.equal(barDomain([0, 0.002]).position(0.001).width, 50);
});
