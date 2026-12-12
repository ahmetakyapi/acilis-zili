import type { Locale } from "@/lib/i18n/config";
import { SESSION_BOUNDS, closeMinutesFor, isTradingDay, type MarketHoliday } from "@/lib/market-hours";
import { clockOf, timePair } from "@/lib/session-clock";

export function sessionTimes(day: string, holidays: MarketHoliday[], locale: Locale) {
  return {
    open: timePair(day, clockOf(SESSION_BOUNDS.regularOpen), locale).primary,
    close: timePair(day, clockOf(closeMinutesFor(day, holidays)), locale).primary,
  };
}

/** Haftanın ilk günü tam seans olsa bile listedeki şirketlerden biri
 * yarım güne denk gelebilir. Yalnız gösterilen günler aynı saatlerdeyse
 * bütün liste için ortak bir saat aralığı yazılabilir. */
export function commonTimes(dates: string[], holidays: MarketHoliday[], locale: Locale) {
  let shared: ReturnType<typeof sessionTimes> | null = null;
  for (const day of new Set(dates)) {
    if (!isTradingDay(day, holidays)) return null;
    const current = sessionTimes(day, holidays, locale);
    if (shared && (shared.open !== current.open || shared.close !== current.close)) return null;
    shared = current;
  }
  return shared;
}
