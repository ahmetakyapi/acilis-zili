/**
 * NYSE / Nasdaq seans saatleri.
 *
 * Kaynakların tamamı (BLS, Fed, Finnhub) ABD borsa saatini New York saatiyle
 * yayınlar. Bu dosya ET ile UTC arasındaki tüm dönüşümleri tek yerde toplar —
 * yaz saati geçişleri de dahil. Başka hiçbir yerde manuel saat aritmetiği
 * yapılmaz.
 */

export const ET_ZONE = "America/New_York";

/** Seans sınırları, ET dakika cinsinden (00:00'dan itibaren). */
export const SESSION_BOUNDS = {
  preMarketOpen: 4 * 60, // 04:00
  regularOpen: 9 * 60 + 30, // 09:30 — açılış zili
  regularClose: 16 * 60, // 16:00 — kapanış zili
  afterHoursClose: 20 * 60, // 20:00
} as const;

/**
 * Uzatılmış seansın süresi — kapanış zilinden sonra kaç dakika.
 *
 * Normal günde 16:00→20:00, yani dört saat. Yarım günlerde de aynı dört
 * saat işliyor: borsa 13:00'te kapanıyorsa uzatılmış seans 17:00'de bitiyor
 * (Nasdaq'ın erken kapanış takvimi böyle yazıyor).
 *
 * SABİT BİR SAAT DEĞİL, BİR SÜRE. `getMarketStatus` yarım günlerde
 * `closeMinutes + 60` yazıyordu — 13:00 kapanışta uzatılmış seansı 14:00'te
 * bitiriyordu; grafik ise aynı günü doğru gölgeliyordu (kapanış + 240) ve
 * seans lejantı üçüncü bir şey söylüyordu (sabit 20:00). Aynı an üç yerde
 * üç farklı tanımla hesaplanıyordu. Kural artık tek yerde.
 */
export const AFTER_HOURS_MINUTES =
  SESSION_BOUNDS.afterHoursClose - SESSION_BOUNDS.regularClose;

/**
 * 23x5: GECE SEANSI (28 Kasım, sahibinin isteği: "bizim sistem buna hazır
 * mı" → "hepsini yapalım"). Nasdaq ve NYSE Arca (ve EDGX, 24X, MEMX)
 * 6 Aralık 2026 Pazar 21:00 ET'de (TR 7 Aralık 05:00) gece seansını
 * açıyor: her işlem gününün seansı ÖNCEKİ takvim gününün 21:00'inde
 * başlıyor ve 04:00'te ön seansa bağlanıyor; 20:00–21:00 arası borsa arası.
 * 21:00 sonrası işlemler borsada SONRAKİ işlem gününe yazılıyor. SEC
 * onayı 10 Nisan 2026. SIP hazırlığına bağlı hedef tarih artık yürürlükte.
 * Nasdaq ETA2026-77 ve NYSE Arca RM-26-08 (bölüm II.A) doğrulandı.
 * Bu saatler NYSE'nin ana tahtası veya her aracı kurum için geçerli değil.
 * https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2026-77
 * https://www.nyse.com/trade/equities/extended-hours-trading
 * https://www.nyse.com/trade/hours-calendars
 *
 * İKİ AŞAMA. Bu aşama GÖSTERİMİ kuruyor: `MarketStatus.overnightOpen`,
 * seans pencereleri, rozet ve metinler. `session` alanı gece boyunca
 * "closed" kalıyor ve fiyat/önbellek/alarm mantığı (yüzdeyi seansa
 * bağlayan `sessionDate`, `isOvernightTrade` koruması) değişmiyor: o
 * katmanın gece verisini nasıl tarihleyeceği (gün barı hangi güne
 * yazılıyor, gecikme) ancak 7 Aralık sabahı gerçek veriyle ölçülebilir.
 * Ölçmeden yüzde mantığını değiştirmek veri dürüstlüğü kuralına aykırı.
 */
export const OVERNIGHT_FIRST_SESSION = "2026-12-07";
/** Gece seansının açılışı, ÖNCEKİ takvim gününün ET dakikası (21:00). */
export const OVERNIGHT_OPEN_MINUTES = 21 * 60;

/** Bu işlem gününün seansı bir gece seansıyla mı başlıyor? (Gün bir işlem günü olmalı.) */
export function hasOvernightSession(sessionDate: string, holidays: MarketHoliday[]): boolean {
  return sessionDate >= OVERNIGHT_FIRST_SESSION && isTradingDay(sessionDate, holidays);
}

/** `sessionDate` işlem gününün gece seansının açılış anı (önceki takvim günü 21:00 ET). */
export function overnightOpenOf(sessionDate: string): Date {
  return etDateWithMinutes(addEtDays(sessionDate, -1), OVERNIGHT_OPEN_MINUTES);
}

export type MarketSession =
  | "pre-market"
  | "regular"
  | "after-hours"
  | "closed";

export type MarketHoliday = {
  /** "YYYY-MM-DD" ET */
  date: string;
  nameTr: string;
  nameEn: string;
  /** "HH:mm" ET — yarım gün ise erken kapanış, tam tatilse null. */
  earlyCloseEt: string | null;
};

