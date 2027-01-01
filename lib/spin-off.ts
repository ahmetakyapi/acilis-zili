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

type DayQuote = { price: number; change: number | null; changePct: number | null; prevClose: number | null; tradedAt: Date | null };

/** Kotasyon, şirketin ayrıldığı günün mü? (`day`: işlemin ET günü.) */
export const quoteOnExDate = (quote: DayQuote, exDate: string, day: (at: Date) => string): boolean =>
  quote.tradedAt !== null && day(quote.tradedAt) === exDate;

/**
 * AYRILMA GÜNÜNÜN YÜZDESİ (1 Ocak 2027). Sağlayıcının anlık görüntüsü önceki
 * kapanışı düzeltmiyor: ayrılan parça hissenin düşüşü gibi görünür ve yüzde
 * alarmı çalardı. Referans, ayrılmaya göre düzeltilmiş kapanıştır
 * (`adjustedClose`). O bar henüz düzeltilmediyse (null ya da ham değerle aynı)
 * yüzde BİLİNMİYOR sayılır; fiyat kalır.
 */
export function rebaseOnSpinOff<Q extends DayQuote>(quote: Q, adjustedClose: number | null): Q {
  const prev = adjustedClose !== null && adjustedClose > 0 && quote.prevClose !== null &&
    adjustedClose < quote.prevClose * 0.9999 ? adjustedClose : null;
  return {
    ...quote,
    prevClose: prev,
    change: prev === null ? null : quote.price - prev,
    changePct: prev === null ? null : (quote.price / prev - 1) * 100,
  };
}
