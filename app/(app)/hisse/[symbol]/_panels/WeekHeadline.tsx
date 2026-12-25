import { inArray } from "drizzle-orm";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { loudestSession, type WeekMove } from "@/components/stock/week-move";
import { companyNewsRelevant, selectNews } from "@/lib/ai-analysis-core";
import { getSymbolNames } from "@/lib/data";
import { db } from "@/lib/db";
import type { Dictionary, Locale } from "@/lib/i18n";
import { addEtDays, etParts, todayEt } from "@/lib/market-hours";
import { isOpinionHeadline } from "@/lib/news-tone";
import { getCompanyNews } from "@/lib/providers/finnhub";
import { news } from "@/lib/schema";
import { formatEtDateCompact, safeExternalUrl } from "@/lib/utils";

/**
 * NOT YOKSA HABER (25 Aralık 2026). Claude notu gelmediğinde kart "neden"
 * sorusunu cevapsız bırakıyordu; aynı sayfanın altındaki haberler ise
 * bağlantısızdı. Dönemin şirketi anan haberi burada yazılır, önce en sert
 * seansın günündeki. Neden iddiası yok: künye yalnız "Dönemin Haberi" der.
 * İstek Şirket Haberleri paneliyle aynı (aynı aralık, istek içi önbellek).
 */
export async function WeekHeadline({ week, locale, t }: { week: WeekMove; locale: Locale; t: Dictionary }) {
  const to = todayEt();
  const [result, names] = await Promise.all([getCompanyNews(week.symbol, addEtDays(to, -14), to), getSymbolNames([week.symbol])]);
  if (!result.ok) return null;
  const dayOf = (at: Date) => etParts(at).dateStr;
  const company = names[week.symbol]?.name ?? week.symbol;
  const inWindow = result.data.filter((item) => dayOf(item.publishedAt) >= week.from && dayOf(item.publishedAt) <= week.to && !isOpinionHeadline(item.headline) &&
    companyNewsRelevant(week.symbol, company, item.headline, null));
  const picked = selectNews(inWindow, week.symbol, company, 12);
  const loudDay = week.sessions[loudestSession(week.sessions)]?.date;
  const item = picked.find((candidate) => dayOf(candidate.publishedAt) === loudDay) ?? picked[0];
  if (!item) return null;
  const [row] = await db
    .select({ id: news.id, headlineTr: news.headlineTr })
    .from(news)
    .where(inArray(news.providerId, [item.providerId]))
    .limit(1)
    .catch(() => []);
  const translated = locale === "tr" ? row?.headlineTr : null;
  const headline = <span lang={locale === "tr" && !translated ? "en" : undefined}>{translated ?? item.headline}</span>;
  const external = safeExternalUrl(item.url);
  const className = "font-medium text-body hover:text-primary";
  return (
    <p className="mt-2.5 text-small leading-normal text-muted" data-week-headline>
      <span className="block text-tiny">
        {t.stockWeek.headline} · <span className="numeral">{formatEtDateCompact(dayOf(item.publishedAt), locale)}</span>
      </span>
      {row ? (
        <Link href={`/haberler/${row.id}`} className={className}>{headline}</Link>
      ) : external ? (
        <a href={external} target="_blank" rel="noreferrer noopener" className={className}>{headline}</a>
      ) : headline}
    </p>
  );
}
