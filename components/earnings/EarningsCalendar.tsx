import { Suspense, type CSSProperties } from "react";
import { Clock, MoonStars, Sun, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { CompanyCards } from "@/components/ui/CompanyCards";
import styles from "./EarningsCalendar.module.css";
import { type TimingTone, LogoTile } from "@/components/ui/primitives";
import { AnalysisBadge } from "@/components/earnings/AnalysisBadge";
import { AddToCalendar } from "@/components/earnings/AddToCalendar";
import { AlsoReporting } from "@/components/earnings/AlsoReporting";
import { EarningsVote } from "@/components/earnings/vote/EarningsVote";
import type { AnalysisBadge as AnalysisBadgeData, SymbolMeta } from "@/lib/data";
import { earningsHref } from "@/lib/earnings-company";
import { verdictOf } from "@/lib/analysis";
import { boardFor, buildVoteView, type VoteView } from "@/lib/earnings-vote";
import type { VoteBoard } from "@/lib/earnings-vote-data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { closeMinutesFor, daysBetweenEt, SESSION_BOUNDS, type MarketHoliday } from "@/lib/market-hours";
import { clockOf, timePair, zoneTag } from "@/lib/session-clock";
import { epsSurprise } from "@/lib/earnings-week";
import { isSpotlight } from "@/lib/spotlight";
import { cn, formatMoneyCompact, formatEtDateLong, formatPrice, plural } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import type { EarningsRow } from "@/lib/schema";

/**
 * Bilanço takvimi — mockup 4d. Dikkat hiyerarşisi üç katmanlıdır:
 *   1. Gün içinde piyasa değeri en büyük iki şirket tam genişlik hero satırı
 *   2. Sonraki büyükler, satırı tam dolduran esnek mini kart ızgarasında
 *   3. Kalan yüzlerce sembol varsayılan KAPALI bir açılır bölümde —
 *      kalabalık ilk bakışta görünmez, isteyen açar (native <details>).
 *
 * Sayfadan bileşene taşındı çünkü aynı takvim iki yerde gösteriliyor:
 * `/bilancolar` tümünü, `/bilancolar/takip` yalnızca favorileri. İkisinin
 * ayrı kopyası olsaydı biri düzeltilip öteki unutulurdu.
 */

const HERO_MIN_CAP = 100e9;
const HERO_COUNT = 2;
/* KART YALNIZ LOGOLU VE BÜYÜK ŞİRKETE (29 Kasım 2026, sahibinin sözü,
   canlı 1440: "çok karışık duruyor; logosuz şirketlere çok yer
   vermeyelim; daha görselliğe önem vermemiz lazım; böyle kompakt durması
   da önemli"). Canlıda 30 Kasım'ın altı mini kartının beşi logosuz küçük
   şirketti (USA 1,8 Mr $, NNE, GORO, SLP, CTRN ~0,4 Mr $) ve ikisinin
   kahramanı "Gelir –" idi. Kart artık yalnız depoda logosu olan
   (`listLogoSrc`) ve piyasa değeri `MID_MIN_CAP`i geçen şirkete; adla
   seçilmiş (spotlight) şirket değer şartı olmadan ama yine logoyla. Gün
   başına en çok dört mini kart (`MID_COUNT`, 6 → 4). Kalanlar "Diğer
   Açıklayanlar" karosunda (en büyükleri adıyla). Eşik orta ölçek tabanı:
   2 Mr $ (canlıda RBRK 23 Mr $ kart; USA, BOX, CRDO logosuz/küçük → karo). */
const MID_COUNT = 4;
const MID_MIN_CAP = 2e9;
/** Görünür şirketi bu kadar ya da daha az olan gün satır düzeninde (gerekçe `DaySection`). */
const ROW_MODE_MAX = 3;

export function timingOf(
  hour: string | null,
  t: Dictionary,
): { label: string; short: string; tone: TimingTone } {
  /* KISA HÂL GERÇEKTEN KISA. `short` alanı vardı ama uzun etiketin
     kopyasıyla dolduruluyordu ve sözlükteki kısa karşılıklar hiç
     kullanılmıyordu. Mini kartlarda çip 102 piksel, kartın kendisi 172:
     logonun yanındaki bütün boşluğu tek bir çip yiyordu ve o çip bir
     günün altı kartında da AYNI olduğu için hiçbir şey ayırt etmiyordu.
     Kısa hâlde ~62 piksel. */
  if (hour === "bmo")
    return {
      label: t.earnings.beforeOpen,
      short: t.earnings.beforeOpenShort,
      tone: "pre",
    };
  if (hour === "amc")
    return {
      label: t.earnings.afterClose,
      short: t.earnings.afterCloseShort,
      tone: "post",
    };
  if (hour === "dmh")
    return {
      label: t.earnings.duringMarket,
      short: t.earnings.duringMarket,
      tone: "neutral",
    };
  return {
    label: t.earnings.timeUnknown,
    short: t.earnings.timeUnknown,
    tone: "neutral",
  };
}

/**
 * Kartın sayıları — her biri kendi etiketiyle.
 *
 * Eskiden sağdaki büyük sayı çıplak duruyordu ve altındaki tek satırlık
 * künye ("Gelir Beklentisi · EPS Beklentisi 0,35") neyin ne olduğunu ilk
 * bakışta söylemiyordu. Artık başlık sayının ÜSTÜNDE, kalan ölçüler de
 * etiket–değer çiftleri hâlinde okunuyor.
 *
 * Manşet sayı gelir beklentisidir; o yoksa EPS beklentisi, o da yoksa
 * piyasa değeri öne çıkar — kartın en büyük yerinde bir "—" ya da hiçbir şey
 * görmek bilgi taşımıyordu. Sıranın gerekçesi aşağıda.
 */
/* `long`: mini kartın uzun etiketi. Telefonda mini kart baş satırın
   düzenine geçer (Tur 9, `.miniCard` telefonda) ve orada yer var: "PD"
   yerine "Piyasa Değeri". Geniş ekranda kısa etiket görünür. */
type Figure = { label: string; long?: string; value: string; empty?: boolean };

function cardFigures(
  row: EarningsRow,
  meta: SymbolMeta | undefined,
  locale: Locale,
  t: Dictionary,
  short: boolean,
): { headline: Figure | null; rest: Figure[]; capNote: Figure | null } {
  const revenue =
    row.revenueEstimate !== null && row.revenueEstimate !== undefined
      ? {
          label: short ? t.earnings.revenueShort : t.earnings.revenueEstimate,
          /* Kod geçiliyor: sağlayıcının bilanço tahminleri şirketin ANA
             borsasının parasında geliyor (PDD'nin gelir beklentisi CNY,
             AFYA BRL). Bugün sızmıyor — piyasa değeri USD dışında null
             olduğu için o semboller görünür katmanlara giremiyor — ama
             `SPOTLIGHT_SYMBOLS` listesine USD dışı tek bir ad eklendiği gün
             kart sessizce dolar basardı. */
          value: formatMoneyCompact(row.revenueEstimate, locale, meta?.currency),
        }
      : null;
  const eps =
    row.epsEstimate !== null && row.epsEstimate !== undefined
      ? {
          label: short ? "EPS" : t.earnings.epsEstimate,
          /* `|| true`, `?? true` DEĞİL: `symbols.currency` boş dize
             olabiliyor ve `{ currency: "" }` `formatPrice` içinde
             "para birimi yok" dalına düşüp çıplak sayı bastırıyordu. */
          value: formatPrice(row.epsEstimate, locale, {
            currency: meta?.currency || true,
          }),
        }
      : null;
  // Gün içindeki sıralama zaten piyasa değerine göre; sayı da görünsün.
  const cap = meta?.marketCap
    ? {
        label: short ? t.earnings.marketCapShort : t.market.marketCap,
        value: formatMoneyCompact(meta.marketCap, locale),
      }
    : null;

  /* MANŞET SIRASI: gelir beklentisi → EPS beklentisi → piyasa değeri.
     Üçüncü basamak sonradan eklendi. Beklentisi olmayan şirkette (takvimde
     çoğunluk: kapalı uçlu fonlar, mikro ölçekli şirketler) manşet boş
     kalıyordu ve kart `h-full` ile satırın en uzun kartı kadar uzadığı için
     ortasında avuç içi kadar bir boşluk açılıyordu — dört kartlık bir
     satırda üçü böyleydi. Piyasa değeri o boşluğu dolduran uydurma bir sayı
     değil: kartın zaten bastığı, sıralamayı belirleyen ölçü. Etiketi
     sayının üstünde durduğu için hangi kartta ne yazdığı karışmıyor. */
  /* SIFIR GELİR MANŞET OLMAZ (10 Kasım, görsel kalite turu). Geliri
     olmayan şirketlerde (klinik aşamadaki biyoteknoloji, maden geliştirici:
     TNGX, COAG, LAC, CADL, ACTU — canlı takvim, 10–13 Kasım) sağlayıcı
     gelir beklentisini 0 yazıyor ve kartın EN BÜYÜK puntosunda "0,00 $"
     duruyordu: bir günün altı kartının ikisi anlamsız bir sıfırı
     bağırıyordu. Sıfır yine doğru bir bilgi (şirketten gelir beklenmiyor)
     ve silinmiyor; manşetten ikincil satıra iniyor, manşete EPS beklentisi
     (o da yoksa piyasa değeri) çıkıyor. Eşik 1 birim: yuvarlama artığı
     ("0,4 $") da sıfır sayılır, küçük ama gerçek gelir (12 B $) sayılmaz. */
  /* SIFIR GELİR KARTTA HİÇ YAZILMAZ (14 Kasım, görsel tur). Yukarıdaki karar
     sıfırı manşetten ikincil satıra indirmişti; canlıda (14 Kasım, ALLR)
     tek kartlı günün kartında "Gelir 0,00 $" yine en çok göze batan satırdı
     ve okura bir şey söylemiyordu: geliri olmayan şirketin geliri
     beklenmiyor. Satır kalktı, yerini kartın öteki ölçüsü alıyor; veri
     uydurulmuyor, yalnız anlamsız satır basılmıyor. */
  const noRevenue = revenue !== null && Math.abs(row.revenueEstimate ?? 0) < 1;
  const shownRevenue = noRevenue ? null : revenue;
  const headline = shownRevenue ?? eps ?? cap;
  const tumu = [shownRevenue, eps, cap].filter(
    (figure): figure is Figure => figure !== null && figure !== headline,
  );
  /* MİNİ KARTTA EN FAZLA BİR İKİNCİL ÖLÇÜ. Yığın karttan karta 0–2 satır
     arasında oynuyordu ve kart `h-full` ile satırın en uzun kartı kadar
     uzadığı için fark, kısa kartların altında boşluk olarak birikiyordu.
     Düşen ölçü hemen her zaman piyasa değeri oluyordu.

     PİYASA DEĞERİ GERİ GELDİ — ama DEĞİŞKEN satır olarak değil, kartın
     dibinde SABİT bir künye olarak. Yükseklik sorunu ölçünün kendisinden
     değil, kaç satır çizildiğinin karttan karta oynamasından geliyordu;
     her kartta tam olarak bir künye satırı olunca fark ortadan kalkıyor.
     Sayı zaten kartın sıralamasını belirleyen ölçü ve okuyucunun "bu şirket
     ne büyüklükte" sorusunu soracağı ilk yer bilanço kartı.

     Künye yalnızca manşet ya da ikincil listede ZATEN yoksa basılıyor:
     beklentisi olmayan kartlarda piyasa değeri manşete çıkıyor ve aynı sayı
     iki kez yazılmamalı. */
  /* MİNİ KARTTA MANŞET YUVASI SABİT: GELİR (28 Kasım, Tur 4; tasarım
     denetimi #9). Yukarıdaki sıra (gelir → EPS → piyasa değeri) yan yana
     duran kartlarda aynı büyük puntoyu bir kartta "Gelir 439 Mn $", yanında
     "PD 1,80 Mr $" yaptırıyordu (canlı, 30 Kasım: RBRK · USA · NNE · GORO):
     göz geliri piyasa değeriyle kıyaslıyordu. Mini kartlar bir satırda
     karşılaştırılmak için dizildiğinden yuva her kartta aynı ölçü: gelir
     beklentisi. Yoksa yuvada "–" (`text-muted`, ortak boş değer) ve altında
     EPS satırı ya da "Beklenti Yok"; piyasa değeri HER kartta dipteki
     künyede, şeridin hemen üstünde. Satır sayısı yine her kartta üç.
     Baş kartlar (`short: false`) geniş ve ölçüleri adlı sütunlarda, sıra
     orada eski hâliyle. */
  if (short) {
    return {
      headline: shownRevenue
        ? { ...shownRevenue, long: t.earnings.revenueEstimate }
        : { label: t.earnings.revenueShort, long: t.earnings.revenueEstimate, value: "–", empty: true },
      rest: eps ? [{ ...eps, long: t.earnings.epsEstimate }] : [],
      capNote: cap ? { ...cap, long: t.market.marketCap } : null,
    };
  }
  return { headline, rest: tumu, capNote: null };
}

type CalendarProps = {
  rows: EarningsRow[];
  meta: Record<string, SymbolMeta>;
  watchSet: Set<string>;
  /** `SEMBOL:TARİH` → yayımlanmış analiz. Boşsa hiçbir rozet basılmaz. */
  badges: Record<string, AnalysisBadgeData>;
  today: string;
  locale: Locale;
  t: Dictionary;
  /**
   * "Beklentiyi Geçer mi?" oylaması (24 Ekim) — yalnızca oturum açık ve
   * tablo varken (`board.available`). Verilmezse kartlar eski hâliyle.
   */
  vote?: { board: VoteBoard; holidays: MarketHoliday[]; now: Date };
  /**
   * Borsa tatilleri — baş kartın seans şeridi kapanış zilini o GÜNÜN
   * kapanışından yazar (yarım günde 13:00 ET). Verilmezse olağan kapanış.
   */
  holidays?: readonly MarketHoliday[];
};

/**
 * Kartın oy görünümü. Takvim kartında oy düğmesi YALNIZCA açıkken; kapanmış
 * bir oylama kartta ancak okur oy verdiyse (kendi oyu ve dağılım) kalıyor.
 * Oy vermediği kapanmış oylamayı kartta göstermek, günün kartlarına
 * okurun hiç dokunmadığı bir satır eklemek olurdu — o satırın yeri şirketin
 * bilanço sayfası.
 */
/** Mini kart ızgarasının sütun sayıları (kırılım başına; CSS ile aynı). */
const GRID_COLUMNS = [2, 3, 4, 6] as const;
/** Katlama karosunun kaplayacağı sütun: satırın kalanı; satır doluysa tamamı. */
function tileSpan(count: number, columns: number): number {
  return columns - (count % columns);
}

function cardVote(row: EarningsRow, vote: CalendarProps["vote"]): VoteView | null {
  if (!vote?.board.available) return null;
  const view = buildVoteView({ row, holidays: vote.holidays, now: vote.now, ...boardFor(vote.board, row) });
  return view.phase === "open" || view.mine !== null ? view : null;
}

export function EarningsCalendar({
  rows,
  meta,
  watchSet,
  badges,
  today,
  locale,
  t,
  vote,
  holidays = vote?.holidays ?? [],
}: CalendarProps) {
  const byDay = new Map<string, EarningsRow[]>();
  for (const row of rows) {
    const list = byDay.get(row.reportDate) ?? [];
    list.push(row);
    byDay.set(row.reportDate, list);
  }

  /* ŞİRKET KARTI — yalnızca logosu çizilen hero ve orta kartlar; "Ayrıca
     Açıklayanlar" satırı yalnızca sembol yazıyor. Tek kayıt, tek kotasyon
     turu (gün başına ayrı tur açılmasın); akışla iniyor. */
  const carded = [...byDay.values()].flatMap((dayRows) => {
    const { heroes, mid } = dayTiers(dayRows, meta, watchSet);
    return [...heroes, ...mid].map((row) => row.symbol);
  });

  /* Şeridin anlamı sayfada BİR KEZ, ilk mini kartlı günün altında (Tur 4;
     künye kartlarda ya da her günde tekrarlanmaz — arayuz.md "Yoğunluk ve
     tekrar"). */
  const legendDate = [...byDay.entries()].find(([, dayRows]) => {
      const { heroes, mid } = dayTiers(dayRows, meta, watchSet);
      /* DaySection'ın satır düzeni eşiğiyle aynı: az şirketli günde ızgara yok. */
      return mid.length > 2 && heroes.length + mid.length > ROW_MODE_MAX;
    })?.[0] ?? null;

  return (
    <>
      <Suspense fallback={null}>
        <CompanyCards symbols={carded} names={meta} />
      </Suspense>
      {[...byDay.entries()].map(([date, dayRows]) => (
        <DaySection
          key={date}
          date={date}
          today={today}
          rows={dayRows}
          meta={meta}
          watchSet={watchSet}
          badges={badges}
          locale={locale}
          t={t}
          vote={vote}
          holidays={holidays}
          legend={date === legendDate}
        />
      ))}
    </>
  );
}

/**
 * Günün üç katmanı: hero satırları, orta kartlar ve kalanlar. Takvimin
 * kendisi ve şirket kartı kaydı (yalnızca logosu çizilen hero ve orta
 * kartlar) aynı hesabı okuyor.
 */
function dayTiers(rows: EarningsRow[], meta: Record<string, SymbolMeta>, watchSet: ReadonlySet<string>) {
  /* Adla seçilmiş şirketler görünür katmanı piyasa değerine bakmadan hak
     eder. Üç katmanın tamamı `marketCap`e göre diziliyordu ve bu ölçü bu
     ekranda yanlış cevap veriyordu: CRWV'nin çeyreği aynı gün açıklayan pek
     çok 200 milyar dolarlık şirketinkinden daha çok konuşuluyor. Daha kötüsü,
     profili henüz gelmemiş bir şirket (ONDS) `marketCap` null olduğu için
     `known` filtresine hiç giremiyor ve varsayılan KAPALI bölümde
     kayboluyordu — takvimde adı geçmiyor gibi görünmesinin sebebi buydu.
     Bu yüzden filtre profile değil SEMBOLE bakıyor. Liste: lib/spotlight.ts */
  /* Kart için logo şartı (yukarıda, `MID_MIN_CAP`). Okurun TAKİP ettiği
     şirket şartsız kart alır (adla seçilenlerin yanında, dört kart tavanı
     içinde): Takip sekmesi (`/bilancolar/takip`) aynı bileşeni yalnız
     takip edilenlerle basıyor; logosuz küçük bir takip katlamada kaybolmasın. */
  const logoed = (row: EarningsRow) => listLogoSrc(row.symbol) !== null;
  const spotlight = rows
    .filter((row) => isSpotlight(row.symbol) && logoed(row))
    .sort(
      (a, b) =>
        (meta[b.symbol]?.marketCap ?? 0) - (meta[a.symbol]?.marketCap ?? 0),
    );
  const spotlightSet = new Set(spotlight.map((row) => row.symbol));

  const known = rows
    .filter((row) => meta[row.symbol]?.marketCap && !spotlightSet.has(row.symbol))
    .sort(
      (a, b) =>
        (meta[b.symbol]?.marketCap ?? 0) - (meta[a.symbol]?.marketCap ?? 0),
    );

  /* Hero satırı günün devlerine ayrılmış durumda kalıyor: adla seçilenler
     ikinci katmana giriyor, orada da tamamı görünür. */
  const heroes = known
    .filter((row) => (meta[row.symbol]?.marketCap ?? 0) >= HERO_MIN_CAP && logoed(row))
    .slice(0, HERO_COUNT);
  const heroSet = new Set(heroes.map((row) => row.symbol));

  const byCap = (a: EarningsRow, b: EarningsRow) => (meta[b.symbol]?.marketCap ?? 0) - (meta[a.symbol]?.marketCap ?? 0);
  const watched = rows
    .filter((row) => watchSet.has(row.symbol) && !spotlightSet.has(row.symbol) && !heroSet.has(row.symbol))
    .sort(byCap);
  const watchedSet = new Set(watched.map((row) => row.symbol));
  const mid = [
    ...spotlight,
    ...watched,
    ...known.filter((row) => !heroSet.has(row.symbol) && !watchedSet.has(row.symbol) && logoed(row) && (meta[row.symbol]?.marketCap ?? 0) >= MID_MIN_CAP),
  ].slice(0, MID_COUNT);
  const midSet = new Set(mid.map((row) => row.symbol));

  return { heroes, mid, heroSet, midSet };
}

/** Bilançonun günün hangi penceresine düştüğü (açılış öncesi · seans ·
    kapanış sonrası); saati duyurulmamışta `null`. */
type SessionLaneWindow = "bmo" | "dmh" | "amc" | null;

/** Takvim satırının `hour` alanı → gün iminin penceresi. */
function laneWindow(hour: string | null): SessionLaneWindow {
  const key = hour?.trim();
  return key === "bmo" || key === "amc" || key === "dmh" ? key : null;
}

/* SAAT KAROSU (29 Kasım 2026, Tur 9; sahibinin sözü, telefondan: "Burası
   bana çok karmaşık geliyor"). Pencere üç parçaydı: çerçeveli zaman çipi
   ("Kapanış Sonrası"), üç dilimli 44 piksellik gün imi ve "~00:00 TR".
   Telefonda okur imi ve tildeyi çözmek zorundaydı (nokta izi; sahibinin 10
   Kasım sözü "nokta nokta ne anlatıyor anlamıyorum"). Artık tek karo: ikon
   (güneş / ay / saat) + pencerenin adı + pencerenin zili sözle ("Kapanış
   00:00 TR"). Uydurma kesinlik yok: yazılan saat bilançonun değil zilin
   saati ve adı başında; saati belirsizde ikinci satır hiç yok. Baş satırda
   ve mini kartta aynı karo. Dar mini kartta pencerenin kısa adı (kap
   sorgusu, `.miniWhen`). */
const WHEN_ICON = { bmo: SunHorizon, amc: MoonStars, dmh: Sun, unknown: Clock } as const;

function WhenTile({
  hour,
  bells,
  locale,
  t,
}: {
  hour: string | null;
  bells: { open: string; close: string };
  locale: Locale;
  t: Dictionary;
}) {
  const window = laneWindow(hour);
  const timing = timingOf(window, t);
  const Icon = WHEN_ICON[window ?? "unknown"];
  const zone = zoneTag(locale).primary;
  const list = t.calendarVisuals.dayList;
  const clock =
    window === "amc"
      ? `${list.bellClose.replace("{time}", bells.close)} ${zone}`
      : window === "bmo"
        ? `${list.bellOpen.replace("{time}", bells.open)} ${zone}`
        : null;
  return (
    <span className={styles.when} data-window={window ?? "unknown"}>
      <span aria-hidden className={styles.whenIcon}>
        <Icon weight="bold" />
      </span>
      <span className={styles.whenText}>
        <span className={styles.whenName}>
          <span className={styles.chipFull}>{timing.label}</span>
          <span className={styles.chipShort} aria-hidden>
            {timing.short}
          </span>
        </span>
        {clock && <span className={cn("figure", styles.whenClock)}>{clock}</span>}
      </span>
    </span>
  );
}

function DaySection({
  date,
  today,
  rows,
  meta,
  watchSet,
  badges,
  locale,
  t,
  vote,
  holidays,
  legend = false,
}: {
  /** Kart dibindeki şeridin anlamı bu günün altında yazılır (sayfada bir kez). */
  legend?: boolean;
  date: string;
  today: string;
  rows: EarningsRow[];
  meta: Record<string, SymbolMeta>;
  watchSet: Set<string>;
  badges: Record<string, AnalysisBadgeData>;
  locale: Locale;
  t: Dictionary;
  vote: CalendarProps["vote"];
  holidays: readonly MarketHoliday[];
}) {
  const { heroes, mid: midAll, heroSet, midSet } = dayTiers(rows, meta, watchSet);
  /* Günün iki zili okurun birincil saatiyle — baş kartın penceresi. Gün başına bir kez; kapanış o günün kapanışı. */
  const closeMinutes = closeMinutesFor(date, [...holidays]);
  const bells = {
    open: timePair(date, clockOf(SESSION_BOUNDS.regularOpen), locale).primary,
    close: timePair(date, clockOf(closeMinutes), locale).primary,
  };
  /* SEYREK GÜN (10 Kasım): görünür katmana giren şirket yok. Gerekçe
     aşağıda, `AlsoReporting` çağrısında. */
  const sparse = heroes.length + midAll.length === 0;
  /* AZ ŞİRKETLİ GÜN SATIR DÜZENİNDE (14 Kasım, görsel tur). Görünür
     katmanında bir–üç şirket olan günde (hafta sonu, tatil arası; canlıda 14
     Kasım Cumartesi: tek şirket) kartlar 240 piksellik kutular hâlinde sola
     yaslanıyor, 1440'ta sağda ~1080 piksel ölü alan kalıyordu. O günün
     bütün görünür şirketleri baş satır düzeninde, tam genişlikte basılır
     (kimlik · pencere · beklentiler); kart ızgarası hiç kurulmaz. Dört ve
     üstünde eski iki katman: devler satırda, sonrakiler ızgarada. */
  /* İKİ VE DAHA AZ MİNİ KART DA SATIR (29 Kasım). Mini kart en çok dört
     oldu (`MID_COUNT`); iki baş satırlı günde (sahte veride 17 Kasım: NVDA,
     DIS + WSM, CAAP) iki mini kartın yanında "Diğer Açıklayanlar" karosu
     dört sütun kaplıyor ve 310 piksellik gri bir blok oluyordu. İki ve
     daha az mini kart baş satır düzenine katılır; karo altta şerit. */
  const rowMode = !sparse && (heroes.length + midAll.length <= ROW_MODE_MAX || midAll.length <= 2);
  const lead = rowMode ? [...heroes, ...midAll] : heroes;
  const mid = rowMode ? [] : midAll;
  /* Rozet satırı yalnız GÜNDE rozetli kart varken (10 Kasım): gerekçe
     aşağıda, mini kartın sınıf listesinde. */
  const midHasBadge = mid.some((row) => badges[`${row.symbol}:${row.reportDate}`] !== undefined);
  const rest = rows.filter(
    (row) => !heroSet.has(row.symbol) && !midSet.has(row.symbol),
  );
  const bmo = rest.filter((row) => laneWindow(row.hour) === "bmo");
  const dmh = rest.filter((row) => laneWindow(row.hour) === "dmh");
  const amc = rest.filter((row) => laneWindow(row.hour) === "amc");
  const other = rest.filter((row) => laneWindow(row.hour) === null);

  const badgeOf = (row: EarningsRow) => badges[`${row.symbol}:${row.reportDate}`];
  /* Oy satırı orta kartlarda ALT IZGARANIN BEŞİNCİ SATIRI: satırdaki bir
     kartta bile oy varsa hepsi beş satırlı, oysuz kart o satırı boş
     taşıyor — rozet satırının kuralı (aşağıda). */
  const voteOf = (row: EarningsRow) => cardVote(row, vote);
  const midVotes = mid.map(voteOf);
  const midHasVote = midVotes.some((view) => view !== null);
  /* Mini kartların büyüklük çizgisinin ölçeği: günün mini kartlarının en
     büyüğü (baş kartlar ayrı katman, ölçeğe girmez). */
  const midPeak = Math.max(0, ...mid.map((row) => meta[row.symbol]?.marketCap ?? 0));
  const voteNode = (view: VoteView, prompt = false) => (
    <EarningsVote
      view={view}
      prompt={prompt}
      signedIn
      labels={t.earningsSeason.vote}
      lock=""
      variant="card"
      signInHref="/giris"
      locale={locale}
    />
  );
  /* Katlamanın karosunda adı yazılan şirketler: kalanların piyasa değeri en
     büyük birkaçı (değeri bilinmeyen sona). Yeni veri değil; `meta` zaten
     sayfaya geliyor. 29 Kasım: çip yerine satır (sembol · ad · değer;
     `AlsoReporting` → `previewItems`), kartını kaybeden şirketler burada.
     DEĞİŞTİ (29 Kasım, Tur 9; sahibinin isteği, telefondan "Burası bana
     çok karmaşık geliyor"): karo aynı bilgiyi üç kez söylüyordu (dağılım
     çubuğu + lejant + sayılar) ve en büyükler uzun fon adlarıyla ayrı bir
     liste idi. Şimdi pencere başına TEK satır: ikon + pencere + sayı + o
     pencerenin en büyük birkaç şirketi logolu/sembollü çip olarak. Ad ve
     piyasa değeri karodan kalktı (şirket çipten bilanço sayfasına gider).
     Her pencerenin listesi piyasa değerine göre burada sıralanır; logo
     yalnız depoda varsa (`listLogoSrc`). */
  const byCapDesc = (x: EarningsRow, y: EarningsRow) => (meta[y.symbol]?.marketCap ?? 0) - (meta[x.symbol]?.marketCap ?? 0);
  const also = (
    <AlsoReporting
    /* Kartsız günde liste günün tamamı: başlık "Diğer" demez, pencereler
       iki sıra açık başlar (19 Aralık; gerekçe `AlsoReporting` → PREVIEW). */
    label={sparse ? t.earnings.reportingAll : t.earnings.alsoReporting}
    inline={sparse}
    total={rest.length}
    labels={{ open: t.calendarVisuals.dayList.open, close: t.calendarVisuals.dayList.close }}
    groups={[
      { label: t.earnings.beforeOpen, tone: "pre", list: bmo },
      { label: t.earnings.duringMarket, tone: "day", list: dmh },
      { label: t.earnings.afterClose, tone: "post", list: amc },
      { label: t.earnings.timeUnknown, tone: "neutral", list: other },
    ].map((group) => ({
      label: group.label,
      tone: group.tone as "pre" | "day" | "post" | "neutral",
      symbols: [...group.list].sort(byCapDesc).map((row) => ({
        symbol: row.symbol,
        watched: watchSet.has(row.symbol),
        /* Yalnız logosu olanda alan var: yüzlerce sembollü günde
           `logo: null` yükü taşınmasın (gerekçe `AlsoReporting` başında). */
        ...(listLogoSrc(row.symbol) ? { logo: listLogoSrc(row.symbol) } : {}),
      })),
    }))}
  />
  );
  const away = daysBetweenEt(today, date);
  const watched = rows.filter((row) => watchSet.has(row.symbol)).length;

  return (
    <section id={`earnings-day-${date}`} aria-label={date} className={styles.day}>
      {/* ---- Gün başlığı ----
          YAPIŞKAN VE KURALLI. Takvim beş gün alt alta akıyordu ve günleri
          birbirinden ayıran tek şey 19px'lik bir tarihti; kartların kendi
          başlıkları ondan pek küçük olmadığı için sayfa tek bir kart
          denizi gibi okunuyordu. Kalın kural bölümü açıyor, tarih kartların
          üstüne çıkıyor ve o günün kartları arasında ilerlerken tarih
          ekranın üstünde asılı kalıyor.

          Rehber sayfasındaki bölüm başlığıyla AYNI dil — iki uzun liste
          sayfası aynı şekilde bölünüyor. `top-16` uygulamanın yapışkan
          çubuğunun bir tık altında; gerekçesi orada anlatılı. */}
      {/* YAPIŞKAN BAŞLIK KART İÇERİĞİNİN ÜSTÜNDE — z-20, z-10 DEĞİL.
          Kartlardaki "Takvime Ekle" bağlantısı da `z-10` taşıyor (satır
          tıklamasını kaplayan bağlantının üstünde kalması için) ve aynı
          yığın bağlamında eşit z-index'te SONRAKİ eleman kazanıyor: gün
          başlığı ekranın tepesine yapıştığında altından geçen kartın takvim
          ikonu başlığın "83 şirket" sayacının üstüne çiziliyordu. Üst çubuk
          z-30, yani 20 aradaki doğru basamak. */}
      <div className={cn("sticky top-(--app-bar-h) z-20 mb-4 bg-page pt-1", styles.dateHeader)}>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 border-t-2 border-strong pb-3 pt-3">
          {/* BÖLÜM BAŞLIĞI BASAMAĞI (14 Kasım, görsel tur): ortak ölçü
              `clamp(25px,2.8vw,36px)`/600. Düz mürekkep denendi ve aynı gün
              geri alındı: başlık degradesi sahibinin 24 Eylül kararı
              (globals.css → "KART VE PANEL BAŞLIKLARI DA").
              Değişti (28 Kasım, Tur 5): gün başlığı liste başlığı ölçüsüne
              indi (20–24 / 700), degrade korundu; gerekçe ve ölçüm
              `EarningsCalendar.module.css` sonunda. */}
          <h2>
            {formatEtDateLong(date, locale)}
          </h2>
          {/* UZAKLIK ROZETİ, YALNIZCA "BUGÜN" DEĞİL. Rozet iki şeyi birden
              düzeltiyor.
              Renk: eski rozet `bg-down-wash text-down` idi, yani bu üründe
              "düşüş" demek olan kırmızı bir tarih etiketinde duruyordu.
              Renk sözlüğü tek cümle — renk yalnızca yukarı, aşağı ve
              etkileşim söyler; "bugün" üçüncüsü.
              Kapsam: takvim beş gün alt alta akıyor ve ikinci günün yarın mı
              üç gün sonra mı olduğu ancak tarih kafadan çözülerek
              bulunuyordu. Ekonomik takvim aynı soruyu aynı rozetle çözmüş
              durumda (`app/(app)/takvim/page.tsx`); burada da o dil
              kullanılıyor, üçüncü bir dil icat edilmiyor — büyük harf de
              orada yok, burada da kalktı. */}
          <span
            className={cn(
              /* 22 / 12 / 600, yan dolgu 8: ufkun ve haftalık sekmenin "Bugün"
                 rozetiyle aynı ölçü (10 Kasım tutarlılık denetimi; 700 idi). */
              "inline-flex h-[22px] items-center rounded-full px-2 text-nano font-semibold leading-none",
              away === 0
                ? "bg-primary text-on-primary"
                : "bg-surface-elevated text-soft",
            )}
          >
            {away === 0
              ? t.calendar.today
              : away < -1
                ? t.calendarVisuals.companyPage.lastDaysAgo.replace("{n}", String(-away))
                : away === -1
                ? t.calendarVisuals.companyPage.lastYesterday
                : away === 1
                ? t.calendar.tomorrow
                : `${away} ${t.calendar.daysAway}`}
          </span>
          {/* Sayaç ve takip künyesi sağ uçta. Takip sayısı takvimin en
              kişisel bilgisi ve yeni sorgu istemiyor — `watchSet` bileşene
              zaten geliyor. Hepsi takipteyse basılmıyor: takip sekmesinde
              (`/bilancolar/takip`) her satır zaten takipte ve "6 şirket ·
              ★ 6 takipte" hiçbir şey söylemiyor. */}
          <span className={cn("figure ml-auto flex items-baseline gap-2 text-small text-muted", styles.dayCount)}>
            <span>
              <b>{rows.length}</b>{" "}
              {plural(
                rows.length,
                t.earnings.companyOne,
                t.earnings.companyMany,
              )}
            </span>
            {watched > 0 && watched < rows.length && (
              <>
                <span aria-hidden>·</span>
                <span className="text-primary-ink">
                  <span aria-hidden>★ </span>
                  {watched} {t.dayRail.watchedNote}
                </span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* ---- Katman 1: şirket satırları ---- */}
      <div data-motion-stagger className={styles.heroList}>
        {lead.map((row) => {
          const m = meta[row.symbol];
          const { headline, rest } = cardFigures(row, m, locale, t, false);
          const badge = badgeOf(row);
          const heroVote = voteOf(row);
          /* Pencerenin saati okurun birincil saatiyle: kapanış sonrası
             kapanış zili (rapor zilin ardından gelir, dakika bilinmez),
             açılış öncesi açılış zili. Seans içi ve belirsizde saat
             yazılmaz (uydurma kesinlik yok). Tur 9'dan beri `WhenTile`. */
          return (
            /* Kart bir <a> DEĞİL, içinde yüzeyi kaplayan bir <a> taşıyan
               kutu: analiz rozeti kendi bağlantısını taşıyor ve iç içe
               bağlantı geçersiz HTML. Görünüm birebir aynı kalıyor. */
            <div
              key={row.id}
              /* ÜÇ BÖLGE: KİMLİK · PENCERE · BEKLENTİLER (14 Kasım, görsel
                 tur). 10 Kasım'da ortaya günün seans şeridi girmişti
                 (`SessionLane`: 400 piksellik üç pencereli kulvar + iki
                 zil); 1440'ta kimliğin sağındaki ~700 piksellik ölü boşluğu
                 dolduruyordu. Canlıda (14 Kasım, 17–19 Kasım günleri) aynı
                 şerit alt alta beş satırda AYNI iki saati ("17:30 Açılış /
                 00:00 Kapanış") tekrar ediyor, satırın en geniş bölgesi
                 şirkete özgü hiçbir şey söylemiyordu. Pencere artık küçük
                 bir im: zaman çipi + üç dilimli 44 piksellik gün imi
                 (bilançonun dilimi dolu; saati belirsizde im basılmaz) + Türkiye saati. Açılan yer
                 beklentilere verildi: üç ölçü satırın sağ yarısında eşit
                 sütunlarda, saç teliyle ayrılmış, günün bütün satırlarında
                 AYNI x'te (alt ızgara). `SessionLane` bileşeni 28 Kasım
                 2026'da silindi (kullanan kalmamıştı). Düzen ve ölçüm
                 `EarningsCalendar.module.css` → `.heroCard`.
                 KALKAN ESKİ KARARLAR (kayıt için): sembol bloğunun 104
                 piksellik sabit genişliği (çipler kartlar arasında aynı
                 hizada dursun diye; çip artık kimlik satırında değil, kendi
                 sütununda, hiza alt ızgaradan), kimlik bloğunun dar ekranda
                 `flex-1` olması (takvim düğmesi sağ kenara yaslansın diye;
                 düğme pencere satırına indi, `ml-auto` orada), ölçü
                 sütununun `sm:ml-auto` ile sağa itilmesi. Analizi
                 yayımlanmış bilançoda görüş, kartın tepesindeki 3 piksellik
                 şeritte (sitenin kart dili).
                 DEĞİŞTİ (29 Kasım, Tur 9; sahibinin isteği, telefondan
                 "Burası bana çok karmaşık geliyor"): çip + gün imi + saat →
                 tek saat karosu (`WhenTile`); telefonda karo ve takvim
                 düğmesi kimliğin sağında, ayrı pencere satırı yok, ölçüler
                 ve oy saç telsiz (`EarningsCalendar.module.css` → "TUR 9"). */
              className={cn("panel-hover relative border border-line bg-surface-solid transition-colors", styles.heroCard)}
              data-verdict={badge ? verdictOf(badge.verdict) : undefined}
              data-vote={heroVote ? "" : undefined}
            >
              {/* KART ŞİRKETİN BİLANÇO SAYFASINA (24 Ekim). Takvim bir
                  bilanço sorusu soruyor ("ne zaman") ve kartın gittiği yer
                  hisse sayfasıydı; cevabın tamamı (tarih, TR saati, oy,
                  okunan çeyrekler) artık `/bilancolar/[symbol]`ta ve o sayfa
                  hisseye ilk satırında bağlanıyor. Şirket kartı (`data-cc`)
                  hisse bağlantısını taşımaya devam ediyor. */}
              <Link
                href={earningsHref(row.symbol)}
                prefetch={false}
                aria-label={`${row.symbol} ${m?.name ?? ""}`}
                className="absolute inset-0 rounded-[inherit]"
                data-cc={row.symbol}
              />
              <div className={styles.heroWho}>
                {/* Logo 56 piksel yalnız günün devlerinde; az şirketli günün
                    satır düzeninde (`rowMode`) orta kartın logosu (44):
                    katman farkı ölçüyle de konuşuyor. */}
                <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size={heroSet.has(row.symbol) ? "xl" : "lg"} />
                <div className="min-w-0 flex-1">
                  <p className={styles.heroSymbol}>
                    {watchSet.has(row.symbol) && (
                      <span aria-hidden className="mr-1.5 text-sm text-primary">
                        ★
                      </span>
                    )}
                    {row.symbol}
                  </p>
                  <p className={styles.heroName}>{m?.name ?? ""}</p>
                </div>
              </div>
              {/* PENCERE: çip + gün imi + saat; takvim düğmesi satırın
                  ucunda. Dar ekranda ikonlu düğme (44 piksel hedef), 640'tan
                  itibaren adıyla yazılı hâli (eski gerekçe: metinli düğme
                  telefonda satırı kırıyordu). */}
              <div className={styles.heroWhen}>
                {/* Tur 9: çip + gün imi + "~saat" tek saat karosunda
                    (`WhenTile`, gerekçe orada). */}
                <WhenTile hour={row.hour} bells={bells} locale={locale} t={t} />
                {badge && <AnalysisBadge badge={badge} t={t} />}
                {away >= 0 && <AddToCalendar
                  symbol={row.symbol}
                  date={row.reportDate}
                  label={t.earnings.addToCalendar}
                  compact
                  className={cn("ml-auto sm:hidden", styles.heroCalCompact)}
                />}
                {away >= 0 && <AddToCalendar
                  symbol={row.symbol}
                  date={row.reportDate}
                  label={t.earnings.addToCalendar}
                  className={cn("hidden sm:inline-flex", styles.heroCal)}
                />}
              </div>
              {/* ÖLÇÜ IZGARASI: etiket üstte, sayı altta; manşet bir basamak
                  büyük ama üç sayının TABAN ÇİZGİSİ aynı hatta (alt ızgara,
                  ölçü `EarningsCalendar.module.css` → `.heroFigures`). Olmayan
                  ölçü sütun tutmaz. */}
              {headline ? (
                <dl className={styles.heroFigures}>
                  {[headline, ...rest].map((figure, index) => (
                    <div key={figure.label} data-lead={index === 0 || undefined}>
                      <dt>{figure.label}</dt>
                      <dd className="figure">{figure.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className={cn("text-xs text-muted", styles.heroFigures)}>{t.common.noData}</p>
              )}
              {heroVote && (
                <div className={styles.voteRow}>{voteNode(heroVote, true)}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* ---- Katman 2: mini kartlar ----
          SABİT SÜTUN, KALAN YER KATLAMANIN KAROSUNA (14 Kasım, görsel tur).
          Izgara sütun sayısını KART SAYISINDAN kuruyordu (`auto-fit` + ara
          genişlikte `data-count` kuralları): altı kartlı günde kart 212,
          beş kartlıda 256 piksel (canlı, 1440: 16 Kasım altı kart, 19 Kasım
          beş kart) ve alt alta iki günün kartları hiçbir dikey hattı
          paylaşmıyordu. Sütun sayısı artık yalnız GENİŞLİKTEN: 2 (telefon) ·
          3 (640) · 4 (1024) · 6 (1280). Satırın artan hücreleri boş kalmaz:
          "Diğer Açıklayanlar" katlaması ızgaranın SON KAROSU olur ve satırın
          sonuna kadar uzar (`AlsoReporting` → karo; kaç sütun kaplayacağı
          aşağıda hesaplanır). Satır tam dolduysa karo kendi satırında tam
          genişlik bir şerit. Eski kararlar (4+ kartta `1fr`, 1–3 kartta
          doğal genişlik) bu yüzden kalktı: 1–3 görünür şirketli gün zaten
          satır düzeninde (`rowMode`), ızgaraya girmiyor. Ölçüm
          `EarningsCalendar.module.css` → "SABİT SÜTUN". */}
      {mid.length > 0 && (
        <div
          data-motion-stagger
          className={cn("grid", styles.miniGrid)}
          style={
            {
              "--card-rows": 3 + (midHasBadge ? 1 : 0) + (midHasVote ? 1 : 0),
              ...Object.fromEntries(GRID_COLUMNS.map((columns) => [`--tile-${columns}`, tileSpan(mid.length, columns)])),
            } as CSSProperties
          }
        >
          {mid.map((row, index) => {
            const m = meta[row.symbol];
            /* DURUM ŞERİDİ VE BÜYÜKLÜK ÇİZGİSİ (10 Kasım, tutarlılık
               denetimi). Otuz mini kart aynı ağırlıkta, çizimsiz duruyordu;
               ana sayfanın bilanço kartı aynı kavramı 3 piksellik tepe
               şeridiyle çiziyor. Şerit artık HER kartta: analiz varsa görüş
               tonu (önceki karar, `data-verdict`), yoksa ve bilanço
               açıklandıysa sonucun yönü (EPS beklentiye göre; `epsSurprise`,
               haftalık sekmeyle aynı kural), henüz açıklanmadıysa nötr.
               Çizim eldeki veriden: kartın zaten yazdığı piyasa değeri,
               günün mini kartlarının en büyüğüne oranla 5 piksellik şerit
               ("karşılaştırılan büyüklük bir de çizgi"). Değer yoksa çizim
               de yok; sayı kartta yazılı olduğu için çizgi `aria-hidden`. */
            const result = epsSurprise(row.epsActual, row.epsEstimate)?.direction;
            const capRatio = m?.marketCap && midPeak > 0 ? m.marketCap / midPeak : null;
            const midVote = midVotes[index];
            const { headline, rest, capNote } = cardFigures(
              row,
              m,
              locale,
              t,
              true,
            );
            const badge = badgeOf(row);
            return (
              <div
                key={row.id}
                /* KART BİR ALT IZGARA. Bloklar dikey bir yığındı ve
                   ARADAKİ BİR BLOK KOŞULLUYDU: analiz rozeti yalnızca
                   analizi yayımlanmış şirkette basılıyor. Rozetsiz kartta
                   ölçü bloğu bir blok yukarı çıkıyor ve aynı satırdaki iki
                   kartın ayraç çizgisi 29 piksel kayıyordu (1024'te
                   ölçüldü) — yan yana duran iki kart hiçbir hattı
                   paylaşmıyordu. Alt ızgara dört bloğu da KARDEŞ kartlarla
                   aynı satıra bağlıyor; rozet satırı rozetsiz kartta da
                   duruyor, boş. Dolgu bütün kartlarda aynı olduğu için
                   hizayı bozmuyor. */
                /* ROZET SATIRI YALNIZ ROZET VARKEN (10 Kasım, görsel kalite
                   turu). Yukarıdaki karar rozet satırını HER kartta boş
                   taşıyordu; takvim ileriye baktığı için günlerin çoğunda
                   hiçbir kartta rozet yok ve boş satır + iki aralık adla
                   ayraç çizgisi arasında ~35 piksellik boş bir bant
                   bırakıyordu (canlı ekran, 1440). Hiza kararı duruyor: GÜNDE tek kartta bile rozet
                   varsa satır bütün kartlarda var (oy satırının kuralı,
                   `midHasVote`); yoksa hiçbirinde yok. Satır sayısı 3–5. */
                className={cn("panel-hover relative grid h-full min-w-0 grid-rows-subgrid gap-[11px] rounded-lg border border-line bg-surface-solid p-3.5 transition-colors", styles.miniCard)}
                style={{ gridRow: "span var(--card-rows)" }}
                data-verdict={badge ? verdictOf(badge.verdict) : undefined}
                data-result={result}
              >
                {/* Bilanço sayfasına — gerekçe hero kartında. */}
                <Link
                  href={earningsHref(row.symbol)}
                  prefetch={false}
                  aria-label={`${row.symbol} ${m?.name ?? ""}`}
                  className="absolute inset-0 rounded-lg"
                  data-cc={row.symbol}
                />
                {/* KİMLİK TEK SATIR, ZAMAN ONUN ALTINDA (10 Kasım, görsel
                    kalite turu). Kart iki köşeli bir satırla açılıyordu
                    (logo solda, zamanlama çipi sağda), sembol ve ad ayrı
                    satırdaydı: logo kimliğinden kopuk, çip "Kap. Sonrası"
                    diye kısaltılmış (tam etiket 128 piksel, logonun yanında
                    123 piksel yer vardı — 1440'ta ölçüldü). Şimdi logo,
                    [ölçüm: kart 1440'ta 212×240, 1280'de 192×240, 390'da
                    172×236; satırdaki altı kartın ayraç çizgisi ve dibi tek
                    hatta, kutudan taşan 0 — 1024'teki 154'lük kart dahil]
                    sembol ve ad tek kimlik satırı (baş kartın ve analiz
                    şeridinin dili); zaman kendi satırında TAM adıyla, takvim
                    düğmesi o satırın sağ ucunda. Blok sayısı aynı (iki),
                    kart uzamadı.
                    Aşağıdaki eski gerekçeler duruyor: logo 44, ad tek satır
                    (`.companyName`), takvim düğmesi var olan satırın ucunda. */}
                <div className={styles.miniIdentity}>
                  {/* Mini kart logosu da bir basamak büyük (44px). Izgara
                      dar ekranda bile kart başına ~150 piksel bırakıyor,
                      geniş ekranda 225-340; 32 piksellik karo o kutuda
                      küçük kalıyordu. Hero satırı 56'da kaldığı için iki
                      katman arasındaki ölçü farkı sürüyor. */}
                  {/* Liste yuvası: yalnız depodaki logo (gerekçe `listLogoSrc`). */}
                  <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-read font-bold tracking-[-0.01em] text-strong">
                      {watchSet.has(row.symbol) && (
                        <span aria-hidden className="mr-1 text-primary">
                          ★
                        </span>
                      )}
                      {row.symbol}
                    </p>
                    <p className={styles.companyName}>
                      {m?.name ?? ""}
                    </p>
                  </div>
                </div>
                {/* Takvim düğmesi zaman satırının SAĞINDA, kendi satırında
                    değil: dar kartta ayrı bir satır her karta ~32px ekliyordu
                    ve ızgara `h-full` olduğu için o boşluk hepsine yayılıyordu. */}
                <div className={styles.miniWhen}>
                  {/* KISALTMA YALNIZ DAR KARTTA. Telefonda (kart 174, iç
                      148) tam etiket + takvim düğmesi sığmıyor; iki yazım da
                      DOM'da, hangisinin görüneceğini satırın kendi genişliği
                      seçiyor (kap sorgusu, `.miniWhen`). Ekran okuyucu her
                      genişlikte tam adı duyar. */}
                  <WhenTile hour={row.hour} bells={bells} locale={locale} t={t} />
                  {away >= 0 && <AddToCalendar
                    symbol={row.symbol}
                    date={row.reportDate}
                    label={t.earnings.addToCalendar}
                    compact
                    className="mb-0 ml-auto -mr-1 sm:ml-auto sm:-mr-1"
                  />}
                </div>
                {/* Her sayı kendi etiketiyle: dar kartta "1,84 Mr" tek
                    başına gelir mi kâr mı belli olmuyordu.

                    MANŞET SAYI AYRIŞTI. Üç ölçü de aynı 11,5px'te, aynı
                    ağırlıkta, alt alta duruyordu; bir günde altı kart, dört
                    gün üst üste gelince sayfa gri satırlardan bir duvara
                    dönüşüyordu ve hiçbir kartın odağı yoktu. Artık gelir
                    beklentisi (yoksa EPS) kendi büyük puntosunda, kalan iki
                    ölçü onun altında sessiz bir künye. Kartın taşıdığı bilgi
                    aynı, okuma sırası farklı. Puntolar sonradan bir kademe
                    büyütüldü (16→18, 11→12.5): sayılar bir bakışta
                    okunmuyordu, hiyerarşi aynı kaldı. */}
                {/* ÖLÇÜ BLOĞU KİMLİĞİN HEMEN ALTINDA, kartın dibinde DEĞİL.
                    `mt-auto` bloğu alt kenara yapıştırıyordu ve kart
                    `h-full` ile satırın en uzun kartı kadar uzadığı için
                    aradaki fark kartın ORTASINDA bir delik olarak açılıyordu:
                    üç ölçüsü olan bir kartın yanındaki tek ölçülü kartta
                    ~90 piksellik boşluk vardı. Blok yukarı alınınca üstündeki
                    her şey sabit yükseklikte olduğu için ayraç çizgisi
                    satırdaki bütün kartlarda AYNI hizaya düşüyor — artan yer
                    de deliğe değil, kartın altına, dolgunun devamı gibi
                    kalıyor. */}
                {/* ÖLÇÜLER TEK LİSTE (29 Kasım, Tur 9). Manşet, ikincil ölçü
                    ve piyasa değeri künyesi üç ayrı biçimdeydi (paragraf,
                    `dl`, paragraf). Şimdi tek `dl`: geniş ekranda görünüm
                    aynı (manşet büyük, altında etiket–değer satırları),
                    telefonda kart baş satırın düzenine geçer ve üç ölçü baş
                    satırdaki gibi yan yana sütun olur (`.miniDl`). */}
                <div className={styles.miniFigures}>
                  {/* Profili gelmemiş bir spotlight sembolünde üç ölçünün
                      üçü de boş olabiliyor; şerit o zaman çıplak bir ayraç
                      çizgisi olarak kalıyordu. */}
                  {!headline && rest.length === 0 && (
                    <p className="text-small text-muted">{t.common.noData}</p>
                  )}
                  {/* PİYASA DEĞERİ KÜNYESİ — her mini kartta aynı yerde,
                      aynı satır sayısında. Üstündeki ölçüler karttan karta
                      oynayabiliyor ama bu satır oynamıyor, o yüzden kart
                      yükseklikleri de oynamıyor. */}
                  <dl className={styles.miniDl}>
                    {[headline, ...rest, capNote]
                      .filter((figure): figure is Figure => figure !== null)
                      .map((figure, index) => {
                        const lead = index === 0 && figure === headline;
                        return (
                          <div
                            key={figure.label}
                            data-lead={lead || undefined}
                            data-cap={figure === capNote || undefined}
                            data-empty={figure.empty || undefined}
                          >
                            <dt className={lead ? "plate" : undefined}>
                              <span className={figure.long ? styles.lblShort : undefined}>{figure.label}</span>
                              {figure.long && <span className={styles.lblLong}>{figure.long}</span>}
                            </dt>
                            <dd className="figure">
                              {figure.value}
                            </dd>
                          </div>
                        );
                      })}
                  </dl>
                  {/* BEKLENTİSİ OLMAYAN KARTTA KÜNYE YERİNE NEDENİ YAZILI.
                      Üstteki künyenin varlık sebebi "her kartta tam olarak
                      bir alt satır olsun ki yükseklikler oynamasın" — ama o
                      satır yalnızca piyasa değeri MANŞET DEĞİLKEN basılıyor.
                      Beklentisi olmayan şirkette piyasa değeri manşete
                      çıkıyor, künye düşüyor ve kart tek satırla kalıyordu:
                      ölçüldü, tahminli kartta alt ölü boşluk 15 piksel,
                      beklentisizde 66 — dört katı, ve 230 piksellik kutunun
                      görünür şekilde yarısı boş kalıyordu.
                      Satır bir sayı UYDURMUYOR, eksiği söylüyor: okuyucu
                      kartın neden seyrek olduğunu görüyor. Küçük şirketlerde
                      analist kapsamının olmaması bilgi, kusur değil. */}
                  {/* TEK SATIR, SÖZLE (14 Kasım, görsel tur). 10 Kasım'da
                      buraya iki boş yuva konmuştu ("Gelir –", "EPS –":
                      komşu kartlarla aynı satır sayısı için). Canlıda bir
                      günün altı kartının ikisi-üçü bu tire çiftini taşıyor
                      ve göz onları veri gibi okuyordu (BDVC, QNME, CNGO).
                      Verisi olmayan ölçü artık yer tutmuyor; eksiği tek
                      sessiz satır söylüyor. Kart yüksekliği alt ızgaradan
                      geldiği için komşularıyla aynı; fark kartın dibinde
                      bir satırlık pay. */}
                  {/* Tur 4: yuva sabit (`cardFigures`); gelir de EPS de yoksa
                      "–" yuvasının altında neden yazılı, PD künyeden önce. */}
                  {headline?.empty && rest.length === 0 && (
                    <p className={styles.noEstimate}>{t.earnings.noEstimate}</p>
                  )}
                  {/* `data-draw` (28 Kasım, Tur 4): şeritler ekranın altında
                      oynayıp bitiyordu (Tur 3 ölçümü: 24 `bar-fill` ekran
                      dışında `finished`). Anlamı sayfada bir kez yazılı
                      (`capLegend`, ilk kartlı günün altında). */}
                  {capRatio !== null && (
                    <span aria-hidden data-draw className={styles.capLane}>
                      <span className="bar-fill" style={{ width: `${Math.max(3, capRatio * 100)}%` }} />
                    </span>
                  )}
                </div>
                {/* ROZET ÖLÇÜLERİN ALTINDA (10 Kasım): kimlik ile ölçüler
                    arasındaydı; rozetsiz kartta boş satır kartın ORTASINDA
                    40 piksellik bir delik bırakıyordu (TDG'nin analizi
                    çıktığı gün öteki beş kart). Dipte boş satır kartın alt
                    payına karışır, ayraç çizgileri yine aynı hatta. */}
                {/* Rozetsiz kartta da satır duruyor — gerekçesi kartın
                    sınıf listesinde. */}
                {badge ? (
                  /* Sıkı kip: mini kart 172–192px; tam hap ("SELL 81
                     Analysis ›", 164px) iç genişliğe sığmayıp kesiliyordu
                     (30 Ekim, duman testinin "sıkışan" denetimi). */
                  <AnalysisBadge
                    badge={badge}
                    t={t}
                    size="sm"
                    compact
                    className="self-start"
                  />
                ) : midHasBadge ? (
                  <span aria-hidden />
                ) : null}
                {midHasVote &&
                  (midVote ? (
                    /* Soru da basılır; geniş ekranda gizli, telefonda kart
                       baş satır düzenindeyken görünür (Tur 9, `.miniCard`). */
                    <div className={styles.voteRow}>{voteNode(midVote, true)}</div>
                  ) : (
                    <span aria-hidden />
                  ))}
              </div>
            );
          })}
          {also}
        </div>
      )}
      {legend && mid.length > 0 && <p className={styles.capLegend}>{t.calendarVisuals.dayList.capLegend}</p>}

      {/* ---- Katman 3: kalanlar ----
           Çipler artık sunucuda ÇİZİLMİYOR, veri olarak geçiyor: kapalı bir
           `<details>` içindeki 1.354 çip HTML'in yarısını yiyordu. Gerekçe
           `AlsoReporting` dosyasının başında. */}
      {/* SEYREK GÜN AÇIK GELİR (10 Kasım, görsel kalite turu). Görünür
          katmana giren şirketi olmayan günde (cumartesi: tek küçük şirket)
          gün başlığının altında yalnız kapalı bir "Diğer Açıklayanlar (1)"
          katlaması kalıyor, bölüm boş görünüyordu. O günün bütün içeriği bu
          liste, başlığın hemen altında. DEĞİŞTİ (19 Aralık 2026): 24 sembole
          kadar bütün çipler açıktı (`SPARSE_INLINE_MAX`, kalktı) ve 390'da
          çip duvarı oluyordu; şimdi pencere başına iki sıra açık, fazlası
          katlamada (`AlsoReporting` → `PREVIEW_INLINE`). */}
      {mid.length === 0 && also}
    </section>
  );
}
