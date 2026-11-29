import { InkCanvas } from "@/components/ink/InkCanvas";
import { Suspense } from "react";
import { ReadingRail } from "@/components/stories/ReadingRail";
import { MotionExperience, ScrollProgress, ScrollStage, SpotlightCard } from "@/components/motion/PremiumMotion";
import experience from "@/components/motion/EditorialExperience.module.css";
import editorial from "@/components/article/ArticleEditorial.module.css";
import detail from "@/components/stories/StoryDetail.module.css";
import fold from "@/components/ui/FoldToggle.module.css";
import {
  StoryFigure,
  figureRepeatsBlock,
  storyFigureIndex,
  type StoryFigureBlock,
} from "@/components/stories/StoryFigure";
import { StoryCompanies, StoryCompaniesFallback } from "@/components/stories/StoryCompanies";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, CaretDown, ChartLineUp } from "@phosphor-icons/react/dist/ssr";
import { logoSrc } from "@/lib/logos";
import {
  ArticleBody,
  parseBlocks,
  readingMinutes,
  sectionIndex,
  type SectionItem,
} from "@/components/article/ArticleBody";
import { articleAutoLinker } from "@/lib/autolink-data";
import { ShareButton } from "@/components/article/ShareButton";
import { CompanyCards } from "@/components/ui/CompanyCards";
import { LogoTile } from "@/components/ui/primitives";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import {
  getStoryBySlug,
  getStoryEditedAt,
  getStoryLocales,
  getSymbolNames,
} from "@/lib/data";
import { getI18n, type Dictionary, type Locale } from "@/lib/i18n";
import { getStoryNeighbors } from "@/lib/story-neighbors";
import { ogImageUrl } from "@/lib/og-image";
import {
  articleOpenGraph,
  fittedTitle,
  metaDescription,
  missingMetadata,
} from "@/lib/page-meta";
import { absoluteUrl, pageAlternates } from "@/lib/site";
import { cn, formatEtDateLong, safeExternalUrl } from "@/lib/utils";
import { etParts } from "@/lib/market-hours";

/**
 * Mercek yazısı — okuma sayfası.
 *
 * Künye kasten gövdenin ALTINDA: kaynak listesi ve sorumluluk notu okuyanı
 * metne girmeden karşılamamalı, ama yazının bir parçası olarak da mutlaka
 * bulunmalı. Bu metinler isimsiz kaynaklara dayanan haberlerden derleniyor;
 * neye dayandığını saklamak seçenek değil.
 */


/** Telefonda açık duran kaynak sayısı; kalanı katlı (gerekçe künyede). */
const SOURCES_PHONE = 3;

export async function generateMetadata(props: PageProps<"/mercek/[slug]">) {
  const { slug } = await props.params;
  const { locale } = await getI18n();
  const [story, diller] = await Promise.all([
    // Okunamayan yazı 404 değil hata (gerekçe `lib/data.ts` → `ReadOptions`).
    getStoryBySlug(slug, locale, { throwOnError: true }),
    getStoryLocales(slug),
  ]);
  if (!story) return missingMetadata(locale);
  return {
    /* 14 Kasım: uzun başlıkta marka eki düşer (ölçülen 84) — `fittedTitle`. */
    title: fittedTitle(story.title, locale),
    description: metaDescription(story.dek),
    /* CANONICAL VE HREFLANG. Dinamik sayfalar künyelerini elden yazıyor ve
       `alternates` bloğunu hiç vermiyorlardı: sitenin en kalabalık
       adresleri (yüzlerce hisse, her yazı, her analiz) canonical'sız ve
       "öteki dildeki karşılığı şu" bilgisi olmadan yayımlanıyordu. Kök
       layout canonical yazmıyor (orada gerekçesi var), yani miras da yok.
       `pageAlternates` RSS keşif etiketini de birlikte taşıyor. */
    /* HREFLANG YALNIZCA VAR OLAN DİLLERİ İLAN EDER. Çevirisi yazılmamış bir
       yazıda koşulsuz `hreflang="en"` var olmayan bir İngilizce sürüm vaat
       ediyordu. Gerekçe `lib/data.ts` → `getStoryLocales`. */
    alternates: pageAlternates(`/mercek/${slug}`, locale, diller),
    /* `og:type` kökten "website" miras alınıyordu: uzun okuma metinleri
       sosyal ağlara ve okuyucu uygulamalarına "bu bir web sitesi" diye
       tanıtılıyor, yayın tarihi hiçbir yere çıkmıyordu.
       Blok `articleOpenGraph`tan: kendi `openGraph`ını veren sayfa kökteki
       `siteName` ve `locale`ı düşürüyordu, gerekçe orada. */
    openGraph: articleOpenGraph(locale, {
      publishedTime: story.publishedAt?.toISOString(),
      availableLocales: diller,
    }),
  };
}

