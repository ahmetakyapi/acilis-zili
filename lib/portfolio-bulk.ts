/**
 * TOPLU GÜNCELLEME — aracı kurumun pozisyon listesinden portföye (3 Aralık
 * 2026, sahibinin isteği: "aracı kurum uygulamasındaki listeyi siteye tek
 * adımda yansıtalım, eski pozisyonlar yeni hâliyle değişsin"). SAF katman:
 * ayrıştırma, fark (diff) sınıflandırması ve yazma planı. Veritabanına
 * dokunmaz; eylem `app/actions/portfolio.ts` → `bulkUpdatePositionsAction`,
 * ekran `components/portfolio/PortfolioBulk.tsx`. Sınama
 * `tests/portfolio-bulk.test.ts`.
 *
 * İKİ GİRİŞ BİÇİMİ.
 *   - "lots": sembol, adet, ortalama maliyet ($).
 *   - "broker": aracı kurumun gösterdiği sembol, son fiyat, piyasa değeri,
 *     kâr/zarar ($). Adet ve maliyet TÜRETİLİR: adet = değer ÷ fiyat,
 *     toplam maliyet = değer − K/Z, ortalama = toplam ÷ adet. Kurumun
 *     ekranı adedi göstermiyor; okurun hesap makinesine gitmesi gerekmesin.
 *
 * TOLERANS GİRDİNİN YUVARLAMASINDAN. Kurum değeri ve fiyatı iki ondalıkla
 * yazar; türetilen adet bu yuvarlamanın hatasını taşır (SHAZ: fiyat 25,92
 * ±0,005 → adet ±0,03). Sabit bir eşik ya küçük pozisyonda gerçek değişimi
 * yutar ya büyük pozisyonda yuvarlamayı "değişti" sayar. Bu yüzden her
 * satır kendi hata payını taşır: yazılan sayının son basamağının yarısı,
 * bölme ve çıkarmada yayılan hata (`brokerTarget`). Tam sayı adet ve fiyat
 * "tam" kabul edilir (30 adet 30'dur, 29,6 değil).
 *
 * UYDURMA YOK (veri dürüstlüğü 1). Sayıları eksik ya da tutarsız satır
 * (maliyet eksi, fiyat sıfır) hedefe dönüşmez; hatasıyla listede kalır.
 * Okunamayan sayı `null`dur, sıfır değil.
 */

import { parseAmount } from "@/lib/decimal-input";
import { planFifoSale, type SaleLot } from "@/lib/portfolio-sales";
import type { SaleStepInput } from "@/lib/portfolio-write";
import { isValidSymbol } from "@/lib/utils";

/* --------------------------------------------------------------------------
   Sabitler
   -------------------------------------------------------------------------- */

export type BulkFormat = "lots" | "broker";
/** Kurum görünümünde fiyat ile değerin sırası; sahibinin yapıştırdığı
 *  ekran ("MU $746,70 $18.374,72 -$5.345,32") fiyatla başlıyor. */
export type BrokerOrder = "auto" | "priceFirst" | "valueFirst";

/** Adet sütunu `numeric(20,8)`, maliyet `numeric(20,6)`. */
const QTY_DECIMALS = 8;
const COST_DECIMALS = 6;
/** Saklanan sayının kendi kırıntısı: bunun altı eşittir. */
const QTY_FLOOR = 1e-8;
const COST_FLOOR = 1e-6;
/** Fark partisinin fiyatı, kendi hata payının bu oranından belirsizse
 *  parti uydurma sayılır; "yeniden yaz" önerilir. */
const LOT_PRICE_NOISE = 0.1;

/* Satırın sembol sayılmayacak büyük harfli sözcükleri: para birimi, borsa,
   şirket türü. Tek harfli semboller (F, T, C) gerçek olduğu için listede
   değiller. */
