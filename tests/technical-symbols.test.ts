import assert from "node:assert/strict";
import test from "node:test";
import {
  TECHNICAL_SYMBOLS,
  isArchivedTechnicalSymbol,
  isReadableTechnicalSymbol,
  isTechnicalSymbol,
  pendingSymbols,
  technicalHref,
} from "../lib/technical";

const retained = [
  "MU", "SNDK", "NVDA", "AMD", "INTC", "SPCX", "TSLA", "AAPL",
  "GOOGL", "META", "PLTR", "NBIS", "BE", "RKLB", "ONDS", "MRVL",
];
const additions = ["DELL", "LLY", "ANT", "SOFI"];

test("Teknik takip listesi yeni ve önceden izlenen şirketleri birer kez içerir", () => {
  assert.deepEqual([...TECHNICAL_SYMBOLS].sort(), [...retained, ...additions].sort());
  assert.equal(TECHNICAL_SYMBOLS[19], "SOFI");
  for (const symbol of TECHNICAL_SYMBOLS) {
    assert.equal(isTechnicalSymbol(symbol), true);
    assert.equal(isReadableTechnicalSymbol(symbol), true);
    assert.equal(isArchivedTechnicalSymbol(symbol), false);
  }
});

test("Önceki dört şirketin bağlantıları değişmez ve yeni analiz kabul edilir", () => {
  for (const symbol of ["AMD", "INTC", "PLTR", "ONDS"]) {
    assert.equal(isTechnicalSymbol(symbol), true);
    assert.equal(isArchivedTechnicalSymbol(symbol), false);
    assert.equal(isReadableTechnicalSymbol(symbol), true);
    assert.equal(technicalHref(symbol), `/teknik-analiz/${symbol.toLowerCase()}`);
  }
  assert.equal(isReadableTechnicalSymbol("GOOG"), false);
  assert.equal(isTechnicalSymbol("GOOG"), false);
});

test("İlk yayını bekleyenler takip sırasını korur", () => {
  assert.deepEqual(pendingSymbols(retained), additions);
  assert.deepEqual(pendingSymbols([...retained, "LLY"]), ["DELL", "ANT", "SOFI"]);
  assert.deepEqual(pendingSymbols(TECHNICAL_SYMBOLS.slice(0, -1)), ["SOFI"]);
  assert.deepEqual(pendingSymbols([...retained, ...additions]), []);
});
