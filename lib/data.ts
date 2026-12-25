import { listingOf } from "./listing";
import { cache } from "react";
import { profileQueue } from "./profile-refresh";
import { isLocale, type Locale } from "./i18n/config";
import { saglayiciMetni } from "@/lib/text";
import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, gte, inArray, isNull, lte, notInArray, or, sql, type SQL } from "drizzle-orm";
import { canonicalPeriod, periodVariants, pickAnalysisRow } from "./analysis";
import { MARKET_HOLIDAYS } from "@/db/seed/holidays";
import { canonicalSymbol } from "@/lib/symbols";
import { db } from "./db";
import { isDbUnavailable } from "./db-errors";
import { memoShared } from "./shared-memo";
import { pickWarmSymbols } from "./quote-warm";
import { logoSrc } from "./logos";
import { indexMemberOf } from "../db/seed/indices";
import {
  dailyBriefs,
  earningsAnalyses,
  earningsCalendar,
  economicEvents,
  macroSeries,
  marketHolidays,
  news,
  quotesCache as quotesCacheTable,
  stories,
  storyRevisions,
  symbols as symbolsTable,
  watchlistItems,
  watchlists,
  type DailyBriefRow,
  type EconomicEventRow,
  type EarningsAnalysisRow,
  type EarningsRow,
  type MacroSeriesRow,
  type NewsRow,
  type StoryRow,
} from "./schema";
import {
  ET_ZONE,
  addEtDays,
  etParts,
  getMarketStatus,
  isSessionTrade,
  prevTradingDay,
  todayEt,
  type MarketHoliday,
  type MarketStatus,
} from "./market-hours";
import { TR_ZONE, formatInZone, zoneWallTime } from "./session-clock";
import type { BriefPeriod } from "./brief";
import { isIsoDay } from "./date-input";
import { guncelBilanco } from "./earnings-sql";
import { loadManualDates, synthCalendarRow, SAME_REPORT_DAYS } from "./earnings-overrides";
import { applyManualDates, dropDoubtfulWindows, fillResults, pendingResultDays, timingHabits, type DatedRow } from "./earnings-dates";
import { getEarningsCalendar } from "./providers/finnhub";
import { withTimeout } from "./providers/timeout";
import { capFromUsdInputs, currentProfileDate, foreignCapInUsd, proveUnits, usdMarketCapInputs } from "./market-cap";
import { storedUsdCap } from "./market-cap-sql";

/**
 * Sayfaların kullandığı okuma fonksiyonları.
 * Hepsi hata durumunda boş değer döner — sayfa hiçbir zaman DB hatasıyla
 * çökmez, ilgili kart "veri yok" gösterir.
 *
 * Tek istisna, kaydın KENDİSİ olan detay sayfaları: orada boş değer "böyle
 * bir sayfa yok" iddiası; `throwOnError` ile hata sınırına gider (20 Ekim,
 * gerekçe `ReadOptions`).
 */

/* React `cache()`: bir istek boyunca ilk çağrı sonucu paylaşılır.
   Tatil listesi ve ondan türeyen seans durumu tek bir sayfada dört-beş kez
   sorulabiliyor (ana sayfada endeks şeridi, dünya kartı, favoriler ve
   sayfanın kendisi) ve her biri ayrı bir veritabanı gidiş-dönüşüydü. Veri
   gün içinde değişmediği için tekrar sorulmasının bir faydası yok.
   İstekler arasında paylaşılmaz — istemcilerin verisi karışmaz. */
/* İSTEKLER ARASINDA DA ÖNBELLEKLİ. `cache()` yalnızca tek bir istek boyunca
   paylaşıyor; tatil listesi ise yılda birkaç kez değişen bir veri ve
   `getStatus` üzerinden sitedeki HER çizimde en az bir kez soruluyordu
   (ana sayfa, layout'taki şerit, /piyasalar, /sirketler, /hisse,
   /favoriler, /api/chart). Yani her sayfa görüntülemesi bir Neon
   gidiş-dönüşünü (~30-60 ms) tatil takvimine harcıyordu.

   Süre 24 saat. Etiket dışa açık ama şu an kimse tetiklemiyor: tatilleri
   yazan tek yer `db/seed/index.ts` ve o bir betik — `revalidateTag` yalnızca
   istek bağlamında (server action ya da route handler) çalışır. Yani seed
   koştuktan sonra liste en geç bir gün içinde yerine oturur. Anında
   gerekirse etiket hazır; bir uçtan `revalidateTag(HOLIDAYS_TAG)` yeter.
   Dıştaki `cache()` duruyor — aynı istekte tekrar sorulmasını o engelliyor. */
const HOLIDAYS_TAG = "holidays";

/* HATA ÖNBELLEĞE GİRMEZ. İçerideki fonksiyon hatayı YUTMUYOR, fırlatıyor:
   `unstable_cache` yalnızca başarılı sonucu saklıyor. Yutulsaydı, Neon'un
   bir saniyelik kesintisi "bu yıl tatil yok" cevabını 24 saat boyunca
   dondurur ve site kapalı günleri açık sanardı. Boş listeye düşme kararı
   dışarıda, önbelleğin ötesinde. */
const loadHolidays = unstable_cache(
  async function loadHolidays(): Promise<MarketHoliday[]> {
    const rows = await db.select().from(marketHolidays);
    return rows.map((r) => ({
      date: r.date,
      nameTr: r.nameTr,
      nameEn: r.nameEn,
      earlyCloseEt: r.earlyCloseEt,
    }));
  },
  /* Sürümlü anahtar (20 Ekim): önbellek artık dağıtımlar arası ortak
     (deploy/update.sh); dönen şekli değiştiren sürümü artırır. */
  ["market-holidays-v1"],
  { revalidate: 86_400, tags: [HOLIDAYS_TAG] },
);

export const getHolidays = cache(async function getHolidays(): Promise<
  MarketHoliday[]
> {
  try {
    return await loadHolidays();
  } catch (error) {
    yutuldu("loadHolidays", error);
    /* Boş liste "bu yıl tatil yok" demekti: Noel'de veritabanı düşünce site
       "Piyasa Açık" ve kapanış geri sayımı basıyordu. Resmî liste kodda. */
    return [...MARKET_HOLIDAYS];
  }
});

export const getStatus = cache(async function getStatus(): Promise<MarketStatus> {
  const holidays = await getHolidays();
  return getMarketStatus(new Date(), holidays);
});

/**
 * Yutulan veritabanı hatası — SESSİZ DEĞİL, İZLİ.
 *
 * Bu dosyadaki okuma fonksiyonları hatayı yutup boş sonuç dönüyor ve bu
 * bilinçli: bir sorgunun düşmesi sayfayı çökertmemeli. Ama iz de
 * bırakmıyorlardı — Neon bir saat kesintiye girse sunucu günlüğünde tek satır
 * çıkmıyor, ekranda yalnızca "kayıt yok" görünüyordu. Yani ürünün en kötü
 * günü, en sessiz günü oluyordu.
 *
 * `console.error` sunucuda çalışıyor ve Vercel günlüklerine düşüyor;
 * okuyucuya hiçbir şey gitmiyor. Mesaj kısa tutuluyor: hangi sorgu, hangi
 * hata.
 */
function yutuldu(kaynak: string, error: unknown): void {
  /* VERİTABANINA ULAŞILAMIYORSA SATIR YOK (4 Aralık 2026). Neon kotası
     dolunca her çizimde her okuma buraya düşüyor ve günlük dakikada
     yüzlerce aynı satırla doluyordu; kesici (lib/db-monitor.ts) durumu
     değişince ve saatte bir tek satır yazıyor. Sorgu hatası (sözdizimi,
     olmayan tablo) yine yazılır. */
  if (isDbUnavailable(error)) return;
  const mesaj = error instanceof Error ? error.message : String(error);
  console.error(`[veri] ${kaynak} okunamadı: ${mesaj}`);
}

/**
 * TEK KAYDIN SAYFASINDA YUTMA YOK (20 Ekim).
 *
 * Yutma liste kartları için doğru, ama haber, mercek yazısı, analiz ve
 * bülten sayısı sayfalarında `null` bir İDDİA: sayfa onu `notFound()`a
 * çeviriyor. Neon'un kısa bir kesintisinde var olan her yazı 404 ve
 * "bulunamadı" ekranı veriyordu — okuyucuya yazının olmadığı söyleniyor,
 * tarayıcı botu adresi silinmiş sayıyordu ("okunamadı ≠ boş",
 * `getEventsBetweenResult` ile aynı ayrım).
 *
 * Detay sayfası (künye ve gövde) `throwOnError` geçer: okunamayan kayıt hata
 * sınırına (`error.tsx`, yeniden dene) gider, yalnız GERÇEKTEN olmayan kayıt
 * 404'tür. Aynı okuyucuları kullanan paneller, OG görselleri ve yönetim
 * ekranı yutan yolda kalıyor — tek istisna bilanço analizinin paylaşım
 * kartı: kayıt yoksa 404 verdiği için o da `throwOnError` geçer ve okunamayan
 * kayıtta 404 yerine sembollü çerçeve basar
 * (`app/(app)/bilancolar/[symbol]/[period]/opengraph-image.tsx`, 20 Ekim).
 * Karar önbelleğin DIŞINDA (`getSymbolNames` deseni): `cache()` reddi de
 * paylaştığı için künye ile gövde yine tek sorgu.
 * Biçimi bozuk adres (uuid olmayan haber kimliği, takvimde olmayan gün,
 * NUL baytı taşıyan mercek slug'ı ya da analiz sembolü/dönemi) sorgudan
 * ÖNCE `null`: Postgres'in sözdizimi hatası 404'ü 500'e çevirmesin.
 */
type ReadOptions = { throwOnError?: boolean };

/* NUL BAYTI SORGUYA GİTMEZ (20 Ekim). Next dinamik segmenti
   `decodeURIComponent` ile çözüyor: `/mercek/%00` anahtara `\u0000` olarak
   geliyor ve Postgres `text` parametresinde onu reddediyor (22021,
   "invalid byte sequence for encoding UTF8: 0x00"). `throwOnError`lı
   detay sayfasında bu çöp adres 404 yerine 500 ve hata kaydı üretiyordu.
   Sıkı slug/sembol kalıbı yerine yalnız NUL: veritabanına ulaşıp hata
   veren tek çözülmüş karakter o; kalıp gerçek bir slug'ı da reddedebilir. */
function nulBaytli(...keys: string[]): boolean {
  return keys.some((key) => key.includes("\u0000"));
}

/* ---- Ekonomik takvim ---- */

/* PAYLAŞILAN OKUMALAR SÜREÇ NOTUNDA (4 Aralık 2026 — Neon kotası ayın
   4'ünde bitti). Ana sayfa ılık önbellekte bile 14 sorgu atıyordu (takvim
   iki aralık, bilanço, bülten iki dönem, Mercek, makro, haber; sahte
   sağlayıcının `MOCK_SQL_LOG`u). Bu okumalar herkes için aynı ve yalnız
   yazılınca değişiyor; yazan yollar (cron uçları, rutin uçları,
   lib/content-write.ts) bu süreçte koştuğu için `lib/db.ts` yazmanın
   tablosunu bildirir ve not anında düşer (lib/shared-memo.ts). Tavan
   (`ttlMs`) yalnız bu süreçte görünmeyen yazar için (tohumlama betiği):
   takvim ve haber 15 dk, içerik 30 dk. Kota dolunca son iyi değer döner
   (sayfa boş değil eski içerikle). Kişisel okuma buraya girmez. */
const CALENDAR_MEMO_MS = 15 * 60_000;
const CONTENT_MEMO_MS = 30 * 60_000;

/* Aynı aralık bir sayfada birden fazla bileşen tarafından isteniyor
   (ana sayfada gün şeridi ve bugünün takvimi). cache() argümanlara göre
   ayırır, yani farklı aralıklar hâlâ ayrı sorgu. */
/**
 * Aynı okuma, ama "boş" ile "okunamadı" AYRI.
 *
 * `getEventsBetween` hatayı yutup `[]` dönüyor ve ana sayfanın küçük
 * panelleri için bu yeterli. Takvim ekranı ise boş listeden OLGU çıkarıyor:
 * gün gün "Açıklama Yok" satırları, şeritte boş gün etiketleri, kapakta
 * "sıradaki açıklama". Neon düştüğünde bunların hepsi yedi ayrı yanlış iddia
 * olurdu — halka arz takviminin `result.ok` ile çözdüğü sorunun aynısı.
 * Çağıran `ok: false`ta hiçbir boşluk iddiası basmaz, yalnızca hata der.
 */
export type EventsResult =
  | { ok: true; rows: EconomicEventRow[] }
  | { ok: false };

export const getEventsBetweenResult = cache(async function getEventsBetweenResult(
  from: string,
  to: string,
): Promise<EventsResult> {
  try {
    const rows = await memoShared(`events:${from}:${to}`, { ttlMs: CALENDAR_MEMO_MS, tables: ["economic_events"] }, () => db
      .select()
      .from(economicEvents)
      .where(and(gte(economicEvents.eventDate, from), lte(economicEvents.eventDate, to)))
      .orderBy(asc(economicEvents.eventDate), asc(economicEvents.eventTimeEt)));
    return { ok: true, rows };
  } catch (error) {
    yutuldu("getEventsBetweenResult", error);
    return { ok: false };
  }
});

/**
 * Eski imza — hatayı `[]` olarak yutuyor; ana sayfanın küçük panelleri için
 * yeterli. Sorgu TEK YERDE, yukarıdaki sonuç tipli okumada: iki kopya
 * zamanla sıralama ya da sütun bakımından ayrışırdı (CLAUDE.md'nin "iki
 * kod yolu" uyarısı).
 */
export const getEventsBetween = cache(async function getEventsBetween(
  from: string,
  to: string,
): Promise<EconomicEventRow[]> {
  const result = await getEventsBetweenResult(from, to);
  return result.ok ? result.rows : [];
});

/* ---- Bilanço takvimi ---- */

