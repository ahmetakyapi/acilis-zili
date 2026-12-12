import {
  AFTER_HOURS_MINUTES, ET_ZONE, OVERNIGHT_OPEN_MINUTES, SESSION_BOUNDS,
  addEtDays, closeMinutesFor, etDateTimeToUtc, hasOvernightSession, nextTradingDay, overnightOpenOf,
  type MarketHoliday, type PhaseInfo, type TradingPhase,
} from "@/lib/market-hours";
import { clockOf, formatInZone, sessionWindows, TR_ZONE, zoneDateKey, type SessionKey } from "@/lib/session-clock";

/** Piyasanın tekil durumundan çizimdeki satıra. Gece seansı başlangıç
 *  günü yerine ertesi işlem gününe, gece yarısını geçen akşam seansı
 *  önceki işlem gününe aittir. */
export function phaseKey(kind: TradingPhase): SessionKey | "closed" {
  return kind === "pre-market" ? "pre" : kind === "after-hours" ? "after" : kind;
}

export function activeSession(phase: PhaseInfo): { key: SessionKey; date: string } | null {
  const key = phaseKey(phase.kind);
  return key === "closed" ? null : { key, date: phase.day };
}

/** İki kentin tarihi aynı an için farklı olabilir. */
export function transitionClocks(at: Date) {
  const local = (zone: string) => ({ date: zoneDateKey(at, zone), time: formatInZone(at, zone) });
  return { tr: local(TR_ZONE), ny: local(ET_ZONE) };
}

/** Tatil dönüşü açılış zilinden önceki ilk işlem penceresi. Takvimin
 *  henüz kapsamadığı yıldaki ilk iş gününü hafta içinden tahmin etme. */
export function holidayReturn(holiday: string, holidays: MarketHoliday[]) {
  const day = nextTradingDay(holiday, holidays);
  if (!holidays.some((item) => item.date.slice(0, 4) === day.slice(0, 4))) return null;
  return hasOvernightSession(day, holidays)
    ? { key: "overnight", at: overnightOpenOf(day) } as const
    : { key: "pre", at: etDateTimeToUtc(day, clockOf(SESSION_BOUNDS.preMarketOpen)) } as const;
}

/** Tablo ve çizgi aynı pencerelerden. Günlük ara yalnız merkezdeki
 *  takvim onu döndürdüğünde görünür. Gece ve akşamın tarihleri ET ve
 *  TR arasında saatlerin yanında ayrıca yazılır. */
export function sessionRows(day: string, holidays: MarketHoliday[]) {
  const close = closeMinutesFor(day, holidays);
  const minutes: Record<SessionKey, number> = {
    overnight: 24 * 60 - OVERNIGHT_OPEN_MINUTES + SESSION_BOUNDS.preMarketOpen,
    pre: SESSION_BOUNDS.regularOpen - SESSION_BOUNDS.preMarketOpen,
    regular: close - SESSION_BOUNDS.regularOpen,
    after: AFTER_HOURS_MINUTES,
    pause: OVERNIGHT_OPEN_MINUTES - (close + AFTER_HOURS_MINUTES),
  };
  return sessionWindows(day, "tr", close, holidays)
    .filter((row) => row.traded || row.key === "pause")
    .map((row) => {
      const [from, to] = row.secondary.split("–");
      const nyStart = row.key === "overnight" ? addEtDays(day, -1) : day;
      const trStart = zoneDateKey(etDateTimeToUtc(nyStart, from), TR_ZONE);
      const trEnd = zoneDateKey(etDateTimeToUtc(day, to), TR_ZONE);
      return { key: row.key, tr: row.primary, ny: row.secondary, minutes: minutes[row.key], nyStart, trStart, trEnd };
    });
}
