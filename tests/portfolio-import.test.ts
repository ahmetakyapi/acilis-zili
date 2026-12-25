import test from "node:test";
import assert from "node:assert/strict";

import { importCsv, importPdfLines } from "../lib/tax-import";
import { collapseLots, netPositions, planImport, splitCheckSymbols, tradesInTodaysUnits, type ImportTradeInput } from "../lib/portfolio-import";
import type { StockSplit } from "../lib/portfolio-splits";

/**
 * Ekstreden portföye — ayrıştırıcı (vergi ekranıyla ORTAK) + net pozisyon.
 * GERÇEK MÜŞTERİ VERİSİ YOK: satırlar sentetik, düzen lib/tax-import/midas.ts
 * başındaki belgelenmiş sütunlara göre yazıldı.
 */

const t = (side: "buy" | "sell", symbol: string, date: string, quantity: number, priceUsd: number): ImportTradeInput => ({
  side,
  symbol,
  date,
  quantity,
  priceUsd,
});

test("FIFO: satış en eski alıştan düşer, kalan lotlar kendi gün ve fiyatıyla kalır", () => {
  const [plan] = netPositions([
    t("buy", "AAPL", "2025-01-10", 10, 150),
    t("buy", "AAPL", "2025-03-05", 5, 170),
    t("sell", "AAPL", "2025-04-01", 12, 190),
  ]);
  assert.equal(plan.status, "open");
  assert.equal(plan.quantity, 3);
  assert.deepEqual(plan.lots, [{ symbol: "AAPL", date: "2025-03-05", quantity: 3, costUsd: 170 }]);
  assert.equal(plan.avgCostUsd, 170);
});

test("sıra tarihe göre: ekstre sırası karışık gelse de satış doğru alıştan düşer", () => {
  const [plan] = netPositions([
    t("sell", "MSFT", "2025-06-01", 2, 400),
    t("buy", "MSFT", "2025-02-01", 2, 300),
    t("buy", "MSFT", "2025-01-01", 2, 250),
  ]);
  assert.deepEqual(plan.lots.map((l) => [l.date, l.quantity, l.costUsd]), [["2025-02-01", 2, 300]]);
});

test("tamamen satılan sembol eklenmez, fazla satış sembolü eksik yapar", () => {
  const plans = netPositions([
    t("buy", "NVDA", "2025-01-02", 4, 120),
    t("sell", "NVDA", "2025-02-02", 4, 130),
    t("buy", "AMD", "2025-01-02", 1, 150),
    t("sell", "AMD", "2025-02-02", 3, 160),
  ]);
  const bySymbol = Object.fromEntries(plans.map((p) => [p.symbol, p]));
  assert.equal(bySymbol.NVDA.status, "closed");
  assert.equal(bySymbol.NVDA.lots.length, 0);
  assert.equal(bySymbol.AMD.status, "incomplete");
  assert.equal(bySymbol.AMD.quantity, null);
  assert.equal(bySymbol.AMD.missingQuantity, 2);
});

test("kesirli adet: kayan nokta kırıntısı açık pozisyon bırakmaz", () => {
  const [plan] = netPositions([
    t("buy", "NVDA", "2025-01-02", 0.1, 120),
    t("buy", "NVDA", "2025-01-03", 0.2, 121),
    t("sell", "NVDA", "2025-02-02", 0.3, 130),
  ]);
  assert.equal(plan.status, "closed");
});

test("sembol başına tek satır: ağırlıklı ortalama, en eski kalan gün", () => {
  const [lot] = collapseLots([
    { symbol: "KO", date: "2025-05-01", quantity: 10, costUsd: 60 },
    { symbol: "KO", date: "2025-02-01", quantity: 30, costUsd: 64 },
  ]);
  assert.equal(lot.date, "2025-02-01");
  assert.equal(lot.quantity, 40);
  assert.equal(lot.costUsd, 63);
});

