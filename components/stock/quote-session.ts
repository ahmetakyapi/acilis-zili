import type { Dictionary, Locale } from "@/lib/i18n";
import { etParts, isSessionTrade, marketPhase, type MarketStatus } from "@/lib/market-hours";
import type { Quote } from "@/lib/providers/types";
import { displayZone, formatInZone, zoneTag } from "@/lib/session-clock";
import { formatEtDateCompact } from "@/lib/utils";

/**
 * 23/5 işlem takvimi ile eldeki son işlem iki ayrı bilgi. Pazar gecesi
 * pazartesi seansı açılabilir, son doğrulanmış fiyat hâlâ cumaya aittir.
 * Ara saatini ve gecenin varlığını ikinci bir saat hesabından üretme.
 */
export function feedNotice(status: MarketStatus, locale: Locale, t: Pick<Dictionary, "market" | "chart">) {
  const phase = marketPhase(status);
  if (phase.kind === "overnight") return t.market.overnightNoFeed;
  if (phase.kind !== "pause") return null;
  const start = formatInZone(phase.at, displayZone(locale));
  return `${t.chart.sessionPause} · ${t.market.overnight} ${start} ${zoneTag(locale).primary}`;
}

/** Tarih, paketin çekildiği saatten değil, işlemin kendisinden. */
export function datedPrice(
  quote: Pick<Quote, "tradedAt">,
  status: MarketStatus,
  locale: Locale,
  label: string,
): string {
  if (!quote.tradedAt || !Number.isFinite(quote.tradedAt.getTime())) return label;
  if (status.session !== "closed" && isSessionTrade(quote.tradedAt, status)) return label;
  return `${label} · ${formatEtDateCompact(etParts(quote.tradedAt).dateStr, locale)}`;
}

/** 04:00 ET'de bir sembolün yeni kotasyonu, diğerinin ise henüz yalnız
 * önceki işlem günü bulunabilir. Kapanış referansı grafiğin gününü izler. */
export function chartReference(
  quote: Pick<Quote, "tradedAt" | "prevClose"> | null,
  chartDay: string,
  status: MarketStatus,
): number | null {
  if (!quote?.tradedAt || !Number.isFinite(quote.tradedAt.getTime()) || !quote.prevClose || quote.prevClose <= 0 || !Number.isFinite(quote.prevClose)) return null;
  if (chartDay === status.sessionDate && !isSessionTrade(quote.tradedAt, status)) return null;
  return etParts(quote.tradedAt).dateStr === chartDay ? quote.prevClose : null;
}
