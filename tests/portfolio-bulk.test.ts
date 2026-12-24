import test from "node:test";
import assert from "node:assert/strict";
import {
  addLotFor,
  brokerTarget,
  detectDecimal,
  diffHoldings,
  fifoRemainder,
  holdingOf,
  lotsTarget,
  parseBulkText,
  planBulkWrite,
  projectRow,
  readBulkNumber,
  type BulkTarget,
  type ExistingLot,
  type StoredLot,
} from "../lib/portfolio-bulk";
import { lotFingerprint } from "../lib/portfolio-write";

/** Toplu güncelleme: ayrıştırma, fark, plan (lib/portfolio-bulk.ts). */

const near = (actual: number, expected: number, eps: number, label = "") =>
  assert.ok(Math.abs(actual - expected) <= eps, `${label} ${actual} ≉ ${expected} (±${eps})`);

const num = (raw: string, decimal: "," | "." = ",") => {
  const value = readBulkNumber(raw, decimal);
  assert.ok(value, `okunamadı: ${raw}`);
  return value;
};

const target = (symbol: string, value: string, price: string, pnl: string): BulkTarget => {
  const result = brokerTarget(symbol, num(value), num(price), num(pnl));
  assert.ok(result.ok, `${symbol} hedefe dönmedi`);
  return result.target;
};

const lt = (symbol: string, quantity: string, avg: string): BulkTarget => {
  const result = lotsTarget(symbol, num(quantity), num(avg));
  assert.ok(result.ok, `${symbol} hedefe dönmedi`);
  return result.target;
};

/* 3 Aralık 2026 aracı kurum ekranı (sahibinin verdiği doğrulama verisi). */
const BROKER_TEXT = [
  "MU $746,70 $18.374,72 -$5.345,32 (-%22,54)",
  "SNDK $97,55 $14.258,84 -$8.908,34 (-%38,45)",
  "NVDA $148,85 $4.465,50 -$94,50 (-%2,07)",
  "SHAZ $25,92 $3.815,86 -$2.031,72 (-%34,74)",
].join("\n");

/* ---------------- Sayı okuma ---------------- */

test("TR ve EN sayı biçimleri, para ve işaret ekleri", () => {
  assert.equal(num("1.234,56").value, 1234.56);
  assert.equal(num("1,234.56", ".").value, 1234.56);
  assert.equal(num("$18.374,72").value, 18374.72);
  assert.equal(num("-$5.345,32").value, -5345.32);
  assert.equal(num("−94,50").value, -94.5);
  assert.equal(num("(1,00)").value, -1);
  assert.equal(num("+$12,5").value, 12.5);
  assert.equal(readBulkNumber("(-%22,54)", ","), null, "yüzde sayı değil");
  assert.equal(readBulkNumber("adet", ","), null);
});

test("yazılan duyarlılık hata payına döner; tam sayı tamdır", () => {
  assert.equal(num("746,70").halfStep, 0.005);
  assert.equal(num("24,6079").halfStep, 0.00005);
  assert.equal(num("30").halfStep, 0);
  assert.equal(num("1.234").halfStep, 0, "TR'de 1.234 bin iki yüz otuz dört");
});

test("ondalık ayracı metinden oylanır, kanıt yoksa dil", () => {
  assert.equal(detectDecimal(BROKER_TEXT, "en"), ",");
  assert.equal(detectDecimal("MU 24.6079 963.92", "tr"), ".");
  assert.equal(detectDecimal("NVDA 30 152", "tr"), ",");
  assert.equal(detectDecimal("NVDA 30 152", "en"), ".");
});

test("kesirli adet: \"0.333\" üçte birdir, 333 değil; sıfırla başlayan sayı ondalığın kanıtıdır", () => {
  /* 24 Aralık 2026: "TSLA 0.333 300" 333 adet, 99.900 $ yazıyordu. */
  const outcome = parseBulkText("TSLA 0.333 300", { format: "lots", locale: "tr" });
  assert.equal(outcome.decimal, ".");
  const [row] = outcome.rows;
  assert.ok(row.result.ok);
  assert.equal(row.result.target.quantity, 0.333);
  near(row.result.target.totalCostUsd, 99.9, 1e-9);
  assert.equal(num("0.333").value, 0.333);
  assert.equal(num("0.333").halfStep, 0.0005);
  assert.equal(detectDecimal("TSLA 0,250 300", "en"), ",");
  /* Kanıt yoksa karar değişmez. */
  assert.equal(detectDecimal("TSLA 1.250 300", "tr"), ",");
});

