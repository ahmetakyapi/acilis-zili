import test from "node:test";
import assert from "node:assert/strict";

import { breadthVerdict } from "../lib/market-texture";

/**
 * Sektörler ve Temalar bandının sözü değerin işaretinden gelir (gerekçe
 * `lib/market-texture.ts` başında): hepsinin yükseldiği günde "En Zayıf"
 * başlığı ve kırmızı ok yeşil sayının üstüne konmaz.
 */

test("genişlik hükmü: geniş tabanlı, ağırlıklı, karışık", () => {
  assert.deepEqual(breadthVerdict(11, 0, 11), { verdict: "broadUp", tone: "up" });
  assert.deepEqual(breadthVerdict(9, 2, 11), { verdict: "broadUp", tone: "up" });
  assert.deepEqual(breadthVerdict(8, 3, 11), { verdict: "leanUp", tone: "up" });
  /* Yatay fonlar paydada kalır: 8 yükselen + 3 yatay geniş tabanlı değil. */
  assert.deepEqual(breadthVerdict(8, 0, 11), { verdict: "leanUp", tone: "up" });
  assert.deepEqual(breadthVerdict(6, 5, 11), { verdict: "mixed", tone: "flat" });
  assert.deepEqual(breadthVerdict(3, 8, 11), { verdict: "leanDown", tone: "down" });
  assert.deepEqual(breadthVerdict(0, 11, 11), { verdict: "broadDown", tone: "down" });
  assert.deepEqual(breadthVerdict(0, 0, 0), { verdict: "mixed", tone: "flat" });
});
