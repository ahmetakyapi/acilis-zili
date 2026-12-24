import { PageShare } from "@/components/article/PageShare";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import polish from "@/components/motion/UtilityExperience.module.css";
import { Fragment } from "react";
import { GuideHint } from "@/components/article/GuideHint";
import { CompareEmpty, type ComparePreset } from "@/components/markets/CompareEmpty";
import { OtherPairs } from "@/components/markets/PairFaceOff";
import { COMPARE_PAIRS } from "@/content/compare-pairs";
import { CompareNoteCard } from "@/components/markets/CompareNoteCard";
import {
  CompareChartPanel,
  ComparePeriodLabel,
  ComparePeriodValue,
  CompareProvider,
  CompareRangeControl,
  CompareStrip,
  type CompareLabels,
} from "@/components/markets/CompareLive";
import {
  DataStamp,
  EmptyState,
  PageHeader,
  Panel,
  PanelHeader,
} from "@/components/ui/primitives";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { seriesColorOf } from "@/lib/chart-series";
import { getStatus, getSymbolNames, liveMarketCap } from "@/lib/data";
import { getDividendYields } from "@/lib/dividend-data";
import { yieldNumber } from "@/lib/dividends";
import { allowCompareSet } from "@/lib/compare-limit";
import { rateLimit, requestKey } from "@/lib/rate-limit";
import { CompareAdd } from "@/components/markets/CompareAdd";
import { RangeTrack, ScaleBar } from "@/components/markets/CompareScale";
import { getDisplayBarsMulti, getDisplayQuotes } from "@/lib/providers";
import { getKeyMetrics } from "@/lib/providers/finnhub";
import { isEvdsConfigured } from "@/lib/providers/evds";
import { CURRENCY_MODES, isCurrencyMode, type CurrencyMode } from "@/lib/fx";
import { feedNotice } from "@/components/stock/quote-session";
import { sessionPrice } from "@/lib/market-cap";
import { getI18n } from "@/lib/i18n";
import { industryLabel, sectorLabel } from "@/lib/sectors";
import {
  COMPARE_RANGES,
  DEFAULT_COMPARE_RANGE,
  MAX_COMPARE_SYMBOLS,
  compareHref,
  isCompareRange,
  parseCompareSymbols,
  scaleRatios,
  type CompareRange,
  type CompareSeries,
} from "@/lib/compare";
import {
  bandFiyatiKapsiyorMu,
  cn,
  directionOf,
  directionText,
  formatMoneyCompact,
  formatEtDateCompact,
  formatPercent,
  formatPercentPlain,
  formatPrice,
  peRatioOf,
  NO_VALUE,
} from "@/lib/utils";
import { pageMetadata } from "@/lib/page-meta";
import { ScrollEdges } from "@/components/ui/ScrollEdges";

/**
 * Karşılaştırma — iki ile dört hisseyi yan yana okumak.
 *
 * Ürünün geri kalanı tek bir şirketi derinlemesine gösteriyor; buradaki soru
 * farklı: "bu ikisinden hangisi". O soruya cevap veren şey tek tek metrikler
 * değil, AYNI ÖLÇEKTE görülen metriklerdir — bu yüzden sayfanın omurgası bir
 * tablo ve normalize edilmiş tek bir grafik.
 *
 * Seçim URL'de yaşıyor (?semboller=NVDA,AMD), yani paylaşılabilir ve
 * sunucuda çözülüyor.
 *
 * ARALIK ARTIK İSTEMCİDE. Sayfanın geri kalanı sunucu bileşeni olarak kaldı
 * — kotasyonlar, ölçü blokları, şirket künyeleri hep burada çözülüyor.
 * Aralığa BAĞLI olan tek şey barlar ve onlar `CompareProvider` içinde
 * yaşıyor: düğmeye basınca yüzdeler anında değişiyor, sunucuya bir daha
 * gidilmiyor. Gerekçenin tamamı `components/markets/CompareLive.tsx`te.
 *
 * Aralık listesi, sembol sınırı ve adres biçimi `lib/compare.ts`te: aynı üç
 * kural sunucu sayfası, istemci denetimi ve toplu bar ucu tarafından
 * okunuyor ve üçü ayrı liste tutamaz.
 */

/** Karşılaştırmaya hazır başlangıç setleri — boş ekranı doldurur. */
const PRESETS: readonly ComparePreset[] = [
  {
    labelKey: "presetChips",
    noteKey: "presetChipsNote",
    symbols: ["NVDA", "AMD", "AVGO", "MU"],
  },
  {
    labelKey: "presetMega",
    noteKey: "presetMegaNote",
    symbols: ["AAPL", "MSFT", "GOOGL", "AMZN"],
  },
  {
    labelKey: "presetIndices",
    noteKey: "presetIndicesNote",
    symbols: ["SPY", "QQQ", "DIA", "IWM"],
  },
  /* BELLEK DÖRTLÜSÜ. Öteki üç set aynı endeksin ya da aynı büyüklüğün
     içinden seçiliyor; bu set bir TEDARİK ZİNCİRİNDEN geliyor ve ekranın
     asıl sorusuna en yakın duran örnek bu — dördü de aynı talebe (yapay
     zekâ sunucularının belleği) satıyor ama biri Kore'de, biri ABD'de
     listeli ve ikisi farklı para biriminde raporluyor. Tablonun ADR
     uyarısı da (hisse başı kâr ve 52 hafta bandı ana borsanın parasında)
     ilk kez burada gerçekten devreye giriyor. */
  {
    labelKey: "presetMemory",
    noteKey: "presetMemoryNote",
    symbols: ["MU", "SNDK", "SKHY", "MRVL"],
  },
];

export const generateMetadata = pageMetadata({
  path: "/karsilastir",
  tr: {
    title: "ABD Hisse Karşılaştırma Aracı",
    description:
      "İki ya da daha fazla ABD hissesini aynı grafikte, aynı ölçekte karşılaştır: getiri, değerleme, büyüme ve kârlılık yan yana.",
  },
  en: {
    title: "US Stock Comparison Tool",
    description:
      "Put two or more US stocks on the same chart, at the same scale: returns, valuation, growth and profitability side by side.",
  },
});

/* --------------------------------------------------------------------------
   Sağlayıcı kotasını koruyan süzgeç (20 Ekim)

   Hisse sayfası ve toplu bar ucu tanınmayan sembolü dar kapıdan geçiriyordu,
   bu sayfa hiç geçirmiyordu: `?semboller=` biçimi geçen her diziyi kabul
   ediyor ve sütun başına bir Finnhub metrik çağrısı yapıyor; Alpaca boş
   dönünce kotasyonlar da sembol başına Finnhub'a düşüyor. Uydurma dört
   sembol sayfa başına sekiz Finnhub çağrısıydı ve ücretsiz katman bütün site
   için dakikada 60. Kapı hisse sayfasınınkiyle aynı (dakikada 10, gerekçesi
   app/(app)/hisse/[symbol]/page.tsx başında); kapsam ayrı, çünkü bar ucunun
   30'luk kovası ucuz aralık isteklerini sayıyor, buradaki her geçiş pahalı.

   Metrik çağrısı tanınmayan sembolde KESİLMİYOR: tabloda henüz olmayan gerçek
   bir hisse (yeni halka arz) ölçülerini kaybederdi ve bu sayfa, hisse
   sayfasının aksine, profili tabloya yazmıyor — sembol hiç tanınan tarafa
   geçmezdi. Tavan tek başına bedeli sınırlıyor.

   Yeni küme kapısı bar ucuyla ORTAK (`lib/compare-limit.ts`) ve tanınmayan
   kümeye de, kovasından sonra uygulanıyor: sayfa aynı barları ve üstüne
   kotasyon paketini istiyor, yalnız uca konan sınır saldırıyı buraya
   taşırdı. Küratörlü çift sayfaları (`/karsilastir/[pair]`)
   kapının dışında: kümeleri sabit ve sayılı.
   -------------------------------------------------------------------------- */