/* ---------------- Kurum görünümünden türetme ---------------- */

test("kurum görünümü: adet = değer ÷ fiyat, ortalama = (değer − K/Z) ÷ adet", () => {
  const mu = target("MU", "18.374,72", "746,70", "-5.345,32");
  near(mu.quantity, 24.6079, 1e-4, "MU adet");
  near(mu.avgCostUsd, 963.92, 0.01, "MU ort");
  const sndk = target("SNDK", "14.258,84", "97,55", "-8.908,34");
  near(sndk.quantity, 146.1696, 1e-4, "SNDK adet");
  near(sndk.avgCostUsd, 158.495, 0.001, "SNDK ort");
  const nvda = target("NVDA", "4.465,50", "148,85", "-94,50");
  near(nvda.quantity, 30, 1e-9, "NVDA adet");
  near(nvda.avgCostUsd, 152, 1e-9, "NVDA ort");
  const shaz = target("SHAZ", "3.815,86", "25,92", "-2.031,72");
  near(shaz.quantity, 147.2168, 1e-4, "SHAZ adet");
  near(shaz.avgCostUsd, 39.7209, 1e-4, "SHAZ ort");
  /* Hata payı fiyatın yuvarlamasından: 25,92 ±0,005 → adet ±~0,03. */
  near(shaz.qtyTolerance, 0.0284, 0.001, "SHAZ pay");
  assert.equal(nvda.priceUsd, 148.85);
});

test("maliyeti eksi çıkan ya da fiyatı sıfır satır hedefe dönmez", () => {
  assert.deepEqual(brokerTarget("MU", num("100"), num("10"), num("150")), { ok: false, error: "negativeCost" });
  assert.deepEqual(brokerTarget("MU", num("100"), num("0"), num("1")), { ok: false, error: "zero" });
  assert.deepEqual(lotsTarget("mu", num("1"), num("1")), { ok: false, error: "symbol" });
});

/* ---------------- Serbest metin ---------------- */

test("yapıştırılan kurum ekranı: dört satır, sıra fiyat önce", () => {
  const parsed = parseBulkText(BROKER_TEXT, { format: "broker", locale: "en" });
  assert.equal(parsed.decimal, ",");
  assert.equal(parsed.order, "priceFirst");
  assert.deepEqual(parsed.rows.map((r) => r.symbol), ["MU", "SNDK", "NVDA", "SHAZ"]);
  const mu = parsed.rows[0].result;
  assert.ok(mu.ok);
  if (mu.ok) near(mu.target.quantity, 24.6079, 1e-4);
});

test("değer önce yazılmışsa çoğunluk oyu sırayı bulur; başlık satırı önceliklidir", () => {
  const swapped = "MU 18.374,72 746,70 -5.345,32\nNVDA 4.465,50 148,85 -94,50";
  assert.equal(parseBulkText(swapped, { format: "broker", locale: "tr" }).order, "valueFirst");
  const headed = "Sembol Fiyat Değer K/Z\nAAA 0,50 1,00 0\nBBB 0,40 2,00 0";
  assert.equal(parseBulkText(headed, { format: "broker", locale: "tr" }).order, "priceFirst");
  const forced = parseBulkText(swapped, { format: "broker", order: "priceFirst", locale: "tr" });
  assert.equal(forced.order, "priceFirst");
});

test("telefonun alt alta kopyası, şirket adı ve Toplam satırı", () => {
  const text = [
    "Portföyüm",
    "MU",
    "Micron Technology",
    "$746,70",
    "$18.374,72",
    "-$5.345,32 (-%22,54)",
    "NVDA",
    "NVIDIA Corp.",
    "$148,85",
    "$4.465,50",
    "-$94,50",
    "Toplam $22.840,22",
  ].join("\n");
  const parsed = parseBulkText(text, { format: "broker", locale: "tr" });
  assert.deepEqual(parsed.rows.map((r) => [r.symbol, r.numbers.length]), [["MU", 3], ["NVDA", 3]]);
  assert.ok(parsed.rows.every((r) => r.result.ok));
});

