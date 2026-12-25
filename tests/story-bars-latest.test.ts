import test from "node:test";
import assert from "node:assert/strict";
import { namesDate, shownBarItems } from "../lib/story-signature";

const anthropic = [
  { name: "18 Kasım halka arz" },
  { name: "25 Kasım gün içi dip" },
  { name: "3 Aralık" },
  { name: "10 Aralık" },
  { name: "18 Aralık" },
];

test("namesDate: gün ve ay adı", () => {
  assert.ok(namesDate("18 Kasım halka arz"));
  assert.ok(namesDate("3 Aralık"));
  assert.ok(namesDate("Dec 3"));
  assert.ok(namesDate("25 January close"));
  assert.ok(!namesDate("Nebius"));
  assert.ok(!namesDate("Pazartesi öncesi"));
  assert.ok(!namesDate("2027 İlk Yarı"));
});

test("zaman serisinde ilk satır ve en son satırlar", () => {
  assert.deepEqual(shownBarItems(anthropic, 3).map((i) => i.name), ["18 Kasım halka arz", "10 Aralık", "18 Aralık"]);
  assert.deepEqual(shownBarItems(anthropic, 4).map((i) => i.name), ["18 Kasım halka arz", "3 Aralık", "10 Aralık", "18 Aralık"]);
});

test("sıralama çubuğunda ilk N", () => {
  const ranks = [{ name: "Nebius" }, { name: "Nvidia" }, { name: "AMD" }, { name: "Micron" }];
  assert.deepEqual(shownBarItems(ranks, 3).map((i) => i.name), ["Nebius", "Nvidia", "AMD"]);
});

test("sığan blok olduğu gibi", () => {
  assert.equal(shownBarItems(anthropic.slice(0, 3), 3).length, 3);
});
