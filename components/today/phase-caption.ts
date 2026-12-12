import type { Dictionary, Locale } from "@/lib/i18n";
import { marketPhase, type MarketStatus, type TradingPhase } from "@/lib/market-hours";
import { displayZone, formatInZone, zoneTag } from "@/lib/session-clock";

/** Sayaç ana zili izler. Yanındaki saat daima ilk gerçek seans değişimini
 * gösterir. Aynı metni şerit ve gömülü araç da kullanır. */
export function phaseCaption(status: MarketStatus, t: Dictionary, locale: Locale) {
  const phase = marketPhase(status);
  const names: Record<TradingPhase, string> = {
    overnight: t.market.overnight,
    pause: t.market.pause,
    "pre-market": t.chart.sessionPre,
    regular: t.chart.sessionRegular,
    "after-hours": t.chart.sessionAfter,
    closed: t.market.closed,
  };
  const zone = displayZone(locale);
  const weekday = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: zone, weekday: "short",
  }).format(phase.at);
  // Hafta sonu ve tatilde yalnız saat vermek aynı gün açılacağı izlenimi verir.
  const date = phase.kind === "closed" ? weekday + " " : "";
  const time = date + formatInZone(phase.at, zone) + " " + zoneTag(locale).primary;
  return {
    ...phase, time,
    label: names[phase.next],
    detail: `${names[phase.next]} ${time}`,
  };
}
