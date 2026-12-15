import { OpeningScene } from "@/components/brand/OpeningScene";
import { LocaleLink } from "@/components/layout/LocaleLink";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { sessionPrice } from "@/lib/market-cap";
import { PageShare } from "@/components/article/PageShare";
import { HeroAccent } from "@/components/motion/HeroAccent";
import { QueryTransition } from "@/components/layout/QueryTransition";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { SectionMasthead } from "@/components/motion/SectionMasthead";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import styles from "@/components/markets/MarketExperience.module.css";
import { CommodityBoard, SectorPerformance, parseSectorSort } from "@/components/markets/EtfBoards";
import { SentimentPulse } from "@/components/markets/SentimentPulse";
import boardStyles from "@/components/markets/MarketBoards.module.css";
import { IndexHeat } from "@/components/markets/IndexHeat";
import { BreadthPanel } from "@/components/markets/IndexSelection";
import overview from "@/components/markets/MarketsOverview.module.css";
import table from "@/components/markets/BoardTable.module.css";
import { MembersTable } from "@/components/markets/MembersTable";
import { MoverPanel } from "@/components/markets/MoverPanel";
import {
  FOLD_ROWS,
  HEAT_MAX,
  INDEX_TABS,
  PAGE_STEP,
  SORT_KEYS,
  type Row,
  type SortDir,
  type SortKey,
  type TabKey,
} from "@/components/markets/index-shared";
import { IndexCover, IndexCoverSkeleton, type CoverIndex } from "@/components/markets/IndexCard";
import { indexSessionPoints } from "@/components/markets/index-series";
import { fundSessionLabels } from "@/components/markets/fund-session";
import { indexMovers } from "@/components/markets/index-movers";
import { median, sameSessionMoves, themePhase } from "@/lib/theme-stats";
import { themeRow } from "@/lib/themes-data";
import { GuideHint } from "@/components/article/GuideHint";
import { CompanyCards } from "@/components/ui/CompanyCards";
import type { CompanyCardExtra } from "@/lib/company-card";
import {
  DataStamp,
  Panel,
  Skeleton,
} from "@/components/ui/primitives";
import { getStatus, getSymbolNames, liveMarketCap } from "@/lib/data";
import { getI18n, type Dictionary, type Locale } from "@/lib/i18n";
import { getDisplayBarsMulti, getDisplayQuotes, getTableWeek } from "@/lib/providers";
import { quoteBasis, type MarketStatus } from "@/lib/market-hours";
import { sessionDomain } from "@/components/today/index-feed";
import { phaseCaption } from "@/components/today/phase-caption";
import type { Bar, Quote } from "@/lib/providers/types";
import { INDEX_STRIP } from "@/db/seed/symbols";
import {
  cn,
  formatCompact,
  formatEtDateCompact,
  formatPercentPlain,
  staleMark,
} from "@/lib/utils";

import {
  MARKETS_PATH,
  indexPageCopy,
  indexPagePath,
  indexSummary,
  type IndexPage,
} from "@/lib/index-pages";

/**
 * Piyasalar — nabız ekranı.
 *
 * PAYLAŞILAN GÖRÜNÜM (14 Kasım 2026, SEO denetimi ikinci tur). Gövde
 * `app/(app)/piyasalar/page.tsx`teydi; üç endeksin kendi adresi
 * (`/piyasalar/[endeks]`) aynı ekranın O endeksle açılmış hâli olduğu için
 * buraya çıktı. Kök sayfa `index` vermez (varsayılan sekme, "Piyasalar"
 * başlığı); endeks sayfası verir: sekme adresten gelir, `h1` endeksin adı
 * ("S&P 500 Hisseleri"), açıklama satırı sunucuda hesaplanan özet
 * (`IndexSummary`). Sekme artık SORGUDA değil YOLDA: çipler ve kapak
 * kartları `indexPagePath`e gider, sıralama/derinlik/sektör parametreleri
 * bulunulan yolda kalır. Künye (başlık, canonical) sayfa dosyalarında.
 *
 * Üstte dört endeksin kartı (proxy ETF fiyatı + gün içi eğrisi; 14 Kasım
 * 2026'dan beri Russell 2000 dahil), altında seçim şeridi (medyan, günlük
 * değişim dağılımı, yükselenlerin payı). Seçilen endeks için gün
 * içi genişlik (kaç hisse artıda), en çok hareket edenler ve tam bileşen
 * listesi gösterilir. Üyelik statik, kotasyonlar canlı; hesaplanan her sayı
 * elimizdeki fiyatlardan türer — tahmin yok.
 *
 * 28 KASIM 2026 (görsel tur 3; sahibinin sözü: "bazı ekranlarda çok bilgi
 * yoğunluğu var, kullanımı zorlaştırıyor… tekrar eden şeylerden
 * uzaklaşalım"). Sıra: kapak (seçili endeks kahraman, öteki üçü sessiz) →
 * solda genişlik paneli (seçici + tek yarım daire ölçer + medyan), sağda
 * artan/düşen logo karoları → ısı haritası (açık kademeler) → bileşen
 * tablosu (ilk 10 satır + katlama) → nabız, sektör, emtia. Sayfa 1440'ta
 * 7.332 → 4.386 piksel; ölçüm components/markets/MarketsOverview.module.css.
 */


/** ABD Hazine tahvili serileri — FRED sabit vadeli getiriler. */
/**
 * Endeks üyelerinin kotasyonu.
 *
 * PAKETLEME BURADA DEĞİL SAĞLAYICI KATMANINDA. Burada elle 100'erlik
 * paketlere bölünüyordu; oysa `alpaca.getSnapshots` zaten 200'lük paketlerle
 * çalışıyor. S&P 500 için sonuç 5 Alpaca isteği ve 5 ayrı veritabanı
 * yazmasıydı — tek çağrıda 3 istek ve tek toplu yazma oluyor
 * (QUOTE_WRITE_BATCH = 500). Bölmek üstelik zararlıydı: paket sınırı
 * sağlayıcının kendi sınırıyla hizalı değil, yani her iki katman da
 * bölünce paketler ufalıyordu.
 */