export type MarketStatus = {
  session: MarketSession;
  /** Ana seans açık mı — pre/after bunun dışındadır. */
  isRegularOpen: boolean;
  /** ET tarihi "YYYY-MM-DD" */
  etDate: string;
  /**
   * EKRANIN ANLATTIĞI SEANSIN ET GÜNÜ — `etDate` ile aynı şey DEĞİL.
   *
   * Sitedeki her yüzde "bu seansta ne oldu" sorusunun cevabı ve o seans
   * çoğu zaman bugün değil: cumartesi günü cuma seansı, çarşamba 02:00'de
   * salı seansı, tatil pazartesisinde önceki cuma anlatılıyor. `etDate`
   * takvim günü; bu alan SEANS günü.
   *
   * Alan bir hata düzeltmesinden geldi. Ana sayfanın "Günün Hareketleri"
   * paneli bir kotasyonun hangi güne ait olduğunu yalnızca UZATILMIŞ
   * seansta kontrol ediyordu; normal seansta `changePct`in tanımı gereği
   * bugüne ait olduğu varsayılıyordu. Varsayım sağlayıcı taze veri
   * döndürdüğü sürece doğru — sağlayıcı düştüğünde Neon önbelleğine
   * düşülüyor ve o önbellek ÖNCEKİ seansın yüzdelerini taşıyor. Ekranda
   * 11:51'de "seans içi" künyesiyle bir önceki günün sıralaması duruyordu
   * (GNRC %+20,66 · SMCI %+10,35), yani okuyucu dünkü hareketi bugünün
   * hareketi sanıyordu.
   *
   * Tek bir kural bütün seansları kapsıyor: bir kotasyonun yüzdesi ancak
   * işlem günü bu alana eşitse o seansı anlatır. Kapalıyken de doğru
   * çalışıyor — orada beklenen hâl son kapanış ve alan da onu gösteriyor.
   */
  sessionDate: string;
  /** ET saati "HH:mm" */
  etTime: string;
  /** Gün içi ET dakikası */
  etMinutes: number;
  isWeekend: boolean;
  holiday: MarketHoliday | null;
  /**
   * Bugün işlem var mı — hafta içi ve tam tatil değilse doğru.
   *
   * TATİL BAYRAĞI BUNU SÖYLEMİYOR. `holiday` yarım günlerde de dolu
   * (erken kapanış bir tatil kaydı) ve çağıranlar bunu "bugün seans yok"
   * diye okuyordu: ana sayfadaki Gün Şeridi `!isWeekend && !holiday` ile
   * hesaplıyor, 27 Kasım gibi bir yarım günde piyasa saatleri bandını
   * griye çeviriyordu — oysa o gün 09:30–13:00 arası işlem vardı.
   * Kural zaten `isTradingDay`de yazılıydı, yalnızca dışarı verilmiyordu.
   */
  tradingToday: boolean;
  /** Bugünün kapanış dakikası (yarım günlerde erken). */
  closeMinutes: number;
  /**
   * ANLATILAN SEANSIN VERİSİNİN TAMAMLANDIĞI AN (3 Ekim) — `sessionDate`in
   * akşam seansı sonu + besleme gecikmesi (`FEED_DELAY_MINUTES`). Yarım
   * günlerde akşam seansı da erken bitiyor (13:00 kapanış → 17:00), o
   * yüzden o günün KENDİ kapanışından hesaplanıyor; sabit "20:15" yarım
   * günde üç saat boyunca doğru paketi bile eski sayardı.
   *
   * Kapalı piyasada tazelik kuralının tek ölçüsü bu: bu andan ÖNCE çekilmiş
   * bir fiyat paketi ya da bar serisi seansın sonunu kaçırmış demektir
   * (`packCurrent`, `barsCurrent` — lib/providers/index.ts). Seans sürerken
   * bu an ileride.
   */
  sessionEnd: Date;
  /** Bir sonraki açılış zili — piyasa açıkken de dolu. */
  nextOpen: Date;
  /** Bugünün kapanış zili anı; piyasa kapalıysa bir sonraki seansın kapanışı. */
  nextClose: Date;
  /**
   * Ekrandaki seans anlatısının değişeceği İLK an.
   *
   * `nextOpen`/`nextClose` yetmiyor: rozet günde dört kez değişiyor
   * (04:00 ön seans → 09:30 açılış → kapanış → +4 saat gece). Açık duran bir
   * sekmenin ne zaman tazeleneceğini bu alan söyler; en yakın sınır hangisiyse
   * o. Geri sayımın hedefi her zaman bu sınırlardan biri olduğu için
   * `nextTransition <= countdownTarget` her koşulda doğrudur.
   */
  nextTransition: Date;
  /**
   * 23x5 GECE SEANSI ŞU AN AÇIK MI (21:00 → 04:00 ET). Gerekçe
   * `OVERNIGHT_FIRST_SESSION` üzerinde: bu aşamada YALNIZ gösterim okur;
   * `session` gece boyunca "closed" kalıyor.
   */
  overnightOpen: boolean;
  /** Gece seansı açıksa yazıldığı işlem günü (yarının seansı); değilse null. */
  overnightSessionDate: string | null;
  /** Son bir haftanın yarım günleri: gün → kapanış dakikası. Pazartesi ön
      seansında perşembenin 14:00 işlemi o günün kapanışından sonradır. */
  earlyCloses?: Record<string, number>;
};

/* --------------------------------------------------------------------------
   ET ↔ UTC dönüşümü
   -------------------------------------------------------------------------- */

const ET_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: ET_ZONE,
  hour12: false,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

type EtParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
  /** "YYYY-MM-DD" */
  dateStr: string;
  /** Gün içi dakika */
  minutes: number;
};

/** Kaymanın önbellek dilimi: yaz saati geçişi hep saat başında. */
const OFFSET_SLOT_MS = 15 * 60_000;
const OFFSET_SLOTS_MAX = 4096;
const offsetBySlot = new Map<number, number>();

/**
 * Verilen anda ET'nin UTC'ye göre kayması (ms). EDT: -4s, EST: -5s.
 *
 * Çeyrek saatlik dilim başına BİR KEZ hesaplanır (25 Aralık 2026 profili):
 * `Intl`in parçalayıcısı ana sayfa çiziminde işlemcinin yaklaşık %6'sıydı,
 * aynı günlerin barları her istekte yeniden çözülüyordu. Kayma dilim içinde
 * değişmez; saat kuralı yine yalnız `Intl`den gelir.
 */
