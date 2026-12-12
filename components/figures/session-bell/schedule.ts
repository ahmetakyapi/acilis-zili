import type { Locale } from "@/lib/i18n/config";
import {
  AFTER_HOURS_MINUTES, OVERNIGHT_OPEN_MINUTES, SESSION_BOUNDS,
  closeMinutesFor, marketPhase, type MarketHoliday, type MarketStatus,
} from "@/lib/market-hours";
import { displayOffsets, sessionWindows } from "@/lib/session-clock";
import { DAY, type BellDay } from "./model";

/** Aynı tarih ve aynı seanslar hem sağdaki listeyi hem de kadranı besler.
 *  Gece işlem günü ertesi gün olabilir. Cuma kapanışından sonra ise canlı
 *  durum kapalı kalırken yalnız liste ve yaylar pazartesiye geçer. */
export function bellSchedule(status: MarketStatus, locale: Locale, holidays: MarketHoliday[]) {
  const phase = marketPhase(status);
  const close = closeMinutesFor(phase.day, holidays);
  const windows = sessionWindows(phase.day, locale, close, holidays)
    .filter((window) => window.traded || window.key === "pause");
  const day: BellDay = {
    tradingToday: phase.kind !== "closed",
    preview: phase.kind === "closed",
    preOpen: SESSION_BOUNDS.preMarketOpen,
    open: SESSION_BOUNDS.regularOpen,
    close,
    afterClose: close + AFTER_HOURS_MINUTES,
    trOffset: displayOffsets(phase.day, "tr").primary,
    overnightOpen: windows.some((w) => w.key === "overnight") ? OVERNIGHT_OPEN_MINUTES - DAY : undefined,
    pauseEnd: windows.some((w) => w.key === "pause") ? OVERNIGHT_OPEN_MINUTES : undefined,
  };
  return { day, date: phase.day, early: close < SESSION_BOUNDS.regularClose, windows };
}