test("adet + ortalama: sekme, CSV ve İngilizce biçim", () => {
  const tabbed = parseBulkText("MU\t24,6079\t963,92\nNVDA\t30\t152", { format: "lots", locale: "tr" });
  assert.deepEqual(tabbed.rows.map((r) => (r.result.ok ? [r.symbol, r.result.target.quantity, r.result.target.avgCostUsd] : r.symbol)), [["MU", 24.6079, 963.92], ["NVDA", 30, 152]]);
  const csv = parseBulkText("MU,24.6079,963.92\nAAPL,10,1,234.50", { format: "lots", locale: "tr" });
  assert.equal(csv.rows[0].result.ok && csv.rows[0].result.target.avgCostUsd, 963.92);
  /* Virgüllü CSV'de binlik ayracı sütunu böler: üç sayı, ilk ikisi alınır.
     Okur gözden geçirmede 10 adet, 1 $ görür — sessiz değil. */
  assert.equal(csv.rows[1].numbers.length, 3);
});

test("eksik sayı ve tekrar eden sembol hatasıyla kalır", () => {
  const parsed = parseBulkText("MU 24,6\nNVDA 30 152\nNVDA 31 150", { format: "lots", locale: "tr" });
  assert.deepEqual(parsed.rows.map((r) => (r.result.ok ? "ok" : r.result.error)), ["numbers", "ok", "symbol"]);
});

test("para birimi ve borsa sözcükleri sembol sayılmaz", () => {
  const parsed = parseBulkText("NASDAQ: NVDA USD 30 152", { format: "lots", locale: "en" });
  assert.deepEqual(parsed.rows.map((r) => r.symbol), ["NVDA"]);
});

/* ---------------- Fark ---------------- */

const lot = (symbol: string, quantity: number, costUsd: number, boughtAt: string): ExistingLot => ({ symbol, quantity, costUsd, boughtAt });

test("fark sınıfları: Aynı, Artış, Azalış, Yeni, Kaldırılacak, Düzeltme", () => {
  const existing = [
    lot("NVDA", 20, 150, "2025-01-10"),
    lot("NVDA", 10, 156, "2025-06-01"),
    lot("MU", 30, 900, "2025-03-01"),
    lot("AMD", 10, 100, "2025-02-01"),
    lot("PLTR", 5, 20, "2025-02-01"),
    lot("AAPL", 10, 100, "2025-02-01"),
  ];
  const targets = [
    target("NVDA", "4.465,50", "148,85", "-94,50"), // 30 @ 152 = mevcut ortalama
    target("MU", "18.374,72", "746,70", "-5.345,32"), // 24,6 < 30
    lt("AMD", "15", "120"),
    target("SHAZ", "3.815,86", "25,92", "-2.031,72"),
    lt("AAPL", "10", "90"),
  ];
  const rows = diffHoldings(existing, targets);
  const by = Object.fromEntries(rows.map((r) => [r.symbol, r]));
  assert.equal(by.NVDA.status, "same");
  assert.deepEqual(by.NVDA.actions, []);
  assert.equal(by.MU.status, "decrease");
  assert.deepEqual(by.MU.actions, ["sell", "rewrite"]);
  near(by.MU.sellQuantity ?? 0, 5.3921, 1e-4);
  assert.equal(by.AMD.status, "increase");
  assert.deepEqual(by.AMD.actions, ["addLot", "rewrite"]);
  /* Fark partisi: 5 adet, (15×120 − 10×100) ÷ 5 = 160. */
  assert.deepEqual(by.AMD.addLot, { quantity: 5, costUsd: 160 });
  assert.equal(by.SHAZ.status, "new");
  assert.equal(by.PLTR.status, "remove");
  assert.equal(by.AAPL.status, "adjust");
  assert.deepEqual(by.AAPL.actions, ["rewrite"]);
});