/* Süzgeç `lib/earnings-sql.ts`te: elle düzeltme katmanı da onu okuyor ve bu
   dosyayı içe aktaramaz (döngü). */
export { guncelBilanco };

/** Takvim satırı + tarihin nereden geldiği (gerekçe `lib/earnings-dates.ts`). */
export type CalendarRow = DatedRow<EarningsRow>;

/** Şirketin okunmuş bilançolarındaki pencere — sağlayıcınınkini sınamak için. */
async function readTimingHabits(): Promise<Record<string, string>> {
  const rows = await memoShared("earnings-timing-habits", { ttlMs: CALENDAR_MEMO_MS, tables: ["earnings_analyses"] }, () =>
    db
      .selectDistinct({ symbol: earningsAnalyses.symbol, reportDate: earningsAnalyses.reportDate, timing: earningsAnalyses.timing })
      .from(earningsAnalyses));
  return timingHabits(rows);
}

/** Aynısı, düşünce boş: notlanan yükleyicinin DIŞINDA kullanılır. */
export async function loadTimingHabits(): Promise<Record<string, string>> {
  try {
    return await readTimingHabits();
  } catch (error) {
    yutuldu("loadTimingHabits", error);
    return {};
  }
}

/** Canlı sonuç turunun ekranı bekletebileceği en uzun süre. */
const LIVE_RESULTS_WAIT_MS = 2_500;

/**
 * Sonucu gelmiş ama henüz tabloya yazılmamış bilançolar.
 *
 * NEDEN (24 Aralık denetimi). Tabloyu yalnız günlük koşu yazıyor (hafta içi
 * 13:30 TR): bilanço gecesi ana sayfa "Açıklandı" derken takvim ve şirket
 * sayfası ertesi öğlene kadar "açıklayacak" diyordu. Ana sayfanın okuduğu
 * aynı uç (günün tamamı tek istek, bir dakika önbellekli) burada da
 * okunuyor. Sağlayıcı düşerse ya da gecikirse satırlar tablodaki hâliyle.
 */
async function withLiveResults(rows: CalendarRow[]): Promise<CalendarRow[]> {
  const now = new Date();
  const today = etParts(now);
  const previous = prevTradingDay(today.dateStr, await getHolidays());
  const days = pendingResultDays(rows, { today: today.dateStr, etMinutes: today.hour * 60 + today.minute, previous });
  if (days.length === 0) return rows;
  const live = await Promise.all(
    days.map((day) => withTimeout(getEarningsCalendar(day, day, undefined, "results"), LIVE_RESULTS_WAIT_MS).catch(() => null)),
  );
  const filled = fillResults(rows, live.flatMap((result) => (result?.ok ? result.data : [])));
  return dropDoubtfulWindows(filled, await loadTimingHabits(), today.dateStr);
}

/**
 * Sonuç tipli okuma — okunamayan takvim BOŞ bir takvim değildir.
 *
 * Haftalık sekme (`/bilancolar/hafta`) boş listeden olgu çıkarıyor: gün
 * gün "bu gün bilanço yok", kapakta "0 şirket", beş günün hepsinde tarama
 * deseni. Neon düştüğünde bunlar beş ayrı yanlış iddia olurdu; ekonomik
 * takvimin `getEventsBetweenResult` ile çözdüğü sorunun aynısı. Çağıran
 * `ok: false`ta hiçbir boşluk iddiası basmaz, yalnızca hata der.
 */
type EarningsResult = { ok: true; rows: CalendarRow[] } | { ok: false };

export const getEarningsBetweenResult = cache(async function getEarningsBetweenResult(
  from: string,
  to: string,
): Promise<EarningsResult> {
  try {
    const rows = await memoShared(
      `earnings:${from}:${to}`,
      { ttlMs: CALENDAR_MEMO_MS, tables: ["earnings_calendar", "earnings_overrides", "earnings_analyses"] },
      async () => {
        const [manual, habits] = await Promise.all([loadManualDates(from, to), readTimingHabits()]);
        /* Aralığın içinden dışına (ya da tersi) taşınmış raporun sağlayıcı
           satırı da okunur: yoksa eski gün listede kalır, yeni gün
           beklentisiz görünürdü. */
        const moved = [...new Set(manual.map((row) => row.symbol))];
        const inRange = and(gte(earningsCalendar.reportDate, from), lte(earningsCalendar.reportDate, to));
        const provider = await db
          .select()
          .from(earningsCalendar)
          .where(
            and(
              guncelBilanco,
              moved.length === 0
                ? inRange
                : or(
                    inRange,
                    and(
                      inArray(earningsCalendar.symbol, moved),
                      gte(earningsCalendar.reportDate, addEtDays(from, -SAME_REPORT_DAYS)),
                      lte(earningsCalendar.reportDate, addEtDays(to, SAME_REPORT_DAYS)),
                    ),
                  ),
            ),
          )
          .orderBy(asc(earningsCalendar.reportDate));
        return dropDoubtfulWindows(
          applyManualDates(provider, manual, synthCalendarRow).filter((row) => row.reportDate >= from && row.reportDate <= to),
          habits,
          todayEt(),
        );
      },
    );
    return { ok: true, rows: await withLiveResults(rows) };
  } catch (error) {
    yutuldu("getEarningsBetweenResult", error);
    return { ok: false };
  }
});

/**
 * Eski imza — hatayı `[]` olarak yutuyor; ana sayfanın ve takvim
 * sekmesinin panelleri için yeterli. Sorgu TEK YERDE, yukarıdaki sonuç
 * tipli okumada (ekonomik takvimdeki çiftle aynı gerekçe: iki kopya
 * zamanla süzgeç ya da sıralama bakımından ayrışırdı).
 */
export const getEarningsBetween = cache(async function getEarningsBetween(
  from: string,
  to: string,
): Promise<CalendarRow[]> {
  const result = await getEarningsBetweenResult(from, to);
  return result.ok ? result.rows : [];
});

export type UpcomingRow = {
  id: string;
  symbol: string;
  reportDate: string;
  hour: string | null;
  epsEstimate: number | null;
  name: string | null;
  logoUrl: string | null;
  marketCap: number | null;
  /** SEÇİM sırası (takip listesi, sonra piyasa değeri): 0 en öncelikli.
      Satırlar TARİHE göre dönüyor; kısa bir liste gösteren çağıran "ilk N"i
      bu sırayla seçer, dizideki yerle değil — yoksa görünen beş, en büyük
      beş değil en erken beş olurdu (22 Eylül: TSLA gizli, COST görünür). */
  rank: number;
};

/* Aynı gün içindeki sıra: açılış öncesi, seans içi, kapanış sonrası; saati
   bilinmeyen en sona. 22 Eylül'de 30 günlük pencerede satırların dörtte
   üçünün (667) saati boştu — bilinmeyen, bilinenin önüne geçip "bu önce
   geliyor" gibi okunmasın. */
const SESSION_RANK: Readonly<Record<string, number>> = {
  bmo: 0,
  dmh: 1,
  amc: 2,
};
const SESSION_UNKNOWN = 3;

/**
 * Yaklaşan bilanço satırlarının zaman sırası: tarih → seans → piyasa
 * değeri (büyük önce, bilinmeyen sonda) → sembol. Son iki kademe aynı gün
 * ve aynı pencerede açıklayan iki şirketin (13 Eki · JPM ve JNJ, ikisinin de
 * saati boş) her çizimde aynı sırada durması için.
 */
function byReportTime(
  a: Pick<UpcomingRow, "reportDate" | "hour" | "marketCap" | "symbol">,
  b: Pick<UpcomingRow, "reportDate" | "hour" | "marketCap" | "symbol">,
): number {
  if (a.reportDate !== b.reportDate) {
    return a.reportDate < b.reportDate ? -1 : 1;
  }
  const session = (hour: string | null) =>
    hour !== null && Object.hasOwn(SESSION_RANK, hour)
      ? SESSION_RANK[hour]
      : SESSION_UNKNOWN;
  const bySession = session(a.hour) - session(b.hour);
  if (bySession !== 0) return bySession;
  if (a.marketCap !== b.marketCap) {
    if (a.marketCap === null) return 1;
    if (b.marketCap === null) return -1;
    return b.marketCap - a.marketCap;
  }
  return a.symbol.localeCompare(b.symbol, "en");
}

/**
 * Yaklaşan bilançolar — EN BÜYÜKLERİ, veritabanında süzülmüş.
 *
 * Analizler ekranı bunu 30 günlük TAKVİMİN TAMAMINI çekip bellekte
 * sıralayarak yapıyordu: bilanço sezonunda birkaç bin satır Neon'dan HTTP
 * üzerinden geliyor, ardından o satırların tekil sembolleriyle ikinci bir
 * `getSymbolNames` çağrılıyordu (binlerce elemanlı `inArray`), ve bütün bu
 * işin çıktısı ekrandaki BEŞ satırdı.
 *
 * SEÇİM PİYASA DEĞERİNE GÖRE, SIRA ZAMANA GÖRE. Seçim sorguda ve iki
 * kademeli: aynı sembolün birden çok tarihi varsa (sağlayıcı tahmini
 * güncellerken eski satırı bırakıyor) en yakın tarih alınır, sonra piyasa
 * değerine göre tavan uygulanır. Piyasa değeri bilinmeyen sembol en sona
 * düşer — `symbols` tablosunda karşılığı olmayan satırlar da listeden
 * çıkmaz, sadece geriye gider.
 *
 * Dönen DİZİ ise tarih sırasında (`byReportTime`). Bir dönem piyasa değeri
 * sırasıyla dönüyordu ve iki çağıranın ikisi de tarih taşıyan bir liste
 * çiziyor: ölçüldü (22 Eylül), analizler ekranının beş satırı "20 Eki, 30
 * Eyl, 13 Eki, 13 Eki, 22 Eki" diye ileri geri akıyordu — TSLA, MU'nun
 * üstündeydi. Detay sayfası bunu kendi içinde yamamıştı (seans kırılımı
 * olmadan), analizler ekranı hiç yamamamıştı. Sıralama artık tek yerde ve
 * bellekte: en fazla on satır, ek Neon turu yok.
 */
export async function getUpcomingEarnings(
  from: string,
  to: string,
  limit: number,
  options: {
    /* Takip edilenler öne alınır. Liste kullanıcıya özel olduğu için
       sıralama ifadesine parametre olarak giriyor; boşsa koşul yazılmıyor. */
    preferred?: string[];
    /** Sayfanın kendi sembolü listede durmasın. */
    exclude?: string;
    /* Sektör süzgeci. Eşleme kodda olduğu için (lib/sectors.ts) buraya alt
       sektör adlarının kendisi geliyor; "Diğer" grubu `include: false` ile
       tersine çalışıyor. */
    industries?: { industries: readonly string[]; include: boolean };
  } = {},
): Promise<UpcomingRow[]> {
  const preferred = options.preferred ?? [];
  try {
    const industryFilter = options.industries
            ? options.industries.include
              ? inArray(symbolsTable.industry, [...options.industries.industries])
              : /* "Diğer" grubu: bilinen hiçbir adı taşımayanlar VE alt
                   sektörü boş olanlar. `NOT IN` null'ı eleyeceği için
                   ikinci koşul ayrıca yazılıyor. */
                sql`(${symbolsTable.industry} is null or ${
                  symbolsTable.industry
                } not in (${sql.join(
                  [...options.industries.industries].map((name) => sql`${name}`),
                  sql`, `,
                )}))`
            : undefined;
    /* ELLE DÜZELTİLEN SEMBOLLER AYRI KOLDAN: günleri tablodakinden farklı,
       SQL onları yanlış güne (ya da aralık dışına) koyardı. Ana sorgudan
       çıkar, düzeltilmiş takvimden okunur ve LİMİT'ten ÖNCE karışırlar. */
    const manual = await loadManualDates(from, to);
    const moved = [...new Set(manual.filter((row) => row.status !== "closed" && row.symbol !== options.exclude).map((row) => row.symbol))];
    /* DISTINCT ON: aynı sembolün en yakın tarihli satırı. Sağlayıcı tahmini
       güncellerken eski satırı bırakabiliyor ve panelde aynı şirket iki kez
       görünüyordu. Postgres'e özgü ama şema zaten Postgres'e bağlı.

       Sıralama ve LİMİT dışarıda: DISTINCT ON, ORDER BY'ın kendi sütunuyla
       başlamasını şart koşuyor, oysa sıralama ölçütü piyasa değeri. İç
       sorgu alt sorgu olarak sarılıyor ve tavan orada uygulanıyor —
       ekrana beş satır gidecekse Neon'dan da beş satır gelmeli. */
    const uniq = db
      .selectDistinctOn([earningsCalendar.symbol], {
        id: earningsCalendar.id,
        symbol: earningsCalendar.symbol,
        reportDate: earningsCalendar.reportDate,
        hour: earningsCalendar.hour,
        epsEstimate: earningsCalendar.epsEstimate,
        name: symbolsTable.name,
        logoUrl: symbolsTable.logoUrl,
        marketCap: storedUsdCap.as("market_cap"),
      })
      .from(earningsCalendar)
      .leftJoin(symbolsTable, eq(symbolsTable.symbol, earningsCalendar.symbol))
      .where(
        and(
          gte(earningsCalendar.reportDate, from),
          lte(earningsCalendar.reportDate, to),
          guncelBilanco,
          options.exclude
            ? sql`${earningsCalendar.symbol} <> ${options.exclude}`
            : undefined,
          industryFilter,
          moved.length > 0 ? notInArray(earningsCalendar.symbol, moved) : undefined,
        ),
      )
      .orderBy(asc(earningsCalendar.symbol), asc(earningsCalendar.reportDate))
      .as("yaklasan");

    /* Piyasa değeri bilinmeyen sembol (symbols tablosunda karşılığı yok)
       listeden çıkmıyor, sadece sona düşüyor. */
    const order: SQL[] = [sql`${uniq.marketCap} desc nulls last`];
    if (preferred.length > 0) {
      /* Tercih koşulu YALNIZCA liste doluyken ekleniyor. Boşken sabit bir
         ifade (`sql\`0\``) yazmak sessizce kırıyordu: Postgres ORDER BY
         içindeki çıplak tam sayıyı SÜTUN SIRASI sayıyor ve `ORDER BY 0`
         hata veriyor — hata yutulduğu için panel boş görünüyordu. */
      order.unshift(
        sql`case when ${uniq.symbol} in (${sql.join(
          [...new Set(preferred)].map((symbol) => sql`${symbol}`),
          sql`, `,
        )}) then 0 else 1 end`,
      );
    }

    const [listed, corrected, movedMeta, habits] = await Promise.all([
      db.select().from(uniq).orderBy(...order).limit(limit),
      moved.length > 0 ? getEarningsBetween(from, to) : [],
      moved.length > 0
        ? db
            .select({ symbol: symbolsTable.symbol, name: symbolsTable.name, logoUrl: symbolsTable.logoUrl, marketCap: storedUsdCap })
            .from(symbolsTable)
            .where(and(inArray(symbolsTable.symbol, moved), industryFilter))
        : [],
      loadTimingHabits(),
    ]);
    const extra = movedMeta.flatMap((meta) => {
      const row = corrected.find((item) => item.symbol === meta.symbol);
      return row ? [{ ...meta, id: row.id, reportDate: row.reportDate, hour: row.hour, epsEstimate: row.epsEstimate, confirmed: row.confirmed }] : [];
    });
    const wanted = new Set(preferred);
    const found =
      extra.length === 0
        ? listed
        : [...listed, ...extra]
            .sort((x, y) => Number(wanted.has(y.symbol)) - Number(wanted.has(x.symbol)) || (y.marketCap ?? -1) - (x.marketCap ?? -1))
            .slice(0, limit);
    /* Pencere öteki ekranlarla aynı kuraldan (`dropDoubtfulWindows`). */
    const rows = dropDoubtfulWindows(found.map((row) => ({ ...row, epsActual: null, revenueActual: null })), habits, todayEt());

    return rows
      .map((row, rank) => ({
        ...row,
        rank,
        logoUrl: logoSrc(row.symbol, row.logoUrl),
      }))
      .sort(byReportTime);
  } catch (error) {
    yutuldu("getUpcomingEarnings", error);
    return [];
  }
}

