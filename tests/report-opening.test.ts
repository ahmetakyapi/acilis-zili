import test from "node:test";
import assert from "node:assert/strict";
import { foldAtSentence, reportStatusLine, splitSentences } from "../lib/report-opening";
import { analysisVisualsEn, analysisVisualsTr } from "../lib/i18n/dictionaries/analysis-visuals";

/* Metinler canlı kayıtlardan (ORCL 2Ç FY2027, MU 1Ç FY2027; 19 Aralık 2026). */

test("cümle sınırı: ondalık virgül ve sıra sayısı bölünmez", () => {
  const text =
    "Şirket 3. çeyrekte gelirin yıllık %36-40 artmasını bekliyor. Orta nokta 23,72 milyar dolar ve piyasa beklentisinin %1,6 üzerinde. Bu, 3. ve 4. çeyrek için iyi.";
  assert.deepEqual(splitSentences(text), [
    "Şirket 3. çeyrekte gelirin yıllık %36-40 artmasını bekliyor.",
    "Orta nokta 23,72 milyar dolar ve piyasa beklentisinin %1,6 üzerinde.",
    "Bu, 3. ve 4. çeyrek için iyi.",
  ]);
});

test("cümle sınırı: büyük harfle devam eden sıra sayısı bölünmez, yıl bölünür", () => {
  assert.deepEqual(splitSentences("Şirket 3. Çeyrekte rekor kırdı. Hisse yükseldi."), [
    "Şirket 3. Çeyrekte rekor kırdı.",
    "Hisse yükseldi.",
  ]);
  assert.deepEqual(splitSentences("Gelir 2025 yılında arttı, hedef 2026. Şirket iyimser."), [
    "Gelir 2025 yılında arttı, hedef 2026.",
    "Şirket iyimser.",
  ]);
});

test("cümle sınırı: kalın ve bağlantı biçimi iki parçaya bölünmez", () => {
  const bold = "**Gelir arttı. Marj genişledi.** Hisse yükseldi.";
  assert.deepEqual(splitSentences(bold), ["**Gelir arttı. Marj genişledi.**", "Hisse yükseldi."]);
  const link = "Ayrıntı [şirketin açıklaması. Tam metin](https://example.com) içinde. Son cümle.";
  assert.deepEqual(splitSentences(link), ["Ayrıntı [şirketin açıklaması. Tam metin](https://example.com) içinde.", "Son cümle."]);
  /* Katlama da biçimi bölmez: görünen kısımda çıplak `**` kalmaz. */
  const { lead, rest } = foldAtSentence(`${bold} ${"Uzun bir ek cümle. ".repeat(6).trim()}`, 40);
  assert.equal(lead.split("**").length % 2, 1);
  assert.equal(rest.split("**").length % 2, 1);
});

test("cümle sınırı: tırnak ve para birimiyle biten cümle", () => {
  assert.deepEqual(splitSentences("Gelir 22,09 Mr $. “Talep güçlü.” Hisse yükseldi."), [
    "Gelir 22,09 Mr $.",
    "“Talep güçlü.”",
    "Hisse yükseldi.",
  ]);
});

test("katlama sayının ortasından ya da cümlenin ortasından kesmez", () => {
  const text =
    "Kalan edim yükümlülüğü 638 milyar dolar. Bu sayı bir yıl öncesine göre 115 milyar dolar, yani %22 yüksek. Ancak ağustos sonundaki 664 milyar dolara göre %3,9 geriledi. Şirket bunun zamanlamadan kaynaklandığını söyledi.";
  const { lead, rest } = foldAtSentence(text, 120);
  assert.equal(lead, "Kalan edim yükümlülüğü 638 milyar dolar. Bu sayı bir yıl öncesine göre 115 milyar dolar, yani %22 yüksek.");
  assert.ok(rest.startsWith("Ancak ağustos"));
  assert.equal(`${lead} ${rest}`, text);
});

test("tek uzun cümle bütçeyi aşsa da bütün görünür", () => {
  const long = `${"Uzun bir cümle ".repeat(20).trim()}. Kısa ikinci cümle.`;
  const { lead, rest } = foldAtSentence(long, 60);
  assert.ok(lead.endsWith("cümle."));
  assert.equal(rest, "Kısa ikinci cümle.");
});

test("bütçeye yakın metin katlanmaz", () => {
  const text = "Gelir beklentiyi aştı. Marj genişledi.";
  assert.deepEqual(foldAtSentence(text, 30), { lead: text, rest: "" });
});

test("durum cümlesi: hepsi olumlu", () => {
  assert.equal(
    reportStatusLine({ epsSurprisePct: 3.9, revenueYoyPct: 366, reactionPct: 7.2 }, analysisVisualsTr.opening, "tr"),
    "Kâr beklentiyi aştı, gelir hızla büyüyor; hisse ilk tepkide yükseldi.",
  );
});

test("durum cümlesi: tepki ters yönde ise bağlaç", () => {
  assert.equal(
    reportStatusLine({ epsSurprisePct: 20, revenueYoyPct: 13.4, reactionPct: -4.9 }, analysisVisualsTr.opening, "tr"),
    "Kâr beklentiyi aştı, gelir büyüyor; ama hisse ilk tepkide geriledi.",
  );
  assert.equal(
    reportStatusLine({ epsSurprisePct: -2, revenueYoyPct: -6, reactionPct: 3 }, analysisVisualsEn.opening, "en"),
    "Earnings missed estimates, revenue is shrinking; but the stock rose on the first reaction.",
  );
});

test("durum cümlesi: yatay bantlar ve eksik alanlar", () => {
  assert.equal(
    reportStatusLine({ epsSurprisePct: 0.2, revenueYoyPct: 1, reactionPct: null }, analysisVisualsTr.opening, "tr"),
    "Kâr beklentiye denk geldi, gelir yatay seyrediyor.",
  );
  assert.equal(
    reportStatusLine({ epsSurprisePct: null, revenueYoyPct: null, reactionPct: -1.2 }, analysisVisualsTr.opening, "tr"),
    "Hisse ilk tepkide geriledi.",
  );
  assert.equal(reportStatusLine({ epsSurprisePct: null, revenueYoyPct: null, reactionPct: null }, analysisVisualsTr.opening, "tr"), null);
});