test("çakışma: portföyde birebir duran lot ayıklanır, yeni lot soruya düşer", () => {
  const plans = netPositions([
    t("buy", "AAPL", "2025-01-10", 10, 150),
    t("buy", "AAPL", "2025-03-05", 5, 170),
    t("buy", "TSLA", "2025-03-05", 2, 200),
  ]);
  const existing = [{ symbol: "AAPL", quantity: 10, costUsd: 150, boughtAt: "2025-01-10" }];
  const [aapl, tsla] = planImport(plans, existing, "lots");
  assert.equal(aapl.duplicates, 1);
  assert.equal(aapl.lots.length, 1);
  assert.equal(aapl.conflict, true);
  assert.equal(tsla.conflict, false);

  /* Aynı ekstre ikinci kez: her şey zaten var, soru da yok. */
  const again = planImport(plans, [...existing, { symbol: "AAPL", quantity: 5, costUsd: 170, boughtAt: "2025-03-05" }], "lots");
  assert.equal(again[0].lots.length, 0);
  assert.equal(again[0].conflict, false);
});

/* --------------------------------------------------------------------------
   Uçtan uca: ekstre metni → net pozisyon
   -------------------------------------------------------------------------- */

/** pdf.js'nin sentetik bir Midas aylık ekstresinden çıkaracağı satırlar. */
const MIDAS_LINES = [
  "Midas Menkul Değerler A.Ş.",
  "01/03/26 - 31/03/26 HESAP EKSTRESİ",
  "YATIRIM İŞLEMLERİ (USD) 01/03/26 31/03/26",
  "Tarih\tİşlem Türü\tSembol\tİşlem Tipi\tİşlem Durumu\tPara Birimi\tEmir Adedi\tEmir Tutarı\tGerçekleşen Adet\tOrtalama İşlem Fiyatı\tİşlem Ücreti\tİşlem Tutarı",
  "02/03/26 13:21:14\tLimit Emri\tAAPL\tAlış\tGerçekleşti\tUSD\t10\t-\t10\t174,00\t1,50\t1.741,50",
  "03/03/26 16:45:02\tPiyasa Emri\tNVDA\tAlış\tGerçekleşti\tUSD\t-\t15,00\t0,123456\t121,50\t0,00\t15,00",
  "04/03/26 10:00:00\tLimit Emri\tTSLA\tAlış\tİptal Edildi\tUSD\t5\t-\t-\t-\t-\t-",
  "10/03/26 15:30:00\tLimit Emri\tAAPL\tAlış\tGerçekleşti\tUSD\t5\t-\t5\t180,00\t1,00\t901,00",
  "www.midasmenkul.com\t1/2",
  "20/03/26 15:02:11\tLimit Emri\tAAPL\tSatış\tGerçekleşti\tUSD\t12\t-\t12\t190,25\t1,50\t2.281,50",
  "21/03/26 15:02:11\tLimit Emri\tMSFT\tSatış\tGerçekleşti\tUSD\t2\t-\t2\t410,00\t1,50\t818,50",
  "HESAP İŞLEMLERİ",
  "01/03/26 09:00:00\t01/03/26 09:01:00\tPara Yatırma\tBanka\tUSD\t2.000,00",
  "www.midasmenkul.com\t2/2",
];

test("Midas PDF metni → açık pozisyonlar: iptal düşer, satış FIFO, eksik geçmiş işaretlenir", () => {
  const result = importPdfLines(MIDAS_LINES);
  assert.equal(result.broker, "midas");
  const plans = netPositions(result.trades);
  const bySymbol = Object.fromEntries(plans.map((p) => [p.symbol, p]));
  assert.deepEqual(Object.keys(bySymbol).sort(), ["AAPL", "MSFT", "NVDA"]);
  /* 10 @174 + 5 @180, 12 satış → ilk lot biter, ikinciden 2 düşer. */
  assert.deepEqual(bySymbol.AAPL.lots, [{ symbol: "AAPL", date: "2026-03-10", quantity: 3, costUsd: 180 }]);
  assert.equal(bySymbol.NVDA.quantity, 0.123456);
  assert.equal(bySymbol.MSFT.status, "incomplete");
  assert.equal(bySymbol.TSLA, undefined);
});