/**
 * KAYNAK VE TAZELİK DE TAŞINIYOR.
 *
 * Bu sarmalayıcı bir dönem sağlayıcı sonucundan yalnızca `data` ve
 * `fetchedAt` alıyor, `source` ile `stale` alanlarını düşürüyordu; damga da
 * kaynağı elden "alpaca" diye yazıyordu. Sonuç: Alpaca'ya ulaşılamadığında
 * `getDisplayQuotes` son çare olarak `quotes_cache`ten okuyor ve o satırlar saatler
 * — hafta sonuna denk gelirse günler — öncesine ait olabiliyorken ekranda
 * "Alpaca · SIP · 12:40 güncellendi · 15 dk gecikmeli" yazıyordu. Üç bilgi
 * birden yanlıştı: kaynak, gecikme iddiası ve güncellik uyarısının hiç
 * görünmemesi.
 *
 * Bu ekranda önbelleğe düşmek kenar bir durum da değil: Finnhub yedeği
 * yalnızca sekiz sembole kadar deneniyor (lib/providers/index.ts) ve endeks
 * bileşenleri her zaman 30-500 sembol soruyor, yani Alpaca düştüğünde tek
 * yedek önbellek. İkiz ekran (/sirketler) bunu zaten doğru yapıyordu.
 */
async function quotesFor(
  symbols: string[],
  status: MarketStatus,
): Promise<{
  quotes: Record<string, Quote>;
  stampAt: Date | null;
  source: string | null;
  stale: boolean;
}> {
  const result = await getDisplayQuotes(symbols, status);
  if (!result.ok) {
    return { quotes: {}, stampAt: null, source: null, stale: false };
  }
  return {
    quotes: result.data,
    stampAt: result.fetchedAt ?? null,
    source: result.source,
    stale: Boolean(result.stale),
  };
}

