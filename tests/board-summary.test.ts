import assert from "node:assert/strict";
import { test } from "node:test";
import { sectorBreadthLine } from "../components/markets/board-summary";
import tr from "../lib/i18n/dictionaries/tr";
import en from "../lib/i18n/dictionaries/en";

const copy = (x: typeof tr.marketExtras) => ({ some: x.sectorsUp, all: x.sectorsUpAll, none: x.sectorsUpNone });

test("sector breadth line counts risers", () => {
  assert.equal(sectorBreadthLine({ up: 9, total: 11 }, copy(tr.marketExtras)), "Son bir ayda 11 sektörün 9 tanesi yükseldi.");
  assert.equal(sectorBreadthLine({ up: 9, total: 11 }, copy(en.marketExtras)), "9 of 11 sectors rose over the past month.");
});

test("sector breadth line says all / none instead of a count", () => {
  assert.equal(sectorBreadthLine({ up: 11, total: 11 }, copy(tr.marketExtras)), "Son bir ayda 11 sektörün hepsi yükseldi.");
  assert.equal(sectorBreadthLine({ up: 0, total: 11 }, copy(tr.marketExtras)), "Son bir ayda 11 sektörün hiçbiri yükselmedi.");
  assert.equal(sectorBreadthLine({ up: 0, total: 11 }, copy(en.marketExtras)), "None of the 11 sectors rose over the past month.");
});

test("sector breadth line is silent without enough data", () => {
  assert.equal(sectorBreadthLine(null, copy(tr.marketExtras)), null);
  assert.equal(sectorBreadthLine({ up: 1, total: 1 }, copy(tr.marketExtras)), null);
});
