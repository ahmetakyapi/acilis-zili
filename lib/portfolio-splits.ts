import { canonicalSymbol } from "@/lib/symbols";

/**
 * HİSSE BÖLÜNMESİNDE PORTFÖY DÜZELTMESİ (24 Kasım, sahibinin isteği:
 * "split düzeltmesini de yapalım").
 *
 * SanDisk 20 Kasım'da 8'e 1 bölündü; portföydeki SNDK partileri bölünme
 * öncesi adet ve maliyetle kaldı (14,84 adet × 1.406 $). Fiyat artık 76 $,
 * ekran −%94,5 zarar gösteriyordu. Kurum adedi 8 ile çarpıp maliyeti 8'e
 * bölüyor; burada aynısı: toplam maliyet (adet × maliyet) DEĞİŞMEZ.
 *
 * HANGİ PARTİ DÜZELTİLİR — iki şart birden:
 * 1. Alış bölünmeden ÖNCE (`boughtAt < exDate`): sonra alınan hisse zaten
 *    yeni fiyattan.
 * 2. Parti bölünmeden önce GİRİLMİŞ ya da en son o tarihten önce
 *    düzeltilmiş (`baseline < exDate`). Baseline, satırın yaratıldığı ET
 *    günü ile işaret defterindeki (`portfolio_split_marks.through`) günün
 *    geç olanı. Bölünmeden SONRA girilen eski tarihli parti çoğunlukla
 *    kurumun bugünkü (bölünmüş) rakamlarıyla girilir; onu yeniden bölmek
 *    adedi ikinci kez çarpardı. Elle düzeltilen ya da formdan güncellenen
 *    parti de işaretlenir (app/actions/portfolio.ts → `updatePosition`).
 *    Bölünme günü girilen parti de bölünmüş sayılır: belirsizlikte ikinci
 *    kez çarpmaktansa dokunmamak doğru (geri dönüşü var, okur düzeltir).
 *
 * NE ZAMAN — bölünme hak kesim (ex) günü AÇILIŞTA geçerli. Açılıştan önce
 * kotasyon hâlâ dünkü (bölünmemiş) kapanış; adet erken çarpılırsa portföy
 * birkaç saat 8 katı görünür. `effectiveSplits` ex günü yalnız 09:30 ET'den
 * sonra sayar.
 *
 * EKSTRE AYRI KURAL (24 Aralık 2026): elle girilen eski tarihli parti
 * kurumun bugünkü rakamı sayılır (2. şart), aracı kurum ekstresinin satırı
 * ise İŞLEM GÜNÜNÜN adedidir; aktarımda önizleme onu bölünmeye göre kendisi
 * çevirir (`lib/portfolio-import.ts` → `tradesInTodaysUnits`). İki yol da
 * "hangi bölünmeler bu günden sonra" sorusunu `splitsAfter`e sorar.
 *
 * SAF MODÜL: veri ve yazma lib/portfolio-split-apply.ts'te; testler
 * tests/portfolio-splits.test.ts.
 */

export type StockSplit = {
  symbol: string;
  /** Hak kesim günü, ET "YYYY-MM-DD". */
  exDate: string;
  /** Yeni adet / eski adet: 8'e 1 bölünmede 8, 50'de 1 birleşmede 0,02. */
  ratio: number;
};

export type SplitLot = {
  id: string;
  symbol: string;
  /** numeric sütunların metni ("14.83593213"). */
  quantity: string;
  costUsd: string;
  /** ET "YYYY-MM-DD". */
  boughtAt: string;
  /** Satırın yaratıldığı ET günü. */
  createdDate: string;
  /** İşaret defterindeki gün; yoksa null. */
  through: string | null;
};

export type SplitAdjustment = {
  id: string;
  symbol: string;
  /** Yazmadan önceki değerler — yazma koşulu (eşzamanlı satış/düzeltme ezilmesin). */
  fromQuantity: string;
  fromCostUsd: string;
  quantity: string;
  costUsd: string;
  /** Uygulanan bölünmeler, eskiden yeniye. */
  applied: StockSplit[];
  /** Defterin yeni günü: uygulanan son bölünmenin ex günü. */
  through: string;
};

/** Sütunların ölçeği (lib/schema.ts → portfolioPositions). */
const QUANTITY_SCALE = 8;
const COST_SCALE = 6;
/** 09:30 ET, dakika. */
const OPEN_MINUTES = 570;

/** Bugün geçerli olmuş bölünmeler: ex günü geçmiş, ya da bugün ve seans açılmış. */
export function effectiveSplits(splits: readonly StockSplit[], todayEt: string, etMinutes: number): StockSplit[] {
  return splits.filter(
    (split) =>
      Number.isFinite(split.ratio) &&
      split.ratio > 0 &&
      split.ratio !== 1 &&
      (split.exDate < todayEt || (split.exDate === todayEt && etMinutes >= OPEN_MINUTES)),
  );
}