export async function MarketsScreen({
  search,
  index,
}: {
  search: Awaited<PageProps<"/piyasalar">["searchParams"]>;
  /** Endeks sayfası (`/piyasalar/[endeks]`); kökte yok. */
  index?: IndexPage;
}) {
  /* Varsayılan sekme dizinin BAŞI: sabit "dow" yazmak, sırayı değiştirdiğimiz
     an ilk çipin seçili olmadığı bir açılış üretiyordu — çubuk hatalı görünür.
     14 Kasım: sekme sorgudan (`?endeks=`) değil yoldan; eski sorgu adresini
     kök sayfa 308 ile yeni yola çevirir (lib/index-pages.ts). */
  const tab: TabKey = index?.key ?? INDEX_TABS[0].key;
  /* Sıralama, derinlik ve sektör bağlantılarının kökü: bulunulan sayfa. */
  const basePath = index ? indexPagePath(index.key) : MARKETS_PATH;
  const sort: SortKey = SORT_KEYS.includes(search.sirala as SortKey)
    ? (search.sirala as SortKey)
    : "degisim";
  const dir: SortDir = search.yon === "asc" ? "asc" : "desc";
  const requested = Number(
    typeof search.adet === "string" ? search.adet : PAGE_STEP,
  );
  const limit =
    Number.isFinite(requested) && requested > 0
      ? Math.ceil(requested / PAGE_STEP) * PAGE_STEP
      : PAGE_STEP;

  const { locale, t } = await getI18n();
  const active = INDEX_TABS.find((entry) => entry.key === tab)!;
  const sectorSort = parseSectorSort(search.sektor, search.sektorYon);
  /* Sektör sıralaması endeks bölümünün parametrelerini KORUYOR: okuyucu
     S&P 500 sekmesinde 120 satıra inmişken sektör başlığına basınca endeks
     tablosu başa dönmemeli. Adres yalnızca bilinen anahtarlardan kuruluyor;
     tanınmayan parametre taşınmıyor. */
  const sectorHref = (params: { sektor: string; sektorYon: string }) => {
    const query = new URLSearchParams();
    if (typeof search.sirala === "string") query.set("sirala", sort);
    if (typeof search.yon === "string") query.set("yon", dir);
    if (typeof search.adet === "string") query.set("adet", String(limit));
    query.set("sektor", params.sektor);
    query.set("sektorYon", params.sektorYon);
    return `${basePath}?${query.toString()}`;
  };
  const copy = index ? indexPageCopy(index, locale) : null;
  const title = copy?.heading ?? t.markets.title;

  return (
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      <div className={`${styles.marketHeader} page-frame`}>
        {index && <HeroAccent />}
      <div className={styles.masthead}>
      <SectionMasthead
        share={<PageShare compactOnMobile align="right" path={basePath} title={title} locale={locale} t={t} />}
        embedded
        title={title}
        /* ENDEKS SAYFASININ İLK CÜMLESİ SAYIYLA (14 Kasım). Özet kotasyonları
           bekler; sayfa kabuğu onu beklemesin diye kendi Suspense sınırında
           ve yedeği aynı cümlenin sayısız hâli (tek satır, yer değişmez).
           Kotasyon isteği `IndexDetail`inkiyle aynı anahtar: istek içinde
           tek tur (`getDisplayQuotes` → sıralı anahtar). */
        description={index ? (
          <Suspense fallback={indexSummary({ name: index.name, members: active.members.length, breadth: null, locale })}>
            <IndexSummary index={index} members={active.members} locale={locale} />
          </Suspense>
        ) : (
          <>
            <span>{t.markets.subtitle}</span>
            <LocaleLink href="/abd-borsasi-saatleri" className={styles.hoursLink} prefetch={false}>
              <OpeningScene compact />
              <span className={styles.hoursText}>
                <span className={styles.hoursTitle}>{t.dayRail.marketHours} <ArrowUpRight aria-hidden size={15} weight="bold" /></span>
                <span className={styles.hoursHint}>{t.dayRail.marketHoursHint}</span>
              </span>
            </LocaleLink>
          </>
        )}
      />
      </div>

      {/* KABUK ÖNCE AKAR. `IndexCards` ve `IndexDetail` doğrudan gövdede
          await ediliyordu ve S&P 500 sekmesinde `IndexDetail` 499 sembol için
          kotasyon + ad çekiyor; o tur bitene kadar sayfa başlığı, tahvil
          şeridi ve sekme çubuğu dahil HİÇBİR ŞEY görünmüyordu. Sekmeye
          basan okuyucu yalnızca sekmenin yeniden çizilmesi için tam turu
          bekliyordu. Aynı düzeltme /sirketler'de zaten yapılmış (orada
          gerekçesi yorumla yazılı); burası atlanmıştı.

          İlk düzende hem kartlar hem detay seçimle sıfırlanıyordu.
          Artık kartların konumu ve sınırı sabit: yalnız seçimin sonuç alanı
          yenilenir; QueryTransition beklerken mevcut yüksekliği korur. */}
      <div className={styles.cardsArea}>
        <Suspense
          key={`cards:${locale}`}
          /* Ölçülmüş yükseklikler, tahmin değil: kartlar mobilde alt alta
              (3 × 152 + 2 × 12 boşluk = 480), `sm`den itibaren tek sıra (152).
              Yedek 132px'ti; mobilde 348 piksellik bir sıçrama demekti ve
              sıçrama ekranın TA TEPESİNDE oluyordu.
              14 Kasım 2026: dört kart; yeni boylar `.indexSkeleton`de
              (MarketExperience.module.css, ölçümüyle). */
          /* 29 Kasım: yer tutucu YAPISAL — seçici ray gerçek bağlantılarla
             ve hap yerinde (yüklenirken de seçilebilir), gövde ölçülmüş
             boyda (IndexCover.module.css → "Yer tutucu"). */
          fallback={
            <IndexCoverSkeleton
              tabs={INDEX_TABS.map((entry) => ({ key: entry.key, label: entry.label, proxy: entry.proxy, href: indexTabHref(entry.key, sort, dir) }))}
              activeKey={tab}
              t={t}
            />
          }
        >
          <IndexCards activeTab={tab} sort={sort} dir={dir} locale={locale} t={t} />
        </Suspense>
      </div>


      </div>


      <QueryTransition label={t.common.loading}>
      <Suspense
        key={`detail:${tab}`}
        /* SATIR SAYISI KADAR İSKELET, DÜZ BİR PLAKA DEĞİL.
           Yedek 420 piksellik tek bir gri dikdörtgendi; gerçek tablo 60 satırla
           3300–3600 piksel. Sekme değiştiren okuyucunun altında sayfa 7301
           pikselden 3183'e çöküyor, yarım saniye sonra geri açılıyordu —
           ölçüldü. Kaydırma yeri tarayıcı sayesinde geri geliyor ama araya
           giren o sıçrama tek başına "sayfa bozuldu" hissi veriyor, üstelik
           ağır bağlantıda pencere uzuyor.
           Satır sayısı ZATEN BİLİNİYOR (`limit` ve üye sayısı sunucuda,
           askıya alınmadan önce), dolayısıyla yer tahminle değil sayıyla
           ayrılıyor. */
        /* SEKME SATIRI AKIŞIN İÇİNDE (26 Eylül). Yükselenlerin payı artık
           düğmelerin yanında duruyor ve o pay kotasyonlarla birlikte geliyor;
           satır bu yüzden `IndexDetail`in içine girdi. Yedekte de AYNI
           düğmeler basılıyor: sekme değişirken satır kaybolmuyor, yalnızca
           yanındaki pay bekliyor. */
        fallback={
          <DetailSkeleton
            selector={<BreadthPanel tab={tab} breadth={null} median={null} phase={null} memberCount={0} loading locale={locale} t={t} />}
            rows={Math.min(active.members.length, limit > PAGE_STEP ? limit : FOLD_ROWS)}
            contribution={tab === "dow"}
          />
        }
      >
        <IndexDetail
          tab={tab}
          members={active.members}
          proxy={active.proxy}
          sort={sort}
          dir={dir}
          limit={limit}
          basePath={basePath}
          locale={locale}
          t={t}
        />
      </Suspense>
      </QueryTransition>

      {/* PİYASA GENELİ: NABIZ, SEKTÖRLER, EMTİA (28 Eylül). Endeks akışının
          (kartlar → sekmeler → genişlik → hareket edenler → bileşenler)
          ARKASINDA: kartlar `?endeks=` ile aşağıdaki detayı değiştiriyor
          ve araya bir blok girseydi seçimin sonucu ekranın dışında
          kalırdı. Üçü de seçili endeksten bağımsız; kendi Suspense
          sınırlarında akıyorlar, endeks sekmesi değişince yeniden
          beklenmiyorlar (anahtarları sekmeye bağlı değil). */}
      {/* YEDEKLER YAPISAL (14 Ekim). Üç pano düz plakaydı (h-72 / h-[520px])
          ve gerçek boylarıyla eşleşmiyordu: aşağı inmiş okuyucunun altında
          sayfa kayıyordu. Endeks detayının kendi standardı (DetailSkeleton:
          "yer tutucular yükseklikle değil YAPIYLA eşleşir") buraya da
          uygulandı; satır sayıları sabit ve sunucuda biliniyor (nabız 5
          gösterge, sektör 11, emtia 6+2 ve iki grup başlığı). */}
      <section className={boardStyles.section} aria-label={t.marketExtras.boardsLabel}>
        <Suspense fallback={<PulseSkeleton />}>
          <SentimentPulse locale={locale} t={t} />
        </Suspense>
        <div className={boardStyles.boards}>
          <Suspense fallback={<BoardSkeleton rows={11} />}>
            <SectorPerformance
              locale={locale}
              t={t}
              sort={sectorSort.sort}
              dir={sectorSort.dir}
              hrefFor={sectorHref}
            />
          </Suspense>
          <Suspense fallback={<BoardSkeleton rows={8} groups={2} />}>
            <CommodityBoard locale={locale} t={t} />
          </Suspense>
        </div>
      </section>

      <GuideHint
        label={t.guide.contextLabel}
        locale={locale}
        /* Faiz ve oynaklık ızgarası açıklama kutusu taşımıyor (MarketPulse);
           eğri ve VIX'in okunuşu bu iki yazıda. Sayı ÇİFT kalmalı —
           GuideHint iki sütunlu. Sektör ve fon yazıları 28 Eylül'de
           eklendi (sektör paneli ve emtia fonları). */
        slugs={["endeks", "volatilite", "sektor-rotasyonu", "etf"]}
        className="pt-1"
      />
    </MotionExperience>
  );
}

/* ==========================================================================
   Endeks kartları — üç büyük endeks, gün içi eğrisiyle
   ========================================================================== */

/** Seçicinin sekme adresi: endeksin KENDİ adresi (14 Kasım); sıralama yalnız
    varsayılandan farklıysa taşınır ki adres sayfanın canonical'ıyla aynı
    kalsın. Yer tutucu ve gerçek ray aynı adresleri basar. */
function indexTabHref(key: TabKey, sort: SortKey, dir: SortDir) {
  return `${indexPagePath(key)}${sort === "degisim" && dir === "desc" ? "" : `?sirala=${sort}&yon=${dir}`}`;
}

/** Kapakta seçici OLMAYAN endeks — üyeliği sitede tutulmayan (fon bağlantısı). */
const HERO_EXTRA = [{ key: "russell", label: "Russell 2000", proxy: "IWM" }] as const;

