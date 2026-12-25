import test from "node:test";
import assert from "node:assert/strict";

import { annualYieldPct, dividendYield, inferFrequency, lastBuyDay, ownPayments, regularHistory, splitAdjusted, yieldNumber } from "../lib/dividends";
import type { CashDividend } from "../lib/providers/alpaca-corporate";

/**
 * Temettü kuralları: sıklık yalnızca kanıtlanabiliyorsa, getiri yalnızca
 * sıklık varsa; son alım günü hak kesimden önceki İŞLEM günü.
 */

function dividend(exDate: string, rate = 0.25, extra: Partial<CashDividend> = {}): CashDividend {
  return { symbol: "TEST", exDate, recordDate: exDate, payableDate: null, rate, special: false, foreign: false, ...extra };
}

test("çeyreklik ödeyen (Apple 2025-2026 hak kesimleri)", () => {
  const history = ["2025-08-11", "2025-11-10", "2026-02-09", "2026-05-11", "2026-08-10"].map((d) => dividend(d));
  assert.equal(inferFrequency(history), 4);
});

test("aylık ve yıllık ödeyen", () => {
  assert.equal(inferFrequency(["2026-06-01", "2026-07-01", "2026-08-01", "2026-09-01"].map((d) => dividend(d))), 12);
  assert.equal(inferFrequency(["2024-05-10", "2025-05-12"].map((d) => dividend(d))), 1);
});

test("tek ödeme ya da düzensiz aralık: sıklık yok", () => {
  assert.equal(inferFrequency([dividend("2026-03-01")]), null);
  assert.equal(inferFrequency(["2026-01-05", "2026-02-05", "2026-06-05"].map((d) => dividend(d))), null);
  // Çeyreklik görünen ama tek aralıklı geçmiş kanıt sayılmaz.
  assert.equal(inferFrequency(["2026-03-01", "2026-06-01"].map((d) => dividend(d))), null);
});

test("özel temettü sıklık hesabından çıkar", () => {
  const history = regularHistory([
    ...["2025-11-10", "2026-02-09", "2026-05-11", "2026-08-10"].map((d) => dividend(d)),
    dividend("2026-06-15", 5, { special: true }),
  ]);
  assert.equal(history.length, 4);
  assert.equal(inferFrequency(history), 4);
});

test("yıllık getiri: tutar × sıklık ÷ fiyat; eksikte yok", () => {
  assert.equal(annualYieldPct(dividend("2026-10-01", 0.5), 4, 100), 2);
  assert.equal(annualYieldPct(dividend("2026-10-01", 0.5), null, 100), null);
  assert.equal(annualYieldPct(dividend("2026-10-01", 0.5, { special: true }), 4, 100), null);
  assert.equal(annualYieldPct(dividend("2026-10-01", 0.5, { foreign: true }), 4, 100), null);
  assert.equal(annualYieldPct(dividend("2026-10-01", 0.5), 4, null), null);
});

/* TEMETTÜ VERİMİ — gerçek ödeme kayıtlarıyla (Alpaca, 24 Aralık 2026) ve o
   günkü fiyatla. Beklenen yüzde elle hesaplandı; bağımsız kaynak yanında. */
const TODAY = "2026-12-24";
const series = (rows: [string, number][], extra: Partial<CashDividend> = {}) => rows.map(([day, rate]) => dividend(day, rate, extra));
const two = (value: number) => Math.round(value * 100) / 100;

test("verim: artış yapan ABD şirketinde son tutar × sıklık (NVDA)", () => {
  const nvda = series([
    ["2025-09-11", 0.01], ["2025-12-04", 0.01], ["2026-03-11", 0.01],
    ["2026-06-04", 0.25], ["2026-09-10", 0.25], ["2026-12-02", 0.25],
  ]);
  // 0,25 × 4 = 1,00 $; 1,00 / 141,83 = %0,71 (Yahoo ileri verim %0,71).
  const result = dividendYield(nvda, 141.83, TODAY);
  assert.equal(result?.kind, "forward");
  assert.ok(result?.kind === "forward");
  assert.equal(result.annual, 1);
  assert.equal(result.perYear, 4);
  assert.equal(two(result.pct), 0.71);
});