const STOP_WORDS = new Set([
  "USD", "US", "TL", "TRY", "EUR", "ABD", "ETF", "ADR", "INC", "CORP", "CO", "LTD", "PLC", "LLC",
  "NV", "SA", "AG", "SE", "HOLD", "NASDAQ", "NYSE", "AMEX", "ARCA", "BATS", "OTC", "CLASS", "TOPLAM", "TOTAL",
]);
/** Bu sözcükle başlayan satır kaydı bitirir: altındaki sayılar son
 *  pozisyona eklenmesin ("Toplam $40.914,92"). */
const TERMINATOR = /\b(toplam|total|nakit|cash|bakiye|balance|özet|summary)\b/i;

/* --------------------------------------------------------------------------
   Sayı okuma
   -------------------------------------------------------------------------- */

/** Okunan sayı ve yazıldığı duyarlılığın yarısı (son basamak ± 0,5). */
export type BulkNumber = { value: number; halfStep: number };

/**
 * Metindeki sayıların ondalık ayracını oylar. İki ayraç birden olan sayıda
 * sondaki ondalıktır; tek ayraçlı sayıda ayraçtan sonra üç basamak YOKSA o
 * ayraç ondalıktır ("746,70"). Sıfırla başlayan sayı da kanıttır ("0.333"):
 * binlik grup sıfırla başlamaz (24 Aralık 2026, `lib/decimal-input.ts`).
 * Kanıt yoksa arayüzün dili karar verir.
 */
export function detectDecimal(text: string, locale: string): "," | "." {
  let comma = 0;
  let dot = 0;
  for (const match of text.matchAll(/\d[\d.,]*\d/g)) {
    const token = match[0];
    const lastComma = token.lastIndexOf(",");
    const lastDot = token.lastIndexOf(".");
    if (lastComma >= 0 && lastDot >= 0) {
      if (lastComma > lastDot) comma += 1;
      else dot += 1;
      continue;
    }
    const sep = lastComma >= 0 ? "," : lastDot >= 0 ? "." : null;
    if (!sep) continue;
    const parts = token.split(sep);
    if (parts.length === 2 && (parts[1].length !== 3 || /^0+$/.test(parts[0]))) {
      if (sep === ",") comma += 1;
      else dot += 1;
    }
  }
  if (comma !== dot) return comma > dot ? "," : ".";
  return locale === "tr" ? "," : ".";
}

/**
 * Tek sayı: "$18.374,72", "-$5.345,32", "(1.00)", "−94,50". Yüzde taşıyan
 * değer (`%22,54`) sayı DEĞİLDİR — kurumun K/Z yüzdesi, türetmede
 * kullanılmıyor. Okunamayan her şey null.
 */