async function IndexCards({
  activeTab,
  sort,
  dir,
  locale,
  t,
}: {
  activeTab: TabKey;
  sort: SortKey;
  dir: SortDir;
  locale: Locale;
  t: Dictionary;
}) {
  const status = await getStatus();
  /* DÖRT ENDEKS, ŞERİDİN LİSTESİ (14 Kasım 2026, görsel tur). Kapak üç kart
     basıyordu, sayfanın dibindeki sabit şerit ise dördüncüyü (Russell 2000)
     de gösteriyordu: küçük şirketlerin endeksi "piyasanın nabzı" diyen
     ekranda yoktu. Liste artık alt şeridinki (`INDEX_STRIP`): anahtar aynı
     olduğu için kotasyon isteği şeritle TEK tura iniyor (önce kapak üç
     sembolle ayrı bir tur atıyordu; `getDisplayQuotes` sıralı anahtarla
     tekilleştirir). Russell'ın üye listesi sitede yok; kartı bir seçici
     değil, fonun kendi sayfasına giden bağlantı (`HERO_EXTRA`). */
  /* Fiyat ve çizgi aynı anda istenir. Çizginin veri kaynağı gecikirse
     fiyat, yüzdesi ve seans künyesi yine de ilk pakette okunur. */
  const quotesRequest = getDisplayQuotes([...INDEX_STRIP], status);
  const barsRequest = getDisplayBarsMulti([...INDEX_STRIP], "1D", status).catch((): Record<string, Bar[]> => ({}));
  const quotesResult = await quotesRequest;

  /* Kotasyon yoksa da RAY çalışır: seçim veriye bağlı değil (29 Kasım). */
  if (!quotesResult.ok) {
    const tabs = INDEX_TABS.map((entry) => ({ key: entry.key, label: entry.label, proxy: entry.proxy, href: indexTabHref(entry.key, sort, dir), quote: null, points: [], sparkOk: false }));
    return <IndexCover tabs={tabs} activeKey={activeTab} extra={null} rail={sessionDomain(status)} unavailable locale={locale} t={t} />;
  }

  /* Kıvılcım çizgilerinin ekseni — ana sayfanın endeks kartlarıyla aynı
     (`sessionDomain`): dört kart aynı günü aynı ölçekte anlatır. */
  /* `live`: seans ekseninde "şu an bu seanstayız" vurgusu yalnız gün sürerken
     (1 Aralık 2026; hafta sonu Cuma'nın akşam seansı koyu basılıyordu). */
  const rail = { ...sessionDomain(status), live: status.session !== "closed" && status.sessionDate === status.etDate };
  const labels = fundSessionLabels(status, locale, t);
  const phase = phaseCaption(status, t, locale);
  const phaseLabel = {
    regular: t.market.open,
    "pre-market": t.market.preMarket,
    "after-hours": t.market.afterHours,
    overnight: t.market.overnight,
    pause: t.market.pause,
    closed: status.holiday && !status.tradingToday ? t.market.holiday : status.isWeekend ? t.market.weekend : t.market.closed,
  }[phase.kind];

  /* KAHRAMAN + ÜÇ SESSİZ KART (28 Kasım 2026, görsel tur 3) → TEK SEÇİCİ,
     SEKMELİ PANEL (29 Kasım 2026; gerekçe components/markets/IndexCard.tsx
     → "TEK SEÇİCİ, SEKMELİ PANEL"). Üç endeks panelin tepesindeki rayda
     sekme (kendi endeks sayfasına gider, seçili olan `aria-current`),
     altında seçili endeksin okuması; Russell 2000 rayın dışında fonun
     sayfasına giden bağlantı. Sekmelerin sırası sabit (`INDEX_TABS`). */
  const coverEntry = (entry: { key: string; label: string; proxy: string }, href: string, bars: Record<string, Bar[]> | null): CoverIndex => {
    const quote = quotesResult.data[entry.proxy] ?? null;
    /* ÇİZGİ SEANS EKSENİNDE, TABAN ÖNCEKİ KAPANIŞ (14 Ekim). Barlar
       yalnızca değerle eşlenip eksensiz çiziliyordu: %0,05'lik kıpırtı
       kartı dolduruyor, x ekseni bar SIRASI olunca ön seans günü yarım
       gösteriyordu — Sparkline'ın kendi karar kaydının ana sayfada
       ölçüp düzelttiği hata buradaydı. Ana sayfanın kuralının aynısı:
       zaman + `sessionDomain` + `prevClose` tabanı + açılışta yarım
       ton; sayı o seansa ait değilse (`quoteBasis === "lastClose"`)
       şekil HİÇ çizilmiyor (veri dürüstlüğü 3-4). */
    /* Önbellekten düşen pakette güncel barlarla eski kotasyonu karıştırma.
       Çizginin ucu, ana sayfadaki kartla aynı işlem ve aynı fiyat. */
    const basis = quoteBasis(quote, status);
    const sparkOk = Boolean(quote) && !quotesResult.stale && basis !== "lastClose";
    const points = quote && sparkOk && bars
      ? indexSessionPoints(
          (bars[entry.proxy] ?? []).map((bar) => ({ time: bar.time, value: bar.close })),
          quote.price, quote.tradedAt, rail.domain,
        )
      : [];
    return {
      key: entry.key,
      label: entry.label,
      proxy: entry.proxy,
      href,
      quote,
      points,
      sparkOk,
      priceNote: labels[quotesResult.stale && basis !== "lastClose" ? "lastPrice" : basis],
    };
  };
  const cover = (bars: Record<string, Bar[]> | null) => (
    <IndexCover
      tabs={INDEX_TABS.map((entry) => coverEntry(entry, indexTabHref(entry.key, sort, dir), bars))}
      activeKey={activeTab}
      extra={HERO_EXTRA.map((entry) => coverEntry(entry, `/hisse/${entry.proxy}`, bars))[0] ?? null}
      rail={rail}
      loadingCharts={bars === null}
      locale={locale}
      t={t}
    />
  );
  const canDraw = !quotesResult.stale && INDEX_STRIP.some((symbol) => quoteBasis(quotesResult.data[symbol], status) !== "lastClose");

  return (
    <div className={styles.indexOverview}>
      {canDraw ? (
        <Suspense fallback={cover(null)}>
          <MarketResult request={barsRequest}>{cover}</MarketResult>
        </Suspense>
      ) : cover({})}
      <div className={styles.indexStamp}>
        <div className={styles.indexContext}>
          <span className={styles.sessionBadge} data-phase={phase.kind}>
            <i aria-hidden />
            {phaseLabel}
            {(phase.kind === "overnight" || phase.kind === "pause") && (
              <span className="numeral text-muted" title={t.market.nextPhase}>→ {phase.detail}</span>
            )}
          </span>
          <span>{t.today.experienceIndexNote} · <strong>USD</strong></span>
        </div>
        <DataStamp
          labels={t.data}
          source={quotesResult.source}
          at={quotesResult.fetchedAt}
          stale={Boolean(quotesResult.stale)}
          locale={locale}
          note={phase.kind === "overnight" ? t.market.overnightNoFeed : undefined}
        />
      </div>
    </div>
  );
}