/**
 * Yazıda geçen şirketler — logolu kartlar.
 *
 * Düz sembol rozetleri yerine logo + ad: bir okuyucu "SNDK" ile "NBIS"in
 * hangi şirket olduğunu bilmek zorunda değil. Logolar sağlayıcının şirket
 * profilinden geliyor; gelmezse sembolün ilk iki harfi kutuda durur.
 */
async function StorySymbols({ symbols }: { symbols: string[] }) {
  const meta = await getSymbolNames(symbols);

  return (
    <div className={detail.symbols}>
      {symbols.map((symbol) => {
        const logo = meta[symbol]?.logoUrl;
        const name = meta[symbol]?.name;
        return (
          <Link
            key={symbol}
            href={`/hisse/${symbol}`}
            className={detail.symbolChip}
            data-cc={symbol}
          >
            {/* LOGOSU OLMAYAN SEMBOL (fon, endeks) harf kutusu yerine bir
                piyasa ikonu alıyor (26 Eylül): "SP", "US" gibi iki soluk
                harf kapağın en görünür yerinde anlamsız duruyordu. Karo 32
                → 40 piksel, ad okunur puntoda. */}
            {logoSrc(symbol, logo) ? (
              <LogoTile symbol={symbol} logoUrl={logo} size="md" className="size-10" />
            ) : (
              <span aria-hidden className={detail.symbolFund}>
                <ChartLineUp size={20} weight="duotone" />
              </span>
            )}
            <span className="min-w-0">
              <span className="numeral block text-base font-bold leading-tight text-strong">
                {symbol}
              </span>
              {name && (
                <span className="block max-w-40 truncate text-tiny leading-tight text-body">
                  {name}
                </span>
              )}
            </span>
            <ArrowUpRight size={14} aria-hidden className={detail.symbolArrow} />
          </Link>
        );
      })}
    </div>
  );
}

/**
 * Yazının altındaki arşiv köprüsü.
 *
 * Bir dosyayı bitiren okuyucunun tek çıkışı geri tuşuydu; arşivde ikinci bir
 * yazıya geçmenin yolu yoktu. Üç komşu kayıt burada duruyor — kart değil
 * satır, çünkü sayfanın işi hâlâ okumak, yeni bir vitrin açmak değil.
 *
 * KOMŞU GERÇEKTEN KOMŞU (25 Ekim): bir yeni, iki eski yazı. Önceden arşivin
 * en yeni üç yazısıydı ve 162 yazının 65'i hiçbir sayfadan bağlantı
 * almıyordu; gerekçe `lib/story-neighbors.ts`.
 */
