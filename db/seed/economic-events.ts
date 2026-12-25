/**
 * Ekonomik takvim tohumu.
 *
 * Buraya yalnızca **ilan edilmiş veya kurala bağlı** tarihler girer:
 *   - CPI ve FOMC tarihleri BLS ve Federal Reserve'ün yayımladığı takvimlerden
 *   - Employment Situation, BLS'in yayımladığı takvimden (kural "ayın ilk
 *     Cuma günü" ama istisnası var: 2027 Ocak'ta ilk Cuma yılbaşına denk
 *     geldiği için yayın 8'ine kaydı. Bu yüzden üretilmiyor, işleniyor.)
 *   - İşsizlik başvuruları, "her Perşembe 08:30 ET; perşembe federal
 *     tatilse çarşamba" kuralından — tek ÜRETİLEN seri bu, her tohum
 *     koşumunda bugünden bir yıl ileri dolar.
 *
 * Tahmin edilen tarih yazılmaz.
 *
 * BURASI ARTIK YALNIZCA BAŞLANGIÇ. Takvimin ileriye doğru dolması günlük
 * cron'un işi: `lib/calendar-sync.ts` FRED'in yayın takviminden TÜFE,
 * istihdam raporu ve çekirdek PCE tarihlerini bir yıl ileriye kadar çekiyor
 * ve buradaki elle işlenmiş kayıtlara dokunmuyor. Yani bu dosyadaki CPI ve
 * istihdam listeleri bitse bile takvim boşalmıyor.
 *
 * TEK İSTİSNA FOMC. Fed'in toplantı takvimi bir FRED yayını değil — politika
 * faizi serisinin bağlı olduğu H.15 günlük çıkar, toplantı günleriyle ilgisi
 * yoktur. FOMC tarihleri elle işlenir ve BİTER. `manualCoverage()` kalan ömrü
 * hesaplar, `npm run db:seed` her koşumda yazdırır, eşiğin altına inince
 * uyarır. Kaynak:
 *   FOMC → federalreserve.gov/monetarypolicy/fomccalendars.htm
 *   (BLS takvimi de hâlâ elle tazelenebilir: bls.gov/schedule/news_release/ —
 *    ama artık zorunlu değil, FRED aynı tarihleri veriyor.)
 *
 * Tüm saatler New York saatiyle (ET).
 */

import { todayEt } from "../../lib/market-hours";

type EconomicEventSeed = {
  eventDate: string;
  eventTimeEt: string | null;
  slug: string;
  titleTr: string;
  titleEn: string;
  importance: "high" | "medium" | "low";
  unit: string | null;
  fredSeriesId: string | null;
  source: string;
};

/** Kaynak: BLS CPI yayın takvimi — hepsi 08:30 ET. */
const CPI_RELEASES: { date: string; refTr: string; refEn: string }[] = [
  { date: "2026-08-12", refTr: "Temmuz", refEn: "July" },
  { date: "2026-09-11", refTr: "Ağustos", refEn: "August" },
  { date: "2026-10-14", refTr: "Eylül", refEn: "September" },
  { date: "2026-11-10", refTr: "Ekim", refEn: "October" },
  { date: "2026-12-10", refTr: "Kasım", refEn: "November" },
  { date: "2027-01-13", refTr: "Aralık", refEn: "December" },
  { date: "2027-02-11", refTr: "Ocak", refEn: "January" },
  { date: "2027-03-10", refTr: "Şubat", refEn: "February" },
  { date: "2027-04-13", refTr: "Mart", refEn: "March" },
  { date: "2027-05-12", refTr: "Nisan", refEn: "April" },
  { date: "2027-06-10", refTr: "Mayıs", refEn: "May" },
  { date: "2027-07-14", refTr: "Haziran", refEn: "June" },
  { date: "2027-08-11", refTr: "Temmuz", refEn: "July" },
  { date: "2027-09-14", refTr: "Ağustos", refEn: "August" },
  { date: "2027-10-14", refTr: "Eylül", refEn: "September" },
  { date: "2027-11-10", refTr: "Ekim", refEn: "October" },
  { date: "2027-12-10", refTr: "Kasım", refEn: "November" },
];

