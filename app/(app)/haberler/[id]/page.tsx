import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import styles from "@/components/news/NewsExperience.module.css";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { notFound } from "next/navigation";
import { NewsImage } from "@/components/news/NewsImage";
import { NewsExplainerCard } from "@/components/news/NewsInsight";
import { explainable } from "@/lib/news-insights";
import { insightsConfigured } from "@/lib/stock-insights";
import { PageShare } from "@/components/article/PageShare";
import { ArrowRight, ArrowSquareOut, CaretLeft } from "@phosphor-icons/react/dist/ssr";
import { ChangePill, DataStamp, LogoTile, Panel, PanelHeader, buttonClass } from "@/components/ui/primitives";
import {
  getLatestNews,
  getNewsById,
  getStatus,
  getSymbolNames,
  isGenericNewsImage,
} from "@/lib/data";
import { getI18n, type Dictionary, type Locale } from "@/lib/i18n";
import { withTranslations } from "@/lib/translate";
import { metaDescription, missingMetadata } from "@/lib/page-meta";
import { getDisplayQuotes } from "@/lib/providers";
import { isSessionTrade } from "@/lib/market-hours";
import { displayZone, zoneTag } from "@/lib/session-clock";
import { headlineMentions, safeExternalUrl, timeAgo, titleCaseLabel } from "@/lib/utils";

/** Haberde gösterilen en çok şirket — sağlayıcı etiketi uzun bir liste olabiliyor. */
const MENTIONED_MAX = 6;

/**
 * Haber detayı — kullanıcı siteden ayrılmadan okur.
 *
 * Sağlayıcı yalnızca başlık + kısa özet verir (tam makale telifle korunur),
 * bu yüzden sayfa metni uzatmak yerine BAĞLAM ekler: haberde geçen şirketlerin
 * canlı fiyatı ve aynı konudaki diğer haberler. Kaynağa giden bağlantı tek
 * yerde, gövdenin sonunda durur.
 */
/**
 * Künye — başlık haberin kendisi.
 *
 * Yoktu: her haber detayı kök şablonun genel başlığıyla açılıyordu, yani
 * paylaşılan bağlantı da arama sonucu da hangi haber olduğunu söylemiyordu.
 * Başlık okuyucunun dilindeki çeviriden geliyor; çeviri yoksa orijinal.
 */
export async function generateMetadata(
  props: PageProps<"/haberler/[id]">,
): Promise<Metadata> {
  const { id } = await props.params;
  const { locale } = await getI18n();
  // Okunamayan haber 404 değil hata (gerekçe `lib/data.ts` → `ReadOptions`).
  const item = await getNewsById(id, { throwOnError: true });
  if (!item) return missingMetadata(locale);

  const headline =
    locale === "tr" && item.headlineTr ? item.headlineTr : item.headline;
  const summary =
    locale === "tr" && item.summaryTr ? item.summaryTr : item.summary;
  return {
    title: headline,
    description: metaDescription(summary),
    /* CANONICAL VE HREFLANG YOK (25 Ekim). Sayfa aşağıda `noindex`;
       dizine kapalı bir sayfanın kendini canonical göstermesi ve öteki
       dildeki eşine hreflang yazması çelişik sinyal (canonical "dizine al
       beni" der, robots "alma" der) ve Google hreflang kümesini yalnız
       dizindeki sayfalar arasında kurar. `alternates` hiç verilmeyince kök
       layout'un bloğu miras kalır: yalnız RSS keşif etiketi (gerekçe
       `lib/site.ts` → `pageAlternates`). */
    /* HABER DETAYI DİZİNE KAPALI, BAĞLANTILARI AÇIK (25 Ekim). Sayfanın
       HTML'deki metni sağlayıcının başlığı ve ortalama 164 karakterlik
       özeti: İngilizcede birebir kopya, Türkçede o metnin otomatik
       çevirisi (Claude notu istemciden geliyor, botlara açılmıyor). Tablo
       25 Ekim'de 52.573 satırdı, iki dilde ~105 bin adres; sitenin
       yazılmış sayfaları ~2.400. Google'ın "ölçekli içerik" ilkesi tam bu
       kalıbı sayıyor (besleme metnini, çeviriyle de olsa, az katkıyla çok
       sayfaya dökmek) ve değerlendirme site düzeyinde: rehber, sözlük ve
       analiz sayfalarının sırası da bu oranla birlikte okunuyor.
       Bedeli ölçüldü: 14–24 Ekim'de 16 tıkın 12'si haber detayından
       geldi (637 adres, 1.350 gösterim). Kazanç ölçülmedi, gerekçe ilke;
       Search Console'da 4-6 hafta sonra bakılacaklar raporda. Liste
       sayfası (`/haberler`) ve hisse sayfalarındaki haber şeridi dizinde
       kalıyor; `follow` açık, haberden hisseye giden bağlantılar
       izleniyor. */
    robots: { index: false, follow: true },
  };
}

