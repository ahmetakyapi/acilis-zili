import { MercekEmpty } from "@/components/stories/MercekEmpty";
import { MercekSearch } from "@/components/stories/MercekSearch";
import { withLocale } from "@/lib/i18n/routing";
import { storySinceEvent } from "@/lib/story-market";
import { QueryTransition } from "@/components/layout/QueryTransition";
import { LoadingFallback } from "@/components/ui/LoadingState";
import { Suspense } from "react";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import styles from "@/components/motion/EditorialExperience.module.css";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import type { CastMember } from "@/components/stories/StoryVisual";
import {
  ArchiveMonths,
  LeadStory,
  MercekMasthead,
} from "@/components/stories/MercekIndex";
import mercek from "@/components/stories/MercekIndex.module.css";
import { cn, isValidSymbol, plural } from "@/lib/utils";
import fold from "@/components/ui/FoldToggle.module.css";
import { CaretDown, X } from "@phosphor-icons/react/dist/ssr";
import { CompanyCards } from "@/components/ui/CompanyCards";
import {
  FilterChip,
  LogoTile,
  Skeleton,
} from "@/components/ui/primitives";
import {
  countStories,
  countStoriesBySymbol,
  getStatus,
  getStories,
  getStoriesForSymbol,
  getSymbolNames,
  type StoryIndexRow,
} from "@/lib/data";
import { getDisplayBarsMulti } from "@/lib/providers";
import { getStorySignatures } from "@/lib/story-signature-data";
import { signatureFigures, storyHighlights } from "@/lib/story-figures";
import { chartSignatureSeries } from "@/lib/story-signature";
import { getI18n, type Dictionary, type Locale } from "@/lib/i18n";

import { pageMetadata } from "@/lib/page-meta";
import { ScrollEdges } from "@/components/ui/ScrollEdges";

/* Paylaşım künyesi. Sayfa kendi başlığını vermediğinde Next kökteki
   varsayılanı miras alıyor ve her bölüm linki aynı metinle
   paylaşılıyordu. Metin, bölümün OG kartındaki cümleyle aynı. */
export const generateMetadata = pageMetadata({
  path: "/mercek",
  tr: {
    /* Başlık aranan soruyu taşıyor (11 Aralık 2026, SEO planı): Türkçe
       arama "… hisse neden düştü" kalıbında geliyor; eski başlık
       ("Olayların Arka Planı") hiçbir aramaya karşılık gelmiyordu.
       Marka ekiyle 64 karakter, 65 sınırının içinde. */
    title: "Mercek: ABD Hisseleri Neden Düştü, Neden Yükseldi?",
    description:
      "ABD borsasında günün olayının arkasındaki mekanizma: neden düştü, neden yükseldi, ne anlama geliyor. Rakam ve grafiklerle, Türkçe.",
  },
  en: {
    title: "Close-Up: The Mechanism Behind US Market Moves",
    description:
      "The mechanism behind the day's US market story: why it fell, why it rose and what it means, with the numbers and charts.",
  },
});

/**
 * Mercek — arşivin vitrini.
 *
 * ÜÇ SORU. Buraya ilk kez giren biri üç şeyi bilmeden okumaya başlamıyor:
 * burada ne yazılıyor, nasıl yazılıyor, ne sıklıkla yazılıyor. Cevap
 * sayfanın DİBİNDEKİ künyede (`IntroLine`) — "Mercek" adı tek başına bunu
 * söylemiyordu ve liste, haber akışından ayırt edilemiyordu; ama açıklama
 * manşetin önüne ya da arasına da girmiyor.
 *
 * KAPAK GÖRSELLERİ. Yazıların fotoğrafı yok ve olmayacak: haber fotoğrafı
 * telifli ve finans metnine çoğu zaman bir şey katmıyor. Kapaklar telifi
 * bizde olan iki gerçek malzemeden kuruluyor — yazının kahramanı şirketlerin
 * logoları ve o şirketin gerçek fiyat eğrisi. Yani kapak süs değil, yazının
 * konusunu ve piyasadaki karşılığını gösteren bir okuma.
 *
 * FİLTRE. Arşiv büyüdükçe "NVDA hakkında ne yazmıştık" sorusu doğuyor.
 * Sembol filtresi URL'de yaşıyor (?sembol=NVDA), sunucuda çözülüyor;
 * çipler ve arama formu JavaScript kapalıyken de çalışır.
 */