test("yuvarlama payı içindeki adet farkı Aynı sayılır", () => {
  /* Kurumun 2 ondalıklı değeri adedi 147,2168 ± 0,03 bırakır. */
  const shaz = target("SHAZ", "3.815,86", "25,92", "-2.031,72");
  const rows = diffHoldings([lot("SHAZ", 147.2, 39.7255, "2025-05-05")], [shaz]);
  assert.equal(rows[0].status, "same");
});

test("ortalama düşerek artan pozisyonda fark partisi daha ucuz ama geçerli", () => {
  const before = holdingOf([lot("X", 10, 300, "2025-01-01")]);
  const t = lt("X", "20", "200");
  assert.deepEqual(addLotFor(before, t), { quantity: 10, costUsd: 100 });
});

test("fark maliyeti eksiyse fark partisi yok, yalnız yeniden yaz", () => {
  const t = lt("X", "12", "50");
  const rows = diffHoldings([lot("X", 10, 100, "2025-01-01")], [t]);
  assert.equal(rows[0].status, "increase");
  assert.equal(rows[0].addLot, null);
  assert.deepEqual(rows[0].actions, ["rewrite"]);
});

test("satış önizlemesi FIFO ile kalan partilerden; yeniden yaz hedefin kendisi", () => {
  const existing = [lot("MU", 10, 1000, "2025-01-01"), lot("MU", 20, 850, "2025-06-01")];
  const t = lt("MU", "25", "900");
  const [row] = diffHoldings(existing, [t]);
  assert.equal(row.status, "decrease");
  const sold = projectRow(row, "sell", existing);
  assert.ok(sold);
  near(sold.quantity, 25, 1e-9);
  /* En eski 5 adet (1000 $) gider: kalan 5×1000 + 20×850 = 22.000 → 880. */
  near(sold.avgCostUsd, 880, 1e-9);
  const rewritten = projectRow(row, "rewrite", existing);
  assert.equal(rewritten?.avgCostUsd, 900);
  assert.equal(rewritten?.lots, 1);
  assert.deepEqual(fifoRemainder(existing, 30), []);
});

/* ---------------- Yazma planı ---------------- */

const stored = (id: string, symbol: string, quantity: string, costUsd: string, boughtAt: string): StoredLot => ({ id, symbol, quantity, costUsd, boughtAt, note: null });
const DATES = { boughtAt: "2026-12-03", soldAt: "2026-12-03" };

test("plan: fark partisi eski partilere dokunmaz", () => {
  const lots = [stored("a", "AMD", "10.00000000", "100.000000", "2025-02-01")];
  const plan = planBulkWrite(lots, [{ symbol: "AMD", action: "addLot", quantity: 15, avgCostUsd: 120, priceUsd: null, seen: { quantity: 10, totalCostUsd: 1000 } }], DATES);
  assert.deepEqual(plan, {
    ok: true,
    deleteSymbols: [],
    sales: [],
    inserts: [{ symbol: "AMD", quantity: "5", costUsd: "160", boughtAt: "2026-12-03", note: null }],
    finalCount: 2,
  });
});

test("plan: azalış satış olarak FIFO ile, tükenen parti sayımdan düşer", () => {
  const lots = [stored("old", "MU", "10.00000000", "1000.000000", "2025-01-01"), stored("new", "MU", "20.00000000", "850.000000", "2025-06-01")];
  const plan = planBulkWrite(lots, [{ symbol: "MU", action: "sell", quantity: 15, avgCostUsd: 900, priceUsd: 746.7, seen: { quantity: 30, totalCostUsd: 27000 } }], DATES);
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.deepEqual(plan.sales, [{ symbol: "MU", quantity: 15, priceUsd: "746.7", steps: [{ lotId: "old", take: 10, exhausted: true }, { lotId: "new", take: 5, exhausted: false }] }]);
  assert.equal(plan.finalCount, 1);
  assert.deepEqual(plan.inserts, []);
});

test("plan: yeniden yaz tek partiyi en eski alış gününe koyar", () => {
  const lots = [stored("a", "MU", "10", "1000", "2025-06-01"), stored("b", "MU", "20", "850", "2025-01-01"), stored("c", "NVDA", "1", "100", "2025-01-01")];
  const plan = planBulkWrite(lots, [{ symbol: "MU", action: "rewrite", quantity: 24.60790123, avgCostUsd: 963.923456, priceUsd: null, seen: { quantity: 30, totalCostUsd: 27000 } }], DATES);
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.deepEqual(plan.deleteSymbols, ["MU"]);
  assert.deepEqual(plan.inserts, [{ symbol: "MU", quantity: "24.60790123", costUsd: "963.923456", boughtAt: "2025-01-01", note: null }]);
  assert.equal(plan.finalCount, 2);
});