/* ELLE DÜZELTME BURADAN DA GEÇİYOR (25 Aralık 2026). 20 Ekim'den beri
   `earnings_overrides` yalnız rutin bağlam uçlarında ve hatırlatmada
   uygulanıyordu (döngüsel içe aktarma yüzünden): panelden düzeltilen tarih
   sitede eski hâliyle kalıyordu. Ortak süzgeç `lib/earnings-sql.ts`e
   taşındı, döngü kalktı. */
/** Tek sembolün satırları (yeniden eskiye): elle düzeltme, pencere sınaması
    ve canlı sonuç uygulanmış hâliyle. Listelerle aynı sıra. */
export async function symbolCalendar(symbol: string, from: string | null, limit?: number): Promise<CalendarRow[]> {
  const query = db
    .select()
    .from(earningsCalendar)
    .where(and(eq(earningsCalendar.symbol, symbol), guncelBilanco, from ? gte(earningsCalendar.reportDate, from) : undefined))
    .orderBy(desc(earningsCalendar.reportDate));
  const today = todayEt();
  const [provider, manual, habits] = await Promise.all([
    limit ? query.limit(limit) : query,
    loadManualDates(today, addEtDays(today, 365), [symbol]),
    loadTimingHabits(),
  ]);
  const rows = dropDoubtfulWindows(applyManualDates(provider, manual, synthCalendarRow), habits, today);
  return withLiveResults(rows.sort((a, b) => b.reportDate.localeCompare(a.reportDate)));
}

/* İSTEK İÇİNDE TEK SORGU (20 Ekim). Hisse sayfası aynı satırı dört yerden
   istiyordu — künye (`summaryFacts`), kabuk (`getNextReport`), özet paneli
   ve Yaklaşan Bilanço kartı — ve her biri ayrı bir Neon turuydu. Anahtar
   düz dize (büyük harfli sembol), `cache()` kimlikle eşlediği için isabet
   ediyor; istek dışında (tarama, cron) doğrudan çağırır. */
export const getNextEarnings = cache(async function getNextEarnings(
  symbol: string,
): Promise<CalendarRow | null> {
  try {
    /* Sonucu gelmiş satır "sıradaki" değil: rapor günü akşamı sıradaki
       çeyrek aranır. */
    const rows = await symbolCalendar(symbol, addEtDays(todayEt(), -SAME_REPORT_DAYS));
    return rows.findLast((row) => row.reportDate >= todayEt() && row.epsActual === null && row.revenueActual === null) ?? null;
  } catch (error) {
    yutuldu("getNextEarnings", error);
    return null;
  }
});

export type NextReport = { date: string; hour: string | null; confirmed: boolean };

export function nextReportOf(row: { reportDate: string; hour: string | null; confirmed?: boolean }): NextReport {
  return { date: row.reportDate, hour: row.hour?.trim() || null, confirmed: row.confirmed === true };
}

/**
 * Sıradaki bilanço GÜNÜ — yalnızca takvimin yazdığı ve bugünden ileri.
 *
 * NEDEN AYRI: bilanço sayfası "Sonraki Bilanço"yu kaydın serbest metninden
 * (`nextReportEstimate`) basıyordu ve kayıt yazıldığı günün tahminini
 * taşıyor: 23 Eylül'de /bilancolar/nvda/1c-fy2027 "2Ç FY27 · 26 Ağustos
 * 2026" diyordu — geçmiş bir tarih, üstelik o çeyreğin analizi çoktan
 * yayımlanmıştı. Takvim satırı ise her gün senkronla tazeleniyor.
 *
 * Tarih bugünden (ET) önceyse ya da takvimde yoksa `null`: ekran tahmini
 * tarihi "sonraki" diye basmaz. `hour` takvimin sözlüğü (bmo/amc/dmh);
 * boş dize de `null` sayılır — saat bilinmiyor, "~" ile yazılır
 * (CLAUDE.md "Veri dürüstlüğü" 1).
 */
export async function getNextReport(
  symbol: string,
): Promise<NextReport | null> {
  // Adres küçük harf taşıyor (/bilancolar/nvda/…), takvim büyük harf.
  const row = await getNextEarnings(symbol.toUpperCase());
  return row ? nextReportOf(row) : null;
}

export async function getEarningsForSymbol(
  symbol: string,
  limit = 8,
): Promise<CalendarRow[]> {
  try {
    return await symbolCalendar(symbol, null, limit);
  } catch (error) {
    yutuldu("getEarningsForSymbol", error);
    return [];
  }
}

/* ---- Haberler ---- */

/**
 * Satırın serbest metnini ekrana hazırlar.
 *
 * Temizlik girişte de yapılıyor (`toNewsItems`), ama veritabanında zaten
 * yazılmış satırlar var: ölçüldü, 400 haberin 36'sı ham HTML varlığı, 19'u
 * kodlama bozukluğu taşıyordu. Okuma tarafında da çalıştırmak geçmişi tek
 * hamlede düzeltiyor; işlem idempotent ve yalnızca ekrana basılan birkaç
 * düzine satırda dönüyor. Gerekçenin tamamı lib/text.ts'te.
 */
function haberiTemizle(row: NewsRow): NewsRow {
  return {
    ...row,
    headline: saglayiciMetni(row.headline) ?? row.headline,
    summary: saglayiciMetni(row.summary),
    headlineTr: saglayiciMetni(row.headlineTr),
    summaryTr: saglayiciMetni(row.summaryTr),
  };
}

const UUID_BICIMI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* `cache()`: haber detayı aynı satırı İKİ KEZ istiyor — bir kez künye için
   (`generateMetadata`), bir kez sayfa gövdesi için. İkisi aynı istekte
   çalıştığı için tek sorguya iniyor. */
const newsById = cache(async function newsById(id: string): Promise<NewsRow | null> {
  // Kimlik `uuid` sütunu; biçimsiz kimlik olmayan haberdir (`ReadOptions`).
  if (!UUID_BICIMI.test(id)) return null;
  const [row] = await db.select().from(news).where(eq(news.id, id)).limit(1);
  return row ? haberiTemizle(row) : null;
});

export async function getNewsById(
  id: string,
  options: ReadOptions = {},
): Promise<NewsRow | null> {
  try {
    return await newsById(id);
  } catch (error) {
    if (options.throwOnError) throw error;
    yutuldu("getNewsById", error);
    return null;
  }
}

/**
 * Görsel gerçekten habere mi ait?
 * Sağlayıcılar makale görseli yoksa kaynağın logosunu yolluyor; o logo
 * onlarca haberde tekrar eder. Aynı adres birden çok haberde geçiyorsa
 * jenerik sayılır ve gösterilmez — okuyucuya bilgi taşımaz.
 */
/**
 * Liste için toplu sürüm — her habere ayrı sorgu atmak yerine tek sorguda
 * "birden çok haberde geçen" görselleri bulur. Sağlayıcılar makale görseli
 * yoksa kaynak logosunu yolluyor; aynı URL onlarca haberde tekrar ediyor ve
 * liste aynı Reuters logosuyla doluyordu.
 */
export async function getGenericImageUrls(
  urls: (string | null)[],
): Promise<Set<string>> {
  const candidates = [...new Set(urls.filter((u): u is string => Boolean(u)))];
  if (candidates.length === 0) return new Set();

  const generic = new Set(candidates.filter((u) => /\blogo\b/i.test(u)));

  try {
    const rows = await db
      .select({
        imageUrl: news.imageUrl,
        uses: sql<number>`count(*)::int`,
      })
      .from(news)
      .where(inArray(news.imageUrl, candidates))
      .groupBy(news.imageUrl);

    for (const row of rows) {
      if (row.imageUrl && row.uses > 1) generic.add(row.imageUrl);
    }
  } catch (error) {
    yutuldu("getGenericImageUrls", error);
    // Sorgu düşerse yalnızca ad kalıbıyla elenenler gizlenir.
  }

  return generic;
}

export async function isGenericNewsImage(imageUrl: string): Promise<boolean> {
  if (/\blogo\b/i.test(imageUrl)) return true;
  try {
    const [row] = await db
      .select({ uses: sql<number>`count(*)::int` })
      .from(news)
      .where(eq(news.imageUrl, imageUrl));
    return (row?.uses ?? 0) > 1;
  } catch (error) {
    yutuldu("isGenericNewsImage", error);
    return false;
  }
}

/**
 * AYNI HABER AYNI GÜN İKİ KEZ GELEBİLİYOR.
 *
 * Tekilleştirme sağlayıcının kimliğine (`provider_id`) bakıyor ve aynı yazı
 * bazen iki ayrı kimlikle düşüyor — biri kaynağın kendi adresiyle, biri
 * sağlayıcının yönlendirme adresiyle. Ölçüldü: son haftada bir yazı
 * ("California AG tells CNBC…") aynı gün 10:51 ve 14:52'de iki kayıt olarak
 * duruyordu ve listede iki kez görünüyordu.
 *
 * Ölçüt AYNI GÜN + AYNI MANŞET. Yalnızca manşete bakmak yanlış olurdu:
 * bazı kaynaklar her gün aynı başlıkla köşe yazıyor ("10 Information
 * Technology Stocks Whale Activity In Today's Session" son iki haftada altı
 * kez) ve onlar gerçekten farklı yazılar. Gün ayrımı New York takviminden,
 * çünkü haber akışı o günün seansına ait.
 */
function ayniGunTekille(rows: NewsRow[]): NewsRow[] {
  const gorulen = new Set<string>();
  const kept: NewsRow[] = [];
  for (const row of rows) {
    const key = `${etParts(row.publishedAt).dateStr}|${row.headline.trim().toLowerCase()}`;
    if (gorulen.has(key)) continue;
    gorulen.add(key);
    kept.push(row);
  }
  return kept;
}

export async function getLatestNews(limit = 20): Promise<NewsRow[]> {
  try {
    /* Tekilleştirme sorgudan SONRA olduğu için pencere geniş çekiliyor;
       yoksa elenen her satır listeyi kısaltırdı. */
    const rows = await memoShared(`news-latest:${limit}`, { ttlMs: CALENDAR_MEMO_MS, tables: ["news"] }, () => db
      .select()
      .from(news)
      .orderBy(desc(news.publishedAt))
      .limit(limit + 12));
    return ayniGunTekille(rows).slice(0, limit).map(haberiTemizle);
  } catch (error) {
    yutuldu("getLatestNews", error);
    return [];
  }
}

/**
 * Bir sembolün haberleri — FİLTRE VERİTABANINDA.
 *
 * `/haberler?sembol=NVDA` bir dönem en yeni 60 haberi çekip bellekte
 * süzüyordu: hareketli bir günde o pencere birkaç saati kapsıyor ve sembol
 * o aralıkta geçmiyorsa sayfa "haber yok" diyordu — oysa dünkü haberler
 * tabloda duruyordu. Sayfalama da yalancıydı: 60 satırın kaçının kaldığına
 * bağlıydı.
 *
 * `symbols` bir metin dizisi; Postgres'in dizi içerme operatörü tam da bunun
 * için var. Tabloda `news_published_idx` zaten tarihe göre sıralı okuyor.
 */
export async function getNewsForSymbol(
  symbol: string,
  limit = 60,
): Promise<NewsRow[]> {
  try {
    /* AYNI GÜN TEKİLLEŞTİRMESİ BURADA DA (20 Ekim). Çift kayıt aynı yazının
       iki sağlayıcı kimliği, yani sembol etiketi de aynı: süzülmüş liste
       (`/haberler?sembol=`, Claude filmi) aynı manşeti iki kez basıyordu,
       süzülmemiş liste bir kez. Pencere `getLatestNews`teki gerekçeyle
       geniş çekiliyor. */
    const rows = await db
      .select()
      .from(news)
      .where(sql`${news.symbols} @> ARRAY[${symbol}]::text[]`)
      .orderBy(desc(news.publishedAt))
      .limit(limit + 12);
    return ayniGunTekille(rows).slice(0, limit).map(haberiTemizle);
  } catch (error) {
    yutuldu("getNewsForSymbol", error);
    return [];
  }
}

