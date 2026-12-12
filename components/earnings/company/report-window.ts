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
    previous: rows.find((row) => row.reportDate < todayEt || (row.reportDate === todayEt && hasReport(row))) ?? null,
  };
}
