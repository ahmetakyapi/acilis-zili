import test from "node:test";
import assert from "node:assert/strict";
import {
  expectedFromNote,
  parseMoneyFigure,
  reactionRatio,
  reactionScale, robustScale,
  sourceHost,
  splitPoint,
} from "../lib/analysis-visuals";

/* Künyeler 25 Ekim'deki canlı kayıtlardan (META 3Ç 2026, TSLA, ADBE). */

test("para künyesi iki dilde okunur", () => {
  assert.equal(parseMoneyFigure("64,60 Mr $"), 64.6e9);
  assert.equal(parseMoneyFigure("3,83 $"), 3.83);
  assert.equal(parseMoneyFigure("443 Mn $"), 443e6);
  assert.equal(parseMoneyFigure("−2,12 Mr $"), -2.12e9);
  assert.equal(parseMoneyFigure("1.250,5 Mn $"), 1250.5e6);
  assert.equal(parseMoneyFigure("$64.60B"), 64.6e9);
  assert.equal(parseMoneyFigure("$0.94"), 0.94);
  assert.equal(parseMoneyFigure("−$2.12B"), -2.12e9);
  assert.equal(parseMoneyFigure("$1,250.5M"), 1250.5e6);
});

test("para olmayan değer okunmaz", () => {
  assert.equal(parseMoneyFigure("%20,1"), null);
  assert.equal(parseMoneyFigure("2.573 Mn"), null);
  assert.equal(parseMoneyFigure("3,64 Mr kişi"), null);
  assert.equal(parseMoneyFigure(""), null);
  assert.equal(parseMoneyFigure(null), null);
});

test("beklenti yalnız açık sayıdan okunur", () => {
  assert.deepEqual(expectedFromNote("Beklenti 63,4 Mr $ · %1,9 Aştı"), { text: "63,4 Mr $", value: 63.4e9 });
  assert.deepEqual(expectedFromNote("▲ %13 Yıllık · Beklenti 6,69 Mr $"), { text: "6,69 Mr $", value: 6.69e9 });
  assert.deepEqual(expectedFromNote("Estimate $5.46 · 29.9% Below"), { text: "$5.46", value: 5.46 });
  /* Yüzde kalıbından beklenti TÜRETİLMEZ. */
  assert.equal(expectedFromNote("▲ %55 Yıllık · Beklentiyi %5,8 Aştı"), null);
  assert.equal(expectedFromNote("Beklentinin %1 Üzerinde"), null);
  assert.equal(expectedFromNote(null), null);
});

test("madde başı yalnız kalıp varsa ayrılır", () => {
  assert.deepEqual(
    splitPoint("Serbest nakit akışı eksi 2,12 milyar dolara döndü; yatırım harcaması faaliyet nakdinden hızlı büyüyor."),
    { lead: "Serbest nakit akışı eksi 2,12 milyar dolara döndü", rest: "Yatırım harcaması faaliyet nakdinden hızlı büyüyor." },
  );
  assert.deepEqual(splitPoint("Stok günü dokuz gün artarak 129'a çıktı."), {
    lead: null,
    rest: "Stok günü dokuz gün artarak 129'a çıktı.",
  });
  /* Çok kısa baş başlık sayılmaz. */
  assert.equal(splitPoint("Not: kısa").lead, null);
});

test("kaynak alan adı", () => {
  assert.equal(sourceHost("https://www.investor.atmeta.com/news/x"), "investor.atmeta.com");
  assert.equal(sourceHost("not a url"), null);
  assert.equal(sourceHost(null), null);
});

test("ortak tepki ölçeği", () => {
  assert.equal(reactionScale([1.8, -4.2, null]), 5);
  assert.equal(reactionScale([12.4, -3]), 15);
  assert.equal(reactionScale([]), 5);
  assert.ok(Math.abs(reactionRatio(-4.2, 5) + 0.84) < 1e-9);
  assert.equal(reactionRatio(30, 15), 1);
});

test("robustScale: tek aykırı ölçeği ezmiyor, boş liste tabana iner", () => {
  const values = [7, 10, 12, 14, 17, 21, 33, 36, 378];
  assert.equal(robustScale(values), 40);
  assert.equal(reactionScale(values), 380);
  assert.equal(robustScale([]), 5);
  assert.equal(robustScale([null, undefined, -3]), 5);
});