function etOffsetMs(date: Date): number {
  const slot = Math.floor(date.getTime() / OFFSET_SLOT_MS);
  const known = offsetBySlot.get(slot);
  if (known !== undefined) return known;
  const at = slot * OFFSET_SLOT_MS;
  /* Geçersiz tarihte `formatToParts` eskisi gibi hata fırlatır. */
  const parts = ET_FORMATTER.formatToParts(new Date(at));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? "");
  // Intl gece yarısını bazı ortamlarda "24" olarak verir.
  const offset = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second")) - at;
  if (offsetBySlot.size >= OFFSET_SLOTS_MAX) offsetBySlot.clear();
  offsetBySlot.set(slot, offset);
  return offset;
}

/** Bir UTC anının New York'taki karşılığını parçalar. */
export function etParts(date: Date): EtParts {
  const local = new Date(date.getTime() + etOffsetMs(date));
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth() + 1;
  const day = local.getUTCDate();
  const hour = local.getUTCHours();
  const minute = local.getUTCMinutes();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second: local.getUTCSeconds(),
    weekday: local.getUTCDay(),
    dateStr: `${year}-${pad(month)}-${pad(day)}`,
    minutes: hour * 60 + minute,
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * New York yerel saatini UTC anına çevirir.
 * Yaz saati sınırlarında ikinci bir düzeltme turu yapılır.
 */
function etToUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): Date {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const firstGuess = new Date(target - etOffsetMs(new Date(target)));
  const correctedOffset = etOffsetMs(firstGuess);
  return new Date(target - correctedOffset);
}

/** "2026-07-31" + "08:30" → UTC Date */
export function etDateTimeToUtc(dateStr: string, timeEt: string | null): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!timeEt) return etToUtc(year, month, day, 0, 0);
  const [hour, minute] = timeEt.split(":").map(Number);
  return etToUtc(year, month, day, hour, minute);
}

/** ET gün başlangıcından itibaren dakika sayısını UTC anına çevirir. */
function etDateWithMinutes(dateStr: string, minutes: number): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return etToUtc(year, month, day, Math.floor(minutes / 60), minutes % 60);
}

/** ET tarihine gün ekler, "YYYY-MM-DD" döner. */
export function addEtDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** ET takvimindeki bugünün tarihi. */
export function todayEt(now: Date = new Date()): string {
  return etParts(now).dateStr;
}

/* --------------------------------------------------------------------------
   Seans durumu
   -------------------------------------------------------------------------- */

