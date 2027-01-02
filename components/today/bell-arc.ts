import { SESSION_BOUNDS, etDateTimeToUtc, prevTradingDay, quotedCloseMinutes, closeMinutesFor, type MarketHoliday, type MarketStatus } from "@/lib/market-hours";

/** Yayın tepeden iki yana açısı (derece); çizim ve im aynı değeri okur. */
export const ARC_HALF_ANGLE = 70;

/** Geçen pay (0–1); saat kayması ve sıfır süreye karşı kırpılır. */
export function arcShare(from: number, to: number, now: number): number {
  if (to <= from) return 1;
  return Math.min(1, Math.max(0, (now - from) / (to - from)));
}

/**
 * Zil yayının iki ucu (unix saniye): önceki zil → sayacın saydığı zil.
 * Seans içinde bugünün açılışı → kapanışı; öteki her anda son kapanış →
 * sıradaki açılış. Ön seansta `sessionDate` artık bugündür, o yüzden son
 * kapanış bir önceki işlem gününden (yarım gün kendi kapanışıyla) alınır.
 */
export function bellSpan(status: MarketStatus, holidays: MarketHoliday[]): { from: number; to: number } {
  const unix = (date: Date) => Math.round(date.getTime() / 1000);
  const at = (day: string, minutes: number) =>
    unix(etDateTimeToUtc(day, `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`));
  if (status.session === "regular") return { from: at(status.sessionDate, SESSION_BOUNDS.regularOpen), to: unix(status.nextClose) };
  if (status.session === "pre-market") {
    const day = prevTradingDay(status.sessionDate, holidays);
    return { from: at(day, closeMinutesFor(day, holidays)), to: unix(status.nextOpen) };
  }
  return { from: at(status.sessionDate, quotedCloseMinutes(status)), to: unix(status.nextOpen) };
}