async function MoreStories({
  story,
  locale,
  t,
}: {
  story: { slug: string; eventDate: string; publishedAt: Date };
  locale: Locale;
  t: Dictionary;
}) {
  const rows = await getStoryNeighbors(story, locale);

  if (rows.length === 0) return null;

  return (
    <nav id="story-more" className={detail.moreStories} aria-label={t.stories.moreStories}>
      {/* Başlık ve arşive dönüş aynı satırda (10 Kasım 2026); gerekçe
          StoryDetail.module.css → `.moreHead`. */}
      <div className={detail.moreHead}>
        <p className={detail.sectionTitle}>{t.stories.moreStories}</p>
        <Link href="/mercek">
          {t.stories.backToList}
          <ArrowRight size={13} weight="bold" aria-hidden />
        </Link>
      </div>
      <ul className="flex flex-col">
        {rows.map((story) => (
          <li key={story.slug} data-motion-reveal>
            <Link
              href={`/mercek/${story.slug}`}
              className="-mx-3 flex flex-col gap-0.5 rounded-(--radius-lg) px-3 py-3 transition-colors hover:bg-primary-tint sm:flex-row sm:items-baseline sm:gap-4"
            >
              <span className="numeral shrink-0 text-tiny text-muted">
                {formatEtDateLong(story.eventDate, locale)}
              </span>
              <span className={detail.moreCopy}>
                <strong>{story.title}</strong>
                {story.dek && <span>{story.dek}</span>}
              </span>
              <ArrowUpRight size={20} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Üçten az bölümlü yazıda içindekiler gürültü; liste hiç basılmıyor. */
const TOC_MIN = 3;

/**
 * "Bloomberg — AMD Set to Top…" → yayıncı + başlık.
 *
 * Rutin kaynakları "Yayıncı — Başlık" kalıbında yazıyor ve etiket olduğu gibi
 * basılıyordu: arayüzde çıplak bir uzun tire. Ayraç tire, uzun tire ya da
 * kısa tire olabiliyor. Kalıba uymayan etikette yayıncı adresin alan adı.
 */
const SOURCE_LABEL = /^(.{2,40}?)\s+[—–-]\s+(.+)$/;

function splitSource(label: string, href: string | null): { publisher: string | null; title: string } {
  const match = SOURCE_LABEL.exec(label.trim());
  if (match) return { publisher: match[1].trim(), title: match[2].trim() };
  let host: string | null = null;
  if (href) {
    try {
      host = new URL(href).hostname.replace(/^www\./, "");
    } catch {
      host = null;
    }
  }
  return { publisher: host, title: label };
}

/**
 * İçindekiler — özet kutusunun altında, kapalı bir kutu; her genişlikte.
 *
 * Bir dönem geniş ekranda metnin SAĞINDA yapışkan bir ray vardı (metin
 * solda, içindekiler ve şirket kartları sağda). Sahibi istemedi: yazı eski
 * düzeninde, kapağın altında tek kolon kalsın (23 Eylül). Kapalı kutu tek
 * satır yer kaplıyor ve yazının şeklini isteyene veriyor; JavaScript
 * olmadan da açılıyor (yerel <details>).
 */
function StoryToc({
  items,
  lang,
  t,
}: {
  items: SectionItem[];
  lang: string;
  t: Dictionary;
}) {
  const count = (items.length === 1 ? t.stories.sectionCountOne : t.stories.sectionCountMany).replace(
    "{count}",
    String(items.length),
  );
  return (
    <details className={detail.tocBox}>
      <summary>
        <span>{t.stories.inThisArticle}</span>
        <span>{count}</span>
        <CaretDown size={16} weight="bold" aria-hidden />
      </summary>
      <nav aria-label={t.stories.tocLabel}>
        <ol lang={lang}>
          {items.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`}>
                <span aria-hidden>{String(item.number).padStart(2, "0")}</span>
                <span>{item.label}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}

export default async function StoryPage(props: PageProps<"/mercek/[slug]">) {
  const { slug } = await props.params;
  const { locale, t } = await getI18n();
  const story = await getStoryBySlug(slug, locale, { throwOnError: true });

  /* Olmayan yazı 404 DÖNER — ekran `not-found.tsx` dosyasında. OKUNAMAYAN
     yazı ise 404 değil: okuma hatası hata sınırına gider (20 Ekim). */
  if (!story) notFound();

  const minutes = story.readMinutes ?? readingMinutes(story.bodyMd);
  const minutesLabel = `${minutes} ${t.stories.readMinutes}`;
  /* Son gerçek düzeltme (sürüm fotoğrafından, `getStoryEditedAt`);
     yayından sonraki bir güne düşüyorsa künyede görünür. */
  const editedAt = await getStoryEditedAt(story.slug, story.locale);
  const publishedDay = story.publishedAt ? etParts(story.publishedAt).dateStr : story.eventDate;
  const editedDay = editedAt ? etParts(editedAt).dateStr : null;
  const updatedDay = editedAt && editedDay && editedDay > publishedDay ? editedDay : null;
  const sources = story.sources ?? [];
  const symbols = story.symbols ?? [];

  /* TEK AYRIŞTIRMA. Kapak rakamı, gövdede düşürülecek kopyası ve
     içindekiler aynı blok dizisinden okunuyor; gövde de aynı diziyi alıyor
     (`blocks`), yani `skipIndex` ile başlık kimlikleri hiçbir zaman ayrı
     bir ayrıştırmaya bakmıyor. Dil yazının dili (`story.locale`). */
  const blocks = parseBlocks(story.bodyMd, story.locale);
  /* Sözlük terimi ve sembol bağlantısı yazının diliyle: çevirisi olmayan
     Türkçe yazı İngilizce arayüzde de Türkçe biçimlerle eşleşmeli. */
  const autoLink = await articleAutoLinker(story.locale);
  const figureIndex = storyFigureIndex(blocks);
  const figure = figureIndex < 0 ? null : (blocks[figureIndex] as StoryFigureBlock);
  const skipIndex = figure && figureRepeatsBlock(figure) ? figureIndex : undefined;
  const toc = sectionIndex(blocks);
  const hasToc = toc.length >= TOC_MIN;
  const hasCompanies = symbols.length > 0;
  const companyLabels = {
    relatedSymbols: t.stories.relatedSymbols,
    sinceEvent: t.stories.sinceEvent,
    lastClose: t.stories.lastClose,
    closeOn: t.stories.closeOn,
    moreCompaniesMany: t.stories.moreCompaniesMany,
  };

  return (
    <MotionExperience className={experience.article}>
    <ScrollProgress />
    <article className={detail.article}>
      {/* Denetim satırında yalnız arşive çıkış kaldı. Paylaş düğmesi
          buradaydı — kapak kartının ÜSTÜNDE, sayfanın sağ köşesinde; 1440'ta
          manşetten 1000 piksel uzakta, hiçbir şeye ait olmadan duruyordu
          (10 Ekim, sahibi: "çok saçma bir yerde"). Artık yazının kendi
          künyesinde, tarih ve okuma süresiyle aynı satırda. */}
      <div className={detail.utility}>
        <Link
          href="/mercek"
          className="tap-44 -my-2 inline-flex w-fit min-h-8 items-center gap-1.5 py-2 text-small font-semibold text-muted transition-colors hover:text-primary"
        >
          <ArrowLeft weight="bold" size={13} />
          {t.stories.backToList}
        </Link>
      </div>

      {/* KAPAK: manşet ve yazının kendi rakamları yan yana. Eski 720
          piksellik başlık 1440'ta 385 piksel tutuyordu; geniş kapak manşete
          ve yayımlanmış rakamlara ayrı yer veriyor. Şirket çipleri geniş
          ekranda rayda (getirileriyle) olduğu için burada gizli; kapak
          1440'ta bir satır kısalıyor. */}
      <SpotlightCard className={detail.coverSurface}>
      <header className={detail.cover} data-has-aside={Boolean(figure)}>
      <div className={detail.coverCopy} data-motion-intro>
        {/* Degrade satır satır (`data-ink="lines"`, globals.css): manşet
            iki-üç satır ve kutu boyunca yayılan degradede ikinci satır
            başka bir tonda başlıyordu. */}
        <h1 data-ink="lines" className={detail.title}>
          <span className="ink-line">{story.title}</span>
        </h1>
        {/* TARİH VE SÜRE MANŞETİN ALTINDA (9 Ekim 2026). Manşetin üstünde
            "Mercek Altında · tarih · süre" künyesi duruyordu; başlık üstü
            künyeler sitenin her yerinden kalktı. "Mercek Altında" ekranın
            adını tekrar ediyordu, silindi; tarih ve okuma süresi yazının
            kendi bilgisi, manşetin hemen altına indi (kolonun 22 piksellik
            aralığından 10'u geri alınıyor, satır manşete yapışık okunsun). */}
        {/* Künye satırı: solda yazının bilgisi, sağda paylaşım — düğme
            okuyanın baktığı yerde, manşetin hemen altında. Panel kapağın
            içinde açılıyor; `.cover` artık taşanı kırpmıyor. */}
        <div className="-mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small text-muted">
            <span className="numeral font-semibold text-body">
              {formatEtDateLong(story.eventDate, locale)}
            </span>
            <span aria-hidden>·</span>
            <span className="numeral">{minutesLabel}</span>
            {/* GÖRÜNÜR GÜNCELLEME TARİHİ (8 Kasım; kaynak sayiyla.com § 8:
                görünür güncelleme tarihi olan sayfa yapay zekâ cevaplarında
                daha sık alıntılanıyor). Yalnız metin yayından SONRAKİ bir
                günde düzeltildiyse: tarihi oynatıp güncel göstermek Google'ın
                kaçınılacaklar listesinde; damga gerçek `updatedAt`. */}
            {updatedDay && (
              <>
                <span aria-hidden>·</span>
                <time className="numeral" dateTime={editedAt!.toISOString()}>
                  {t.stories.updatedOn.replace("{date}", formatEtDateLong(updatedDay, locale))}
                </time>
              </>
            )}
          </p>
          <ShareButton
            url={absoluteUrl(`/mercek/${story.slug}`, locale)}
            title={story.title}
            labels={t.share}
            className="-mr-2.5"
          />
        </div>
        <p className={detail.dek}>{story.dek}</p>

        {/* Çeviri henüz yoksa orijinal gösterilir — ama bunu söyleyerek.
            Rutin iki dili art arda yazdığı için bu not kısa ömürlüdür. */}
        {story.locale !== locale && (
          <p className="w-fit rounded-full border border-line bg-surface-sunken px-3.5 py-1.5 text-small text-muted">
            {t.stories.fallbackNote}
          </p>
        )}

      </div>
      {figure && <ScrollStage className={detail.coverFigure}>
        <StoryFigure block={figure} className={detail.figure} locale={story.locale} />
      </ScrollStage>}
      {/* KADRO ŞERİDİ: çipler manşet sütunundan çıkıp kapağın dibine,
          iki sütunun altına indi (10 Kasım 2026; gerekçe ve ölçüm
          StoryDetail.module.css → `.coverCast`). Çipte GÜNÜN yüzdesi yok
          ve olmayacak: yazı olay gününün rakamlarını basıyor, yanına
          bugünün yüzdesi aynı şirketin iki farklı yüzdesini dizerdi
          (StoryCompanies → "Neden güncel yüzde değil"); "olaydan bugüne"
          gövdenin sonundaki şirket kartında. */}
      {hasCompanies && (
        <div className={detail.coverCast}>
          <p className={detail.coverCastLabel}>{t.stories.relatedSymbols}</p>
          <StorySymbols symbols={symbols} />
          {/* Şirket kartı — kapaktaki çipler ve gövdenin sonundaki şirket
              listesi. Kartın künyesi fiyatın hangi seansı anlattığını adıyla
              söylüyor; listenin "Olaydan Bugüne" ölçüsüyle karışmıyor.
              Kotasyonu kart kendisi soruyor, akışla iniyor. */}
          <Suspense fallback={null}>
            <CompanyCards symbols={symbols} />
          </Suspense>
        </div>
      )}
      </header>
      </SpotlightCard>

      {/* Künye YAZININ dilinde: çevirisi olmayan yazıda canonical Türkçe
          adrese gidiyor (lib/site.ts) ve künye de aynı adresi söylemeli. */}
      <ArticleJsonLd
        headline={story.title}
        description={story.dek}
        path={`/mercek/${story.slug}`}
        locale={story.locale as Locale}
        published={story.publishedAt}
        /* Gerçek düzeltme anı (`getStoryEditedAt`); yoksa ilk yayın. */
        modified={editedAt ?? story.publishedAt}
        image={ogImageUrl("/(app)/mercek/[slug]", `/mercek/${story.slug}`)}
      />
      <BreadcrumbJsonLd
        locale={story.locale as Locale}
        items={[
          { name: t.nav.stories, path: "/mercek" },
          { name: story.title, path: `/mercek/${story.slug}` },
        ]}
      />

      <div className={detail.layout}>
        {/* Kenar okuma rayı: yalnız ≥1360, düzene dokunmaz — ReadingRail.tsx. */}
        {hasToc && (
          <ReadingRail
            items={toc}
            label={t.stories.inThisArticle}
            navLabel={t.stories.tocLabel}
            lang={story.locale}
            containerId="story-reading"
            minutes={minutes}
            remainingLabel={t.stories.railRemaining}
            doneLabel={t.stories.railDone}
          />
        )}
        <div className={detail.mainCol}>
          {/* GÖVDE KENDİ DİLİNİ SÖYLÜYOR. Çevirisi olmayan yazı orijinal
              diliyle gösteriliyor (üstteki not bunu yazıyor) ama `lang`
              verilmediği için sayfalarca Türkçe metin `<html lang="en">`
              altında duruyordu: ekran okuyucu onu İngilizce fonetikle
              okuyor, tarayıcının "bu sayfayı çevir" önerisi de devreye
              girmiyordu. */}
          <div id="story-reading" data-motion-article lang={story.locale}>
            <ArticleBody
              markdown={story.bodyMd}
              blocks={blocks}
              locale={story.locale}
              variant="editorial"
              className={editorial.prose}
              skipIndex={skipIndex}
              autoLink={autoLink}
              afterLead={
                hasToc ? <StoryToc items={toc} lang={story.locale} t={t} /> : undefined
              }
            />
            {/* YAZININ SONU: iki fırça çizgisi ortada buluşuyor ve araya
                pirinç bir zil basılıyor (lib/ink/scenes.ts → storyEnd).
                Okuyucu gövdenin dibine indiğinde çiziliyor; aşağıdaki şirket
                kartı ve künye yazının parçası değil, EKİ. Gövdenin kabında
                duruyor ki sütunun 56'lık aralığı ikinci kez eklenmesin. */}
            <InkCanvas scene="storyEnd" seed={11} className="mx-auto mt-8 block h-15 w-60" />
            {/* YAZI SONU ŞERİDİ (10 Kasım 2026): paylaş ve kavram
                bağlantıları, zil iminin hemen altında. Gerekçe
                StoryDetail.module.css → "YAZI SONU". */}
            <div className={detail.endBar} lang={locale}>
              <ShareButton
                url={absoluteUrl(`/mercek/${story.slug}`, locale)}
                title={story.title}
                labels={t.share}
                align="left"
                className="-ml-2.5"
              />
              <p className={detail.endLinks}>
                {t.stories.endTerms}
                <Link href="/sozluk">
                  {t.stories.endGlossary}
                  <ArrowRight size={13} weight="bold" aria-hidden />
                </Link>
                <Link href="/rehber">
                  {t.stories.endGuide}
                  <ArrowRight size={13} weight="bold" aria-hidden />
                </Link>
              </p>
            </div>
          </div>

          {/* ŞİRKETLER GÖVDENİN SONUNDA, KAYNAKLARDAN ÖNCE — her genişlikte
              aynı yerde, kendi kartında: olaydan bugüne getiriler yazıyı
              bitiren okuyucunun "peki sonra ne oldu" sorusu. Kapaktaki
              şirket çipleri gezinme için yerinde duruyor. */}
          {hasCompanies && (
            <div className={detail.companiesInline}>
              <Suspense
                fallback={
                  <StoryCompaniesFallback symbols={symbols} locale={locale} labels={companyLabels} />
                }
              >
                <StoryCompanies
                  symbols={symbols}
                  eventDate={story.eventDate}
                  locale={locale}
                  labels={companyLabels}
                />
              </Suspense>
            </div>
          )}

          {/* ---- Künye ---- */}
          <footer id="story-sources" className={detail.sources}>
            {sources.length > 0 && (
              <>
                {/* TELEFONDA ÜÇ KAYNAK, KALANI KATLI (29 Kasım 2026, Görsel
                    Tur 9; sahibinin sözü: "her ekran mobilde çok iyi
                    durmalı"). Canlıda sekiz kaynak 390'da ~480 piksellik
                    tek kolon listeydi ve yazının sonuyla şirketler arasına
                    giriyordu. Satırlar sunucuda yine basılıyor; dördüncüden
                    sonrası telefonda katlı (JS'siz onay kutusu, `FoldToggle`
                    deseni; `.claude/rules/arayuz.md` → "Yoğunluk ve
                    tekrar"). Katlıyken başlıktaki sayaç gizli, sayıyı anahtar
                    söylüyor. ≥640'ta değişiklik yok. */}
                {sources.length > SOURCES_PHONE && (
                  <input type="checkbox" id="kaynak-katla" className={cn("sr-only", fold.foldInput, detail.foldInput)} />
                )}
                <div className={detail.sectionHead}>
                  <p className={detail.sectionTitle}>{t.stories.sources}</p>
                  <span className={cn(detail.sectionMeta, sources.length > SOURCES_PHONE && detail.foldCount)}>
                    {(sources.length === 1
                      ? t.stories.sourceCountOne
                      : t.stories.sourceCountMany
                    ).replace("{count}", String(sources.length))}
                  </span>
                </div>
                {/* HEDEF YÜKSEKLİĞİ GERÇEK, `.tap-44` DEĞİL: satır 56
                    piksel ve satırlar arasında boşluk yok, yani görünmez bir
                    genişletme komşu bağlantıyı örtemez (bilanço künyesinde
                    ölçülen hata). */}
                <ol className={detail.sourceList}>
                  {sources.map((source, index) => {
                    /* Adres /api/mercek üzerinden geliyor ve zod'un `.url()`
                       doğrulaması `javascript:` şemasını da geçiriyor; süzgeç
                       burada. Geçmeyen kaynak bağlantısız künye olarak kalır. */
                    const href = safeExternalUrl(source.url);
                    const { publisher, title } = splitSource(source.label, href);
                    const number = (
                      <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                    );
                    const copy = (
                      <span>
                        {publisher && <span className={detail.sourcePublisher}>{publisher}</span>}
                        <span className={detail.sourceTitle}>{title}</span>
                      </span>
                    );
                    return (
                      <li key={`${index}-${source.label}`} data-phone-fold={index >= SOURCES_PHONE ? "" : undefined}>
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer noopener"
                            className={detail.sourceLink}
                            aria-label={`${publisher ? `${publisher}: ` : ""}${title} (${t.stories.opensInNewTab})`}
                          >
                            {number}
                            {copy}
                            <ArrowUpRight size={14} weight="bold" aria-hidden />
                          </a>
                        ) : (
                          <span className={detail.sourceLink}>
                            {number}
                            {copy}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
                {sources.length > SOURCES_PHONE && (
                  <label htmlFor="kaynak-katla" className={cn(fold.foldButton, detail.foldButton)}>
                    <span className={fold.foldMore}>
                      {t.stories.sourcesFoldMore.replace("{n}", String(sources.length - SOURCES_PHONE))}
                    </span>
                    <span className={fold.foldLess}>{t.stories.phoneFoldLess}</span>
                    <CaretDown className={fold.foldIcon} size={14} weight="bold" aria-hidden />
                  </label>
                )}
              </>
            )}
            <p className={detail.disclaimer}>{t.stories.disclaimer}</p>
            {/* NASIL YAZILDI, YAZININ İÇİNDE (8 Kasım, sahibinin isteği —
                kaynak sayiyla.com "Google ve yapay zekâda nasıl çıkılır"
                § 9: "kim yazdı ve nasıl yazıldı, okur görebiliyor mu").
                Üretim yolu yalnız /hakkinda'da anlatılıyordu; yazıyı okuyan
                onu görmüyordu. Kişi adı yok (künyedeki gerekçe:
                components/seo/JsonLd.tsx → ArticleJsonLd). */}
            <p className={detail.disclaimer}>
              {t.stories.provenance}{" "}
              <Link href="/hakkinda#yazilar" className="font-semibold text-primary-ink underline-offset-2 hover:underline">
                {t.stories.provenanceLink}
              </Link>
            </p>
          </footer>

          <MoreStories story={story} locale={locale} t={t} />
        </div>

      </div>
    </article>
    </MotionExperience>
  );
}