/**
 * Kaynak: federalreserve.gov FOMC takvimi.
 * Faiz kararı toplantının ikinci günü 14:00 ET'de açıklanır;
 * SEP (nokta grafiği) olan toplantılar ayrıca işaretlenir.
 *
 * 2027 TAKVİMİ DEĞİŞTİ (Fed duyurusu, 12 Kasım 2026): 26-27 Ekim toplantısı
 * yalnız para politikası stratejisi için, sonunda faiz kararı YOK; yılın son
 * kararı 7-8 Aralık yerine 16-17 Kasım'da (projeksiyonlu). Listeden düşen
 * günleri canlı takvimden `lib/calendar-sync.ts` siler.
 */
const FOMC_DECISIONS: { date: string; sep: boolean }[] = [
  { date: "2026-09-16", sep: true },
  { date: "2026-10-28", sep: false },
  { date: "2026-12-09", sep: true },
  { date: "2027-01-27", sep: false },
  { date: "2027-03-17", sep: true },
  { date: "2027-04-28", sep: false },
  { date: "2027-06-09", sep: true },
  { date: "2027-07-28", sep: false },
  { date: "2027-09-15", sep: true },
  { date: "2027-11-17", sep: true },
];

/** Tutanak, kararın üç hafta sonrasında 14:00 ET'de çıkar (Fed'in kuralı). */
const MINUTES_LAG_DAYS = 21;

function plusDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** BLS kuralı: Employment Situation ayın ilk Cuma günü 08:30 ET. */
const PAYROLL_RELEASES: { date: string; refTr: string; refEn: string }[] = [
  { date: "2026-08-07", refTr: "Temmuz", refEn: "July" },
  { date: "2026-09-04", refTr: "Ağustos", refEn: "August" },
  { date: "2026-10-02", refTr: "Eylül", refEn: "September" },
  { date: "2026-11-06", refTr: "Ekim", refEn: "October" },
  { date: "2026-12-04", refTr: "Kasım", refEn: "November" },
  { date: "2027-01-08", refTr: "Aralık", refEn: "December" },
  { date: "2027-02-05", refTr: "Ocak", refEn: "January" },
  { date: "2027-03-05", refTr: "Şubat", refEn: "February" },
  { date: "2027-04-02", refTr: "Mart", refEn: "March" },
  { date: "2027-05-07", refTr: "Nisan", refEn: "April" },
  { date: "2027-06-04", refTr: "Mayıs", refEn: "May" },
  { date: "2027-07-02", refTr: "Haziran", refEn: "June" },
  { date: "2027-08-06", refTr: "Temmuz", refEn: "July" },
  { date: "2027-09-03", refTr: "Ağustos", refEn: "August" },
  { date: "2027-10-08", refTr: "Eylül", refEn: "September" },
  { date: "2027-11-05", refTr: "Ekim", refEn: "October" },
  { date: "2027-12-03", refTr: "Kasım", refEn: "November" },
];

/**
 * Kaynak: BEA yayın takvimi (bea.gov/news/schedule, "Personal Income and
 * Outlays"), 25 Aralık 2026'da okundu; hepsi 08:30 ET. Liste BİTER ama
 * FRED senkronu ilan edilen tarihleri kendisi de ekliyor.
 */
const PCE_RELEASES: { date: string; refTr: string; refEn: string }[] = [
  { date: "2027-01-28", refTr: "Aralık", refEn: "December" },
  { date: "2027-02-25", refTr: "Ocak", refEn: "January" },
  { date: "2027-03-31", refTr: "Şubat", refEn: "February" },
  { date: "2027-04-29", refTr: "Mart", refEn: "March" },
  { date: "2027-05-27", refTr: "Nisan", refEn: "April" },
  { date: "2027-06-25", refTr: "Mayıs", refEn: "May" },
  { date: "2027-07-29", refTr: "Haziran", refEn: "June" },
  { date: "2027-08-25", refTr: "Temmuz", refEn: "July" },
  { date: "2027-09-30", refTr: "Ağustos", refEn: "August" },
  { date: "2027-10-28", refTr: "Eylül", refEn: "September" },
  { date: "2027-11-24", refTr: "Ekim", refEn: "October" },
  { date: "2027-12-22", refTr: "Kasım", refEn: "November" },
];