/* ==========================================================================
   Endeks sayfasının ilk cümlesi — kaç şirket yükseldi, kaç şirket düştü
   ========================================================================== */

/**
 * Sayaç `IndexDetail`in "Yükselenlerin Payı" bloğuyla AYNI: değişimi bilinen
 * satırlar, aynı kotasyon paketi (Veri dürüstlüğü 3 — aynı sayı iki yerde
 * aynı kaynaktan). Sayı yalnız HANGİ SEANSI anlattığı kanıtlıysa yazılır
 * (Veri dürüstlüğü 4): paket bayatsa ya da değişimi bilinen satırların
 * tamamı aynı seans kümesinde (`sameSessionMoves`) değilse cümle sayısız
 * hâline döner (`indexSummary` → `breadth: null`). Açılış öncesinin karışık
 * dakikalarında (bir kısmı bu sabah, bir kısmı dünkü kapanış) bu yüzden
 * sayı basılmaz.
 */
async function IndexSummary({
  index,
  members,
  locale,
}: {
  index: IndexPage;
  members: readonly Row["member"][];
  locale: Locale;
}) {
  const status = await getStatus();
  const symbols = members.map((m) => m.symbol);
  const { quotes, stale } = await quotesFor(symbols, status);
  const rows = symbols.map((symbol) => ({ quote: quotes[symbol] }));
  const { moves, advancing, declining } = indexMovers(rows, status);
  const phase = themePhase(moves?.basis ?? null, status.session);
  const coherent = !stale && moves !== null && phase !== null &&
    moves.values.length === rows.filter((row) => row.quote?.changePct != null).length;
  return indexSummary({
    name: index.name,
    members: members.length,
    breadth: coherent
      ? {
          counted: moves.values.length,
          advancing,
          declining,
          phase,
        }
      : null,
    locale,
  });
}

/* ==========================================================================
   Seçili endeks — genişlik, hareket edenler, tam liste
   ========================================================================== */


