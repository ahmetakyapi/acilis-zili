import test from "node:test";
import assert from "node:assert/strict";

import {
  averageRows,
  averagesSentence,
  bandDistance,
  baseBars,
  heroStatusLine,
  sessionHalfWidths,
  splitIntro,
  targetLine,
  targetScale,
  week52Line,
} from "../components/stock/stock-lines";
import { stockHeroEn, stockHeroTr } from "../lib/i18n/dictionaries/stock-hero";
import { stockVisualsTr } from "../lib/i18n/dictionaries/stock-visuals";

/**
 * Hisse sayfasının cümleleri ve işaret kararları (components/stock/stock-lines.ts).
 * Değişmezler: yön metni işaretten gelir; yuvarlanınca sıfır olan değer
 * yönsüz okunur; puan/konum ile gerçek değer karışmaz.
 */

test("durum cümlesi: hafta yükselişi + zirveden uzaklık", () => {
  const line = heroStatusLine({ weekPct: 1.68, marketWeekPct: 1.63, fromHighPct: 23.1, fromLowPct: 67 }, stockHeroTr, "tr");
  assert.equal(line, "Son 5 seansta %1,7 yükseldi; 52 haftalık zirvesinin %23 altında.");
});

test("durum cümlesi: piyasadan belirgin ayrışma eklenir, küçük fark eklenmez", () => {
  const behind = heroStatusLine({ weekPct: -0.32, marketWeekPct: 1.63, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr");
  assert.equal(behind, "Son 5 seansta %0,3 düştü, S&P 500'ün gerisinde.");
  const ahead = heroStatusLine({ weekPct: 3, marketWeekPct: 1, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr");
  assert.match(ahead!, /S&P 500'ün önünde/);
  const close = heroStatusLine({ weekPct: 1.2, marketWeekPct: 1, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr");
  assert.doesNotMatch(close!, /S&P/);
});

test("durum cümlesi: %0,0 yazılmaz, yatay okunur", () => {
  const line = heroStatusLine({ weekPct: 0.04, marketWeekPct: null, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr");
  assert.equal(line, "Son 5 seansta yatay kaldı.");
});

test("durum cümlesi: uçlara yakınlık; hafta yoksa yalnız konum, büyük harfle", () => {
  assert.equal(
    heroStatusLine({ weekPct: null, marketWeekPct: null, fromHighPct: 0.4, fromLowPct: 80 }, stockHeroTr, "tr"),
    "52 haftalık zirvesine çok yakın.",
  );
  assert.equal(
    heroStatusLine({ weekPct: null, marketWeekPct: null, fromHighPct: 40, fromLowPct: 1 }, stockHeroEn, "en"),
    "Close to its 52-week low.",
  );
  assert.equal(heroStatusLine({ weekPct: null, marketWeekPct: null, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr"), null);
});

test("durum cümlesi: yüzde hapta yazılıyken cümle yalnız piyasaya göre farkı söyler", () => {
  const pill = { weekInPill: true };
  // İnceleme senaryosu: hap "+%1,7", şerit "Tepeye %23 uzakta"; cümle ikisini tekrar etmez.
  const ahead = heroStatusLine({ weekPct: 3.8, marketWeekPct: 1.7, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr", pill);
  assert.equal(ahead, "Son 5 seansta S&P 500'ün 2,1 puan önünde.");
  assert.doesNotMatch(ahead!, /%/);
  assert.equal(
    heroStatusLine({ weekPct: -0.32, marketWeekPct: 1.63, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr", pill),
    "Son 5 seansta S&P 500'ün 2,0 puan gerisinde.",
  );
  assert.equal(
    heroStatusLine({ weekPct: 1.68, marketWeekPct: 1.63, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr", pill),
    "Son 5 seansta S&P 500'le başa baş.",
  );
  assert.equal(
    heroStatusLine({ weekPct: 3, marketWeekPct: 1, fromHighPct: null, fromLowPct: null }, stockHeroEn, "en", pill),
    "2.0 points ahead of the S&P 500 over 5 sessions.",
  );
  // Piyasa kıyası yoksa cümle yok: hap yüzdeyi zaten söylüyor.
  assert.equal(heroStatusLine({ weekPct: 1.68, marketWeekPct: null, fromHighPct: null, fromLowPct: null }, stockHeroTr, "tr", pill), null);
});

test("52 hafta: uzaklık yalnız fiyat bandın içindeyse", () => {
  const d = bandDistance(150, 100, 200)!;
  assert.equal(Math.round(d.fromLow), 50);
  assert.equal(Math.round(d.fromHigh), 25);
  assert.equal(bandDistance(250, 100, 200), null);
  assert.equal(bandDistance(null, 100, 200), null);
  assert.equal(bandDistance(150, 0, 200), null);
});

test("52 hafta cümlesi: tepeye uzaklık, uçlarda adıyla", () => {
  assert.equal(week52Line({ fromLow: 67.2, fromHigh: 23.1 }, stockHeroTr, "tr"), "Tepeye %23 uzakta, dipten %67 yukarıda.");
  assert.equal(week52Line({ fromLow: 80, fromHigh: 0.3 }, stockHeroTr, "tr"), "Fiyat yılın tepesinde.");
  assert.equal(week52Line({ fromLow: 0.2, fromHigh: 40 }, stockHeroTr, "tr"), "Fiyat yılın dibinde, tepeye %40 uzakta.");
  assert.equal(week52Line(null, stockHeroTr, "tr"), null);
});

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