export default async function NewsDetailPage(
  props: PageProps<"/haberler/[id]">,
) {
  const { id } = await props.params;
  const { locale, t } = await getI18n();
  const row = await getNewsById(id, { throwOnError: true });

  /* Olmayan haber 404 DÖNER, 200 değil — ekran `not-found.tsx` dosyasında.
     OKUNAMAYAN haber ise 404 değil: okuma hatası hata sınırına gider
     (20 Ekim). */
  if (!row) notFound();
  /* DETAY BEKLEMEZ (6 Kasım, inceleme). Liste ve ana sayfa kartı kendi
     Suspense sınırında bekleyebiliyor; detay sayfasının sınırı yok
     (`app/(app)/layout.tsx` loading.tsx'i bilinçli kaldırdı) ve 3,5 saniye
     bütün sayfanın ilk baytı olurdu. Üstelik `generateMetadata` çevirisiz
     satırı okuyor: gövde Türkçe, sekme başlığı ve og:title İngilizce
     kalırdı. Detay çeviriyi yalnız başlatır (`waitMs` 0, iş `after`'da);
     okur buraya çoğunlukla listeden geliyor ve liste onu zaten çevirdi. */
  const [item] = await withTranslations([row], locale, 0);

  const useTr = locale === "tr" && item.headlineTr;
  const headline = useTr ? item.headlineTr! : item.headline;
  const summary =
    locale === "tr" && item.summaryTr ? item.summaryTr : item.summary;

  const sourceHref = safeExternalUrl(item.url);

  /* HABERDE GEÇEN ŞİRKETLER BİR KEZ HESAPLANIYOR (9 Ekim): hem başlığın
     altındaki şeritte hem aşağıdaki fiyat panelinde aynı liste. Sağlayıcı
     etiketi haberin konusunu değil çekildiği beslemeyi söyleyebiliyor;
     yalnızca metinde adı ya da sembolü geçenler (`headlineMentions`).
     `getSymbolNames` istek içinde önbellekli, panel aynı anahtarı soruyor.
     Görsel denetimiyle birbirinden bağımsız: iki Neon turu sırayla değil
     birlikte (20 Ekim).
     DEĞİŞTİ (29 Kasım, sahibinin onayı: "kalksın ve sadeleşsin"): liste
     artık tek yerde, başlığın altındaki şeritte; dipteki fiyat paneli
     kalktı (`MentionChips`). */
  const tagged = (item.symbols ?? []).slice(0, MENTIONED_MAX);
  const [genericImage, names] = await Promise.all([
    // Kaynak logosu olan görseller gösterilmez — bilgi taşımaz, sayfayı bozar.
    item.imageUrl ? isGenericNewsImage(item.imageUrl) : Promise.resolve(true),
    tagged.length ? getSymbolNames(tagged) : Promise.resolve({} as Awaited<ReturnType<typeof getSymbolNames>>),
  ]);
  const showImage = !genericImage;
  const context = `${item.headline} ${item.summary ?? ""}`;
  const mentioned = tagged.filter((symbol) => headlineMentions(context, symbol, names[symbol]?.name));

  /* SAAT DİLİMİ ŞART. Burada `timeZone` verilmiyordu, yani biçimlendirici
     SUNUCUNUN dilimini kullanıyordu — Vercel'de UTC. Türkiye'de 22 Ağustos
     00:42'de yayımlanan bir haberin künyesi üretimde "21 Ağustos 21:42"
     yazıyor, hemen yanındaki göreli saat ("11 saat önce") ise doğru
     hesaplandığı için ikisi çelişiyordu: aynı satırda üç saat ve bir gün
     fark eden iki zaman.
     Dilim projenin kuralına göre seçiliyor (TR'de İstanbul, EN'de New York)
     ve künyeye hangi saat olduğu yazılıyor — okuyucu "21:42" görüp hangi
     duvar saati olduğunu tahmin etmek zorunda kalmamalı. */
  /* YIL YALNIZ GEÇEN YILIN HABERİNDE (29 Kasım 2026, Görsel Tur 9). Telefonda
     künye "ChartMill · 14 Kasım 2026 17:25 TR · 39 Dakika Önce" ile satırı
     dolduruyor, Paylaş ikinci satıra yalnız iniyordu (ortak iç payla satır
     34 piksel daraldı). Bu yılın haberinde yıl bilgi taşımıyor; göreli saat
     zaten yanında. Saat dilimi ve "TR" izi yerinde (gerekçe yukarıda).
     DEĞİŞTİ (29 Kasım, sahibinin onayı: "kalksın ve sadeleşsin"): "TR" izi
     Türkçe arayüzde kalktı. Dilim hâlâ İstanbul (`displayZone`, yukarıdaki
     UTC hatası kapalı kalıyor); TR okuyucunun duvar saati künyesiz
     yazılıyor, sitenin geri kalanı gibi (`DataStamp`, ana sayfa haber
     bandı `TopNews` → `zoneMark`, haber listesi). İngilizcede "NY" duruyor:
     orada okur saatin hangi şehrin olduğunu bilmeden okuyamaz. */
  const sameYear =
    new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: displayZone(locale) }).format(item.publishedAt) ===
    new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: displayZone(locale) }).format(new Date());
  /* İki dilde 24 saat (DataStamp kuralı; EN "11:11 AM NY" basıyordu, 29 Kasım). */
  const publishedFull = new Intl.DateTimeFormat(
    locale === "tr" ? "tr-TR" : "en-US",
    sameYear
      ? { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: displayZone(locale) }
      : { dateStyle: "long", timeStyle: "short", hourCycle: "h23", timeZone: displayZone(locale) },
  ).format(item.publishedAt);

  return (
    <MotionExperience>
    <ScrollProgress />
    <article className={styles.detail}>
      <Link
        href="/haberler"
        className="inline-flex items-center gap-1.5 self-start text-sm text-soft transition-colors hover:text-strong"
      >
        <CaretLeft weight="duotone" size={15} />
        {t.news.title}
      </Link>

      <header>
        {/* Paylaş düğmesi bir div taşır. p içine koymak tarayıcının
            paragrafı erken kapatmasına ve tüm haberin hidrasyonda
            yeniden çizilmesine neden oluyordu (React #418). */}
        <div className={`${styles.detailMeta} flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted`}>
          {item.source && (
            <span className="font-semibold text-soft">{item.source}</span>
          )}
          <span aria-hidden>·</span>
          <span>
            {locale === "tr" ? publishedFull : `${publishedFull} ${zoneTag(locale).primary}`}
          </span>
          <span aria-hidden>·</span>
          <span>{titleCaseLabel(timeAgo(item.publishedAt, locale), locale)}</span>
          {/* PAYLAŞ (8 Ekim). Okuma ekranlarının hepsinde vardı (mercek,
              rehber, bülten, tema…) — sahibinin kuralı "böyle ekranlara hep
              paylaş" (StockHeader); haber detayı dışarıda kalmıştı. */}
          <PageShare
            path={`/haberler/${item.id}`}
            title={headline}
            locale={locale}
            t={t}
            compact
            className="ml-auto"
          />
        </div>
        {/* Çevirisi yoksa başlık İngilizce basılıyor; `lang` bunu söylüyor
            (gerekçe liste sayfasında). */}
        <h1
          lang={locale === "tr" && !useTr ? "en" : undefined}
          className="mt-2 text-heading font-semibold leading-snug tracking-[var(--track-display)] text-strong sm:text-subdisplay"
        >
          {headline}
        </h1>
        {useTr && (
          <p className="mt-2 text-tiny text-muted">
            {t.news.translated} ·{" "}
            <span className="italic" lang="en">{item.headline}</span>
          </p>
        )}
        {/* ŞİRKET ŞERİDİ (9 Ekim). Haberin kimin hakkında olduğu sayfanın
            dibindeki panelde, özetin ve kaynak çağrısının altında
            kalıyordu; okuyucu başlığı okuyup "hangi şirket" sorusunun
            cevabını aşağıda arıyordu. Künye şeridi kuralı (CLAUDE.md →
            ekran düzeni 2): başlığın hemen altında logolu çipler. Sayı yok
            — fiyat ve yüzde aşağıdaki panelde, tek yerde. */}
        {/* DEĞİŞTİ (29 Kasım, sahibinin onayı: "kalksın ve sadeleşsin"):
            "Sayı yok" kalktı. Dipteki fiyat paneli kaldırıldı, çip son
            seansın hapını taşıyor; gerekçe aşağıda `MentionChips`. */}
        {mentioned.length > 0 && (
          <Suspense
            fallback={
              <MentionChips
                symbols={mentioned}
                names={names}
                locale={locale}
                stamp={<p aria-hidden className={styles.detailStamp}>{"\u00a0"}</p>}
              />
            }
          >
            <MentionChipsLive symbols={mentioned} names={names} locale={locale} t={t} />
          </Suspense>
        )}
      </header>

      {/* Sabit oran: `max-h-96` yükseklik AUTO bıraktığı için object-cover
          kırpacak bir kutu bulamıyordu ve görsel kendi oranında uzayıp
          kutudan taşıyordu — mobilde en belirgin haliyle. 16/9 hem kırpmayı
          çalıştırıyor hem de görsel yüklenmeden önce yerini ayırdığı için
          sayfa zıplamıyor. */}
      {showImage && item.imageUrl && (
        <NewsImage
          src={item.imageUrl}
          className="rounded-xl"
          sizeClass="aspect-[16/9] w-full"
          priority
        />
      )}

      {summary ? (
        <div className={`${styles.detailBody} text-lead leading-8 text-body`}>
          {summary.split("\n").map(
            (paragraph, index) =>
              paragraph.trim() && (
                <p key={index} className="mb-4">
                  {paragraph}
                </p>
              ),
          )}
        </div>
      ) : (
        <p className={`${styles.detailBody} text-sm text-muted`}>{t.common.noDataHint}</p>
      )}

      {/* BU HABER NE ANLATIYOR (17 Ekim): kısa İngilizce özetin sade dille
          açılımı, özetin hemen altında. Yalnız açılacak kadar metni olan
          haberde (explainable); gerekçe lib/news-insights.ts. */}
      {insightsConfigured() && explainable(item.summary) && (
        <NewsExplainerCard id={item.id} locale={locale} labels={t.newsInsight} />
      )}

      {/* Kaynak çağrısı — özetin kısa olduğunu dürüstçe söyler.
          Adres sağlayıcıdan geliyor; şeması süzülmeden href'e konmaz. */}
      {sourceHref && (
      <Panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-strong">
            {t.news.fullStoryTitle}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-soft">
            {t.news.fullStoryHint}
            {item.source ? `: ${item.source}` : ""}
          </p>
        </div>
        <a
          href={sourceHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({ className: "shrink-0" })}
        >
          {t.news.readAtSource}
          <ArrowSquareOut weight="duotone" size={14} />
        </a>
      </Panel>
      )}

      {/* KENDİ ADALARINDA (20 Ekim). İkisi de gövdenin altında ve
          sağlayıcıya (kotasyon, barlar) ya da son haberlere gidiyor;
          sınırsızken başlık ve özet en yavaş çağrı dönene kadar
          akmıyordu. `notFound()` yukarıda, 404 durumu etkilenmiyor. */}
      <Suspense fallback={null}>
        <RelatedNews
          currentId={item.id}
          symbols={mentioned}
          names={names}
          locale={locale}
          labels={t.news}
        />
      </Suspense>
    </article>
    </MotionExperience>
  );
}

