/**
 * Gün içi aralıkta fiyatın yeri — şirket kartının "Gün İçi Aralık" okuması.
 *
 * NEDEN YÜZDE DEĞİL SÖZ (21 Aralık 2026, sahibinin sözü: "gun ici araliktaki
 * degerler de daha anlasilabilir olsun konum kismi mesela anlasilir degil").
 * Kart "Konum %84,3" yazıyordu; okur yüzdenin neyin yüzdesi olduğunu
 * çözmek zorundaydı. Aynı bilgi beş bölgeli bir sözle okunuyor ("Günün
 * Zirvesine Yakın"); kesin yeri çubuktaki im zaten gösteriyor.
 *
 * EŞİKLER: uçlardaki %5'lik dilim "uçta" (gün sonuna doğru zirvede kapanan
 * hisse çoğu zaman 0,96–1 arasında kalıyor, tam 1 nadir), üçte birlik
 * dilimler "yakın", ortadaki üçte bir "ortasında". Saf ve testli
 * (`tests/day-range.test.ts`).
 */

export type DayRangeZone = "atHigh" | "nearHigh" | "middle" | "nearLow" | "atLow";

export const DAY_RANGE_EDGE = 0.05;
export const DAY_RANGE_NEAR = 1 / 3;

/** `pos`: (fiyat − en düşük) / (en yüksek − en düşük), 0–1. */
export function dayRangeZone(pos: number): DayRangeZone {
  if (pos >= 1 - DAY_RANGE_EDGE) return "atHigh";
  if (pos >= 1 - DAY_RANGE_NEAR) return "nearHigh";
  if (pos <= DAY_RANGE_EDGE) return "atLow";
  if (pos <= DAY_RANGE_NEAR) return "nearLow";
  return "middle";
}

/**
 * Bir değerin aralıktaki yeri; aralık geçersizse ya da değer aralığın
 * dışındaysa null — çentik kulvarın dışında bir şey söyleyemez (önceki
 * kapanış gün boşlukla açıldıysa aralığın dışında kalır ve basılmaz).
 */
export function rangePosition(value: number | null | undefined, low: number, high: number): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return null;
  const pos = (value - low) / (high - low);
  return pos >= 0 && pos <= 1 ? pos : null;
}