test("plan: yeni ve kaldır", () => {
  const lots = [stored("p", "PLTR", "5", "20", "2025-02-01"), stored("q", "PLTR", "5", "22", "2025-03-01")];
  const plan = planBulkWrite(
    lots,
    [
      { symbol: "SHAZ", action: "new", quantity: 147.2168, avgCostUsd: 39.7209, priceUsd: 25.92, seen: null },
      { symbol: "PLTR", action: "remove", quantity: 1, avgCostUsd: 1, priceUsd: null, seen: { quantity: 10, totalCostUsd: 210 } },
    ],
    DATES,
  );
  assert.ok(plan.ok);
  if (!plan.ok) return;
  assert.deepEqual(plan.deleteSymbols, ["PLTR"]);
  assert.equal(plan.inserts[0].boughtAt, "2026-12-03");
  assert.equal(plan.finalCount, 1);
});

test("plan: ekranın gördüğü hâl değiştiyse bayat; eylem hâle uymuyorsa geçersiz", () => {
  const lots = [stored("a", "AMD", "10", "100", "2025-02-01")];
  const seenOld = { quantity: 8, totalCostUsd: 800 };
  assert.deepEqual(
    planBulkWrite(lots, [{ symbol: "AMD", action: "addLot", quantity: 15, avgCostUsd: 120, priceUsd: null, seen: seenOld }], DATES),
    { ok: false, reason: "stale", symbol: "AMD" },
  );
  assert.deepEqual(
    planBulkWrite(lots, [{ symbol: "AMD", action: "new", quantity: 15, avgCostUsd: 120, priceUsd: null, seen: null }], DATES),
    { ok: false, reason: "stale", symbol: "AMD" },
  );
  const seen = { quantity: 10, totalCostUsd: 1000 };
  /* Azalan pozisyona fark partisi kurulamaz. */
  assert.deepEqual(
    planBulkWrite(lots, [{ symbol: "AMD", action: "addLot", quantity: 5, avgCostUsd: 100, priceUsd: null, seen }], DATES),
    { ok: false, reason: "invalid", symbol: "AMD" },
  );
  /* Fiyatsız satış yok. */
  assert.deepEqual(
    planBulkWrite(lots, [{ symbol: "AMD", action: "sell", quantity: 5, avgCostUsd: 100, priceUsd: null, seen }], DATES),
    { ok: false, reason: "invalid", symbol: "AMD" },
  );
  /* Satış gününden sonra alınmış parti satılamaz. */
  assert.deepEqual(
    planBulkWrite(lots, [{ symbol: "AMD", action: "sell", quantity: 5, avgCostUsd: 100, priceUsd: 90, seen }], { boughtAt: "2025-01-01", soldAt: "2025-01-01" }),
    { ok: false, reason: "saleTooMany", symbol: "AMD" },
  );
  /* Aynı sembole iki karar. */
  assert.equal(
    planBulkWrite(lots, [
      { symbol: "AMD", action: "rewrite", quantity: 5, avgCostUsd: 100, priceUsd: null, seen },
      { symbol: "AMD", action: "remove", quantity: 5, avgCostUsd: 100, priceUsd: null, seen },
    ], DATES).ok,
    false,
  );
});

test("parmak izi kimliğe göre sıralı ve sayının metniyle", () => {
  const print = lotFingerprint([
    { id: "b0000000-0000-0000-0000-000000000000", quantity: "1.50000000", costUsd: "10.000000" },
    { id: "a0000000-0000-0000-0000-000000000000", quantity: "2.00000000", costUsd: "3.500000" },
  ]);
  assert.equal(print, "a0000000-0000-0000-0000-000000000000:2.00000000:3.500000,b0000000-0000-0000-0000-000000000000:1.50000000:10.000000");
  assert.equal(lotFingerprint([]), "");
});
