import test from "node:test";
import assert from "node:assert/strict";
import { parseBlocks, type Block } from "../components/article/parse-blocks";
import {
  formatPoints,
  formatShiftChange,
  normalizeFigure,
  parsePercentFigure,
  shiftChange,
  shiftScale,
  shiftTone,
  signatureFigures,
  storyHighlights,
  tieScores,
  splitFigureUnit,
} from "../lib/story-figures";

/* Mercek rakamlarının ortak yazımı (lib/story-figures.ts, 22 Aralık 2026). */

type Shift = Extract<Block, { kind: "shift" }>;
const shift = (body: string, locale = "tr"): Shift => {
  const block = parseBlocks(`::: oncesi Pay\n${body}\n:::`, locale)[0];
  assert.equal(block?.kind, "shift");
  return block as Shift;
};

test("öncesi-sonrası: yüzde değerlerde fark PUAN, göreli yüzde değil", () => {
  const block = shift("%52 | Pazartesi öncesi\n%81 | Amazon sözleşmesi sonrası");
  assert.equal(block.deltaPct, null);
  assert.equal(block.deltaPoints, 29);
  assert.deepEqual(shiftChange(block), { unit: "pts", value: 29 });
  assert.equal(shiftTone(block), "up");
  assert.equal(formatShiftChange(shiftChange(block)!, "tr"), "+29\u00A0Puan");
  assert.equal(formatShiftChange(shiftChange(block)!, "en"), "+29\u00A0Pts");
});

test("öncesi-sonrası: İngilizce yüzde (sonda işaret) de puan", () => {
  const block = shift("52% | before\n48.5% | after", "en");
  assert.equal(block.deltaPct, null);
  assert.equal(block.deltaPoints, -3.5);
  assert.equal(shiftTone(block), "down");
});

test("öncesi-sonrası: para değerlerinde göreli yüzde sürüyor", () => {
  const block = shift("859,81 $ | 17 Aralık kapanışı\n789,63 $ | sonrası");
  assert.equal(block.deltaPoints, null);
  assert.ok(block.deltaPct !== null && Math.abs(block.deltaPct + 8.1623) < 0.001);
  assert.equal(shiftChange(block)?.unit, "pct");
});

test("şerit ölçeği: yüzde 0–100, %81 tam dolu çizilmez", () => {
  assert.equal(shiftScale(shift("%52 | a\n%81 | b")), 100);
  // 100'ü aşan oran (büyüme) ölçeği kendisi uzatır.
  assert.equal(shiftScale(shift("%40 | a\n%264 | b")), 264);
  // Para: ikisinin büyüğü.
  assert.equal(shiftScale(shift("859,81 $ | a\n789,63 $ | b")), 859.81);
  // Farklı birim: çizilmez.
  assert.equal(shiftScale(shift("52,5 Mr $ | a\n19 Mn $ | b")), null);
});

test("formatPoints: ondalık yalnız gerekiyorsa, eksi U+2212", () => {
  assert.equal(formatPoints(29, "tr"), "+29\u00A0Puan");
  assert.equal(formatPoints(-3.5, "tr"), "−3,5\u00A0Puan");
  assert.equal(formatPoints(1.25, "en"), "+1.25\u00A0Pts");
  assert.equal(formatPoints(0, "tr"), "0\u00A0Puan");
});

test("normalizeFigure: para simgesi dilin yerinde", () => {
  assert.equal(normalizeFigure("$83", "tr"), "83\u00A0$");
  assert.equal(normalizeFigure("$121,04", "tr"), "121,04\u00A0$");
  assert.equal(normalizeFigure("859,81 $", "tr"), "859,81\u00A0$");
  assert.equal(normalizeFigure("$1,2 Mr", "tr"), "1,2\u00A0Mr\u00A0$");
  assert.equal(normalizeFigure("83 $", "en"), "$83");
  assert.equal(normalizeFigure("-$4,5", "tr"), "−4,5\u00A0$");
});

test("normalizeFigure: işaretler sitenin imlasında, metin olduğu gibi", () => {
  assert.equal(normalizeFigure("-%3", "tr"), "−%3");
  assert.equal(normalizeFigure("−%8,16", "tr"), "−%8,16");
  assert.equal(normalizeFigure("+%0,66", "tr"), "+%0,66");
  assert.equal(normalizeFigure("12-16 Kasım", "tr"), "12-16 Kasım");
  assert.equal(normalizeFigure("10-K", "tr"), "10-K");
  assert.equal(normalizeFigure("~2 Mr $", "tr"), "~2 Mr $");
  assert.equal(normalizeFigure("1.872 MW", "tr"), "1.872 MW");
});

test("tieScores: rakam-tire-rakam satır sonunda kopmaz", () => {
  assert.equal(tieScores("Paketini 331-0 Geçirdi"), "Paketini 331\u2060-\u20600 Geçirdi");
  assert.equal(tieScores("Covid-19 sonrası"), "Covid-19 sonrası");
  assert.equal(tieScores("Ağustos-Eylül"), "Ağustos-Eylül");
});