/* ---- Günlük özet ---- */

/**
 * Bültenlerin yayın saati — her biri KENDİ saat diliminde.
 *
 * Metinleri claude.ai zamanlanmış görevleri yazıyor (docs/claude-rutinler.md).
 * Sayı burada duruyor çünkü ekranda da söyleniyor: bugünün özeti henüz yoksa
 * kart okuyucuya ne zaman geleceğini yazıyor; panelin "gecikti mi" sorusu da
 * buradan (lib/routine-schedule.ts).
 *
 * GÜNLÜK NEW YORK SAATİNE BAĞLI (5 Kasım 2026). Canlı görev
 * `CRON_TZ=America/New_York 55 8 * * *` ve koşu beş dakika kadar sürüyor;
 * yayın anı 09:00 ET. Burada ise "16:10 TR" sabiti duruyordu: ABD kış
 * saatine geçince (1 Kasım) bülten 17:00 TR'de çıkmaya başladı ama ana
 * sayfa "her gün 16:10'da yayımlanır" demeye devam etti (ölçüldü,
 * `generated_at`: 20–31 Ekim 16:00–16:31 TR, 1–4 Kasım 16:59–17:05 TR).
 * Saat artık o günün tarihiyle ET'den çevriliyor: yazın 16:00, kışın 17:00
 * TR — sabit TR saati yazılmaz (CLAUDE.md "Saat: TR Önce").
 *
 * HAFTALIK İSTANBUL SAATİNE BAĞLI: `CRON_TZ=Europe/Istanbul 30 9 * * 1`,
 * yıl boyu pazartesi 09:30 TR.
 *
 * Rutinlerin saati değişirse burası da değişmeli.
 */
export const BRIEF_PUBLISH: Record<BriefPeriod, { time: string; zone: string }> = {
  daily: { time: "09:00", zone: ET_ZONE },
  weekly: { time: "09:30", zone: TR_ZONE },
};

/** Verilen günün (ET takvim günü; haftalıkta yazıldığı pazartesi) yayın anı. */
export function briefPublishAt(day: string, period: BriefPeriod): Date {
  const { time, zone } = BRIEF_PUBLISH[period];
  return zoneWallTime(day, time, zone);
}

/** Yayın saati istenen dilimin duvar saatiyle: kışın "17:00" (TR), yazın "16:00". */
export function briefPublishTime(day: string, period: BriefPeriod, zone: string): string {
  return formatInZone(briefPublishAt(day, period), zone);
}

/**
 * Belirli bir günün bülteni. Tablo (tarih, dil) benzersiz olduğu için her gün
 * kendi kaydını tutar — arşiv zaten birikmiş durumda, tek yaptığımız onu
 * okunabilir hale getirmek.
 */
export async function getBriefByDate(
  date: string,
  locale: string,
  period: BriefPeriod = "daily",
): Promise<DailyBriefRow | null> {
  try {
    /* Mercek'teki dil kuralının aynısı: istenen dil varsa o, yoksa yazılan
       dil — sayfa dil notunu satırdaki `locale` alanından basar. */
    const rows = await db
      .select()
      .from(dailyBriefs)
      .where(
        and(eq(dailyBriefs.briefDate, date), eq(dailyBriefs.period, period)),
      )
      .limit(4);
    return rows.find((row) => row.locale === locale) ?? rows[0] ?? null;
  } catch (error) {
    yutuldu("getBriefByDate", error);
    return null;
  }
}

/**
 * Bir bülten SAYISININ bütün dil satırları — sayı sayfası (`/bulten/[tarih]`)
 * için. `cache()` sarılı: künye (`generateMetadata`) ve sayfa aynı istekte
 * ikisi de soruyor; sarmalsız iki ayrı gidiş-dönüş olurdu. Tek sorgu hem
 * gösterilecek satırı (istenen dil, yoksa yazılan dil) hem de hreflang için
 * var olan dilleri veriyor.
 */
const briefIssueRows = cache(async function briefIssueRows(
  date: string,
  period: BriefPeriod,
): Promise<DailyBriefRow[]> {
  // `date` sütunu; takvimde olmayan gün (2026-02-30) olmayan sayıdır.
  if (!isIsoDay(date)) return [];
  return db
    .select()
    .from(dailyBriefs)
    .where(and(eq(dailyBriefs.briefDate, date), eq(dailyBriefs.period, period)))
    .limit(4);
});

export async function getBriefIssue(
  date: string,
  period: BriefPeriod,
  options: ReadOptions = {},
): Promise<DailyBriefRow[]> {
  try {
    return await briefIssueRows(date, period);
  } catch (error) {
    if (options.throwOnError) throw error;
    yutuldu("getBriefIssue", error);
    return [];
  }
}

type BriefIndexRow = {
  briefDate: string;
  headline: string;
  generatedBy: string;
  period: string;
  locale: string;
  /** Gövdenin başı (ham markdown, 280 harf) — arşiv satırının ilk cümlesi. */
  lead: string;
  generatedAt: Date;
  /**
   * Site haritasının `lastModified`i: üretim anı ile son panel
   * düzeltmesinden hangisi daha yeniyse. `generatedAt` bilerek yalnızca
   * rutin yazınca ilerliyor (content-write.ts); düzeltmenin anı
   * `story_revisions`ta, `bulten:{tarih}:{dönem}` anahtarıyla duruyor.
   * Harita yalnızca `generatedAt`i okurken düzeltilen bir bülten arama
   * motoruna hiç değişmemiş görünüyordu.
   */
  modifiedAt: Date;
};

/**
 * Sonuç tipli okuma — okunamayan bülten "henüz yazılmamış" bülten değildir.
 *
 * Ana sayfanın bülten kartı `null`ı "Henüz günlük özet yazılmadı" diye
 * basıyordu; veritabanı düştüğünde de aynı cümle çıkıyordu (yerelde, 14
 * Ekim'de, bülten yayındayken ölçüldü). Takvim okumalarının
 * (`getEventsBetweenResult`) ayrımının aynısı. Sorgu TEK YERDE, burada.
 */
type BriefResult = { ok: true; row: DailyBriefRow | null } | { ok: false };

/**
 * Dönemin en yeni kaydı.
 *
 * Bülten sayfası eskiden önce arşiv listesini çekip, listenin ilk satırından
 * tarihi okuyup, sonra o tarihin metnini çekiyordu — iki sorgu ARKA ARKAYA.
 * Günlük/haftalık sekmesi her değiştiğinde iki tam gidiş-dönüş bekleniyordu
 * ve geçiş takılıyordu. Bu fonksiyon zinciri kırıyor: seçili tarih
 * belirtilmediğinde en yeni kayıt doğrudan çekilebiliyor ve iki sorgu
 * paralel gidiyor.
 */
export async function getLatestBriefResult(
  locale: string,
  period: BriefPeriod = "daily",
): Promise<BriefResult> {
  try {
    /* Dil süzgeci sorguda değil sonra: en yeni GÜNÜN kaydı esas alınır ve
       o günün içinde istenen dil tercih edilir. Çeviri bir gün geride
       kaldığında İngilizce okur dünkü İngilizce yerine bugünkü Türkçeyi
       (dil notuyla) görür — bülten güne bağlı bir metin, tazelik dilden
       önce gelir. */
    const rows = await memoShared(`brief-latest:${period}`, { ttlMs: CONTENT_MEMO_MS, tables: ["daily_briefs"] }, () => db
      .select()
      .from(dailyBriefs)
      .where(eq(dailyBriefs.period, period))
      .orderBy(desc(dailyBriefs.briefDate))
      .limit(4));
    if (rows.length === 0) return { ok: true, row: null };
    const latestDate = rows[0].briefDate;
    const sameDay = rows.filter((row) => row.briefDate === latestDate);
    return { ok: true, row: sameDay.find((row) => row.locale === locale) ?? sameDay[0] };
  } catch (error) {
    yutuldu("getLatestBrief", error);
    return { ok: false };
  }
}

/** Eski imza — hatayı `null` olarak yutuyor; ayrım gerekmeyen çağıranlar için. */
export async function getLatestBrief(
  locale: string,
  period: BriefPeriod = "daily",
): Promise<DailyBriefRow | null> {
  const result = await getLatestBriefResult(locale, period);
  return result.ok ? result.row : null;
}

/**
 * Arşiv listesi — yeniden eskiye, gövde metni taşınmaz.
 * Gün başına tek satır: istenen dildeki kayıt varsa o, yoksa yazılan dil.
 */
export async function getBriefArchive(
  locale: string,
  period: BriefPeriod,
  limit = 60,
): Promise<BriefIndexRow[]> {
  try {
    const rows = await db
      .select({
        briefDate: dailyBriefs.briefDate,
        headline: dailyBriefs.headline,
        generatedBy: dailyBriefs.generatedBy,
        period: dailyBriefs.period,
        locale: dailyBriefs.locale,
        /* Gövdenin yalnızca başı: arşiv kolonu geniş ekranda her bültenin
           ilk cümlesini de gösteriyor. Metnin tamamı 60 satırda gereksiz. */
        lead: sql<string>`left(${dailyBriefs.bodyMd}, 280)`,
        generatedAt: dailyBriefs.generatedAt,
        modifiedAt: sql<Date>`greatest(${dailyBriefs.generatedAt}, (
          select max(${storyRevisions.replacedAt}) from ${storyRevisions}
          where ${storyRevisions.slug} = 'bulten:' || ${dailyBriefs.briefDate} || ':' || ${dailyBriefs.period}
            and ${storyRevisions.locale} = ${dailyBriefs.locale}
        ))`.mapWith(dailyBriefs.generatedAt),
      })
      .from(dailyBriefs)
      .where(eq(dailyBriefs.period, period))
      .orderBy(desc(dailyBriefs.briefDate))
      .limit(limit * 2);

    const byDate = new Map<string, BriefIndexRow>();
    for (const row of rows) {
      const held = byDate.get(row.briefDate);
      if (!held) {
        byDate.set(row.briefDate, row);
      } else if (held.locale !== locale && row.locale === locale) {
        byDate.set(row.briefDate, row);
      }
    }
    return [...byDate.values()].slice(0, limit);
  } catch (error) {
    yutuldu("getBriefArchive", error);
    return [];
  }
}

/** Verilen günü kapsayan haftanın pazartesisi — haftalık kaydın çapası. */
export function weekAnchor(dateEt: string): string {
  const d = new Date(`${dateEt}T00:00:00Z`);
  // getUTCDay: 0 pazar … 6 cumartesi. Pazar, biten haftaya sayılır.
  const shift = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0, 10);
}

/* ---- Makro ---- */

export async function getMacroRows(): Promise<MacroSeriesRow[]> {
  try {
    return await db.select().from(macroSeries).orderBy(asc(macroSeries.slug));
  } catch (error) {
    yutuldu("getMacroRows", error);
    return [];
  }
}

type MacroSummaryRow = Pick<
  MacroSeriesRow,
  "seriesId" | "slug" | "titleTr" | "titleEn" | "latestValue" | "prevValue" | "unit" | "periodLabel"
> & {
  /** Son `MACRO_TRAIL` gözlem, tarih sırasıyla — panelin kıvılcımları. */
  trail: { date: string; value: number }[] | null;
};

/**
 * Kıvılcım için gözlem sayısı (25 Ekim): iki yılın aylık gözlemi. Bütün
 * jsonb (60 gözlem) değil, son 24'ü veritabanında kesiliyor; dar okumanın
 * gerekçesi (aşağıda) korunuyor: dört seride ~2 KB.
 */
export const MACRO_TRAIL = 24;

/**
 * Ana sayfanın makro özeti için DAR okuma (20 Ekim).
 *
 * `getMacroRows` her seriyi 60 gözlemlik `observations` jsonb'siyle
 * getiriyor (/makro grafiği ve bülten bağlamı için gerekli); ana sayfa ise
 * dört serinin birkaç skaler alanını basıyor. Sitenin en kalabalık sayfası her
 * görüntülemede ~20 KB'lık atılacak jsonb'yi Neon'dan çekiyordu. Sıra
 * çağıranın listesinden gelir, sorgu sıralamaz.
 */
export async function getMacroSummaryRows(
  slugs: readonly string[],
): Promise<MacroSummaryRow[]> {
  if (slugs.length === 0) return [];
  try {
    return await memoShared(`macro-summary:${slugs.join(",")}`, { ttlMs: CONTENT_MEMO_MS, tables: ["macro_series"] }, () => db
      .select({
        seriesId: macroSeries.seriesId,
        slug: macroSeries.slug,
        titleTr: macroSeries.titleTr,
        titleEn: macroSeries.titleEn,
        latestValue: macroSeries.latestValue,
        prevValue: macroSeries.prevValue,
        unit: macroSeries.unit,
        periodLabel: macroSeries.periodLabel,
        trail: sql<{ date: string; value: number }[] | null>`(
          select jsonb_agg(e order by e->>'date')
          from (
            select e from jsonb_array_elements(coalesce(${macroSeries.observations}, '[]'::jsonb)) as e
            order by e->>'date' desc
            limit ${MACRO_TRAIL}
          ) as son
        )`,
      })
      .from(macroSeries)
      .where(inArray(macroSeries.slug, [...slugs])));
  } catch (error) {
    yutuldu("getMacroSummaryRows", error);
    return [];
  }
}

/* ---- Kullanıcı listeleri ---- */

type WatchlistWithItems = {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  items: { id: string; symbol: string; note: string | null }[];
};

/* İSTEK İÇİ BELLEK (28 Kasım, performans denetimi): giriş yapmış okurun ana
   sayfasında `WatchlistSummary` ve `EarningsToday` aynı istekte ayrı ayrı
   `getUserSymbols` çağırıyor, iki Neon sorgusu atılıyordu. Anahtar `userId`
   (ilkel dize). Yazan server action'lar aynı istekte yeniden okumuyor. */