/**
 * Sembolün `after` gününden SONRA (o gün hariç: hak kesim gününün işlemi yeni
 * adetle yapılır), `through` gününe dek (dahil) gelen bölünmeleri, eskiden
 * yeniye. Aynı gün iki kayıt (sağlayıcı düzeltmesi) tek bölünme sayılır;
 * oranı bozuk kayıt atılır.
 */
export function splitsAfter<S extends StockSplit>(splits: readonly S[], symbol: string, after: string, through?: string): S[] {
  const key = canonicalSymbol(symbol);
  const seen = new Set<string>();
  return splits
    .filter(
      (split) =>
        canonicalSymbol(split.symbol) === key &&
        split.exDate > after &&
        (through === undefined || split.exDate <= through) &&
        Number.isFinite(split.ratio) &&
        split.ratio > 0 &&
        split.ratio !== 1,
    )
    .sort((a, b) => (a.exDate < b.exDate ? -1 : a.exDate > b.exDate ? 1 : 0))
    .filter((split) => (seen.has(split.exDate) ? false : (seen.add(split.exDate), true)));
}

/** Ardışık bölünmelerin toplam oranı (bugünkü adet / o günkü adet). */
export const splitRatio = (splits: readonly StockSplit[]): number => splits.reduce((product, split) => product * split.ratio, 1);

/** Oranı tam sayıya çevirmek için denenen çarpanlar (1,5:1 → 3:2). */
const LABEL_SCALES = [1, 2, 3, 4, 5, 10, 20, 50, 100];

/**
 * Bölünmenin okunan biçimi: "3:1", "3:2", birleşmede "1:10". Kayıt tam
 * sayıya inmiyorsa (hisse temettüsü gibi 1,0274:1) sayı `format`tan geçer.
 */
export function splitLabel(split: { newRate: number; oldRate: number }, format: (value: number) => string): string {
  const whole = (value: number) => Math.abs(value - Math.round(value)) < 1e-9;
  for (const scale of LABEL_SCALES) {
    if (!whole(split.newRate * scale) || !whole(split.oldRate * scale)) continue;
    const a = Math.round(split.newRate * scale);
    const b = Math.round(split.oldRate * scale);
    let [x, y] = [a, b];
    while (y > 0) [x, y] = [y, x % y];
    return `${a / x}:${b / x}`;
  }
  return `${format(split.newRate)}:${format(split.oldRate)}`;
}

/** Partilere düşen düzeltmeler. Bölünmeler önceden `effectiveSplits`ten geçmiş olmalı. */
export function splitAdjustments(lots: readonly SplitLot[], splits: readonly StockSplit[]): SplitAdjustment[] {
  const out: SplitAdjustment[] = [];
  for (const lot of lots) {
    const baseline = lot.through && lot.through > lot.createdDate ? lot.through : lot.createdDate;
    const due = splitsAfter(splits, lot.symbol, lot.boughtAt > baseline ? lot.boughtAt : baseline);
    if (due.length === 0) continue;
    const ratio = splitRatio(due);
    const quantity = Number(lot.quantity) * ratio;
    const cost = Number(lot.costUsd) / ratio;
    const quantityText = quantity.toFixed(QUANTITY_SCALE);
    /* Birleşmede (reverse split) kırıntı adet sıfıra yuvarlanabilir; adet
       pozitif kısıtı (0046) yazmayı düşürür. Kırıntıya dokunulmaz. */
    if (!(Number(quantityText) > 0) || !Number.isFinite(cost)) continue;
    out.push({
      id: lot.id,
      symbol: lot.symbol,
      fromQuantity: lot.quantity,
      fromCostUsd: lot.costUsd,
      quantity: quantityText,
      costUsd: cost.toFixed(COST_SCALE),
      applied: due,
      through: due[due.length - 1]!.exDate,
    });
  }
  return out;
}

export type SplitAlert = { id: string; symbol: string; target: string; refPrice: string | null; /** Kuruluş ya da son düzeltme, ET günü. */ since: string };
export type AlertSplitAdjustment = { id: string; fromTarget: string; target: string; refPrice: string | null };

/** Bölünmeden önce kurulmuş fiyat alarmlarının yeni hedefi (hedef / oran). */
export function alertSplitAdjustments(alerts: readonly SplitAlert[], splits: readonly StockSplit[]): AlertSplitAdjustment[] {
  return alerts.flatMap((alert) => {
    const due = splitsAfter(splits, alert.symbol, alert.since);
    if (due.length === 0) return [];
    const ratio = splitRatio(due);
    const target = (Number(alert.target) / ratio).toFixed(COST_SCALE);
    if (!(Number(target) > 0)) return [];
    return [{ id: alert.id, fromTarget: alert.target, target, refPrice: alert.refPrice === null ? null : (Number(alert.refPrice) / ratio).toFixed(COST_SCALE) }];
  });
}