/** "Olaydan bugüne" getirisi hesaplanan farklı sembol sayısı. 22 Aralık
    2026: 12 → 48, kartların öteki şirketleri de (gerekçe `curveSymbols`). */
const CURVE_LIMIT = 48;
/**
 * Bir sayfada gösterilen yazı sayısı ve "daha fazla" adımı.
 *
 * Arşiv 60 yazıda sessizce kesiliyordu: ne bir bağlantı ne bir künye vardı,
 * yani 60'ıncıdan eskisi site içinden HİÇBİR yoldan erişilemiyordu (site
 * haritasında durdukları için arama motorundan gelen okuyucu açabiliyordu).
 * Filtre çipleri de yalnızca o 60 satırdan sayıldığı için sadece eski
 * yazılarda geçen şirketler hiç çip almıyordu.
 */
const PAGE_STEP = 24;
const PAGE_LIMIT = 600;
/**
 * TELEFONDA ARŞİV ALTI KARTTA KATLANIR (29 Kasım 2026, Görsel Tur 9;
 * sahibinin sözü: "her ekran mobilde çok iyi durmalı… kolay okunabilir").
 * 390'da manşetten sonra 23 kart ~10.000 piksellik tek bir duvardı (canlı
 * sayfa boyu 13.308). Kartlar sunucuda YİNE basılıyor; altıncıdan sonrası
 * telefonda `data-phone-fold` ile katlı, yerinde açılan anahtarla açılıyor
 * (`.claude/rules/arayuz.md` → "Yoğunluk ve tekrar"; JS'siz onay kutusu,
 * `FoldToggle` deseni). "Daha Fazla Göster" sayfalaması katlıyken gizli:
 * iki ayrı "daha fazla" eylemi üst üste durmasın. ≥640'ta değişiklik yok.
 */
const PHONE_FOLD_AFTER = 6;