function weekdayOf(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function holidayOn(
  dateStr: string,
  holidays: MarketHoliday[],
): MarketHoliday | null {
  return holidays.find((h) => h.date === dateStr) ?? null;
}

/** O gün işlem var mı — hafta sonu ve tam tatiller hariç. */
export function isTradingDay(dateStr: string, holidays: MarketHoliday[]): boolean {
  const weekday = weekdayOf(dateStr);
  if (weekday === 0 || weekday === 6) return false;
  const holiday = holidayOn(dateStr, holidays);
  // Yarım günlerde işlem vardır, tam tatillerde yoktur.
  return !holiday || holiday.earlyCloseEt !== null;
}

/**
 * Belirli bir ET gününün kapanış dakikası — yarım günlerde erken.
 *
 * Dışarı verildi çünkü "bugünün kapanışı" ile "grafikte çizilen günün
 * kapanışı" farklı günler olabiliyor: cumartesi açılan bir hisse sayfasında
 * `getMarketStatus` cumartesi için 16:00 döner, 1G grafiği ise cuma gününü
 * çizer — ve o cuma bir yarım günse gölgeler yanlış saate kurulur.
 */
export function closeMinutesFor(dateStr: string, holidays: MarketHoliday[]): number {
  const holiday = holidayOn(dateStr, holidays);
  if (holiday?.earlyCloseEt) {
    const [hour, minute] = holiday.earlyCloseEt.split(":").map(Number);
    return hour * 60 + minute;
  }
  return SESSION_BOUNDS.regularClose;
}

/**
 * Verilen tarihten önceki ilk işlem gününü bulur (o gün dahil değil).
 *
 * Dışarı verildi (28 Eylül): temettü takviminin "almak için son gün"
 * satırı hak kesim gününden bir önceki İŞLEM gününü istiyor ve tatil
 * takvimi burada. Kopyası yazılsaydı yarım günleri işlem günü sayma
 * kuralı iki yerde yaşardı.
 */
export function prevTradingDay(dateStr: string, holidays: MarketHoliday[]): string {
  let cursor = addEtDays(dateStr, -1);
  for (let i = 0; i < 14; i++) {
    if (isTradingDay(cursor, holidays)) return cursor;
    cursor = addEtDays(cursor, -1);
  }
  return cursor;
}

/** Verilen tarihten sonraki ilk işlem gününü bulur (o gün dahil değil).
 *  Dışarı verildi (3 Ekim): ana sayfanın bilanço paneli hafta sonu ve
 *  tatilde sıradaki işlem gününü gösteriyor. */
export function nextTradingDay(dateStr: string, holidays: MarketHoliday[]): string {
  let cursor = addEtDays(dateStr, 1);
  for (let i = 0; i < 14; i++) {
    if (isTradingDay(cursor, holidays)) return cursor;
    cursor = addEtDays(cursor, 1);
  }
  return cursor;
}

/**
 * Bir seans gününün verisinin TAMAMEN bittiği an: o günün akşam seansı sonu
 * (yarım günde kendi kapanışından, `AFTER_HOURS_MINUTES`) + besleme
 * gecikmesi. `MarketStatus.sessionEnd` bunun anlatılan seansa uygulanmışı;
 * gerekçe orada. Dışarı verildi (8 Kasım): risk masası bar isteğinin son
 * anını sabit "20:00" ile yazıyordu (lib/risk/data.ts).
 */
export function sessionEndOf(dateStr: string, holidays: MarketHoliday[]): Date {
  return new Date(
    etDateWithMinutes(dateStr, closeMinutesFor(dateStr, holidays) + AFTER_HOURS_MINUTES).getTime() +
      FEED_DELAY_MINUTES * 60_000,
  );
}

export function getMarketStatus(
  now: Date = new Date(),
  holidays: MarketHoliday[] = [],
): MarketStatus {
  const p = etParts(now);
  const dateStr = p.dateStr;
  const minutes = p.minutes;

  const isWeekend = p.weekday === 0 || p.weekday === 6;
  const holiday = holidayOn(dateStr, holidays);
  const tradingToday = isTradingDay(dateStr, holidays);
  /* SEANS GÜNÜ — gerekçesi `MarketStatus.sessionDate` üzerinde.
     Ön seans açılışına gelinmiş bir işlem gününde anlatılan seans bugündür.
     Onun dışındaki her an (gece yarısı ile 04:00 arası, hafta sonu, tam
     tatil) en son KAPANMIŞ seansı anlatıyor. Sınır olarak ön seans açılışı
     seçildi, açılış zili değil: 04:00'ten sonra ekrandaki yüzdeler artık
     bu sabahın hareketini gösteriyor. */
  const sessionDate =
    tradingToday && minutes >= SESSION_BOUNDS.preMarketOpen
      ? dateStr
      : prevTradingDay(dateStr, holidays);
  const closeMinutes = closeMinutesFor(dateStr, holidays);
  /* Yarım günlerde uzatılmış seans da erken biter — ama bir saat sonra
     değil, normal gündekiyle aynı süre kadar sonra. Gerekçe
     `AFTER_HOURS_MINUTES` üzerinde. */
  const afterHoursEnd = closeMinutes + AFTER_HOURS_MINUTES;

  let session: MarketSession = "closed";
  if (tradingToday) {
    if (minutes >= SESSION_BOUNDS.preMarketOpen && minutes < SESSION_BOUNDS.regularOpen) {
      session = "pre-market";
    } else if (minutes >= SESSION_BOUNDS.regularOpen && minutes < closeMinutes) {
      session = "regular";
    } else if (minutes >= closeMinutes && minutes < afterHoursEnd) {
      session = "after-hours";
    }
  }

  // Sonraki açılış zili
  let nextOpen: Date;
  if (tradingToday && minutes < SESSION_BOUNDS.regularOpen) {
    nextOpen = etDateWithMinutes(dateStr, SESSION_BOUNDS.regularOpen);
  } else {
    const next = nextTradingDay(dateStr, holidays);
    nextOpen = etDateWithMinutes(next, SESSION_BOUNDS.regularOpen);
  }

  // Sonraki kapanış zili
  let nextClose: Date;
  if (tradingToday && minutes < closeMinutes) {
    nextClose = etDateWithMinutes(dateStr, closeMinutes);
  } else {
    const next = nextTradingDay(dateStr, holidays);
    nextClose = etDateWithMinutes(next, closeMinutesFor(next, holidays));
  }

  /* Seansın değişeceği ilk an.

     Bugünün dört sınırından ŞU ANDAN SONRAKİ en yakını alınır; hiçbiri
     kalmadıysa (gece, hafta sonu, tatil) sıradaki işlem gününün ön seans
     açılışı. Tatil gününde bugünün sınırları hiç sayılmaz — o gün rozet
     zaten değişmiyor. */
  let nextTransition: Date;
  const upcomingMarks = tradingToday
    ? [
        SESSION_BOUNDS.preMarketOpen,
        SESSION_BOUNDS.regularOpen,
        closeMinutes,
        afterHoursEnd,
      ]
        .filter((mark) => mark > minutes)
        .sort((a, b) => a - b)
    : [];
  if (upcomingMarks.length > 0) {
    nextTransition = etDateWithMinutes(dateStr, upcomingMarks[0]);
  } else {
    const next = nextTradingDay(dateStr, holidays);
    nextTransition = etDateWithMinutes(next, SESSION_BOUNDS.preMarketOpen);
  }

  /* GECE YARISI DA BİR SINIR — seans değişmese bile TAKVİM GÜNÜ değişiyor.
     Son sınır uzatılmış seansın bitişiydi ve ondan sonraki hedef doğrudan
     ertesi günün ön seans açılışı oluyordu: 20:00 ET'den 04:00 ET'ye kadar
     hiçbir tazeleme yok. Perşembe 23:30'da açık bırakılan bir sekmede New
     York takvimi 00:00'da cumaya geçiyor ama ekran dört saat boyunca
     perşembede kalıyordu — başlıktaki tarih, "Bugünün Akışı" şeridindeki
     olaylar ve günün bilanço listesi hep dünün. Sayfanın "bugün" dediği
     her şey `etDate`den türüyor, dolayısıyla o değerin değiştiği an da bir
     geçiş. */
  const geceYarisi = etDateWithMinutes(addEtDays(dateStr, 1), 0);
  if (geceYarisi < nextTransition) nextTransition = geceYarisi;

  /* GECE SEANSI (23x5) — 21:00'den sonra yarının, 04:00'ten önce bugünün
     işlem günü. Seansın iki ucu da bir geçiş: 21:00 rozeti "Gece Seansı"na,
     04:00 "Açılış Öncesi"ne çeviriyor (04:00 zaten yukarıdaki sınırlarda). */
  const overnightDay =
    minutes >= OVERNIGHT_OPEN_MINUTES
      ? addEtDays(dateStr, 1)
      : minutes < SESSION_BOUNDS.preMarketOpen
        ? dateStr
        : null;
  const overnightSessionDate =
    overnightDay && hasOvernightSession(overnightDay, holidays) ? overnightDay : null;
  // Takvim gece yarısında zaten tazeleniyor. Ondan önceki tek yeni
  // sınır bugünkü 21:00. Önümüzdeki iki haftayı taramak gerekmiyor.
  if (minutes < OVERNIGHT_OPEN_MINUTES) {
    const tomorrow = addEtDays(dateStr, 1);
    if (hasOvernightSession(tomorrow, holidays)) {
      const opens = overnightOpenOf(tomorrow);
      if (opens < nextTransition) nextTransition = opens;
    }
  }

  const sessionEnd = sessionEndOf(sessionDate, holidays);

  return {
    session,
    isRegularOpen: session === "regular",
    etDate: dateStr,
    sessionDate,
    sessionEnd,
    etTime: `${pad(p.hour)}:${pad(p.minute)}`,
    etMinutes: minutes,
    isWeekend,
    holiday,
    tradingToday,
    closeMinutes,
    nextOpen,
    nextClose,
    nextTransition,
    overnightOpen: overnightSessionDate !== null,
    overnightSessionDate,
    earlyCloses: Object.fromEntries(
      holidays
        .filter((day) => day.earlyCloseEt && day.date <= dateStr && day.date >= addEtDays(dateStr, -7))
        .map((day) => [day.date, closeMinutesFor(day.date, holidays)]),
    ),
  };
}

export type TradingPhase = MarketSession | "overnight" | "pause";
export type PhaseInfo = { kind: TradingPhase; next: TradingPhase; at: Date; day: string };

/**
 * Nasdaq ve NYSE Arca işlem saati. Üç tarih ayrıdır. `day` işlem günüdür,
 * fiyatın doğrulandığı gün `sessionDate`, yerel New York takvimi `etDate`.
 * `at` gerçek seans sınırıdır. Örneğin pazar 23:00 ET'de sıradaki geçiş
 * 04:00 ön seans, `nextTransition` ise sayfayı tazeleyen gece yarısıdır.
 * Tatili yeniden sorgulama. Sıradaki açılış zili işlem gününü zaten bilir.
 */
export function marketPhase(status: MarketStatus): PhaseInfo {
  const day = status.etDate;
  if (status.overnightSessionDate) {
    const tradeDay = status.overnightSessionDate;
    return { kind: "overnight", next: "pre-market", day: tradeDay,
      at: etDateWithMinutes(tradeDay, SESSION_BOUNDS.preMarketOpen) };
  }
  if (status.session === "pre-market") {
    return { kind: "pre-market", next: "regular", day, at: status.nextOpen };
  }
  if (status.session === "regular") {
    return { kind: "regular", next: "after-hours", day, at: status.nextClose };
  }

  const nextDay = etParts(status.nextOpen).dateStr;
  const night = nextDay >= OVERNIGHT_FIRST_SESSION;
  // Cuma, tam tatil öncesi ve yarım seans sonrası günlük ara vaadi yok.
  const daily = night && status.tradingToday && nextDay === addEtDays(day, 1)
    && status.closeMinutes === SESSION_BOUNDS.regularClose;
  if (status.session === "after-hours") {
    return { kind: "after-hours", next: daily ? "pause" : "closed", day,
      at: etDateWithMinutes(day, status.closeMinutes + AFTER_HOURS_MINUTES) };
  }
  const pause = daily && status.etMinutes >= SESSION_BOUNDS.afterHoursClose &&
    status.etMinutes < OVERNIGHT_OPEN_MINUTES;
  return {
    kind: pause ? "pause" : "closed", day: pause ? day : nextDay,
    next: night ? "overnight" : "pre-market",
    at: night ? overnightOpenOf(nextDay) : etDateWithMinutes(nextDay, SESSION_BOUNDS.preMarketOpen),
  };
}

/* --------------------------------------------------------------------------
   Kotasyon tazeliği — "bu sayı hangi seansı anlatıyor"

   İki soru birbirinden ayrı ve ikisi de burada cevaplanıyor:

   1. Elimdeki kotasyon o seansa ait mi (`isSessionTrade`)? Ekranda yüzde
      basan her yer bunu sormak zorunda; sağlayıcı düştüğünde Neon
      önbelleğinden ÖNCEKİ seansın yüzdesi geliyor ve hiçbir alan onu
      kendiliğinden ayırt etmiyor.
   2. Şu anda o seansa ait veri BEKLEMEK makul mü (`expectsSessionData`)?
      Besleme 15 dakika geriden yayımlandığı için günün küçük bir diliminde
      (ön seans açılışının ilk çeyreği) henüz bu seansa ait tek bir işlem
      yok — ve orada eski paket bir arıza değil, beklenen hâl. Bu ayrım
      olmadan sağlayıcıya boş yere taze istek atılır.
   -------------------------------------------------------------------------- */

/**
 * Konsolide tape kaç dakika geriden yayımlanıyor.
 *
 * Besleme seçiminin gerekçesi `lib/providers/alpaca.ts` başında; sayı burada
 * çünkü tazelik kararı seans aritmetiğinin parçası ve sağlayıcıdan bağımsız
 * okunuyor (sayfa bileşenleri bu dosyayı okuyor, o dosyayı okumuyor).
 */
export const FEED_DELAY_MINUTES = 15;

/** Beslemenin ŞU AN verebileceği en yeni an. */
function feedCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - FEED_DELAY_MINUTES * 60_000);
}