type MentionNames = Awaited<ReturnType<typeof getSymbolNames>>;

/**
 * ŞİRKET ŞERİDİ, TEK YER (29 Kasım 2026, Görsel Tur 9b; sahibinin onayı:
 * "kalksın ve sadeleşsin"). Şirket iki yerde duruyordu: başlığın altında
 * logolu çip (kim hakkında) ve sayfanın dibinde "Haberde Geçen Şirketler"
 * paneli (aynı logo, aynı sembol, aynı ad + fiyat, yüzde, günün çizgisi,
 * damga). Canlı 390'da tek şirketli haberde panel 188 piksel tutuyor ve
 * çipteki bilgiyi ikinci kez basıyordu. İkisi birleşti: çip başlığın
 * altında kalıyor (okur "hangi şirket" sorusunun cevabını ilk ekranda
 * alıyor, 9 Ekim kararı) ve son seansın değişim hapını taşıyor; hap
 * yalnız kotasyon BU seansa aitse (`isSessionTrade`, paket taze), haber
 * listesinin rozetiyle aynı kanıt (`app/(app)/haberler/page.tsx` →
 * `dayChange`). Hap basıldıysa çiplerin altında tek satır damga: haber
 * detayı uzun ömürlü bir sayfa, yüzde haberin günündeki hareket değil o
 * anki seansın hareketi ve bunu söyleyen tek şey damga (panelin eski
 * gerekçesi aynen geçerli). Fiyat ve 1G çizgisi düştü: hisse sayfası bir
 * dokunuş ötede, çip oraya gidiyor.
 *
 * AKIŞ. Adlar ve logolar sayfanın zaten sorduğu `getSymbolNames`ten, çip
 * HEMEN basılıyor; kotasyon `Suspense` ile akıyor ve yedek aynı çipleri
 * hapsız basıyor. Hap çipin satırında (çip 44 piksel, hap 20), çip
 * boyu değişmiyor; damganın satırı yedekte de ayrılıyor ki akış gelince
 * görsel ve özet aşağı kaymasın.
 */
