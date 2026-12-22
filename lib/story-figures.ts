import type { Block } from "@/components/article/parse-blocks";
import { directionOf, formatPercent, MONEY_GAP, SIGN_GAP, type Direction } from "@/lib/utils";

/* ==========================================================================
   Mercek rakamlarının ortak yazımı — saf, React'siz (22 Aralık 2026)

   Sahibinin sözü (22 Aralık 2026): "yüzde değeri yazmıyor, anlaşılmıyor,
   değerleri iyi durmuyor, daha iyi hâle getirelim". Canlı /mercek'te üç
   kusur aynı kökten geliyordu: rutinin yazdığı rakam olduğu gibi basılıyor,
   sitenin kendi biçimlendirdiği rakamın yanında başka imlayla duruyordu.

   1. Öncesi-sonrası bloğunda değerler yüzdeyse (%52 → %81) hap göreli
      değişimi ("+%55,77") yazıyordu; okur farkı (29 puan) arıyor. Şerit de
      büyük değere göre ölçekleniyordu, %81 dolu çizildi. Yüzde PAYDIR:
      ölçek 0–100, fark puan (`shiftChange`, `shiftScale`).
   2. Aynı kartta "$83" ve "859,81 $", "-%3" ve "−%8,16" (`normalizeFigure`):
      sitenin kuralı `withCurrency` (TR'de simge sonda, EN'de başta) ve
      `formatPercent` (eksi U+2212 + dar bölünmez boşluk).
   3. "331-0" satır sonunda "331-" / "0" diye kırılıyordu (`tieScores`).

   Testler: tests/story-figures.test.ts.
   ========================================================================== */

type ShiftBlock = Extract<Block, { kind: "shift" }>;
type StatsBlock = Extract<Block, { kind: "stats" }>;

export type ShiftChange = { unit: "pct" | "pts"; value: number };

/** Öncesi-sonrasının değişimi: değerler yüzdeyse puan, değilse göreli yüzde. */
export function shiftChange(block: Pick<ShiftBlock, "deltaPct" | "deltaPoints">): ShiftChange | null {
  if (block.deltaPoints !== null && block.deltaPoints !== undefined && Number.isFinite(block.deltaPoints)) {
    return { unit: "pts", value: block.deltaPoints };
  }
  if (block.deltaPct !== null && Number.isFinite(block.deltaPct)) return { unit: "pct", value: block.deltaPct };
  return null;
}

/** Değişimin yönü — rengi ve oku taşıyan tek kaynak. */
export function shiftTone(block: Pick<ShiftBlock, "deltaPct" | "deltaPoints">): Direction {
  return directionOf(shiftChange(block)?.value ?? null);
}

/**
 * Şeritlerin ölçeği — iki değerin çizimi kaçta kaç dolar.
 *
 * YÜZDE 0–100 ÖLÇEĞİNDE. Bir pay ölçeğini kendisi koyar: %81 tam dolu
 * çizilirse "hepsi" gibi okunur. Değer 100'ü aşıyorsa (büyüme oranı,
 * "%264") ölçek o değere uzar. Öteki birimlerde ölçek iki değerin büyüğü.
 * Çizilemiyorsa (birimler farklı, sayı yok) null.
 */
export function shiftScale(block: ShiftBlock): number | null {
  const from = block.from.value;
  const to = block.to.value;
  if (from === null || to === null) return null;
  const peak = Math.max(Math.abs(from), Math.abs(to));
  if (block.deltaPoints !== null && block.deltaPoints !== undefined) return Math.max(100, peak);
  if (block.deltaPct === null) return null;
  return peak || 1;
}

/** Puan farkı — +29 → "+29 Puan" / "+29 Pts". Ondalık yalnız gerekiyorsa. */
export function formatPoints(value: number, locale: string): string {
  const rounded = Math.round(value * 100) / 100;
  const digits = Number.isInteger(rounded) ? 0 : Number.isInteger(rounded * 10) ? 1 : 2;
  const body = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(rounded));
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  const unit = locale === "tr" ? "Puan" : "Pts";
  return `${sign ? `${sign}${SIGN_GAP}` : ""}${body}${MONEY_GAP}${unit}`;
}

/** Değişimin yazısı — puan ya da yüzde, sitenin imlasıyla. */
export function formatShiftChange(change: ShiftChange, locale: string, digits = 2): string {
  return change.unit === "pts" ? formatPoints(change.value, locale) : formatPercent(change.value, locale, digits);
}

/* --------------------------------------------------------------------------
   Rutinin yazdığı rakamın imlası
   -------------------------------------------------------------------------- */

const MONEY_LEAD = /^([+\-−]?)\s*\$\s*(\d[\d.,]*)(?:\s*(T|Mr|Mn|Bin|B|M|K))?$/;
const MONEY_TAIL = /^([+\-−]?)\s*(\d[\d.,]*)(?:\s*(T|Mr|Mn|Bin|B|M|K))?\s*\$$/;
const SIGNED = /^([+\-−])\s*(?=[%$\d])/;

/**
 * Tek bir rakamı sitenin imlasına çeker; tanımadığı biçime dokunmaz.
 *
 * - Para: TR'de "83 $", "1,2 Mr $"; EN'de "$83", "$1.2B" (`withCurrency`).
 * - İşaret: eksi U+2212, işaretle sayı arasında dar bölünmez boşluk
 *   (`formatPercent` ile aynı: "−%3", "+%0,66").
 *
 * Yalnız TÜM metin tek bir rakamsa çalışır: "12-16 Kasım", "~2 Mr $",
 * "10-K" gibi metinler olduğu gibi kalır.
 */
export function normalizeFigure(text: string, locale: string): string {
  const trimmed = text.trim();
  const money = MONEY_LEAD.exec(trimmed) ?? MONEY_TAIL.exec(trimmed);
  if (money) {
    const [, rawSign, number, unit] = money;
    const sign = rawSign === "-" || rawSign === "−" ? "−" : rawSign;
    const body = unit ? `${number}${MONEY_GAP}${unit}` : number;
    const lead = sign ? `${sign}${SIGN_GAP}` : "";
    return locale === "tr" ? `${lead}${body}${MONEY_GAP}$` : `${lead}$${body}`;
  }
  return trimmed.replace(SIGNED, (_, sign: string) => `${sign === "-" ? "−" : sign}${SIGN_GAP}`);
}

/** Satır sonunda kopmasın: "331-0", "52-48" (rakam-tire-rakam). Arada
    görünmez kelime bağlayıcı (U+2060): tirenin iki yanında kırılma yok,
    font bir glif istemiyor (U+2011 bölünmez tire fontta yok, yedek fonta
    düşüyordu). */
export function tieScores(text: string): string {
  return text.replace(/(\d)-(?=\d)/g, "$1\u2060-\u2060");
}

/* --------------------------------------------------------------------------
   Öne çıkan rakamlar
   -------------------------------------------------------------------------- */

/**
 * Kapağın ve geniş kartın "Sayılarla" defteri: yazının KENDİ `::: sayilar`
 * bloğu (uydurma yok). İmza zaten o bloksa tekrar basılmaz.
 */
export function storyHighlights(
  signatureKind: string | null | undefined,
  stats: StatsBlock | null | undefined,
  max = 4,
): StatsBlock | null {
  if (!stats || signatureKind === "stats") return null;
  const items = stats.items.filter((item) => item.value.trim() && item.note.trim()).slice(0, max);
  return items.length > 0 ? { ...stats, items } : null;
}