/* --------------------------------------------------------------------------
   Tamamlanmış seans — "bu günün barı artık kesin mi"

   TEK KAYNAK (8 Kasım, örtük durum makinesi denetimi 1. bulgu). "Son
   tamamlanmış seans" dört yerde dört tanımla hesaplanıyordu:
   `lib/technical.ts` → `completedBars` ve `lib/stock-insights.ts` →
   `expectedLastSession` 16:00 ET'de bugünü TAMAM sayıyordu; Günün Grafiği
   (`lib/day-poster.ts` → `posterReadyAt`) 16:20'yi bekliyordu;
   `lib/ai-analysis.ts` kendi kopyasını taşıyordu. Aradaki yirmi dakika
   ("settling") ilk ikisinin hiç bilmediği bir hâldi: besleme 15 dakika
   geriden geliyor (`FEED_DELAY_MINUTES`), 16:05'te çekilen gün barı en
   fazla 15:50'ye kadarki işlemleri taşıyor ve yaşı taze göründüğü için
   `barsCurrent` onu güncel sayıyor. Hisse notu o yarım barın kapanışını
   36 saat "seansın kapanışı" diye sunabiliyordu; aynı sayfadaki çizim ise
   sonradan tam barı gösterirdi (CLAUDE.md "Veri dürüstlüğü" 3 ve 5).

   Kural Günün Posteri'ninki, çünkü ölçülmüş olan o: asıl seansın kapanışı
   (yarım günde 13:00) + besleme gecikmesi + pay. Akşam seansı beklenmiyor —
   gün barı akşam işlemlerini içermiyor (`lib/providers/alpaca.ts` →
   `getDailyBarsBetween`; gerekçe `lib/daily-chart.ts` →
   `lastCompletedSession`). Bu bir FİYAT TAZELİĞİ ölçüsü değil:
   kotasyon/bar paketinin seansın sonunu kaçırıp kaçırmadığı `sessionEnd`le
   (akşam seansı sonu + gecikme) ölçülüyor ve o ayrı soru.
   -------------------------------------------------------------------------- */