/* BAŞLIKLARDA EM DASH YOK. Sekiz olay adı "TÜFE — Ağustos Verisi" kalıbıyla
   yazılıyordu ve tire burada gösterge adıyla referans dönemini ayırıyordu.
   Bunlar makale nesri değil, takvim satırında okunan ETİKETLER; tasarım
   kuralı (design-taste-frontend §9.G) tam bu tür arayüz metnini hedefliyor.

   Tire kaldırılırken cümle yeniden kurulmadı, SIRALAMA değişti: dönem başa
   geldi. "Ağustos TÜFE Verisi" hem Türkçede hem "August CPI Data" biçimiyle
   İngilizcede doğal sıralama; ayırıcıya hiç gerek kalmıyor. Virgül ya da
   parantez de olurdu ama ikisi de ayırıcının kendisini koruyup yalnızca
   şeklini değiştirirdi.

   VERİTABANI KENDİLİĞİNDEN GÜNCELLENMEZ. Bu dosya tohum; mevcut satırlar
   eski başlığı taşımaya devam eder. `npm run db:seed` `onConflictDoUpdate`
   ile yazıyor, yani bir kez koşturulması gerekiyor. */
function cpiEvents(): EconomicEventSeed[] {
  return CPI_RELEASES.flatMap(({ date, refTr, refEn }) => [
    {
      eventDate: date,
      eventTimeEt: "08:30",
      slug: `cpi-${date}`,
      titleTr: `${refTr} TÜFE Verisi`,
      titleEn: `${refEn} CPI Data`,
      importance: "high" as const,
      unit: "%",
      fredSeriesId: "CPIAUCSL",
      source: "bls-schedule",
    },
    {
      eventDate: date,
      eventTimeEt: "08:30",
      slug: `core-cpi-${date}`,
      titleTr: `${refTr} Çekirdek TÜFE Verisi`,
      titleEn: `${refEn} Core CPI Data`,
      importance: "high" as const,
      unit: "%",
      fredSeriesId: "CPILFESL",
      source: "bls-schedule",
    },
  ]);
}

function fomcEvents(): EconomicEventSeed[] {
  return FOMC_DECISIONS.flatMap(({ date, sep }) => {
    const events: EconomicEventSeed[] = [
      {
        eventDate: date,
        eventTimeEt: "14:00",
        slug: `fomc-rate-${date}`,
        titleTr: "Fed Faiz Kararı (FOMC)",
        titleEn: "Fed Rate Decision (FOMC)",
        importance: "high",
        unit: "%",
        fredSeriesId: "DFEDTARU",
        source: "federalreserve",
      },
      {
        eventDate: date,
        eventTimeEt: "14:30",
        slug: `fomc-presser-${date}`,
        titleTr: "Fed Başkanı Basın Toplantısı",
        titleEn: "Fed Chair Press Conference",
        importance: "high",
        unit: null,
        fredSeriesId: null,
        source: "federalreserve",
      },
    ];

    const minutes = plusDays(date, MINUTES_LAG_DAYS);
    events.push({
      eventDate: minutes,
      eventTimeEt: "14:00",
      slug: `fomc-minutes-${minutes}`,
      titleTr: "Fed Toplantı Tutanakları",
      titleEn: "Fed Meeting Minutes",
      importance: "medium",
      unit: null,
      fredSeriesId: null,
      source: "federalreserve",
    });

    if (sep) {
      events.push({
        eventDate: date,
        eventTimeEt: "14:00",
        slug: `fomc-sep-${date}`,
        titleTr: "Fed Ekonomik Projeksiyonları (Nokta Grafiği)",
        titleEn: "Fed Economic Projections (Dot Plot)",
        importance: "high",
        unit: null,
        fredSeriesId: null,
        source: "federalreserve",
      });
    }

    return events;
  });
}

function pceEvents(): EconomicEventSeed[] {
  return PCE_RELEASES.map(({ date, refTr, refEn }) => ({
    eventDate: date,
    eventTimeEt: "08:30",
    slug: `core-pce-${date}`,
    titleTr: `${refTr} Çekirdek PCE Verisi`,
    titleEn: `${refEn} Core PCE Data`,
    importance: "high" as const,
    unit: "%",
    fredSeriesId: "PCEPILFE",
    source: "bea-schedule",
  }));
}

function payrollEvents(): EconomicEventSeed[] {
  return PAYROLL_RELEASES.flatMap(({ date, refTr, refEn }) => [
    {
      eventDate: date,
      eventTimeEt: "08:30",
      slug: `nfp-${date}`,
      titleTr: `${refTr} Tarım Dışı İstihdam Verisi`,
      titleEn: `${refEn} Nonfarm Payrolls Data`,
      importance: "high" as const,
      unit: "bin",
      fredSeriesId: "PAYEMS",
      source: "bls-rule",
    },
    {
      eventDate: date,
      eventTimeEt: "08:30",
      slug: `unemployment-${date}`,
      titleTr: `${refTr} İşsizlik Oranı Verisi`,
      titleEn: `${refEn} Unemployment Rate Data`,
      importance: "high" as const,
      unit: "%",
      fredSeriesId: "UNRATE",
      source: "bls-rule",
    },
  ]);
}