async function IndexDetail({
  tab,
  members,
  proxy,
  sort,
  dir,
  limit,
  basePath,
  locale,
  t,
}: {
  tab: TabKey;
  members: readonly Row["member"][];
  proxy: string;
  sort: SortKey;
  dir: SortDir;
  limit: number;
  /** Sıralama ve "devamı" bağlantılarının kökü — bulunulan sayfa. */
  basePath: string;
  locale: Locale;
  t: Dictionary;
}) {
  /* İsim ve logo sorgusu seans takvimine bağlı değil. */
  const symbols = members.map((member) => member.symbol);
  const metaRequest = getSymbolNames(symbols);
  const status = await getStatus();
  const quotesRequest = quotesFor(symbols, status);
    /* TÜM proxy'ler isteniyor, yalnızca seçili olan değil: aynı liste
       yukarıdaki `IndexCards` içinde de çekiliyor ve iki çağrının argümanı
       birebir aynı olunca istek boyunca tek çalışmaya iniyor
       (`getDisplayQuotes` sıralı anahtarla tekilleştiriyor). Tek sembol sorulunca
       anahtar farklı oluyor ve fazladan bir Alpaca isteği + bir veritabanı
       yazması çıkıyordu. */
    /* 14 Kasım: liste kapakla birlikte `INDEX_STRIP` oldu (dört fon). */
  const proxyRequest = tab === "dow" ? getDisplayQuotes([...INDEX_STRIP], status) : null;
    /* HAFTALIK DEĞİŞİM (10 Kasım, sahibinin isteği: "haftalık değişim de
       koyabiliriz buraya"). Kaynak Şirketler tablosununkiyle AYNI
       (`getWeeklyChanges`: toplu günlük bar isteği, son 5 işlem günü) —
       aynı hissenin haftalığı iki ekranda iki ayrı sayı olmasın (Veri
       dürüstlüğü 3). Yeni uç ya da şema yok. MALİYET: 200 sembollük paket
       başına bir Alpaca isteği (Nasdaq 100 ve Dow 1, S&P 500 3), kotasyonla
       PARALEL; yanıt Next veri önbelleğinde en az 15 dakika (seans sınırını
       aşmadan, `boundedTtl`). Liste üyelik sırasıyla soruluyor: sıralama ya
       da derinlik değişince adres, dolayısıyla önbellek kaydı değişmez.
       Sağlayıcı düşerse boş sözlük döner; sütun HİÇ basılmaz
       (`MembersTable` → `showWeek`). */
  /* Haftalık veri yalnız üye tablosunda kullanılır. Erken başlat,
     sıralanmış tabloyu kurana kadar bekleme. */
  const weeklyRequest = getTableWeek(symbols, status, sort === "hafta").catch((): Record<string, number> => ({}));
  const [{ quotes, stampAt, source, stale }, proxyResult, meta] =
    await Promise.all([quotesRequest, proxyRequest, metaRequest]);

  /* Dow fiyat ağırlıklıdır: Endeks = Σfiyat / bölen. Bölen, elimizdeki
     fiyat toplamı ile endeks seviyesinden türetilir (DIA ≈ Dow/100), böylece
     her hissenin puan katkısı = fiyat değişimi / bölen olarak hesaplanır.
     Diğer endeksler piyasa değeri ağırlıklı olduğundan katkı hesaplanmaz. */
  /* BAYAT KOTASYONDAN BÖLEN TÜRETİLMEZ. Önbellekten gelen bir proxy fiyatı
     (sağlayıcı düştüğünde) saatler öncesinin seviyesini taşıyor ve ondan
     çıkan bölen bugünün katkısını yanlış ölçekliyor. Bölen yoksa katkı
     sütunu hiç basılmıyor — yanlış sayı basmaktansa boş bırakmak doğru. */
  let divisor: number | null = null;
  if (tab === "dow" && proxyResult?.ok && !proxyResult.stale && !stale) {
    const proxyQuote = proxyResult.data[proxy];
    const proxyBasis = quoteBasis(proxyQuote, status);
    let sumPrices = 0;
    let counted = 0;
    for (const member of members) {
      const quote = quotes[member.symbol];
      if (quote && quote.price > 0 && proxyBasis !== "lastClose" && quoteBasis(quote, status) === proxyBasis) {
        sumPrices += quote.price;
        counted += 1;
      }
    }
    const level = proxyQuote ? proxyQuote.price * 100 : null;
    if (level && counted === members.length && sumPrices > 0) {
      divisor = sumPrices / level;
    }
  }

  const rows: Row[] = members.map((member) => {
    const quote = quotes[member.symbol];
    return {
      member,
      quote,
      contribution:
        divisor && quote && typeof quote.change === "number"
          ? quote.change / divisor
          : null,
      // Canlı fiyat × hisse sayısı — gün içinde güncel kalır.
      logoUrl: meta[member.symbol]?.logoUrl ?? null,
      marketCap: liveMarketCap(meta[member.symbol], sessionPrice(quote, status, stale)),
      week: null,
    };
  });

  /* GENİŞLİK YALNIZCA DEĞİŞİMİ BİLİNEN SATIRLARDAN SAYILIYOR.
     Sayaç `(changePct ?? 0)` ile yazılmıştı: değişimi bilinmeyen bir sembol
     — borsadan çıkmış, işlemi durmuş ya da o gün hiç işlem görmemiş bir
     satır — sıfır sayılıp "yatay" kutusuna düşüyordu. Sıfır ile bilinmiyor
     ayrı şeyler; biri "fiyat değişmedi" diye bir İDDİA, öteki iddiasızlık.
     Aynı ayrımı sıralama zaten yapıyor (bkz. `valueOf` yorumu). */
  const { moves: memberMoves, day, sameDay, withChange, advancing, declining, flat, gainers, losers } = indexMovers(rows, status);

  /* SIRALAMA DA YALNIZCA DEĞİŞİMİ BİLİNEN SATIRLARDAN.
     Sayaç yukarıda `withChange` ile düzeltilmişti ama bu liste hâlâ
     `withQuote`u `?? 0` ile sıralıyordu: değişimi bilinmeyen bir sembol
     sıfır sayılıp diziye giriyor ve az hareketli bir günde — beşten az
     sembol artıya ya da eksiye geçtiğinde — "Günün En Çok Artanları"
     listesine "—" yüzdesiyle çıkabiliyordu. Bir hareket sıralamasında
     hareketi bilinmeyen satırın yeri yok.

     Künyenin PAYDASI da düzeldi: üstteki sayaç "102 şirketin" derken bu
     künye `withQuote.length` ile başka bir toplam yazıyordu — aynı ekranda
     iki farklı payda. İkisi de artık `withChange`. */
  const hasMovers = advancing + declining > 0;
  const movementScale = Math.max(...withChange.map((row) => Math.abs(row.quote!.changePct!)), 0);

  /* "GÜNÜN EN ÇOK ARTANLARI" — HANGİ GÜNÜN?
     İki panelin başlığı bir gün iddiası taşıyor ve o iddia yalnızca paket bu
     seansa aitse doğru. Sağlayıcı düştüğünde (bu ekranda kenar durum değil:
     Finnhub yedeği sekiz sembole kadar deneniyor, endeks bileşenleri
     30-500 sembol soruyor) sıralama Neon önbelleğinden, yani ÖNCEKİ seansın
     yüzdelerinden kuruluyor. Sayfanın damgası bunu yazıyor ama damga başka
     bir blokta; iddianın yanında bir şey yazmıyordu.

     Panel gizlenmiyor: son kapanışın sıralaması bir bilgi ve bu ekranın
     tablosu da aynı önbellekten besleniyor. Yazılan şey künyeye ekleniyor —
     aynı kalıp ana sayfanın hareket panelinde damgayla, alt şeritte grup
     künyesiyle kuruluyor. */
  const sessionNote = [
    day && (status.session === "closed" || day !== status.sessionDate) ? formatEtDateCompact(day, locale) : null,
    day === status.sessionDate && status.session === "pre-market" ? t.market.preMarket : null,
  ].filter(Boolean).join(" · ");
  const moveNote = [
    sessionNote,
    stale ? staleMark(t.data.mayBeStale, stampAt, locale) : null,
  ].filter(Boolean).join(" · ");
  const moverMeta = (count: number) => [
    t.companies.showing.replace("{n}", String(count)).replace("{total}", String(withChange.length)),
    moveNote,
  ].filter(Boolean).join(" · ");

  /* ŞİRKET KARTI (components/ui/CompanyCard). Isı haritasının hücreleri
     kendi kartlarını sunucuda taşıyordu (30 hücre × tam kart işaretlemesi,
     `HeatmapGrid` konum ve Escape sarmalı); artık hücre, hareket satırı ve
     tablo satırı yalnızca `data-cc` taşıyor ve sitenin ortak kartını
     açıyor. Eski kartın hacim ve gün aralığı satırları kartın ek satırı.
     Kayıt YALNIZCA GÖRÜNEN satırlar için: harita + hareketler burada,
     tablonun görünen dilimi `MembersTable`da (S&P 500'ün beş yüz üyesine
     kayıt basmak sayfayı büyütürdü). Kotasyon sayfanın paketi. */
  const cardFacts = (row: Row): CompanyCardExtra => {
    const quote = row.quote;
    const facts: [string, string][] = [];
    if (quote?.volume !== null && quote?.volume !== undefined) facts.push([t.market.volume, formatCompact(quote.volume, locale)]);
    /* Gün aralığı artık kartın kendi çizgisi (`companyCardRecord` → range). */
    return facts.length > 0 ? { facts } : {};
  };
  const heatSource = [...withChange].sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0)).slice(0, HEAT_MAX);
  /* Harita tema haritasının satır tipini okuyor (`themeRow`: seans
     temeli ve işlem günüyle); renk yalnız aynı seansı anlatan kümede
     (`sameSessionMoves`, gerekçe components/markets/HeatScale.tsx). */
  const heatRows = heatSource.map((row) => themeRow(row.member.symbol, quotes, meta, status, stale));
  const heatMoves = sameSessionMoves(heatRows);
  /* MEDYAN HİSSE (18 Ekim). Seçim şeridi seçili fonun fiyatını ve
     yüzdesini İKİNCİ kez yazıyordu — hemen üstündeki kart aynı iki sayıyı
     büyük puntoyla taşıyor. Yerine kartta OLMAYAN bir okuma geldi:
     üyelerin günlük değişiminin ortancası. Piyasa değeri ağırlıklı
     endeks birkaç dev şirketle "tipik hisse"den ayrışabiliyor; fonun
     yüzdesiyle yan yana bu fark bir bakışta okunuyor. Medyan tema
     ekranlarının kuralıyla kuruluyor: yalnız aynı seansı anlatan
     yüzdelerden; karışık hâlde hiç basılmıyor (`sameSessionMoves`). */
  const medianMove = memberMoves ? median(memberMoves.values) : null;
  const medianPhase = themePhase(memberMoves?.basis ?? null, status.session);
  const cardRows = [...heatSource, ...gainers, ...losers];
  const carded = new Set(cardRows.map((row) => row.member.symbol));
  const cardContext = { quotes, stale: Boolean(stale), names: meta, status, facts: cardFacts };

  return (
    <>
      <CompanyCards
        symbols={[...carded]}
        quotes={quotes}
        stale={Boolean(stale)}
        names={meta}
        status={status}
        extras={Object.fromEntries(cardRows.map((row) => [row.member.symbol, cardFacts(row)]))}
      />
      {/* SEÇİM + HAREKETLER İKİ KOLON (28 Kasım 2026, görsel tur 3). Önce:
          tam genişlikte üç bölmeli seçim şeridi (202 piksel), altında ısı
          haritası, onun altında iki yarılı hareket paneli. Sonra: solda dar
          genişlik paneli (seçici — 29 Kasım'dan beri kapakta — + tek ölçer + medyan), sağda iki karo
          rayı; ikisi aynı hatta biter (ölçüm MarketsOverview.module.css →
          "ÖLÇÜM"). Isı haritası tam genişlikte altlarında. */}
      <div className={overview.detail} data-solo={!gainers.length || !losers.length || undefined}>
        <BreadthPanel
          tab={tab}
          breadth={withChange.length > 0 ? { advancing, flat, declining } : null}
          median={medianMove}
          phase={medianPhase}
          sessionNote={sessionNote}
          memberCount={memberMoves?.values.length ?? 0}
          locale={locale}
          t={t}
        />
        {hasMovers && (
          /* İKİ LİSTE, TEK OKUMA (14 Kasım'dan beri tek kap; 28 Kasım'da
             karo rayları). Künye SEÇKİNİN PAYDASINI söylüyor ("102 şirketin
             5 tanesi"); ölçek notu iki listenin ORTAK ölçeğini (6 Kasım) ve
             ölçeğin kendisini (10 Kasım, "Tam Şerit %6,93") yazıyor. */
          <div id="market-movers" className={overview.movers}>
            <MoverPanel
              title={t.markets.topGainers}
              kind="up"
              rows={gainers}
              scaleMax={movementScale}
              showContribution={divisor !== null}
              contributionLabel={t.markets.contribution}
              locale={locale}
              t={t}
              meta={moverMeta(gainers.length)}
            />
            <MoverPanel
              title={t.markets.topLosers}
              kind="down"
              rows={losers}
              scaleMax={movementScale}
              showContribution={divisor !== null}
              contributionLabel={t.markets.contribution}
              locale={locale}
              t={t}
              /* İki ray aynı güne ve kümeye ait. İkinci seçki farklı
                 büyüklükteyse sayısını, eski veri varsa uyarıyı koru. */
              meta={losers.length !== gainers.length || stale ? moverMeta(losers.length) : undefined}
            />
            <p className={overview.moverScale}>
              <i aria-hidden />
              {gainers.length > 0 && losers.length > 0 && <span>{t.markets.movementScale}</span>}
              <span className="numeral">{t.markets.movementScaleFull.replace("{pct}", formatPercentPlain(movementScale, locale))}</span>
            </p>
          </div>
        )}
      </div>

      {/* Isı haritasının künye bandı yalnız kapsamı söyler (28 Kasım): aynı
          damga (kaynak · saat · gecikme) kapakta ve tablonun dibinde de
          basılıyordu — üç kez aynı satır. Damga artık tablonun dibinde. */}
      <IndexHeat
        total={withChange.length}
        memberCount={members.length}
        heat={heatRows}
        moves={heatMoves}
        stale={stale}
        locale={locale}
        t={t}
      >
        {moveNote && <span className="numeral">{moveNote}</span>}
      </IndexHeat>

      <Suspense
        key={`members:${sort}:${dir}:${limit}`}
        fallback={<MemberRowsSkeleton rows={Math.min(members.length, limit > PAGE_STEP ? limit : FOLD_ROWS)} />}
      >
        <MarketResult request={weeklyRequest}>{(weekly) => (
          <MembersTable
            tab={tab}
            rows={rows.map((row, i) => ({
              ...row,
              quote: sameDay[i] || !row.quote ? row.quote : { ...row.quote, changePct: null },
              week: weekly[row.member.symbol] ?? null,
            }))}
            sessionNote={sessionNote}
            limit={limit}
            sort={sort}
            dir={dir}
            showContribution={divisor !== null}
            locale={locale}
            t={t}
            cards={{ ...cardContext, skip: carded }}
            basePath={basePath}
            /* DAMGA PANELİN İÇİNDE (14 Kasım 2026). Tablonun altında, sayfa
               zemininde tek başına bir satırdı (1440'ta y≈1437, panelden 20
               piksel kopuk); ekran düzeni 6-7: künye ve damga panelin içinde. */
            footer={source ? (
              <DataStamp
                labels={t.data}
                source={source}
                at={stampAt}
                stale={stale}
                locale={locale}
                /* Seans dışında değişim sütunu satır satır farklı bir güne
                   dayanabiliyor; not /sirketler'de vardı, burada yoktu. Seans
                   içinde not yok — orada bütün semboller aynı günü gösteriyor. */
                note={
                  status.session === "pre-market" || status.session === "after-hours"
                    ? t.data.extendedNote
                    : undefined
                }
              />
            ) : undefined}
          />
        )}</MarketResult>
      </Suspense>
    </>
  );
}

