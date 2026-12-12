import type { Dictionary, Locale } from "@/lib/i18n";
import { displayBasis, type MarketStatus, type QuoteBasis } from "@/lib/market-hours";
import { formatEtDateCompact } from "@/lib/utils";

/**
 * Gece seansı başladığında piyasanın işlem günü ileri gider. Fonun
 * çizgisiyle fiyatı hâlâ önceki güne aittir. Ara, gece ve hafta sonunda
 * künyeye bu yüzden yalnızca işlemin kanıtladığı günü ekliyoruz. Daha
 * eski veya saati bilinmeyen bir kotasyona bu tarih de yakıştırılmaz.
 * Sunucu, istemcide tazelenen dört kart için de aynı sözlüğü kurar.
 */
export function fundSessionLabels(status: MarketStatus, locale: Locale, t: Dictionary) {
  const day = status.session === "closed" ? formatEtDateCompact(status.sessionDate, locale) : null;
  const label = (basis: QuoteBasis, stale = false) => {
    const kind = displayBasis(basis, stale, status);
    if (kind === "lastClose") return t.market.lastClose;
    if (kind === "session") return null;
    const name = {
      "pre-market": t.market.preMarket,
      "after-hours": t.market.afterHours,
      sessionClose: t.companyCard.sessionClose,
      lastPrice: t.market.lastPrice,
    }[kind];
    return day ? `${day} ·\u00a0${name}` : name;
  };
  return {
    "pre-market": label("pre-market"),
    "after-hours": label("after-hours"),
    session: label("session"),
    lastClose: label("lastClose"),
    lastPrice: label("session", true),
  };
}

export type FundSessionLabels = ReturnType<typeof fundSessionLabels>;