function MentionChips({
  symbols,
  names,
  locale,
  pcts,
  stamp,
}: {
  symbols: string[];
  names: MentionNames;
  locale: Locale;
  pcts?: Record<string, number>;
  stamp: ReactNode;
}) {
  return (
    <div className={styles.detailCast}>
      <ul className={styles.detailChips}>
        {symbols.map((symbol) => (
          <li key={symbol}>
            <Link href={`/hisse/${symbol}`} className={styles.detailChip}>
              <LogoTile symbol={symbol} logoUrl={names[symbol]?.logoUrl} size="xs" />
              <span className="numeral font-semibold text-strong">{symbol}</span>
              {names[symbol]?.name && <span className={styles.detailChipName}>{names[symbol]!.name}</span>}
              {pcts?.[symbol] !== undefined && <ChangePill changePct={pcts[symbol]} locale={locale} size="sm" />}
            </Link>
          </li>
        ))}
      </ul>
      {stamp}
    </div>
  );
}

async function MentionChipsLive({
  symbols,
  names,
  locale,
  t,
}: {
  symbols: string[];
  names: MentionNames;
  locale: Locale;
  t: Dictionary;
}) {
  const status = await getStatus();
  const result = await getDisplayQuotes(symbols, status).catch(() => null);
  const pcts: Record<string, number> = {};
  if (result?.ok && !result.stale) {
    for (const symbol of symbols) {
      const quote = result.data[symbol];
      if (quote && quote.changePct !== null && isSessionTrade(quote.tradedAt, status)) pcts[symbol] = quote.changePct;
    }
  }
  const stamped = result?.ok && Object.keys(pcts).length > 0;
  return (
    <MentionChips
      symbols={symbols}
      names={names}
      locale={locale}
      pcts={pcts}
      stamp={
        stamped ? (
          <DataStamp
            labels={t.data}
            source={result.source}
            at={result.fetchedAt}
            stale={result.stale}
            locale={locale}
            className={styles.detailStamp}
          />
        ) : null
      }
    />
  );
}

