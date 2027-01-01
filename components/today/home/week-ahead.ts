import { isFundName } from "@/components/earnings/fund-name";
import { indexMemberOf, isSecondaryShareClass } from "@/db/seed/indices";
import type { SymbolMeta } from "@/lib/data";
import { shortCompanyName } from "@/lib/seo-titles";
import type { Locale } from "@/lib/i18n/config";
import { listLogoSrc } from "@/lib/logos";
import { etDateTimeToUtc } from "@/lib/market-hours";
import type { EarningsRow, EconomicEventRow } from "@/lib/schema";
import { displayZone, zoneDateKey } from "@/lib/session-clock";
import { isSpotlight } from "@/lib/spotlight";

type WindowRead<T> = { ok: true; rows: readonly T[] } | { ok: false };
type WeekEvent = Pick<EconomicEventRow, "id" | "eventDate" | "eventTimeEt" | "titleTr" | "titleEn" | "importance">;
type WeekReport = Pick<EarningsRow, "symbol" | "reportDate">;
type WeekProfiles = Readonly<Record<string, Pick<SymbolMeta, "name" | "marketCap">>>;
type Day = { events: WeekEvent[]; symbols: Set<string> };

/* ÜÇ AÇIK + ÜÇ YEDEK ŞİRKET (21 Aralık 2026, sahibinin ekranı: Haftaya
   Bakış'ın altı "havada duruyor gibi"). Sol kolonun dibi sağdan ~105 piksel
   kısa kalıyordu (canlı, 1440) ve `FillColumn`ın solda açacak satırı
   kalmamıştı: yalnız yedi analiz var, yedeklerin hepsi açık. Gün satırı
   artık altı şirket taşıyor; ilk üçü görünür, sonraki üçü ikinci satırda
   `data-fill` yedeği (Schedule.tsx). Gün başına ~50 piksellik bir yedek,
   haftada dört-beş aday. */
export const WEEK_PREVIEW_SHOWN = 3;
const WEEK_PREVIEW_MAX = 6;

/** Saatli olayın okuyucudaki günü değişebilir. Bilançoda sağlayıcının
 * verdiği açıklama günü var, saati tahmin ederek yarına taşımıyoruz. */
export function weekAheadDays(
  events: WindowRead<WeekEvent>, earnings: WindowRead<WeekReport>, locale: Locale,
  profiles: WeekProfiles = {},
) {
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
    // Harf sırası yoğun bir günde MU gibi büyük şirketleri gizliyordu.
    // Takvimle aynı öncelik, profil yoksa endeks ve yerel logo.
    // Üç şirket gösterilse de toplam her zaman günün tamamını kapsar.
    const preview = [...symbols].map((symbol) => ({
      symbol,
      logo: listLogoSrc(symbol),
      followed: isSpotlight(symbol),
      member: indexMemberOf(symbol),
      cap: profiles[symbol]?.marketCap ?? 0,
      fund: isFundName(profiles[symbol]?.name),
    })).sort((a, b) =>
      Number(b.followed) - Number(a.followed) ||
      Number(a.fund) - Number(b.fund) || // fon gizlenmez, şirketten sonra gelir
      b.cap - a.cap ||
      Number(!!b.member) - Number(!!a.member) ||
      Number(!!b.logo) - Number(!!a.logo) ||
      a.symbol.localeCompare(b.symbol),
    ).slice(0, WEEK_PREVIEW_MAX).map(({ symbol, logo, member }) => {
      const name = [profiles[symbol]?.name, member?.name].map(shortCompanyName)
        .find((value) => value && value.toUpperCase() !== symbol);
      return { symbol, logo, name };
    });
    return { date, events, reports: symbols.size, preview };
  }).sort((a, b) => a.date.localeCompare(b.date));
  return { days, missingEvents: !events.ok, missingReports: !earnings.ok };
}