test("storyHighlights: yazının kendi rakamları, imza zaten o ise yok", () => {
  const stats = parseBlocks("::: sayilar Sayılarla\n1.872 MW | Bağlanan Üretim\n20 Yıl | Sözleşme Süresi\n:::", "tr")[0] as Extract<
    Block,
    { kind: "stats" }
  >;
  assert.equal(storyHighlights("stats", stats), null);
  assert.equal(storyHighlights("shift", null), null);
  const picked = storyHighlights("shift", stats);
  assert.equal(picked?.items.length, 2);
  assert.equal(picked?.items[0].value, "1.872 MW");
  assert.equal(storyHighlights("bars", { ...stats, items: [...stats.items, ...stats.items, ...stats.items] })?.items.length, 4);
});

/* Kartta yazılı rakam defterde ikinci kez yok (22 Aralık 2026, Vistra manşeti). */
const vistraStats = () =>
  parseBlocks(
    "::: sayilar Sayılarla\n%81 | Sözleşmeli Üretim Payı\n%6,45 | VST Günlük Yükseliş\n1.872 MW | Bağlanan Üretim\n20 Yıl | Sözleşme Süresi\n2,1 Mr $ | Yıllık Gelir\n:::",
    "tr",
  )[0] as Extract<Block, { kind: "stats" }>;

test("parsePercentFigure: yüzde imlaları, yüzde olmayan null", () => {
  assert.deepEqual(parsePercentFigure("%6,45"), { value: 6.45, signed: false, decimals: 2 });
  assert.deepEqual(parsePercentFigure("+%81"), { value: 81, signed: true, decimals: 0 });
  assert.deepEqual(parsePercentFigure("\u2212\u202f6.4%"), { value: -6.4, signed: true, decimals: 1 });
  assert.equal(parsePercentFigure("1.872 MW"), null);
  assert.equal(parsePercentFigure("12-16 Kasım"), null);
});

test("signatureFigures: öncesi-sonrasının iki ucu, çubuk değerleri; akış boş", () => {
  const block = shift("%52 | Önce\n%81 | Sonra");
  assert.deepEqual(signatureFigures(block), ["%52", "%81"]);
  assert.deepEqual(signatureFigures(null), []);
  const flow = parseBlocks("::: akis Yol\nA | not\nB | not\n:::", "tr")[0];
  assert.deepEqual(signatureFigures(flow), []);
});

test("storyHighlights: imzanın değeri ve kadronun yüzdesi yinelenmez, yerine sıradakiler", () => {
  const stats = vistraStats();
  const picked = storyHighlights("shift", stats, 4, {
    values: signatureFigures(shift("%52 | Önce\n%81 | Sonra")),
    moves: [{ symbol: "VST", name: "Vistra Corp.", pcts: [null, 6.45] }],
  });
  assert.deepEqual(
    picked?.items.map((item) => item.value),
    ["1.872 MW", "20 Yıl", "2,1 Mr $"],
  );
  /* `shown` yoksa eski davranış: ilk dört. */
  assert.equal(storyHighlights("shift", stats)?.items[0].value, "%81");
});

test("storyHighlights: şirket hareketi eşleşmesi temkinli", () => {
  const stats = parseBlocks(
    "::: sayilar S\n%6,4 | Vistra'nın Olaydan Beri Getirisi\n%6,4 | Sektör Ortalaması\n%12 | Marj\n:::",
    "tr",
  )[0] as Extract<Block, { kind: "stats" }>;
  const values = (moves: Parameters<typeof storyHighlights>[3]) =>
    storyHighlights("shift", stats, 4, moves)?.items.map((item) => item.note);
  /* Adı geçen satır 0,05 puan içinde düşer; adı geçmeyen tek ondalıklı aynı
     yüzde kalır (tesadüf olabilir). */
  assert.deepEqual(values({ moves: [{ symbol: "VST", name: "Vistra Corp.", pcts: [6.43] }] }), [
    "Sektör Ortalaması",
    "Marj",
  ]);
  /* 0,05'ten uzak: kalır. */
  assert.equal(values({ moves: [{ symbol: "VST", name: "Vistra Corp.", pcts: [6.6] }] })?.length, 3);
  /* İşaretli rakam yönü de tutmalı. */
  const signed = parseBlocks("::: sayilar S\n−%6,45 | VST\n:::", "tr")[0] as Extract<Block, { kind: "stats" }>;
  assert.equal(storyHighlights("shift", signed, 4, { moves: [{ symbol: "VST", pcts: [6.45] }] })?.items.length, 1);
  assert.equal(storyHighlights("shift", signed, 4, { moves: [{ symbol: "VST", pcts: [-6.45] }] }), null);
});

test("kapak rakamı: birim sayıdan ayrılır, büyüklük ve tarih ayrılmaz", () => {
  assert.deepEqual(splitFigureUnit("12,6 Mn varil/gün"), { figure: "12,6 Mn", unit: "varil/gün" });
  assert.deepEqual(splitFigureUnit("12,6\u00A0Mn Varil/Gün"), { figure: "12,6\u00A0Mn", unit: "Varil/Gün" });
  for (const text of ["4,2 Mr $", "%81", "−%3,2", "12–16 Kasım", "331-0", "$83", "2027", "40 Mn", "1,2 Milyar Dolar", "500 Milyon", "$1.5 Trillion", "12 Kasım", "28 Ocak 2027"]) assert.equal(splitFigureUnit(text), null, text);
});