export default async function StoriesPage(props: PageProps<"/mercek">) {
  const search = await props.searchParams;
  const { locale, t } = await getI18n();

  const symbol = typeof search.sembol === "string" ? search.sembol.trim().toUpperCase() : "";
  const symbolFilter = isValidSymbol(symbol) ? symbol : null;

  /* Derinlik adreste yaşıyor (/sirketler ve /piyasalar ile aynı desen):
     okuyucu bağlantıyı paylaşırsa karşı taraf aynı derinliği görüyor. */
  const requested = Number(
    typeof search.adet === "string" ? search.adet : PAGE_STEP,
  );
  const limit =
    Number.isFinite(requested) && requested > 0
      ? Math.min(Math.ceil(requested / PAGE_STEP) * PAGE_STEP, PAGE_LIMIT)
      : PAGE_STEP;

  /* ÇİPLER KAPAĞIN SAĞINA, LİSTENİN ÜSTÜNE DEĞİL. Şerit kapağın hemen
     altında ayrı bir satırdı ve kapağın sağ yarısı boş duruyordu; ikisi
     birleşince ilk ekrana bir şerit kadar daha yazı giriyor.

     Sayım artık SAYFADA yapılıyor ve iki yere değil tek yere gidiyor:
     `countStoriesBySymbol` `cache()` sarmalı olmayan düz bir sorgu (bkz.
     lib/data.ts), yani çipleri ayrı bir bileşende hesaplamak tabloyu iki
     kez okurdu. Filtreye BAĞLI olmayan bir sayım olduğu için Suspense
     sınırının dışında beklenmesi listeyi geciktirmiyor. */
  const tally = await countStoriesBySymbol();
  /* Bir hisse sayfasından doğrudan gelince etkin simge ilk sekize
     girmeyebilir. Seçim Tümü'nün yerinde, kaldırma işaretiyle başta kalır. */
  const chips = [...tally.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .filter(([symbol]) => symbol !== symbolFilter)
    .slice(0, symbolFilter ? 7 : 8);
  if (symbolFilter) chips.unshift([symbolFilter, tally.get(symbolFilter) ?? 0]);

  return (
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      {/* Paylaş yok, süzgeç sağ üstte, solda mercek imi; gerekçe
          `MercekMasthead`. */}
      <MercekMasthead
        title={t.stories.title}
        description={t.stories.subtitle}
        filters={
          chips.length > 0 ? (
            <StoryFilters chips={chips} active={symbolFilter} t={t} tally={tally} locale={locale} />
          ) : undefined
        }
      />

      <QueryTransition label={t.common.loading}>
      <Suspense
        key={`${symbolFilter ?? "all"}:${limit}`}
        fallback={<LoadingFallback label={t.common.loading}><BoardSkeleton /></LoadingFallback>}
      >
        <StoryBoard
          locale={locale}
          t={t}
          symbolFilter={symbolFilter}
          filteredCount={symbolFilter ? tally.get(symbolFilter) : undefined}
          limit={limit}
        />
      </Suspense>
      </QueryTransition>
    </MotionExperience>
  );
}

/**
 * Sayfanın kendini tanıttığı satır — ne, nasıl, ne sıklıkla.
 *
 * ÖNCE BİR KARTTI ve sayfanın en üstünde duruyordu: ekranda ilk karşılaşılan
 * yüzey manşet değil bir açıklama kutusu oluyordu, dikkat de oraya
 * dağılıyordu. Oysa bu metnin işi yol göstermek, sahneyi almak değil.
 *
 * SONRA MANŞETİN ALTINDA, arşivin üstünde bir satırdı: masaüstünde tek
 * satır, telefonda koyu etiketli üç satırlık bir blok — ve okuyucu
 * manşetten kartlara inerken ona takılıyordu.
 *
 * Artık arşivin dibinde, hairline ile ayrılmış sessiz bir künye paragrafı.
 * Bilgi duruyor, ağırlığı kalkıyor — manşet ilk sırada, kartlar hemen
 * ardından; açıklama son söz.
 */
function IntroLine({ t }: { t: Dictionary }) {
  const items = [
    { title: t.stories.whatTitle, body: t.stories.whatShort },
    { title: t.stories.howTitle, body: t.stories.howShort },
    { title: t.stories.rhythmTitle, body: t.stories.rhythmShort },
  ];

  /* TEK PARAGRAF, MADDE LİSTESİ DEĞİL. Üç madde `li` olarak diziliyordu
     ve telefonda her biri kendi satırına düşüp koyu etiketli üç satırlık
     bir blok kuruyordu — arşivin ortasında, manşetle kartların arasında,
     bir "hakkında" kutusu. Cümleler artık akan tek bir paragraf: geniş
     ekranda tek satır, dar ekranda kelime kelime sarıyor, ayraç hiç
     yetim kalmıyor (satır sonuna gelen ayraç `nowrap` ile önceki cümleye
     bağlı). */
  return (
    <div className={mercek.intro}>
      <p className="text-small leading-[18px] text-muted">
        {items.map((item, index) => (
          <span key={item.title}>
            {index > 0 && (
              <span aria-hidden className="whitespace-nowrap text-line-strong">
                {" "}·{" "}
              </span>
            )}
            <span className="font-semibold text-body">{item.title}:</span>{" "}
            {item.body}
          </span>
        ))}
      </p>
      <p className="flex flex-wrap items-center gap-x-1.5 text-small text-muted">
        {t.stories.bridge}
        <Link
          href="/haberler"
          className="tap-44 -my-2 inline-flex min-h-8 items-center py-2 font-semibold text-primary transition-colors hover:text-primary-hover"
        >
          {t.nav.news}
        </Link>
        <span aria-hidden>·</span>
        <Link
          href="/rehber"
          className="tap-44 -my-2 inline-flex min-h-8 items-center py-2 font-semibold text-primary transition-colors hover:text-primary-hover"
        >
          {t.nav.guide}
        </Link>
      </p>
    </div>
  );
}

/**
 * Şirkete göre süzme — kapağın sağ üstünde, başlıkla aynı hatta.
 *
 * Çipler arşivin TAMAMINDAN türer, ekrandaki listeden değil: bir sembole
 * süzdükten sonra diğerlerine geçebilmek gerekiyor ve sayının da gerçek
 * toplamı söylemesi lazım.
 *
 * Bir dönem kapağın sağ altında iki-üç satıra sarıyordu ve kapağı uzatan
 * oydu (18 Ekim, sahibinin itirazı: "burayı daha derli toplu yap"). Artık
 * her genişlikte TEK SATIR: sığmayan kısım kayar, kenar solar. Gerekçe
 * `MercekMasthead`.
 */
function StoryFilters({
  chips,
  active,
  t,
  tally,
  locale,
}: {
  tally: ReadonlyMap<string, number>;
  locale: Locale;
  chips: [string, number][];
  active: string | null;
  t: Dictionary;
}) {
  return (
    <div className={mercek.filters}>
      <MercekSearch
        action={withLocale("/mercek", locale)}
        active={active}
        label={t.stories.searchSymbol}
        placeholder={t.stories.symbolPlaceholder}
      >
        <datalist id="mercek-symbols">
          {[...tally].filter(([symbol]) => isValidSymbol(symbol))
            .sort(([a], [b]) => a.localeCompare(b, "en"))
            .map(([symbol, count]) => (
              <option
                key={symbol}
                value={symbol}
                label={plural(count, t.stories.symbolPanelCountOne, t.stories.symbolPanelCountMany).replace("{count}", String(count))}
              />
            ))}
        </datalist>
      </MercekSearch>
      <ScrollEdges id="mercek-filters" className={mercek.chips} role="group" aria-label={t.stories.filterLabel}>
        {!active && <FilterChip href="/mercek" active>{t.stories.filterAll}</FilterChip>}
        {chips.map(([symbol, count]) => (
          <FilterChip
            key={symbol}
            href={symbol === active ? "/mercek" : `/mercek?sembol=${encodeURIComponent(symbol)}`}
            active={symbol === active}
          >
            {/* LOGOLU ÇİP (1 Aralık 2026, sahibinin sözü: "daha görsel…
                bütünlük sağlamıyor"; "logolar gözüksün" — Görsel Tur 3).
                Süzgeç düz metin çiplerdi; manşet ve kartlar şirketi
                logosuyla tanıtırken süzgeç yalnız harfle tanıtıyordu. Logo
                depodan (`LogoTile` → `logoSrc`; yeni sorgu yok), yoksa harf
                karosu. Çip yüksekliği aynı (32/44): 22'lik yuvarlak karo
                + 5'er dolgu. Gerekçe ve ölçü MercekIndex.module.css → `.chipLogo`. */}
            <LogoTile symbol={symbol} size="xs" className={mercek.chipLogo} />
            <span className="numeral font-semibold">{symbol}</span>
            {/* SAYI SAYDAM DEĞİL (14 Ekim). `opacity-70` koyu temada sayıyı
                3,58:1'e düşürüyordu (axe, 390; AA 4,5 ister) — Şirketler
                sayfasının sektör çipinde aynı gerekçeyle kalkan saydamlık.
                Sayı etiketle aynı renkte; ayrımı aradaki boşluk kuruyor.
                Soluk ton (`text-muted`) bu zeminde de 4,1'de kalıyordu. */}
            <span className={cn("numeral ml-1.5", symbol === active && mercek.selectedCount)}>{count}</span>
            {symbol === active && (
              <>
                <X size={13} weight="bold" className={mercek.remove} aria-hidden />
                <span className="sr-only">{t.stories.clearFilter}</span>
              </>
            )}
          </FilterChip>
        ))}
      </ScrollEdges>
    </div>
  );
}

async function StoryBoard({
  locale,
  t,
  symbolFilter,
  filteredCount,
  limit,
}: {
  locale: Locale;
  t: Dictionary;
  symbolFilter: string | null;
  filteredCount?: number;
  limit: number;
}) {
  /* SÜZME VERİTABANINDA. Sembol filtresi bir dönem yüklenen listeyi bellekte
     tarıyordu: arşiv 41 yazıya çıkıp ekranda 24'ü dururken, yalnızca eski
     17'de geçen bir şirkete süzülmek BOŞ sayfa veriyordu — yazı vardı, sorgu
     onu hiç görmüyordu. `getStoriesForSymbol` aynı aramayı Postgres'in
     `jsonb` içi aramasıyla, arşivin tamamında yapıyor. */
  const [rows, total] = await Promise.all([
    symbolFilter
      ? getStoriesForSymbol(symbolFilter, locale, limit)
      : getStories(locale, limit),
    /* Çiplerin saydığı tekil yazı sayısı. Eskiden tüm arşivin sayısı
       kullanılıyor, 24 yazıdan sonra şirket süzgecinde devam yoktu. */
    symbolFilter ? filteredCount ?? 0 : countStories(),
  ]);

  // Eşleşme yoksa seans, fiyat serisi ve imza sorguları da yok.
  if (rows.length === 0) return <MercekEmpty t={t} symbol={symbolFilter} />;

  /* LİSTE ÇİZİLENDEN TÜRÜYOR, TAVANDAN DEĞİL.
     Burada bir dönem yazıların BÜTÜN sembolleri toplanıp 40'ta kesiliyordu.
     İki ayrı kusur birden: liste ekranda çizilmeyen sembollere de yer
     ayırıyordu (bir yazı yedi sembol taşıyabiliyor, kapak dördünü çiziyor)
     ve tavanın dışında kalan sembol için `meta[symbol]` boş dönüyordu — kart
     o zaman gerçek logo yerine gri harf karosuna düşüyordu. Varsayılan
     listede bile beş sembol tavanın dışındaydı; `?adet=48`de altı kart
     bütünüyle logosuz çiziliyordu.

     Kapak en çok dört sembol çiziyor (StoryVisual `max = 4`), o yüzden
     yazı başına ilk dördü alınıyor: kota artık görünmeyen sembollere
     harcanmıyor. Tavan gerekmiyor çünkü liste zaten iki kez sınırlı —
     sayfa en çok 600 yazı basıyor ve semboller tekilleştiriliyor, yani
     sonuç sembol evreninden (~800 satır) büyük olamaz. */
  const shownSymbols = [
    /* Beşinci sembol yalnızca yazıda TAM beş şirket varken çiziliyor
       ("+1" yerine logo, StoryBrands); adı ve logosu için burada. */
    ...new Set(rows.flatMap((story) => (story.symbols ?? []).slice(0, 5))),
  ];

  const status = await getStatus();
  const lead = rows[0] ?? null;
  const hiddenOnPhone = Math.max(0, rows.length - 1 - PHONE_FOLD_AFTER);

  /* "Olaydan bugüne" getirisi için bir yıllık günlük barlar: her yazının
     BİRİNCİL sembolü, tekil küme ve sınırlı sayıda. Aynı sembol birkaç
     yazıda geçiyor (MU dört yazıda), o yüzden tekilleştirme gerçek bir
     tasarruf. Günlük barın önbelleği 12 saat ve veritabanına yazılıyor. */
  /* Manşette kadro tablosu var, kartlarda tek rakam: o yüzden manşetin ilk
     dört sembolü ve diğer yazıların birincil sembolü için bar çekiliyor. */
  /* 22 Aralık 2026: kartın dibindeki ÖTEKİ şirketler de rakamını taşıyor
     (sahibinin sözü: "MU yanındaki SanDisk'in de yüzdesi falan yazabilir").
     Sıra önceliği söylüyor: önce manşetin kadrosu ve her kartın birincil
     sembolü (eski küme), sonra kartların dipteki öteki logoları
     (`ArchiveCard` → `footShown`, en çok dört). Tavan 12 → 48: aynı tek
     çağrı (`getDisplayBarsMulti` sembol başına istek atmıyor, 60'a kadar
     ekran yedeği de aynı yoldan), aynı 12 saatlik önbellek. */
  const curveSymbols = [
    ...new Set([
      ...(lead?.symbols ?? []).slice(0, 4),
      ...rows
        .map((story) => story.symbols?.[0])
        .filter((symbol): symbol is string => Boolean(symbol)),
      ...rows.slice(1).flatMap((story) => {
        const symbols = story.symbols ?? [];
        return symbols.slice(1, symbols.length === 4 ? 4 : 3);
      }),
    ]),
  ].slice(0, CURVE_LIMIT);

  /* On iki sembole kadar çıkabilen bu liste sembol başına ayrı istek
     atıyordu; tek çağrıda çıkıyor. */
  /* İmza blokları (24 Ekim) — arşiv kartlarının şeridi. Gövde değil yalnız
     aday bloklar iniyor (gerekçe `getStorySignatures`).
     10 Kasım 2026: manşet de imzasını alıyor (önce "kadro tablosunu
     taşıdığı için istemiyor"du). Kapak artık yazının kendi sayılarıyla
     açılıyor; aynı tek sorguya bir satır ekleniyor, yeni sorgu yok. */
  const [meta, barsBySymbol, signatures] = await Promise.all([
    getSymbolNames(shownSymbols),
    getDisplayBarsMulti(curveSymbols, "1Y", status),
    getStorySignatures(rows),
  ]);


  /** Yazının kadrosu — logo, ad ve olaydan bugüne getiri. */
  const castOf = (story: StoryIndexRow, limit: number): CastMember[] =>
    (story.symbols ?? []).slice(0, limit).map((symbol) => ({
      symbol,
      name: meta[symbol]?.name ?? null,
      logoUrl: meta[symbol]?.logoUrl ?? null,
      ...(({ pct, close }) => ({ sinceEvent: pct, lastClose: close }))(
        storySinceEvent(barsBySymbol[symbol], story.eventDate, status),
      ),
    }));

  const leadCast = lead ? castOf(lead, 4) : [];

  /** Yazının imza bloğu ve (grafik imzasıysa) kapanış serisi. */
  const signatureOf = (story: StoryIndexRow, cast: CastMember[] = []) => {
    const entry = signatures.get(`${story.slug}:${story.locale}`);
    if (!entry) return null;
    const { block } = entry;
    /* Öne çıkan rakamlar: yazının kendi `::: sayilar` bloğu, imza o değilse
       (22 Aralık 2026; gerekçe `getStorySignatures`). Kartta zaten yazılı
       olanlar (imzanın değerleri, kadronun yüzdeleri) defterde yinelenmez
       (aynı gün; gerekçe `storyHighlights`). */
    const highlights = storyHighlights(block.kind, entry.stats, 4, {
      values: signatureFigures(block),
      moves: cast.map((member) => ({
        symbol: member.symbol,
        name: member.name,
        pcts: [member.sinceEvent, member.lastClose?.dayPct],
      })),
    });
    const excerpt = entry.excerpt;
    return block.kind === "chart"
      ? { block, highlights, excerpt, series: chartSignatureSeries(barsBySymbol[block.symbol], block.range) }
      : { block, highlights, excerpt };
  };

  return (
    <div className="flex flex-col gap-6">
      {lead && (
        <LeadStory
          story={lead}
          cast={leadCast}
          signature={signatureOf(lead, leadCast)}
          locale={locale}
          t={t}
        />
      )}

      {/* Şirket kartı — kadro logoları (manşette üç, kartlarda dört).
          Kotasyonu kart kendisi soruyor, akışla iniyor. */}
      <Suspense fallback={null}>
        <CompanyCards
          symbols={[
            ...(lead?.symbols ?? []).slice(0, 4),
            ...rows.slice(1).flatMap((story) =>
              (story.symbols ?? []).slice(0, (story.symbols ?? []).length === 5 ? 5 : 4),
            ),
          ]}
          names={meta}
        />
      </Suspense>

      {rows.length > 1 && (
        <div className={mercek.fold}>
          {hiddenOnPhone > 0 && (
            <input
              type="checkbox"
              id="mercek-katla"
              // "Daha Fazla" yeni sayfa sınırıyla akışı yeniden kurar.
              // Yeni yazılar telefonda ikinci kez açılmayı beklemesin.
              defaultChecked={limit > PAGE_STEP}
              className={cn("sr-only", fold.foldInput, mercek.foldInput)}
            />
          )}
          <section className="flex flex-col" aria-labelledby="mercek-arsiv">
            {/* Başlık belge ana hattında, gözde değil; gerekçe
                MercekIndex.module.css → `.archiveHeading` (10 Kasım). */}
            <h2 id="mercek-arsiv" className="sr-only">
              {t.stories.archive}
            </h2>
            <ArchiveMonths
              rows={rows.slice(1)}
              castOf={(story) => castOf(story, 5)}
              signatureOf={(story) => signatureOf(story, castOf(story, 5))}
              foldAfter={PHONE_FOLD_AFTER}
              locale={locale}
              t={t}
            />
          </section>

          {hiddenOnPhone > 0 && (
            <label htmlFor="mercek-katla" className={cn(fold.foldButton, mercek.foldButton)}>
              <span className={fold.foldMore}>
                {t.stories.phoneFoldMore.replace("{n}", String(hiddenOnPhone))}
              </span>
              <span className={fold.foldLess}>{t.stories.phoneFoldLess}</span>
              <CaretDown className={fold.foldIcon} size={14} weight="bold" aria-hidden />
            </label>
          )}

          {/* "Daha Fazla" — künyesiyle birlikte. `scroll={false}`: okuyucu
              listenin dibinde, sayfanın başına fırlatılmamalı. */}
          {total > rows.length && limit < PAGE_LIMIT && (
            <div className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4", mercek.more)}>
              <p className="numeral text-small text-muted">
                {t.stories.showing
                  .replace("{n}", String(rows.length))
                  .replace("{total}", String(total))}
              </p>
              <Link
                href={`/mercek?${symbolFilter ? `sembol=${encodeURIComponent(symbolFilter)}&` : ""}adet=${limit + PAGE_STEP}`}
                scroll={false}
                /* 44px: arşivin dibindeki tek eylem, mobilde dokunma
                   eşiğinin altındaydı — aynı düzeltme /sirketler ve
                   /piyasalar'daki ikizlerinde de var. */
                className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-base font-semibold text-body transition-colors hover:border-line-strong hover:text-strong sm:min-h-10"
              >
                {t.stories.showMore}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* EDİTORYAL KÜNYE EN ALTTA. Bir dönem manşetin hemen altında,
          arşivin üstündeydi ("ne yazılır, nasıl yazılır, ne sıklıkla")
          ve telefonda okuyucunun yolunu kesiyordu: manşeti bitirip
          öteki yazılara inmek isteyen göz üç satırlık bir açıklamaya
          takılıyordu. Ekran düzeni kuralında künyeler ve uyarılar en
          sonda; burası da öyle. Haberler/Rehber köprüsü onunla
          birlikte iniyor. */}
      <IntroLine t={t} />
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      {/* İskelet gelen düzenin şeklinde (10 Kasım 2026): kapak, ay başlığı,
          satır boyu ilk kart, üç kart. Önce yuvarlak bir hap ve 236'lık
          kutuydu; içerik inince her şey 200+ piksel kayıyordu. */}
      <Skeleton className="h-[420px] w-full rounded-(--radius-feature) lg:h-[500px]" />
      <Skeleton className="h-7 w-72 max-w-full rounded-md" />
      <Skeleton className="h-[220px] w-full rounded-(--radius-panel)" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-[380px] w-full rounded-(--radius-panel)" />
        ))}
      </div>
    </div>
  );
}
