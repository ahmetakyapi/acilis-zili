import assert from "node:assert/strict";
import test from "node:test";
import { epsSurprise } from "../components/stock/past-quarters";

test("yarım sentin altındaki fark beklentiye denk sayılır (RKLB −0,08 / −0,08)", () => {
  assert.deepEqual(epsSurprise(-0.0777, -0.08), { kind: "abs", value: 0, direction: "flat" });
  assert.deepEqual(epsSurprise(0.4444, 0.44), { kind: "pct", value: 0, direction: "flat" });
  assert.equal(epsSurprise(-0.09, -0.08)!.direction, "up");
});
