import { getNextReportFor } from "@/lib/earnings-next";
import { Suspense } from "react";
import { DividendPanel } from "@/components/stock/DividendPanel";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { notFound, permanentRedirect } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { canonicalSymbol } from "@/lib/symbols";
import { getCompanyProfile, getDisplayQuote } from "@/lib/providers";
import { isMissingSymbol } from "@/lib/missing-symbol";
import { SymbolAnalyses } from "@/components/earnings/SymbolAnalyses";
import { analysisHref } from "@/lib/analysis";
import { withLocale } from "@/lib/i18n/routing";
import { ArrowDownRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { MotionExperience, ScrollStage, ScrollProgress, SectionNav } from "@/components/motion/PremiumMotion";
import styles from "./stock.module.css";
import { ChartReadingProvider } from "@/components/stock/ChartReadingContext";
import { StockTechnicalCard } from "@/components/technical/StockTechnicalCard";
import { SymbolStories, SymbolStoriesSkeleton } from "@/components/stock/SymbolStories";
import { EmptyState, Panel, PanelHeader, PanelLink, Skeleton } from "@/components/ui/primitives";
import { ChapterHeading } from "@/components/ui/ChapterHeading";
import { getStatus, getAnalyses, getStoriesForSymbol, getSymbolNames, isKnownSymbol } from "@/lib/data";
import { getStockInvestors } from "@/lib/investor-data";
import { rateLimit, requestKey } from "@/lib/rate-limit";
import { getI18n } from "@/lib/i18n";
import type { Metadata } from "next";
import { stockTitle } from "@/lib/seo-titles";
import { fittedTitle, missingMetadata } from "@/lib/page-meta";
import { pageAlternates } from "@/lib/site";
import { industryLabel } from "@/lib/sectors";
import { fundMetaOf } from "@/db/seed/symbols";
import { isTechnicalSymbol, technicalHref } from "@/lib/technical";
import { GuideHint } from "@/components/article/GuideHint";
import { cn, isValidSymbol } from "@/lib/utils";
/* PANELLER `_panels/` ALTINDA (28 Eylül). Bu dosya 3.065 satırdı: sayfanın
   düzeni ile on üç panelin gövdesi aynı yerdeydi ve yeni bir panel eklemek
   üç bin satırlık bir dosyada yer aramak demekti. Bölme çıktıyı değiştirmedi
   — yedi sembolde (NVDA, AAPL, TSM, SPY, MSFT/en, DKNG, BRK.B) hidrasyon
   sonrası DOM bayt bayt aynı ölçüldü. Karar kayıtları kodla birlikte taşındı;
   sayfa artık yalnızca sırayı, Suspense sınırlarını ve yedekleri tutuyor.
   Alt çizgili klasör Next'te özel: rota üretmiyor. */
import { ListSkeleton } from "./_panels/shared";
import { StockBreadcrumb, NavLead, StockHeader, HeaderSkeleton } from "./_panels/StockHeader";
import { ChartSection } from "./_panels/ChartSection";
import { UpcomingEarnings } from "./_panels/UpcomingEarnings";
import { MovingAverages } from "./_panels/MovingAverages";
import { FundCard } from "./_panels/FundCard";
import { FundHoldings } from "./_panels/FundHoldings";
import { HOLDINGS_SOURCES } from "@/lib/etf-holdings-data";
import { ProfileCard } from "./_panels/ProfileCard";
import { MetricsCard } from "./_panels/MetricsCard";
import { AnalystCard } from "./_panels/AnalystCard";
import { PastEarnings } from "./_panels/PastEarnings";
import { ComplianceCard } from "./_panels/ComplianceCard";
import { PeersCard } from "./_panels/PeersCard";
import { CompanyNews } from "./_panels/CompanyNews";
import { InsiderPanel } from "./_panels/InsiderPanel";
import { ExpectedMovePanel } from "./_panels/ExpectedMovePanel";
import { AnalystTrendPanel } from "./_panels/AnalystTrendPanel";
import { ScorecardPanel } from "./_panels/ScorecardPanel";
import { TechnicalSnapshotPanel } from "./_panels/TechnicalSnapshotPanel";
import { ClaudeCompanyCard, ClaudeCta } from "@/components/ai/ClaudeCta";
import { InvestorsPanel } from "./_panels/InvestorsPanel";
import { metaExtras, summaryFacts } from "./_panels/StockSummary";
import { StockJsonLd } from "./_panels/StockJsonLd";
import { EarningsInsight } from "./_panels/StockInsights";
import { AskSlot, WeekMoveSlot } from "./_panels/AskMovePanel";
import { ValuationDek, contextDek, earningsDek } from "./_panels/ChapterDeks";
import depth from "./_panels/depth.module.css";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { PairLinks } from "@/components/markets/PairFaceOff";
import { EXPECTED_MOVE_HORIZON_DAYS } from "@/lib/expected-move";
import { daysBetweenEt } from "@/lib/market-hours";
import { indexMemberOf } from "@/db/seed/indices";

/* --------------------------------------------------------------------------
   Sağlayıcı kotasını koruyan süzgeç

   YALNIZCA TANINMAYAN SEMBOLLER SINIRLANIR.

   Bir süre tanınan sembollere de dakikada 40'lık bir tavan konmuştu ve bu,
   siteyi kullanılamaz hale getirdi: Next, görüş alanına giren `<Link>`leri
   kendiliğinden ön yüklüyor ve her ön yükleme sunucuda gerçek bir sayfa
   render'ı demek. 500 satırlık Şirketler dizininde biraz aşağı kaydırmak
   tavanı tek başına tüketiyordu; sonrasında kullanıcının GERÇEK tıklamaları
   "Biraz Yavaşla" ekranına düşüyordu. Yani sınır, korumaya çalıştığı
   kullanıcıyı dışarıda bırakıyordu.

   Doğru ayrım kota değil KARDİNALİTE. Tanınan evren `symbols` tablosundaki
   ~500 sembolle sınırlı ve hepsinin sağlayıcı yanıtı önbellekli; ne kadar
   gezilirse gezilsin sağlayıcıya giden istek sayısının bir tavanı var.
   Sayım saldırısının işlemesi için ise TANINMAYAN sembol gerekiyor — sonsuz
   uzay orası. O yüzden tavan yalnızca oraya konuyor.

   Kendi kendini onaran taraf duruyor: gerçek bir hissenin sayfası
   açıldığında `getCompanyProfile` profili `symbols` tablosuna yazıyor, yani
   sembol bir sonraki ziyarette tanınan tarafa geçiyor ve sınırdan çıkıyor.
   Uydurma semboller hiçbir zaman geçmiyor.
   -------------------------------------------------------------------------- */
const UNKNOWN_LIMIT = 10;
/** Kabuğun okuduğu mercek satırı tavanı (Gündem satırı bu tavana bakar; ChapterDeks.tsx). */
const STORY_LIMIT = 3;
const WINDOW_MS = 60_000;

async function allowStockRender(symbol: string): Promise<boolean> {
  if (await isKnownSymbol(symbol)) return true;
  return rateLimit(await requestKey("stock-unknown"), UNKNOWN_LIMIT, WINDOW_MS)
    .allowed;
}

/**
 * Aynı hissenin öteki yazımı kanonik adrese gider: `/hisse/BRK-B` ayrı bir
 * sayfa açıyor ve `/hisse/BRK.B` ile çelişen sayılar gösteriyordu.
 */
function redirectAlias(symbol: string, locale: Locale) {
  const canonical = canonicalSymbol(symbol);
  if (canonical !== symbol) permanentRedirect(withLocale(`/hisse/${canonical}`, locale));
}

/**
 * Paylaşım künyesi.
 *
 * Sayfa kendi başlığını vermediğinde Next kökteki varsayılanı miras alıyor
 * ve her hisse linki "Açılış Zili — ABD Piyasa Takibi" diye paylaşılıyordu.
 * Fiyat BURAYA yazılmıyor: künye önbelleğe giriyor ve saatler sonra eski
 * bir fiyatı sanki güncelmiş gibi gösterirdi (bkz. CLAUDE.md → veri
 * dürüstlüğü). Fiyat yalnızca her istekte yeniden çizilen OG kartında.
 */
export async function generateMetadata(
  props: PageProps<"/hisse/[symbol]">,
): Promise<Metadata> {
  const { symbol: raw } = await props.params;
  const symbol = raw.toUpperCase();
  const { locale, t } = await getI18n();
  if (!isValidSymbol(symbol)) return missingMetadata(locale);
  redirectAlias(symbol, locale);
  const meta = await getSymbolNames([symbol]);
  const info = meta[symbol];
  /* FONLAR SEMBOL TABLOSUNDA YOK (22 Ekim). Finnhub'ın profil ucu fonlara
     boş nesne döndüğü için XLK, EWJ, TUR gibi fonların adı yalnız elle
     tutulan künyede (`fundMetaOf`); sayfa o künyeyi basıyor ama başlık ve
     dizin kararı tabloya bakıyordu. Sonuç: 32 dolu fon sayfası (iki dilde)
     "XLK · Açılış Zili" başlığıyla `noindex` düşüyor ve Search Console'un
     "noindex ile hariç tutuldu" listesini şişiriyordu. Ad artık künyeden de
     geliyor; tanınmayan sembolün dizin dışı kalması değişmedi. */
  const fund = fundMetaOf(symbol);
  const name = info?.name ?? fund?.name;
  const sector = industryLabel(info?.industry, locale);
  /* Açıklama SÖZLÜKTEN. Sabit Türkçe yazılıydı: İngilizce okuyan birinin
     arama sonucunda ve paylaşım kartında Türkçe cümle çıkıyordu — üstelik
     hemen yanındaki sektör etiketi çevrilmiş olarak. */
  /* Fona "hissesi: … bilanço geçmişi" yazmak yanlış: fonun bilançosu yok. */
  const base = sector
    ? t.stock.metaWithSector
        .replace("{ad}", info?.name ?? symbol)
        .replace("{sektor}", sector)
    : fund
      ? t.stock.metaFund
          .replace("{ad}", fund.name)
          .replace("{sembol}", symbol)
          .replace("{izledigi}", locale === "en" ? fund.tracksEn : fund.tracksTr)
      : t.stock.metaPlain.replace("{ad}", symbol);
  /* ENDEKS VE SONRAKİ BİLANÇO DA AÇIKLAMADA (28 Eylül). Açıklama sektör
     dışında her hisse için aynı cümleydi; arama sonucunda sayfayı
     ayırt eden hiçbir şey taşımıyordu. İki parça da yerel okuma (endeks
     tohumu, takvim tablosu) ve ikisi de fiyat gibi eskimiyor: rapor tarihi
     değişirse takvim onu zaten güncelliyor. Tanınmayan sembolde eklenmiyor. */
  const extras = name ? metaExtras(await summaryFacts(symbol, locale), locale, t) : "";
  const description = extras ? `${base} ${extras}` : base;
  return {
    /* "… Hissesi: Fiyat, Grafik ve Bilanço" / "… Stock: …" (25 Ekim);
       fonda "ETF: Fiyat ve Grafik". Gerekçe `lib/seo-titles.ts`. */
    title: name ? fittedTitle(stockTitle(name, symbol, locale, { fund: Boolean(fund) }), locale) : symbol,
    description,
    /* CANONICAL VE HREFLANG. Dinamik sayfalar künyelerini elden yazıyor ve
       `alternates` bloğunu hiç vermiyorlardı: sitenin en kalabalık
       adresleri (yüzlerce hisse, her yazı, her analiz) canonical'sız ve
       "öteki dildeki karşılığı şu" bilgisi olmadan yayımlanıyordu. Kök
       layout canonical yazmıyor (orada gerekçesi var), yani miras da yok.
       `pageAlternates` RSS keşif etiketini de birlikte taşıyor. */
    alternates: pageAlternates(`/hisse/${symbol}`, locale),
    /* TANINMAYAN SEMBOL DİZİNE GİRMESİN. Biçimi geçerli her dizi bu sayfayı
       açıyor (`ZQXW` da) ve şirket bilinmiyorsa ekran boş kartlarla doluyor.
       Sonsuz bir adres uzayı: taranırsa hem kotamız hem sitenin dizin
       kalitesi yanar. `follow` açık kalıyor — sayfadaki gerçek bağlantılar
       yine izlensin. Gerçek ama HENÜZ tanınmayan bir sembol bu ziyarette
       profilini yazıyor (allowStockRender yorumuna bak), yani bir sonraki
       taramada tanınan tarafa geçip dizine giriyor. */
    ...(name ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function StockPage(
  props: PageProps<"/hisse/[symbol]">,
) {
  const { symbol: raw } = await props.params;
  const symbol = decodeURIComponent(raw).toUpperCase();
  const { locale, t } = await getI18n();

  /* Geçersiz sembol 404 DÖNER — ekran `not-found.tsx` dosyasında. Kota
     dolduğunda gösterilen alttaki ekran 200 kalır: adres geçerli, veri yok.

     NEDEN 429 DEĞİL (14 Kasım 2026, belgeye bakıldı). Next 16'da sayfa
     bileşeni durum kodunu seçemez: kod, akış başlarken yazılır
     (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md`
     → "Starting the stream sends the headers and fixes the status code")
     ve sayfadan yalnız dört yol onu değiştirir: `notFound()` 404,
     `redirect()` 3xx, deneysel `forbidden()` 403 ve `unauthorized()` 401
     (ikisi `experimental.authInterrupts` ister). 404 yanlış olurdu (adres
     geçerli, bir dakika sonra dolu), 403 de öyle (yetki sorunu değil).
     Gerçek 429 ancak sayfadan ÖNCE verilebilir: `proxy.ts` ya da bir rota
     işleyicisi; kapının (`allowStockRender`) oraya taşınması sembol
     tablosu okumasını her isteğin önüne koyar, ayrı bir iş.
     Seçilen yol: kod 200 kalır, ekran `noindex` taşır (aşağıda). Tanınmayan
     sembol künyede zaten dizin dışı (`generateMetadata`); açık kalan tek
     durum fonlardı: adları elde tutulan künyeden geldiği için dizine açık,
     ama `symbols` tablosunda olmadıkları için kapıya takılabiliyorlar ve
     "Biraz Yavaşla" ekranı o adresin içeriği diye dizine girebilirdi. */
  if (!isValidSymbol(symbol)) notFound();
  redirectAlias(symbol, locale);

  /* Sağlayıcı kotasının en pahalı yüzeyi burası: tanınmayan bir sembolün tam
     sayfası altı ayrı Finnhub ucuna gidiyor (profil, metrik, tavsiye, bilanço
     sürprizi, takvim, haber) ve Finnhub ücretsiz katmanı dakikada 60 istek
     kabul ediyor — yani dakikada ~10 yeni sembol kotayı bitiriyordu. Grafik
     ucundaki iki kademeli sınırın aynısı, aynı gerekçeyle.

     KAPI KABUĞUN YEREL OKUMALARIYLA AYNI TURDA (20 Ekim). Kapı önce tek
     başına bekleniyor, kabuğun okumaları ancak ondan sonra başlıyordu: her
     şirket sayfası iki SIRALI Neon turu ödüyordu. Tanınan sembol artık
     önbellekteki tablodan yanıtlanıyor (bkz. `isKnownSymbol`); tabloda
     olmayanın Neon turu da okumalarla birlikte başlıyor ve karar, okumalar
     dönünce veriliyor. Bedeli: sınırlanan tanınmayan sembol de üç ucuz
     yerel okuma (mercek, analiz, takvim) yapıp atıyor — kapının koruduğu
     SAĞLAYICI kotası, oraya giden hiçbir şey kapıdan önce başlamıyor.
     Ünlü yatırımcılar kapının ARKASINDA
     kalıyor: `unstable_cache`i sembol başına kayıt açıyor ve uydurma
     sembol taşkını veri önbelleğini doldurmasın. */
  const allowed = allowStockRender(symbol);
  /* ÇIKIŞ YOLU VAR. Ekran çıplak iki cümleydi: sembol geçerli, veri
     birazdan gelecek ama "tekrar dene" bile yoktu. Aynı adrese giden
     bağlantı sayfayı yeniden çizdiriyor — sınır dakikalık olduğu için
     bekleyen okuyucunun ihtiyacı tam olarak bu. */
  const throttled = (
    <>
    {/* React 19 `<meta>`yı belgenin başına taşır; künye (`generateMetadata`)
        kapının sonucunu bilmeden yazıldığı için karar burada verilir. Arama
        motoru birden çok `robots` iminden en kısıtlayıcısını uygular. */}
    <meta name="robots" content="noindex" />
    <EmptyState
      title={t.stock.throttled}
      hint={t.stock.throttledHint}
      action={
        <Link
          href={`/hisse/${symbol}`}
          className="text-sm font-semibold text-primary hover:text-primary-hover"
        >
          {t.common.retry}
        </Link>
      }
    />
    </>
  );

  /* Fon sayfası ayrı kurgudur: metrikler, analist tavsiyeleri, katılım taraması
     ve sektör benzerleri bir ETF için anlamsızdır — sağlayıcı da bu uçlarda
     boş döner. Yerine fonun künyesi ve izlediği piyasa anlatılır. */
  const fund = fundMetaOf(symbol);
  if (fund) {
    const [fundAllowed, status] = await Promise.all([allowed, getStatus()]);
    if (!fundAllowed) return throttled;
    return (
      <MotionExperience className={styles.page}>
        <ScrollProgress />
        {/* Fon dalında kırıntı künyesi yoktu (14 Kasım SEO denetimi). */}
        <BreadcrumbJsonLd locale={locale} items={[{ name: t.nav.companies, path: "/sirketler" }, { name: `${fund.name} (${symbol})`, path: `/hisse/${symbol}` }]} />
        {/* FON KÜNYESİ KENDİ ADIYLA: "Şirket Dosyası" bir sepetin adı değil. */}
        <StockBreadcrumb symbol={symbol} locale={locale} t={t}>
          <span className={styles.pageLabel}>{t.stock.fundEyebrow}</span>
        </StockBreadcrumb>
        {/* FON DA KOMPAKT ÜST BLOKTA (24 Eylül). Şirket dalı ilk ekranı
            grafiğe ve profile ayırıyordu, fon dalı ise eski düzende kalmıştı:
            SPY'de 1440×900'de aralık düğmeleri ekranın altındaydı ve 430
            piksellik sabit grafik yan kolonu 150 piksel aşıyordu. Aynı sınıf,
            aynı ölçülü değişkenler, aynı iskelet. */}
        <div className={cn(styles.heroGrid, styles.companyOverview)}>
          <Panel className={styles.chartPanel}>
            {/* 04.00 ET'de yeni seans, akşam kapanışında son fiyat. Eski
              istemci kotasyonu yeni sunucu verisini gölgelememeli. */}
            <ChartReadingProvider key={`${symbol}:${status.sessionDate}:${status.session === "closed"}`}>
            {/* KİMLİK GRAFİĞİN İÇİNE GİRDİ. Başlık (logo, sembol, ad, sektör,
                canlı fiyat) panelin DIŞINDA çıplak bir satırdı ve hemen altındaki
                grafik paneli aynı fiyatı bir kez daha basıyordu: ölçüldü,
                "229,49 $" sayfada iki kez, aralarında yüz piksel. Fiyat ile onun
                grafiği aynı cümle; ayrı iki kutuda durmalarının bir sebebi yoktu.
                Ana sayfadaki geri sayım + gün şeridi birleştirmesiyle aynı hamle.

                GRAFİĞİN KOPYA FİYATI KALKTI ve bu, var olan bir kararın
                DAYANAĞINI güncelliyor: PriceChart'ta o fiyat "dar ekranda yok,
                geniş ekranda kalıyor" diye yazılıydı ve gerekçesi "başlıktaki
                fiyat sağ uçta, ekranın öbür yanında" idi. Birleştirmeden sonra
                öbür yanda değil, tam üstünde — dayanak düştüğü için kopya her
                genişlikte kalktı. Aralığa bağlı YÜZDE grafikte kaldı; o başka
                bir sayı (seçili aralığın getirisi) ve gerekçesi orada yazılı. */}
            <Suspense fallback={<HeaderSkeleton />}>
              <StockHeader symbol={symbol} locale={locale} t={t} />
            </Suspense>
            <Suspense fallback={<Skeleton className={styles.chartSkeleton} />}>
              <ChartSection symbol={symbol} locale={locale} t={t} compact />
            </Suspense>
            </ChartReadingProvider>
          </Panel>

          <div className={styles.profileColumn}>
            <Suspense fallback={<Skeleton className={styles.fundSkeleton} />}>
              <FundCard symbol={symbol} locale={locale} t={t} />
            </Suspense>

            {/* HAREKETLİ ORTALAMA FONDA DA VAR. Yukarıdaki künye "metrikler
                bir ETF için anlamsızdır" diyor ve doğru — F/K, analist
                tavsiyesi ve katılım taraması bir sepet için tanımsız. Ama
                ortalama bir DEĞERLEME ölçüsü değil, fiyatın kendi geçmişine
                göre yeri; sepette de tam olarak aynı şeyi söylüyor ve SPY'nin
                200 günlük ortalaması piyasanın en çok izlediği sayılardan
                biri. Barlar da kotasyon da öteki dalla aynı yerden geliyor. */}
            <Panel>
              <PanelHeader title={t.stock.movingAverages} className="pb-1.5" />
              <Suspense fallback={<Skeleton className={styles.averagesSkeleton} />}>
                <MovingAverages symbol={symbol} locale={locale} t={t} />
              </Suspense>
            </Panel>
          </div>
        </div>

        {/* FONUN İÇİNDEKİLER — üst bloğun altında, tam genişlik (4 Ekim).
            Kaynağı tanımlı olmayan fonda (ülke fonları, IWM) iskelet de
            basılmıyor: boş bir yer ayrılıp sonra kapanmasın. */}
        {HOLDINGS_SOURCES[symbol] && (
          <Suspense fallback={<Skeleton className="h-[38rem] rounded-xl" />}>
            <FundHoldings symbol={symbol} locale={locale} t={t} />
          </Suspense>
        )}
        <PairLinks symbol={symbol} t={t} />
      </MotionExperience>
    );
  }

  /* Mercek satırları ve analizler AKIŞTAN ÖNCE — gerekçesi blokların kendi
     yorumlarında. İkisi de yerel veritabanı okuması, sağlayıcıya gitmiyor.
     TEK TURDA: ardışık beklenirlerse kabuk iki Neon gidiş dönüşü bekler ve
     kazanılan CLS, gecikmeye geri verilir. Kapı da bu turda (yukarıda). */
  const [companyAllowed, storyRows, analysisRows, status, nextReport, names, famousInvestors] = await Promise.all([
    allowed,
    getStoriesForSymbol(symbol, locale, STORY_LIMIT),
    getAnalyses(locale, { symbols: [symbol], limit: 6 }),
    /* Yalnızca başlık iskeleti için: seans dışındaysa gerçek başlıkta bir
       hap satırı var ve yedek aynı yeri ayırmalı. İstek içinde önbellekli. */
    getStatus(),
    /* BEKLENEN HAREKET PANELİ AÇILACAK MI — mercek satırlarıyla aynı
       gerekçe: yerel takvim okuması. Yerelde satır yoksa sağlayıcıya
       gidiyor (`lib/earnings-next.ts`), o yüzden kapıdan SONRA. Rapor ufkun
       dışındaysa panel ve iskeleti hiç basılmıyor; içindeyse iskelet
       gerçek panelin yerini ayırıyor. */
    allowed.then((ok) => (ok ? getNextReportFor(symbol) : null)),
    /* Kırıntı künyesinin adı — künye ve başlık aynı istek-içi anahtarı
       okuyor, ek tur yok. */
    getSymbolNames([symbol]),
    /* ÜNLÜ YATIRIMCILAR PANELİ AÇILACAK MI — aynı gerekçe: yerel ve
       önbellekli okuma (lib/investor-data.ts); kayıt yoksa panel hiç
       basılmıyor, geç gelip altındaki haberleri itmiyor. Kapıdan SONRA
       başlıyor (gerekçe kapının yorumunda). */
    allowed.then((ok) => (ok ? getStockInvestors(symbol) : null)),
  ]);
  if (!companyAllowed) return throttled;
  /* OLMAYAN HİSSE GERÇEK 404 (19 Aralık 2026). Biçimi geçerli ama hiçbir
     kaynakta karşılığı olmayan sembol (THYAO gibi ABD dışı ya da uydurma)
     boş bir şirket sayfası açıyordu: başlıkta sembol, grafik "veri yok",
     paneller iskelet. Yalnız TANINMAYAN sembolde sorulur (tanınan sembol
     tablodan geliyor, ek istek yok) ve karar ancak İKİ kaynak da "yok"
     dediğinde verilir: profil `not-found`, fiyat `not-found` ya da `empty` (fiyatı 0 dönen yedek kaynak). Kota, ağ ya
     da önbellek hatası 404'e çevrilmez; gerekçe not-found.tsx'te (geçerli
     hisse kotalı bir günde dizinden düşmesin). İki çağrı da istek içinde
     önbellekli; aşağıdaki paneller aynı yanıtı okuyor. */
  if (!(await isKnownSymbol(symbol))) {
    const [profile, quote] = await Promise.all([getCompanyProfile(symbol), getDisplayQuote(symbol, status)]);
    if (isMissingSymbol(profile, quote)) notFound();
  }
  const expectedMoveDue =
    nextReport !== null && daysBetweenEt(status.etDate, nextReport.date) <= EXPECTED_MOVE_HORIZON_DAYS;
  const companyName = names[symbol]?.name ?? symbol;
  const latestAnalysis = analysisRows[0];
  const researchLink = latestAnalysis ? (
    <Link
      prefetch={false}
      className="tap-44"
      data-research=""
      href={withLocale(analysisHref(latestAnalysis.symbol, latestAnalysis.period), locale)}
    >
      <span>{t.stock.latestAnalysis}</span>
      <strong>{latestAnalysis.periodLabel}</strong>
      <ArrowUpRight aria-hidden size={15} />
    </Link>
  ) : (
    <a href="#stock-earnings" className="tap-44" data-research="">
      {t.stock.earningsShortcut}
      <ArrowDownRight aria-hidden size={14} />
    </a>
  );

  return (
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      {/* YAPILANDIRILMIŞ KÜNYE (28 Eylül): kırıntı yolu kabukta, şirket
          künyesi profil gelince (sağlayıcının resmî sitesi ve borsası orada).
          Gerekçe components/seo/JsonLd.tsx → CorporationJsonLd. */}
      <BreadcrumbJsonLd
        locale={locale}
        items={[
          { name: t.nav.companies, path: "/sirketler" },
          { name: `${companyName} (${symbol})`, path: `/hisse/${symbol}` },
        ]}
      />
      <Suspense fallback={null}>
        <StockJsonLd symbol={symbol} locale={locale} />
      </Suspense>
      <StockBreadcrumb symbol={symbol} locale={locale} t={t}>
        {/* NVDA at 390px: report links began at y3474, after the entire
            fundamentals chapter. Surface the existing latest report in the
            opening navigation, while retaining the full chart and profile.
            TELEFONDA KÜNYEDE DEĞİL KİMLİKTE (24 Eylül): 768'in altında
            bağlantı künyenin altında tam genişlikte 44 piksellik ikinci bir
            satır açıyordu ve 390×844'te aralık düğmeleri ilk ekranın dışına
            düşüyordu. Aynı bağlantı orada sektör satırının altında bir çip;
            burada yalnızca geniş ekranda görünüyor (`display:none`, yani
            ekran okuyucu da tek kopya duyuyor). */}
        {/* İŞARET NOKTASI DEĞİL (14 Ekim). Tek bağlantılık bu kutu ve
            kimlikteki kopyası, alttaki bölüm menüsüyle AYNI adı taşıyan
            birer `nav`dı: ekran okuyucunun bölge listesinde üç tane "Şirket
            sayfası bölümleri" vardı ve ikisi tek bağlantıydı (axe
            "landmark-unique"). Bölgenin adı artık yalnızca gerçek menüde. */}
        {/* KÜNYE ŞERİDİNDE CLAUDE VE SORU (25 Ekim UX turu): Şirket Analizi
            paneli 1280'de y=3.468'de, Bu Hisseye Sor 1.854'te duruyordu.
            İkisinin kısa yolu araştırma bağlantısının SOLUNDA: kap sağa
            yaslı (`margin-left:auto`), Claude çipi akışla geç geldiğinde
            araştırma bağlantısı yerinden oynamıyor — yedek `null` bu yüzden
            güvenli. Gerekçe components/stock/ClaudeEntryChip.tsx. */}
        {/* TEK HAP DİLİ (29 Kasım 2026, Görsel Tur 7). Şeritte üç ağırlık
            vardı: zeminsiz "Bu Hisseye Sor ↓" çapası, gri Claude hapı ve mavi
            dolgulu, mavi daireli araştırma bağlantısı. Çapa geniş ekrandan
            kalktı: soru paneli özetin hemen altında, 1440'ta ilk ekranın
            ~150 piksel altında duruyor ve kendi başlığıyla zaten görünüyor
            (telefonda şeritte kalıyor; orada panel binlerce piksel aşağıda).
            Claude çipi yalnız RAPOR varsa (`reportOnly`, gerekçe
            ClaudeEntryChip.tsx) ve yalnız teknik kartlı hissede (aşağıda);
            araştırma bağlantısı Claude çipiyle aynı
            haba indi (stock.module.css → "GÖRSEL TUR 7"). */}
        <div className={styles.researchLinks}>
          {/* CLAUDE ÇİPİ KÜNYEDEN ÇIKTI (19 Aralık 2026, mobil turu 3; sahibinin
              sözü: "Claude analizi direkt gözümüze sokulmasın"). Rapor ve yeni
              analiz Değerleme'nin sonundaki Şirket Analizi kartında; şeritte
              yalnız araştırma bağlantısı kalıyor. */}
          {researchLink}
        </div>
      </StockBreadcrumb>
      {/* Üst blok — kimlik ve grafik solda tek panelde, şirket künyesi sağda */}
      <div
        id="stock-overview"
        className={cn(styles.heroGrid, styles.companyOverview)}
        /* PROFİL TEK BAŞINA MI (28 Eylül) — teknik analiz kartı yalnızca
           kapsamdaki on iki sembolde basılıyor; öteki yaklaşık sekiz yüz
           sembolde sağ kolon yalnızca profilden oluşuyor ve 1440×900'de
           grafiğin 145 piksel altında bitiyordu. Bu işaretle orada grafik
           daha kısa bir TABANDAN başlıyor (satır uzunsa yine esniyor) ve
           profil kolonun tamamı olduğu için daha havadar diziliyor.
           Ölçüler stock.module.css → "PROFİL TEK BAŞINA". */
        data-solo={isTechnicalSymbol(symbol) ? undefined : ""}
      >
        {/* SEKMEYLE AYNI ADDA BAŞLIK. "Genel Bakış" sekmesi ilk h2'si "Şirket
            Profili" olan bir bölüme iniyordu; her bölümün başlığı sekmesinin
            adını taşıyor (ChapterHeading). Kapak görsel bir başlık istemiyor
            — kimlik zaten orada — ama belge ağacında adı olmalı. */}
        <h2 className="sr-only">{t.stock.experienceOverview}</h2>
        <Panel className={styles.chartPanel}>
          {/* 04.00 ET'de yeni seans, akşam kapanışında son fiyat. Eski
              istemci kotasyonu yeni sunucu verisini gölgelememeli. */}
            <ChartReadingProvider key={`${symbol}:${status.sessionDate}:${status.session === "closed"}`}>
        {/* KİMLİK GRAFİĞİN İÇİNE GİRDİ. Başlık (logo, sembol, ad, sektör,
            canlı fiyat) panelin DIŞINDA çıplak bir satırdı ve hemen altındaki
            grafik paneli aynı fiyatı bir kez daha basıyordu: ölçüldü,
            "229,49 $" sayfada iki kez, aralarında yüz piksel. Fiyat ile onun
            grafiği aynı cümle; ayrı iki kutuda durmalarının bir sebebi yoktu.
            Ana sayfadaki geri sayım + gün şeridi birleştirmesiyle aynı hamle.

            GRAFİĞİN KOPYA FİYATI KALKTI ve bu, var olan bir kararın
            DAYANAĞINI güncelliyor: PriceChart'ta o fiyat "dar ekranda yok,
            geniş ekranda kalıyor" diye yazılıydı ve gerekçesi "başlıktaki
            fiyat sağ uçta, ekranın öbür yanında" idi. Birleştirmeden sonra
            öbür yanda değil, tam üstünde — dayanak düştüğü için kopya her
            genişlikte kalktı. Aralığa bağlı YÜZDE grafikte kaldı; o başka
            bir sayı (seçili aralığın getirisi) ve gerekçesi orada yazılı. */}
          {/* KISA YOL ŞERİDİ KAHRAMANDAN ÇIKTI (19 Aralık 2026, mobil turu 3).
              Telefonda kimliğin altında Claude çipi + araştırma + soru çapası
              şeridi vardı (25 Ekim, 29 Kasım kararları); sahibinin sözü
              "Claude analizi direkt gözümüze sokulmasın". 1 Ocak 2027:
              fiyattan hemen sonra grafik, ölçüler grafiğin altında
              (ChartReadingContext.tsx → "ÜÇ BASAMAK"). */}
          <Suspense fallback={<HeaderSkeleton />}>
            <StockHeader symbol={symbol} locale={locale} t={t} />
          </Suspense>
          {/* ÖLÇÜLMÜŞ YÜKSEKLİK. Yedek 300 (mobil) / 430 piksel ayırıyordu
              ama grafik bölümü 636–637 piksel kaplıyor: sayfanın EN
              TEPESİNDE 336 piksellik bir sıçrama demekti ve altındaki her
              şeyi itiyordu — hisse sayfasının mobil CLS'i 0,244 çıkıyordu.
              Sayı tahmin değil: beş sembol × üç aralık × beş genişlikte
              ölçüldü, hepsinde 636/637. Grafiğin iç yükseklikleri sabit
              olduğu için bu ölçü içerikle birlikte kaymıyor. */}
          {/* Kompakt görünüm bu eski sabit ölçüyü günceller: gerçek çizim ve
              iki yükleme aşaması aynı viewport değişkenlerini kullanır. */}
          <Suspense fallback={<Skeleton className={styles.chartSkeleton} />}>
            <ChartSection symbol={symbol} locale={locale} t={t} compact />
          </Suspense>
          </ChartReadingProvider>
        </Panel>

        {/* SON 5 SEANS KARŞILAMANIN HEMEN ARDINDA (19 Aralık 2026, mobil turu 3).
            17 Ekim'den beri "Bu Hafta Neden Hareket Etti" ve 24 Ekim'den beri
            "Bu Hisseye Sor" özetin ardında tek panelin iki kolonuydu. Bölüm
            sırası "önemli olan üstte": fiyat → haftanın seansları → şirketin
            kim olduğu → ölçüler. Soru paneli Değerleme'nin sonuna indi
            (gerekçe _panels/AskMovePanel.tsx → "İKİYE AYRILDI").
            IZGARANIN İÇİNE GİRDİ (1 Ocak 2027): teknik kartlı hissede sağ kolon
            1.265 piksel, grafik ona gerilip 1440×900'de ilk ekrana sığmıyordu.
            Hafta grafiğin altında, sol kolonda; sağ kolon iki satırı kaplıyor.
            Kapsam dışında (`data-solo`) ızgaranın altında, tam genişlikte.
            Yerleşim stock.module.css → "HAFTA SOL KOLONDA". */}
        <WeekMoveSlot symbol={symbol} locale={locale} t={t} />

        {/* Sağ kolon grafiğin boyuna geriliyor (ızgara varsayılanı) ama
            kartlar doğal boyunda kaldığı için altta tırtıklı bir boşluk
            kalıyordu. Profil kartı artık artan yeri kendi içine alıyor:
            satırlar boşluğa yayılıyor, kartın alt kenarı grafiğinkiyle
            hizalanıyor. Veri çoksa `flex-1` zaten bağlayıcı olmuyor ve kart
            eskisi gibi içeriği kadar yer kaplıyor. */}
        {/* İlk ekran artık doğal boydaki özeti gösterir; satırlar grafiğin
            yüksekliğine göre esnetilmez. Yaklaşan bilanço kendi bölümündedir. */}
        <div className={styles.profileColumn}>
          {/* PROFİL ÜSTTE, TEKNİK ANALİZ ALTINDA (23 Eylül, sahibinin
              isteği). Bir dönem tersiydi — "analiz günlük yenilenen bir
              görüş, taze olan üstte" gerekçesiyle; ama sağ kolonu şirketin
              kimliğiyle açmak okuyucunun sırasına daha uygun: önce ne iş
              yaptığı ve büyüklüğü, sonra hissenin teknik görünümü. Kapsam
              dışındaki sembollerde teknik kart hiç basılmıyor ve kolon
              yalnızca profilden oluşuyor. */}
          <Panel className={styles.profilePanel}>
            {/* Başlık kartın İÇİNDE çiziliyor: künye (kaynak · saat) ayrı bir
                dip satırı değil, başlığın sağındaki boş yerde duruyor. Yedek
                aynı başlığı basıyor, akış gelince hiçbir şey kaymıyor.
                Altı künye satırı + iki paragraf: gövde 369 (mobil) / 437
                piksel. Beş satırlık yedek 216 piksel ayırıyordu. */}
            <Suspense
              fallback={
                <>
                  <PanelHeader title={t.stock.profile} />
                  {/* 10 → 13 satır (21 Aralık 2026): Şirket Özeti künyesi
                      kartın içine girdi (üç karo + logo satırı); yedek
                      kartın yeni boyuna yaklaşsın. Canlıda ölçülmedi. */}
                  <ListSkeleton rows={13} />
                </>
              }
            >
              <ProfileCard symbol={symbol} locale={locale} t={t} />
            </Suspense>
          </Panel>
          {/* YEDEK KARTIN BOYUNDA (24 Eylül). `null` idi: kapsamdaki
              sembollerde kart akışla gelip kolonu 179-201 piksel uzatıyor,
              kolon da grafiği geriyordu — NVDA'da 1440'ta CLS 0,027. Kart
              yalnızca kapsamdaki sembolde basıldığı için yedek de öyle.
              ŞİRKET ANALİZİ KARTI BURADAN İNDİ (19 Aralık 2026, mobil turu 3).
              Yazılı teknik analizi olmayan hissede bu yerde Claude kartı vardı
              (11 Ekim); telefonda grafiğin hemen altında "Claude Raporunu Aç"
              birincil butonu duruyordu. Kart Değerleme'nin sonunda, Bu Hisseye
              Sor'un yanında; kapsam dışındaki hissede kolon yalnız profil
              (`data-solo`, "PROFİL TEK BAŞINA"). */}
          {isTechnicalSymbol(symbol) && (
            <Suspense fallback={<Skeleton className={styles.technicalSkeleton} />}>
              <StockTechnicalCard symbol={symbol} locale={locale} t={t} />
            </Suspense>
          )}
        </div>
      </div>



      {/* ŞİRKET ÖZETİ İLK EKRANIN HEMEN ALTINDA (28 Eylül, sahibinin
          isteği). Önce Gündem bölümünün başındaydı, sonra Değerleme'nin
          derinlik ızgarasında temettünün yanına geçti; ikisinde de sayfanın
          ortasında kalıyordu ve şirketi tanıtan blok sayfanın 2.000.
          pikselinden sonra okunuyordu. Artık grafik ve profilin hemen
          ardında, tam genişlikte: künye beş sütun (endeks, sektör, alt
          sektör, sonraki bilanço, aynı alt sektör). Yerel okumalar,
          sağlayıcıya gitmiyor. */}
      {/* ŞİRKET ÖZETİ PANELİ KALKTI (21 Aralık 2026; sahibinin sözü: "gereksiz
          bosluklar ... alanlari daha iyi kullansin"). Künyesi (endeks, alt
          sektör, sonraki bilanço, aynı alt sektör + logolar) profil kartının
          içinde, kartın boş alt yarısında (ProfileCard → `CompanyFacts`).
          Sıra artık: grafik → Son 5 Seans → profil → bölüm menüsü. */}


      {/* ÜNLÜ YATIRIMCILAR BURADAN GÜNDEM'E İNDİ (28 Eylül, sahibinin
          isteği: "burası çok üstte olmuş"). Özetin hemen altında 423–851
          piksel tutuyor ve Değerleme'yi ilk ekranların dışına itiyordu.
          Yeni yeri İçeriden İşlemler'in hemen altı — aşağıda. */}

      {/* Bölüm menüsü ilk ekranı bölmez; özetin ardından doğal akışta gelir
          ve kaydırınca üstte kalır. 1280×720 ölçümünde eski menü/boşluk
          grafiğin önünde 80px harcıyordu. */}
      <SectionNav
        className={styles.chapterNav}
        label={t.stock.experienceNav}
        /* Telefonda aşağı kaydırınca çekilir (844 piksellik ekranın 202
           pikselini sabit katmanlar tutuyor); gerekçe `SectionNav` başında. */
        hideOnScrollDown
        /* YAPIŞINCA KİMLİK (24 Eylül). Aşağıda Değerleme ya da Bilançolar
           okunurken sayfanın hangi şirkete ait olduğu ve fiyatı ekranda
           hiçbir yerde kalmıyordu. Kimlik yalnızca çubuk yapışınca açılıyor
           (SectionNav); fiyat başlıktakiyle AYNI istek-içi önbellek
           anahtarından (`getQuote`), ek sağlayıcı turu yok. */
        lead={
          <Suspense fallback={<span className={styles.navLead} />}>
            <NavLead symbol={symbol} locale={locale} />
          </Suspense>
        }
        items={[
          { id: "stock-overview", label: t.stock.experienceOverview },
          { id: "stock-fundamentals", label: t.stock.chapterValuation },
          { id: "stock-earnings", label: t.stock.chapterEarnings },
          { id: "stock-context", label: t.stock.chapterContext },
        ]}
      />

      {/* Ölçüler şeridi — üç kart yan yana; dar ekranda kendiliğinden alt alta.
          Eskiden bunlar tek sütuna dizildiği için sağ kolon uzayıp sol taraf
          boş kalıyordu; artık sayfanın tam genişliğini kullanıyorlar. */}
      <section id="stock-fundamentals" className={cn(styles.chapter, styles.fundamentalsChapter)}>
        {/* BAŞLIĞIN ALTINDA VERİ SATIRI (10 Kasım 2026) — üç bölümde de;
            gerekçe ve kaynaklar _panels/ChapterDeks.tsx. Bu satır akışla
            geliyor. Veri yoksa satır ayrılmıyor. */}
        <ChapterHeading
          title={t.stock.chapterValuation}
          dek={
            <Suspense fallback={null}>
              <ValuationDek symbol={symbol} locale={locale} t={t} />
            </Suspense>
          }
        />
        <ScrollStage>
        {/* TELEFONDA TEKRAR EDEN İKİ PANEL KATLI (1 Ocak 2027, puanlama turu):
            ortalamalar üstteki Teknik Analiz'in, analist seyri Analist
            Görüşleri'nin ayrıntısı; 390'da birlikte ~900 pikseldi. Geniş
            ekranda ikisi de yerinde. */}
        <FoldToggle id="degerleme-ayrintilari" phone outer hiddenCount={2} more={t.stock.valuationMore} less={t.stockDepth.detailsLess}>
        <div className={styles.fundamentalsGrid}>
        {/* İKİ KOLON, HER BİRİNDE BİR ESNEYEN ÇİZİM (10 Kasım 2026). Dört kart
            iki ızgara SATIRINI paylaşıyordu: satırın boyunu uzun kart kuruyor,
            kısa kartın dibinde boş zemin kalıyordu (NVDA 1440, ölçüldü:
            Hareketli Ortalamalar 83, canlıda Katılım Taraması ~130 piksel).
            Artık iki bağımsız kolon: solda Temel Göstergeler + Analist
            Görüşleri, sağda Hareketli Ortalamalar + Katılım Taraması. Aralık
            sabit 16; kolonlar arasındaki boy farkını ARALIK değil içerik
            alıyor: sağda ortalamaların bir yıllık çizimi (`AveragesChart`,
            `flex:1`), solda ölçü ızgarasının satırları. Ölçüm sonrası her
            kartta dip boşluğu 13–17 piksel (kartın kendi alt payı).
            Tek sütunda sıra: ölçüler, analist, ortalamalar, katılım. */}
        <div className={styles.fundamentalsCol}>
        {/* `flex flex-col` — içerideki liste kutuyu doldurabilsin diye;
            gerekçe MetricsCard'ın kendi künyesinde. */}
        <Panel className={styles.metricsPanel}>
          {/* KURAL KONTROLÜ BURADAN (3 Ekim). Hisse seçimi kuralları en
              çok bu karttaki sayılara dayanıyor (marj, borç, 52 hafta,
              hacim); süs simgesinin yerini rapora giden bağlantı aldı. Fonda
              kurallar anlamsız (büyüme, marj yok), köşe boş kalıyor (1 Ocak 2027). */}
          <PanelHeader
            title={t.stock.metrics}
            action={
              fundMetaOf(symbol) ? undefined : (
                <PanelLink href={`/hisse-secimi/${symbol}`}>{t.screening.stockLink}</PanelLink>
              )
            }
          />
          {/* ON ölçü satırı: sekiz sabit (F/K, hisse başına kâr, temettü,
              beta, 52 hafta yüksek/düşük, hacim) artı üç koşullu (ileri
              F/K, net kâr marjı, borç/özsermaye) — üçü de gelmezse yedi.
              Yedek ON satır ayırıyor çünkü koşulluların üçü de gerçek
              şirketlerde neredeyse hep geliyor; sayı bir dönem sekizde
              kalmıştı ve iki satırlık (74 piksel) bir sıçrama yapıyordu. */}
          <Suspense fallback={<Skeleton className={styles.metricsSkeleton} />}>
            <MetricsCard symbol={symbol} locale={locale} t={t} />
          </Suspense>
        </Panel>

        {/* PANEL VE BAŞLIK KARTIN İÇİNDE. Başlığın sağındaki rozet
            sağlayıcıdan gelen veriden hesaplanıyor, yani başlık akışın
            dışında kalamıyor. Yedek de artık başlık şeridini çiziyor —
            beş satır, kartın gerçekte bastığı kova sayısı. */}
        <Suspense fallback={<Skeleton className={styles.analystSkeleton} />}>
          <AnalystCard symbol={symbol} locale={locale} t={t} />
        </Suspense>
        </div>
        <div className={styles.fundamentalsCol}>
        {/* ORTA SÜTUN İKİ PARÇA. Üstte hareketli ortalamalar, altında
            katılım taraması. İkisi de kısa kartlar ve tek başlarına
            bırakıldıklarında yanlarındaki uzun kartların yanında bir sütunu
            yarıya kadar dolduruyorlardı; alt alta gelince şerit üç eşit
            kolona oturuyor.

            SON PANEL BÜYÜYOR (`flex-1`), ARALIK DEĞİL. Izgara satırı üç
            kolonu aynı yüksekliğe geriyor ve fark bir yere gitmek zorunda.
            `justify-between` bu farkı PANEL ARASINA dağıtırdı — CLAUDE.md
            "Düzen" bölümü tam olarak bunu yasaklıyor, çünkü o zaman aralık
            kendi ölçüsü olmaktan çıkıp komşu kolonun boyuna bağlanıyor.
            Aralık `gap-5` sabit kalıyor; artan yer alttaki kartın İÇİNE
            gidiyor ve iki sütun aynı hizada bitiyor. */}
        {/* (Eski not, 10 Kasım 2026'da güncellendi: dört kart iki satırı
            paylaşıyordu; artık iki kolon — gerekçe ızgaranın başındaki notta.) */}
          <Panel className={styles.averagesPanel} data-fold="outer">
            {/* KAPSAMDAKİ ON İKİ HİSSEDE ORTALAMALAR PANELİ TEKNİK ANALİZE AÇILIYOR.
                Bağlantı yalnızca tek yöndeydi: teknik sayfa şirkete gidiyor,
                şirket sayfası hissenin günlük teknik analizinin var olduğunu
                hiç söylemiyordu. `isTechnicalSymbol` saf bir küme sorgusu;
                öteki semboller için ek sorgu ya da maliyet yok.

                ARTIK ASIL KÖPRÜ YUKARIDA: sayfanın en üstünde, profil
                kartının üzerinde duran teknik analiz kartı
                (`StockTechnicalCard`) görüşü ve gerekçesinin ilk cümlesini
                de gösteriyor. Buradaki bağlantı duruyor çünkü BAĞLAMI
                başka: okuyucu ortalamalara bakarken "bu seviyelerin
                yorumu nerede" diye soruyor ve cevabı satırın yanında
                buluyor. */}
            <PanelHeader
              title={t.stock.movingAverages}
              action={
                isTechnicalSymbol(symbol) ? (
                  <PanelLink href={technicalHref(symbol)}>{t.technical.title}</PanelLink>
                ) : undefined
              }
            />
            <Suspense fallback={<Skeleton className={styles.averagesSkeleton} />}>
              <MovingAverages symbol={symbol} locale={locale} t={t} />
            </Suspense>
          </Panel>

          <Suspense
            fallback={
              <Skeleton className="h-[220px] w-full rounded-(--radius-xl)" />
            }
          >
            <ComplianceCard symbol={symbol} locale={locale} t={t} />
          </Suspense>
        </div>

      </div>

      {/* DERİNLİK ŞERİDİ (28 Eylül). Üstteki dört kart ölçülmüş bir ızgara
          satırını paylaşıyor ve Analist kartının yorumu oraya yeni veri
          eklenmesini yasaklıyor (satırı uzatıp komşuların altında boşluk
          açıyordu). Skor kartı, analist dağılımının değişimi ve teknik
          fotoğraf bu yüzden AYRI bir ızgarada; paneller kendi boylarında
          biter (`align-items:start`). Skor kartı yalnızca GICS sektörü
          bilinen endeks üyelerinde, teknik fotoğraf yalnızca teknik analiz
          listesinde OLMAYAN hisselerde (listedekiler üstte yazılı analizini
          taşıyor). Temettü bu ızgaradaydı; Bilançolar bölümüne indi
          (aşağıda, sahibinin isteği). */}
      <div className={depth.grid}>
        {indexMemberOf(symbol)?.sector && (
          /* YEDEK YOK (28 Eylül denetimi): skor kartı sektör ölçüleri
             yetmediğinde hiç basılmıyor (`null`); 360 piksellik iskelet
             önden basılıp panel gelmeyince sayfa zıplıyordu. */
          <Suspense fallback={null}>
            <ScorecardPanel symbol={symbol} locale={locale} t={t} />
          </Suspense>
        )}
        {/* Panel telefonda katlı (`data-fold` kendi kökünde; sarmalayıcı
            ızgaranın "tek kalan panel" sayımını bozardı), yedek de yok. */}
        <Suspense fallback={<Skeleton className="h-[460px] w-full rounded-[20px] max-sm:hidden" />}>
          <AnalystTrendPanel symbol={symbol} locale={locale} t={t} />
        </Suspense>
        {!isTechnicalSymbol(symbol) && (
          <Suspense fallback={<Skeleton className="h-[470px] w-full rounded-[20px]" />}>
            <TechnicalSnapshotPanel symbol={symbol} locale={locale} t={t} />
          </Suspense>
        )}
      </div>
        </FoldToggle>
      {/* CLAUDE PANELİ değerleme bölümünün SONUNDA, iki odak birden (11 Ekim,
          sahibinin isteği: "analizi isterse şirket detaydan da yapabilmeli").
          29 Kasım 2026'da bant yalnız teknik kartlı hisseye kalmıştı (kapsam
          dışında giriş kapaktaki karttı).
          DEĞİŞTİ (19 Aralık 2026, mobil turu 3; sahibinin sözü: "Claude analizi
          direkt gözümüze sokulmasın"): Claude'un BÜTÜN girişleri burada, tek
          sakin satırda — solda Bu Hisseye Sor, sağda Şirket Analizi. Teknik
          kartlı hissede bant (ikincil buton; ekranın tek birincil butonu
          teknik kartınki, 28 Kasım 2026 kararı), kapsam dışında kapaktan
          inen kart (raporun özeti + "Raporu Aç"). Okur önce ölçüleri görür,
          sonra ikinci görüşü ister. Yedek yok: hak ve rapor yoksa kart hiç
          basılmıyor. */}
      <div className={styles.claudeRow}>
        <AskSlot symbol={symbol} locale={locale} t={t} />
        <Suspense fallback={null}>
          {isTechnicalSymbol(symbol)
            ? <ClaudeCta symbol={symbol} locale={locale} focus="both" actionVariant="ghost" />
            : <ClaudeCompanyCard symbol={symbol} locale={locale} />}
        </Suspense>
      </div>

        </ScrollStage>
      </section>

      {/* `earningsChapter`: bilanço, analiz ve beklenti yoksa (yeni halka arz)
          bölüm tek temettü satırına iner — stock.module.css → "BOŞ BİLANÇO
          BÖLÜMÜ" (29 Kasım 2026, Görsel Tur 9). */}
      <section id="stock-earnings" className={cn(styles.chapter, styles.earningsChapter)}>
        {/* Geri sayım telefonda yok (1 Ocak 2027): hemen altındaki Yaklaşan
            Bilanço aynı günü yazıyor, profil kartı da. */}
        <ChapterHeading
          title={t.stock.chapterEarnings}
          dek={nextReport ? <span className="max-sm:hidden">{earningsDek(nextReport, locale, t)}</span> : undefined}
        />
        {/* Son bilançonun Claude notu — yalnız son 10 günde açıklanan
            bilançoda; yoksa hiçbir şey basılmıyor (yedek de yok). */}
        <Suspense fallback={null}>
          <EarningsInsight symbol={symbol} locale={locale} t={t} />
        </Suspense>
        {/* Yaklaşan bilanço, geçmiş sonuçlarla aynı bölümde; ilk fiyat ekranının boyunu uzatmaz. */}
        <Suspense
          fallback={
            /* Yedek beklentili kartın ölçüsünde (1 Ocak 2027). */
            <Skeleton className="h-[250px] w-full rounded-(--radius-xl) md:h-[160px]" />
          }
        >
          <UpcomingEarnings symbol={symbol} locale={locale} t={t} />
        </Suspense>
        {/* BEKLENEN HAREKET yaklaşan bilançonun hemen altında: aynı olayın
            "ne zaman"ından sonra "ne kadar"ı. Yalnızca rapor yakınsa
            (`EXPECTED_MOVE_HORIZON_DAYS`); karar kabukta verildi. */}
        {expectedMoveDue && nextReport && (
          <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-[20px]" />}>
            <ExpectedMovePanel symbol={symbol} next={nextReport} locale={locale} t={t} />
          </Suspense>
        )}
      {/* Analizler tablonun HEMEN üstünde: tablo çeyreklerin rakamları,
          panel o rakamların okunmuş hâli. Analizi olmayan şirkette hiçbir
          şey basılmaz. Akışta DEĞİL — gerekçesi bileşenin kendi yorumunda.
          `Reveal` SARMALI KALKTI (14 Ekim): panel `.panel` sınıfıyla
          MotionExperience'ın girişine zaten giriyor ve iki lehçe üst üste
          biniyordu — Reveal 18 px kaydırıyor, 12 Ekim kararı ("PANEL VE
          SATIR KAYMAZ") paneli yalnız opaklıkla getiriyor. Tek şef. */}
      <SymbolAnalyses rows={analysisRows} locale={locale} t={t} />

      {/* Bilanço tablosu tam genişlikte — kolonlar sıkışmadan okunur */}
      {/* Kabuk bileşenin içinde (14 Kasım 2026): veri yoksa panel basılmaz;
          gerekçe _panels/PastEarnings.tsx. Yedek aynı kabuk. */}
      <Suspense
        fallback={
          <Panel className={styles.earningsPanel}>
            <PanelHeader title={t.stock.pastEarnings} />
            <ListSkeleton rows={6} />
          </Panel>
        }
      >
        <PastEarnings symbol={symbol} locale={locale} t={t} analyses={analysisRows} />
      </Suspense>

      {/* TEMETTÜ BİLANÇOLARIN ALTINDA (28 Eylül, sahibinin isteği). Değerleme
          ızgarasında skor kartı ile analist değişiminin yanındaydı; oysa
          temettü bir değerleme okuması değil, şirketin kâr dağıtımının
          takvimi ve geçmişi — kârın açıklandığı bölümün devamı. Ayrı bir
          bölüm AÇILMADI: SectionNav dört durakta kalıyor ve "Bilançolar"
          çapası tabloyla birlikte temettüyü de kapsıyor. Tam genişlikte
          durduğu için `wide`: yıl toplamları ile son ödemeler yan yana
          (Dividends.module.css). */}
      <Suspense fallback={<Skeleton className="h-[400px] w-full rounded-[20px] sm:h-[490px]" />}>
        <DividendPanel symbol={symbol} locale={locale} wide />
      </Suspense>
      </section>

      <section id="stock-context" className={styles.chapter}>
        <ChapterHeading
          title={t.stock.chapterContext}
          dek={contextDek(famousInvestors?.holders.filter((h) => !h.exited).length ?? 0, storyRows.length, STORY_LIMIT, t)}
        />
      {/* İÇERİDEN İŞLEMLER GÜNDEM'İN BAŞINDA, ÜNLÜ YATIRIMCILAR HEMEN
          ALTINDA, İKİSİ DE MERCEK'İN ÜSTÜNDE (28 Eylül, sahibinin isteği).
          Sıra: "şirketi kim alıp satıyor" (yönetim, sonra ünlü yatırımcılar
          ve Kongre) → Mercek → Aynı Sektörden Şirketler → Haberler.
          Yönetimin ve büyük elin davranışı bir olayın anlatısından önce
          okunuyor.

          GÜNDEM KOMPAKT (28 Eylül, "aşırı uzun olmuş"). Ölçüldü, bölümün
          toplam boyu (NVDA, açık tema; yatırımcılar paneli henüz özetin
          altındayken): 1280'de 2678, 390'da 3395 piksel — en büyük parça
          İçeriden İşlemler (1105 / 1458). Yatırımcılar paneli (751 / 851)
          eski düzeniyle buraya inseydi bölüm 3449 / 4262 olacaktı.
          Yapılanlar panellerin kendi yorumlarında: geniş ekranda içeriden
          işlemler iki sütun (ölçüler + MSPR + künyeler solda, kayıtlar
          sağda), yatırımcılar ve Kongre işlemleri iki sütun, haber
          satırları sıkı; telefonda okumalar satır satır, uzun listelerin
          (işlemler 5, yatırımcılar 4, benzer şirketler 5) fazlası katlı ve
          "N … Daha Göster" ile açılıyor (JS'siz, `FoldToggle`). Sonuç,
          yatırımcılar DAHİL: NVDA 1280'de 2640, 390'da 3513 piksel
          (İçeriden İşlemler 740 / 1076, Ünlü Yatırımcılar 459 / 753);
          MU 3121 → 2481 ve 3911 → 3194.
          1 OCAK 2027: işlemler 4 satır ve tek anahtar (377 / 501). */}
      <Suspense fallback={<Skeleton className="h-[375px] w-full rounded-[20px] max-[1099px]:h-[465px] max-sm:h-[500px]" />}>
        <InsiderPanel symbol={symbol} locale={locale} t={t} />
      </Suspense>

      {famousInvestors && <InvestorsPanel data={famousInvestors} locale={locale} t={t} />}

      {/* MERCEK GEÇMİŞ BİLANÇOLARIN ALTINDA, ÜNLÜ YATIRIMCILARIN ARDINDA. Sıralama kodun
          kendi gerekçesini takip ediyor: analiz bir çeyreğin okunmuş hâli,
          geçmiş bilançolar o çeyreklerin tablosu — ikisi aynı malzeme ve
          yan yana durmalı. Mercek ise bir olayın anlatısı, yani bir adım
          geride duran bağlam; araya girdiğinde analizle tabloyu birbirinden
          ayırıyordu.

          SATIRLAR AKIŞTAN ÖNCE ÇEKİLİYOR. Blok `fallback={null}` ile
          akıyordu; kartlara geçince mobilde ~840 piksellik bir blok geç
          gelip altındaki her şeyi itmeye başladı ve sayfanın mobil CLS'i
          NVDA'da 0,266'ya çıktı. Yer tutucu koymak tek başına çözüm değil:
          806 sembolün yalnızca 68'inde yazı var, yani yer tutucu çoğu
          sayfada hiç gelmeyecek bir blok için boşluk ayırırdı.
          "Yazı var mı" sorusu bu yüzden burada, yerel bir veritabanı
          okumasıyla yanıtlanıyor — sağlayıcıya gitmiyor. Yazı yoksa hiçbir
          şey basılmıyor; varsa iskelet gerçek kart sayısını çiziyor ve
          sağlayıcıya giden iş (logolar, olaydan bugüne getirisi) akışta
          kalıyor. */}
      {storyRows.length > 0 && (
        <Suspense
          fallback={<SymbolStoriesSkeleton count={storyRows.length} />}
        >
          <SymbolStories
            rows={storyRows}
            symbol={symbol}
            locale={locale}
            t={t}
          />
        </Suspense>
      )}


      <Suspense fallback={<Skeleton className="h-[372px] w-full rounded-(--radius-xl) max-sm:h-[410px]" />}>
        <PeersCard symbol={symbol} locale={locale} t={t} />
      </Suspense>
      {/* Küratörlü çiftin üyesiyse çift sayfasına bağlantı (14 Kasım);
          kart sayısı sektör eşleriyle üçe tamamlanır (24 Kasım). */}
      {/* Telefonda yok (1 Ocak 2027): hemen üstteki Aynı Sektörden Şirketler
          aynı şirketleri ve "Karşılaştır" bağlantısını taşıyor. */}
      <div className="max-sm:hidden">
      <Suspense fallback={null}>
        <PairLinks symbol={symbol} t={t} fill />
      </Suspense>
      </div>


      {/* Haberler en altta — mobilde de masaüstünde de son durak.
          `Reveal` sarmalı kalktı (yukarıdaki kararla aynı). */}
      {/* Kabuk ve "Tümünü Gör" köprüsü bileşenin içinde (14 Kasım 2026):
          haber yoksa panel basılmaz; gerekçe _panels/CompanyNews.tsx. */}
      <Suspense
        fallback={
          <Panel className={styles.newsPanel}>
            <PanelHeader title={t.stock.companyNews} />
            <ListSkeleton rows={4} />
          </Panel>
        }
      >
        <CompanyNews symbol={symbol} locale={locale} t={t} />
      </Suspense>
      {/* SAYFA REHBERLE KAPANIYOR — öteki ekranların sırası (CLAUDE.md
          "Ekran düzeni" 7). Tablonun altındaki EPS açıklama paragrafının
          yerini de bu şerit alıyor: kısaltma orada tek satırlık künye,
          ayrıntısı burada. */}
      <GuideHint
        label={t.guide.contextLabel}
        locale={locale}
        /* DÖRT KART, İKİ SATIR (28 Kasım 2026, Görsel Tur 5): üç kart iki
           sütunlu ızgarada üçüncüyü sol yarıda yalnız bırakıyor, sağ yarı
           ~650 piksel boş kalıyordu (1440, sağ-sol denge). Dördüncü kart
           sayfanın Bilançolar bölümündeki temettü paneliyle eşleşen rehber. */
        slugs={["bilanco", "degerleme"]}
        className={cn("pt-1", styles.guideHint)}
      />
      </section>
    </MotionExperience>
  );
}

/* Bölüm başlığı burada `SectionHeading` adıyla yerel bir bileşendi: başlık,
   yaklaşık sekiz yüz sayfada birebir aynı olan genel bir alt cümle ve
   sağında hiçbir yere götürmeyen 30 piksellik bir ok. Artık paylaşılan
   `ChapterHeading` (components/ui) — gerekçe orada; sekme etiketi ile
   bölüm başlığı aynı sözlük anahtarını okuyor. */
