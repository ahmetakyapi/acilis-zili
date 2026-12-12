import { indexMemberOf, isSecondaryShareClass } from "@/db/seed/indices";
import type { Locale } from "@/lib/i18n/config";
import { listLogoSrc } from "@/lib/logos";
import { etDateTimeToUtc } from "@/lib/market-hours";
import type { EarningsRow, EconomicEventRow } from "@/lib/schema";
import { displayZone, zoneDateKey } from "@/lib/session-clock";
import { isSpotlight } from "@/lib/spotlight";

type WindowRead<T> = { ok: true; rows: readonly T[] } | { ok: false };
type WeekEvent = Pick<EconomicEventRow, "id" | "eventDate" | "eventTimeEt" | "titleTr" | "titleEn" | "importance">;
type WeekReport = Pick<EarningsRow, "symbol" | "reportDate">;
type Day = { events: WeekEvent[]; symbols: Set<string> };

/** Saatli olayın okuyucudaki günü değişebilir. Bilançoda sağlayıcının
 * verdiği açıklama günü var, saati tahmin ederek yarına taşımıyoruz. */
export function weekAheadDays(events: WindowRead<WeekEvent>, earnings: WindowRead<WeekReport>, locale: Locale) {
  const zone = displayZone(locale);
  const byDate = new Map<string, Day>();
  function group(day: string) {
    const existing = byDate.get(day);
    if (existing) return existing;
    const next: Day = { events: [], symbols: new Set() };
    byDate.set(day, next);
    return next;
  }

  if (events.ok) {
    for (const event of events.rows) {
      if (event.importance === "low") continue;
      const date = event.eventTimeEt
        ? zoneDateKey(etDateTimeToUtc(event.eventDate, event.eventTimeEt), zone)
        : event.eventDate;
      group(date).events.push(event);
    }
  }
  if (earnings.ok) {
    for (const { symbol, reportDate } of earnings.rows) {
      if (!isSecondaryShareClass(symbol)) group(reportDate).symbols.add(symbol);
    }
  }

  const days = Array.from(byDate, ([date, { events, symbols }]) => {
    // Ek şirket sorgusu yok. Yalnız yerel logolar, önce takipteki ve
    // endeksteki adlar. Görseli olmayanlar da şirket sayısına dahildir.
    const preview = [...symbols].map((symbol) => ({
      symbol,
      logo: listLogoSrc(symbol),
      followed: isSpotlight(symbol),
      member: !!indexMemberOf(symbol),
    })).sort((a, b) =>
      Number(!!b.logo) - Number(!!a.logo) ||
      Number(b.followed) - Number(a.followed) ||
      Number(b.member) - Number(a.member) ||
      a.symbol.localeCompare(b.symbol),
    ).slice(0, 3);
    return { date, events, reports: symbols.size, preview };
  }).sort((a, b) => a.date.localeCompare(b.date));
  return { days, missingEvents: !events.ok, missingReports: !earnings.ok };
}
