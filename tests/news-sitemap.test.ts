import test from "node:test";
import assert from "node:assert/strict";
import {
  NEWS_LIMIT,
  NEWS_WINDOW_MS,
  escapeXml,
  newsSitemapXml,
  selectNewsItems,
  type NewsItem,
} from "../lib/news-sitemap";

/**
 * Google Haberler site haritası (11 Aralık 2026, SEO planı) — gerekçe
 * `lib/news-sitemap.ts`. Pencere, tekrar, sıra ve XML biçimi burada.
 */

const NOW = new Date("2026-12-11T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 60 * 60 * 1000);

function item(url: string, published: Date, title = "Başlık", locale: NewsItem["locale"] = "tr"): NewsItem {
  return { url, locale, title, published };
}

test("yalnız son 48 saat kalıyor; gelecek ve geçersiz tarih atılıyor", () => {
  const picked = selectNewsItems(
    [
      item("https://x/a", hoursAgo(1)),
      item("https://x/b", hoursAgo(47.9)),
      item("https://x/c", hoursAgo(48.1)),
      item("https://x/d", new Date(NOW.getTime() + 60_000)),
      item("https://x/e", new Date("geçersiz")),
    ],
    NOW,
  );
  assert.deepEqual(
    picked.map((i) => i.url),
    ["https://x/a", "https://x/b"],
  );
  assert.equal(NEWS_WINDOW_MS, 48 * 60 * 60 * 1000);
});

test("boş başlık atılıyor", () => {
  const picked = selectNewsItems([item("https://x/a", hoursAgo(1), "   ")], NOW);
  assert.equal(picked.length, 0);
});

test("aynı adres bir kez, en yeni yayın anıyla; sıra en yeni önce", () => {
  const picked = selectNewsItems(
    [
      item("https://x/a", hoursAgo(10), "eski"),
      item("https://x/b", hoursAgo(5)),
      item("https://x/a", hoursAgo(2), "yeni"),
    ],
    NOW,
  );
  assert.deepEqual(
    picked.map((i) => [i.url, i.title]),
    [
      ["https://x/a", "yeni"],
      ["https://x/b", "Başlık"],
    ],
  );
});

test("tavan 1.000 adres", () => {
  const many = Array.from({ length: NEWS_LIMIT + 25 }, (_, n) =>
    item(`https://x/${n}`, new Date(NOW.getTime() - n * 1000)),
  );
  const picked = selectNewsItems(many, NOW);
  assert.equal(picked.length, NEWS_LIMIT);
  assert.equal(picked[0].url, "https://x/0");
});

test("XML: ad alanı, yayın adı dile göre, tarih ISO, başlık kaçışlı", () => {
  const xml = newsSitemapXml([
    item("https://x/tr?a=1&b=2", hoursAgo(1), "Nvidia <rekor> & \"beklenti\""),
    item("https://x/en", hoursAgo(2), "Nvidia beats", "en"),
  ]);
  assert.match(xml, /xmlns:news="http:\/\/www\.google\.com\/schemas\/sitemap-news\/0\.9"/);
  assert.match(xml, /<loc>https:\/\/x\/tr\?a=1&amp;b=2<\/loc>/);
  assert.match(xml, /<news:name>Açılış Zili<\/news:name>\s*<news:language>tr<\/news:language>/);
  assert.match(xml, /<news:name>Opening Bell<\/news:name>\s*<news:language>en<\/news:language>/);
  assert.match(xml, /<news:publication_date>2026-12-11T11:00:00\.000Z<\/news:publication_date>/);
  assert.match(xml, /<news:title>Nvidia &lt;rekor&gt; &amp; &quot;beklenti&quot;<\/news:title>/);
  assert.equal(xml.split("<url>").length - 1, 2);
});

test("boş liste de geçerli bir urlset", () => {
  const xml = newsSitemapXml([]);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset [^>]+>\n<\/urlset>\n$/);
});

test("XML'in izin vermediği denetim karakteri atılıyor", () => {
  assert.equal(escapeXml("a\u0000b\u0007c"), "abc");
  assert.equal(escapeXml("it's"), "it&apos;s");
});
