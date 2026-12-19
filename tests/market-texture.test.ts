import test from "node:test";
import assert from "node:assert/strict";

import { breadthVerdict, pickLabel, themeEndLabel } from "../lib/market-texture";

/**
 * Sektörler ve Temalar bandının sözü değerin işaretinden gelir (gerekçe
 * `lib/market-texture.ts` başında): hepsinin yükseldiği günde "En Zayıf"
 * başlığı ve kırmızı ok yeşil sayının üstüne konmaz.
 */

test("hepsinin yükseldiği gün: sağ uç 'En Az Yükselen', yeşil", () => {
  assert.deepEqual(pickLabel("up", [1.03, 0.98]), { label: "topUp", tone: "up" });
  assert.deepEqual(pickLabel("down", [0.13, 0.2]), { label: "leastUp", tone: "up" });
});

test("hepsinin düştüğü gün: sol uç 'En Az Düşen', kırmızı", () => {
  assert.deepEqual(pickLabel("up", [-0.1, -0.3]), { label: "leastDown", tone: "down" });
  assert.deepEqual(pickLabel("down", [-1.4, -1.1]), { label: "topDown", tone: "down" });
});

test("karışık gün: uçlar tek yönlüyse adlandırılır, karışıksa nötr", () => {
  assert.deepEqual(pickLabel("up", [1.03, 0.98]), { label: "topUp", tone: "up" });
  assert.deepEqual(pickLabel("down", [-1.25, 0.76]), { label: "weakest", tone: "flat" });
  assert.deepEqual(pickLabel("up", [0.4, -0.2]), { label: "strongest", tone: "flat" });
  /* Sıfır yön değil: "en çok yükselen" altında %0,00 yalan olurdu. */
  assert.deepEqual(pickLabel("up", [0.5, 0]), { label: "strongest", tone: "flat" });
  assert.deepEqual(pickLabel("down", []), { label: "weakest", tone: "flat" });
});

test("tema uçları: pozitif medyanlı en zayıf tema 'En Az Yükselen'", () => {
  assert.equal(themeEndLabel("top", 5.76), "strongest");
  assert.equal(themeEndLabel("bottom", 0.24), "leastUp");
  assert.equal(themeEndLabel("bottom", -0.55), "weakest");
  assert.equal(themeEndLabel("top", -0.12), "leastDown");
  assert.equal(themeEndLabel("bottom", 0), "weakest");
  assert.equal(themeEndLabel("top", null), "strongest");
});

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