/**
 * Kapanıştan sonra beklenen PAY (dakika), gecikmenin üstüne. Kapanış
 * müzayedesinin baskısı 16:00'yı birkaç saniye geçiyor ve günlük bar onu
 * 16:00 dakikasında topluyor (ölçüm: SPY 23 Ekim, 20:00Z dakikası 759,99,
 * 20:01Z 759,97 = gün barının kapanışı). Beş dakika bu kuyruğu rahat kapsıyor.
 *
 * (Günün Posteri'nden taşındı, 8 Kasım; posterdeki geriye uyum adı
 * `POSTER_SETTLE_MINUTES` okuyanı kalmadığı için kaldırıldı.)
 */
const SETTLE_MARGIN_MINUTES = 5;

/**
 * Seansın veri açısından evresi:
 *
 *   `closed`      bugün seans yok (hafta sonu, tam tatil) ya da gün henüz
 *                 başlamadı (gece yarısı → 04:00)
 *   `pre-market`  açılış öncesi
 *   `regular`     ana seans — günün barı yarım ve her dakika değişiyor
 *   `settling`    kapanış zili çaldı ama besleme henüz yetişmedi: gün barı
 *                 hâlâ YARIM (kapanış → kapanış + gecikme + pay)
 *   `settled`     günün barı kesin; akşam seansı sürse de gün barına girmez
 */
type SessionPhase = "closed" | "pre-market" | "regular" | "settling" | "settled";

/** Bir işlem gününün barının kesinleştiği an: kendi kapanışı (yarım gün
 *  dahil) + besleme gecikmesi + pay. */
export function settledAt(dateStr: string, holidays: MarketHoliday[]): Date {
  return etDateWithMinutes(
    dateStr,
    closeMinutesFor(dateStr, holidays) + FEED_DELAY_MINUTES + SETTLE_MARGIN_MINUTES,
  );
}

/** Bugünün evresi — `MarketStatus`ten, tatil listesine yeniden sormadan
 *  (`tradingToday` ve `closeMinutes` zaten o listeden hesaplanmış). */
export function sessionPhase(status: MarketStatus): SessionPhase {
  if (!status.tradingToday) return "closed";
  const m = status.etMinutes;
  if (m < SESSION_BOUNDS.preMarketOpen) return "closed";
  if (m < SESSION_BOUNDS.regularOpen) return "pre-market";
  if (m < status.closeMinutes) return "regular";
  if (m < status.closeMinutes + FEED_DELAY_MINUTES + SETTLE_MARGIN_MINUTES) return "settling";
  return "settled";
}

/**
 * Son TAMAMLANMIŞ (barı kesinleşmiş) seansın ET günü. Bugün kesinleştiyse
 * bugün, değilse geriye doğru ilk işlem günü — yarım gün ve tatil dahil.
 * Cumartesi → cuma, salı 16:05 ET → pazartesi, salı 16:25 ET → salı.
 */
export function settledSessionOf(status: MarketStatus, holidays: MarketHoliday[]): string {
  return sessionPhase(status) === "settled" ? status.etDate : prevTradingDay(status.etDate, holidays);
}

/** `settledSessionOf`un andan okunan biçimi. */
export function lastSettledSession(now: Date, holidays: MarketHoliday[]): string {
  return settledSessionOf(getMarketStatus(now, holidays), holidays);
}

/** Fiyatın ait olduğu günün zili. Takvim değişince bugünün erken
 * kapanışı dün için geçerli değildir. sessionEnd o işlem gününün kendi
 * akşam kapanışına besleme gecikmesini eklemişti, buradan geri alıyoruz. */
export function quotedCloseMinutes(status: MarketStatus): number {
  if (status.sessionDate === status.etDate) return status.closeMinutes;
  return etParts(status.sessionEnd).minutes - AFTER_HOURS_MINUTES - FEED_DELAY_MINUTES;
}

/**
 * Bu kotasyon, ekranın anlattığı seansa mı ait?
 *
 * İşlem anı YOKSA cevap hayır: iddiasız bir kayıt, seansa ait olduğunu
 * kanıtlamıyor. Sıfır/boş yüzdeyle aynı mantık — bilinmiyor, "değişmedi"
 * değil.
 */
export function isSessionTrade(
  tradedAt: Date | null | undefined,
  status: MarketStatus,
): boolean {
  if (!tradedAt || !Number.isFinite(tradedAt.getTime())) return false;
  // Aynı ET gününde 03:59 veya 21:01 damgası da bulunabilir. Sağlayıcı
  // yüzdesinin ait olduğu aralık yalnız ön, ana ve akşam seanslarıdır.
  const trade = etParts(tradedAt);
  return trade.dateStr === status.sessionDate && trade.minutes >= SESSION_BOUNDS.preMarketOpen &&
    tradedAt.getTime() < status.sessionEnd.getTime() - FEED_DELAY_MINUTES * 60_000;
}

