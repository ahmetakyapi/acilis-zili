import { addEtDays } from "./market-hours";
import type { EarningsEntry } from "./providers/types";

/**
 * İLERİ F/K'NIN PAYDASI (25 Aralık 2026): önümüzdeki dört çeyreğin beklenen
 * hisse başına kârı. Sağlayıcının hazır `forwardPE` alanı tarihsizdi, haftalarca
 * değişmiyordu ve hangi yılın beklentisi olduğunu söylemiyordu; oran artık
 * sayfadaki canlı fiyatla kuruluyor.
 *
 * Dört çeyrek ARDIŞIK ve hepsinin beklentisi dolu olmalı: üç çeyreklik toplam
 * oranı üçte bir şişirir. Zarar beklentisinde oran anlamsız, `null` döner.
 */
const SPAN_DAYS = 400;

export function forwardEpsOf(rows: readonly EarningsEntry[], today: string): number | null {
  const next = rows
    .filter((row) => row.reportDate >= today && row.epsActual === null && row.revenueActual === null)
    .sort((a, b) => a.reportDate.localeCompare(b.reportDate))
    .slice(0, 4);
  if (next.length < 4 || next[3]!.reportDate > addEtDays(today, SPAN_DAYS)) return null;
  let sum = 0;
  for (const [i, row] of next.entries()) {
    if (row.epsEstimate === null || !Number.isFinite(row.epsEstimate) || row.year === null || row.quarter === null) return null;
    const index = row.year * 4 + row.quarter;
    if (i > 0 && index !== next[i - 1]!.year! * 4 + next[i - 1]!.quarter! + 1) return null;
    sum += row.epsEstimate;
  }
  return sum > 0 ? sum : null;
}

/** Fiyat ÷ ileri kâr; biri yoksa oran yok. */
export const forwardPeOf = (price: number | null | undefined, eps: number | null): number | null =>
  price && price > 0 && eps ? price / eps : null;
