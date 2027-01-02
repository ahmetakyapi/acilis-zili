import { cache, Suspense } from "react";
import { auth } from "@/auth";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import styles from "@/components/today/TodayExperience.module.css";
import { Countdown } from "@/components/today/Countdown";
import { TabCountdown } from "@/components/today/TabCountdown";
import { HeroBell } from "@/components/today/HeroBell";
import { SkylineStrip, SkylineStripSkeleton } from "@/components/today/home/SkylineStrip";
import { SessionBellFigure } from "@/components/figures/session-bell/figure";
import { SessionBellFold } from "@/components/today/home/SessionBellFold";
import { BellLedger } from "@/components/today/BellLedger";
import { BellArc } from "@/components/today/BellArc";
import { bellSpan } from "@/components/today/bell-arc";
import { BellLine } from "@/components/today/BellLine";
import { SessionRefresh } from "@/components/today/SessionRefresh";
import { LiveClock } from "@/components/today/LiveClock";
import { SessionRail } from "@/components/today/SessionRail";
import { phaseCaption } from "@/components/today/phase-caption";
import { LocaleLink } from "@/components/layout/LocaleLink";
import { heroTimeline } from "@/components/today/hero-timeline";
import { Panel, PanelHeader, PanelLink, Skeleton, PanelSkeleton } from "@/components/ui/primitives";
import { getHolidays, getStatus } from "@/lib/data";
import { displayZone, formatInZone, nextZoneMidnight, zoneTag } from "@/lib/session-clock";
import { FillColumn } from "@/components/today/FillColumn";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RailSection } from "@/components/today/home/RailSection";
import { DrawOnView } from "@/components/today/home/DrawOnView";
import { IndexSkeleton, IndexStrip } from "@/components/today/home/IndexStrip";
import { YieldCard } from "@/components/today/home/YieldCard";
import { WorldStrip } from "@/components/today/home/WorldStrip";
import { BriefCard } from "@/components/today/home/BriefCard";
import { WeekAhead } from "@/components/today/home/Schedule";
import { DayMovers } from "@/components/today/home/DayMovers";
import { EarningsToday, EarningsTodaySkeleton } from "@/components/today/home/EarningsToday";
import { WatchlistSummary } from "@/components/today/home/WatchlistSummary";
import { MacroSummary } from "@/components/today/home/MacroSummary";
import { NewsGridSkeleton, TOP_NEWS_FILL_POOL, TopNews } from "@/components/today/home/TopNews";
import { ListSkeleton } from "@/components/today/home/ListSkeleton";
import { SpotlightSkeleton, StoriesSpotlight } from "@/components/today/home/StoriesSpotlight";
import { TechnicalPanel } from "@/components/today/home/TechnicalPanel";
import { DailyChartPanel } from "@/components/today/home/DailyChartPanel";
import { LatestAnalyses } from "@/components/today/home/LatestAnalyses";
import { PortfolioSlot } from "@/components/today/home/PortfolioSlot";
import {
  SectorRibbon,
  SectorRibbonSkeleton,
  ThemeSpotlight,
  ThemeSpotlightSkeleton,
} from "@/components/today/home/MarketTexture";
import textureStyles from "@/components/today/home/MarketTexture.module.css";

import { pageMetadata } from "@/lib/page-meta";
import { PuzzleTeaser } from "@/components/puzzle/PuzzleTeaser";
import { puzzleTeaserLabels } from "@/components/puzzle/teaser-labels";
import { puzzleDayKey, puzzleNumber } from "@/lib/stock-puzzle";

/* Canonical yalnızca BURADA. Kökte durduğu sürece bütün alt sayfalara miras
   kalıyor ve hepsi arama motoruna "asıl adresim ana sayfa" diyordu; gerekçe
   `app/layout.tsx` içindeki `alternates` yorumunda. Başlık ve açıklama
   köktekilerden miras alınmaya devam ediyor — ana sayfa için doğru olan
   zaten onlar.

   `pageAlternates` üzerinden yazılıyor: `alternates` derin birleşmediği için
   elle yazılan bir canonical, kökteki RSS keşif etiketini sessizce
   siliyordu. */
export const generateMetadata = pageMetadata({
  path: "/",
  absoluteTitle: true,
  tr: {
    title: "Açılış Zili · ABD Borsası Türkiye Saatiyle, Açılışa Geri Sayım",
    description:
      "ABD borsası bugün açık mı, kaçta açılıyor? Türkiye saatiyle açılışa geri sayım, endeksler, bilanço ve ekonomik takvim, haberler; tek ekranda, ücretsiz.",
  },
  en: {
    title: "Opening Bell · US Stock Market in Türkiye Time, Countdown to the Open",
    description:
      "Is the US stock market open today, and when does it open in Istanbul time? Countdown to the bell, indices, earnings and economic calendars, news; free, on one screen.",
  },
});

/* PANELLER `components/today/home/` ALTINDA, her biri kendi dosyasında
   (28 Eylül). Bu dosya 3.010 satırdı: iskelet, on beş panel, sabitleri ve
   yorumları tek yerdeydi ve bir paneli değiştirmek için sayfanın tamamını
   okumak gerekiyordu. Burada yalnızca SAYFANIN KENDİSİ kaldı: kahraman,
   ızgara, Suspense sınırları ve kolon doldurucu. Sınırlar bilerek burada —
   hangi panelin akışla geleceği, hangisinin kabuğu bekleyeceği (günün
   özeti) sayfanın düzen kararı, panelin değil. İki panelin paylaştığı
   endeks fotoğrafı `home/index-snapshot.ts`te; tek `cache()`li okuma. */

// İstek boyunca tek damga: tarih ve sunucu geri sayımı aynı anı okur.
const getPageTimestamp = cache(() => Date.now());