test("IBKR CSV → açık pozisyonlar", () => {
  const csv = [
    "Trades,Header,DataDiscriminator,Asset Category,Currency,Symbol,Date/Time,Quantity,T. Price,C. Price,Proceeds,Comm/Fee,Basis,Realized P/L,MTM P/L,Code",
    'Trades,Data,Order,Stocks,USD,AAPL,"2024-03-15, 10:30:12",20,172.5,173,-3450,-1,3451,0,10,O',
    'Trades,Data,Order,Stocks,USD,AAPL,"2024-06-03, 11:00:00",-5,190,190,950,-1,-862.75,86.25,0,C',
  ].join("\n");
  const plans = netPositions(importCsv(csv).trades);
  assert.equal(plans.length, 1);
  assert.deepEqual(plans[0].lots, [{ symbol: "AAPL", date: "2024-03-15", quantity: 15, costUsd: 172.5 }]);
});

/* BÖLÜNME (24 Aralık 2026 denetimi) — ekstre işlem günündeki adedi yazar,
   portföyün fiyatı bugünküdür. Rakamlar denetimin sahte ekstresinden. */
const SPLITS: StockSplit[] = [
  { symbol: "KO", exDate: "2026-10-15", ratio: 5 },
  { symbol: "PEP", exDate: "2026-10-15", ratio: 3 },
  { symbol: "NKE", exDate: "2026-09-10", ratio: 3 / 2 },
  { symbol: "SBUX", exDate: "2026-09-15", ratio: 1 / 10 },
];
const NOW = "2026-11-13";

test("bölünme: işlem netlemeden önce bugünkü adede çevrilir, toplam tutar değişmez", () => {
  const raw = [
    t("buy", "PEP", "2026-03-02", 10, 150),
    t("buy", "KO", "2026-03-02", 10, 300),
    t("sell", "KO", "2026-10-20", 20, 70),
    t("buy", "NKE", "2026-05-04", 10, 90),
    t("buy", "SBUX", "2026-05-04", 100, 9),
    t("buy", "AAPL", "2026-02-03", 10, 200),
  ];
  /* Düzeltmesiz hâli bulgunun kendisi: PEP 10 × 150, KO "Eksik Geçmiş". */
  const before = Object.fromEntries(netPositions(raw).map((p) => [p.symbol, p]));
  assert.equal(before.KO.status, "incomplete");
  assert.equal(before.PEP.quantity, 10);

  const { trades, applied } = tradesInTodaysUnits(raw, SPLITS, NOW);
  const after = Object.fromEntries(netPositions(trades).map((p) => [p.symbol, p]));
  assert.deepEqual(after.PEP.lots, [{ symbol: "PEP", date: "2026-03-02", quantity: 30, costUsd: 50 }]);
  assert.equal(after.KO.status, "open");
  assert.deepEqual(after.KO.lots, [{ symbol: "KO", date: "2026-03-02", quantity: 30, costUsd: 60 }]);
  assert.equal(after.NKE.quantity, 15);
  assert.equal(after.SBUX.quantity, 10);
  assert.equal(after.AAPL.quantity, 10);
  raw.forEach((trade, i) => {
    assert.ok(Math.abs(trade.quantity * trade.priceUsd - trades[i].quantity * trades[i].priceUsd) < 1e-6, trade.symbol);
  });
  assert.deepEqual([...applied.keys()].sort(), ["KO", "NKE", "PEP", "SBUX"]);
  assert.deepEqual(applied.get("PEP")?.map((split) => split.exDate), ["2026-10-15"]);
});