/**
 * Benzer haber için aynı şirket iki metinde de geçmeli. Sağlayıcının
 * etiketi tek başına ortak konuyu kanıtlamaz. Eski düzende beşli liste
 * ilgisiz son haberlerle doluyor, hepsi benzer haber diye okunuyordu.
 * Eşleşme yoksa genel akış, kendi adıyla.
 */
async function RelatedNews({
  currentId,
  symbols,
  names,
  locale,
  labels,
}: {
  currentId: string;
  symbols: string[];
  names: MentionNames;
  locale: Locale;
  labels: Dictionary["news"];
}) {
  const pool = (await getLatestNews(24)).filter((n) => n.id !== currentId);
  const related = pool.filter((n) => symbols.some((symbol) =>
    n.symbols?.includes(symbol) && headlineMentions(`${n.headline} ${n.summary ?? ""}`, symbol, names[symbol]?.name),
  ));
  const shown = (related.length ? related : pool).slice(0, 5);

  if (shown.length === 0) return null;
  /* LOGO (9 Ekim): satırlar yalnızca metindi ve beş başlık alt alta tek
     bir gri blok gibi okunuyordu. Ana sayfanın haber bandıyla aynı kural:
     logo yalnızca haber gerçekten o şirketle ilgiliyse (başlıkta adı ya da
     sembolü geçiyorsa); değilse kaynağın baş harfi. */
  const firstSymbols = [...new Set(shown.map((n) => n.symbols?.[0]).filter((s): s is string => Boolean(s)))];
  const logos = firstSymbols.length ? await getSymbolNames(firstSymbols) : {};
  const logoOf = (n: (typeof shown)[number]) => {
    const symbol = n.symbols?.[0];
    const meta = symbol ? logos[symbol] : undefined;
    return symbol && meta && headlineMentions(n.headline, symbol, meta.name) ? { symbol, logoUrl: meta.logoUrl } : null;
  };

  return (
    <Panel>
      <PanelHeader
        title={related.length ? labels.related : labels.title}
        action={
          <Link
            className="inline-flex min-h-11 items-center gap-1.5 text-small font-semibold text-primary-ink"
            href={symbols.length === 1 ? `/haberler?sembol=${encodeURIComponent(symbols[0])}` : "/haberler"}
          >
            {symbols.length === 1 ? `${symbols[0]} · ${labels.all}` : labels.all}
            <ArrowRight size={14} weight="bold" aria-hidden />
          </Link>
        }
      />
      <ul className="divide-y divide-line-soft">
        {shown.map((n) => (
          <li key={n.id}>
            <Link
              href={`/haberler/${n.id}`}
              className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-primary-tint sm:px-5"
            >
              {logoOf(n) ? (
                <LogoTile symbol={logoOf(n)!.symbol} logoUrl={logoOf(n)!.logoUrl} size="sm" className="mt-0.5" />
              ) : (
                <span aria-hidden className={styles.relatedInitial}>
                  {(n.source ?? "?").slice(0, 1).toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US")}
                </span>
              )}
              <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold leading-snug text-strong">
                <span lang={locale === "tr" && !n.headlineTr ? "en" : undefined}>
                  {locale === "tr" && n.headlineTr ? n.headlineTr : n.headline}
                </span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-tiny text-muted">
                {n.source && <><span>{n.source}</span><span aria-hidden>·</span></>}
                <time dateTime={n.publishedAt.toISOString()}>{titleCaseLabel(timeAgo(n.publishedAt, locale), locale)}</time>
              </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