export default async function TodayPage() {
  /* Üç bağımsız okuma tek turda (28 Kasım, performans denetimi): sırayla
     beklenince soğuk başlangıçta tatil tablosu ve oturum parmak izi için
     iki Neon gidiş-dönüşü üst üste biniyordu. */
  const [{ locale, t }, status, session, holidays] = await Promise.all([getI18n(), getStatus(), auth(), getHolidays()]);
  /* Favoriler panelinin YERİ oturuma bağlı (10 Kasım gecesi): giriş yapmış
     okuyucuda bugünün parçasında, misafirde davet satırı olarak en dipte.
     Oturum JWT çerezinden okunuyor (auth.ts → strategy "jwt"), veritabanı
     beklenmiyor; panelin kendi `auth()` çağrısıyla aynı sonuç. */
  const signedIn = Boolean(session?.user?.id);

  const phase = phaseCaption(status, t, locale);
  const sessionLabel = {
    regular: t.market.open,
    "pre-market": t.market.preMarket,
    "after-hours": t.market.afterHours,
    /* `holiday` YARIM GÜNDE de dolu (erken kapanış kaydı), tek başına
       "tatil" demiyor. 27 Kasım 2026 01:00 ET'de durum closed + holiday
       13:00 + tradingToday=true ve geri sayım aynı günün 17:30 TR açılışına
       sayarken rozet "Resmî Tatil" yazıyordu; 18:30 ET'de ve 24 Aralık
       17:00 ET sonrasında da aynısı. Tatil yalnızca işlem günü DEĞİLSE. */
    /* 23x5 gece seansı (7 Aralık 2026'dan, 21:00–04:00 ET) — `session`
       bu aşamada "closed" kalıyor ama borsa açık; rozet bunu söylüyor.
       Pazar 21:00 hafta sonu sayılıyor, o yüzden önce bu soruluyor. */
    overnight: t.market.overnight,
    pause: t.market.pause,
    closed: status.holiday && !status.tradingToday
        ? t.market.holiday
        : status.isWeekend
          ? t.market.weekend
          : t.market.closed,
  };

  const trading = status.session === "regular";
  const countdownTarget = trading ? status.nextClose : status.nextOpen;
  const countdownLabel = trading ? t.today.countdownClose : t.today.countdownOpen;
  const nowMs = getPageTimestamp();
  const puzzleDay = puzzleDayKey(new Date(nowMs));
  const readerZone = displayZone(locale);
  const dateFormat = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: readerZone, day: "numeric", month: "long", weekday: "long",
  });
  /* Dar ekranın künyesi İKİ SATIR (30 Eylül): üstte hafta günü, altta
     saatle aynı puntoda gün ve ay — "Çarşamba / 30 Eylül". Gerekçe
     TodayExperience.module.css → "TARİH VE SAAT SİMETRİK". */
  const weekdayFormat = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: readerZone, weekday: "long",
  });
  const dayMonthFormat = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: readerZone, day: "numeric", month: "long",
  });
  /* Kahramanın şeridi ile endeks kartlarının kıvılcım çizgileri seans
     içinde AYNI ekseni okuyor — `sessionDomain`, gerekçe index-feed.ts'te.
     TEK ZAMAN ÇİZELGESİ (2 Aralık 2026, sahibinin sözü: "2 tane timeline
     niye var"): şeridin kesitleri artık `heroTimeline`dan — şerit hep
     sayacın gittiği seansı gösterir, öncesindeki bekleme solda sıkıştırılmış
     "gece" kesiti. 31 Ekim'den beri kapalı piyasada şeridin altında duran
     ikinci çizgi ("Kapanıştan Açılışa", WaitLine) bu kesite katıldı;
     gerekçe hero-timeline.ts. Gece varsa sol uç gün adıyla ("Cmt 04:00"):
     hafta sonu ve tatilde iki zil arasında günler var. */
  const timeline = heroTimeline(status, nowMs);
  const span = bellSpan(status, holidays);
  const tags = zoneTag(locale);
  /* `text-read`: punto modülde ama globals.css üst im payını punto sınıfından
     okuyor; sınıfsız başlığa display payı biner. */
  const indexHeading = <h2 id="hero-indices" className="text-read">{t.today.indices}</h2>;
  const weekdayShort = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: readerZone, weekday: "short",
  });
  const railTime = (seconds: number) => formatInZone(new Date(seconds * 1000), readerZone);
  const railFirst = timeline.segments[0]!.from;
  const railLast = timeline.segments[timeline.segments.length - 1]!.to;
  const nightName = timeline.nightKind
    ? {
        closed: t.market.closed,
        weekend: t.market.weekend,
        holiday: t.market.holiday,
        pause: t.market.pauseShort,
      }[timeline.nightKind]
    : undefined;
  const flowHeadingOf = (title: string) => (
    <div className={styles.sectionHeading}>
      <h2>{title}</h2>
    </div>
  );
  const flowHeading = flowHeadingOf(t.today.todayFlow);
  /* Okla açılan başka günün başlıkları da sunucuda, aynı kalıpta çizilir;
     istemci yalnız hangisinin görüneceğini seçer (DayFlow → `headings`). */
  const flowHeadings = {
    past: flowHeadingOf(t.today.pastFlow),
    future: flowHeadingOf(t.today.futureFlow),
  };
  const sessionState =
    status.session === "regular"
      ? "regular"
      : status.session === "closed" && !status.overnightOpen
        ? "closed"
        : "extended";
  /* Kahramanın zili seansı anlatıyor: kapalıyken uyukluyor, ön ve akşam
     seansında bekliyor, asıl seansta çalıyor (lib/ink/scenes.ts). */
  const heroScene =
    sessionState === "closed" ? "heroSleep" : sessionState === "regular" ? "heroRing" : "heroWait";
  /* Tazeleme anı: seansın bir sonraki sınırı ile OKUYUCUNUN gece yarısının
     erkeni. Üst şeritteki tarih ve zil künyesinin "Bugün / Yarın"ı okuyucunun
     gününe bağlı; yalnızca ET sınırında tazelenince TR okuyucu 00:00 ile
     03:00 (ya da 11:00) arasında dünün tarihini görüyordu. */
  const readerMidnight = nextZoneMidnight(nowMs, readerZone);
  const refreshAt =
    readerMidnight < status.nextTransition ? readerMidnight : status.nextTransition;

  return (
    /* IZGARA ÜÇ PARÇALI: ana kolon, yan kolon ve altlarında tam genişlik
       haber bandı.

       DÖRT PARÇAYDI ve sol kolonun kuyruğu çok uzundu: analizler ve haberler
       de birinci sütunda, ana yığının altında duruyordu. Yan kolon sayfanın
       üçte birinde bitiyor, kalan iki bin piksel boyunca sağ taraf boş
       kalıyordu — ekranın üçte biri hiçbir şey söylemeyen bir oluktu.

       Şimdi analizler yan kolona geçti (orası bir gösterge tablosu ve analiz
       de bir ölçüm okuması), haberler ise iki kolonun ALTINA, tam genişliğe
       indi. İki kolon böylece boyca eşitlendi ve haber bandı sayfanın kendi
       kapanışı oldu.

       10 KASIM GECESİ: DOM TELEFON SIRASINDA, masaüstünde kolonlar ikişer
       parça ve haberler bugünün parçasında — gerekçe aşağıda, panonun
       başında. */
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      {/* MASTHEAD IZGARANIN DIŞINDA, TAM GENİŞLİKTE. Kahraman blok sol
          kolonun içindeyken 878 piksele sıkışıyordu ve sayfanın imza anı —
          ürünün adını taşıyan geri sayım — yan kolondaki endeks kartlarıyla
          neredeyse aynı ölçekte kalıyordu. Izgaranın ÜSTÜNE alındı.
          `lg:col-span-2` denenmedi: sol kolon `lg:row-start-1` ile satır bire
          çivili ve kahraman ızgaraya girince iki kolonun satır yerleşimi
          çakışıyor. Dışarı almak aynı sonucu veriyor, ızgara hiç değişmiyor.

          İKİ KOLONUN DOLDURMA DENGESİ DEĞİŞİYOR: sol kolon kahraman kadar
          kısaldı ve `FillColumn` bunu kırpılmış listelere satır açarak
          kapatıyor — zaten bunun için var (CLAUDE.md "Boşluk esnetilmez,
          doldurulur"). Ölçüldü. */}
      {/* 1440px ölçümünde eski ana okuma 66px pazarlama başlığıydı;
          geri sayım 45px, NY kadranı 288px'ti. Kullanıcının önceliği zil:
          saat kadranı kaldırıldı, süre ana okuma oldu.

          22 EYLÜL: KUTULAR VE TARİH SATIRI GİTTİ. Geri sayım üç kutuda 59
          punto duruyordu, kopya kolonu ortalandığı için rozetin üstünde 45,
          tarih satırının altında 46 piksellik iki ölü bant vardı (1440).
          Şimdi tek bir rakam satırı (92 punto, kolona ölçekli) ve altında
          iki zilli künye (`BellLedger`): hangi zile sayıldığı, TR ve NY
          saati, sayaç sıfırlanınca sıradaki zil. Rozet sağdaki başlıkla,
          künyenin son satırı veri damgasıyla aynı hatta — ölçümler
          TodayExperience.module.css → `.heroCopy`. Saatler displayZone
          üzerinden yazılır, sabit fark yok. */}
      {/* 7 Eylül tercihi: dekoratif zilin yerine endeksler taşındı.
          Önceki kahraman 1440px'te 679px, 390px'te 848px yüksekliğindeydi.
          Geri sayım ve 2×2 piyasa paneli masaüstünde yan yana; mobilde
          doğal sırayla alt alta. Seans bilgisi geri sayımda korunur. */}
      {/* KÖŞE MOTİFİ BURADA YOK. `HeroAccent` sağ üst köşeye yerleşiyor ve bu
          kahramanda orası DOLU: tarih ile canlı saat tam oraya oturuyor,
          yay saatin arkasından geçiyordu (ölçüldü — 1440'ta "16 Eylül
          Çarşamba" ve saat satırlarıyla çakışıyor). Süs katmanı bilgi
          taşımıyor, yalnızca okunacak metnin arkasını kalabalıklaştırıyordu.
          Kartın kendi köşe ışıması da 23 Eylül'de kalktı; kahraman düz
          yüzeyde (tonla derinlik). */}
      <header id="piyasa-ozeti" className={styles.hero} data-sky={sessionState}>
        {/* GAZETE KÜNYESİ (24 Eylül). Üst şeridin solunda bir slogan
            ("ABD Piyasalarına Açılan Penceren") ve bir dalga simgesi
            duruyordu; tarih ise 1024'ün altında HİÇ görünmüyordu
            (`.dateline > span { display:none }`) — telefondaki okuyucu
            hangi günün sayacına baktığını ekranın hiçbir yerinde
            okuyamıyordu. Slogan gitti, yerine tarih geldi: geniş ekranda
            "24 Eylül Perşembe", dar ekranda "24 Eyl Per", saatin yanında. */}
        <div className={styles.heroMain}>
          <div className={styles.heroCopy} data-motion-intro>
            {/* Tarih ve çift saat aynı kolonda. İki zilin künyesi artık
                tüm ekranlarda tek yerde, seans şeridinin hemen altında. */}
            <div className={styles.heroTopline}>
              <p className={styles.dateline}>
                <time dateTime={new Date(nowMs).toISOString()} className={styles.dateLong}>{dateFormat.format(new Date(nowMs))}</time>
                <time dateTime={new Date(nowMs).toISOString()} className={styles.dateShort}>
                  <span>{weekdayFormat.format(new Date(nowMs))}</span>
                  <span>{dayMonthFormat.format(new Date(nowMs))}</span>
                </time>
              </p>
              <LiveClock locale={locale} initialNowMs={nowMs} />
            </div>
            {/* SEANS ÇİPİ: nokta seansı renkle de söylüyor — asıl seansta yeşil
                halkalı, uzatılmış seansta mavi, kapalıyken gri. */}
            {/* ZİL ÇİPİN SATIRINDA, HER GENİŞLİKTE (10 Ekim). Geniş kolonda
                rakamların yanındaydı; sayaç tavanı yükselince (a603604)
                rakamlar satırın 722 pikselinin 687'sini aldı ve zil 1440'ta
                17, 1280'de 0 piksele eziliyordu (ölçüldü; sahibi: "zil çok
                küçük kalmış"). Başlığın sağı da aday oldu ama İngilizce
                başlık satırı dolduruyor (3–25 piksel kalıyor). Çipin sağı
                her dilde ve genişlikte boş; ölçü CSS'te. */}
            {/* `data-long`: seans içinde başlık uzun ("Kapanış Ziline Kalan");
                zilin boyu başlığın bıraktığı yerden (28 Kasım, gerekçe
                TodayExperience.module.css → "BOYU BAŞLIĞIN BIRAKTIĞI YERDEN"). */}
            <div className={styles.heroTopRow}>
              {/* SON SEANS KAROSU KAHRAMANDAN ÇIKTI (25 Ekim, sahibinin
                  itirazı: "kötü gözüküyor, görsel bütünlüğü bozuyor"). Çipin
                  altındaki karo geri sayımı aşağı itiyor ve kahramanın tek
                  okumasıyla yarışıyordu; son seans artık kahramanın hemen
                  altında kendi şeridinde (`SkylineStrip`). */}
              <LocaleLink className={styles.phaseLink} href="/abd-borsasi-saatleri" prefetch={false}>
                <span className={styles.heroSession} data-state={sessionState}>
                  <span aria-hidden="true" />{sessionLabel[phase.kind]}
                </span>
                <span key={phase.kind} className={styles.phaseNext}>
                  <span aria-hidden>→</span>
                  <span className="sr-only">{t.market.nextPhase}</span>
                  {phase.label}
                  <time className="numeral" dateTime={phase.at.toISOString()}>{phase.time}</time>
                </span>
              </LocaleLink>
              {/* Telefonda zil, önceki zilden sıradakine uzanan yayın
                  ortasında (2 Ocak 2027; gerekçe BellArc.tsx). */}
              <BellArc
                from={span.from}
                to={span.to}
                initialNowMs={nowMs}
                labels={trading ? { from: t.dayRail.openShort, to: t.dayRail.closeShort } : { from: t.dayRail.closeShort, to: t.dayRail.openShort }}
                className={styles.bellArc}
              />
              {/* Zil bir düğme: tıklanınca çalıyor ("Zili Çal", 14 Ekim) —
                  gerekçe HeroBell.tsx. Açılış sahnesi yine seanstan. */}
              <HeroBell scene={heroScene} label={t.today.ringBell} className={styles.heroBell} />
              <h1 className={styles.headline}>{countdownLabel}</h1>
            </div>
            {/* Rakam satırı ile zil şeridi TEK blok; rozet ve başlık tepede.
                Zil künyesi 24 Eylül'den beri üst şeritte, tarihin yanında
                (BellLedger.module.css). Ölçüm ve gerekçe
                TodayExperience.module.css → `.heroCopy`. */}
            <div className={styles.countdownBlock}>
              {/* Zilin yeri çipin satırı (yukarıda, 10 Ekim). */}
              <div className={styles.countdownRow}>
                <Countdown
                  targetIso={countdownTarget.toISOString()}
                  initialNowMs={nowMs}
                  units={{ d: t.today.countdownDays, h: t.today.countdownHours, m: t.today.countdownMinutes, s: t.today.countdownSeconds }}
                  unitsShort={{ d: t.today.unitD, h: t.today.unitH, m: t.today.unitM, s: t.today.unitS }}
                  label={countdownLabel}
                  expandedUnits
                  className={styles.countdown}
                  ring
                  /* Saniye son 24 saatte (21 Aralık 2026; önce yalnız son
                     saatte, 19 Aralık). "02 : 08" iki rakam grubu kolonda
                     seyrek duruyor, sahibinin sözüyle "çok eksik
                     hissettiriyor"du; gün içinde Saat · Dakika · Saniye,
                     günler kala Gün · Saat · Dakika — gerekçe
                     countdown-units.ts. */
                  secondsWithin={86_400}
                />
                {/* Sekme arka plandayken aynı hedef sekme başlığında
                    (gerekçe TabCountdown'da). Hiçbir şey çizmez. */}
                <TabCountdown
                  targetIso={countdownTarget.toISOString()}
                  phrase={trading ? t.today.tabToClose : t.today.tabToOpen}
                  rang={trading ? t.today.tabRangClose : t.today.tabRangOpen}
                  units={t.today.tabUnits}
                  brand={t.brand.name}
                />
              </div>
              {/* Şerit tablet ve masaüstünde; telefonda yerini zil yayı tutar
                  (`BellArc`), ikisi birden görünmez. */}
              <div className={styles.railSlot}>
                <SessionRail
                  segments={timeline.segments}
                  nightShare={timeline.nightShare}
                  openAt={timeline.openAt}
                  closeAt={timeline.closeAt}
                  sessionStart={timeline.sessionStart}
                  day={timeline.day}
                  live={phase.kind !== "closed" && phase.kind !== "pause"}
                  target={timeline.target}
                  initialNowMs={nowMs}
                  zone={readerZone}
                  labels={{
                    name: t.dayRail.marketHours,
                    bands: { overnight: t.market.nightShort, pre: t.chart.sessionPre, regular: t.chart.sessionRegular, after: t.chart.sessionAfter },
                    night: nightName,
                    open: `${t.dayRail.openShort} ${railTime(timeline.openAt)}`,
                    close: `${t.dayRail.closeShort} ${railTime(timeline.closeAt)}`,
                    selectEvent: t.dayFlow.selectEvent,
                    start: timeline.nightShare > 0
                      ? `${weekdayShort.format(new Date(railFirst * 1000))} ${railTime(railFirst)}`
                      : railTime(railFirst),
                    boundary: railTime(timeline.sessionStart),
                    end: `${railTime(railLast)} ${tags.primary}`,
                  }}
                />
              </div>
              {/* TABLETTE KÜNYE BURADA. 768–1023'te kolon endeks destesinin
                  boyuna gerili ve sayacın altında zaten boş hava var; künyeyi
                  üst şeride koymak kahramanı 509'dan 571 piksele uzatıyordu
                  (ölçüldü). Aynı künye iki yerde basılıyor ve her genişlikte
                  YALNIZCA biri görünüyor (`display:none` — ekran okuyucu da
                  bir kez duyuyor). */}
              <BellLedger locale={locale} t={t} status={status} nowMs={nowMs} className={styles.copyBells} />
              {/* TELEFONDA TEK CÜMLE (19 Aralık 2026): iki karolu künyenin
                  yerine "Pazartesi 17:30'da Çalıyor". İkisinden yalnız biri
                  görünür — gerekçe BellLine.tsx. */}
              <BellLine locale={locale} t={t} status={status} nowMs={nowMs} className={styles.bellLine} />
            </div>
          </div>
          <section className={styles.indexDeck} aria-labelledby="hero-indices">
            {/* Başlık satırı destenin İÇİNDE çiziliyor (28 Kasım): dört
                kartın ortak seans künyesi ("Kapanış Sonrası") başlığın
                yanına bir kez yazılıyor — gerekçe IndexLive → "KÜNYE BİR
                KEZ". Yükleme yedeği aynı satırı basıyor. */}
            <Suspense
              fallback={
                <>
                  <div className={styles.indexHeading}><div>{indexHeading}<span className="max-lg:hidden">{t.today.experienceIndexNote}</span></div></div>
                  <IndexSkeleton />
                </>
              }
            >
              <IndexStrip locale={locale} t={t} heading={indexHeading} headingNote={t.today.experienceIndexNote} />
            </Suspense>
          </section>
        </div>
      </header>

      {/* YÜZEN BÖLÜM DİZİNİ KALDIRILDI (28 Eylül, sahibinin isteği). Kahraman
          başlığın arkasına geçince açılan sabit sekme bandıydı; sahibi
          kaydırırken beliren bu yapıyı sevmedi. Bölüm çapaları (`id`)
          yerinde: bağlantılar ve adres çubuğundaki #çapa çalışmaya devam
          ediyor. */}

      <section id="gunun-akisi" data-rise-scope className={styles.flowPanel}>
        {/* İSKELET GERÇEK ÖLÇÜYÜ AYIRIYOR. `h-28` yazıyordu, yani 112 piksel,
            ve akış 594–864 piksel geliyordu: yavaş ağda masaüstünde CLS 0,131
            ölçüldü, kaynağı tam olarak bu sıçramaydı. Yer tutucu o yüzden
            akışın ŞEKLİNİ taşıyor.
            24 EYLÜL: şerit kahramana taşındı ve kısa günde akış satır
            kartlarına indi (DayFlow, "KISA GÜN"); panel 1440'ta 211, 768'de
            255, 390'da 339, 320'de 366 piksel ölçüldü. İskelet artık başlık +
            iki satır kartı — en sık görülen günün şekli. Olay sayısı üçü
            geçen günde liste + sonuç paneli daha uzun ve ölçü tutmuyor;
            takas bilinçli, amaç eski 600 piksellik sıçramayı kapatmak.
            14 KASIM: akış günün eksenine döndü (DayFlow → "GÜNÜN EKSENİ").
            Dört olaylı gün 1440'ta 614, hafta sonu önizlemesi 489, boş gün 276;
            390'da 860–1050 piksel (sahte veriyle ölçüldü). İskelet yeni
            şekli taşıyor: başlık cümlesi, eksen, ayrıntı kartı (1440'ta
            ~490, 390'da ~650 piksel). 1 Aralık 2026: panel büyüdü (kalın
            oluk, seans bölgeleri, sıradaki bloğu; üç olaylı gün 1440'ta 677,
            390'da 1.060); iskeletin iki bloğu aynı yöne büyüdü (1440 ~600,
            390 ~780) — sıçrama küçülür, boş günde iskelet gerçekten uzun. */}
        <Suspense
          fallback={
            <>
              <div className={styles.flowHeader}>{flowHeading}</div>
              <div aria-hidden className={cn("grid gap-3 pt-3.5", styles.flowSkeleton)}>
                <Skeleton className="h-12 w-64 max-w-full" />
                <Skeleton className="h-80 w-full sm:h-64" />
                <Skeleton className="h-72 w-full sm:h-40" />
              </div>
            </>
          }
        >
          <RailSection t={t} locale={locale} heading={flowHeading} otherHeadings={flowHeadings} />
        </Suspense>
      </section>

    {/* PANO TELEFON SIRASIYLA BASILIYOR (10 Kasım gecesi, sahibinin isteği:
        "mobilde dünün hareketi gibi şeyler çok üst tarafta… dizilimi daha
        mantıklı şekle alalım"). Telefon sırası artık CSS `order`ı değil
        DOM'un kendisi: okur "şimdi ne oluyor → bugün ne olacak → neden →
        dün ne oldu → arka plan" diye iniyor; Tab ve ekran okuyucu da aynı
        sırayı okuyor (WCAG 2.4.3 — önceki düzende kolonlar `display:
        contents` + `order` ile karılıyordu ve 390'da odak sırası altı kez
        geri sıçrıyordu, ölçüldü).

        MASAÜSTÜ AYNI DOM'U İKİ KOLONA KOYUYOR: kolonlar ikişer PARÇA
        (`data-col` + `data-run`). Sol kolon: bugün (bilanço, haberler) →
        dün (özet, silüet, analizler, mercek); sağ kolon: bugünün ölçüleri
        (hareketler, dünya, nabız, teknik) → arka plan (grafik, tahvil,
        makro, takvim). Parçalar kaydırmalı satırlara yerleşiyor — sağın
        üst parçası 2–3, solun alt parçası 3–4. satırı kaplıyor ve ara satır
        `1fr`: iki kolonun dikey akışı birbirine bağlanmıyor, panel araları
        her zaman `gap` (gerekçe ve ölçüm TodayExperience.module.css →
        "KAYDIRMALI İKİ KOLON"). Tek DOM'un tek bedeli masaüstünde Tab'ın
        bantlar hâlinde ilerlemesi: sol üst → sağ üst → sol alt → sağ alt;
        her parça kendi içinde yukarıdan aşağı.

        İKİNCİ DÜZEN TURU (10 Kasım, sahibinin isteği: "bilanço açıklayanlar
        o kadar üstte olmasın, temaların altında günün ve haftanın özeti,
        portföy hareketlerin ve teknik analizin altına, haberler yine altta;
        güncel bilgi üstte, geçmiş altta, sağ sol dengesi"). Yeni sıra:
        bant → özet (sol üst) | hareketler, dünya, teknik, portföy/Nabız,
        favoriler (sağ üst) → bilanço, silüet, analizler, mercek (sol alt) |
        grafik, tahvil, makro, hafta, oyun (sağ alt) → haberler (tam
        genişlik) → zil. Aşağıdaki parça notları bu sırayı anlatıyor;
        önceki turların notları tarihçedir.

        DÜZEN TURU (10 Kasım gecesi, sahibinin isteği: "masaüstü dağılımını
        tekrar gözden geçir… telefondaki düzeni de"). Üç karar: (1) giriş
        yapmış okurun portföyü ve favorileri sağ rayın BAŞINDA (aşağıda);
        (2) "Bugünün Takvimi" kalktı, bugünün verileri akışta (haftaya
        bakışın üstünde gerekçe); (3) iki kolonlu ray 1280'de başlıyor,
        1024–1279 tablet düzeninde (TodayExperience.module.css → "PANO:
        TABLET DÜZENİ 1279'A KADAR"). Seans Zili sayfanın kapanışında kaldı
        (gerekçe bölümün üstünde). */}
    <div className={styles.dashboard} data-signed-in={signedIn ? "" : undefined}>
      {/* Seans sınırında sayfa kendini tazeler. Hiçbir şey çizmez, ızgarada yer
          kaplamaz. Geri sayım sıfıra inince orada kilitleniyor ve yeni güne
          ancak elle yenilemeyle geçiliyordu; gerekçenin tamamı bileşende.
          Hedef `refreshAt`: seans sınırı ile okuyucunun gece yarısının
          erkeni (yukarıda, `nextZoneMidnight`). */}
      <SessionRefresh atIso={refreshAt.toISOString()} />

      {/* ---- Sektörler ve temalar ----
           İKİ KOLONUN ÜSTÜNDE, KENDİ SATIRINDA (28 Eylül). Önce kolonların
           altındaydı ve 5.580 piksellik sayfanın 3.470. pikselinde kalıyordu
           (1440, ölçüldü); sahibi yukarı istedi. Kolonları ortadan bölmek
           iki kolonun dengesini bozardı, bu yüzden bant kahramanın hemen
           altında tam genişlikte bir satır. Kolonlar ölçülü
           bir dengede (bant eklenmeden önce, misafir, açık tema: 1024'te
           138, 1280'de 14, 1440'ta 31 piksel fark) ve bu bant hangi kolona
           girse ötekinde kendi boyu kadar boşluk açardı. Tam genişlikte
           kolonlara hiç dokunmuyor.
           TELEFONDA DA AKIŞIN HEMEN ARDINDA (10 Kasım gecesi). Bant
           masaüstünde iki kolonun üstünde durduğu için DOM'da da onların
           önünde; telefon sırası DOM sırası olunca orada okunuyor. Konusu
           "şimdi ne oluyor": kahramandaki endekslerin bir basamak incesi
           (sektör ve tema dağılımı, canlı). Kolonun içine almak denendi
           (946 piksel): sektör satırı 1280 kuralıyla ad + şerit + değer
           üç sütunu iki parçada ~100 piksellik şeride eziliyordu. Seçim
           gerekçesi ve veri kaynağı `MarketTexture.tsx` başında. */}
      <Panel
        data-home-section="texture"
        id="sektor-ve-tema"
        aria-labelledby="sektor-ve-tema-baslik"
        className={cn(textureStyles.band, styles.texture, "min-w-0")}
      >
        <div className={textureStyles.bandHead}>
          <h2 id="sektor-ve-tema-baslik">{t.today.textureTitle}</h2>
        </div>
        {/* SEKME YOK (15 Aralık, sahibinin isteği: "ayrı tab olmasın, alt
            alta gözüksün ama çok daha kompakt"). Telefonda sektörler ile
            temalar bir radyo seçicisiyle aynı yerde değişiyordu; artık
            alt alta, kompakt (MarketTexture.module.css → "TELEFON: ALT
            ALTA, KOMPAKT"). */}
        <Suspense fallback={<SectorRibbonSkeleton locale={locale} t={t} />}>
          <SectorRibbon locale={locale} t={t} />
        </Suspense>
        <Suspense fallback={<ThemeSpotlightSkeleton locale={locale} t={t} />}>
          <ThemeSpotlight locale={locale} t={t} />
        </Suspense>
      </Panel>

      {/* ================= Sol kolon, üst parça: GÜNÜN VE HAFTANIN ÖZETİ =================
          Sektör ve tema bandının hemen altında, sol kolonun başında
          (10 Kasım, ikinci düzen turu — sahibinin isteği: "temaların altında
          günün ve haftanın özeti olsun"). Kart günlük ve haftalık bülteni
          birlikte taşıyor (BriefCard). Telefonda da bandın ardındaki ilk
          blok. Ölçü TodayExperience.module.css → "KAYDIRMALI İKİ KOLON". */}
      <div data-col="main" data-run="today" className={cn(styles.run, styles.runMainToday)}>
        {/* ---- Günün özeti ---- */}
        {/* SUSPENSE YOK — bilerek, ve gerekçesi ölçülü.
            Günün özeti ekranın en üstündeki en uzun blok: mobilde 1245,
            geniş ekranda 672 piksel. Boyu her gün metinle birlikte
            değiştiği için hiçbir sabit yer tutucu doğru olamıyordu; eski
            yedek 214 piksel ayırıyor, kart akışla gelince altındaki her şeyi
            bin piksel aşağı itiyordu — ana sayfanın mobil CLS'i tek başına
            bundan 0,232 çıkıyordu.
            Karşılığı bedava değil: sayfa artık iki veritabanı okumasını
            (`getLatestBrief`, günlük ve haftalık) kabuğu basmadan önce
            bekliyor ve TTFB 113 ms'den 178 ms'ye çıkıyor — ölçüldü, altı
            koşumun ortancası. Takas bilinçli: 65 milisaniye görünmez,
            bin piksellik sıçrama değil. Sağlayıcıya giden paneller akışta
            kalmaya devam ediyor; beklenen tek şey yerel veritabanı.
            10 KASIM GECESİ özet "dün"ün başına inmişti (okur dünü bugünden
            önce okuyordu); İKİNCİ DÜZEN TURUNDA sahibi bandın hemen altına
            geri istedi (yukarıdaki parça notu). Sıçrama gerekçesi geçerli:
            yer tutucu yine yok, kart kabukla geliyor. */}
        {/* ÖZETİN ÇİZİMLERİ DE GÖRÜNÜNCE (10 Kasım, ikinci tur). Endeks
            bandının şeritleri (`cell-grow`, PosterLanes `bar-grow`) düz CSS
            animasyonu; özet 1440×900'de ilk ekranın altında (tepe ~1.500)
            ve çizim görülmeden bitiyordu — ölçüldü: yüklemeden 2,5 sn sonra
            dört şerit `finished`, sarmal hiç görünmemişken. Sarmal artık
            `DrawOnView`; ilk ekrandaysa hiçbir şey duraklamaz. */}
        <DrawOnView data-motion-reveal id="gundem" data-home-section="brief" className={styles.brief}><BriefCard locale={locale} t={t} /></DrawOnView>

      </div>

      {/* ================= Sağ kolon, üst parça: BUGÜNÜN ÖLÇÜLERİ =================
          Hareketler → dünya → teknik → portföy (ya da Nabız) → favoriler
          (giriş yapmış okur). İKİNCİ DÜZEN TURU (10 Kasım): portföy ve
          favoriler rayın BAŞINDAYDI; sahibinin itirazı: "kişisel portföy çok
          üstte, günün hareketleri ve teknik analizin altına alalım". Önce
          piyasanın bugünkü ölçüleri, sonra okurun kendi parası — iki okur
          için aynı yer, yuva tek (`PortfolioSlot`, portföyü olmayanda
          Nabız). Telefonda özetin ardında aynı sıra. */}
      <div data-col="side" data-run="today" className={cn(styles.run, styles.runSideToday)}>
        {/* ENDEKS ŞERİDİ BURADAN MASTHEAD'E TAŞINDI. Dört endeks piyasanın
            MANŞET sayıları; yan kolonda bir gösterge tablosu satırıydılar,
            oysa "bugün borsa ne yaptı" sorusunun ilk cevabı onlar. Taşınma
            aynı zamanda iki kolonun dengesini geri kurdu: kahraman ızgaranın
            dışına çıkınca sol kolon 552 piksel kısa kalmıştı ve doldurma
            mekanizmasında kapatacak yalnızca bir gizli satır vardı. */}
        {/* ---- Günün hareketleri ----
             Ön seans / akşam seansı hareketleri ana kolondan buraya geldi:
             panel yalnızca o iki pencerede basılıyordu; şimdi her seansta,
             seansa göre başlık değiştirerek duruyor (`DayMovers`).
             SAĞ KOLONUN BAŞINDA (10 Kasım gecesi). Dünyanın altındaydı;
             "tek tek hangi isimler taşıdı" bugünün ilk ölçüsü, dünya
             piyasaları onun bağlamı. Telefonda haberlerin hemen ardında. */}
        <DrawOnView data-home-section="movers">
          <Suspense fallback={<PanelSkeleton rows={6} footer />}>
            <DayMovers locale={locale} t={t} />
          </Suspense>
        </DrawOnView>



        {/* ---- Teknik görünüm ----
             SİTENİN YAZDIĞI İÇERİĞİN ANA SAYFADA KENDİ YERİ VAR; teknik
             analizin yoktu ve ona yalnızca alt bilgiden ulaşılıyordu. Panel
             yan kolonda çünkü içeriği okunacak bir metin değil bir ölçü: on iki
             hissenin görüş dağılımı ve kimin hangi görüşte olduğu. Ana kolonda
             denendi ve ölçüldü: 292 piksel ana kolonu yan kolondan 1440'ta 345,
             1024'te 543 piksel uzun bırakıyordu (11 Eylül akşamının verisi).
             Hareketlerle aynı sorunun iki yarısı ("bugün hangi isim taşıdı" /
             "o isimlerde plan ne"): ölçünün ardında, bugünün parçasının
             sonunda. Pano boşsa panel hiç basılmıyor, yer tutucu yok. */}
        <DrawOnView data-home-section="technical">
          <Suspense fallback={null}>
            <TechnicalPanel locale={locale} t={t} />
          </Suspense>
        </DrawOnView>

        {/* ÇİZİMLER GÖRÜNÜNCE OYNAR (10 Kasım): veri çizimi taşıyan panellerin
            sarmalı `DrawOnView` — ek kutu değil, aynı `data-home-section`
            sarmalının kendisi (boş kalınca `:empty` ile ızgaradan düşmeye
            devam eder). Gerekçe ve eşik bileşende. */}
        {/* ---- Portföy ya da Piyasa Nabzı ----
             Portföyü olmayan okuyucuda aynı yuvaya kompakt Nabız giriyor;
             yuva boş kalsaydı kolon dengesi yalnızca portföy tutanlar için
             kurulurdu (ölçüm ve gerekçe `PortfolioSlot`). Yükleme yedeği iki
             hâlin ortak iskeleti: başlık ve üç satır.
             10 KASIM GECESİ: SAĞ KOLONA, DÜNYANIN ARDINA. Mercek'in altında
             ana kolondaydı; nabız günün dokusu (oynaklık, momentum,
             genişlik), dünün okuması değil. Telefonda dünya ile teknik
             arasında.
             İKİNCİ DÜZEN TURU (10 Kasım): teknik görünümün ardı. Giriş
             yapmış okurun portföyü bir tur rayın başındaydı; sahibi "çok
             üstte" dedi.
             PORTFÖY SOL KOLONDA (10 Kasım, sahibinin ekran görüntüsü: "böyle
             bir boşluk var, istersen portföyü sol tarafa alalım"). Giriş
             yapmış okurda portföy kartı (≈850 piksel, günlük taramayla daha
             uzun) ve favoriler sağ raya biniyor, sol kolon ~800 piksel erken
             bitiyordu (canlı, 1440+). Kart artık sol kolonun alt parçasının
             başında (aşağıda) ve orada iki sütunlu açılıyor; telefonda DOM
             sırası aynı: teknik görünümün hemen ardında. Burada yalnız
             misafirin Nabız'ı kalıyor; misafirin dengesi ölçülüydü. */}
        {signedIn ? null : (
          <DrawOnView id="portfoy-ozeti" data-home-section="portfolio">
            <Suspense fallback={<PanelSkeleton rows={3} />}>
              <PortfolioSlot locale={locale} t={t} />
            </Suspense>
          </DrawOnView>
        )}

        {/* ---- Favoriler (giriş yapmış okuyucu) ----
             Liste gerçekten onun listesi. Bir dönem bugünün hareketlerinin
             hemen ardındaydı, bir tur portföyle rayın başında; ikinci düzen
             turundan beri portföyün hemen ardında. Giriş yapmamış okuyucuya aynı panel
             bir davet satırı ve o sağ kolonun en dibinde (aşağıda). Yer
             sayfada seçiliyor (`signedIn`); eskiden `:has(a[href$="/giris"])`
             + `order` ile telefonda kaydırılıyordu. */}

        {signedIn ? (
          <div data-home-section="watchlist">
            <Suspense fallback={<PanelSkeleton rows={3} />}>
              <WatchlistSummary locale={locale} t={t} />
            </Suspense>
          </div>
        ) : null}

        {/* Dünya piyasaları: "bugün borsalar ne yapmış" sorusunun ABD'den
            sonraki halkası.
            SAĞ RAYIN BUGÜN PARÇASININ SONUNDA (11 Kasım, sahibinin isteği:
            "dünya piyasaları biraz daha aşağıda olabilir, teknik analiz ve
            favorilerin altında olsun"). Hareketlerin hemen ardındaydı; ABD
            hisseleri (hareketler, teknik, okurun favorileri) önce, dünya
            onların bağlamı. */}
        <DrawOnView id="dunya-piyasalari" data-home-section="world">
          <Suspense fallback={<PanelSkeleton rows={5} footer />}>
            <WorldStrip locale={locale} t={t} />
          </Suspense>
        </DrawOnView>
      </div>

      {/* ================= Sol kolon, alt parça: BİLANÇO VE DÜN =================
          Bugün açıklayanlar, son seansın silüeti, analizler, mercek.
          İKİNCİ DÜZEN TURU (10 Kasım): bilanço panelleri akışın hemen
          ardındaydı (sol kolonun ilk paneli); sahibinin isteği "bugün
          bilanço açıklayanlar o kadar üstte olmasın". Artık özetin ve
          bugünün ölçülerinin altında, bilanço analizleriyle aynı parçada
          (biri "kim açıklıyor", öteki "açıklayanlar ne yaptı"). */}
      <div data-col="main" data-run="past" className={cn(styles.run, styles.runMainPast)}>
        {/* Giriş yapmış okurun portföyü ve günlük taraması (gerekçe sağ rayda,
            Nabız yuvasının üstünde). Geniş kolonda iki sütun: özet solda,
            pozisyonlar sağda (PortfolioSlot.module.css → "GENİŞ KAP"). */}
        {signedIn ? (
          <DrawOnView id="portfoy-ozeti" data-home-section="portfolio">
            <Suspense fallback={<PanelSkeleton rows={3} />}>
              <PortfolioSlot locale={locale} t={t} />
            </Suspense>
          </DrawOnView>
        ) : null}

        {/* ---- Son Seansın Silueti (25 Ekim; 28 Ekim'de iki kolonun altına,
             10 Kasım gecesi dünün parçasına) ----
             Kahramanın hemen altındaydı; sahibi seans açıkken baktı ve dünün
             siluetini bugünün işlemi sandı: "ana sayfa önce bugünü
             anlatmalı" (iPhone ekranı, 28 Ekim 22:29 TR). Sonra iki kolonun
             ALTINDA tam genişlik bir satırdı; telefonda ise Günün
             Hareketleri'nin ardında, teknik görünümün üstünde (yine bugünün
             arasında). Şimdi özetin hemen ardında: ikisi aynı seansı anlatıyor
             ("Dünkü Seans" künyesi, SessionAgeTag.tsx). Sol kolonun 946
             pikseli şeridin istediği genişlik (sahne düzenleri kap eniyle,
             `SkyScene.module.css`; tablette 720–975 aynı ölçek). Gerekçe ve
             veri `SkylineStrip.tsx`; yer tutucu ölçüsünü ayırıyor. */}
        <DrawOnView data-home-section="skyline" className="min-w-0">
          <Suspense fallback={<SkylineStripSkeleton />}>
            <SkylineStrip status={status} locale={locale} t={t} nowMs={nowMs} />
          </Suspense>
        </DrawOnView>

        {/* ---- Mercek ----
             Sitenin başka hiçbir yerde bulunmayan içeriği. Uzun süre en
             altta, dört satırlık bir listeydi; 28 Eylül'de sayfanın üst
             üçte birine, günün özetinin ardına çıktı.
             10 KASIM GECESİ: DÜNÜN PARÇASININ SONUNDA. Yazılar geçmiş
             olayları anlatıyor ("Son Mercek Yazıları") ve telefonda bugünün
             bilançosundan, haberinden ve hareketinden önce okunuyordu.
             Yüzeyi bir dönem accent kenarlık ve çok soluk degradeyle
             ayrışıyordu. 14 KASIM (görsel tur): KUTUSUZ AÇIK BÖLÜM — bölüm
             başlığı, hairline, manşet ve satırlar sayfa zemininde; bloğu
             ayıran manşetin boyu ve rakam karoları (gerekçe
             TodayExperience.module.css → "ÜÇ KAT"). */}
        <div id="mercek-seckisi" data-home-section="stories">
          <Suspense fallback={<SpotlightSkeleton />}>
            <StoriesSpotlight locale={locale} t={t} />
          </Suspense>
        </div>

        {/* ---- Bugün bilanço açıklayanlar ----
             10 Kasım gecesi akışın ve bandın hemen ardına çıkmıştı (önce
             telefonda 8.634. pikseldeydi); sahibi o kadar üstte istemedi —
             yeri yukarıdaki parça notunda.
             MERCEĞİN ALTINDA, ANALİZLERİN ÜSTÜNDE (11 Kasım, sahibinin
             isteği: "bugün bilanço açıklayanlar son mercek yazılarının
             altına gelsin, son analizlerin üstüne"). Bilanço paneli ile
             analizler arka arkaya: "bugün kim açıklıyor" → "açıklayanlar ne
             yaptı". Panel artık akışta saatiyle duranları tekrar etmiyor
             (lib/earnings-today-split.ts), çoğu gün kısa. */}
        <div id="bugun-bilanco" data-home-section="earnings">
          <Suspense fallback={<EarningsTodaySkeleton t={t} />}>
            <EarningsToday locale={locale} t={t} />
          </Suspense>
        </div>

        {/* ---- Son analizler ----
             KOLON DENGESİ ÖLÇÜLEREK KURULDU. Bu panel bir tur yan kolonda
             durdu ve orada yanlış yerdeydi: yan kolon neredeyse SABİT
             yükseklikte, ana kolon ise veriye göre değişiyor. Panel ana
             kolona geçince iki kolon birbirinin etrafında salınıyor ve
             doldurma (yedek satırlar) kalan farkı kapatıyor. İçerik olarak
             "açıklayanlar ne yaptı": dünün parçasında, silüetin ardında.
             MERCEĞİN ALTINDA, SOL KOLONUN DİBİNDE (10 Kasım, sahibinin isteği:
             "son bilanço analizleri merceğin altında olmalı, ekranın en altı
             uygun"). Geçmiş seansların analizleri; kolonun son paneli olduğu
             için kolon dengesini de o kapatıyor (`FillColumn` yedek
             satırları). Telefonda merceğin ardında.
             14 KASIM: kutusuz açık bölüm (Mercek ve haberlerle aynı deyim);
             sütun başlığı listenin tepesinde (LatestAnalyses). */}
        <DrawOnView id="bilanco-analizleri" data-home-section="analyses" className={styles.analyses}>
          <Suspense fallback={<PanelSkeleton rows={5} />}>
            <LatestAnalyses locale={locale} t={t} />
          </Suspense>
        </DrawOnView>

        {/* HAFTAYA BAKIŞ SOL KOLONDA (27 Kasım, sahibinin isteği: "ana sayfa
            her ekran boyutunda iyi durmalı, alanları doğru kullanalım").
            Sağ kolon Teknik Analiz panelinin "bugünkü durum" turuyla (24
            Kasım) uzadı ve 1440'ta soldan ~480 piksel uzun bitiyordu; sol
            kolonun yedek satırları tükenmişti (FillColumn açacak satır
            bulamıyordu). Hafta kutusuz bir zaman çizelgesi, geniş kolonda
            da tablette olduğu gibi tam genişlikte okunuyor; ölçüm
            TodayExperience.module.css → "ARKA PLAN DENGESİ". */}
        {/* ---- Ekonomik takvim: AKIŞA KATILDI (10 Kasım gecesi, düzen turu) ----
             Burada "Bugünün Takvimi" paneli dururdu (9 Ekim'den beri boş
             günde basılmıyordu; bir dönem ana kolondaydı, sonra haftaya
             bakışın komşusu). Kaldırıldı: bugünün ekonomik verileri sayfanın
             ikinci bloğu "Bugünün Akışı"nda saatleri, beklentisi ve sonucuyla
             zaten duruyor (aynı `economic_events` satırları,
             lib/day-flow-data.ts) ve panel aynı iki TÜFE satırını telefonda
             9.700. pikselde ikinci kez okutuyordu (canlı, 10 Kasım). Bölünme
             artık net: BUGÜN akışta, YARIN VE SONRASI aşağıdaki "Haftaya
             Bakış"ta. Telefonda 173 piksel (390), rayda 121–241 piksel
             kısalıyor. */}
        {/* KUTUSUZ (14 Kasım, görsel tur): üç satırlık kısa liste, kutu
            içeriğinden ağırdı (gerekçe TodayExperience.module.css → "ÜÇ KAT").
            21 ARALIK 2026: YENİDEN PANEL (sahibinin sözü: "Butasi da hava
            duruyormus gibi duruyor"). Liste gün başına altı şirkete ve
            yedek satıra büyüdü; kutusuz hâli zeminde yüzen bir ızgaraydı.
            Artık bir veri aracı (gün + bilanço tepsisi + önem), "ÜÇ KAT"ın
            2. katında; gerekçe WeekAhead.module.css → "PANELE OTURDU". */}
        <Panel data-home-section="week">
          <PanelHeader
            title={t.today.weekAhead}
            tone="title"
            action={<PanelLink href="/takvim">{t.nav.calendar}</PanelLink>}
          />
          <Suspense fallback={<ListSkeleton rows={3} />}>
            <WeekAhead locale={locale} t={t} />
          </Suspense>
        </Panel>
      </div>

      {/* ================= Sağ kolon, alt parça: ARKA PLAN =================
          Günün grafiği (önceki seans), faiz, makro, takvim, hafta, oyun ve
          giriş daveti. */}
      <div data-col="side" data-run="past" className={cn(styles.run, styles.runSidePast)}>
        {/* ---- Günün Grafiği (24 Ekim) ----
             Grafik önceki seansı anlatıyor, "Dünkü Seans" künyesiyle
             (`SessionAgeTag`); bir dönem teknik panelin üstündeydi (28 Ekim,
             sahibinin isteği). 10 Kasım gecesi dünün tarafına geçti: sağ
             kolonun alt parçasının başında, telefonda mercekten sonra. Kayıt
             yoksa panel basılmıyor (yedek `null`). */}
        {/* Çubukları (`thumb-bar`) görünce çizilir; önce düz sarmaldı ve
            çizim ekranın altında görülmeden bitiyordu (ölçüm `DrawOnView`). */}
        <DrawOnView data-home-section="daily-chart">
          <Suspense fallback={null}>
            <DailyChartPanel locale={locale} t={t} nowMs={nowMs} />
          </Suspense>
        </DrawOnView>

        <DrawOnView data-home-section="yields">
          <Suspense fallback={<PanelSkeleton rows={3} footer />}>
            <YieldCard locale={locale} t={t} />
          </Suspense>
        </DrawOnView>

        {/* Burada bir "Petrol ve Korku Endeksi" kartı vardı; kaldırıldı.
            Brent, FRED'in EIA spot serisinden geliyordu ve o seri günlerce
            geriden yayımlanıyor: 4 Ağustos'ta ekranda 27 Temmuz'un fiyatı
            duruyordu, aradaki pencerede varil 92'den 80'e inmişti. Bir
            fiyatı büyük puntoyla bir hafta geriden göstermek, küçük puntoda
            tarihini yazarak kurtarılamaz. Ücretsiz sağlayıcılarımızın
            hiçbirinde canlı emtia spotu yok, o yüzden metrik düştü.
            Korku Endeksi (VIX) ise günlük geliyor ve yaşıyor: alt şeritte
            her sayfada, /piyasalar'da bantlı göstergesiyle. */}
        <DrawOnView data-home-section="macro">
          <Suspense fallback={<PanelSkeleton rows={3} footer />}>
            <MacroSummary locale={locale} t={t} />
          </Suspense>
        </DrawOnView>


        {/* ---- Hisseyi Bil (24 Ekim; 25 Ekim'de buraya indi) ----
             Bir dönem seans zilinin altında, ızgaranın DIŞINDA tam genişlik
             bir şeritti: sayfanın üst kısmında pano başlamadan 102 piksel
             (telefonda 142–156) bir oyun daveti duruyordu. Sahibinin isteği:
             "daha aşağılara, daha az yer kaplayan kompakt bir yere". Kart
             kapsayıcısına göre iki satıra iniyor; arka planın sonunda.
             Ölçümler `PuzzleTeaser.tsx`. */}
        <PuzzleTeaser day={puzzleDay} number={puzzleNumber(puzzleDay)} labels={puzzleTeaserLabels(t.stockPuzzle)} />

        {/* GİRİŞ YAPMAMIŞ OKUYUCUNUN FAVORİLERİ EN DİPTE (24 Eylül). Panel
            onun için bir davet satırı; günün bilançolarından ve
            analizlerden önce durması, sayfanın asıl içeriğine varmadan bir
            girişle karşılaşmak demekti. */}
        {signedIn ? null : (
          <div data-home-section="watchlist">
            <Suspense fallback={<PanelSkeleton rows={3} />}>
              <WatchlistSummary locale={locale} t={t} />
            </Suspense>
          </div>
        )}
      </div>

      {/* ---- Öne çıkan haberler ----
           TAM GENİŞLİK BANT, KUTU DEĞİL. Haberler bir süre sol kolonda,
           analizlerin altında, altı satırlık düz bir listeydi: sayfanın en
           son gördüğün ve en az tasarlanmış bloğuydu, üstelik sağında 470
           piksel boş oluk duruyordu. İki şey birden değişti: blok iki
           kolonun ALTINA indi ve genişliğin tamamını aldı; başlığı da bir
           panel başlığı değil BÖLÜM başlığı oldu — kutu yok, altında
           hairline var.
           10 KASIM GECESİ: BUGÜNÜN KOLONUNA ÇIKTI. Bant sayfanın EN DİBİNDEYDİ
           (390'da 11.686. piksel, 1440'ta 6.321) ve günün haberine dünün
           özeti, silüeti ve arka plan ölçülerinden sonra varılıyordu.
           Şimdi bilançonun ardında, sol kolonun ilk parçasında: 946 piksel
           tabletteki tam genişlikle aynı ölçek (768–1023), ızgara orada
           kanıtlı. Bölüm başlığı ve hairline kaldı; telefonda üç haber
           (TopNews.module.css).
           İKİNCİ DÜZEN TURU (10 Kasım): YENİDEN İKİ KOLONUN ALTINDA, tam
           genişlik bant (sahibinin isteği: "haberler yine altta olsun").
           Telefonda da arka plan ölçülerinin ardında, seans zilinden önce. */}
      <section data-home-section="news" data-rise-scope id="haber-akisi" className={cn(styles.news, styles.wideRow, "min-w-0")}>
        {/* Başlık satırı öteki açık bölümlerle (Mercek, analizler) AYNI
            kalıp: üstte hairline (`.sectionHead`); tam genişlik bant olduğu için
            başlık bölüm basamağında (`.sectionTitle`, 14 Kasım). */}
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>
            {t.today.topNews}
          </h2>
          <div className="flex shrink-0 items-center gap-3">
            {/* KÜNYE DAR EKRANDA YOK. Türkçesi ("SON 40 HABERDEN SEÇİLDİ")
                büyük harfle 154 piksel tutuyor; başlık ve bağlantıyla
                birlikte 382 piksel ediyor ve 420 pikselin altındaki her
                telefonda üçü de ikişer satıra kırılıyordu — sayfanın
                kapanış bölümü üç satırlık düzensiz bir bloğa dönüşüyordu.
                Seçkinin nasıl yapıldığı bir künye, manşet değil. */}
            <span className="plate hidden whitespace-nowrap text-nano sm:inline">
              {/* Havuz büyüklüğü SABİTTEN geliyor: metinde "40" yazılıydı ve
                  `TOP_NEWS_POOL` değişirse künye sessizce yalan söylerdi. */}
              {/* Künyedeki sayı yedeklerin havuzu: seçki son 40 haberden,
                  manşetin yanını dolduran yedekler son 80'den geliyor
                  (TopNews). Ekrandaki her haber için doğru olan büyük sayı. */}
              {t.today.topNewsNote.replace("{n}", String(TOP_NEWS_FILL_POOL))}
            </span>
            <PanelLink href="/haberler" className="whitespace-nowrap">
              {t.common.showAll}
            </PanelLink>
          </div>
        </div>
        <Suspense fallback={<NewsGridSkeleton />}>
          <TopNews locale={locale} t={t} />
        </Suspense>
      </section>

      {/* SEANS ZİLİ (12 Ekim): zilin ne zaman ve neden çaldığını anlatan
          açıklayıcı figür (anatomy). Kahramandaki mürekkep zili yerinde; bu
          bölüm İKİ KOLONLU IZGARANIN DIŞINDA, tam genişlikte: ızgaranın
          kolonları ölçülü bir dengede ve araya giren panel ötekinde kendi boyu
          kadar boşluk açardı. Saatler aynı `status`tan.
          10 KASIM GECESİ: SAYFANIN SONUNA. Akışın hemen ardındaydı ve
          telefonda bugünün bütün içeriğini 576 piksel aşağı itiyordu; her
          gün aynı şeyi anlatan bir açıklayıcı, günün verisi değil. Tam
          genişlik satırı korunuyor, yalnız iki kolonun altında.
          DÜZEN TURUNDA YERİ TARTIŞILDI VE KALDI (10 Kasım gecesi). Adaylar:
          akışın ardı (telefonda bugünü yine 576+ piksel iter — sahibinin
          itirazı), sağ ray (figürün ≥1024 düzeni medya sorgusuyla iki
          kolonlu, 350 piksellik rayda kırılır — components/figures/
          session-bell/bell.css), iki kolonun arası (kolonlar o satırda eşit
          bitmek zorunda; bugün parçaları 1440'ta ~900 / ~2.100, doldurucu
          kapatamaz, boşluk açılır). Sayfanın kapanışında anlamı da var:
          günün nasıl işlediği ve sıradaki zil — "yarın 17:30". */}
      <Panel data-home-section="session-bell" className={styles.wideRow}>
        <PanelHeader title={t.sessionBell.title} />
        {/* Geri sayım hapı burada kapalı (28 Kasım, Görsel Tur 5): aynı
            sayaç sayfanın kahramanında 92 puntoyla duruyor; panelin altında
            ikinci kez "Açılışa 3 sa 12 dk" okunuyordu. Hap gezinirken,
            oynatırken ve zil çalınca yine görünür (live.tsx). */}
        {/* Telefonda katlı (29 Kasım, Tur 9): kahraman aynı geri sayımı ve
            seans şeridini zaten taşıyor — gerekçe SessionBellFold.tsx. */}
        <SessionBellFold hint={t.sessionBell.foldHint} open={t.sessionBell.foldOpen} close={t.sessionBell.foldClose}>
          <SessionBellFigure status={status} nowMs={nowMs} locale={locale} t={t} countdown={false} />
        </SessionBellFold>
      </Panel>

      {/* Kolon dengeleyici — hiçbir şey çizmez. Kolonların dibini ve
          parçalarının arasını ölçüp yedek satırları açıyor. Sayfa
          seviyesinde TEK KEZ duruyor: bir dönem favoriler listesinin
          içindeydi ve o yüzden yalnızca sağ kolonu doldurabiliyordu. */}
      <FillColumn />

      {/* ---- Kaynak künyesi ---- */}
      <footer data-home-section="sources" className={cn(styles.wideRow, "flex flex-wrap justify-between gap-x-6 gap-y-1 pt-2 text-tiny text-muted max-sm:px-(--panel-inset)")}>
        {/* Ayraç sonraki söze bağlı (28 Kasım, Görsel Tur 5): 390'da satır
            "Finnhub ·" diye noktadan sonra kırılıyordu. Noktadan sonra
            bölünmez boşluk; kırılım noktanın önünde. */}
        {/* Telefonda yalnız ikinci cümle (22 Aralık 2026): sağlayıcı satırı
            hemen altındaki site alt bilgisinde de yazıyor. Panellerin
            damgası telefonda susuyor (`DataStamp quiet`), gecikme bilgisinin
            yeri burası. */}
        <span className="max-sm:hidden">{t.today.sourceLine.replaceAll(" · ", " \u00b7\u00a0")}</span>
        <span>{t.today.sourceNote.replaceAll(" · ", " \u00b7\u00a0")}</span>
      </footer>
    </div>
    </MotionExperience>
  );
}