/**
 * Bir kotasyonun yüzdesi NEYE GÖRE — ekranın künyesini seçen tek cevap.
 *
 *   `session`     bu seansın ana işlem saatlerinde oluşmuş fiyat
 *   `pre-market`  bu seansın açılış öncesi işlemi (yüzde dünkü kapanışa göre)
 *   `after-hours` bu seansın kapanış sonrası işlemi
 *   `lastClose`   bu seansa ait işlem YOK: yüzde bir önceki seansı anlatıyor
 *
 * NEDEN VAR (CLAUDE.md "Veri dürüstlüğü" 4): `isSessionTrade` yalnızca
 * "bu seansa ait mi" diye soruyor ve onu da her panel ayrı ayrı sormayı
 * unutuyordu. Ana sayfanın Günün Hareketleri paneli soruyor
 * (app/(app)/page.tsx, DayMovers); aynı sayfanın dünya ve endeks şeritleri
 * sormuyordu ve açılış öncesinde TUR'un dünkü tam gün hareketi (−%0,77)
 * çekim saatiyle damgalanıp bugünün hareketi gibi duruyordu.
 *
 * Pencere ŞU ANKİ seanstan değil İŞLEMİN KENDİ DAKİKASINDAN okunuyor:
 * besleme 15 dakika gecikmeli (`FEED_DELAY_MINUTES`) ve 09:35'te ekrandaki
 * son işlem hâlâ 09:20'deki bir açılış öncesi işlem olabilir. Kapanış
 * dakikası o günün kendi kapanışı (`closeMinutes`, yarım gün dahil); seans
 * günü takvim gününden geride kaldıysa (gece yarısından sonra dünkü seans)
 * `closeMinutes` bugünü anlatır. Önceki 16:00 varsayımı yarım günün
 * ertesi gecesi 13:00-16:00 arasını ana seans sayıyordu. Şimdi
 * `quotedCloseMinutes` o günün gerçek sınırını koruyor.
 * İşlem anı YOKSA cevap `lastClose`: iddiasız kayıt bu seansı kanıtlamıyor.
 */
export type QuoteBasis = "session" | "pre-market" | "after-hours" | "lastClose";

export function quoteBasis(
  quote: { tradedAt: Date | null } | null | undefined,
  status: MarketStatus,
): QuoteBasis {
  const tradedAt = quote?.tradedAt;
  if (!tradedAt || !isSessionTrade(tradedAt, status)) return "lastClose";
  const minutes = etParts(tradedAt).minutes;
  const close = quotedCloseMinutes(status);
  if (minutes < SESSION_BOUNDS.regularOpen) return "pre-market";
  if (minutes >= close) return "after-hours";
  return "session";
}

/**
 * Bir fiyat künyesinin EKRANDAKİ adı — `quoteBasis`in üstüne iki soru daha
 * (28 Eylül denetimi, şirket kartı):
 *   - Seans kapandıysa (16:00 ET sonrası, hafta sonu, tatil) son seansın
 *     olağan saat işlemi hâlâ `session`; yüzde o seansı anlatıyor ama değer
 *     artık "Seans İçi" değil, seansın kapanışı → `sessionClose`.
 *   - Paket bugüne ait ama yaşlıysa (`QuoteResult.stale`, bkz. `packCurrent`)
 *     "şimdi" iddiası düşüyor → `lastPrice` (/teknik-analiz'in `livePriceLabel`ı ile
 *     aynı ad). Önceki seansı anlatan `lastClose` yaştan bağımsız kalıyor.
 * Yön rengi yalnızca `session`, `sessionClose`, `pre-market`, `after-hours`
 * için: `lastPrice` ve `lastClose` "bugün, şimdi" diyemiyor.
 */
export type DisplayBasis = QuoteBasis | "sessionClose" | "lastPrice";

export function displayBasis(basis: QuoteBasis, stale: boolean, status: MarketStatus): DisplayBasis {
  if (basis === "lastClose") return "lastClose";
  if (stale) return "lastPrice";
  if (basis === "session" && status.session !== "regular") return "sessionClose";
  return basis;
}

/**
 * Şu anda beslemeden SEANSA AİT veri beklenir mi?
 *
 * Gecikme düşülmüş an hâlâ seans gününün ön seans açılışından önceyse cevap
 * hayır. Örnek: pazartesi 04:05 ET'de beslemenin verebildiği en yeni an
 * 03:50 ve o dakikada tek bir işlem yok — elde cuma kapanışı olması normal.
 * Aynı hesap gece yarısını da doğru geçiyor: cumartesi 00:05'te gecikmeli an
 * cuma 23:50, seans günü de cuma.
 */
export function expectsSessionData(
  status: MarketStatus,
  now: Date = new Date(),
): boolean {
  const cutoff = etParts(feedCutoff(now));
  return (
    cutoff.dateStr === status.sessionDate &&
    cutoff.minutes >= SESSION_BOUNDS.preMarketOpen
  );
}

/* --------------------------------------------------------------------------
   Önbellek tazeliği — seans durumuna göre değişir.
   Piyasa kapalıyken fiyat sorgulamak sağlayıcı kotasını boşa harcar.
   -------------------------------------------------------------------------- */

/**
 * Kotasyon tazeliği.
 *
 * Seans içinde 60 saniyeydi ve sayfayı yenileyen kullanıcı çoğu zaman aynı
 * fiyatı görüyordu — "endeksler güncellenmiyor" şikâyetinin kaynağı buydu.
 *
 * ÖNBELLEK ZİYARETÇİ BAŞINA DEĞİL, SUNUCUDA PAYLAŞIMLI (Next data cache).
 * Yani sağlayıcıya giden istek sayısı trafikle değil YALNIZCA bu süreyle
 * artar: bir sembol kümesi için dakikada en fazla 60/TTL istek. 15 saniyede
 * dakikada 4 istek eder; Alpaca'nın ücretsiz katmanı dakikada 200 kabul
 * ediyor ve tek çağrı bütün sembolleri birlikte soruyor. Yani tazelik
 * bedavaya yakın.
 *
 * Piyasa kapalıyken uzun süre kalır: fiyat zaten hareket etmiyor, sorgulamak
 * kotayı boşa harcamak olur.
 */