const UNKNOWN_LIMIT = 10;
const WINDOW_MS = 60_000;

async function allowCompareRender(
  symbols: string[],
  range: CompareRange,
): Promise<boolean> {
  /* Ek sorgu yok: tahta aynı listeyi soruyor ve `getSymbolNames` istek
     içinde önbellekli. */
  const names = await getSymbolNames(symbols);
  /* Tanınmayan küme İKİ kapıdan geçiyor: kendi kovası, sonra ortak yeni
     küme sayacı. Yalnız kovasından geçseydi bir uydurma sembol her kümeyi
     o sayacın dışına çıkarırdı (gerekçe app/api/karsilastir/route.ts). */
  if (
    symbols.some((symbol) => !names[symbol]) &&
    !rateLimit(await requestKey("compare-page-unknown"), UNKNOWN_LIMIT, WINDOW_MS).allowed
  ) {
    return false;
  }
  return allowCompareSet(symbols, range, await requestKey("compare-new")).allowed;
}

export default async function ComparePage(props: PageProps<"/karsilastir">) {
  const search = await props.searchParams;
  const { locale, t } = await getI18n();

  const { kept: symbols, dropped } = parseCompareSymbols(search.semboller);
  const range: CompareRange = isCompareRange(search.aralik)
    ? search.aralik
    : DEFAULT_COMPARE_RANGE;
  const { currency, realAvailable } = resolveCompareCurrency(search.para);
  const allowed = symbols.length === 0 || (await allowCompareRender(symbols, range));

  return (
    <MotionExperience className={`${polish.page} ${polish.compare}`}>
      <ScrollProgress />
      {!allowed ? (
        /* Hisse sayfasının kota ekranı, aynı çıkış yoluyla: aynı adrese
           giden bağlantı — sınır dakikalık. */
        <EmptyState
          title={t.stock.throttled}
          hint={t.stock.throttledHint}
          scene="mishap"
          action={
            <Link
              href={compareHref(symbols, range, currency)}
              className="text-sm font-semibold text-primary hover:text-primary-hover"
            >
              {t.common.retry}
            </Link>
          }
        />
      ) : symbols.length === 0 ? (
        <>
          {/* ARAMA KAPAĞIN SAĞINDA (23 Eylül). Kapağın sağ yarısı boştu,
              arama kutusu ise hemen altında kendi panelinde duruyordu: bir
              başlık, bir yönerge cümlesi ve kutu — 1440'ta 148 piksel.
              Seçili hâlde aralık denetimi aynı köşede; iki hâl aynı yerde
              "burada ayarla" diyor. Hazır setler bir panel yukarı çıkıyor. */}
          <PageHeader section="/karsilastir"
            title={t.compare.title}
            subtitle={t.compare.subtitle}
            action={
              <div className="w-full sm:w-80">
                <CompareAdd
                  symbols={[]}
                  rangeParam={null}
                  defaultOpen
                  wide
                  labels={{
                    add: t.compare.addSymbol,
                    placeholder: t.compare.addPlaceholder,
                    cancel: t.common.cancel,
                    noResults: t.stock.notFound,
                    searching: t.common.loading,
                    searchFailed: t.common.error,
                  }}
                />
              </div>
            }
          />
          {/* Adresten düşen semboller SÖYLENİYOR: paylaşılan bir bağlantıda
              beşinci sembol sessizce yok oluyordu. */}
          {dropped.length > 0 && (
            <p className="text-small text-muted">{t.compare.trimmedNote}</p>
          )}
          <CompareEmpty presets={PRESETS} t={t} />
          {/* HAZIR ÇİFTLER (14 Kasım, SEO ikinci tur): yirmi küratörlü çift
              sayfası yalnız birbirine bağlıydı; dizin onları hiç
              göstermiyordu. Boş durumda hazır setlerin altında, seçim
              varken tahtanın metin yerinde (`children`). */}
          <OtherPairs pairs={COMPARE_PAIRS} joiner={t.pairs.joiner} t={t} title={t.pairs.ready} />
        </>
      ) : (
        /* BAŞLIK DA TAHTANIN İÇİNDE. Aralık denetimi sayfa başlığının sağında
           duruyor ve artık istemci durumunu okuyor: sağlayıcının ağacın
           kökünde olması gerekiyor, yani başlık da onun altında. */
        <CompareBoard
          symbols={symbols}
          range={range}
          dropped={dropped}
          currency={currency}
          realAvailable={realAvailable}
        >
          <OtherPairs pairs={COMPARE_PAIRS} joiner={t.pairs.joiner} t={t} title={t.pairs.ready} />
        </CompareBoard>
      )}

      <GuideHint
        label={t.guide.contextLabel}
        locale={locale}
        slugs={["degerleme", "cesitlendirme"]}
        className="pt-1"
      />
    </MotionExperience>
  );
}

/**
 * Adresteki `para` → görünüm. Reel TL ancak TÜFE kaynağı varsa; adreste
 * yazsa bile kaynak yoksa dolar görünümüne düşülüyor (gerekçe CompareLive →
 * CompareCurrencyControl). Çift sayfaları da aynı tahtayı çizdiği için kural
 * burada tek: iki sayfa ayrı hesaplasaydı biri reel TL'yi kaynak yokken
 * açabilirdi.
 */
export function resolveCompareCurrency(para: string | string[] | undefined): {
  currency: CurrencyMode;
  realAvailable: boolean;
} {
  const realAvailable = isEvdsConfigured();
  const currency: CurrencyMode =
    isCurrencyMode(para) && (para !== "reel" || realAvailable) ? para : "usd";
  return { currency, realAvailable };
}

/**
 * Tahtanın kendisi — DIŞA AÇIK, çünkü küratörlü çift sayfaları
 * (`/karsilastir/[pair]`) aynı ekranı çiziyor. İkinci bir kopya yazmak
 * yerine buradan okunuyor: tablo, grafik ve aralık denetimi tek yerde
 * kalıyor, bir düzeltme iki ekrana birden iniyor.
 *
 * Çift sayfasının iki farkı prop olarak geliyor: kendi başlığı (`heading`,
 * SEO için "Nvidia ve AMD" diyen bir h1) ve tablodan SONRA duran kısa
 * metin (`children`) — ekran düzeninde metin ölçü ızgarasının altında,
 * veri damgasının üstünde.
 *
 * `lead`: başlığın HEMEN ALTINDA duran künye şeridi — çift sayfasının
 * "karşı karşıya" kahramanı. Ekran düzeni kuralında ikinci sıra (künye/seçim
 * şeridi), yani grafikten önce; araç ekranı vermiyor ve orada hiçbir şey
 * değişmiyor.
 */