test("bölünme: hak kesim günündeki işlem yeni adetle, ileri tarihli bölünme beklenir, ardışık bölünmeler çarpılır", () => {
  const splits: StockSplit[] = [
    { symbol: "HD", exDate: "2026-11-13", ratio: 2 },
    { symbol: "HD", exDate: "2026-11-20", ratio: 4 },
    { symbol: "X", exDate: "2026-06-01", ratio: 2 },
    { symbol: "X", exDate: "2026-09-01", ratio: 3 },
    { symbol: "X", exDate: "2026-09-01", ratio: 3 },
  ];
  const { trades } = tradesInTodaysUnits(
    [
      t("buy", "HD", "2026-11-12", 2, 340),
      t("buy", "HD", "2026-11-13", 2, 170),
      t("buy", "X", "2026-01-05", 1, 600),
      t("buy", "X", "2026-06-01", 1, 300),
      t("buy", "X", "2026-09-01", 1, 100),
    ],
    splits,
    NOW,
  );
  assert.deepEqual(
    trades.map((trade) => [trade.quantity, trade.priceUsd]),
    [[4, 170], [2, 170], [6, 100], [3, 100], [1, 100]],
  );
});

test("bölünme: aynı ekstre ikinci kez yüklenince düzeltilmiş parti 'zaten ekli' sayılır", () => {
  const { trades } = tradesInTodaysUnits([t("buy", "PEP", "2026-03-02", 10, 150)], SPLITS, NOW);
  const [item] = planImport(netPositions(trades), [{ symbol: "PEP", quantity: 30, costUsd: 50, boughtAt: "2026-03-02" }], "lots");
  assert.equal(item.duplicates, 1);
  assert.equal(item.lots.length, 0);
});

test("bölünme: kendi dökümümüzün eşlenmiş satırları çevrilmez (alış ile satış aynı adette)", () => {
  const own = importCsv(
    [
      "Sembol;Alış Tarihi;Satış Tarihi;Adet;Alış Kuru;Satış Kuru;Maliyet TL;YÜFE;Endeksli;Gelir TL;Kâr;Maliyet USD;Gelir USD",
      "PEP;2026-03-02;2026-10-20;10;43,5;45,8;65250;0;65250;25190;-40060;1500;550",
    ].join("\n"),
  );
  assert.equal(own.trades.length, 2);
  const { trades, applied } = tradesInTodaysUnits(own.trades, SPLITS, NOW);
  assert.deepEqual(trades.map((trade) => trade.quantity), [10, 10]);
  assert.equal(applied.size, 0);
  assert.equal(netPositions(trades)[0].status, "closed");
  assert.deepEqual(splitCheckSymbols(own.trades, NOW), []);
});

test("bölünme denetimi hangi sembole gerekir: bugünden önce işlemi olan", () => {
  assert.deepEqual(
    splitCheckSymbols([t("buy", "MSFT", NOW, 1, 400), t("buy", "PEP", "2026-03-02", 1, 150), t("sell", "PEP", NOW, 1, 50), t("buy", "BRK-B", "2026-03-02", 1, 480)], NOW),
    ["BRK-B", "PEP"],
  );
});

test("birleşme (1:3): kurumun yuvarlaması eksik geçmiş ya da hayalet parti bırakmaz", () => {
  const splits: StockSplit[] = [{ symbol: "X", exDate: "2026-06-01", ratio: 1 / 3 }];
  const plan = (trades: ImportTradeInput[]) => netPositions(tradesInTodaysUnits(trades, splits, NOW).trades)[0];
  const buy = (day: string, qty: number) => t("buy", "X", day, qty, 10);
  assert.equal(plan([buy("2026-01-05", 10), buy("2026-01-06", 10), buy("2026-01-07", 10), t("sell", "X", "2026-07-01", 10, 30)]).status, "closed");
  assert.equal(plan([buy("2026-01-05", 20), buy("2026-01-06", 20), buy("2026-01-07", 20), t("sell", "X", "2026-07-01", 20, 30)]).status, "closed");
  const later = plan([buy("2026-01-05", 100), t("sell", "X", "2026-07-01", 33.3334, 30), t("buy", "X", "2026-08-03", 20, 30)]);
  assert.equal(later.status, "open");
  assert.equal(later.quantity, 20);
  /* Gerçek eksik hâlâ eksik. */
  assert.equal(plan([buy("2026-01-05", 30), t("sell", "X", "2026-07-01", 11, 30)]).status, "incomplete");
});