export function quoteTtlSeconds(
  status: MarketStatus,
  now: Date = new Date(),
): number {
  switch (status.session) {
    case "regular":
      return boundedTtl(15, status, now);
    case "pre-market":
    case "after-hours":
      return boundedTtl(60, status, now);
    default:
      return boundedTtl(900, status, now);
  }
}

/**
 * ÖMÜR BİR SONRAKİ SEANS SINIRINI AŞAMAZ.
 *
 * Süreler yalnızca "bu veri ne sıklıkla değişir" diye seçilmişti ve hiçbiri
 * o günün NEREsinde olduğumuza bakmıyordu: gece yarısından önce yazılan
 * 900 saniyelik bir kotasyon ya da 12 saatlik bir bar paketi, ertesi günün
 * ön seansına sarkabiliyordu. Okuyucu sabah şirket sayfasını açtığında
 * ekranda DÜNKÜ fotoğraf duruyor, bir yenilemeden sonra bugünkü geliyordu —
 * bildirilen hata tam olarak buydu.
 *
 * Kayıt artık en geç ekrandaki anlatının değiştiği anda (`nextTransition`;
 * ön seans, açılış, kapanış, gece) ölüyor. Sınıra yaklaşırken ömür kısalıyor
 * ve orada sağlayıcıya birkaç istek daha gidiyor — günde birkaç dakikalık
 * bir bedel; karşılığında hiçbir kayıt iki seansa birden ait olmuyor.
 *
 * Taban 15 saniye: sınırın son saniyelerinde ömür sıfıra inip önbelleği
 * tamamen devre dışı bırakmasın.
 */
const MIN_TTL_SECONDS = 15;

export function boundedTtl(
  seconds: number,
  status: MarketStatus,
  now: Date = new Date(),
): number {
  const remaining = Math.floor(
    (status.nextTransition.getTime() - now.getTime()) / 1000,
  );
  /* Sınır geçmişte kalmışsa (durum nesnesi istek boyunca belleklenmiş ve
     arada sınır geçilmiş olabilir) kısa bir ömürle devam edilir. */
  if (!Number.isFinite(remaining) || remaining <= 0) {
    return Math.max(MIN_TTL_SECONDS, Math.min(seconds, 60));
  }
  return Math.max(MIN_TTL_SECONDS, Math.min(seconds, remaining));
}

/**
 * Grafik barlarının tazeliği.
 *
 * ÖNCEKİ KURAL YANLIŞ BİR VARSAYIMA DAYANIYORDU: "günlük barlar gün içinde
 * değişmez" deyip 1D ve 1W dışındaki her aralığa 12 saat veriyordu. Günlük
 * barlar gün içinde DEĞİŞİR — bugünün barı seans kapanana kadar yarımdır ve
 * sağlayıcı onu sürekli güncelliyor. Depo bunu başka bir yerde zaten
 * yazmıştı (`lib/technical.ts` → `completedBars`): "Günün barı ana seans
 * kapanana kadar YARIM: sağlayıcı onu gün içinde güncelliyor." İki dosya
 * aynı veri hakkında birbirine zıt şey söylüyordu.
 *
 * Sonucu ölçülebilirdi: hisse sayfasındaki hareketli ortalama paneli
 * `getChartBars(symbol, "1Y")` ile besleniyor, yani 12 saatlik bir
 * fotoğrafla. Sabah açılan sayfa akşamki paketi gösteriyordu.
 *
 * Her aralık BUGÜNDE bitiyor, yani hepsi hareketli barı taşıyor. Ayrım
 * artık aralığın uzunluğunda değil ÇÖZÜNÜRLÜĞÜNDE: gün içi aralıklar (1D,
 * 1W) dakikalık barlarla çiziliyor ve daha sık değişiyor; günlük barlı uzun
 * aralıklarda bir bar günde bir kez kapanıyor. Hepsi seans sınırına kırpılı.
 */
export function candleTtlSeconds(
  timeframe: string,
  status: MarketStatus,
  now: Date = new Date(),
): number {
  const intraday = timeframe === "1D" || timeframe === "1W";
  /* Gün içi seans içinde 60 saniye (3 Ekim; önceden 300). Sahibinin ölçüsü
     "en fazla 15 dakika gecikme": SIP zaten 15 dakika geriden geliyor ve
     300 saniyelik önbellek bunun üstüne beş dakika daha ekliyordu. Barlar
     sunucuda paylaşımlı önbellekte; istek sayısı trafikle değil bu süreyle
     artıyor (sembol başına dakikada en fazla bir). */
  const base =
    status.session === "regular"
      ? intraday
        ? 60
        : 900
      : status.session === "pre-market" || status.session === "after-hours"
        ? intraday
          ? 120
          : 1800
        : 3600;
  return boundedTtl(base, status, now);
}

/**
 * İki ET takvim günü arasındaki fark.
 *
 * Tarihler "YYYY-MM-DD" düz gün damgası — saat taşımıyorlar. UTC gece
 * yarısından kurup çıkarmak yaz saati kaymasından etkilenmez; yerel
 * `new Date(str)` ile kurmak, DST sınırını geçen aralıklarda bir gün
 * kaydırabilirdi.
 *
 * Ekonomik takvim sayfasında yerel bir kopyası vardı; bilanço takvimi de
 * aynı hesabı isteyince buraya taşındı — `addEtDays` ve `todayEt` ile aynı
 * aile, ikinci kopya bırakmaya gerek yok.
 */
export function daysBetweenEt(from: string, to: string) {
  const parse = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / 86_400_000);
}
