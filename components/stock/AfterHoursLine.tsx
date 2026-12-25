import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { cn, directionOf, formatPercent, formatPrice } from "@/lib/utils";

/**
 * Kapanış sonrası işlem, günün sonucunun ALTINDA ve kendi yüzdesiyle
 * (günün kapanışına göre). Büyük fiyat ve hap kapanışı anlatır; gerekçe
 * lib/last-trade.ts. Sunucu başlığı ve canlı satır aynı parçayı basar.
 */
export function AfterHoursLine({
  after,
  chip,
  locale,
  className,
}: {
  after: { price: number; changePct: number };
  chip: ReactNode;
  locale: Locale;
  className?: string;
}) {
  const tone = directionOf(after.changePct);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", className)} data-after-hours>
      {chip}
      <b className="numeral font-semibold text-body">{formatPrice(after.price, locale, { currency: true })}</b>
      <span className={cn("numeral font-semibold", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-muted")}>
        {formatPercent(after.changePct, locale)}
      </span>
    </span>
  );
}