test("verim: ilan edilmiş sıradaki ödeme son tutar sayılır (JPM), özel temettü girmez (COST)", () => {
  const jpm = dividendYield(series([
    ["2025-10-06", 1.5], ["2026-01-06", 1.5], ["2026-04-06", 1.5], ["2026-07-06", 1.5], ["2026-10-06", 1.65], ["2027-01-06", 1.65],
  ]), 301.4, TODAY);
  assert.ok(jpm?.kind === "forward");
  assert.equal(two(jpm.annual), 6.6);
  assert.equal(two(jpm.pct), 2.19);
  const cost = dividendYield([
    ...series([["2025-10-31", 1.3], ["2026-01-30", 1.3], ["2026-05-01", 1.47], ["2026-07-24", 1.47], ["2026-10-30", 1.47]]),
    dividend("2026-11-24", 30, { special: true }),
  ], 1051.81, TODAY);
  assert.ok(cost?.kind === "forward");
  assert.equal(two(cost.annual), 5.88);
  assert.equal(two(cost.pct), 0.56);
});

test("verim: ödemeyi kesen şirkete getiri yazılmaz (INTC, son ödeme Ağustos 2024)", () => {
  const intc = series([["2023-11-06", 0.125], ["2024-02-06", 0.125], ["2024-05-06", 0.125], ["2024-08-07", 0.125]]);
  assert.deepEqual(dividendYield(intc, 45, TODAY), { kind: "stopped", lastExDate: "2024-08-07" });
  // Fiyat olmasa da durum bilinir.
  assert.deepEqual(dividendYield(intc, null, TODAY), { kind: "stopped", lastExDate: "2024-08-07" });
  // Son ödemenin ardından olağan aralık dolmadan durmuş sayılmaz.
  assert.equal(dividendYield(intc, 20, "2024-11-15")?.kind, "forward");
  assert.equal(dividendYield(intc, 20, "2024-12-24")?.kind, "stopped");
});

test("verim: yabancı ihraççıda son tutar yıllığa çevrilmez, son dört ödeme toplanır (TSM, SHEL)", () => {
  const tsm = dividendYield(series([
    ["2025-09-16", 0.649352], ["2025-12-11", 0.628382], ["2026-03-17", 0.741788],
    ["2026-06-11", 0.742067], ["2026-09-16", 0.866038], ["2026-12-10", 0.837498],
  ], { foreign: true }), 348.11, TODAY);
  assert.ok(tsm?.kind === "trailing");
  assert.equal(two(tsm.annual), 3.19);
  assert.equal(two(tsm.pct), 0.92);
  assert.equal(tsm.foreign, true);
  // İlan edilen yıllık ana borsanın parasındaysa (26 TWD) eşleşmez, verim yine kayıttan.
  assert.equal(dividendYield(series([
    ["2026-03-17", 0.741788], ["2026-06-11", 0.742067], ["2026-09-16", 0.866038], ["2026-12-10", 0.837498],
  ], { foreign: true }), 348.11, TODAY, 26)?.kind, "trailing");
  /* Hak kesim günü oynayınca 365 günlük düz pencere beş çeyrek sayabilir
     (17 Aralık 2025 ile 10 Aralık 2026 arası 358 gün): dört ödeme günü. */
  const drift = dividendYield(series([
    ["2025-12-26", 1], ["2026-03-27", 1], ["2026-06-26", 1], ["2026-09-25", 1], ["2026-12-23", 1],
  ], { foreign: true }), 100, TODAY);
  assert.ok(drift?.kind === "trailing");
  assert.equal(drift.annual, 4);
});

