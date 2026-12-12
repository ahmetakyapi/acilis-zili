import assert from "node:assert/strict";
import test from "node:test";
import { sparkPath } from "../components/admin/spark-path";

test("yönetim grafiği ölçümsüz günün üzerinden çizgi ve alan geçirmez", () => {
  const frame = sparkPath([1, 2, 3, null, 5, 0], 1, 28);
  assert.equal(frame?.curr, "M20.00,16.40L40.00,11.60M80.00,2.00L100.00,26.00");
  assert.equal(frame?.area, "M20.00,28L20.00,16.40L40.00,11.60L40.00,28ZM80.00,28L80.00,2.00L100.00,26.00L100.00,28Z");
});
test("gerçek sıfır korunur, eksik son nokta ile çizim uzamaz", () => {
  const frame = sparkPath([1, 0, NaN, 3, Infinity], 0, 28);
  assert.equal(frame?.lastX, 75);
  assert.equal(frame?.area.match(/Z/g)?.length, 1);
  assert.equal(sparkPath([null, NaN, 3], 0, 28), null);
});