export const getUserWatchlists = cache(async function getUserWatchlists(
  userId: string,
): Promise<WatchlistWithItems[]> {
  try {
    /* TEK SORGU. Önce listeler, sonra o listelerin öğeleri diye iki ardışık
       tur atılıyordu ve neon-http'de her sorgu ayrı bir HTTP gidiş-dönüşü.
       `leftJoin` ikisini tek turda getiriyor; gruplama bellekte. Boş liste de
       görünmeye devam ediyor — `left` join olması tam bunun için. */
    const rows = await db
      .select({
        list: watchlists,
        item: watchlistItems,
      })
      .from(watchlists)
      .leftJoin(watchlistItems, eq(watchlistItems.watchlistId, watchlists.id))
      .where(eq(watchlists.userId, userId))
      .orderBy(
        asc(watchlists.sortOrder),
        asc(watchlists.createdAt),
        asc(watchlistItems.sortOrder),
        asc(watchlistItems.addedAt),
      );

    if (rows.length === 0) return [];

    const lists = [...new Map(rows.map((r) => [r.list.id, r.list])).values()];
    const items = rows
      .map((r) => r.item)
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return lists.map((list) => ({
      id: list.id,
      name: list.name,
      color: list.color,
      sortOrder: list.sortOrder,
      items: items
        .filter((item) => item.watchlistId === list.id)
        .map((item) => ({ id: item.id, symbol: item.symbol, note: item.note })),
    }));
  } catch (error) {
    yutuldu("getUserWatchlists", error);
    return [];
  }
});

export async function getUserSymbols(userId: string): Promise<string[]> {
  const lists = await getUserWatchlists(userId);
  return [...new Set(lists.flatMap((l) => l.items.map((i) => i.symbol)))];
}

/* ---- Sembol adları (kartlarda isim göstermek için) ---- */

/* `indexProxy` ve `storedMarketCap` BURADA YOK — ikisi de yalnızca
   yazılıyordu, hiçbir yerden okunmuyordu. `storedMarketCap`in gerekçesi
   ("`liveMarketCap` mertebe koruması bunu referans alıyor") kendi
   hesabında YEREL bir değişkenle karşılanıyor (`stored`), tipe çıkmasına
   gerek yok. `symbols.is_index_proxy` sütunu şemada duruyor ve
   `/piyasalar` onu kendi sorgusundan okuyor; ölü olan bu tipteki kopyaydı.
   Alanların bedeli görünmez değil: `getSymbolNames` bu ekranların çoğunda
   çağrılıyor ve her satır iki alan fazla taşıyordu. */
export type SymbolMeta = {
  name: string;
  /**
   * Piyasa değeri — ÖNBELLEKTEKİ fiyattan hesaplanmış, kayıtlı fotoğraf
   * değil. Yalnızca USD cinsinden; yabancı para birimleri (ör. TSM/TWD)
   * karşılaştırılamaz olduğu için null.
   *
   * Aynı düzeltme `/sirketler` için yapılmıştı (bkz. `CompanyRow.marketCap`)
   * ama `getSymbolNames` atlanmıştı — oysa bilanço takvimi, ana sayfadaki
   * bilanço paneli ve hisse sayfasının benzer şirketler listesi hep buradan
   * besleniyor. Ölçüldü: kayıtlı değer 772 sembolde ORTALAMA %28,9
   * sapıyordu; WDAY takvimde 39,1 Mr $, dizinde 49,4 Mr $ görünüyordu.
   *
   * Sapma yalnızca ekrandaki sayıyı bozmuyordu: takvim günün en büyük iki
   * şirketini bu alana göre seçiyor ve `HERO_MIN_CAP` eşiğini bununla
   * ölçüyor, yani sıralama ve seçim de yanlış değerden çıkıyordu.
   */
  marketCap: number | null;
  /** Halka arz günü ("YYYY-MM-DD"); profil vermediyse null. */
  ipoDate?: string | null;
  /** ABD dışı merkezli ve pay birimi belgeyle eşlenmemiş (`lib/listing.ts`). */
  foreign?: boolean;
  /** ABD kotasyonu cinsinden eşdeğer adet. ADS dönüşümü burada tamamlanmıştır. */
  shareOutstanding: number | null;
  /**
   * Şirketin ANA BORSASININ para birimi (ISO kodu) — USD olmayabilir.
   *
   * Sorgu bu alanı zaten çekiyordu ama yalnızca `marketCap`i null'lamak için
   * kullanıp dışarı vermiyordu. Oysa sağlayıcının hisse başı kâr, 52 hafta
   * bandı ve bilanço tahminleri de aynı para biriminde geliyor; onları dolar
   * sanıp `$` basan her ekranın bu alana ihtiyacı var.
   */
  currency: string | null;
  logoUrl: string | null;
  industry: string | null;
  /**
   * GICS sektörü — `symbols.sector`, günlük profil senkronu yazıyor.
   *
   * Sağlayıcının serbest metinli alanı (`industry`) aynı şirkete iki ekranda
   * iki farklı ad veriyor: Cisco'ya "Communications", Walmart'a "Retail".
   * `/sirketler` bu yüzden GICS'i tercih ediyor (bkz. `getCompanies`);
   * karşılaştırma ekranı tek kalmıştı.
   */
  sector: string | null;
};

/**
 * Güncel piyasa değeri = son fiyat × hisse sayısı.
 *
 * Sağlayıcının yazdığı `marketCap` alanı profil çekildiği anın fotoğrafıdır;
 * hisse sayısı ise ancak geri alım/ihraçla, yani çeyreklerde değişir. Bu
 * yüzden değer canlı fiyattan hesaplanır ve gün içinde doğru kalır. Hisse
 * sayısı bilinmiyorsa kayıtlı değere düşülür.
 */
/**
 * SAĞLAYICININ HİSSE SAYISI DENETLENİYOR. Finnhub, BRK.B için A SINIFININ
 * hisse sayısını döndürüyor (1,44 milyon — B sınıfı 2,2 milyar): çarpım
 * 726 milyon dolar veriyordu ve Berkshire, şirketler dizininde mikro ölçekli
 * bir şirket gibi listeleniyordu. Aynı satırda sağlayıcının kendi
 * `marketCap` alanı 972 milyar diyordu, yani veri kendi içinde çelişiyordu.
 *
 * EŞİK BİR KEZ YANLIŞ KONDU. Kural önce "canlı hesap kayıtlı değerden
 * ÜÇTE BİRDEN fazla ayrılıyorsa kayıtlı değeri bas" diye yazıldı ve bu,
 * gerçek fiyat hareketini de hata sayıyordu: MRNA 19 Ağustos 2026'da tek
 * günde 62,96 dolardan 174,38 dolara çıktı ve denetim devreye girdi —
 * ekranda hâlâ 25,1 milyar dolar yazıyordu, oysa şirket o gün 70 milyar
 * dolar olmuştu. Yani denetimin kendisi, önlemeye çalıştığı şeyi
 * (eski sayıyı büyük puntoyla göstermek) yapıyordu.
 *
 * Ayırt edilmek istenen şey bir MERTEBE hatası: yanlış sınıfın hisse sayısı
 * kullanıldığında çarpım yüzde otuz değil yüzlerce KAT sapıyor (BRK.B'de
 * 1379 kat). Fiyat hareketiyse profil tazeleme penceresinde (~29 gün)
 * en çok birkaç katla sınırlı. Eşik bu yüzden orana çevrildi.
 *
 * KABUL EDİLEN SINIR: iki değer arasındaki KAT farkı. Bu sınırın üstünde
 * hisse sayısına güvenilmez ve sağlayıcının kendi `marketCap` alanı
 * basılır. Bilinen açık: bir hisse profil penceresi içinde gerçekten on
 * katına çıkarsa yine kayıtlı değere düşülür — o durumda da sayı eski
 * olur ama alternatif, BRK.B'yi mikro şirket göstermek.
 */
export function liveMarketCap(
  /* Fonksiyonun ihtiyacı iki alan. Tam `SymbolMeta` isteniyordu ve şirketler
     dizini bu yüzden yalnızca denetimi geçmek için sahte bir nesne kuruyordu
     (ad, logo, sektör hep boş). İki alanlık bir imza, çağıranın elindekiyle
     doğrudan çalışıyor. */
  meta:
    | Pick<SymbolMeta, "marketCap" | "shareOutstanding">
    | undefined
    | null,
  price: number | null | undefined,
): number | null {
  return capFromUsdInputs(meta, price);
}

/* İSTEK İÇİNDE TEKİL. Aynı sembol listesi bir sayfada birden çok yerden
   isteniyor — ana sayfada gün şeridi ve "bugünün bilançoları" aynı takvim
   sonucundan besleniyor, yoğun bir günde bu yüzlerce sembollük aynı sorgunun
   iki kez koşması demekti. `cache()` argümanları KİMLİĞE göre eşlediği için
   her seferinde yeni üretilen dizi hiçbir zaman isabet etmiyordu; anahtar bu
   yüzden sıralı ve birleştirilmiş bir dize (kotasyonlarda da aynı desen). */
const symbolNamesForKey = cache(async function symbolNamesForKey(
  key: string,
): Promise<Record<string, SymbolMeta>> {
  return loadSymbolNames(key ? key.split(",") : []);
});

export async function getSymbolNames(
  list: string[],
  options: { throwOnError?: boolean } = {},
): Promise<Record<string, SymbolMeta>> {
  const unique = [...new Set(list)].sort();
  if (unique.length === 0) return {};
  try {
    return await symbolNamesForKey(unique.join(","));
  } catch (error) {
    // Gün akışında meta yokluğu şirketleri 50B filtresinden eleyebilir:
    // sorgu hatası boş bir takvim gününe dönüşmemeli. Karar cache DIŞINDA
    // verilir; aynı sembol listesi strict/fallback çağrılarında yine tek
    // sorgudur ve önceki bir fallback gerçek hatayı cache'te gizleyemez.
    if (options.throwOnError) throw error;
    return {};
  }
}

/**
 * SEMBOL TABLOSU, ÖNBELLEKTE (24 Eylül, ölçüldü).
 *
 * Sembol × kotasyon önbelleği birleşimi iki yoldan her istekte yeniden
 * soruluyordu: `getSymbolNames` (38 çağrı yeri — neredeyse her ekran) ve
 * `getCompanies` (şirket dizini). Sorgunun kendisi 1 ms'nin altında; bedel
 * AĞDA: Neon'a her tur ~120 ms, soğuk bağlantıda 350-450 ms ve bu tur
 * çoğu sayfada ikinci SIRALI tur olarak ilk bayta biniyordu (önce takvim ya
 * da liste, sonra o listenin adları). `/sirketler` kabuğu 1.034 satırlık
 * birleşimi beklediği için ilk baytı her istekte yarım saniye gecikiyordu.
 *
 * Artık tablo tek kayıt olarak beş dakika saklanıyor ve iki okuyucu da
 * ondan süzüyor. Satırlar yavaş değişiyor: ad, logo, sektör profil
 * tazelemesiyle (haftalar); piyasa değeri önbellek fiyatından hesaplanıyor
 * ve fiyatı canlı gösteren her ekran değeri canlı kotasyonla YENİDEN
 * hesaplıyor (bkz. `CompanyRow.marketCap`), yani beş dakikalık gecikme
 * yalnızca kotasyonu hiç gelmeyen satırın taban değerine dokunuyor.
 *
 * Hata önbelleğin DIŞINDA kalıyor: fonksiyon fırlatırsa `unstable_cache`
 * sonucu yazmıyor — `loadHolidays` ile aynı gerekçe, veritabanının düştüğü
 * anın boş listesi beş dakika saklanmasın.
 */
/**
 * Isıtma işinin evreni: sembol tablosundan çekirdek (`pickWarmSymbols`,
 * gerekçe lib/quote-warm.ts). Tablo beş dakikalık önbellekte.
 */
export async function getWarmSymbols(): Promise<string[]> {
  return pickWarmSymbols(await symbolTable());
}

export const SYMBOL_TABLE_TAG = "symbol-table";
const loadSymbolTable = unstable_cache(
  async function loadSymbolTable() {
    return db
      .select({
        symbol: symbolsTable.symbol,
        name: symbolsTable.name,
        marketCap: symbolsTable.marketCap,
        currency: symbolsTable.currency,
        country: symbolsTable.country,
        profileAt: symbolsTable.updatedAt,
        shareOutstanding: symbolsTable.shareOutstanding,
        logoUrl: symbolsTable.logoUrl,
        industry: symbolsTable.industry,
        sector: symbolsTable.sector,
        ipoDate: symbolsTable.ipoDate,
        isIndexProxy: symbolsTable.isIndexProxy,
        volume: quotesCacheTable.volume,
        cachedPrice: quotesCacheTable.price,
        tradedAt: quotesCacheTable.tradedAt,
      })
      .from(symbolsTable)
      .leftJoin(
        quotesCacheTable,
        eq(quotesCacheTable.symbol, symbolsTable.symbol),
      );
  },
  /* Sürümlü anahtar (20 Ekim): önbellek dağıtımlar arası ortak; seçilen
     sütunlar ya da tipleri değişirse sürüm artar (bkz. CLAUDE.md). */
  ["symbol-table-v5"],
  { revalidate: 300, tags: [SYMBOL_TABLE_TAG] },
);

/* İSTEK İÇİNDE TEK AYRIŞTIRMA (20 Ekim). `unstable_cache` her çağrıda kaydı
   önbellekten okuyup gövdeyi yeniden `JSON.parse` ediyor (Next 16,
   unstable-cache.js) — 1.034 satırlık tablo için her seferinde. Hisse
   sayfası `getSymbolNames`i birkaç FARKLI listeyle soruyor (sembol,
   benzerler, mercek kadrosu); `symbolNamesForKey` yalnız aynı listeyi
   eşlediği için her liste tabloyu baştan ayrıştırıyordu ve `isKnownSymbol`
   da artık buradan okuyor. `cache()` istek başına tek okuma bırakıyor. Okuyucular
   satırları yalnız süzüp eşliyor, paylaşılan diziyi değiştiren yok. İstek
   dışında (cron, betik) `cache()` doğrudan çağırır, davranış aynı. */
export const symbolTable = cache(() => loadSymbolTable());

