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
  "MU", "SNDK", "NVDA", "SPCX", "TSLA", "AAPL",
  "GOOGL", "META", "NBIS", "BE", "RKLB", "MRVL",
];
const additions = ["DELL", "LLY", "ANT"];
const archived = ["AMD", "INTC", "PLTR", "ONDS"];

test("Teknik takip listesi yeni üç şirket ve korunan on iki şirketi birer kez içerir", () => {
  assert.deepEqual([...TECHNICAL_SYMBOLS].sort(), [...retained, ...additions].sort());
  for (const symbol of TECHNICAL_SYMBOLS) {
    assert.equal(isTechnicalSymbol(symbol), true);
    assert.equal(isReadableTechnicalSymbol(symbol), true);
    assert.equal(isArchivedTechnicalSymbol(symbol), false);
  }
});

test("Eski teknik bağlantılar okunur, arşiv ve liste dışı şirketler yazılamaz", () => {
  for (const symbol of archived) {
    assert.equal(isTechnicalSymbol(symbol), false);
    assert.equal(isArchivedTechnicalSymbol(symbol), true);
    assert.equal(isReadableTechnicalSymbol(symbol), true);
    assert.equal(technicalHref(symbol), `/teknik-analiz/${symbol.toLowerCase()}`);
  }
  assert.equal(isReadableTechnicalSymbol("GOOG"), false);
  assert.equal(isTechnicalSymbol("GOOG"), false);
});

test("Arşivdeki yayınlar yeni şirketleri yayımlanmış saydırmaz", () => {
  const published = [...retained, ...archived];
  assert.deepEqual(pendingSymbols(published), additions);
  assert.deepEqual(pendingSymbols([...published, "LLY"]), ["DELL", "ANT"]);
  assert.deepEqual(pendingSymbols([...published, ...additions]), []);
});
