import test from "node:test";
import assert from "node:assert/strict";
import { EXCERPT_CHARS, plainInline, storyExcerpt } from "../lib/story-excerpt";

test("storyExcerpt: gövdenin ilk düz paragrafını işaretsiz verir", () => {
  const head = [
    "## Ne Oldu",
    "",
    "Kısa satır.",
    "",
    "Meclis paketi **331-0** geçirdi ve [ASML](/hisse/ASML) Amsterdam'da geriledi; yasa imzayla yürürlüğe girecek.",
  ].join("\n");
  assert.equal(
    storyExcerpt(head, "tr"),
    "Meclis paketi 331-0 geçirdi ve ASML Amsterdam'da geriledi; yasa imzayla yürürlüğe girecek.",
  );
});

test("storyExcerpt: özetle aynı başlayan paragrafı atlar", () => {
  const text = "Amazon, Beaver Valley santralinin 1.872 megavatlık üretiminin tamamını bağladı ve sözleşme yirmi yıl sürüyor.";
  assert.equal(storyExcerpt(text, "tr", text), null);
});

test("storyExcerpt: kesilmiş son bloğu almaz", () => {
  const head = "Uzun bir paragraf ".repeat(60).slice(0, EXCERPT_CHARS);
  assert.equal(storyExcerpt(head, "tr"), null);
});

test("storyExcerpt: boş gövdede null", () => {
  assert.equal(storyExcerpt(null, "tr"), null);
});

test("plainInline: satır içi işaretleri ayıklar", () => {
  assert.equal(plainInline("*eğik* `kod` __kalın__"), "eğik kod kalın");
});
