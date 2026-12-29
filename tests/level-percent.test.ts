import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLevelPercent } from "../lib/utils";

test("düzey yüzdesi: eksi işaretli, artı işaretsiz", () => {
  assert.equal(formatLevelPercent(-0.1, "tr", 2), "−%0,10");
  assert.equal(formatLevelPercent(0.3, "tr", 1), "%0,3");
  assert.equal(formatLevelPercent(-0.2, "en", 1), "−0.2%");
});

test("sıfıra yuvarlanan eksi işaret taşımaz", () => {
  assert.equal(formatLevelPercent(-0.04, "tr", 1), "%0,0");
});