test("verim: dolar ilan eden yabancı merkezlide brüt yıllık, kaynak kesintisi kayıttan (ACN, NXPI, LIN)", () => {
  // Accenture çeyrekte 1,71 $ ilan etti; kayıt 1,2825 $ (İrlanda %25). 6,84 / 225,76 = %3,03.
  const acn = series([
    ["2026-01-13", 1.2225], ["2026-04-09", 1.2225], ["2026-07-09", 1.2225], ["2026-10-13", 1.2825], ["2027-01-13", 1.2825],
  ], { foreign: true });
  const result = dividendYield(acn, 225.76, TODAY, 6.84);
  assert.ok(result?.kind === "declared");
  assert.equal(two(result.pct), 3.03);
  assert.equal(result.sourceTaxPct, 25);
  assert.equal(two(result.netPct), 2.27);
  const nxpi = dividendYield(series([
    ["2026-03-25", 0.8619], ["2026-06-24", 0.8619], ["2026-09-16", 0.8619], ["2026-12-09", 0.8619],
  ], { foreign: true }), 267.52, TODAY, 4.056);
  assert.ok(nxpi?.kind === "declared");
  assert.equal(nxpi.sourceTaxPct, 15);
  assert.equal(two(nxpi.pct), 1.52);
  const lin = dividendYield(series([
    ["2026-03-11", 1.6], ["2026-06-04", 1.6], ["2026-09-03", 1.6], ["2026-12-03", 1.6],
  ], { foreign: true }), 508.25, TODAY, 6.4);
  assert.ok(lin?.kind === "declared");
  assert.equal(lin.sourceTaxPct, 0);
  assert.equal(two(lin.pct), 1.26);
  // İki kaynak uyuşmuyorsa (TTE: ilan euro, kayıt net dolar) kayda dönülür.
  assert.equal(dividendYield(series([
    ["2026-03-31", 0.75123], ["2026-06-30", 0.727515], ["2026-09-30", 0.755528], ["2026-12-31", 0.675],
  ], { foreign: true }), 84.92, TODAY, 3.5)?.kind, "trailing");
});

test("verim: karşılaştırmada tek sayı, ödemeyen 0, bilinmeyen null", () => {
  assert.equal(yieldNumber(null), null);
  assert.equal(yieldNumber({ kind: "none" }), 0);
  assert.equal(yieldNumber({ kind: "stopped", lastExDate: "2024-08-07" }), 0);
  assert.equal(yieldNumber({ kind: "trailing", pct: 0.92, annual: 3.19, foreign: true }), 0.92);
});

test("verim: aynı gün birden çok kayıt toplanır, sıklık kanıtsızsa son on iki ay (PBR)", () => {
  const pbr = dividendYield([
    ...series([["2025-12-23", 0.5], ["2026-04-23", 0.2]], { foreign: true }),
    ...series([["2026-06-03", 0.106286], ["2026-06-03", 0.107908], ["2026-12-23", 0.067702], ["2026-12-23", 0.110359]], { foreign: true }),
  ], 14, TODAY);
  assert.ok(pbr?.kind === "trailing");
  // 23 Aralık 2025, 24 Aralık 2026'dan 366 gün önce: pencerenin dışında.
  assert.equal(two(pbr.annual), 0.59);
});

test("verim: hiç ödemeyen, fiyatı bilinmeyen ve aylık ödeyen", () => {
  assert.deepEqual(dividendYield([], 100, TODAY), { kind: "none" });
  assert.deepEqual(dividendYield([dividend("2026-11-24", 30, { special: true })], 100, TODAY), { kind: "none" });
  const monthly = series([["2026-08-31", 0.271], ["2026-09-30", 0.2715], ["2026-10-30", 0.2715], ["2026-11-30", 0.274], ["2026-12-31", 0.2745]]);
  assert.equal(dividendYield(monthly, null, TODAY), null);
  assert.equal(dividendYield(monthly, 0, TODAY), null);
  const o = dividendYield(monthly, 57, TODAY);
  assert.ok(o?.kind === "forward");
  assert.equal(o.perYear, 12);
  assert.equal(two(o.pct), 5.78);
});

