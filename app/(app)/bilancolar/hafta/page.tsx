import type { Metadata } from "next";
import { cache, Suspense, type CSSProperties } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, CaretDown, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { GuideHint } from "@/components/article/GuideHint";
import { SectionArt } from "@/components/brand/SectionArt";
import { ShareButton } from "@/components/article/ShareButton";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import { EarningsTabs } from "@/components/earnings/EarningsTabs";
import { WeekBoard } from "@/components/earnings/week/WeekBoard";
import { WeekOverview } from "@/components/earnings/week/WeekOverview";
import { weekOverview } from "@/components/earnings/week/week-overview";
import overview from "@/components/earnings/week/WeekOverview.module.css";
import styles from "@/components/motion/DirectoryExperience.module.css";
import board from "@/components/earnings/week/WeekBoard.module.css";
import { WeekSchedule } from "@/components/earnings/week/WeekSchedule";
import { CompanyCards } from "@/components/ui/CompanyCards";
import {
  buttonClass,
  DataError,
  DataStamp,
  EmptyState,
  Panel,
  PanelHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { auth } from "@/auth";
import { getAnalysisBadges, getUserSymbols } from "@/lib/data";
import {
  currentWeekStart,
  parseWeekParam,
  weekRangeLabel,
  WEEK_DAYS,
  WEEK_MAX_NAMES,
} from "@/lib/earnings-week";
import { getEarningsWeek } from "@/lib/earnings-week-data";
import { WEEK_OG_SIZES } from "@/lib/earnings-week-og";
import { getDictionary, getI18n, getLocale, type Dictionary, type Locale } from "@/lib/i18n";
import { LOCALES } from "@/lib/i18n/config";
import { ogLocale } from "@/lib/page-meta";
import { withLocale } from "@/lib/i18n/routing";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { displayZone, zoneDateKey } from "@/lib/session-clock";
import { absoluteUrl, pageAlternates } from "@/lib/site";

/**
 * Haftalık Bilanço Takvimi — `/bilancolar/hafta` (+ `?hafta=YYYY-MM-DD`).
 *
 * DÖRDÜNCÜ SEKME (29 Eylül). Sahibi haftayı ayrı bir sekmede, üstünde
 * "en çok beklenenler" tarzı grafiksel bir ızgarayla istedi. Sayfa artık
 * üç panel: En Çok Beklenenler (günler sütun, açılış öncesi / kapanış
 * sonrası şerit, karo boyu piyasa değeri), Haftanın Takvimi (gün gün tam
 * liste, beklenti ve gerçekleşen) ve paylaşım görselleri. Varsayılan hafta
 * içinde bulunulan iş haftası (`currentWeekStart`, gerekçesi orada).
 *
 * Sekme çubuğu telefonda (29 Eylül, ölçüldü): dört sekme 390 pikselde
 * 344 piksel, kap 352 — sığıyor (TR ve EN). 360'ta 8 piksel (EN 4) taşıyor
 * ve çubuk kayıyor; `TabBar` bunu zaten taşıyor, sayfaya yatay taşma 0.
 * Aşağıdaki paragraf ESKİ kararın kaydı:
 *
 * TAKVİMİN BİR GÖRÜNÜMÜ, DÖRDÜNCÜ SEKME DEĞİL. Sekme çubuğu aynı listenin
 * üç görünümünü taşıyor (takvim, analizler, takip) ve telefonda üç sekme
 * zaten satırı dolduruyor. Bu sayfa takvimin SEÇİLMİŞ bir haftası ve
 * paylaşılacak bir çıktı: `/bilancolar` takvim sekmesinden bağlanıyor,
 * burada da sekme çubuğu Takvim'i etkin gösteriyor — okuyucu hangi
 * bölümde olduğunu kaybetmiyor, çubuk da dördüncü bir sekmeye sıkışmıyor.
 *
 * YENİDEN KURULUM (21 Aralık 2026, sahibinin sözü: "Cok karisik ve hic
 * gorsel durmuyo iyilestirmemiz gerek bu kabul edilemez"). Sekmenin işi
 * haftayı tek bakışta özetlemek ve paylaşılabilir seçkiyi vermek: tepe
 * paneli Takvim sekmesinin ufkuyla aynı gün kartları (`WeekOverview`),
 * gün gün takvimde büyükler ortak şirket satırı, kalanlar tek "Diğer N
 * Şirket" açılırı (`WeekSchedule`); takvimin altındaki iki açıklama
 * paragrafı kalktı. Seçki ve paylaşım görselleri aynen duruyor.
 *
 * Sayfa ile iki görsel AYNI veriyi okuyor (`getEarningsWeek`): görselde
 * görünen her şirket sayfada da var; sayfa görselin kırptığı "+N"leri de
 * gösteriyor.
 */

const FILE_PREFIX = "aciliszili-bilanco-haftasi";

function imagePath(kind: "yatay" | "dikey", monday: string): string {
  return `/bilancolar/hafta/gorsel?boyut=${kind}&hafta=${monday}`;
}

function pagePath(monday: string, explicit: boolean): string {
  return explicit ? `/bilancolar/hafta?hafta=${monday}` : "/bilancolar/hafta";
}

export async function generateMetadata(
  props: PageProps<"/bilancolar/hafta">,
): Promise<Metadata> {
  const search = await props.searchParams;
  const param = typeof search.hafta === "string" ? parseWeekParam(search.hafta) : null;
  const monday = param ?? currentWeekStart(todayEt());
  const locale = await getLocale();
  const t = getDictionary(locale);
  const w = t.earningsExtra.week;
  const range = weekRangeLabel(monday, locale);
  return {
    title: w.metaTitle.replace("{range}", range),
    description: w.metaDescription.replace("{range}", range),
    alternates: pageAlternates(pagePath(monday, param !== null), locale),
    /* PAYLAŞIM KARTI HAFTANIN KENDİ GÖRSELİ. Dosya tabanlı OG kuralı sorgu
       görmediği için görsel bir Route Handler ve adresi burada veriliyor
       (gerekçe `gorsel/route.tsx`). `openGraph` kökle derin birleşmiyor;
       marka satırı elle (bkz. `articleOpenGraph`). */
    openGraph: {
      type: "website",
      siteName: t.brand.name,
      locale: ogLocale(locale),
      alternateLocale: LOCALES.filter((l) => l !== locale).map(ogLocale),
      images: [
        {
          url: absoluteUrl(imagePath("yatay", monday), locale),
          ...WEEK_OG_SIZES.landscape,
          alt: w.landscapeAlt.replace("{range}", range),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      images: [absoluteUrl(imagePath("yatay", monday), locale)],
    },
  };
}

/**
 * Haftanın verisi istek içinde TEK okuma: kahramanın nabzı ve pano ayrı
 * Suspense sınırlarında ama aynı listeyi çiziyor (CLAUDE.md "Veri
 * dürüstlüğü" 3). Alttaki `getEarningsBetween` ve `getSymbolNames` zaten
 * önbellekli; bu sarmal seçimin kendisini de (sıralama, süzgeç) iki kez
 * koşturmuyor.
 */
const loadWeek = cache(getEarningsWeek);

type ImageKind = "yatay" | "dikey";

const IMAGE_KINDS: { kind: ImageKind; size: "landscape" | "portrait" }[] = [
  { kind: "yatay", size: "landscape" },
  { kind: "dikey", size: "portrait" },
];

function downloadName(monday: string, size: "landscape" | "portrait"): string {
  const dims = WEEK_OG_SIZES[size];
  return `${FILE_PREFIX}-${monday}-${dims.width}x${dims.height}.png`;
}

/**
 * İLK BAYT VERİYİ BEKLEMİYOR. Sayfa bir dönem takvimi ve sembol tablosunu
 * okuyup ancak ondan sonra ilk baytı gönderiyordu (soğuk önbellekte 252 ms,
 * 28 Eylül ölçümü). Kapak, sekme çubuğu, hafta seçimi ve indirme eylemleri
 * veriye bağlı değil — hepsi adresteki haftadan çıkıyor; yalnızca nabız ve
 * pano Suspense içinde akıyor ve yedekleri aynı ızgarayı tutuyor.
 */
export default async function EarningsWeekPage(props: PageProps<"/bilancolar/hafta">) {
  const search = await props.searchParams;
  const param = typeof search.hafta === "string" ? parseWeekParam(search.hafta) : null;
  // Sorgu işlem günüyle, Bugün ve Yarın rozetleri okurun günüyle.
  const now = new Date();
  const today = todayEt(now);
  const thisMonday = currentWeekStart(today);
  const monday = param ?? thisMonday;

  const { locale, t } = await getI18n();
  const readerToday = zoneDateKey(now, displayZone(locale));
  const w = t.earningsExtra.week;
  const range = weekRangeLabel(monday, locale);

  const weekHref = (target: string) =>
    target === thisMonday ? "/bilancolar/hafta" : `/bilancolar/hafta?hafta=${target}`;

  return (
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      {/* BAŞLIK BÖLÜMÜN ADI, açıklama bu sekmenin: öteki üç sekmenin kuralı
          (gerekçe `app/(app)/bilancolar/page.tsx`). "Haftalık Bilanço
          Takvimi" adı sayfa başlığında (metadata) ve görselde kalıyor. */}
      {/* 14 Kasım (SEO ikinci tur): `h1` artık bu sekmenin aranan adı,
          "Haftalık Bilanço Takvimi" — `<title>` ve görselle aynı. Öteki üç
          sekme bölüm adını taşımaya devam ediyor; yukarıdaki kural bu
          sekmede bilerek bozuldu (dört sayfa aynı `h1`i taşıyordu). */}
      <DirectoryHeader
        section="/bilancolar"
        title={w.title}
        tabs={<EarningsTabs active="week" t={t} inHeader />}
      >
        {/* EYLEMLER KAHRAMANDA. Görseller sayfanın en altındaydı ve indirme
            bağlantısı ancak iki panel aşağıda bulunuyordu; oysa bu sayfanın
            işi paylaşılacak bir çıktı. Adresler haftadan çıkıyor, veriyi
            beklemiyor. */}
        <div className={board.heroActions}>
          {IMAGE_KINDS.map((image) => (
            <a
              key={image.kind}
              href={withLocale(imagePath(image.kind, monday), locale)}
              download={downloadName(monday, image.size)}
              aria-label={`${w.download} · ${image.kind === "yatay" ? w.downloadLandscape : w.downloadPortrait}`}
              className={buttonClass({
                variant: image.kind === "yatay" ? "primary" : "ghost",
                size: "md",
              })}
            >
              <DownloadSimple size={16} weight="bold" aria-hidden />
              {image.kind === "yatay" ? w.downloadLandscape : w.downloadPortrait}
            </a>
          ))}
          <ShareButton
            preview={<span className="w-16 shrink-0 [&_img]:w-full"><SectionArt section="/bilancolar" /></span>}
            compactOnMobile
            url={absoluteUrl(pagePath(monday, true), locale)}
            title={`${w.title} · ${range}`}
            labels={{ ...t.share, title: w.shareTitle }}
            className={board.heroShare}
          />
        </div>
      </DirectoryHeader>


      {/* ---- Seçim şeridi: hangi hafta, öteki haftalar ----
          Bağlantılar `scroll={false}`: hafta değiştiren okuyucu sayfanın
          başına fırlamasın (CLAUDE.md, sayfa içi süzgeç kuralı). */}
      <Panel className={overview.frame} aria-labelledby="week-range">
        <header className={overview.heading}>
          <h2 id="week-range">{range}</h2>
          <nav aria-label={w.navLabel} className={overview.nav}>
            <Link href={weekHref(addEtDays(monday, -7))} scroll={false} aria-label={w.prevWeek}>
              <ArrowLeft size={17} weight="bold" aria-hidden />
              <span>{w.prevWeek}</span>
            </Link>
            {monday !== thisMonday && (
              <Link href={weekHref(thisMonday)} scroll={false}>{w.thisWeek}</Link>
            )}
            <Link href={weekHref(addEtDays(monday, 7))} scroll={false} aria-label={w.nextWeek}>
              <span>{w.nextWeek}</span>
              <ArrowRight size={17} weight="bold" aria-hidden />
            </Link>
          </nav>
        </header>
        {/* Hafta değiştiğinde eski sayıları yeni tarih altında göstermemek
            için sınır haftayla değişir. Takvim oturumu veya analiz
            rozetlerini beklemez. */}
        <Suspense key={monday} fallback={<Skeleton className={overview.skeleton} />}>
          <OverviewBody monday={monday} locale={locale} t={t} today={readerToday} />
        </Suspense>
      </Panel>

      {/* 25 Ekim'de 390 px'de 602 px olan kapaktaki Günlere Göre
          grafiği ayrı panele taşınmıştı. Artık tarih, seans ve logolar
          yukarıdaki tek yüzeyde. Pano yalnızca paylaşım görselleri için
          seçilmiş şirketleri içerdiğinden ayrı bir katlamada kalır. */}
      {/* YEDEK BİR EKRAN BOYU YER TUTUYOR (25 Ekim, ikinci tur). Kapak
          kompakt banda inince yedeğin altındaki rehber ipucu ve alt bilgi
          ilk ekrana girdi; gerçek gövde (pano + gün gün tam takvim) her
          zaman ekrandan uzun ve indiğinde ikisini ekran dışına itiyordu:
          1920×1080'de CLS 0,17 (ölçüldü). Yer tutucu bir ekran boyu;
          gövde ondan kısa kalmıyor. */}
      <Suspense
        key={`schedule-${monday}`}
        fallback={
          <div className={board.bodyFallback}>
            <Skeleton className="h-14" />
            <Panel className="mt-5">
              <PanelHeader title={t.earningsWeek.scheduleTitle} />
              <Skeleton className="h-96" />
            </Panel>
          </div>
        }
      >
        <WeekBody monday={monday} range={range} today={today} readerToday={readerToday} locale={locale} t={t} />
      </Suspense>

      <GuideHint headerArt="bilancolar" label={t.guide.contextLabel} locale={locale} slugs={["bilanco"]} />
    </MotionExperience>
  );
}

async function OverviewBody({ monday, locale, t, today }: {
  monday: string; locale: Locale; t: Dictionary; today: string;
}) {
  const week = await loadWeek(monday, locale);
  const w = t.earningsExtra.week;
  const e = t.earningsWeek;
  const h = t.calendarVisuals.horizon;
  // Okuma hatasının ve boş haftanın mesajı bir kez, aşağıda gösterilir.
  if (week.failed || !week.total) return null;
  return (
    <WeekOverview
      today={today}
      monday={monday}
      data={weekOverview(week.schedule, locale)}
      labels={{
        all: e.weekTotal, bmo: w.beforeOpen, amc: w.afterClose, other: e.weekOther,
        sessions: e.weekSessions, list: e.weekDayList,
        closed: h.marketClosed, closedShort: h.closedShort, empty: h.emptyDay,
        today: t.calendar.today, dayCountOne: h.dayCountOne, dayCountMany: h.dayCountMany,
        more: h.moreCompanies,
        windows: { bmo: w.beforeOpen, dmh: t.earnings.duringMarket, amc: w.afterClose },
      }}
    />
  );
}

async function WeekBody({
  monday,
  range,
  today,
  readerToday,
  locale,
  t,
}: {
  monday: string;
  range: string;
  today: string;
  readerToday: string;
  locale: Locale;
  t: Dictionary;
}) {
  const w = t.earningsExtra.week;
  const e = t.earningsWeek;
  const friday = addEtDays(monday, WEEK_DAYS - 1);
  /* ÜÇ OKUMA TEK TURDA (20 Ekim). Rozetler ve takip listesi haftanın
     okumasını bekliyordu; ikisi de ona bağlı değil — rozet aralıkla
     yetiniyor (`getAnalysisBadges` künyesi), takip listesi oturumla. */
  const [week, userSymbols, badges] = await Promise.all([
    loadWeek(monday, locale),
    auth().then((session) =>
      session?.user?.id ? getUserSymbols(session.user.id) : ([] as string[]),
    ),
    getAnalysisBadges(null, locale, { from: monday, to: friday }),
  ]);
  const listedSymbols = week.schedule.flatMap((day) => day.listed.map((row) => row.symbol));
  const tileSymbols = week.days.flatMap((day) =>
    [...day.bmo, ...day.amc, ...day.other].map((row) => row.symbol),
  );
  const allSymbols = [...new Set([...tileSymbols, ...listedSymbols])];
  const watchSet = new Set(userSymbols);

  /* OKUNAMAYAN TAKVİM BOŞ BİR HAFTA DEĞİL (gerekçe `getEarningsBetweenResult`):
     ne mozaik ne gün gün "bilanço yok" satırları basılıyor. */
  if (week.failed) {
    return (
      <Panel>
        <PanelHeader title={e.anticipatedTitle} />
        <DataError message={e.errorTitle} hint={e.errorHint} />
      </Panel>
    );
  }

  const labels = { landscape: w.imageLandscape, portrait: w.imagePortrait };
  const alts = { landscape: w.landscapeAlt, portrait: w.portraitAlt };
  /* Sütun oranı = görselin en/boy oranı: iki görsel aynı yükseklikte biter
     (gerekçe WeekBoard.module.css → .images). */
  const ratio = (size: "landscape" | "portrait") =>
    WEEK_OG_SIZES[size].width / WEEK_OG_SIZES[size].height;
  const imageColumns = `minmax(0, ${ratio("landscape")}fr) minmax(0, ${ratio("portrait")}fr)`;

  return (
    <>
      {/* Şirket kartı: mozaiğin karoları ve takvimin adıyla listelenen
          satırları. Sembol tablosu haftanın okumasından (`week.meta`),
          ikinci bir tur yok; kotasyon akışla iniyor. */}
      <Suspense fallback={null}>
        <CompanyCards symbols={allSymbols} names={week.meta} />
      </Suspense>

      {week.picked > 0 ? (
        <Panel>
          <details className={overview.selection}>
            <summary>
              <h2>{week.picked === 1 ? e.weekSelectionOne : e.weekSelection.replace("{count}", String(week.picked))}</h2>
              <CaretDown size={17} weight="bold" aria-hidden />
            </summary>
            <div className={`${board.boardPanel} ${overview.selectionBody}`}>
              <WeekBoard
                days={week.days}
                badges={badges}
                watchSet={watchSet}
                locale={locale}
                t={t}
                today={readerToday}
              />
            </div>
            <div className={board.notes}>
              <p>{w.noteSelection.replace("{max}", String(WEEK_MAX_NAMES))}</p>
              <p>{e.noteTiers}</p>
            </div>
          </details>
        </Panel>
      ) : week.total === 0 && (
        <Panel>
          <EmptyState title={w.empty} hint={w.emptyHint} scene="chart" />
        </Panel>
      )}

      {week.total > 0 && (
        <Panel>
          <PanelHeader
            title={e.scheduleTitle}
            meta={w.countCompanies.replace("{count}", String(week.total))}
          />
          <WeekSchedule
            schedule={week.schedule}
            badges={badges}
            watchSet={watchSet}
            today={today}
            readerToday={readerToday}
            locale={locale}
            t={t}
          />
          {/* AÇIKLAMA PARAGRAFLARI KALKTI (21 Aralık 2026, sahibinin sözü:
              "gereksiz detaylar var"; bilanco-brif: lejantsız anlaşılır
              ekran). Kuralı ("1 Mr $ üstü adıyla, kalanı açılırda") ve
              saatin anlamı ("Kapanış 00:00 TR") satırın kendisi söylüyor;
              sapma yüzdesi rengi ve `title`ıyla. */}
        </Panel>
      )}

      {week.picked > 0 && (
        <Panel>
          <PanelHeader title={w.imagesTitle} meta={w.countCompanies.replace("{count}", String(week.picked))} />
          <div
            className={board.images}
            style={{ "--image-columns": imageColumns } as CSSProperties}
          >
            {IMAGE_KINDS.map((image) => {
              const src = withLocale(imagePath(image.kind, monday), locale);
              const dims = WEEK_OG_SIZES[image.size];
              return (
                <figure key={image.kind} className={board.imageFigure}>
                  <div className={board.imageFrame}>
                    {/* `unoptimized`: görsel zaten bu sunucunun ürettiği bir
                        PNG ve adresi sorgu taşıyor; iyileştiriciden geçmesi
                        hem gereksiz hem `localPatterns` kaydı isterdi.
                        Tembel yükleme `next/image`in varsayılanı — iki kart
                        yalnızca panele inilince çiziliyor. */}
                    <Image
                      src={src}
                      alt={alts[image.size].replace("{range}", range)}
                      width={dims.width}
                      height={dims.height}
                      unoptimized
                    />
                  </div>
                  <figcaption className={board.imageCaption}>
                    <span>{labels[image.size]}</span>
                    <a
                      href={src}
                      download={downloadName(monday, image.size)}
                      className={board.download}
                    >
                      <DownloadSimple size={15} weight="bold" aria-hidden />
                      {w.download}
                    </a>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </Panel>
      )}

      <DataStamp className="px-(--panel-inset)" source="finnhub" at={week.updatedAt} locale={locale} labels={t.data} />
    </>
  );
}
