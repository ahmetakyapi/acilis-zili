/**
 * Hisse sayfasının cümleleri ve işaret kararları (mobil okunabilirlik turu 3,
 * 19 Aralık 2026). Sahibinin sözü: "çok daha karmaşıklıktan uzak, daha
 * anlaşılabilir"; ORTAK kural: durumu anlatan, VERİDEN KODLA üretilen kısa
 * cümle çıplak rakamdan iyidir. Hepsi saf: girdi sayı, çıktı metin ya da
 * ölçek. Testleri `tests/stock-lines.test.ts`.
 *
 * Karşılama cümlesi ve 52 hafta cümlesi (`heroStatusLine`, `week52Line`,
 * `bandDistance`) 1 Ocak 2027'de silindi: ekranda kullanıcıları kalmamıştı.
 */
import type { Dictionary } from "@/lib/i18n";
import { formatPercentPlain } from "@/lib/utils";

type Copy = Dictionary["stockHero"];

export type TargetScale = {
  /** Ölçeğin uçları: en düşük/en yüksek hedef ve fiyatın en dışı. */
  min: number;
  max: number;
  /** 0–100 konumlar; uç hedef yoksa null. */
  low: number | null;
  high: number | null;
  mean: number;
  price: number;
  /** Ortalama hedefin fiyata göre yüzdesi. */
  upside: number;
};

/**
 * Analist Hedefleri ölçeği: fiyat, ortalama, en düşük ve en yüksek hedef
 * AYNI eksende. Fiyat hedef aralığının dışındaysa eksen onu da kapsar,
 * im uçta asılı kalmaz. Hedef ya da fiyat yoksa ölçek çizilmez.
 */
export function targetScale(input: {
  price: number | null;
  mean: number | null;
  low: number | null;
  high: number | null;
}): TargetScale | null {
  const { price, mean } = input;
  if (price === null || mean === null || !(price > 0) || !(mean > 0)) return null;
  const low = input.low !== null && input.low > 0 ? input.low : null;
  const high = input.high !== null && input.high > 0 && (low === null || input.high > low) ? input.high : null;
  const values = [price, mean, ...(low !== null ? [low] : []), ...(high !== null ? [high] : [])];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < max * 0.02) {
    /* Hepsi aynı noktadaysa (tek hedef, fiyat ona eşit) eksen ±%5 açılır. */
    min = min * 0.95;
    max = max * 1.05;
  }
  const at = (value: number) => ((value - min) / (max - min)) * 100;
  return {
    min,
    max,
    low: low !== null ? at(low) : null,
    high: high !== null ? at(high) : null,
    mean: at(mean),
    price: at(price),
    upside: ((mean - price) / price) * 100,
  };
}

/** Potansiyel cümlesi — yön metinde, renk yalnız işaretten. */
export function targetLine(
  upside: number,
  copy: Pick<Copy, "targetUp" | "targetDown" | "targetFlat">,
  locale: string,
): string {
  if (Math.abs(upside) < 0.5) return copy.targetFlat;
  return (upside > 0 ? copy.targetUp : copy.targetDown).replace("{pct}", formatPercentPlain(upside, locale, 1));
}

export type AverageRow = { window: number; value: number; distance: number; side: "above" | "below" };

/**
 * Fiyatın her ortalamaya göre yeri ve uzaklığı. Uzaklık ortalamaya göre
 * yüzde: (fiyat − ortalama) / ortalama. Eşitlik "üstünde" sayılır (fiyat
 * ortalamanın altına inmedi).
 */
export function averageRows(
  price: number | null,
  averages: readonly { window: number; value: number | null }[],
): AverageRow[] {
  if (price === null || !(price > 0)) return [];
  return averages
    .filter((a): a is { window: number; value: number } => a.value !== null && a.value > 0)
    .map((a) => {
      const distance = ((price - a.value) / a.value) * 100;
      return { window: a.window, value: a.value, distance, side: distance >= 0 ? "above" : "below" };
    });
}

/**
 * Uzun şirket tanıtımı: ilk cümle görünür, devamı açılır. Tek cümleyse ya da
 * ilk cümle metnin çoğunu tutuyorsa (kalan 40 karakterden kısa) bölünmez.
 */
export function splitIntro(text: string | null | undefined): { lead: string; rest: string | null } {
  const clean = (text ?? "").trim();
  if (!clean) return { lead: "", rest: null };
  const match = clean.match(/^(.+?[.!?])\s+(?=\p{Lu}|\d)/u);
  if (!match) return { lead: clean, rest: null };
  const lead = match[1]!;
  const rest = clean.slice(match[0].length).trim();
  if (rest.length < 40) return { lead: clean, rest: null };
  return { lead, rest };
}

/**
 * Tabana oturan çubukların yüksekliği (yüzde): sıfırdan değere, ölçek en
 * büyük değer. Negatif ya da eksik değer çubuk çizmez (null).
 */
export function baseBars(values: readonly (number | null)[]): (number | null)[] {
  const peak = Math.max(0, ...values.filter((v): v is number => v !== null && v > 0));
  if (!(peak > 0)) return values.map(() => null);
  return values.map((v) => (v !== null && v > 0 ? Math.max(2, (v / peak) * 100) : null));
}

/**
 * Sıfır çizgisinden iki yana açılan seans çubuğunun yarı genişliği (0–50):
 * ölçek beş seansın en büyük mutlak değişimi, taban en az %0,5 (sakin bir
 * haftada %0,1'lik gün tam çubuk gibi görünmesin).
 */
export function sessionHalfWidths(changes: readonly number[]): number[] {
  const peak = Math.max(0.5, ...changes.map((c) => Math.abs(c)));
  return changes.map((c) => (Math.abs(c) / peak) * 50);
}

/**
 * Hareketli ortalamaların tek cümlelik özeti (29 Kasım 2026'da panelde satır
 * içiydi; 19 Aralık 2026'da teste girsin diye buraya taşındı, metin aynı).
 * "Fiyat 200 günlük ortalamanın üstünde, 50 ve 100 günlüğün altında."
 */
export function averagesSentence(
  rows: readonly Pick<AverageRow, "window" | "side">[],
  copy: Pick<Dictionary["stockVisuals"], "maAboveAll" | "maBelowAll" | "maAbove" | "maBelow" | "maBelowLead" | "maJoin" | "maSep">,
): string | null {
  if (rows.length === 0) return null;
  const up = rows.filter((r) => r.side === "above");
  const down = rows.filter((r) => r.side === "below");
  const days = (list: typeof rows) => list.map((r) => String(r.window)).join(copy.maJoin);
  if (rows.length === 3 && down.length === 0) return copy.maAboveAll;
  if (rows.length === 3 && up.length === 0) return copy.maBelowAll;
  return (
    [
      up.length > 0 ? copy.maAbove.replace("{list}", days(up)) : null,
      down.length > 0 ? (up.length > 0 ? copy.maBelow : copy.maBelowLead).replace("{list}", days(down)) : null,
    ]
      .filter(Boolean)
      .join(copy.maSep) + "."
  );
}