type SymbolTableRow = Awaited<ReturnType<typeof symbolTable>>[number];

function companyInputs(row: SymbolTableRow, status: MarketStatus) {
  const input = usdMarketCapInputs(row);
  // Next önbelleği tarihleri ISO metnine dönüştürebilir. updatedAt bir
  // işlem anı değildir. Eski fiyat bölünme sonrası yeni adetle çarpılmaz.
  const trade = row.tradedAt && new Date(row.tradedAt);
  const current = trade && trade.getTime() <= Date.now() && isSessionTrade(trade, status);
  /* Birimi belgesiz yabancı şirkette pay adedi SON BİLİNEN fiyatla sınanır:
     soru "ADS mi adi pay mı" (en az iki kat), bugünkü değer değil. */
  const capital = currentProfileDate(row.profileAt)
    ? proveUnits({
        ...input,
        marketCap: row.country === "US" || foreignCapInUsd(row.profileAt) ? input.marketCap : null,
      }, row.cachedPrice)
    : { shareOutstanding: null, marketCap: null };
  return {
    // Profil henüz tazelenmemişse kârın parası yine belgeli eşlemeden bilinir.
    currency: input.currency ?? listingOf(row.symbol)?.currency ?? null,
    foreign: Boolean(input.unitUnproven),
    shareOutstanding: capital.shareOutstanding,
    storedMarketCap: capital.marketCap,
    volume: current ? row.volume : null,
    marketCap: liveMarketCap(capital, current ? row.cachedPrice : null),
  };
}

async function loadSymbolNames(
  list: string[],
): Promise<Record<string, SymbolMeta>> {
  if (list.length === 0) return {};
  try {
    /* Eski yazımla kayıtlı sınıf payı ("BRK-B" izleme listesinde) da künyesini
       bulur: arama kanonik kodla, sonuç SORULAN yazımla döner. */
    const asked = new Map<string, string[]>();
    for (const symbol of list) {
      const canonical = canonicalSymbol(symbol);
      asked.set(canonical, [...(asked.get(canonical) ?? []), symbol]);
    }
    const [table, status] = await Promise.all([symbolTable(), getStatus()]);
    const rows = table.flatMap((r) => (asked.get(r.symbol) ?? []).map((key) => [key, r] as const));
    return Object.fromEntries(
      rows.map(([key, r]) => [
        key,
        ((): SymbolMeta => {
          /* Yabancı para biriminde hisse sayısı × DOLAR fiyatı anlamsız bir
             sayı verir (TSM'de 5,7 kat, NetEase'te 37 kat sapıyor: ADR
             oranları bilinmiyor). O yüzden ikisi de null. */
          // Oranı ve yerel birimi doğrulanmış ADS için yalnız eşdeğer
          // adet kullanılır, yabancı piyasa değeri hiçbir zaman dönmez.
          const inputs = companyInputs(r, status);
          return {
            name: r.name,
            marketCap: inputs.marketCap,
            shareOutstanding: inputs.shareOutstanding,
            currency: inputs.currency,
            foreign: inputs.foreign,
            logoUrl: logoSrc(r.symbol, r.logoUrl),
            industry: r.industry,
            sector: r.sector,
            ipoDate: r.ipoDate,
          };
        })(),
      ]),
    );
  } catch (error) {
    yutuldu("loadSymbolNames", error);
    throw error;
  }
}

/* ---- Şirketler sayfası ---- */

export type CompanyRow = {
  symbol: string;
  name: string;
  industry: string | null;
  logoUrl: string | null;
  /**
   * Piyasa değeri — ÖNBELLEKTEKİ fiyatla hesaplanmış taban değer.
   *
   * Sağlayıcının yazdığı `marketCap` profil çekildiği ANIN fotoğrafı ve o
   * profil ~29 günde bir tazeleniyor; hisse sayısı ise ancak geri
   * alım/ihraçla değişiyor. `/piyasalar` ve bilanço analizi bu yüzden değeri
   * canlı fiyattan hesaplıyordu ama `/sirketler` fotoğrafı basıyordu: aynı
   * şirket iki ekranda iki farklı piyasa değeriyle görünüyordu ve okuyucu
   * için bu bir hata demek.
   *
   * Burada hesap `quotes_cache`teki fiyatla yapılıyor ve o fiyat, sayfanın
   * kendi çektiği canlı kotasyondan bir tur eski: aynı satırda "Fiyat"
   * sütunu canlı sayıyı, "Piyasa Değeri" sütunu bir önceki fiyattan çıkan
   * sayıyı gösteriyordu. Hızlı hareket eden bir hissede bu fark ekranda
   * görülüyor. Bu yüzden sayfa değeri canlı kotasyonla YENİDEN hesaplıyor
   * ve buradaki değer yalnızca kotasyon hiç gelmediğinde taban kalıyor —
   * aşağıdaki iki alan o hesabın malzemesi.
   */
  marketCap: number | null;
  /** Profil anındaki kayıtlı piyasa değeri — mertebe denetiminin tabanı. */
  storedMarketCap: number | null;
  /** Ödenmiş hisse sayısı; USD dışı para biriminde null. */
  shareOutstanding: number | null;
  volume: number | null;
};


/** Endeks ETF'leri hariç, profili bilinen şirketler. */
export async function getCompanies(): Promise<CompanyRow[]> {
  try {
    const [table, status] = await Promise.all([symbolTable(), getStatus()]);
    const rows = table.filter((r) => !r.isIndexProxy);
    // USD dışı piyasa değeri (ör. TWD) USD ile sıralanamaz — yok sayılır.
    return rows.map((r) => {
      const inputs = companyInputs(r, status);
      return {
        symbol: r.symbol,
        name: r.name,
        /* SEKTÖR ÖNCE GICS'TEN. `symbols.industry` sağlayıcının serbest
           metinli alanı ve ana sektörle alt sektörü karıştırıyor: Cisco'ya
           "Communications" diyor (site onu Medya grubuna koyuyordu), Walmart
           ve Costco'ya "Retail" (Tüketim'e düşüyorlardı), Amphenol'e
           "Electrical Equipment" (Sanayi). Endeks tohumundaki GICS alt
           sektörü aynı şirketler için doğru olanı söylüyor: "Communications
           Equipment" → Teknoloji, "Consumer Staples Merchandise Retail" →
           Temel Tüketim.

           Ölçüldü: 802 şirketin 517'si tohumda ve bunların 40'ı iki
           taksonomide FARKLI gruba düşüyordu. Üstelik hisse sayfası zaten
           GICS'i gösteriyordu, yani aynı şirket iki ekranda iki sektör
           taşıyordu. Tohumda olmayan sembolde sağlayıcının alanı kalıyor. */
        industry: indexMemberOf(r.symbol)?.sub ?? r.industry,
        volume: inputs.volume,
        logoUrl: logoSrc(r.symbol, r.logoUrl),
        storedMarketCap: inputs.storedMarketCap,
        shareOutstanding: inputs.shareOutstanding,
        /* Canlı hesap `liveMarketCap` ile AYNI FONKSİYONDAN geçiyor — kural
           iki yerde ayrı yazılıyken sağlayıcının bozuk hisse sayısına karşı
           konan denetim yalnızca birinde vardı ve şirketler dizini (asıl
           listeleme ekranı) korumasız kalıyordu. Tek fark, burada fiyatın
           önbellek tablosundan gelmesi — sayfa aynı hesabı canlı kotasyonla
           tekrar yapıyor. */
        marketCap: inputs.marketCap,
      };
    });
  } catch (error) {
    yutuldu("getCompanies", error);
    return [];
  }
}

/**
 * Önümüzdeki günlerin bilanço sembollerinden profili (piyasa değeri) henüz
 * bilinmeyenler — cron bunlara öncelik verir ki Bilançolar sayfasının
 * "Öne Çıkanlar" kartları dolabilsin.
 */
export async function getEarningsSymbolsMissingProfile(
  days: number,
  limit: number,
): Promise<string[]> {
  try {
    const today = todayEt();
    const rows = await db
      .select({ symbol: earningsCalendar.symbol })
      .from(earningsCalendar)
      .leftJoin(
        symbolsTable,
        eq(symbolsTable.symbol, earningsCalendar.symbol),
      )
      .where(
        and(
          gte(earningsCalendar.reportDate, today),
          lte(earningsCalendar.reportDate, addEtDays(today, days)),
          isNull(symbolsTable.marketCap),
        ),
      )
      .limit(limit * 3);
    return [...new Set(rows.map((r) => r.symbol))].slice(0, limit);
  } catch (error) {
    yutuldu("getEarningsSymbolsMissingProfile", error);
    return [];
  }
}

/* --------------------------------------------------------------------------
   Sembol tanınıyor mu

   Sağlayıcı kotasını tüketen saldırıya karşı ilk süzgeç. `isValidSymbol`
   yalnızca BİÇİMİ doğruluyor (`^[A-Z][A-Z.-]{0,9}$`) — yani "AAAA", "ZZZQ"
   gibi milyonlarca uydurma sembol geçerli sayılıyor ve her biri Next'in veri
   önbelleğini ıskalayıp doğrudan Alpaca/Finnhub'a gidiyordu.

   Burada sorulan soru: bu sembolü GERÇEKTEN tanıyor muyuz? `symbols` tablosu
   endeks üyeleri, tohumlanan popüler hisseler ve bilanço takviminden geçmiş
   şirketlerle doluyor (~500+ satır ve büyüyor).

   Tanınmayan sembol REDDEDİLMİYOR — arama, Finnhub üzerinden bu evrenin
   dışındaki hisseleri de bulabiliyor ve onlara tıklayan kullanıcı boş
   duvara çarpmamalı. Tanınmayanlar yalnızca çok daha dar bir oran sınırına
   tabi tutuluyor (bkz. app/api/chart/[symbol]/route.ts). Keşif çalışmaya
   devam ediyor, sayım saldırısı ilk saniyede duruyor.

   ÖNCE ÖNBELLEKTEKİ TABLO, NEON YALNIZ ISKALAYANA (20 Ekim). Soru her
   istekte ayrı bir `select … limit 1` idi ve en sıcak iki yolun önünde
   SIRALI bekleniyordu: hisse sayfasının kabuğu (`allowStockRender`) ve
   grafiğin dakikalık canlı yoklaması (/api/chart). Neon turu ~120 ms,
   soğuk bağlantıda 350-450 ms (ölçüm `loadSymbolTable` yorumunda). Aynı
   küme beş dakikalık sembol tablosunda zaten duruyor ve künye aynı istekte
   onu okuyor. Tabloda olan sembol orada yanıtlanıyor; olmayan yine
   veritabanına soruluyor — profili BU dakika yazılmış sembol beş dakika
   beklemeden tanınan tarafa geçiyor (hisse sayfasındaki "kendi kendini
   onaran" yol) ve /api/hedef az önce eklenen sembolü reddetmiyor.
   Veritabanı düştüyse sıcak tablo tanınanı yine tanıyor; tablo da
   okunamıyorsa sonuç eskisi gibi `false`. */
export const isKnownSymbol = cache(async function isKnownSymbol(
  requested: string,
): Promise<boolean> {
  const symbol = canonicalSymbol(requested);
  try {
    if ((await symbolTable()).some((r) => r.symbol === symbol)) return true;
    const [row] = await db
      .select({ symbol: symbolsTable.symbol })
      .from(symbolsTable)
      .where(eq(symbolsTable.symbol, symbol))
      .limit(1);
    return Boolean(row);
  } catch (error) {
    yutuldu("isKnownSymbol", error);
    // Veritabanı düştüyse sembolü tanınmış sayma; dar sınır uygulanır ve
    // sağlayıcı kotası korunur. Yanlış tarafa düşmek burada güvenli olan.
    return false;
  }
});

/* --------------------------------------------------------------------------
   Endeks listesi eskime dedektörü

   `db/seed/indices.ts` elle bakılan tek büyük veri parçası ve otomatikleşmesi
   mümkün değil: Finnhub'ın /index/constituents ucu ücretsiz katmanda 403
   dönüyor, başka ücretsiz kaynak da yok. Dosya elle tazeleniyor ve bir kez
   gerçekten eskidi — SPCX 7 Temmuz 2026'da Nasdaq-100'e girdi, dosya 1
   Ağustos damgalı olmasına rağmen içermiyordu ve /piyasalar bileşenleri
   eksik gösterdi.

   Listeyi otomatik DÜZELTEMEYİZ ama bozulduğunu FARK EDEBİLİRİZ: dev bir
   şirket sembol tablosunda duruyor da hiçbir endekste görünmüyorsa,
   büyük ihtimalle endeks listesi geride kalmıştır. SPCX bu testten
   1,44 trilyon dolarla geçerdi.

   Kesin bir kanıt değil, bir koku: ABD'de listeli her dev şirket endekste
   olmak zorunda değil (yeni halka arzlar bekleme süresine tabi, çift
   kotasyonlar hiç girmeyebilir). Bu yüzden hata değil, cron raporuna düşen
   bir uyarı — insan bakıp karar verir.
   -------------------------------------------------------------------------- */

/** Bu piyasa değerinin üstünde olup endekste olmayanlar bildirilir. */
const INDEX_DRIFT_THRESHOLD_USD = 200e9;

export async function getIndexDriftCandidates(
  indexSymbols: Set<string>,
): Promise<{ symbol: string; name: string; marketCap: number }[]> {
  try {
    const rows = await db
      .select({
        symbol: symbolsTable.symbol,
        name: symbolsTable.name,
        marketCap: storedUsdCap,
        country: symbolsTable.country,
        isIndexProxy: symbolsTable.isIndexProxy,
      })
      .from(symbolsTable)
      .where(gte(storedUsdCap, INDEX_DRIFT_THRESHOLD_USD));

    return rows
      .filter(
        (row) =>
          // ETF'ler endeks üyesi değildir, doğal olarak listede yoklar.
          !row.isIndexProxy &&
          // ABD dışı merkezli şirket (SKHY, HSBC) S&P'ye girmez; değeri artık
          // dolar olsa da listede bulunmaması kopukluk sayılmaz.
          row.country === "US" &&
          row.marketCap !== null &&
          !indexSymbols.has(row.symbol),
      )
      .map((row) => ({
        symbol: row.symbol,
        name: row.name,
        marketCap: row.marketCap as number,
      }))
      .sort((a, b) => b.marketCap - a.marketCap);
  } catch (error) {
    yutuldu("getIndexDriftCandidates", error);
    return [];
  }
}

