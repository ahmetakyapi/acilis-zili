import test from "node:test";
import assert from "node:assert/strict";

import {
  averageRows,
  averagesSentence,
  baseBars,
  sessionHalfWidths,
  splitIntro,
  targetLine,
  targetScale,
} from "../components/stock/stock-lines";
import { stockHeroEn, stockHeroTr } from "../lib/i18n/dictionaries/stock-hero";
import { stockVisualsTr } from "../lib/i18n/dictionaries/stock-visuals";

/**
 * Hisse sayfasının cümleleri ve işaret kararları (components/stock/stock-lines.ts).
 * Değişmezler: yön metni işaretten gelir; yuvarlanınca sıfır olan değer
 * yönsüz okunur; puan/konum ile gerçek değer karışmaz.
 */

test("analist ölçeği: dört değer aynı eksende, fiyat aralık dışındaysa eksen onu kapsar", () => {
  const s = targetScale({ price: 100, mean: 120, low: 90, high: 150 })!;
  assert.equal(s.min, 90);
  assert.equal(s.max, 150);
  assert.equal(s.low, 0);
  assert.equal(s.high, 100);
  assert.ok(Math.abs(s.price - (10 / 60) * 100) < 1e-9);
  assert.ok(Math.abs(s.upside - 20) < 1e-9);
  const outside = targetScale({ price: 200, mean: 120, low: 90, high: 150 })!;
  assert.equal(outside.price, 100);
  assert.ok(outside.upside < 0);
  assert.equal(targetScale({ price: null, mean: 120, low: null, high: null }), null);
  const lone = targetScale({ price: 100, mean: 100, low: null, high: null })!;
  assert.ok(lone.min < 100 && lone.max > 100);
  assert.equal(lone.low, null);
});

test("analist cümlesi: yön işaretten, yakınsa nötr", () => {
  assert.equal(targetLine(20, stockHeroTr, "tr"), "Analistlerin ortalama hedefi bugünkü fiyattan %20,0 yüksek.");
  assert.equal(targetLine(-7.25, stockHeroTr, "tr"), "Analistlerin ortalama hedefi bugünkü fiyattan %7,3 düşük.");
  assert.equal(targetLine(0.2, stockHeroTr, "tr"), "Ortalama hedef fiyata çok yakın.");
});

test("ortalamalar: taraf ve uzaklık fiyattan, eksik ortalama düşer", () => {
  const rows = averageRows(110, [
    { window: 50, value: 100 },
    { window: 100, value: 120 },
    { window: 200, value: null },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.side, "above");
  assert.ok(Math.abs(rows[0]!.distance - 10) < 1e-9);
  assert.equal(rows[1]!.side, "below");
  assert.equal(averageRows(null, [{ window: 50, value: 100 }]).length, 0);
  assert.equal(averageRows(100, [{ window: 50, value: 100 }])[0]!.side, "above");
});

test("tanıtım: ilk cümle görünür, kısa kalan bölünmez", () => {
  const long = "Walmart dünyanın en büyük perakendecisidir. Mağaza ağının üzerine hızla büyüyen e-ticaret, reklam ve pazar yeri gelirleri ekleniyor.";
  const split = splitIntro(long);
  assert.equal(split.lead, "Walmart dünyanın en büyük perakendecisidir.");
  assert.match(split.rest!, /^Mağaza ağının/);
  assert.deepEqual(splitIntro("Tek cümlelik tanıtım."), { lead: "Tek cümlelik tanıtım.", rest: null });
  assert.deepEqual(splitIntro("Kısa. Çok kısa."), { lead: "Kısa. Çok kısa.", rest: null });
  assert.deepEqual(splitIntro(null), { lead: "", rest: null });
});

test("tabana oturan çubuklar: ölçek en büyük değer, negatif/eksik çizilmez", () => {
  assert.deepEqual(baseBars([50, 100, null, -5]), [50, 100, null, null]);
  assert.deepEqual(baseBars([null, -1]), [null, null]);
  assert.equal(baseBars([0.1, 100])[0], 2);
});

test("seans çubukları: sıfırdan iki yana, en büyük değişim yarım genişlik", () => {
  assert.deepEqual(sessionHalfWidths([2, -1, 0]), [50, 25, 0]);
  /* Sakin haftada taban %0,5: %0,1'lik gün tam çubuk olmaz. */
  assert.deepEqual(sessionHalfWidths([0.1, -0.25]), [10, 25]);
});

test("sözlük: iki dilde aynı anahtarlar", () => {
  assert.deepEqual(Object.keys(stockHeroEn).sort(), Object.keys(stockHeroTr).sort());
});

test("ortalama cümlesi: hepsi üstte/altta tek kalıp, karışıkta iki parça", () => {
  const all = (side: "above" | "below") => [50, 100, 200].map((window) => ({ window, side }));
  assert.equal(averagesSentence(all("above"), stockVisualsTr), "Fiyat üç ortalamanın da üstünde.");
  assert.equal(averagesSentence(all("below"), stockVisualsTr), "Fiyat üç ortalamanın da altında.");
  assert.equal(
    averagesSentence([{ window: 50, side: "below" }, { window: 100, side: "below" }, { window: 200, side: "above" }], stockVisualsTr),
    "Fiyat 200 günlük ortalamanın üstünde, 50 ve 100 günlüğün altında.",
  );
  assert.equal(averagesSentence([{ window: 50, side: "below" }], stockVisualsTr), "Fiyat 50 günlük ortalamanın altında.");
  assert.equal(averagesSentence([], stockVisualsTr), null);
});
