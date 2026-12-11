/**
 * Google Haberler site haritası — saf parça (11 Aralık 2026, SEO planı).
 *
 * NEDEN AYRI BİR HARİTA. Ana harita (`app/sitemap.ts`) sitenin bütün
 * kalıcı adreslerini listeliyor; Google Haberler ise yalnız SON İKİ GÜNDE
 * yayımlanmış yazıları, yayın adı, dili, yayın anı ve başlığıyla istiyor
 * (`news:` ad alanı). Bilanço analizi ve mercek yazısı tam olarak "bugünün
 * haberi": "Nvidia bilançosu" araması açıklama gecesi zirve yapıyor ve o
 * gece Haberler kutusuna giren kaynak tıkı topluyor. Bu harita o kutuya
 * girmenin belgelenmiş yolu; yazının hızlı keşfi için de ana haritanın
 * saatlik turunu beklemiyor.
 *
 * KURALLAR (Google'ın haber haritası yönergesi):
 * - Yalnız son 48 saat (`NEWS_WINDOW_MS`); daha eskisi listelenmez.
 * - En fazla 1.000 adres (`NEWS_LIMIT`).
 * - Yayın adı her dilde AYNI yayının adı: "Açılış Zili" / "Opening Bell"
 *   (kuruluş künyesiyle aynı, `components/seo/JsonLd.tsx` → `brandName`).
 * - Başlık sayfanın kendi başlığı; burada yeni başlık uydurulmaz, çağıran
 *   sayfanın `<title>`/JSON-LD'sinin kullandığı metni verir.
 *
 * Saf modül: veri okuma rotada (`app/news-sitemap.xml/route.ts`), bu dosya
 * yalnız süzer, sıralar ve XML'i yazar — `tests/news-sitemap.test.ts`.
 */

/** Google'ın haber haritası penceresi: son iki gün. */
export const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;

/** Tek haber haritasının adres tavanı. */
export const NEWS_LIMIT = 1000;

export type NewsLocale = "tr" | "en";

export type NewsItem = {
  /** Mutlak adres (dil öneki dahil). */
  url: string;
  locale: NewsLocale;
  title: string;
  published: Date;
};

/** Yayının dile göre adı — kuruluş künyesindeki adla aynı. */
export const NEWS_PUBLICATION: Record<NewsLocale, string> = {
  tr: "Açılış Zili",
  en: "Opening Bell",
};

/* XML 1.0'ın izin vermediği karakterler atılır — gerekçe `app/feed.xml/route.ts`
   (rutin metnine karışan bir denetim karakteri bütün dosyayı bozuk saydırıyor). */
const XML_ILLEGAL = /[^\t\n\r -퟿-�\u{10000}-\u{10FFFF}]/gu;

export function escapeXml(value: string): string {
  return value
    .replace(XML_ILLEGAL, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Pencereye giren kayıtlar, en yeni önce, tekrarsız (aynı adres iki kez
 * gelirse en yeni yayın anı kalır), tavanla kırpılmış.
 */
export function selectNewsItems(items: readonly NewsItem[], now: Date): NewsItem[] {
  const floor = now.getTime() - NEWS_WINDOW_MS;
  const ceiling = now.getTime();
  const byUrl = new Map<string, NewsItem>();
  for (const item of items) {
    const at = item.published.getTime();
    if (Number.isNaN(at) || at < floor || at > ceiling) continue;
    if (!item.title.trim()) continue;
    const held = byUrl.get(item.url);
    if (!held || held.published.getTime() < at) byUrl.set(item.url, item);
  }
  return [...byUrl.values()]
    .sort((a, b) => b.published.getTime() - a.published.getTime())
    .slice(0, NEWS_LIMIT);
}

/** Haber haritası gövdesi. Boş liste de GEÇERLİ bir `urlset` üretir. */
export function newsSitemapXml(items: readonly NewsItem[]): string {
  const body = items
    .map(
      (item) => `  <url>
    <loc>${escapeXml(item.url)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(NEWS_PUBLICATION[item.locale])}</news:name>
        <news:language>${item.locale}</news:language>
      </news:publication>
      <news:publication_date>${item.published.toISOString()}</news:publication_date>
      <news:title>${escapeXml(item.title.trim())}</news:title>
    </news:news>
  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${body}${body ? "\n" : ""}</urlset>
`;
}