/** Profili en uzun süredir güncellenmeyen semboller — cron her gün bir
 *  dilimini tazeler. */
export async function getStalestSymbols(limit: number): Promise<string[]> {
  try {
    // Eski upsert ülke ve parayı yazmıyordu. Öncelik eksik ADS ve
    // endeks kayıtlarında. Geçici bekleyenleri LIMIT öncesinde ayırmak
    // için yalnız seçim alanlarını al, ekran önbelleğine başvurma.
    const rows = await db
      .select({
        symbol: symbolsTable.symbol,
        country: symbolsTable.country,
        currency: symbolsTable.currency,
        updatedAt: symbolsTable.updatedAt,
        shareOutstanding: symbolsTable.shareOutstanding,
        marketCap: symbolsTable.marketCap,
      })
      .from(symbolsTable)
      .where(eq(symbolsTable.isIndexProxy, false));
    return profileQueue(rows, limit);
  } catch (error) {
    yutuldu("getStalestSymbols", error);
    return [];
  }
}

/* --------------------------------------------------------------------------
   Mercek yazıları

   Sıralama olay tarihine göre: bir dosya olaydan günler sonra yazılabilir
   (arşiv doldurulurken hep öyle olacak) ve okuyucu için önemli olan yazının
   ne zaman yazıldığı değil, olayın ne zaman yaşandığı.
   -------------------------------------------------------------------------- */

export type StoryIndexRow = Pick<
  StoryRow,
  | "slug"
  | "title"
  | "dek"
  | "eventDate"
  | "symbols"
  | "readMinutes"
  | "locale"
  /* Site haritasının `lastModified`i: olay günü değil, metnin son yazıldığı an. */
  | "updatedAt"
>;

/**
 * Arşiv slug başına TEK kayıt döndürür: istenen dildeki sürüm varsa o,
 * yoksa hangi dilde yazıldıysa o. Çeviri rutini akşamları koşuyor ve iki
 * dil arasında her zaman bir boşluk penceresi olacak; o pencerede İngilizce
 * ekranı boş bırakmak yerine orijinal gösterilir. Satırda `locale` bu
 * yüzden dönüyor — arayüz "TR" rozetini oradan basar.
 */
/**
 * Arşivdeki tekil yazı sayısı — dil satırları tekilleştirilmiş.
 *
 * Sayfalama künyesi ("60 / 128") ve filtre çipleri bunu istiyor: liste
 * kırpıldığı için sayım kırpılmış listeden yapılamaz.
 */
export async function countStories(): Promise<number> {
  try {
    const [row] = await db
      .select({ total: sql<number>`count(distinct ${stories.slug})::int` })
      .from(stories);
    return row?.total ?? 0;
  } catch (error) {
    yutuldu("countStories", error);
    return 0;
  }
}

/**
 * Tek bir sembolün yazı sayısı — hisse sayfasındaki mercek bloğu için.
 *
 * `countStoriesBySymbol()` DEĞİL: o, filtre çipleri için tablonun tamamını
 * çekip bellekte grupluyor ve burada tek bir sayı isteniyor.
 *
 * `count(distinct slug)` ZORUNLU — tablo dil başına bir satır tutuyor, ham
 * `count(*)` her yazıyı iki kez sayar.
 */
export async function countStoriesForSymbol(symbol: string): Promise<number> {
  try {
    const [row] = await db
      .select({ total: sql<number>`count(distinct ${stories.slug})::int` })
      .from(stories)
      .where(sql`${stories.symbols} @> ${JSON.stringify([symbol])}::jsonb`);
    return row?.total ?? 0;
  } catch (error) {
    yutuldu("countStoriesForSymbol", error);
    return 0;
  }
}

/**
 * Arşivdeki sembollerin yazı sayısı — filtre çipleri için.
 *
 * ÇİPLER YÜKLENEN PENCEREDEN DEĞİL ARŞİVİN TAMAMINDAN sayılıyor. Sayım
 * ekrandaki listeden yapılırken iki şey birden yanlıştı: yalnızca eski
 * yazılarda geçen bir şirket hiç çip almıyor (41 yazılık arşivin 24'ü
 * yüklüydü), çip alanların sayısı da gerçek toplamdan küçük çıkıyordu.
 *
 * SORGU İKİ SÜTUN ÇEKİYOR. `jsonb` dizisini Postgres'te açıp gruplamak daha
 * zarif olurdu ama ham SQL yazmayı gerektiriyor; slug ve sembol listesi iki
 * küçük sütun ve arşiv bu ölçekte (yüzler mertebesi) tek gidiş-dönüşte
 * geliyor. Binlere çıkarsa gruplama veritabanına taşınmalı.
 *
 * Dil satırları tekilleştiriliyor: aynı yazının TR ve EN sürümü iki değil
 * bir sayılır.
 */
export async function countStoriesBySymbol(): Promise<Map<string, number>> {
  try {
    const rows = await db
      .select({ slug: stories.slug, symbols: stories.symbols })
      .from(stories);

    const slugsOf = new Map<string, Set<string>>();
    for (const row of rows) {
      for (const symbol of row.symbols ?? []) {
        const held = slugsOf.get(symbol) ?? new Set<string>();
        held.add(row.slug);
        slugsOf.set(symbol, held);
      }
    }
    return new Map(
      [...slugsOf].map(([symbol, slugs]) => [symbol, slugs.size]),
    );
  } catch (error) {
    yutuldu("countStoriesBySymbol", error);
    return new Map();
  }
}

/**
 * Bir sembolün geçtiği mercek yazıları — hisse sayfası için.
 *
 * SORGU VERİTABANINDA SÜZÜYOR. Arşivin tamamını çekip bellekte `symbols`
 * dizisini taramak, yazı sayısı büyüdükçe her hisse sayfasına binen bir
 * maliyet olurdu; `jsonb` içinde arama Postgres'in kendi işi.
 *
 * Dil düşüşü arşivdekiyle aynı kural: istenen dildeki sürüm varsa o, yoksa
 * yazının orijinali. Aynı slug iki dilde de dönebileceği için tekilleştirme
 * burada da yapılıyor.
 */
export async function getStoriesForSymbol(
  symbol: string,
  locale: string,
  limit = 3,
): Promise<StoryIndexRow[]> {
  try {
    const rows = await db
      .select({
        slug: stories.slug,
        title: stories.title,
        dek: stories.dek,
        eventDate: stories.eventDate,
        symbols: stories.symbols,
        readMinutes: stories.readMinutes,
        locale: stories.locale,
        updatedAt: stories.updatedAt,
      })
      .from(stories)
      .where(sql`${stories.symbols} @> ${JSON.stringify([symbol])}::jsonb`)
      .orderBy(desc(stories.eventDate), desc(stories.publishedAt))
      .limit(limit * 2);

    const bySlug = new Map<string, StoryIndexRow>();
    for (const row of rows) {
      const held = bySlug.get(row.slug);
      if (!held) bySlug.set(row.slug, row);
      else if (held.locale !== locale && row.locale === locale) {
        bySlug.set(row.slug, row);
      }
    }
    return [...bySlug.values()].slice(0, limit);
  } catch (error) {
    yutuldu("getStoriesForSymbol", error);
    return [];
  }
}

export async function getStories(
  locale: string,
  limit = 60,
): Promise<StoryIndexRow[]> {
  try {
    const rows = await memoShared(`stories-index:${limit}`, { ttlMs: CONTENT_MEMO_MS, tables: ["stories"] }, () => db
      .select({
        slug: stories.slug,
        title: stories.title,
        dek: stories.dek,
        eventDate: stories.eventDate,
        symbols: stories.symbols,
        readMinutes: stories.readMinutes,
        locale: stories.locale,
        updatedAt: stories.updatedAt,
      })
      .from(stories)
      .orderBy(desc(stories.eventDate), desc(stories.publishedAt))
      /* Dil başına bir satır düşebileceği için sınır iki katıyla çekilir;
         birleştirme sonrası tekrar kırpılır. */
      .limit(limit * 2));

    const bySlug = new Map<string, StoryIndexRow>();
    for (const row of rows) {
      const held = bySlug.get(row.slug);
      if (!held) {
        bySlug.set(row.slug, row);
      } else if (held.locale !== locale && row.locale === locale) {
        /* Map sıra korur: değeri değiştirmek satırın yerini oynatmaz. */
        bySlug.set(row.slug, row);
      }
    }
    return [...bySlug.values()].slice(0, limit);
  } catch (error) {
    yutuldu("getStories", error);
    return [];
  }
}

/** İstenen dil yoksa yazının orijinali döner — sayfa dil notunu kendisi basar. */
/* `cache()` SARMALI — `getNewsById` ile aynı sebep. Yazı sayfası aynı
   satırı iki kez istiyor: `generateMetadata` bir kez, gövde bir kez; ikisi
   de aynı istekte ve birebir aynı SQL iki kez Neon'a gidiyordu (ölçüldü).
   İstek içi tekilleştirme ikinci turu düşürüyor. Argümanlar ilkel olduğu
   için anahtar doğrudan (slug, locale) çifti. */
const storyBySlug = cache(async function storyBySlug(
  slug: string,
  locale: string,
): Promise<StoryRow | null> {
  if (nulBaytli(slug)) return null; // `ReadOptions`
  /* Süreç notu (4 Aralık 2026) — gerekçe yukarıda, CONTENT_MEMO_MS. Ana
     sayfanın manşeti her çizimde bu satırı soruyordu; kota dolunca detay
     sayfası da notlu son hâlle çizilir, hata sınırına düşmez. */
  const rows = await memoShared(`story:${slug}`, { ttlMs: CONTENT_MEMO_MS, tables: ["stories"] }, () => db
    .select()
    .from(stories)
    .where(eq(stories.slug, slug))
    .limit(4));
  return rows.find((row) => row.locale === locale) ?? rows[0] ?? null;
});

/** `throwOnError`: detay sayfası için — gerekçe `ReadOptions`. */
export async function getStoryBySlug(
  slug: string,
  locale: string,
  options: ReadOptions = {},
): Promise<StoryRow | null> {
  try {
    return await storyBySlug(slug, locale);
  } catch (error) {
    if (options.throwOnError) throw error;
    yutuldu("getStoryBySlug", error);
    return null;
  }
}

/**
 * Mercek yazısının metninin SON GERÇEK düzeltme anı (8 Kasım).
 *
 * `stories.updated_at` rutinin aynı metni yeniden göndermesinde de
 * ilerliyordu (8 Kasım'dan önce); "Güncellendi" künyesi ona bakarsa
 * değişmemiş yazıyı güncel gösterirdi. Sürüm fotoğrafı ise yalnız metin
 * DEĞİŞİNCE alınıyor (`lib/content-write.ts` → `fotografAl`): en yeni
 * fotoğrafın anı, eski metnin yerini yenisinin aldığı an. Bültenin
 * `modifiedAt`i aynı kuralla (`getBriefArchive`). Hata künyeyi düşürür,
 * sayfayı değil.
 */
export const getStoryEditedAt = cache(async (slug: string, locale: string): Promise<Date | null> => {
  try {
    const [row] = await db
      .select({ at: sql<Date | null>`max(${storyRevisions.replacedAt})`.mapWith(storyRevisions.replacedAt) })
      .from(storyRevisions)
      .where(and(eq(storyRevisions.slug, slug), eq(storyRevisions.locale, locale)));
    return row?.at ?? null;
  } catch (error) {
    yutuldu("getStoryEditedAt", error);
    return null;
  }
});

/**
 * Bir mercek yazısının GERÇEKTEN yazıldığı diller.
 *
 * `hreflang` için. Künye koşulsuz iki dili ilan ediyordu ve çevirisi
 * olmayan yazıda bu, var olmayan bir İngilizce sürüm vaat etmek demekti:
 * İngilizce arayan biri arama sonucunda "İngilizce sürüm" görüp tıklıyor,
 * baştan sona Türkçe bir yazıya düşüyordu (sayfa orijinali "TR" rozetiyle
 * gösteriyor — bu doğru davranış, yanlış olan vaat).
 *
 * Site haritası aynı hatayı yapmıyor; `app/sitemap.ts` yalnızca dönen
 * satırın kendi dilini yazıyor ve gerekçesi orada kayıtlı. Bu fonksiyon
 * aynı kuralı sayfa künyesine taşıyor.
 *
 * Ayrı ve KÜÇÜK bir sorgu: yalnızca `locale` sütunu okunuyor ve
 * `stories_slug_locale_key` indeksinden geçiyor. `cache()` sarmalı olduğu
 * için künye ve gövde aynı istekte iki kez sormuyor.
 */
export const getStoryLocales = cache(async function getStoryLocales(
  slug: string,
): Promise<Locale[]> {
  if (nulBaytli(slug)) return [];
  try {
    const rows = await db
      .select({ locale: stories.locale })
      .from(stories)
      .where(eq(stories.slug, slug))
      .limit(4);
    return rows
      .map((row) => row.locale)
      .filter((value): value is Locale => isLocale(value));
  } catch (error) {
    yutuldu("getStoryLocales", error);
    return [];
  }
});

/* --------------------------------------------------------------------------
   Bilanço analizleri

   Dil yedeği mercek yazılarındakiyle aynı kural: kayıt dil başına bir satır,
   istenen dil yoksa orijinal gösterilir ve satır kendi `locale` değerini
   taşır — arayüz rozeti oradan basar. Analiz rutini iki dili birlikte
   yazıyor ama arada her zaman bir pencere olacak.
   -------------------------------------------------------------------------- */