test("son alım günü: hafta sonu ve tatil atlanır", () => {
  const holidays = [{ date: "2026-11-26", nameTr: "Şükran Günü", nameEn: "Thanksgiving", earlyCloseEt: null }];
  // Pazartesi hak kesim → cuma.
  assert.equal(lastBuyDay("2026-10-05", holidays), "2026-10-02");
  // Cuma hak kesim, perşembe tatil → çarşamba.
  assert.equal(lastBuyDay("2026-11-27", holidays), "2026-11-25");
  // Tatil takvimi yoksa tarih uydurulmaz.
  assert.equal(lastBuyDay("2026-10-05", null), null);
});

test("bölünmeden önceki ödeme bugünkü pay başına yazılır (BKNG 25:1, NVDA 10:1)", () => {
  const paid = [
    ...["2025-03-07", "2025-06-06", "2025-09-05", "2025-12-05"].map((d) => dividend(d, 9.6, { symbol: "BKNG" })),
    dividend("2026-06-05", 0.42, { symbol: "BKNG" }),
    dividend("2024-03-05", 0.04, { symbol: "NVDA" }),
    ...["2024-06-11", "2024-09-12", "2024-12-05"].map((d) => dividend(d, 0.01, { symbol: "NVDA" })),
  ];
  const splits = [
    { symbol: "BKNG", exDate: "2026-04-06", ratio: 25 },
    { symbol: "NVDA", exDate: "2024-06-10", ratio: 10 },
    { symbol: "BKNG", exDate: "2027-02-01", ratio: 2 },
  ];
  const total = (symbol: string, year: string) =>
    splitAdjusted(paid, splits, "2026-12-25").filter((d) => d.symbol === symbol && d.exDate.startsWith(year)).reduce((sum, d) => sum + d.rate, 0);
  assert.ok(Math.abs(total("BKNG", "2025") - 1.536) < 1e-9);
  assert.ok(Math.abs(total("BKNG", "2026") - 0.42) < 1e-9);
  assert.ok(Math.abs(total("NVDA", "2024") - 0.034) < 1e-9);
});

test("halka arzdan önceki ödeme başka menkulündür (SPCX); aynı ihraççı ödemeyi sürdürüyorsa kalır", () => {
  const old = dividend("2025-12-24", 0.49, { symbol: "SPCX", cusip: "19423L672" });
  const before = dividend("2025-03-01", 0.2, { symbol: "YENI", cusip: "111111101" });
  const after = dividend("2026-03-01", 0.2, { symbol: "YENI", cusip: "111111200" });
  const ipo = { SPCX: "2026-06-12", YENI: "2025-09-01" };
  assert.deepEqual(ownPayments([old, before, after], ipo), [before, after]);
  assert.deepEqual(ownPayments([old], {}), [old]);
});

test("iki ödemesinin arasına başka ihraççı giren kodda araya giren kayıt sayılmaz", () => {
  const own = ["2024-07-29", "2024-10-29", "2025-02-11"].map((d) => dividend(d, 1.4, { cusip: "N07059210" }));
  const stray = dividend("2024-12-02", 0.59375, { cusip: "G3730V147" });
  assert.deepEqual(ownPayments([...own, stray], {}), own);
  /* Gerçek ihraççı değişiminde eskisi geri dönmez: hiçbiri elenmez. */
  const renamed = [dividend("2024-03-01", 1, { cusip: "AAAAAA100" }), dividend("2024-06-01", 1, { cusip: "BBBBBB100" })];
  assert.deepEqual(ownPayments(renamed, {}), renamed);
});
