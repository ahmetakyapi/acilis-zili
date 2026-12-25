/**
 * ŞİRKET AYRILMASI VE SON 12 AY (25 Aralık 2026). Ayrılmanın muhasebe kazancı
 * çeyrek kârına yazılıyor ve geride kalan şirketin kârı değil: HON'un haziran
 * çeyreği 17,83 $, F/K 10 görünüyordu. Fiyatın en az onda birini götüren
 * ayrılmadan sonraki dört çeyrekte son 12 aya dayanan ölçüler yazılmaz;
 * küçük ayrılmada (CMCSA %6, SPGI %5) kalırlar.
 */
export const SPIN_OFF_WINDOW_DAYS = 370;
const MATERIAL_SHARE = 0.1;

export function isMaterialSpinOff(paidClose: number | null, adjustedClose: number | null): boolean {
  return paidClose !== null && adjustedClose !== null && paidClose > 0 && adjustedClose / paidClose <= 1 - MATERIAL_SHARE;
}

const TRAILING = /^(eps|pe(TTM|Basic|Excl|Incl|Normalized)|roe|roa|roi|netProfitMargin|operatingMargin|pretaxMargin|revenueGrowth|revenuePerShare|ps(TTM|Annual)|pfcf|pcf|payoutRatio)/;
const BALANCE = /^(bookValue|tangibleBookValue|pb|ptbv|cashPerShare|totalDebt\/|longTermDebt\/)/;

/** `balanceDay`: son bilançonun dönem sonu; ayrılmadan önceyse özkaynak da eski şirketindir. */
export function dropAfterSpinOff(metric: Record<string, unknown>, exDate: string, balanceDay: string | null): Record<string, unknown> {
  const oldBalance = balanceDay === null || balanceDay < exDate;
  return Object.fromEntries(Object.entries(metric).map(([key, value]) =>
    [key, TRAILING.test(key) || (oldBalance && BALANCE.test(key)) ? null : value]));
}