/** Liste ekranlarının ihtiyacı — gövde metinleri çekilmez. */
export type AnalysisIndexRow = Pick<
  EarningsAnalysisRow,
  | "symbol"
  | "period"
  | "periodLabel"
  | "locale"
  | "company"
  | "sector"
  | "reportDate"
  | "timing"
  | "score"
  | "verdict"
  | "headline"
  | "revenue"
  | "revenueYoyPct"
  | "revenueEstimate"
  | "eps"
  | "epsSurprisePct"
  | "reactionPct"
  | "updatedAt"
> & {
  /** Tepki ilk seansın kapanışından ölçüldü (lib/first-session.ts); yoksa analizin yazıldığı an. */
  reactionMeasured?: boolean;
};

const ANALYSIS_INDEX_COLUMNS = {
  symbol: earningsAnalyses.symbol,
  period: earningsAnalyses.period,
  periodLabel: earningsAnalyses.periodLabel,
  locale: earningsAnalyses.locale,
  company: earningsAnalyses.company,
  sector: earningsAnalyses.sector,
  reportDate: earningsAnalyses.reportDate,
  timing: earningsAnalyses.timing,
  score: earningsAnalyses.score,
  verdict: earningsAnalyses.verdict,
  headline: earningsAnalyses.headline,
  revenue: earningsAnalyses.revenue,
  revenueYoyPct: earningsAnalyses.revenueYoyPct,
  revenueEstimate: earningsAnalyses.revenueEstimate,
  eps: earningsAnalyses.eps,
  epsSurprisePct: earningsAnalyses.epsSurprisePct,
  reactionPct: earningsAnalyses.reactionPct,
  updatedAt: earningsAnalyses.updatedAt,
} as const;

/** `symbol + period` başına tek satır; istenen dil öncelikli. */
function dedupeAnalyses<T extends { symbol: string; period: string; locale: string }>(
  rows: T[],
  locale: string,
  limit: number,
): T[] {
  const byKey = new Map<string, T>();
  for (const row of rows) {
    /* Anahtar tek kalıplı dönem: "q3-2026" ile "3c-2026" aynı analiz,
       aynı adres (`periodVariants`). */
    const key = `${row.symbol}:${canonicalPeriod(row.period)}`;
    const held = byKey.get(key);
    if (!held) {
      byKey.set(key, row);
    } else if (
      (held.locale !== locale && row.locale === locale) ||
      (held.locale === row.locale && canonicalPeriod(held.period) !== held.period)
    ) {
      /* Map sıra korur: değeri değiştirmek satırın yerini oynatmaz. */
      byKey.set(key, row);
    }
  }
  return [...byKey.values()].slice(0, limit);
}

export type AnalysisSort = "tarih" | "skor" | "tepki";

export async function getAnalyses(
  locale: string,
  options: { limit?: number; sort?: AnalysisSort; symbols?: string[] } = {},
): Promise<AnalysisIndexRow[]> {
  const limit = options.limit ?? 40;
  const sort = options.sort ?? "tarih";
  try {
    const order =
      sort === "skor"
        ? [desc(earningsAnalyses.score), desc(earningsAnalyses.reportDate)]
        : sort === "tepki"
          ? [
              /* NULLS LAST. `reaction_pct` nullable ve Postgres'in `DESC`
                 varsayılanı NULLS FIRST: "Tepki" sekmesine geçen okuyucu, en
                 büyük tepkiyi veren bilançolar yerine tepki verisi hiç
                 girilmemiş kayıtları görüyordu — sıralamanın vaat ettiğinin
                 tam tersi. */
              sql`${earningsAnalyses.reactionPct} desc nulls last`,
              desc(earningsAnalyses.reportDate),
            ]
          : [desc(earningsAnalyses.reportDate), desc(earningsAnalyses.publishedAt)];

    const query = db.select(ANALYSIS_INDEX_COLUMNS).from(earningsAnalyses);
    /* Süreç notu (4 Aralık 2026) — gerekçe yukarıda, CONTENT_MEMO_MS. */
    const memoKey = `analyses:${options.sort ?? ""}:${limit}:${options.symbols ? [...options.symbols].sort().join(",") : "*"}`;
    const rows = await memoShared(memoKey, { ttlMs: CONTENT_MEMO_MS, tables: ["earnings_analyses"] }, () => (options.symbols
      ? query.where(inArray(earningsAnalyses.symbol, options.symbols))
      : query
    )
      .orderBy(...order)
      /* Dil başına bir satır düşebileceği için sınır iki katıyla çekilir. */
      .limit(limit * 2));

    return dedupeAnalyses(rows, locale, limit);
  } catch (error) {
    yutuldu("getAnalyses", error);
    return [];
  }
}

/**
 * Analizi olan bütün semboller, en son analiz edileni önce (20 Ekim).
 *
 * Analizler arşivinin süzgeç çipleri (sektörler, "Takip") ve süzgecin
 * kendisi en son 60 analizden türüyordu: arşiv 60'ı geçince eski analizler
 * süzgeçten sessizce düşüyor, analizlerinin hepsi eski olan sektörün çipi
 * hiç basılmıyordu. Çip kümesi artık arşivin tamamından; satır başına tek
 * sembol, gövde yok — hafif bir sorgu.
 */
export async function getAnalyzedSymbols(): Promise<string[]> {
  try {
    const latest = sql<string>`max(${earningsAnalyses.reportDate})`;
    const rows = await db
      .select({ symbol: earningsAnalyses.symbol, latest })
      .from(earningsAnalyses)
      .groupBy(earningsAnalyses.symbol)
      .orderBy(desc(latest));
    return rows.map((row) => row.symbol);
  } catch (error) {
    yutuldu("getAnalyzedSymbols", error);
    return [];
  }
}

/** İstenen dil yoksa analizin orijinali döner — sayfa dil notunu kendi basar. */
/* `cache()` SARMALI — gerekçe `getStoryBySlug` künyesinde; analiz detay
   sayfası da aynı satırı künye ve gövde için iki kez istiyor. */
const analysisRow = cache(async function analysisRow(
  symbol: string,
  period: string,
  locale: string,
): Promise<EarningsAnalysisRow | null> {
  if (nulBaytli(symbol, period)) return null; // `ReadOptions`
  const rows = await db
    .select()
    .from(earningsAnalyses)
    .where(
      and(
        eq(earningsAnalyses.symbol, symbol.toUpperCase()),
        /* İki yazım birden — gerekçe `periodVariants`. */
        inArray(earningsAnalyses.period, periodVariants(period)),
      ),
    )
    .limit(8);
  return pickAnalysisRow(rows, locale);
});

/** `throwOnError`: detay sayfası için — gerekçe `ReadOptions`. */
export async function getAnalysis(
  symbol: string,
  period: string,
  locale: string,
  options: ReadOptions = {},
): Promise<EarningsAnalysisRow | null> {
  try {
    return await analysisRow(symbol, period, locale);
  } catch (error) {
    if (options.throwOnError) throw error;
    yutuldu("getAnalysis", error);
    return null;
  }
}

/**
 * Şirketin en son analizindeki ORTALAMA ANALİST HEDEF FİYATI (30 Eylül).
 *
 * Finnhub'ın `/stock/price-target` ucu ücretsiz katmanda kapalı (403,
 * `lib/providers/finnhub-depth.ts`). Elimizdeki tek kaynak analiz rutininin
 * yazdığı `target_price` — tanımı "analistlerin ortalama 12 aylık hedefi",
 * yanında hedefi veren analist sayısı (`docs/claude-rutinler.md` § 4).
 * Sayı CANLI DEĞİL, analizin yazıldığı anın hedefi: ekran onu tarihiyle ve
 * analize bağlantıyla basıyor (CLAUDE.md, veri dürüstlüğü).
 *
 * Hedef dil bağımsız bir sayı ama dönem ETİKETİ değil ("2Ç FY2027" /
 * "Q2 FY2027"): en yeni rapor tarihinin satırlarından okuyucunun dilindeki
 * seçiliyor, yoksa öteki. `period` analiz sayfasının adresi için.
 */
type LatestTarget = {
  targetPrice: number;
  analystCount: number | null;
  reportDate: string;
  period: string;
  periodLabel: string;
};

export const getLatestTarget = cache(async function getLatestTarget(
  symbol: string,
  locale: string,
): Promise<LatestTarget | null> {
  try {
    const rows = await db
      .select({
        targetPrice: earningsAnalyses.targetPrice,
        analystCount: earningsAnalyses.analystCount,
        reportDate: earningsAnalyses.reportDate,
        period: earningsAnalyses.period,
        periodLabel: earningsAnalyses.periodLabel,
        locale: earningsAnalyses.locale,
      })
      .from(earningsAnalyses)
      .where(
        and(
          eq(earningsAnalyses.symbol, symbol.toUpperCase()),
          sql`${earningsAnalyses.targetPrice} is not null`,
        ),
      )
      .orderBy(desc(earningsAnalyses.reportDate))
      .limit(4);
    const newest = rows.filter((candidate) => candidate.reportDate === rows[0]?.reportDate);
    const row = newest.find((candidate) => candidate.locale === locale) ?? newest[0];
    if (!row || row.targetPrice === null || !(row.targetPrice > 0)) return null;
    return {
      targetPrice: row.targetPrice,
      analystCount: row.analystCount,
      reportDate: row.reportDate,
      period: row.period,
      periodLabel: row.periodLabel,
    };
  } catch (error) {
    yutuldu("getLatestTarget", error);
    return null;
  }
});

/**
 * Bir bilanço analizinin GERÇEKTEN yazıldığı diller.
 *
 * Gerekçe `getStoryLocales` künyesinde — aynı `hreflang` sorunu, aynı
 * çözüm. Anahtar `earnings_analyses_key` (symbol, period, locale).
 */
export const getAnalysisLocales = cache(async function getAnalysisLocales(
  symbol: string,
  period: string,
): Promise<Locale[]> {
  if (nulBaytli(symbol, period)) return [];
  try {
    const rows = await db
      .select({ locale: earningsAnalyses.locale })
      .from(earningsAnalyses)
      .where(
        and(
          eq(earningsAnalyses.symbol, symbol.toUpperCase()),
          /* Bir dilde `q3-…`, ötekinde `3c-…` satırı olsa da iki dil aynı
             adreste eşleşir — gerekçe `periodVariants`. */
          inArray(earningsAnalyses.period, periodVariants(period)),
        ),
      )
      .limit(8);
    return [...new Set(rows.map((row) => row.locale))]
      .filter((value): value is Locale => isLocale(value));
  } catch (error) {
    yutuldu("getAnalysisLocales", error);
    return [];
  }
});

/**
 * Takvim satırına düşecek rozetler.
 *
 * Anahtar `SEMBOL:TARİH`: takvim satırının kimliği bu ikili, analizin
 * `period` alanı ise şirketin kendi mali takviminden geliyor ve takvim
 * satırında böyle bir alan yok. Eşleşme tarihten kuruluyor.
 */
export type AnalysisBadge = {
  symbol: string;
  period: string;
  verdict: string;
  score: number;
};

export async function getAnalysisBadges(
  /* `null` = SEMBOL SÜZGECİ YOK, yalnızca tarih aralığı (20 Ekim). Takvim
     ekranları sembol listesini takvim satırlarından çıkarıyordu, yani rozet
     sorgusu takvim sorgusunu bekliyordu: ilk bayta ikinci bir sıralı Neon
     turu. Aralık verildiğinde sembol süzgeci gereksiz — rozet yalnızca
     takvim satırının SEMBOL:TARİH anahtarıyla aranıyor, fazladan anahtar
     zararsız — ve sorgu takvimle AYNI TURDA koşabiliyor. Aralıksız `null`
     arşivin tamamı demek; o yüzden boş döner. */
  symbols: string[] | null,
  locale: string,
  /* TARİH ARALIĞI ŞART DEĞİL AMA OLMALI. Süzgeç yokken fonksiyon verilen
     sembollerin TÜM analiz arşivini çekiyordu — takvim ekranı bunu 30 günlük
     takvimin tekil sembolleriyle çağırıyor, yani bilanço sezonunda binlerce
     elemanlı bir `inArray` ve arşivin tamamı. Oysa rozet yalnızca takvim
     satırının SEMBOL:TARİH anahtarıyla eşleşenler için kullanılıyor, geri
     kalan her satır aşağıda atılıyor. `earnings_analyses_report_idx` bu
     süzgeci karşılıyor. */
  range?: { from: string; to: string },
): Promise<Record<string, AnalysisBadge>> {
  if (symbols ? symbols.length === 0 : !range) return {};
  try {
    const bySymbol = symbols ? inArray(earningsAnalyses.symbol, [...new Set(symbols)]) : undefined;
    /* Süreç notu (4 Aralık 2026) — gerekçe yukarıda, CONTENT_MEMO_MS. */
    const memoKey = `analysis-badges:${symbols ? [...new Set(symbols)].sort().join(",") : "*"}:${range ? `${range.from}:${range.to}` : ""}`;
    const rows = await memoShared(memoKey, { ttlMs: CONTENT_MEMO_MS, tables: ["earnings_analyses"] }, () => db
      .select({
        symbol: earningsAnalyses.symbol,
        period: earningsAnalyses.period,
        locale: earningsAnalyses.locale,
        verdict: earningsAnalyses.verdict,
        score: earningsAnalyses.score,
        reportDate: earningsAnalyses.reportDate,
      })
      .from(earningsAnalyses)
      .where(
        range
          ? and(
              bySymbol,
              gte(earningsAnalyses.reportDate, range.from),
              lte(earningsAnalyses.reportDate, range.to),
            )
          : bySymbol,
      ));

    const out: Record<string, AnalysisBadge> = {};
    for (const row of rows) {
      const key = `${row.symbol}:${row.reportDate}`;
      /* Aynı bilançonun iki dil satırı aynı rozeti taşır; yine de istenen
         dildeki kayıt kazansın ki `period` slug'ı o dilin sayfasına gitsin. */
      if (!out[key] || row.locale === locale) {
        out[key] = {
          symbol: row.symbol,
          period: row.period,
          verdict: row.verdict,
          score: row.score,
        };
      }
    }
    return out;
  } catch (error) {
    yutuldu("getAnalysisBadges", error);
    return {};
  }
}
