import type { DividendYield } from "@/lib/dividends";
import type { Dictionary, Locale } from "@/lib/i18n";
import { US_WITHHOLDING } from "@/lib/tax";
import { formatPercentPlain, formatPrice } from "@/lib/utils";
import { rateDigits } from "./rate-digits";

/**
 * Temettü veriminin ekrandaki yazımı — saf metin (24 Aralık 2026).
 *
 * Temel Göstergeler kartı ile Temettü paneli aynı sayfada aynı verimi iki
 * ayrı yazımla basıyordu ("%0,71" ve "~%0,7"); ikisi buradan okur. Künye
 * verimin NEREDEN geldiğini söyler: ABD ihraççısında W-8BEN'li stopaj sonrası
 * oran, yabancı merkezlide o ülkenin kesintisi sonrası, sıklığı bilinmeyende
 * "Son 12 Ay". ABD stopajı yabancı ihraççıya yazılmaz.
 */

const money = (value: number, locale: Locale) => formatPrice(value, locale, { currency: true, digits: rateDigits(value) });

/** "2024-08-07" → "Ağustos 2024". */
function monthYear(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

export type DividendCell = {
  /** Hücrede yazan: yüzde ya da "Ödemiyor". */
  value: string;
  caption: string;
  aria: string;
  /** Yüzdenin nasıl kurulduğu: "0,25 $ × 4", "Yılda 6,84 $". */
  method: string;
};

/** Verim bilinmiyorsa null: hücre basılmaz, "ödemiyor" denmez. */
export function dividendCell(result: DividendYield | null, locale: Locale, t: Dictionary): DividendCell | null {
  const v = t.stockVisuals;
  if (!result) return null;
  if (result.kind === "none") return { value: v.dividendNone, caption: "", aria: "", method: "" };
  if (result.kind === "stopped") {
    const last = v.dividendStopped.replace("{month}", monthYear(result.lastExDate, locale));
    return { value: v.dividendNone, caption: last, aria: last, method: last };
  }
  const value = formatPercentPlain(result.pct, locale, 2);
  if (result.kind === "forward") {
    const net = formatPercentPlain(result.pct * (1 - US_WITHHOLDING.w8ben / 100), locale, 2);
    return {
      value,
      caption: v.gaugeNetDividend.replace("{v}", net),
      aria: v.gaugeNetDividendAria.replace("{w}", String(US_WITHHOLDING.w8ben)).replace("{v}", net),
      method: v.dividendTimes.replace("{rate}", money(result.rate, locale)).replace("{n}", String(result.perYear)),
    };
  }
  const annual = money(result.annual, locale);
  if (result.kind === "declared") {
    const net = formatPercentPlain(result.netPct, locale, 2);
    const cut = result.sourceTaxPct > 0;
    return {
      value,
      caption: cut ? v.dividendSourceNet.replace("{v}", net) : "",
      aria: cut ? v.dividendSourceNetAria.replace("{w}", String(result.sourceTaxPct)).replace("{v}", net) : "",
      method: v.dividendPerYear.replace("{v}", annual),
    };
  }
  return {
    value,
    caption: result.foreign ? v.dividendTrailingForeign : v.dividendTrailing,
    aria: (result.foreign ? v.dividendTrailingForeignAria : v.dividendTrailingAria).replace("{v}", annual),
    method: v.dividendTrailingSum.replace("{v}", annual),
  };
}
