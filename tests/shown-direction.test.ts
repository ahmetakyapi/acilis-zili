import assert from "node:assert/strict";
import test from "node:test";
import { shownDirection } from "@/lib/utils";

test("yön görünen sayıdan okunur: sıfıra yuvarlanan değişim nötr", () => {
  assert.equal(shownDirection(0.004), "flat");
  assert.equal(shownDirection(-0.004), "flat");
  assert.equal(shownDirection(0.006), "up");
  assert.equal(shownDirection(-0.31), "down");
  assert.equal(shownDirection(0.04, 1), "flat");
  assert.equal(shownDirection(-10), "down");
  for (const empty of [null, undefined, Number.NaN]) assert.equal(shownDirection(empty), "flat");
});