/**
 * Takvimde tatil olmayan ama kararnameyle federal ofislerin kapandığı
 * perşembeler. 24 Aralık 2026: DOL bülteninin ambargo satırı "Wednesday,
 * December 23, 2026" (dol.gov/ui/data.pdf).
 */
const CLOSED_BY_ORDER = new Set(["2026-12-24"]);

/**
 * Perşembe federal tatil mi — o hafta başvurular ÇARŞAMBA açıklanır (DOL:
 * Şükran Günü her yıl; 1 Ocak, 19 Haziran, 4 Temmuz, 11 Kasım ve 25 Aralık
 * perşembeye denk geldiğinde — ör. 3 Temmuz 2024, 18 Haziran ve 31 Aralık
 * 2025). Gözlenen gün kayması (cumartesi → cuma, pazar → pazartesi)
 * perşembeye hiç düşmediği için takvim tarihi yeter. Yalnız perşembe için
 * çağrılır: kasımın 22–28'i arasındaki perşembe dördüncü perşembedir.
 */
function federalHolidayThursday(date: string): boolean {
  if (CLOSED_BY_ORDER.has(date)) return true;
  const [, month, day] = date.split("-").map(Number);
  if (month === 11 && day >= 22 && day <= 28) return true;
  return [
    [1, 1],
    [6, 19],
    [7, 4],
    [11, 11],
    [12, 25],
  ].some(([m, d]) => m === month && d === day);
}

/**
 * Haftalık İşsizlik Başvuruları — her Perşembe 08:30 ET; perşembe federal
 * tatilse bir gün önce (`federalHolidayThursday`).
 *
 * 20 Ekim'e kadar burada "FRED senkronizasyonu bu istisnaları düzeltir"
 * yazıyordu ama düzelten yoktu: senkron (lib/calendar-sync.ts →
 * `finishWithRolling`) aynı üreteci çağırıp yalnız ekliyordu ve ICSA için
 * FRED'e hiç sormuyor. 26 Kasım 2026 Şükran Günü satırı takvimde, bülten
 * bağlamında yayın günü olarak duruyordu. Kayma artık burada; senkron da
 * üretilmeyen gelecek satırları siliyor.
 */