/* Hazır veriyle sunucu bileşenini kur. Önceden başlatılan isteğin
   beklemesi yalnız kendi Suspense sınırını tutar. */
async function MarketResult<T>({ request, children }: { request: Promise<T>; children: (value: T) => ReactNode }) {
  return children(await request);
}

/**
 * Endeks bileşenleri bölümünün yer tutucusu.
 *
 * Suspense sınırı genişlik, hareketler ve bileşen tablosunu kapsar.
 * Önceki yedek yalnızca tabloyu taklit ediyordu.
 * Ölçüldü: sekme değiştiren okuyucunun altında sayfa 7301 pikselden 3183'e
 * çöküyor, yarım saniye sonra geri açılıyordu. Yalnızca tablo taklit
 * edilince çöküş 1237 piksele indi; eksik kalan 890 piksel tam olarak o iki
 * bloktu.
 *
 * Yer tutucular yükseklikle değil YAPIYLA eşleşiyor: aynı dolgu, aynı satır
 * düzeni, aynı ızgara. Böylece içerik uzayıp kısaldıkça iskelet de onunla
 * birlikte kayıyor ve elle ayarlanmış piksel sayıları eskimiyor.
 */
function DetailSkeleton({ selector, rows, contribution }: {
  /** Seçici panel yükleniyor hâliyle: çipler beklerken de basılabilir. */
  selector: ReactNode;
  rows: number;
  contribution: boolean;
}) {
  return (
    <div className={cn(styles.detailSkeleton, "loading-fallback")} aria-busy="true">
      {/* 28 Kasım: gerçek düzenin aynısı — solda genişlik paneli (seçici
          canlı, ölçer bekliyor), sağda iki karo rayı; altında 30 karolu
          harita ve tablonun açık satırları. */}
      <div className={overview.detail}>
        {selector}
        <div className={overview.movers} aria-hidden>
          {[0, 1].map((panel) => (
            <div key={panel} className={overview.mover}>
              <div className={overview.moverHead}>
                <Skeleton className="h-5 w-48 max-w-full" />
                {panel === 0 && <div className={overview.moverMeta}><Skeleton className="h-5 w-36" /></div>}
              </div>
              <ul className={overview.tiles}>
                {Array.from({ length: 5 }, (_, i) => (
                  <li key={i}>
                    {/* Karo iskeleti gerçek karonun alanlarına oturur (1 Aralık
                        2026: ≥ 640 yatay karo — logo solda, sembol + ad/katkı
                        yanında, yüzde ve şerit altta; MarketsOverview.module.css
                        → "YATAY KARO"). Dow'da adın yerini katkı alır. */}
                    <div className={overview.tile}>
                      <Skeleton className={cn(overview.tileLogo, "size-9 rounded-lg")} />
                      <Skeleton className={cn(overview.tileSymbol, "h-[18px] w-12 max-w-full")} />
                      <Skeleton className={cn(contribution ? overview.tileNote : overview.tileName, "h-4 w-20 max-w-full")} />
                      <Skeleton className={cn(overview.tilePct, "h-4 w-16 max-w-full sm:h-[21px] lg:h-[23px]")} />
                      <Skeleton className={cn(overview.tileLane, "h-[5px] w-full")} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className={overview.moverScale}><Skeleton className="h-5 w-72 max-w-full" /></div>
        </div>
      </div>
      <Panel className={styles.breadth} aria-hidden>
        <div className={styles.breadthOverview}>
          <div className={styles.heat}>
            <div className={styles.heatHead}>
              <Skeleton className="h-5 w-20" />
              <Skeleton className={cn(styles.heatHint, "h-3 w-full max-w-72")} />
              <Skeleton className={cn(styles.heatLegend, "h-10")} />
            </div>
            <div className={styles.heatGrid}>
              {Array.from({ length: HEAT_MAX }, (_, i) => (
                <div key={i} className={styles.heatCell} data-heat-level="0" />
              ))}
            </div>
          </div>
        </div>
        <div className={cn(styles.breadthStamp, styles.stampSkeleton)}>
          <Skeleton className="h-3 w-80 max-w-full" />
        </div>
      </Panel>
      {/* Satır boyu gerçek tabloyla aynı (pano satırı 62, telefonda 60;
          ortak ölçü `BoardTable.module.css`). 28 Kasım: tablo her
          genişlikte ilk `FOLD_ROWS` satırla açılıyor; iskelet de o kadar. */}
      <MemberRowsSkeleton rows={rows} />
    </div>
  );
}

function MemberRowsSkeleton({ rows }: { rows: number }) {
  return (
    <Panel className={cn(table.panel, table.skeleton, "loading-fallback")} aria-busy="true" aria-hidden>
      <div className={table.skeletonTitle}>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className={table.skeletonHead} />
      <div className={styles.memberWait} style={{ "--rows": rows } as CSSProperties} />
    </Panel>
  );
}

/* ---- Pano yedekleri — gerekçe panoların Suspense sınırında ---- */

/** Piyasa Nabzı iskeleti: başlık + açıklama + kadran dairesi + 5 gösterge. */
function PulseSkeleton() {
  return (
    <div className={boardStyles.pulsePanel} aria-hidden>
      <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-2.5 w-24" />
      </div>
      <div className="px-4 pb-1 sm:px-5"><Skeleton className="h-2.5 w-72 max-w-full" /></div>
      <div className={boardStyles.pulseBody}>
        <div className="flex items-center justify-center py-2"><Skeleton className="size-44 rounded-full" /></div>
        <div className="flex flex-col gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 border-t border-line-soft pt-3 first:border-t-0 first:pt-0">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-2.5 w-36" />
                <Skeleton className="h-1 w-full max-w-64" />
              </div>
              <Skeleton className="h-4 w-7" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-line-soft px-4 py-3 sm:px-5">
        <Skeleton className="h-2 w-full max-w-xl" />
        <Skeleton className="h-2 w-3/4" />
      </div>
    </div>
  );
}

/** Sektör/Emtia pano iskeleti: başlık + sütun satırı + N satır + künye. */
function BoardSkeleton({ rows, groups = 0 }: { rows: number; groups?: number }) {
  return (
    <div className={boardStyles.board} aria-hidden>
      <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-2.5 w-16" />
      </div>
      <div className="flex h-9 items-center gap-6 bg-surface-sunken px-4 sm:px-5">
        <Skeleton className="h-2 w-24" />
        <Skeleton className="ml-auto h-2 w-10" />
        <Skeleton className="h-2 w-10" />
        <Skeleton className="h-2 w-10" />
      </div>
      <div className="flex flex-1 flex-col">
        {Array.from({ length: groups }).map((_, i) => (
          <div key={`g-${i}`} className="px-4 pb-1.5 pt-3 sm:px-5"><Skeleton className="h-2 w-16" /></div>
        ))}
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex grow items-center gap-6 border-t border-line-soft px-4 py-3 first:border-t-0 sm:px-5">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-2 w-12" />
            </div>
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 border-t border-line-soft px-4 py-3 sm:px-5">
        <Skeleton className="h-2 w-full max-w-md" />
        <Skeleton className="h-2 w-2/3" />
      </div>
    </div>
  );
}
