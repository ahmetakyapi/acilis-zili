import { gte } from "drizzle-orm";
import { db } from "@/lib/db";
import { dailyBriefs, earningsAnalyses, stories } from "@/lib/schema";
import { analysisHref } from "@/lib/analysis";
import { briefHref } from "@/lib/brief";
import { withLocale } from "@/lib/i18n/routing";
import { analysisTitle } from "@/lib/seo-titles";
import { INDEXABLE, SITE_URL } from "@/lib/site";
import {
  NEWS_WINDOW_MS,
  newsSitemapXml,
  selectNewsItems,
  type NewsItem,
  type NewsLocale,
} from "@/lib/news-sitemap";

/**
 * Google Haberler site haritası — `/news-sitemap.xml` (11 Aralık 2026).
 *
 * Gerekçe ve kurallar `lib/news-sitemap.ts` başında. Bu dosya yalnız son
 * 48 saatin kayıtlarını okuyor: bilanço analizleri, mercek yazıları ve
 * bülten sayıları. Başlıklar sayfaların kendi başlığıyla AYNI kaynaktan:
 * analizde `analysisTitle` (sayfanın `<title>`ı ve JSON-LD'si), mercekte
 * yazının başlığı, bültende manşet.
 *
 * HER İSTEKTE ÜRETİLİR. Pencere kayan (son 48 saat) ve Haberler tarayıcısı
 * haritayı sık okuyor; statik kopya ilk derlemenin anında donardı. Sorgular
 * küçük: üç tabloda yayın anına göre süzülmüş birkaç düzine satır.
 *
 * Veritabanı okunamazsa boş ama GEÇERLİ bir harita döner (beslemenin
 * kuralı, `app/feed.xml/route.ts`): 5xx, tarayıcının haritayı bir süre
 * bırakmasına yol açabiliyor.
 *
 * `proxy.ts` eşleyicisi bu adresi de dışarıda bırakıyor (`sitemap.xml` ile
 * aynı gerekçe): dil öneki ve çerez mantığı burada anlamsız; tek dosya iki
 * dilin kayıtlarını `news:language` ile taşıyor.
 */
export const dynamic = "force-dynamic";

function isNewsLocale(value: string): value is NewsLocale {
  return value === "tr" || value === "en";
}

async function loadNewsItems(since: Date): Promise<NewsItem[]> {
  const [storyRows, analysisRows, briefRows] = await Promise.all([
    db
      .select({
        slug: stories.slug,
        locale: stories.locale,
        title: stories.title,
        publishedAt: stories.publishedAt,
      })
      .from(stories)
      .where(gte(stories.publishedAt, since)),
    db
      .select({
        symbol: earningsAnalyses.symbol,
        period: earningsAnalyses.period,
        locale: earningsAnalyses.locale,
        company: earningsAnalyses.company,
        periodLabel: earningsAnalyses.periodLabel,
        publishedAt: earningsAnalyses.publishedAt,
      })
      .from(earningsAnalyses)
      .where(gte(earningsAnalyses.publishedAt, since)),
    db
      .select({
        briefDate: dailyBriefs.briefDate,
        period: dailyBriefs.period,
        locale: dailyBriefs.locale,
        headline: dailyBriefs.headline,
        generatedAt: dailyBriefs.generatedAt,
      })
      .from(dailyBriefs)
      .where(gte(dailyBriefs.generatedAt, since)),
  ]);

  const url = (path: string, locale: NewsLocale) => `${SITE_URL}${withLocale(path, locale)}`;
  const items: NewsItem[] = [];

  for (const row of storyRows) {
    if (!isNewsLocale(row.locale)) continue;
    items.push({
      url: url(`/mercek/${row.slug}`, row.locale),
      locale: row.locale,
      title: row.title,
      published: row.publishedAt,
    });
  }
  for (const row of analysisRows) {
    if (!isNewsLocale(row.locale) || !row.publishedAt) continue;
    items.push({
      url: url(analysisHref(row.symbol, row.period), row.locale),
      locale: row.locale,
      title: analysisTitle(row.company, row.symbol, row.periodLabel, row.locale),
      published: row.publishedAt,
    });
  }
  for (const row of briefRows) {
    if (!isNewsLocale(row.locale) || !row.generatedAt) continue;
    items.push({
      url: url(briefHref(row.briefDate, row.period === "weekly" ? "weekly" : "daily"), row.locale),
      locale: row.locale,
      title: row.headline,
      published: row.generatedAt,
    });
  }
  return items;
}

export async function GET() {
  const now = new Date();
  let items: NewsItem[] = [];
  if (INDEXABLE) {
    try {
      items = selectNewsItems(await loadNewsItems(new Date(now.getTime() - NEWS_WINDOW_MS)), now);
    } catch (error) {
      const mesaj = error instanceof Error ? error.message : String(error);
      console.error(`[haber-haritasi] okunamadı: ${mesaj}`);
    }
  }

  return new Response(newsSitemapXml(items), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      /* On beş dakika: Haberler sık okuyor, yazı en geç çeyrek saatte girer. */
      "Cache-Control": "public, max-age=900, s-maxage=900",
      ...(INDEXABLE ? {} : { "X-Robots-Tag": "noindex, nofollow" }),
    },
  });
}