export async function CompareBoard({
  symbols,
  range,
  dropped,
  heading,
  lead,
  children,
  currency,
  realAvailable,
  sharePath,
}: {
  /** Paylaşılan adres. Verilmezse sembol listesinin kalıcı adresi
      (`compareHref`); hazır çiftler kendi `/karsilastir/{çift}` yolunu verir. */
  sharePath?: string;
  symbols: string[];
  range: CompareRange;
  dropped: string[];
  heading?: { title: string; subtitle: string };
  lead?: React.ReactNode;
  children?: React.ReactNode;
  currency: CurrencyMode;
  realAvailable: boolean;
}) {
  const { locale, t } = await getI18n();
  const status = await getStatus();
  const notice = feedNotice(status, locale, t);

  const [quotesResult, names, barsBySymbol, ...metricResults] =
    await Promise.all([
      getDisplayQuotes(symbols, status),
      getSymbolNames(symbols),
      getDisplayBarsMulti(symbols, range, status),
      ...symbols.map((symbol) => getKeyMetrics(symbol)),
    ]);

  // Sütunların tarihi ortak. Bir pakette farklı günlerin işlemleri
  // olabilir. Önceki seansın fiyatı güncel F/K, piyasa değeri veya
  // 52 hafta işaretçisine de taşınmaz. Fiyat ve yüzdesi birlikte elenir.
  const quotes = quotesResult.ok
    ? Object.fromEntries(Object.entries(quotesResult.data).filter(([symbol, quote]) =>
        quote.symbol === symbol && sessionPrice(quote, status, quotesResult.stale) !== null,
      ))
    : {};
  const dividendYields = await getDividendYields(
    symbols.map((symbol, i) => {
      const metrics = metricResults[i];
      return {
        symbol,
        price: quotes[symbol]?.price ?? null,
        indicatedAnnual: metrics?.ok ? metrics.data.dividendIndicatedAnnual : null,
      };
    }),
  ).catch(() => ({}) as Awaited<ReturnType<typeof getDividendYields>>);

  /* AÇILIŞ ARALIĞININ SERİLERİ SUNUCUDAN. Bunlar olmadan zincir "HTML → JS
     indir → hidrasyon → fetch → çizim" diye işlerdi ve sayfanın en büyük
     görsel öğesi gereksiz bir gidiş-dönüş kadar geç belirirdi. Aralık
     değişince istemci `/api/karsilastir`e gidiyor; ilk aralık için hiç
     çıkmıyor. */
  const initialSeries: CompareSeries[] = symbols
    .map((symbol) => {
      const bars = barsBySymbol[symbol] ?? [];
      return {
        symbol,
        closes: bars.map((bar) => bar.close),
        // İmleç kartındaki tarih için — hangi ana baktığını söylemeyen bir
        // okuma "o zaman kim öndeydi" sorusuna yarım cevap verir.
        times: bars.map((bar) => bar.time),
      };
    })
    .filter((entry) => entry.closes.length >= 2);

  /* Aralığa bağlı METİNLERİN tamamı tek nesnede: sağlayıcı bileşenden
     istemciye fonksiyon değil VERİ geçiyor. Sözlük sunucuda çözülüyor. */
  const labels: CompareLabels = {
    loading: t.common.loading,
    rangeLabel: t.compare.rangeLabel,
    ranges: Object.fromEntries(
      COMPARE_RANGES.map((key) => [key, t.chart.ranges[key]]),
    ) as CompareLabels["ranges"],
    rangeLongs: Object.fromEntries(
      COMPARE_RANGES.map((key) => [key, t.chart.rangeLabels[key]]),
    ) as CompareLabels["rangeLongs"],
    rangeAnnounce: Object.fromEntries(
      COMPARE_RANGES.map((key) => [
        key,
        t.compare.rangeAnnounce.replace("{range}", t.chart.rangeLabels[key]),
      ]),
    ) as CompareLabels["rangeAnnounce"],
    selected: t.compare.selected,
    dayShort: status.session === "closed" || status.sessionDate !== status.etDate
      ? formatEtDateCompact(status.sessionDate, locale)
      : t.compare.dayShort,
    periodColumn: t.compare.periodColumn,
    remove: t.compare.remove,
    partialPeriod: t.compare.partialPeriod,
    chartTitle: t.compare.chartTitle,
    chartHint: t.compare.chartHint,
    chartReading: t.compare.chartReading,
    chartMissing: t.compare.chartMissing,
    chartMissingHint: t.compare.chartMissingHint,
    rangeFailed: t.compare.rangeFailed,
    rangeFailedHint: t.compare.rangeFailedHint,
    retry: t.common.retry,
    periodChange: t.compare.periodChange,
    currencyLabel: t.lira.compare.currencyLabel,
    currencies: t.lira.compare.currencies,
    currencyLongs: t.lira.compare.currencyLongs,
    periodColumns: t.lira.compare.periodColumns,
    partUsd: t.lira.compare.partUsd,
    partFx: t.lira.compare.partFx,
    partTl: t.lira.compare.partTl,
    partInflation: t.lira.compare.partInflation,
    fxNote: t.lira.compare.fxNote,
    fxPathNote: t.lira.compare.fxPathNote,
    fxPathFlat: t.lira.compare.fxPathFlat,
    fxPathShort: t.lira.compare.fxPathShort,
    cpiNote: t.lira.compare.cpiNote,
    multiplyNote: t.lira.compare.multiplyNote,
    fxFailed: t.lira.compare.fxFailed,
    fxFailedHint: t.lira.compare.fxFailedHint,
  };

  /**
   * O sütundaki şirket ana borsasında DOLAR DIŞI bir para birimiyle mi
   * işlem görüyor.
   *
   * Sağlayıcının hisse başı kâr ve 52 hafta bandı alanları ana borsanın
   * parasında geliyor; fiyat ise ADR'nin doları. Tablo ikisini aynı sütunda
   * yan yana bastığı için ayrımı bilmek zorunda. Depoda 21 sembol böyle:
   * TSM (TWD), ASML (EUR), PDD/NTES (CNY), SKHY (KRW)…
   */
  const yabanciPara = (i: number) => {
    const kod = names[symbols[i]]?.currency;
    return Boolean(kod && kod !== "USD");
  };
  const yabanciSembol = symbols.filter((_, i) => yabanciPara(i));

  /* F/K TEK YERDE. Oran hem hücrede hem ölçek çubuğunda okunuyor ve ikisi
     ayrı hesaplarsa aynı satırda birbirini tutmayan bir sayı ve bir uzunluk
     çıkardı — bu depoda "aynı sayı iki yerde duruyorsa aynı kaynaktan
     gelmeli" kuralının tam karşılığı. */
  const peRatioFor = (i: number) => {
    const metrics = metricResults[i];
    const code = names[symbols[i]]?.currency;
    if (!metrics?.ok || !code) return null;
    if (code !== "USD") return metrics.data.peRatio;
    const price = quotes[symbols[i]]?.price;
    return bandFiyatiKapsiyorMu(price, metrics.data.low52, metrics.data.high52)
      ? peRatioOf(price, metrics.data.eps) : null;
  };

  /* Satırlar tek yerde tanımlı: hem geniş ekrandaki tablo hem mobildeki
     kart yığını aynı diziden besleniyor, ikisi birbirinden kayamıyor. */
  const rows: {
    /* Grup anahtarı satırın KENDİSİNDE. Önce diziyi dilimleyerek
       gruplanıyordu ve dizinin sırası değişince gruplar sessizce kaydı:
       net kâr marjı riske, beta değerlemeye düşmüştü. Anahtar satırla
       birlikte taşınırsa sıra değişse de grup doğru kalır. */
    group: "return" | "valuation" | "risk" | "company";
    /* React anahtarı ETİKETTEN AYRI: dönem getirisi satırının etiketi artık
       bir düğüm (seçili aralığı da yazan istemci bileşeni) ve bir düğüm
       anahtar olamaz. */
    key: string;
    label: React.ReactNode;
    /** Ölçünün altındaki mikro künye — cümle düzeninde. */
    caption?: string;
    value: (index: number) => React.ReactNode;
    /* ÇUBUĞUN HAM SAYISI. Sunum katmanı biçimlendirilmiş metni okuyup
       ("%52,4") geri sayıya çeviremez; ölçek satırın kendi sayısından
       kuruluyor. Gerekçesi `components/markets/CompareScale.tsx`te. */
    scale?: (index: number) => number | null;
    /** Çubuğun rengi yönü mü anlatıyor — gerekçesi `ScaleBar`ın `tone`u. */
    signal?: boolean;
  }[] = [
    {
      group: "return",
      key: "lastPrice",
      label: t.market.lastPrice,
      value: (i) => {
        const quote = quotes[symbols[i]];
        return quote ? (
          <span className="numeral font-bold text-strong">
            {formatPrice(quote.price, locale)}
          </span>
        ) : (
          NO_VALUE
        );
      },
    },
    {
      /* ROZET DEĞİL, DÜZ SAYI — hemen altındaki dönem getirisi satırıyla aynı.
         İki gerekçe üst üste geldi. Biri tutarlılık: bu bir metrik ızgarası,
         her hücresi düz bir sayı; rozet listelerin ve şeridin afordansı ve
         yan yana duran iki getiri satırı sebepsiz yere birbirinden farklı
         görünüyordu. Öteki yer: rozetin zemini, iç dolgusu ve ok işareti
         sayının etrafına 23 piksel kabuk ekliyor ve dört sembolde tablonun
         EN GENİŞ sütununu bu satır belirliyordu — 360 pikselde yatay
         kaydırmanın tek başına en büyük sebebi oydu.
         Renk tek taşıyıcı değil: `formatPercent` artı/eksi işaretini
         kendisi yazıyor, yani yön renk körlüğünde de okunuyor. */
      group: "return",
      key: "dayChange",
      label: t.compare.dayChange,
      scale: (i) => quotes[symbols[i]]?.changePct ?? null,
      signal: true,
      value: (i) => {
        const quote = quotes[symbols[i]];
        if (quote?.changePct == null) return NO_VALUE;
        return (
          <span
            className={cn(
              "numeral font-semibold",
              directionText(directionOf(quote.changePct)),
            )}
          >
            {formatPercent(quote.changePct, locale)}
          </span>
        );
      },
    },
    {
      /* SATIRIN TAMAMI İSTEMCİDE — tablonun tek aralığa bağlı satırı bu.
         Etiket seçili aralığın uzun adını da yazıyor ("Son 6 Ay"): "Dönem
         Getirisi" tek başına hangi pencereye baktığını söylemiyordu ve
         cevabı ekranın öteki ucundaki düğmedeydi. Değer, sembol şeridinde
         okunan sayıyla AYNI kaynaktan geliyor (`lib/compare.ts` →
         `periodChangePct`); iki yerde duran bir sayının iki hesaptan
         çıkması bu depoda bir kez hata olarak yaşandı. */
      group: "return",
      key: "periodChange",
      label: <ComparePeriodLabel labels={labels} />,
      value: (i) => <ComparePeriodValue symbol={symbols[i]} />,
    },
    {
      group: "valuation",
      key: "marketCap",
      label: t.market.marketCap,
      scale: (i) => liveMarketCap(names[symbols[i]], quotes[symbols[i]]?.price),
      value: (i) => {
        /* CANLI hesap — sağlayıcının `marketCap` alanı profil çekildiği anın
           fotoğrafı ve profil ~29 günde bir tazeleniyor. Aynı şirket bu
           tabloda ve /piyasalar'da iki farklı değerle görünüyordu; tablonun
           kendi fiyat satırı zaten canlı, piyasa değeri de ondan kurulmalı.
           Kural tek yerde: lib/data.ts → liveMarketCap */
        const cap = liveMarketCap(
          names[symbols[i]],
          quotes[symbols[i]]?.price,
        );
        return formatMoneyCompact(cap, locale);
      },
    },
    {
      group: "valuation",
      key: "peRatio",
      label: t.stock.peRatio,
      /* Oran, tablonun kendi fiyat satırından kuruluyor. Sağlayıcının hazır
         F/K'si geriden gelen bir fiyatla hesaplanmış oluyor; karşılaştırma
         tablosunda bu, iki şirketi farklı anların fiyatıyla yan yana koymak
         demekti. Gerekçenin tamamı `peRatioOf`'ta. */
      /* ...AMA yalnızca fiyat ve kâr AYNI PARA BİRİMİNDEYSE. ADR'de fiyat
         dolar, hisse başı kâr ana borsanın parası ve bölüm anlamsız bir sayı
         veriyordu: tabloda TSM'nin F/K'si 4,80 çıkıyor, AAPL 35,50 iken TSM
         yedi kat ucuz görünüyordu. USD dışında sağlayıcının kendi oranı
         kullanılıyor — o oran ana borsanın içinde kurulduğu için birimsiz ve
         tutarlı (TSM'de 27,87). */
      scale: (i) => peRatioFor(i),
      value: (i) => formatPrice(peRatioFor(i), locale),
    },
    {
      group: "valuation",
      key: "dividend",
      label: t.stock.dividend,
      scale: (i) => {
        return yieldNumber(dividendYields[symbols[i]] ?? null);
      },
      value: (i) => {
        /* SIFIR İLE BİLİNMİYOR AYRI ŞEY. "Temettü ödemiyor" bir bilgi,
           "veri gelmedi" bilgisizlik; ikisi de aynı tireye düşüyordu. Verim
           hisse sayfasıyla aynı hesaptan (`lib/dividends.ts`), bu tablonun
           fiyat satırındaki fiyatla (24 Aralık 2026). */
        const value = yieldNumber(dividendYields[symbols[i]] ?? null);
        if (value === null) return NO_VALUE;
        return value === 0 ? t.compare.dividendNone : formatPercentPlain(value, locale, 2);
      },
    },
    {
      group: "risk",
      key: "beta",
      label: t.stock.beta,
      scale: (i) => {
        const metrics = metricResults[i];
        return metrics?.ok ? metrics.data.beta : null;
      },
      value: (i) => {
        const metrics = metricResults[i];
        return metrics?.ok && metrics.data.beta !== null
          ? formatPrice(metrics.data.beta, locale)
          : NO_VALUE;
      },
    },
    {
      group: "risk",
      key: "range52",
      label: t.compare.range52,
      value: (i) => {
        const metrics = metricResults[i];
        if (!metrics?.ok || metrics.data.low52 === null || metrics.data.high52 === null)
          return NO_VALUE;
        /* Bant da ana borsanın parasında: ASML'de fiyat satırı "1.763,39"
           (dolar) derken bant "611,80 — 1.741,00" (euro) yazıyordu, yani
           hisse kendi 52 haftalık zirvesinin ÜSTÜNDE duruyor gibi
           görünüyordu. Kod yazılınca ikisinin farklı ölçüler olduğu
           okunuyor. */
        const kod = names[symbols[i]]?.currency;
        if (!kod || !(metrics.data.low52 > 0 && metrics.data.high52 > metrics.data.low52)) return NO_VALUE;
        if (kod === "USD" && !bandFiyatiKapsiyorMu(quotes[symbols[i]]?.price, metrics.data.low52, metrics.data.high52)) return NO_VALUE;
        /* PARA BİRİMİ YALNIZCA DOLAR DIŞINDA. Tablonun geri kalanı
           birimsiz okunuyor — "Son Fiyat" satırı da "181,44" diyor, "$"
           demiyor — ve bandın tek başına simge taşıması tutarsızdı. Simgenin
           iş gördüğü tek yer ADR satırı: orada bant ana borsanın parasında
           ve KOD yazılmazsa dolar sanılıyor. Dipnot da o hâlde basılıyor. */
        const yabanci = kod && kod !== "USD" ? kod : false;
        /* BANT KURUŞ İSTEMEZ. İki uç 64 piksellik sütuna iki satır hâlinde
           sığıyordu ("86,62" / "212,19 $" alt alta, satır 72px; öteki
           satırlar 55px — ölçüldü) ve raggedlığın tek kaynağı buydu. Kuruş
           bir ANLIK fiyatın hassasiyeti; 52 haftalık bir bandın iki ucunda
           212,19 ile 212 arasındaki fark bandın binde biri kadar. Basamak
           iki uçta da AYNI ve tavanın büyüklüğünden çıkıyor: üç haneli
           bantta kuruş yok, tek haneli bir hissede iki hane duruyor. */
        const basamak =
          metrics.data.high52 >= 100 ? 0 : metrics.data.high52 >= 10 ? 1 : 2;
        const opts = { currency: yabanci, digits: basamak } as const;
        /* İŞARETÇİ YALNIZCA AYNI PARA BİRİMİNDE — gerekçesi
           `RangeTrack`in başında: ADR'de fiyat dolar, bant ana borsanın
           parası ve işaretçi bandın dışına düşer. */
        const fiyat = yabanciPara(i) ? null : quotes[symbols[i]]?.price;
        const bant = metrics.data.high52 - metrics.data.low52;
        const yer =
          typeof fiyat === "number" && bant > 0
            ? (fiyat - metrics.data.low52) / bant
            : null;
        /* PARA BİRİMİ BİR KEZ: simge tek bir aralığın iki ucunda iki kez
           yazılmasına gerek olmadığı için yalnızca üst sınırda duruyor
           (yabancı borsa kodu da orada görünüyor).

           Bir dönem iki sınır arasında bir tire vardı ve satır atlaması onun
           iki yanındaki boşluklardan geliyordu: 360 pikselde hücre
           "164,07 $" / "—" / "236,54 $" diye ÜÇ satıra bölünüyor, ortadaki
           satırda tek başına bir tire kalıyordu. Tire bağlantısız boşlukla
           alt sınıra yapıştırıldı ve hücre iki satıra indi — ölçüldü, hâlâ
           iki satırdı (60px; öteki satırlar 41px). Tirenin işini artık ray
           yapıyor ve iki sınır rayın iki UCUNDA duruyor: hücre tek satıra
           indi ve "fiyat bandın neresinde" sorusu okunmadan cevaplanıyor. */
        return (
          /* İKİ SAYI DEĞİL, BİR KONUM. Uçlar rayın iki ucunda duruyor ve
             aralarındaki tire kalktı: tirenin işini artık rayın kendisi
             yapıyor. */
          <span className="flex flex-col items-stretch">
            <RangeTrack position={yer} />
            {/* UÇLAR BİR TIK İÇERİDE. Ray hücrenin tamamına yayılıyor ama
                uçtaki sayılar hücre kenarına yapışınca komşu sütunun sayısı
                8 piksel öteye düşüyor ve ikisi tek bir sayı gibi okunuyordu
                ("212 76"). Girinti rayı kısaltmıyor, yalnızca sayıları
                ayırıyor. */}
            <span className="numeral mt-1 ml-auto flex w-full max-w-[128px] items-baseline justify-between gap-1.5 px-0.5 text-nano text-muted">
              <span>
                {formatPrice(metrics.data.low52, locale, { digits: basamak })}
              </span>
              <span>{formatPrice(metrics.data.high52, locale, opts)}</span>
            </span>
          </span>
        );
      },
    },
    {
      /* AYNI İSTEKTEN GELİYOR: `getKeyMetrics` bu alanı zaten döndürüyordu
         (`netProfitMarginTTM`) ve sunum katmanı onu atıyordu. Değerleme
         karşılaştırmasında F/K'nin yanında duracak ölçü bu. */
      group: "valuation",
      key: "netMargin",
      label: t.compare.netMargin,
      caption: t.analysis.trailing12m,
      scale: (i) => {
        const metrics = metricResults[i];
        return metrics?.ok ? metrics.data.netMarginPct : null;
      },
      value: (i) => {
        const metrics = metricResults[i];
        return metrics?.ok && metrics.data.netMarginPct !== null
          ? formatPercentPlain(metrics.data.netMarginPct, locale, 1)
          : NO_VALUE;
      },
    },
    {
      /* SEKTÖR GICS'TEN. Sağlayıcının serbest metni aynı şirkete iki ekranda
         iki farklı ad veriyordu; `/sirketler` GICS'i tercih ediyor, bu ekran
         tek kalmıştı. Alan aynı sorgudan geliyor, ek gidiş-dönüş yok. */
      group: "company",
      key: "sector",
      label: t.compare.sector,
      value: (i) => sectorLabel(names[symbols[i]]?.sector, locale) ?? NO_VALUE,
    },
    {
      group: "company",
      key: "industry",
      label: t.stock.industry,
      value: (i) =>
        industryLabel(names[symbols[i]]?.industry, locale) ?? NO_VALUE,
    },
  ];

  /* SATIRLAR ÜÇ ÖBEKTE. On iki satır düz bir liste hâlinde akıyordu ve
     okuyucu "getiri mi bakıyorum, değerleme mi" diye ayırt edemiyordu.
     Öbek başlığı bir kutu değil, bir ton basamağı ve tek hairline —
     kart içinde ikinci kutu yok. */
  const groups = (
    [
      ["return", t.compare.groupReturn],
      ["valuation", t.compare.groupValuation],
      ["risk", t.compare.groupRisk],
      ["company", t.compare.groupCompany],
    ] as const
  )
    .map(([key, label]) => ({
      key,
      label,
      rows: rows.filter((row) => row.group === key),
    }))
    .filter((group) => group.rows.length > 0);

  /* ÖLÇEKLER SATIR BAŞINA BİR KEZ. Oran satırdaki en büyük değere göre
     kuruluyor, yani hücre kendi başına hesaplayamaz — dört sütunun da
     sayısını görmesi gerekiyor. Anahtar satırın `key`i: dizinin sırası
     değişse de ölçek satırıyla birlikte taşınıyor (grup anahtarında aynı
     tuzak bir kez yaşandı). */
  const olcekler = Object.fromEntries(
    rows
      .filter((row) => row.scale)
      .map((row) => [
        row.key,
        scaleRatios(symbols.map((_, i) => row.scale!(i))),
      ]),
  ) as Record<string, ReturnType<typeof scaleRatios> | undefined>;

  /* Ölçü bloğu çöken semboller — beş satır birden sessizce tireye
     düşüyordu. */
  const olcusuz = symbols.filter((_, i) => !metricResults[i]?.ok);
  /* Hiçbir kaynaktan veri gelmeyen sembol: `?semboller=ZZZZ` doğrulamayı
     geçiyor ve sütun baştan sona tire doluyordu. */
  const bilinmeyen = symbols.filter(
    (sym) =>
      !names[sym] && !quotes[sym] && (barsBySymbol[sym]?.length ?? 0) === 0,
  );

  return (
    <CompareProvider
      /* SEMBOL LİSTESİ DEĞİŞİNCE SAĞLAYICI YENİDEN KURULUYOR. Sembol
         eklemek/çıkarmak gerçek bir gezinme ve sunucu yeni listenin
         serilerini zaten gönderiyor; `key` olmasaydı React aynı örneği
         korur, tembel `useState` başlatıcıları yeniden koşmaz ve ekran
         elindeki veriyi bırakıp aynı şeyi bir de istemciden isterdi. */
      key={symbols.join(",")}
      symbols={symbols}
      initialRange={range}
      initialSeries={initialSeries}
      initialCurrency={currency}
      realAvailable={realAvailable}
      currencyAnnounce={
        Object.fromEntries(
          CURRENCY_MODES.map((mode) => [
            mode,
            t.lira.compare.currencyAnnounce.replace("{currency}", t.lira.compare.currencies[mode]),
          ]),
        ) as Record<CurrencyMode, string>
      }
      locale={locale}
      announce={labels.rangeAnnounce}
    >
      {/* ARALIK DENETİMİ SAYFANIN DENETİMİ. Grafik panelinin başlığındaydı
          ve orada yalnızca grafiği yönetiyormuş gibi duruyordu; oysa şeritteki
          ve tablodaki dönem getirisi de bu aralıktan çıkıyor. Dar ekranda
          altı düğme sığmazsa ray bölünmek yerine kayıyor.
          Etiketler artık sözlükten: düğmelerin içine ham anahtar
          basılıyordu ve Türkçe ekranda "1M · 3M · 6M · YTD" yazıyordu, oysa
          hisse sayfasının aynı denetimi yıllardır "1A · 3A · 6A · YBB"
          diyor — aynı ürün, iki dil. */}
      <PageHeader section="/karsilastir"
        title={heading?.title ?? t.compare.title}
        subtitle={heading?.subtitle ?? t.compare.subtitle}
        /* PAYLAŞ (30 Eylül). Adres sunucudan: semboller ve para birimi
           kalıcı adreste. Aralık istemcide değişiyor (sunucuya gidilmiyor),
           o yüzden paylaşılan bağlantı sayfanın AÇILDIĞI aralığı taşır.
           10 Kasım: Paylaş, başlık kartı ile ilk panel arasında tek başına
           bir satırdı (1440'ta satırın 1.260 pikseli boş; başlıktan ilk
           panele 60 piksel, öteki ekranlarda 24). Artık denetimlerin
           yanında, aralık rayının solunda; paneller arası boşluk ortak
           ölçüde (`--page-section-gap`). */
        action={
          <div className="flex min-w-0 items-center justify-end gap-x-2 gap-y-1 max-sm:w-full max-sm:justify-between">
            {symbols.length > 0 && (
              <PageShare
                compactOnMobile
                align="right"
                path={sharePath ?? compareHref(symbols, range, currency)}
                title={heading?.title ?? `${symbols.join(" · ")} · ${t.compare.title}`}
                locale={locale}
                t={t}
                className="max-sm:order-last"
              />
            )}
            {/* Telefonda ray kendi içinde kayar (ScrollEdges), Paylaş sağında
                aynı satırda kalır; sarmalayıcı rayın daralmasına izin verir. */}
            <div className="min-w-0">
              <CompareRangeControl labels={labels} />
            </div>
          </div>
        }
      />

      {lead}
      {notice && <p className="text-small text-muted">{notice}</p>}

      {/* Adresten düşen semboller SÖYLENİYOR: paylaşılan bir bağlantıda
          beşinci sembol sessizce yok oluyordu. */}
      {dropped.length > 0 && (
        <p className="text-small text-muted">{t.compare.trimmedNote}</p>
      )}

      {/* ---- Normalize grafik ----
           GRAFİK ÜSTTE, ŞERİT ALTINDA. Şerit önce geliyordu ve ekranın ana
           görseli (aynı ölçeğe normalize edilmiş eğri) ilk ekranın dışına
           düşüyordu — ölçüldü: 1440px'te ilk sayı y629, 390px'te y754.
           Ekran düzeni kuralı da bunu söylüyor: künye/seçim şeridi ana
           görselin ÖNÜNDE değil, ana görsel ikinci sırada olmalı — burada
           şerit aynı zamanda grafiğin renk anahtarı, yani altında durması
           okumayı da doğruluyor. */}
      <CompareChartPanel labels={labels} />

      {/* ---- Sembol şeridi ----
           Gerekçesi `components/markets/CompareLive.tsx`te: renk anahtarı,
           şirket adı ve ARALIĞIN SÜRDÜĞÜ yüzde burada. */}
      <CompareStrip
        rows={symbols.map((symbol) => ({
          symbol,
          name: names[symbol]?.name ?? null,
          logoUrl: names[symbol]?.logoUrl ?? null,
          changePct: quotes[symbol]?.changePct ?? null,
        }))}
        labels={labels}
        /* Dörtte ekleme koltuğu yok ve neden olmadığı başlığın yanında
           yazıyor: bir dönem ekleme çipi sessizce kayboluyordu. */
        note={symbols.length >= MAX_COMPARE_SYMBOLS ? t.compare.fullHint : undefined}
      >
        {symbols.length < MAX_COMPARE_SYMBOLS ? (
          /* EKLEME YOLU EKRANIN İÇİNDE, BOŞ KOLTUKTA. Burada yalnızca "bir
             hisse sayfasından Karşılaştır'a bas" yazan bir cümle vardı:
             dörtten üçe düşen kullanıcı dördüncüyü geri koyamıyordu. */
          <>
            <CompareAdd
              symbols={symbols}
              rangeParam={range === DEFAULT_COMPARE_RANGE ? null : range}
              labels={{
                add: t.compare.addSymbol,
                placeholder: t.compare.addPlaceholder,
                cancel: t.common.cancel,
                noResults: t.stock.notFound,
                searching: t.common.loading,
                searchFailed: t.common.error,
              }}
            />
            <span className="text-small leading-relaxed text-muted">
              {/* Tek seri kendi başlangıcına normalize edilmiş tek bir
                  çizgi; ekran bunu söylemeden okuyucuyu bekletiyordu. */}
              {symbols.length === 1 ? t.compare.secondSymbolHint : t.compare.seatHint}
            </span>
          </>
        ) : null}
      </CompareStrip>


      {/* ---- Metrik tablosu ----
           ETİKET SÜTUNU SABİT. 390 pikselde panel ~352 piksel, etiket 104,
           kalan 248 piksel dört sütuna bölünüyor — kaydırma kaçınılmaz. Ama
           kaydırırken etiket de kayıp gidiyordu ve okuyucu "bu satır neydi"
           diye başa dönmek zorunda kalıyordu. Zemin `--panel-fixed`, çünkü
           `--surface-solid` koyu temada saydam ve altından kayan sayılar
           etiketin içinden okunuyordu.
           Kap klavyeyle odaklanabilir (WCAG 2.1.1) ve `scroll-x-hint`
           "devamı var" işaretini geri getiriyor — deponun dört yerdeki
           yerleşik kalıbı. */}
      <Panel>
        {/* BAŞLIK HER PANELDE. Şerit ve grafik birer h2 taşıyor, tablo
            taşımıyordu: ekran "Dönem Getirisi" grafiğinden sonra doğrudan
            bir sütun başlığı satırına ("METRİK NVDA AMD…") giriyordu ve
            tablonun nereden başladığı yalnızca çizgiden anlaşılıyordu.
            Aynı ekranda üç panel, üç aynı başlık kalıbı. */}
        <PanelHeader title={t.compare.tableTitle} />
        <ScrollEdges
          className="scroll-x-hint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--line-focus)"
          tabIndex={0}
          role="region"
          aria-label={t.compare.tableRegion}
        >
          {/* SAĞ BOŞLUK SARMALAYICIDA, HÜCREDE DEĞİL. Son sütunun sayısı
              panelin kenarına 4 piksel kala bitiyordu; panelin öteki
              içerikleri (künyeler, şirket listesi) 16 piksel girintili ve
              tablo tek başına kenardan taşıyor gibi duruyordu. Boşluğu son
              hücreye dolgu olarak vermek o sütunu ÖTEKİLERDEN DAR yapıyor;
              sarmalayıcıya verilince tablonun tamamı daralıyor ve dört
              sütun eşit kalıyor.
              `table-fixed`: eşit sütun İSTENİYOR. Otomatik yerleşim sütunu
              içeriğine göre geriyordu ve dört sütun 390 pikselde
              72/75/79/87 çıkıyordu (ölçüldü) — aynı satırdaki dört sayı
              farklı hatlarda bitiyordu. */}
          {/* Etiket sütunu telefonda da panel iç payında (29 Kasım, Görsel Tur 9;
              "hepsi aynı padding'le"): sol dolgu 10 → 16, metin 29 → 35
              (390); sütun 104'te kaldı, sığma hesabı değişmedi. */}
          {/* ETİKET ÜSTTE, DEĞERLER ALTTA (19 Aralık 2026, Mobil Tur 2; arayuz.md
              "tablo telefonda yatay kaymaz", ek brif "etiket iki satıra sarıyorsa
              düzen yanlıştır"). 640'ın altında 104 piksellik etiket sütunu
              "Günlük / Değişim", "Piyasa / Değeri", "Net Kâr Marjı / Son 12 Ay"
              diye iki-üç satıra sarıyordu ve dört sembolde 360'ta tablo 30
              piksel kayıyordu. Telefonda etiket kendi satırında tam genişlikte,
              değerler altında sembol sütunlarına yayılıyor; etiket sütunu yok,
              sütun başına ~80 piksel. 640 ve üstü değişmedi. */}
          <div className="w-full px-4 sm:pl-0 sm:pr-5">
          <table
            className="w-full table-fixed text-sm"
            /* TABAN GENİŞLİK: `table-fixed` tek başına taşmayı ÇÖZMÜYOR,
               saklıyor. Sabit yerleşimde tablo her zaman kabı kadar geniş
               olduğu için 320 pikselde sütun 41 piksele iniyor ve
               "4,43 T $" gibi bölünemez bir değer hücresinden taşıp komşu
               sayının üstüne biniyordu — kaydırma yerine ÇAKIŞMA. Taban
               genişlik verilince tablo kabından geniş kalabiliyor ve
               kaydırma geri geliyor: "devamı var" işareti bunun için duruyor.
               TELEFONDA ETİKET SÜTUNU YOK (19 Aralık 2026, Mobil Tur 2):
               etiket her satırın üstünde kendi satırında, taban genişlik
               yalnız sayı sütunları (`symbols.length * 58`); 4 sembolde 360'ta
               kayma 0. Geniş ekranda: etiket sütunu 104, bir sayı sütununun
               sığdığı en dar ölçü 58 (12 puntoda "+ %39,35" 46 piksel +
               8 dolgu + 4 ayrım). 390 pikselde dört sembolde toplam tam
               336 ve kaba tam oturuyor; 360'ta 30, 320'de 70 piksel
               kayıyor. */
            style={{ minWidth: `${symbols.length * 58}px` }}
          >
            <thead>
              <tr className="border-b border-line-soft text-left text-nano text-muted">
                <th
                  scope="col"
                  /* SABİTLİK YALNIZCA KAYAN GENİŞLİKLERDE. Tablo artık
                     390 pikselden itibaren kabına sığıyor; kaydırma
                     yalnızca 360 ve altında kalıyor. Sabit sütunun kendi
                     zemini (`--panel-fixed`) geniş ekranda panelin
                     zemininden bir ton ayrı duruyor ve tablonun solunda
                     sebepsiz bir şerit bırakıyordu. */
                  className="w-0 overflow-hidden p-0 font-normal sm:w-[168px] sm:px-4 sm:py-2.5 md:px-5"
                >
                  <span className="sr-only sm:not-sr-only">{t.compare.metric}</span>
                </th>
                {symbols.map((symbol) => (
                  <th
                    key={symbol}
                    scope="col"
                    className="px-1 py-2.5 text-right sm:px-2.5 md:px-4"
                  >
                    <span className="numeral block text-tiny font-bold tracking-normal text-strong">
                      {symbol}
                    </span>
                    {names[symbol]?.name && (
                      /* `ml-auto`: blok kutusu `max-w` ile daraldığı için
                         `text-right` onu sağa yaslamıyor — hücrede sola
                         kayıp sembolün altından çıkıyordu.
                         ŞİRKET ADI DAR EKRANDA BAŞLIKTA YOK. Tablo dört
                         sembolde 531 piksel istiyordu ve 360 pikselde kaba
                         322 piksel kalıyor: yatay kaydırma kaçınılmazdı.
                         Genişliği isteyen sayılar değil ADLARDI —
                         "Advanced Micro Devices Inc" tek başına 153
                         piksellik bir sütun açıyordu, oysa aynı ad hemen
                         yukarıdaki şeritte her sembolün yanında duruyor.
                         Adlar inince dört sütun kaydırmasız sığıyor. */
                      <span className="ml-auto hidden max-w-[9rem] truncate text-nano font-normal normal-case tracking-normal text-muted sm:block">
                        {names[symbol].name}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {groups.map((group) => (
                <Fragment key={group.label}>
                  {/* ŞİRKET GRUBU DAR EKRANDA TABLODAN İNİYOR (aşağıdaki
                      künyeye). Sektör ve alt sektör sayı değil, birer AD:
                      sütunlar arasında karşılaştırılmıyor, şirket şirket
                      okunuyor. Dört sütuna bölününce her birine ~50 piksel
                      düşüyor ve "Bilgi Teknolojileri" kelime ortasından
                      kırılıyordu ("Teknolojil / eri"). Geniş ekranda yer var,
                      orada tablodaki yerinde duruyor. */}
                  <tr className={cn(group.key === "company" && "hidden sm:table-row")}>
                    <th
                      scope="colgroup"
                      colSpan={symbols.length + 1}
                      className="bg-surface px-0 py-1.5 text-left sm:px-4 md:px-5"
                    >
                      <span className="plate sticky left-0 text-nano">
                        {group.label}
                      </span>
                    </th>
                  </tr>
                  {group.rows.map((row) => (
                    <Fragment key={row.key}>
                    <tr className={cn("border-b-0 sm:hidden", group.key === "company" && "hidden")} aria-hidden>
                      <td colSpan={symbols.length + 1} className="pt-3 pb-0 text-left text-small text-muted">
                        {row.label}
                        {row.caption && <span className="text-muted"> · {row.caption}</span>}
                      </td>
                    </tr>
                    <tr
                      className={cn(
                        group.key === "company" && "hidden sm:table-row",
                      )}
                    >
                      <th
                        scope="row"
                        className="w-0 overflow-hidden p-0 text-left text-small font-normal text-muted sm:w-auto sm:px-4 sm:py-2.5 md:px-5"
                      >
                        <span className="sr-only sm:not-sr-only">
                          {row.label}
                          {row.caption && (
                            <span className="block text-nano leading-tight text-muted">
                              {row.caption}
                            </span>
                          )}
                        </span>
                      </th>
                      {symbols.map((symbol, index) => (
                        <td
                          key={symbol}
                          /* DAR EKRANDA DOLGU 4 PİKSEL. Dört sembolde tablo
                             360 pikselde 437 piksel istiyordu ve kabına 322
                             kalıyor. Dolgu sütun başına 20 piksel yiyordu —
                             beş sütunda 100 piksel, yani taşmanın yaklaşık
                             yarısı. Nefes payı iki basamakta geri geliyor:
                             tam `sm`de (640px) şirket satırları da tabloya
                             döndüğü için eski dolguya bir anda çıkmak beş
                             piksellik bir kaydırma bırakıyordu. */
                          /* PUNTO DAR EKRANDA 12. Sütun 390 pikselde 58
                             piksel ve iş gören en geniş değer sekiz glif:
                             "+ %39,35" 13 puntoda 50 piksel istiyor, hücre
                             içi de tam 50 — dört sütunun sayıları
                             birbirine değiyordu (ölçüldü). Bir punto aşağısı
                             46 piksel: aradaki dört piksel sütunları ayıran
                             boşluk. 640'tan sonra yer var, orada 13'e
                             dönüyor. */
                          className="px-1 py-2.5 text-right text-small text-body sm:px-2.5 sm:text-base md:px-4"
                        >
                          {row.value(index)}
                          {olcekler[row.key]?.ratios[index] != null && (
                            <ScaleBar
                              ratio={olcekler[row.key]!.ratios[index]!}
                              signed={olcekler[row.key]!.signed}
                              tone={row.signal ? "signal" : "neutral"}
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                    </Fragment>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
          </div>
        </ScrollEdges>

        {/* ---- Şirket künyesi — YALNIZCA DAR EKRANDA ----
             Tablodan inen sektör ve alt sektör satırlarının karşılığı.
             Dört sütuna bölünmüş bir metin ızgarası yerine şirket şirket
             okunan tek satırlık künyeler: kelime ortadan kırılmıyor, renk
             anahtarı grafikle aynı ve satır tablonun genişliğiyle
             yarışmıyor. */}
        <div className="border-t border-line sm:hidden">
          <p className="plate px-4 pb-1 pt-3 text-nano">
            {t.compare.groupCompany}
          </p>
          <ul className="pb-3">
            {symbols.map((symbol) => {
              const sektor = sectorLabel(names[symbol]?.sector, locale);
              const sanayi = industryLabel(names[symbol]?.industry, locale);
              return (
                <li
                  key={symbol}
                  className="flex items-baseline gap-2 px-4 py-1"
                >
                  <span
                    aria-hidden
                    className="h-3 w-[3px] shrink-0 translate-y-[2px] rounded-full"
                    style={{ background: seriesColorOf(symbols, symbol) }}
                  />
                  <span className="numeral shrink-0 text-tiny font-bold text-strong">
                    {symbol}
                  </span>
                  <span className="min-w-0 flex-1 text-tiny leading-snug text-muted">
                    {[sektor, sanayi].filter(Boolean).join(" · ") || NO_VALUE}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Eksik veri SESSİZ KALMIYOR. Üç ayrı hâl, üç ayrı cümle; hepsi
            aynı hairline künye kalıbında, yeni kutu açmadan. */}
        {bilinmeyen.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-small text-muted sm:px-5">
            {t.compare.unknownSymbols.replace("{symbols}", bilinmeyen.join(", "))}
          </p>
        )}
        {olcusuz.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-small text-muted sm:px-5">
            {t.compare.metricsUnavailable.replace(
              "{symbols}",
              olcusuz.join(", "),
            )}
          </p>
        )}
        {!quotesResult.ok && (
          <p className="border-t border-line px-4 py-3 text-small text-muted sm:px-5">
            {t.compare.quotesUnavailable}
          </p>
        )}
        {/* USD dışı sembol varsa sebebi tablonun altında yazıyor — yoksa
            okuyucu dolar fiyatıyla ana borsa bandını yan yana koyup birini
            yanlış okuyor. */}
        {yabanciSembol.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-small text-muted sm:px-5">
            {t.compare.homeCurrencyNote
              .replace("{symbols}", yabanciSembol.join(", "))
              .replace(
                "{codes}",
                [
                  ...new Set(
                    yabanciSembol.map((sym) => names[sym]?.currency ?? "?"),
                  ),
                ].join(", "),
              )}
          </p>
        )}
      </Panel>

      {/* ---- Claude Karşılaştırma Notu (18 Ekim) ----
           ÖLÇÜ TABLOSUNDAN SONRA: ekran düzeninde metin ölçü ızgarasının
           altında (CLAUDE.md "Ekran düzeni" 5) ve şerit grafiğin renk
           anahtarı olarak grafiğe yapışık kalmak zorunda. Not seçili aralığı
           sağlayıcıdan okur (istemci), aralık değişince yeniden istenir;
           gerekçe components/markets/CompareNoteCard.tsx. Çift sayfasının
           kendi metni (`children`) notun altında. */}
      <CompareNoteCard labels={t.compare.note} rangeLongs={labels.rangeLongs} />

      {children}

      {quotesResult.ok && (
        <DataStamp className="px-(--panel-inset)"
          labels={t.data}
          source={quotesResult.source}
          at={quotesResult.fetchedAt}
          stale={quotesResult.stale}
          locale={locale}
        />
      )}
    </CompareProvider>
  );
}