export function readBulkNumber(raw: string, decimal: "," | "."): BulkNumber | null {
  if (raw.includes("%")) return null;
  const value = parseAmount(raw, decimal);
  if (value === null || !Number.isFinite(value)) return null;
  const cleaned = raw.replace(/[^\d.,]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  let fraction = 0;
  if (Math.abs(value) !== Number(digits)) {
    const last = Math.max(cleaned.lastIndexOf(","), cleaned.lastIndexOf("."));
    fraction = last >= 0 ? cleaned.length - last - 1 : 0;
  }
  /* Tam sayı tamdır: "30 adet" 30'dur. Kesirli yazılan sayının payı son
     basamağının yarısı. */
  return { value, halfStep: fraction === 0 ? 0 : 0.5 / 10 ** fraction };
}

/* --------------------------------------------------------------------------
   Hedef satır
   -------------------------------------------------------------------------- */

export type BulkTarget = {
  symbol: string;
  quantity: number;
  avgCostUsd: number;
  totalCostUsd: number;
  /** Kurum görünümünde son fiyat — azalışı satışa çevirirken satış fiyatı. */
  priceUsd: number | null;
  valueUsd: number | null;
  pnlUsd: number | null;
  /** Girdinin yuvarlamasından gelen hata payları (mutlak). */
  qtyTolerance: number;
  avgTolerance: number;
  totalTolerance: number;
  source: BulkFormat;
};

export type TargetError = "numbers" | "negativeCost" | "zero" | "symbol";
export type TargetResult = { ok: true; target: BulkTarget } | { ok: false; error: TargetError };

/** Adet + ortalama maliyet. */
export function lotsTarget(symbol: string, quantity: BulkNumber, avgCost: BulkNumber): TargetResult {
  if (!isValidSymbol(symbol)) return { ok: false, error: "symbol" };
  if (!(quantity.value > 0) || !(avgCost.value > 0)) return { ok: false, error: "zero" };
  const qtyTolerance = quantity.halfStep + QTY_FLOOR;
  const avgTolerance = avgCost.halfStep + COST_FLOOR;
  return {
    ok: true,
    target: {
      symbol,
      quantity: quantity.value,
      avgCostUsd: avgCost.value,
      totalCostUsd: quantity.value * avgCost.value,
      priceUsd: null,
      valueUsd: null,
      pnlUsd: null,
      qtyTolerance,
      avgTolerance,
      totalTolerance: quantity.value * avgTolerance + avgCost.value * qtyTolerance,
      source: "lots",
    },
  };
}

/**
 * Kurum görünümü → adet ve maliyet. Hata yayılımı birinci dereceden:
 * adet = d/f → Δadet/adet = Δd/d + Δf/f; toplam = d − k → Δtoplam = Δd + Δk;
 * ortalama = toplam/adet → Δort/ort = Δtoplam/toplam + Δadet/adet.
 */
export function brokerTarget(symbol: string, value: BulkNumber, price: BulkNumber, pnl: BulkNumber): TargetResult {
  if (!isValidSymbol(symbol)) return { ok: false, error: "symbol" };
  if (!(value.value > 0) || !(price.value > 0)) return { ok: false, error: "zero" };
  const quantity = value.value / price.value;
  const total = value.value - pnl.value;
  if (!(total > 0)) return { ok: false, error: "negativeCost" };
  const avg = total / quantity;
  const qtyRel = value.halfStep / value.value + price.halfStep / price.value;
  const totalTolerance = value.halfStep + pnl.halfStep + COST_FLOOR;
  return {
    ok: true,
    target: {
      symbol,
      quantity,
      avgCostUsd: avg,
      totalCostUsd: total,
      priceUsd: price.value,
      valueUsd: value.value,
      pnlUsd: pnl.value,
      qtyTolerance: quantity * qtyRel + QTY_FLOOR,
      avgTolerance: avg * (totalTolerance / total + qtyRel) + COST_FLOOR,
      totalTolerance,
      source: "broker",
    },
  };
}

/* --------------------------------------------------------------------------
   Serbest metinden satırlar
   -------------------------------------------------------------------------- */

export type ParsedRow = {
  /** 1'den başlayan satır numarası (kaydın başladığı satır). */
  line: number;
  symbol: string;
  numbers: BulkNumber[];
  result: TargetResult;
};

export type ParseOutcome = {
  rows: ParsedRow[];
  decimal: "," | ".";
  /** "auto" verildiyse bulunan sıra. */
  order: Exclude<BrokerOrder, "auto">;
};

type Token = { kind: "symbol"; value: string } | { kind: "number"; value: BulkNumber } | { kind: "word" };

function tokenize(line: string, decimal: "," | "."): Token[] {
  /* "$ 746,70" ve "- $5" gibi boşluklu yazımlar tek parça olsun. */
  const tight = line
    .replace(/(US\$|\$|USD)\s+(?=[\d(])/gi, "$1")
    .replace(/([-−–+(])\s+(?=[$\d%])/g, "$1")
    .replace(/%\s+(?=\d)/g, "%");
  const out: Token[] = [];
  for (const piece of tight.split(/[\s\t;|]+/)) {
    if (!piece) continue;
    /* "MU,24.6079,963.92": harf içeren virgüllü parça CSV satırıdır. */
    const parts = /[A-Za-z]/.test(piece) && piece.includes(",") ? piece.split(",") : [piece];
    for (const part of parts) {
      const bare = part.replace(/[:,]+$/, "");
      if (!bare) continue;
      if (/^[A-Z][A-Z.-]{0,9}$/.test(bare) && isValidSymbol(bare) && !STOP_WORDS.has(bare)) {
        out.push({ kind: "symbol", value: bare });
        continue;
      }
      if (/\d/.test(bare)) {
        const number = readBulkNumber(bare, decimal);
        if (number) out.push({ kind: "number", value: number });
        continue;
      }
      out.push({ kind: "word" });
    }
  }
  return out;
}

/** Başlık satırı varsa sırayı o söyler ("Sembol Fiyat Değer K/Z"). */
function headerOrder(text: string): Exclude<BrokerOrder, "auto"> | null {
  for (const line of text.split(/\r?\n/)) {
    const lower = line.toLocaleLowerCase("tr-TR");
    const price = lower.search(/fiyat|price/);
    const value = lower.search(/değer|deger|value|tutar/);
    if (price >= 0 && value >= 0) return price < value ? "priceFirst" : "valueFirst";
  }
  return null;
}

/**
 * Yapıştırılan metni kayıtlara böler. Kayıt bir sembolle başlar, sonraki
 * sembole dek gelen sayıları toplar: hem "MU $746,70 $18.374,72 -$5.345,32"
 * gibi tek satır hem de telefon uygulamasının alt alta kopyaladığı
 * sembol / fiyat / değer / K/Z dizilişi okunur. Karışık harfli sözcükler
 * (şirket adı, "Adet") yok sayılır; "Toplam" gibi satır kaydı bitirir.
 * Aynı sembol iki kez geçerse ilk kayıt kalır, ikincisi hata olur
 * ("symbol"): toplamak sessizce iki hesabı birleştirirdi.
 */
export function parseBulkText(
  text: string,
  { format, order = "auto", locale }: { format: BulkFormat; order?: BrokerOrder; locale: string },
): ParseOutcome {
  const decimal = detectDecimal(text, locale);
  const records: { line: number; symbol: string; numbers: BulkNumber[] }[] = [];
  let current: (typeof records)[number] | null = null;
  text.split(/\r?\n/).forEach((line, index) => {
    if (TERMINATOR.test(line)) {
      current = null;
      return;
    }
    const tokens = tokenize(line, decimal);
    /* Sayısız ve karışık harfli sözcük taşıyan satır şirket adıdır:
       "NVIDIA Corp." satırındaki NVIDIA sembol değil. */
    const nameLine = tokens.some((t) => t.kind === "word") && !tokens.some((t) => t.kind === "number");
    if (nameLine) return;
    for (const token of tokens) {
      if (token.kind === "symbol") {
        current = { line: index + 1, symbol: token.value, numbers: [] };
        records.push(current);
      } else if (token.kind === "number" && current) {
        current.numbers.push(token.value);
      }
    }
  });

  const need = format === "lots" ? 2 : 3;
  let resolved: Exclude<BrokerOrder, "auto"> = order === "auto" ? (headerOrder(text) ?? "priceFirst") : order;
  if (format === "broker" && order === "auto" && headerOrder(text) === null) {
    /* Başlıksız: çoğu pozisyonda adet 1'den büyüktür, yani değer fiyattan
       büyük. Çoğunlukta ilk sayı büyükse sıra "değer, fiyat". Eşitlikte
       kurumun kendi sırası (fiyat önce). */
    let valueFirst = 0;
    let priceFirst = 0;
    for (const record of records) {
      if (record.numbers.length < need) continue;
      const [a, b] = record.numbers;
      if (a.value > b.value) valueFirst += 1;
      else if (a.value < b.value) priceFirst += 1;
    }
    resolved = valueFirst > priceFirst ? "valueFirst" : "priceFirst";
  }

  const seen = new Set<string>();
  const rows = records.map((record): ParsedRow => {
    const duplicate = seen.has(record.symbol);
    seen.add(record.symbol);
    const result: TargetResult = duplicate
      ? { ok: false, error: "symbol" }
      : targetFromNumbers(format, record.symbol, record.numbers, resolved);
    return { ...record, result };
  });
  return { rows, decimal, order: resolved };
}

/** Kaydın sayıları → hedef; satır satır girişte de aynı yol. */
export function targetFromNumbers(
  format: BulkFormat,
  symbol: string,
  numbers: readonly BulkNumber[],
  order: Exclude<BrokerOrder, "auto"> = "priceFirst",
): TargetResult {
  if (format === "lots") {
    if (numbers.length < 2) return { ok: false, error: "numbers" };
    return lotsTarget(symbol, numbers[0], numbers[1]);
  }
  if (numbers.length < 3) return { ok: false, error: "numbers" };
  const [a, b, pnl] = numbers;
  return order === "priceFirst" ? brokerTarget(symbol, b, a, pnl) : brokerTarget(symbol, a, b, pnl);
}

/* --------------------------------------------------------------------------
   Fark: mevcut → yeni
   -------------------------------------------------------------------------- */

export type ExistingLot = { symbol: string; quantity: number; costUsd: number; boughtAt: string };

export type Holding = {
  quantity: number;
  avgCostUsd: number;
  totalCostUsd: number;
  lots: number;
  /** En eski partinin alış günü — "yeniden yaz" tek partiyi bu güne koyar. */
  earliest: string | null;
};

/** Artış/Azalış adede göre; adet aynı ama ortalama farklıysa "adjust"
 *  (Düzeltme): kurum maliyeti farklı biliyor, fark partisi kurulamaz. */
export type DiffStatus = "same" | "increase" | "decrease" | "new" | "remove" | "adjust";
export type BulkAction = "addLot" | "rewrite" | "sell" | "new" | "remove";

export type DiffRow = {
  symbol: string;
  status: DiffStatus;
  before: Holding | null;
  target: BulkTarget | null;
  /** Seçilebilecek eylemler; ilk eleman varsayılan. "same"de boş. */
  actions: BulkAction[];
  /** Artışta fark partisi: adet ve hisse başı maliyet. Anlamsızsa null. */
  addLot: { quantity: number; costUsd: number } | null;
  /** Azalışta satılacak adet. */
  sellQuantity: number | null;
};

export function holdingOf(lots: readonly ExistingLot[]): Holding {
  const quantity = lots.reduce((sum, lot) => sum + lot.quantity, 0);
  const totalCostUsd = lots.reduce((sum, lot) => sum + lot.quantity * lot.costUsd, 0);
  const earliest = lots.reduce<string | null>((min, lot) => (min === null || lot.boughtAt < min ? lot.boughtAt : min), null);
  return { quantity, totalCostUsd, avgCostUsd: quantity > 0 ? totalCostUsd / quantity : 0, lots: lots.length, earliest };
}

/**
 * Fark partisi: adet farkı ve maliyet farkı (yeni toplam − eski toplam).
 * Fark maliyeti eksi ya da sıfırsa, ya da partinin fiyatı kendi hata
 * payının %10'undan belirsizse (adet farkı yuvarlama kadar küçük) parti
 * kurulmaz — eski partilere bölüştürülemeyen bir fark "yeniden yaz" ister.
 */
export function addLotFor(before: Holding, target: BulkTarget): { quantity: number; costUsd: number } | null {
  const quantity = target.quantity - before.quantity;
  const total = target.totalCostUsd - before.totalCostUsd;
  if (!(quantity > target.qtyTolerance) || !(total > 0)) return null;
  const costUsd = total / quantity;
  const noise = (costUsd * target.qtyTolerance + target.totalTolerance) / quantity;
  if (costUsd < COST_FLOOR || noise > LOT_PRICE_NOISE * costUsd) return null;
  return { quantity: roundTo(quantity, QTY_DECIMALS), costUsd: roundTo(costUsd, COST_DECIMALS) };
}

export function diffHoldings(existing: readonly ExistingLot[], targets: readonly BulkTarget[]): DiffRow[] {
  const bySymbol = new Map<string, ExistingLot[]>();
  for (const lot of existing) {
    const list = bySymbol.get(lot.symbol);
    if (list) list.push(lot);
    else bySymbol.set(lot.symbol, [lot]);
  }
  const rows: DiffRow[] = [];
  const listed = new Set<string>();
  for (const target of targets) {
    listed.add(target.symbol);
    const lots = bySymbol.get(target.symbol);
    if (!lots || lots.length === 0) {
      rows.push({ symbol: target.symbol, status: "new", before: null, target, actions: ["new"], addLot: null, sellQuantity: null });
      continue;
    }
    const before = holdingOf(lots);
    const dq = target.quantity - before.quantity;
    const sameQty = Math.abs(dq) <= target.qtyTolerance;
    const sameAvg = Math.abs(target.avgCostUsd - before.avgCostUsd) <= target.avgTolerance;
    if (sameQty) {
      rows.push({
        symbol: target.symbol,
        status: sameAvg ? "same" : "adjust",
        before,
        target,
        actions: sameAvg ? [] : ["rewrite"],
        addLot: null,
        sellQuantity: null,
      });
      continue;
    }
    if (dq > 0) {
      const addLot = addLotFor(before, target);
      rows.push({
        symbol: target.symbol,
        status: "increase",
        before,
        target,
        actions: addLot ? ["addLot", "rewrite"] : ["rewrite"],
        addLot,
        sellQuantity: null,
      });
      continue;
    }
    rows.push({
      symbol: target.symbol,
      status: "decrease",
      before,
      target,
      actions: ["sell", "rewrite"],
      addLot: null,
      sellQuantity: roundTo(-dq, QTY_DECIMALS),
    });
  }
  for (const [symbol, lots] of bySymbol) {
    if (listed.has(symbol)) continue;
    rows.push({ symbol, status: "remove", before: holdingOf(lots), target: null, actions: ["remove"], addLot: null, sellQuantity: null });
  }
  return rows;
}

/**
 * Seçilen eylemden sonra sembolün hâli — ekranın "sonra" sütunu ve toplam.
 * Satışta kalan partiler FIFO ile düşer: en eski partiler gider, kalan
 * ortalama kurumunkinden (çoğu kurum ortalama maliyet yöntemi kullanır)
 * farklı çıkabilir; ekran bunu söyler.
 */
export function projectRow(row: DiffRow, action: BulkAction | null, lots: readonly ExistingLot[]): Holding | null {
  const own = lots.filter((lot) => lot.symbol === row.symbol);
  if (action === null || row.status === "same") return row.before;
  if (action === "remove") return null;
  if (action === "sell" && row.sellQuantity !== null) {
    const remaining = fifoRemainder(own, row.sellQuantity);
    return remaining.length > 0 ? holdingOf(remaining) : null;
  }
  if (!row.target) return row.before;
  return {
    quantity: row.target.quantity,
    avgCostUsd: row.target.avgCostUsd,
    totalCostUsd: row.target.totalCostUsd,
    lots: action === "addLot" ? own.length + 1 : 1,
    earliest: row.before?.earliest ?? null,
  };
}

/** FIFO ile `quantity` düşüldükten sonra kalan partiler (alış gününe göre). */
export function fifoRemainder(lots: readonly ExistingLot[], quantity: number): ExistingLot[] {
  const ordered = lots.map((lot, index) => ({ lot, index })).sort((a, b) => (a.lot.boughtAt === b.lot.boughtAt ? a.index - b.index : a.lot.boughtAt < b.lot.boughtAt ? -1 : 1));
  let left = quantity;
  const out: ExistingLot[] = [];
  for (const { lot } of ordered) {
    if (left <= QTY_FLOOR) {
      out.push(lot);
      continue;
    }
    const take = Math.min(lot.quantity, left);
    left -= take;
    const rest = lot.quantity - take;
    if (rest > QTY_FLOOR) out.push({ ...lot, quantity: rest });
  }
  return out;
}

/* --------------------------------------------------------------------------
   Yazma planı (sunucu)
   -------------------------------------------------------------------------- */

/** Ekranın gönderdiği karar: hedef ve okurun SEÇTİĞİ eylem. `seen` okurun
 *  ekranda gördüğü mevcut hâl — sunucudaki hâl farklıysa plan bayattır. */
export type BulkApplyItem = {
  symbol: string;
  action: BulkAction;
  quantity: number;
  avgCostUsd: number;
  /** Satışta satış fiyatı. */
  priceUsd: number | null;
  seen: { quantity: number; totalCostUsd: number } | null;
};

/** Sunucunun okuduğu parti: sayılar `numeric`in METNİ (kayan nokta kaybı yok). */
export type StoredLot = { id: string; symbol: string; quantity: string; costUsd: string; boughtAt: string; note: string | null };

export type PlannedInsert = { symbol: string; quantity: string; costUsd: string; boughtAt: string; note: string | null };
export type PlannedSale = { symbol: string; quantity: number; priceUsd: string; steps: SaleStepInput[] };

export type BulkPlan =
  | {
      ok: true;
      /** Bütün partileri silinecek semboller (yeniden yaz, kaldır). */
      deleteSymbols: string[];
      sales: PlannedSale[];
      inserts: PlannedInsert[];
      /** İşlem sonunda hesabın satır sayısı — batch'in bekçisi bunu sınar. */
      finalCount: number;
    }
  | { ok: false; reason: "stale" | "invalid" | "saleTooMany"; symbol?: string };

/** Görülen ile saklanan aynı mı: adet sekizinci, maliyet sentin yarısı. */
const SEEN_QTY = 1e-6;
const SEEN_TOTAL = 0.005;

/**
 * Kararları deyimlere çevrilecek plana dönüştürür. Eylem, SUNUCUNUN okuduğu
 * partilere göre yeniden sınanır: ekranın sınıflandırmasına güvenilmez
 * (eski sekme, el yapımı istek). Kurallar:
 *   - addLot: adet artmış ve maliyet farkı artı olmalı; fark yeni parti
 *     (adet farkı, fark maliyeti ÷ adet farkı, alış günü `boughtAt`).
 *     Eski partiler, yani FIFO sırası ve alış günlerinin TL kuru, kalır.
 *   - sell: adet azalmış olmalı; fark FIFO ile satılır (`planFifoSale`),
 *     satış kaydı gerçekleşen K/Z'ye girer.
 *   - rewrite: sembolün partileri silinir, tek parti EN ESKİ alış gününde
 *     yazılır (alış günü bilinmiyorsa `boughtAt`).
 *   - new: sembol portföyde olmamalı; tek parti `boughtAt` gününde.
 *   - remove: sembolün partileri silinir (satış kaydı yazılmaz).
 */
export function planBulkWrite(
  lots: readonly StoredLot[],
  items: readonly BulkApplyItem[],
  { boughtAt, soldAt }: { boughtAt: string; soldAt: string },
): BulkPlan {
  const bySymbol = new Map<string, StoredLot[]>();
  for (const lot of lots) {
    const list = bySymbol.get(lot.symbol);
    if (list) list.push(lot);
    else bySymbol.set(lot.symbol, [lot]);
  }
  const deleteSymbols: string[] = [];
  const sales: PlannedSale[] = [];
  const inserts: PlannedInsert[] = [];
  let finalCount = lots.length;
  const touched = new Set<string>();

  for (const item of items) {
    if (touched.has(item.symbol)) return { ok: false, reason: "invalid", symbol: item.symbol };
    touched.add(item.symbol);
    const own = bySymbol.get(item.symbol) ?? [];
    const quantity = own.reduce((sum, lot) => sum + Number(lot.quantity), 0);
    const total = own.reduce((sum, lot) => sum + Number(lot.quantity) * Number(lot.costUsd), 0);

    /* Ekranın gördüğü hâl ile bugünkü hâl. */
    if (item.action === "new") {
      if (own.length > 0) return { ok: false, reason: "stale", symbol: item.symbol };
    } else {
      if (own.length === 0 || !item.seen) return { ok: false, reason: "stale", symbol: item.symbol };
      if (Math.abs(item.seen.quantity - quantity) > SEEN_QTY || Math.abs(item.seen.totalCostUsd - total) > SEEN_TOTAL) {
        return { ok: false, reason: "stale", symbol: item.symbol };
      }
    }

    const targetTotal = item.quantity * item.avgCostUsd;
    const earliest = own.reduce<string | null>((min, lot) => (min === null || lot.boughtAt < min ? lot.boughtAt : min), null);
    switch (item.action) {
      case "addLot": {
        const dq = item.quantity - quantity;
        const dTotal = targetTotal - total;
        if (!(dq > QTY_FLOOR) || !(dTotal > 0)) return { ok: false, reason: "invalid", symbol: item.symbol };
        const cost = roundTo(dTotal / dq, COST_DECIMALS);
        if (cost < COST_FLOOR) return { ok: false, reason: "invalid", symbol: item.symbol };
        inserts.push({ symbol: item.symbol, quantity: fixed(dq, QTY_DECIMALS), costUsd: fixed(cost, COST_DECIMALS), boughtAt, note: null });
        finalCount += 1;
        break;
      }
      case "sell": {
        const sellQty = roundTo(quantity - item.quantity, QTY_DECIMALS);
        if (!(sellQty > QTY_FLOOR) || item.priceUsd === null || !(item.priceUsd > 0)) {
          return { ok: false, reason: "invalid", symbol: item.symbol };
        }
        const saleLots: SaleLot[] = own.map((lot) => ({ id: lot.id, quantity: Number(lot.quantity), costUsd: Number(lot.costUsd), boughtAt: lot.boughtAt, note: lot.note }));
        const plan = planFifoSale(saleLots, sellQty, soldAt);
        if (!plan.ok) return { ok: false, reason: "saleTooMany", symbol: item.symbol };
        sales.push({
          symbol: item.symbol,
          quantity: sellQty,
          priceUsd: String(item.priceUsd),
          steps: plan.steps.map((step) => ({ lotId: step.lot.id, take: step.take, exhausted: step.exhausted })),
        });
        finalCount -= plan.steps.filter((step) => step.exhausted).length;
        break;
      }
      case "rewrite":
      case "new": {
        deleteSymbols.push(item.symbol);
        finalCount -= own.length;
        inserts.push({
          symbol: item.symbol,
          quantity: fixed(item.quantity, QTY_DECIMALS),
          costUsd: fixed(item.avgCostUsd, COST_DECIMALS),
          boughtAt: item.action === "rewrite" && earliest ? earliest : boughtAt,
          note: null,
        });
        finalCount += 1;
        break;
      }
      case "remove": {
        deleteSymbols.push(item.symbol);
        finalCount -= own.length;
        break;
      }
    }
  }
  /* "new" sembolünün silinecek partisi yok; silme listesinde durması
     zararsız ama deyim boşa koşmasın. */
  const withLots = deleteSymbols.filter((symbol) => (bySymbol.get(symbol)?.length ?? 0) > 0);
  return { ok: true, deleteSymbols: withLots, sales, inserts, finalCount };
}

/* --------------------------------------------------------------------------
   Yardımcılar
   -------------------------------------------------------------------------- */

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** `numeric` sütuna gidecek metin: sabit ondalık, sondaki sıfırlar atılmış. */
function fixed(value: number, decimals: number): string {
  return value.toFixed(decimals).replace(/\.?0+$/, "");
}