export function joblessClaimsEvents(from: string, weeks: number): EconomicEventSeed[] {
  const events: EconomicEventSeed[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);

  // İlk Perşembeye ilerle (getUTCDay: Perşembe = 4)
  while (cursor.getUTCDay() !== 4) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  for (let i = 0; i < weeks; i++) {
    const thursday = cursor.toISOString().slice(0, 10);
    const date = federalHolidayThursday(thursday)
      ? new Date(cursor.getTime() - 86_400_000).toISOString().slice(0, 10)
      : thursday;
    events.push({
      eventDate: date,
      eventTimeEt: "08:30",
      slug: `jobless-claims-${date}`,
      titleTr: "Haftalık İşsizlik Başvuruları",
      titleEn: "Initial Jobless Claims",
      importance: "medium",
      unit: "bin",
      fredSeriesId: "ICSA",
      source: "dol-rule",
    });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  return events;
}

/** İşsizlik başvurularının kaç hafta ileri tohumlanacağı. */
const JOBLESS_WEEKS = 52;

/* ---- Tüketici güveni (24 Aralık 2026, sahibinin isteği: "İkisini de ekle") ----
   Takvimde TÜFE, istihdam, PCE ve başvurular vardı; tüketici güveninin iki
   ölçüsü yoktu. İkisi de FRED'den gelemiyor: Conference Board endeksi FRED'de
   hiç yok, Michigan serisi (UMCSENT) ise kaynağın isteğiyle FRED'e BİR AY
   GECİKMELİ giriyor, yani FRED'in yayın takvimi gerçek açıklama gününü
   vermiyor. Bu yüzden biri kuraldan, öteki ilan edilmiş listeden. Gerçekleşen
   değer otomatik yazılmaz (`fredSeriesId` yok); satır yalnız gün ve saati
   taşır, uydurma rakam yok. */

/**
 * Conference Board Tüketici Güveni — kaynağın kendi kuralı: "her ayın son
 * Salı günü 10:00 ET" (conference-board.org/topics/consumer-confidence).
 * ARALIK İSTİSNASI: son salı yılbaşı haftasına düşüyor ve yayın bir hafta
 * öne alınıyor (23 Aralık 2025, 22 Aralık 2026; sitenin "sonraki yayın 26
 * Ocak" künyesiyle doğrulandı), yani aralıkta sondan bir önceki salı.
 */
export function consumerConfidenceDate(year: number, month: number): string {
  // Ayın son günü (UTC), oradan geriye ilk salıya (getUTCDay: Salı = 2).
  const cursor = new Date(Date.UTC(year, month, 0));
  while (cursor.getUTCDay() !== 2) cursor.setUTCDate(cursor.getUTCDate() - 1);
  if (month === 12) cursor.setUTCDate(cursor.getUTCDate() - 7);
  return cursor.toISOString().slice(0, 10);
}

export function consumerConfidenceEvents(from: string, months: number): EconomicEventSeed[] {
  const [year, month] = from.split("-").map(Number);
  const events: EconomicEventSeed[] = [];
  for (let i = 0; i <= months; i++) {
    const y = year + Math.floor((month - 1 + i) / 12);
    const m = ((month - 1 + i) % 12) + 1;
    const date = consumerConfidenceDate(y, m);
    if (date < from) continue;
    events.push({
      eventDate: date,
      eventTimeEt: "10:00",
      slug: `consumer-confidence-${date}`,
      titleTr: "Tüketici Güveni (Conference Board)",
      titleEn: "Consumer Confidence (Conference Board)",
      importance: "medium",
      unit: "puan",
      fredSeriesId: null,
      source: "cb-rule",
    });
  }
  return events;
}

/**
 * Michigan Üniversitesi Tüketici Güveni — ayda iki açıklama (öncü ve kesin),
 * 10:00 ET. Tarihler kuraldan türemiyor (25 Mart 2027 perşembe), kaynağın
 * ilan ettiği listeden: data.sca.isr.umich.edu "Release Dates for 2027".
 * Liste BİTER: 2028 tarihleri ilan edilince buraya eklenmeli.
 */
const UMICH_RELEASES: { date: string; final: boolean }[] = [
  { date: "2027-01-08", final: false }, { date: "2027-01-22", final: true },
  { date: "2027-02-12", final: false }, { date: "2027-02-26", final: true },
  { date: "2027-03-12", final: false }, { date: "2027-03-25", final: true },
  { date: "2027-04-09", final: false }, { date: "2027-04-23", final: true },
  { date: "2027-05-07", final: false }, { date: "2027-05-21", final: true },
  { date: "2027-06-11", final: false }, { date: "2027-06-25", final: true },
  { date: "2027-07-16", final: false }, { date: "2027-07-30", final: true },
  { date: "2027-08-13", final: false }, { date: "2027-08-27", final: true },
  { date: "2027-09-10", final: false }, { date: "2027-09-24", final: true },
  { date: "2027-10-08", final: false }, { date: "2027-10-22", final: true },
  { date: "2027-11-05", final: false }, { date: "2027-11-19", final: true },
  { date: "2027-12-03", final: false }, { date: "2027-12-17", final: true },
];

export function consumerSentimentEvents(from: string): EconomicEventSeed[] {
  return UMICH_RELEASES.filter((release) => release.date >= from).map((release) => ({
    eventDate: release.date,
    eventTimeEt: "10:00",
    slug: `consumer-sentiment-${release.date}`,
    titleTr: release.final ? "Michigan Tüketici Güveni (Kesin)" : "Michigan Tüketici Güveni (Öncü)",
    titleEn: release.final ? "Michigan Consumer Sentiment (Final)" : "Michigan Consumer Sentiment (Preliminary)",
    importance: "medium",
    unit: "puan",
    fredSeriesId: null,
    source: "umich-schedule",
  }));
}

/** İlan edilmiş takvimler (BLS, BEA, Fed): tohum da günlük senkron da buradan. */
export function announcedEventSeeds(): EconomicEventSeed[] {
  return [...cpiEvents(), ...pceEvents(), ...payrollEvents(), ...fomcEvents()];
}

/**
 * Kural ve listeden gelen, her senkronda yeniden üretilen seriler.
 * `claimsFrom`: başvurular bugünden geriye de üretilebilir; kuralı düzelen
 * geçmiş hafta kendini onarsın (24 Aralık 2026 perşembesi, gerçeği 23'ü).
 */
export function rollingEventSeeds(today: string, claimsFrom: string = today): EconomicEventSeed[] {
  return [
    ...joblessClaimsEvents(claimsFrom, JOBLESS_WEEKS),
    ...consumerConfidenceEvents(today, 12),
    ...consumerSentimentEvents(today),
  ];
}

export function economicEventSeeds(
  today: string = todayEt(),
): EconomicEventSeed[] {
  return [
    ...announcedEventSeeds(),
    /* Başlangıç ÇALIŞMA ANINDAN türer. Eskiden "2026-08-01" sabitti: tohum
       2027 yazında çalıştırıldığında geçmiş 40 haftayı yazıp geleceği boş
       bırakıyordu. Kural tabanlı olan tek seri bu olduğu için kendini
       yenileyebilen de yalnızca bu — her seed koşumu bugünden itibaren bir
       yıl ileriyi doldurur. */
    ...rollingEventSeeds(today),
  ].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
}

/* --------------------------------------------------------------------------
   Kapsam denetimi

   CPI, FOMC ve istihdam tarihleri KURAL DEĞİL, ilan edilmiş takvimlerdir:
   BLS ve Fed bunları yılda bir yayımlar ve buraya elle işlenir. Yani bu
   dosyanın bir son kullanma tarihi var ve o tarih geldiğinde takvim sessizce
   boşalıyordu — ekranda hata yok, sadece "yaklaşan olay yok" yazıyor.
   Yatırımcının FOMC gününü kaçırması için yeterli.

   Sessiz bitişi görünür bir uyarıya çeviriyoruz: `npm run db:seed` her
   koşumda kalan kapsamı yazdırır, eşiğin altına inince yüksek sesle söyler.
   Otomatik çözüm değil — hatırlatıcı. Asıl çözüm tarihleri tazelemek.
   -------------------------------------------------------------------------- */

/** Bu kadar günün altına inince tohum uyarı basar. */
export const COVERAGE_WARN_DAYS = 90;

type SeriesCoverage = {
  label: string;
  /** Elle işlenen son tarih; seri hiç yoksa null. */
  lastDate: string | null;
  /** Bugünden itibaren kaç gün kaldı. */
  daysLeft: number;
  /**
   * Bu seriyi günlük senkron KENDİ uzatıyor mu?
   *
   * `lib/calendar-sync.ts` FRED'in `/release/dates` ucundan TÜFE (CPIAUCSL)
   * ve istihdam (PAYEMS) tarihlerini çekip takvimi dolduruyor; FOMC oradan
   * gelmiyor çünkü Fed'in toplantı takvimi bir FRED "yayını" değil.
   *
   * Ayrım rapora yazılıyor çünkü olmadığında uyarı YANLIŞ İŞ yaptırıyor:
   * "tarihleri elle işle" diyen satır, aslında kendi kendine dolan iki seri
   * için de aynı şeyi söylüyordu. Bu yüzden bir kez BLS takvimini elle
   * çekmeye kalkıldı; oysa yapılacak bir şey yoktu — BLS 2027'yi henüz ilan
   * etmemişti ve ilan ettiği gün senkron zaten alacaktı.
   */
  auto: boolean;
};

/** Elle bakımı gereken serilerin kapsamı — kural tabanlı olanlar hariç. */
export function manualCoverage(today: string = todayEt()): SeriesCoverage[] {
  const daysBetween = (from: string, to: string) =>
    Math.round(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        86400000,
    );

  const lastOf = (dates: string[]): string | null =>
    dates.length > 0 ? [...dates].sort().at(-1)! : null;

  return [
    { label: "TÜFE (BLS)", lastDate: lastOf(CPI_RELEASES.map((r) => r.date)), auto: true },
    { label: "FOMC (Fed)", lastDate: lastOf(FOMC_DECISIONS.map((r) => r.date)), auto: false },
    {
      label: "İstihdam (BLS)",
      lastDate: lastOf(PAYROLL_RELEASES.map((r) => r.date)),
      auto: true,
    },
    { label: "PCE (BEA)", lastDate: lastOf(PCE_RELEASES.map((r) => r.date)), auto: true },
  ].map((entry) => ({
    ...entry,
    daysLeft: entry.lastDate ? daysBetween(today, entry.lastDate) : 0,
  }));
}
