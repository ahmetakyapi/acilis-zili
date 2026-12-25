import type { Quote } from "@/lib/providers/types";

/**
 * GÜNÜN SONUCU VE SON İŞLEM İKİ AYRI SAYI (25 Aralık 2026).
 *
 * Zil çaldıktan sonra `Quote.price` ve `changePct` normal seansın
 * KAPANIŞIDIR; kapanış sonrası işlem `Quote.after`ta durur ve kendi yüzdesi
 * o kapanışa göredir. Önce tek alan vardı ve son işlemi taşıyordu: 24
 * Aralık'ta NVDA günü 141,83 $ ile +%0,72 kapattı, site 140,86 $ ve +%0,04
 * yazdı; piyasa haritası ile genişlik de o sayıyla boyanıyordu.
 *
 * Son işlemi isteyen yer (alarm, Claude raporu, bilanço tepkisi) bunu
 * açıkça sorar. Yüzde burada yine ÖNCEKİ GÜNÜN kapanışına göre: "bugün %5
 * düşerse" alarmı toplam harekete bakar.
 */
export function lastTradeOf<T extends Pick<Quote, "price" | "change" | "changePct" | "tradedAt" | "prevClose" | "after">>(quote: T): T {
  const { after, prevClose } = quote;
  if (!after) return quote;
  const change = prevClose !== null && quote.change !== null ? after.price - prevClose : null;
  return {
    ...quote,
    price: after.price,
    change,
    changePct: change !== null && prevClose ? (change / prevClose) * 100 : null,
    tradedAt: after.tradedAt,
    after: undefined,
  };
}
