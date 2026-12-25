type Entry = {
  reportDate: string;
  epsActual: number | null;
  revenueActual: number | null;
};

export function hasReport(row: Entry) {
  return Number.isFinite(row.epsActual) || Number.isFinite(row.revenueActual);
}

/** Takvimin satırları yeniden eskiye sıralı. New York'ta rapor günü
 *  bitmeden sonuç gelebilir. İstanbul'daki gece yarısı da tek başına
 *  açıklama kanıtı değildir. */
export function reportWindow<T extends Entry>(rows: readonly T[], todayEt: string) {
  return {
    next: rows.findLast((row) => row.reportDate >= todayEt && !hasReport(row)) ?? null,
    /* SONUÇSUZ GEÇMİŞ GÜN "SON RAPOR" DEĞİL (25 Aralık 2026). PAYX'in
       takvimdeki 17 Aralık'ı tahmindi, gerçek rapor 22'sinde geldi; sayfa
       arada "Son Rapor 17 Aralık" deyip önceki çeyreğin sayısını o güne
       yazıyordu. Öyle satır ayrı döner. */
    previous: rows.find((row) => row.reportDate <= todayEt && hasReport(row)) ?? null,
    overdue: overdueOf(rows, todayEt),
  };
}

/** En yeni geçmiş satır, sonucu yoksa ve hâlâ beklenebilecek kadar yakınsa. */
const OVERDUE_DAYS = 45;
function overdueOf<T extends Entry>(rows: readonly T[], todayEt: string): T | null {
  const latest = rows.find((row) => row.reportDate < todayEt);
  if (!latest || hasReport(latest)) return null;
  const age = (Date.parse(todayEt) - Date.parse(latest.reportDate)) / 86_400_000;
  return age <= OVERDUE_DAYS ? latest : null;
}
