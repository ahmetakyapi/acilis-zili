import type { Pivots } from "./technical";
import { spreadLabels } from "./technical-visuals";

/**
 * TEKNİK GÖRÜNÜM PANELİNİN GEOMETRİSİ (21 Aralık 2026; sahibinin sözü:
 * "gereksiz boşluklar… alanları daha iyi kullansın ve çok daha görsel
 * olsun"). Panel (`app/(app)/hisse/[symbol]/_panels/TechnicalSnapshotPanel.tsx`)
 * düz bir etiket–sayı listesiydi; artık dört gösterge karosu ve pivotlarla
 * güncel fiyatı aynı eksende gösteren tek bir seviye şeridi çiziyor. Bütün
 * aritmetik burada, saf ve testli (`tests/technical-snapshot-view.test.ts`);
 * bileşen yalnız yüzdeleri basıyor.
 */

export type PivotKey = "s2" | "s1" | "p" | "r1" | "r2";
export const PIVOT_KEYS: readonly PivotKey[] = ["s2", "s1", "p", "r1", "r2"];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/* Eksenin iki ucundaki pay: uçtaki çentik kutunun kenarına yapışmasın. */
const SCALE_PAD = 0.06;
/* Etiketlerin ortası bu aralıkta kalır; yarı genişlikleri kutudan taşmaz. */
const LABEL_MIN = 0.08;
const LABEL_MAX = 0.92;

export type PivotScale = {
  levels: { key: PivotKey; value: number; at: number; labelAt: number }[];
  price: { value: number; at: number } | null;
  /** Fiyatın ± ATR bandı — "sıradan bir günün salınımı". */
  band: { from: number; to: number } | null;
  /** Destek (S2 → P) ve direnç (P → R2) kuşakları. */
  supportZone: { from: number; to: number };
  resistanceZone: { from: number; to: number };
};

/**
 * Pivotlar, fiyat ve ATR bandı tek doğrusal eksende. Eksen hepsini kapsar
 * (fiyat S2'nin altındaysa eksen fiyata kadar uzar), iki uçta `SCALE_PAD`
 * pay. Etiketler `spreadLabels` ile itilir; çentikler yerinde kalır.
 * `labelGap` etiketler arası en az pay (eksenin oranı).
 */
export function pivotScale(
  pivots: Pivots,
  price: number | null,
  atr: number | null,
  labelGap = 0.16,
): PivotScale | null {
  const raw = PIVOT_KEYS.map((key) => ({ key, value: pivots[key] }));
  if (raw.some((level) => !Number.isFinite(level.value))) return null;
  const livePrice = price !== null && Number.isFinite(price) && price > 0 ? price : null;
  const liveAtr = livePrice !== null && atr !== null && Number.isFinite(atr) && atr > 0 ? atr : null;
  const values = raw.map((level) => level.value);
  if (livePrice !== null) values.push(livePrice);
  /* ATR BANDI EKSENİ GENİŞLETMEZ (21 Aralık 2026, canlı ALAB ölçümü). Bant
     ekseni ±21 $ uzatınca beş pivot şeridin orta üçte birine sıkışıyor,
     `spreadLabels` etiketleri çentiklerinden 180 piksele kadar uzağa itiyordu
     ("2. Destek" fiyatın solunda okunuyordu). Bant eksene kırpılır. */
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || Math.abs(hi) * 0.02 || 1;
  const at = (value: number) => clamp01(SCALE_PAD + ((value - lo) / span) * (1 - 2 * SCALE_PAD));
  const placed = spreadLabels(
    raw.map((level) => at(level.value)),
    labelGap,
    LABEL_MIN,
    LABEL_MAX,
  );
  const levels = raw.map((level, index) => ({ ...level, at: at(level.value), labelAt: placed[index]! }));
  const priceAt = livePrice !== null ? at(livePrice) : null;
  const byKey = (key: PivotKey) => levels.find((level) => level.key === key)!.at;
  return {
    levels,
    price:
      livePrice !== null && priceAt !== null
        ? { value: livePrice, at: priceAt }
        : null,
    band:
      liveAtr !== null && livePrice !== null
        ? {
            from: Math.max(SCALE_PAD, at(livePrice - liveAtr)),
            to: Math.min(1 - SCALE_PAD, at(livePrice + liveAtr)),
          }
        : null,
    supportZone: { from: Math.min(byKey("s2"), byKey("p")), to: Math.max(byKey("s2"), byKey("p")) },
    resistanceZone: { from: Math.min(byKey("p"), byKey("r2")), to: Math.max(byKey("p"), byKey("r2")) },
  };
}

export type PricePlace =
  | { kind: "below"; key: PivotKey }
  | { kind: "above"; key: PivotKey }
  | { kind: "at"; key: PivotKey }
  | { kind: "between"; low: PivotKey; high: PivotKey };

/**
 * Fiyatın pivotlara göre yeri — tek cümlelik okuma ("Fiyat 2. Desteğin
 * Altında"). Bir seviyeye `tolerancePct` kadar yakınsa "o seviyede".
 */
export function pricePlace(pivots: Pivots, price: number | null, tolerancePct = 0.15): PricePlace | null {
  if (price === null || !Number.isFinite(price) || price <= 0) return null;
  const sorted = PIVOT_KEYS.map((key) => ({ key, value: pivots[key] }))
    .filter((level) => Number.isFinite(level.value))
    .sort((a, b) => a.value - b.value);
  if (sorted.length === 0) return null;
  const near = sorted.find((level) => level.value > 0 && (Math.abs(price - level.value) / level.value) * 100 <= tolerancePct);
  if (near) return { kind: "at", key: near.key };
  if (price < sorted[0]!.value) return { kind: "below", key: sorted[0]!.key };
  if (price > sorted.at(-1)!.value) return { kind: "above", key: sorted.at(-1)!.key };
  for (let i = 0; i < sorted.length - 1; i++) {
    if (price > sorted[i]!.value && price < sorted[i + 1]!.value) {
      return { kind: "between", low: sorted[i]!.key, high: sorted[i + 1]!.key };
    }
  }
  return null;
}

/**
 * Sıfırı ortada olan eksende `from` → `to` aralığının yeri (pay, 0–1).
 * Eksen −limit … +limit; dışarı taşan değer uca kırpılır. MACD'de aralık
 * sinyalden MACD'ye (boyu histogramın kendisi), ortalamaya uzaklıkta
 * sıfırdan farka.
 */
export function centeredSpan(from: number, to: number, limit: number): { left: number; width: number } | null {
  if (![from, to, limit].every(Number.isFinite) || limit <= 0) return null;
  const at = (value: number) => clamp01(0.5 + value / (2 * limit));
  const a = at(from);
  const b = at(to);
  return { left: Math.min(a, b), width: Math.abs(b - a) };
}

/** Ortalamaya uzaklık ekseninin yarı genişliği (%): en az 10, fark taşmasın diye %25 pay. */
export function gapLimit(gapPct: number): number {
  return Math.max(10, Math.abs(gapPct) * 1.25);
}

/** MACD ekseninin yarı genişliği: iki çizginin büyüğü + %15 pay. */
export function macdLimit(macd: number, signal: number): number {
  const top = Math.max(Math.abs(macd), Math.abs(signal));
  return top > 0 ? top * 1.15 : 1;
}
