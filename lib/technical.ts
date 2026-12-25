import type { VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  ET_ZONE,
  SESSION_BOUNDS,
  addEtDays,
  etDateTimeToUtc,
  etParts,
  getMarketStatus,
  isSessionTrade,
  sessionPhase,
  todayEt,
  type MarketHoliday,
  type MarketStatus,
} from "@/lib/market-hours";
import type { Bar, Quote } from "@/lib/providers/types";
import { displayZone, formatInZone, zoneTag } from "@/lib/session-clock";
import { formatPrice, hareketliOrtalama } from "@/lib/utils";

/**
 * Teknik analiz — takip listesindeki hisselerin her işlem günü üç kez
 * yazılan görüşü ve seviyeleri.
 *
 * İŞ BÖLÜMÜ KESİN. Sayılar SİTEDEN, yorum RUTİNDEN geliyor. Ortalamalar, RSI,
 * MACD, ATR, hacim, pivot ve grafikteki tepe/dipler bu dosyada, sitenin kendi
 * günlük barlarından hesaplanıyor; rutin (docs/claude-rutinler.md § 5) onları
 * bağlam ucundan okuyup üstüne görüş, alım bölgesi, hedef, stop ve senaryo
 * yazıyor. Tersi — göstergeyi de modelin yazması — aynı sayının sayfada iki
 * kaynaktan gelmesi demekti: rutinin "RSI 71" dediği yerin yanında sitenin
 * hesapladığı 68 duracaktı. Bilanço analizindeki "oran değil bölen" kuralının
 * aynı gerekçesi.
 *
 * Bu dosya SAF: veritabanına ve sağlayıcıya dokunmuyor, yalnızca bar ve
 * kotasyon alıyor. Okuma ve yazma `lib/technical-data.ts`te.
 */

/**
 * Takip edilen semboller — sayfanın ve rutinin TEK listesi.
 *
 * Sıra kullanıcının verdiği sıra; sayfa kartları bu sırayla basıyor. Liste
 * kısa ve adla seçilmiş: eşiğin çok üstündeki şirketlerle (NVDA, GOOGL, META)
 * `lib/spotlight.ts`teki inşa katmanı adları (NBIS, BE, RKLB) bir arada. Yazma
 * ucu listede olmayan sembolü REDDEDİYOR — rutin bir adı kendiliğinden
 * ekleyemesin, liste burada büyüsün.
 *
 * GOOGL (A sınıfı) seçildi, GOOG değil: ikisi de kayıtlı ama yaygın olan bu.
 * SPCX 12 Haziran 2026'da halka arz oldu; 100 ve 200 günlük ortalaması bir
 * süre "—" kalacak (bkz. `hareketliOrtalama`).
 */
export const TECHNICAL_SYMBOLS = [
  "MU",
  "SNDK",
  "NVDA",
  "AMD",
  "INTC",
  "DELL",
  "LLY",
  "SPCX",
  "TSLA",
  /* AAPL 4 Ekim 2026'da, sahibinin isteğiyle eklendi; mega-cap kümesine,
     GOOGL ile META'nın yanına. İlk yayına kadar panoda "Bekliyor" görünür
     (`pendingSymbols`); rutin listeyi bağlam ucundan okuduğu için prompt
     değişmiyor. */
  "AAPL",
  "GOOGL",
  "META",
  "PLTR",
  "ANT",
  "NBIS",
  "BE",
  "RKLB",
  "ONDS",
  "MRVL",
  "SOFI",
] as const;

/* 13 Aralık 2026'da DELL, LLY, ANT ve SOFI takibe girdi. AMD, INTC,
   PLTR ve ONDS aktif listede kaldı. İleride takipten çıkan
   şirketlerin bağlantıları ve eski yayınları okunabilsin, fakat rutin
   bunlar için yeni analiz yazamasın. Arşiv yalnız okuma kapılarında.

   AMD ve INTC yarı iletken kümesinin yanına, NVDA'nın hemen ardına
   giriyor: liste NVDA/MU/MRVL ile AI tarafını zaten anlatıyordu ama
   yarışın öteki iki adı yoktu. PLTR mega-cap yazılım sırasında, META'nın
   ardında. Üçü de 18 Eylül 2026'da eklendi; seçim sitenin kendi
   verisiyle yapıldı (3 aylık / 1 aylık getiri ve hacim sıralaması),
   gerekçe: AMD 1 ayda +%16,3 ve derin likidite, PLTR 3 ayda +%30,6 ile
   listedeki en çok takip edilen retail adı, INTC sitenin hacim
   sıralamasında mega-cap'lerin hemen ardında. */
const ARCHIVED_TECHNICAL_SYMBOLS = [] as const;

type TechnicalSymbol = (typeof TECHNICAL_SYMBOLS)[number];
type ArchivedTechnicalSymbol = (typeof ARCHIVED_TECHNICAL_SYMBOLS)[number];

const SYMBOL_SET: ReadonlySet<string> = new Set(TECHNICAL_SYMBOLS);
const ARCHIVED_SET: ReadonlySet<string> = new Set(ARCHIVED_TECHNICAL_SYMBOLS);

/**
 * Takip listesinde olup HENÜZ YAYINI OLMAYAN semboller.
 *
 * NEDEN VAR: pano yalnızca yayımlanmış satırları taşıyor ve listeye yeni
 * bir sembol eklendiğinde o sembol, ilk yayına kadar ekrandan tümüyle
 * kayboluyordu. Ölçüldü (19 Eylül, canlı): liste on beş sembol, panoda on
 * iki kart ve başlıkta "12 Hisse" — 18 Eylül'de eklenen AMD, INTC ve PLTR
 * hiçbir yerde yoktu. Sayı yanlış değildi ama ekranın kendi iddiasıyla
 * ("takip edilen hisseler") çelişiyordu: takip edilen bir sembolün sessizce
 * yok olması, bu depodaki "eksik veri sessiz kalmaz" kuralının aynısı.
 *
 * Sıra listenin sırası — okuyucu her gün aynı hisseyi aynı yerde bulsun.
 */
export function pendingSymbols(
  published: readonly string[],
): TechnicalSymbol[] {
  const yayimlanan = new Set(published);
  return TECHNICAL_SYMBOLS.filter((symbol) => !yayimlanan.has(symbol));
}

export function isTechnicalSymbol(value: string): value is TechnicalSymbol {
  return SYMBOL_SET.has(value);
}

export function isArchivedTechnicalSymbol(value: string): value is ArchivedTechnicalSymbol {
  return ARCHIVED_SET.has(value);
}

export function isReadableTechnicalSymbol(value: string): value is TechnicalSymbol | ArchivedTechnicalSymbol {
  return isTechnicalSymbol(value) || isArchivedTechnicalSymbol(value);
}

/**
 * Günün iki analizi.
 *
 * `premarket` açılıştan ÖNCE yazılıyor: okuyucu seviyeleri zil çalmadan
 * görsün. `midsession` açılış oynaklığı durulduktan sonra: günün yönü
 * belirmiş, kapanışa hâlâ saatler var. Tam açılışta koşmak bilinçli olarak
 * seçilmedi — ilk dakikalar günün en gürültülü dakikaları ve fiyat 15
 * dakika gecikmeli geliyor, yani 16:30'da koşan bir rutin açılış öncesinin
 * fiyatını görürdü.
 */
export const TECHNICAL_SLOTS = ["premarket", "midsession", "lateday"] as const;

export type TechnicalSlot = (typeof TECHNICAL_SLOTS)[number];

export function isTechnicalSlot(value: string | null | undefined): value is TechnicalSlot {
  return (
    value === "premarket" || value === "midsession" || value === "lateday"
  );
}

/**
 * Aynı gün içindeki sıra. SIRALAMA ALFABEYLE YAPILAMAZ: "midsession"
 * alfabede "premarket"ten önce geliyor, yani `order by slot desc` günün
 * İLK analizini son analiz diye verirdi.
 */
export const SLOT_RANK: Record<TechnicalSlot, number> = {
  premarket: 0,
  midsession: 1,
  lateday: 2,
};

/**
 * Rutinin koştuğu an — NEW YORK SAATİYLE.
 *
 * NÖBETLER ABD'YE BAĞLI (5 Kasım 2026). Canlı görev
 * `CRON_TZ=America/New_York 45 8,12,14 * * 1-5`: açılıştan 45 dakika önce,
 * öğlen ve kapanıştan 75 dakika önce — ABD yaz saatine geçince kendiliğinden
 * kayıyor. Burada ise eski UTC cron'u (`45 12,16,18`) duruyordu: 3 Kasım'dan
 * beri kayıtlar 13:51 / 17:51 / 19:50 UTC'de yazılırken (ölçüldü,
 * `published_at`) /teknik-analiz "Sıradaki Yayın 19:45 TR" diyor, panel nöbeti
 * gerçek koşudan bir saat önce "gecikti" sayıyordu. Saat artık ET duvar
 * saati; ekrana yazılan TR karşılığı o günün tarihiyle türetiliyor
 * (`slotInstant`): yazın 15:45 · 19:45 · 21:45, kışın 16:45 · 20:45 · 22:45 TR.
 *
 * ÜÇ YAYIN AYNI DAKİKADA: üçü de :45. Böylece claude.ai'de üç ayrı görev
 * değil tek görev kuruluyor — mercek görevinin günde iki koşusu da böyle.
 *
 * ÜÇÜNCÜ NÖBET SONRADAN GELDİ VE KOD ONU BİLMİYORDU. Rutin 18 Eylül 2026'da
 * günde üç koşuya çıktı ama `TECHNICAL_SLOTS` iki değer taşıyordu: üçüncü
 * koşuda `currentSlot` "seans açık" diye `midsession` döndürüyor, rutin o
 * slotla yazıyor ve ÖĞLENKİ yayının üstüne biniyordu. Üçüncü yayının kendi
 * slotu var.
 */
export const SLOT_ET: Record<TechnicalSlot, string> = {
  premarket: "08:45",
  midsession: "12:45",
  lateday: "14:45",
};

/**
 * Slot saatlerinden claude.ai görevinin cron satırı.
 *
 * TÜRETİLİYOR, KOPYALANMIYOR (8 Kasım, örtük durum makinesi denetimi 12.
 * bulgu). Cron dizesi `SLOT_ET`in elle kopyasıydı ve test yalnız dizenin
 * değişmediğini sabitliyordu; biri değişip öteki unutulursa yeni koşu var
 * olan nöbetin üstüne yazardı (yukarıdaki 18 Eylül olayı). Tek görev tek
 * dakika ister: slotların dakikası farklıysa bu satır kurulamaz ve fonksiyon
 * FIRLATIR — iki görev kurmak bilinçli bir karar olmalı, sessiz kayma değil.
 */
export function technicalCron(slots: Record<TechnicalSlot, string>): string {
  const times = TECHNICAL_SLOTS.map((slot) => slots[slot].split(":").map(Number) as [number, number]);
  const minutes = new Set(times.map(([, minute]) => minute));
  if (minutes.size !== 1) throw new Error("Teknik nöbetler aynı dakikada değil — tek cron satırı kurulamaz");
  const hours = [...new Set(times.map(([hour]) => hour))].sort((a, b) => a - b);
  return `CRON_TZ=${ET_ZONE} ${[...minutes][0]} ${hours.join(",")} * * 1-5`;
}

/** claude.ai'de kurulu görevin satırı — bugün `45 8,12,14`; değişirse görev
 *  elle yeniden kurulur (docs/claude-rutinler.md § 5). */
export const TECHNICAL_CRON = technicalCron(SLOT_ET);

/**
 * Seans içindeki iki yayının sınırı — ET 13:00.
 *
 * İkisi de ana seansta koşuyor, yani `status.session` ikisini ayıramıyor;
 * ayrım saatle yapılmak zorunda: öğlen yayını 12:45, kapanış öncesi 14:45
 * ET. Cron UTC'ye çakılıyken New York karşılıkları kışın 11:45 ve 13:45'e
 * kayıyordu; 13:00 o dört değerin de doğru tarafındaydı ve bugünkü iki
 * değerin de doğru tarafında. Geri dönülürse (UTC cron) sınır yine tutar.
 */
export const LATEDAY_FROM_ET = 13 * 60;

/** O işlem gününde rutinin koştuğu an. */
export function slotInstant(sessionDate: string, slot: TechnicalSlot): Date {
  return etDateTimeToUtc(sessionDate, SLOT_ET[slot]);
}

/**
 * Şu an hangi analizin sırası? Seans yoksa `null`.
 *
 * Ana seans açılmadıysa açılış öncesi, açıksa seans içi. Kapanıştan sonra
 * ikisi de değil: o saatte yazılan bir "seans içi" analizi olmayan bir
 * seansı anlatırdı. Tatil ve hafta sonu da `null`.
 */
export function currentSlot(status: MarketStatus): TechnicalSlot | null {
  if (!status.tradingToday) return null;
  if (status.session === "regular") {
    return status.etMinutes >= LATEDAY_FROM_ET ? "lateday" : "midsession";
  }
  if (status.session === "pre-market") return "premarket";
  // Gece yarısından ön seansa kadar durum "closed" ama gün henüz başlamadı.
  if (status.session === "closed" && status.etMinutes < SESSION_BOUNDS.preMarketOpen) {
    return "premarket";
  }
  return null;
}

/**
 * Rutinin dile göre yazdığı metin.
 *
 * Sayılar (görüş, seviyeler) dilden bağımsız ve satırda BİR KEZ duruyor;
 * yalnızca bu blok iki dilde. Gerekçesi `lib/schema.ts` → `technicalAnalyses`.
 */
export type TechnicalCopy = {
  /** Kartta ve kapakta duran 1-2 cümle. */
  headline: string;
  /** Değerlendirme paragrafı. */
  summary: string;
  /** Yükseliş senaryosu: hangi seviye aşılırsa ne olur. */
  bull: string;
  /** Düşüş senaryosu: hangi seviye kırılırsa ne olur. */
  bear: string;
  /** Hacmin ne söylediği. */
  volume: string;
  /** Dikkat edilecekler — tarih, veri, risk. */
  watch: string[];
  /** Seviyelerin nereden geldiği: "50 günlük ortalama ile önceki dip". */
  entryNote?: string | null;
  stopNote?: string | null;
  targetsNote?: string | null;
};

/* --------------------------------------------------------------------------
   Göstergeler
   -------------------------------------------------------------------------- */

export type Pivots = { p: number; r1: number; r2: number; s1: number; s2: number };

export type MacdReading = {
  macd: number;
  signal: number;
  histogram: number;
  /** Histogramın işaret değiştirdiği seanstan bu yana; son seans 0. */
  crossSessions: number | null;
};

export type MaCross = { kind: "golden" | "death"; sessions: number };

/**
 * Bir sembolün analiz anındaki teknik fotoğrafı.
 *
 * YAZMA ANINDA KAYDA GİRİYOR. Sayfa göstergeleri canlı hesaplasaydı ertesi
 * sabah, yeni analiz gelmeden önce, dünkü metin bugünün RSI'ının yanında
 * duracaktı — "RSI 71'e çıktı" diyen paragrafın yanında 64. Fotoğraf metnin
 * yazıldığı anın sayıları; canlı olan yalnızca fiyat ve o da "Şu An" diye
 * ayrıca yazılıyor.
 *
 * GÖSTERGELER TAMAMLANMIŞ SEANSLARDAN. Seans içinde günün barı henüz
 * kapanmamış; yarım bir günün kapanışıyla hesaplanan 50 günlük ortalama her
 * dakika oynar ve iki analiz arasında aynı ortalama iki farklı sayı olurdu.
 * Ortalamalar, RSI, MACD ve ATR son KAPANMIŞ seansta sabit; fiyata uzaklık
 * canlı fiyatla ölçülüyor.
 */
export type TechnicalSnapshot = {
  /** Fotoğrafın çekildiği an (ISO). */
  asOf: string;
  /** Hesabın dayandığı son tamamlanmış seans (ET), yoksa null. */
  lastSession: string | null;
  /** Kaç tamamlanmış seans var — ortalama penceresi dolmadıysa sebebi bu. */
  sessions: number;
  price: number | null;
  prevClose: number | null;
  changePct: number | null;
  sma20: number | null;
  sma50: number | null;
  sma100: number | null;
  sma200: number | null;
  rsi14: number | null;
  macd: MacdReading | null;
  atr14: number | null;
  avgVolume20: number | null;
  /** Son tamamlanmış seansın hacmi. */
  lastVolume: number | null;
  /** Ana seans açıkken bugünün şu ana kadarki hacmi; değilse null. */
  todayVolume: number | null;
  high52: number | null;
  low52: number | null;
  pivots: Pivots | null;
  /** Son 30 seansta 50 ile 200 günlük ortalamanın kesişmesi. */
  cross: MaCross | null;
  /** Fiyatın üstündeki en yakın grafik tepeleri (yakından uzağa). */
  swingHighs: number[];
  /** Fiyatın altındaki en yakın grafik dipleri (yakından uzağa). */
  swingLows: number[];
};

/** Fiyatlar iki, küçük fiyatlar dört ondalıkla saklanır — jsonb'de gürültü kalmasın. */
function roundPrice(value: number): number {
  const scale = Math.abs(value) >= 1 ? 100 : 10_000;
  return Math.round(value * scale) / scale;
}

function roundTo(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

const orNull = <T,>(value: T | null, map: (v: T) => number): number | null =>
  value === null ? null : map(value);

function barDate(bar: Bar): string {
  return etParts(new Date(bar.time * 1000)).dateStr;
}

/**
 * Tamamlanmış seansların barları.
 *
 * Günün barı ana seans kapanana kadar YARIM: sağlayıcı onu gün içinde
 * güncelliyor. Açılış öncesinde ve seans içinde son bar bugüne aitse
 * atılıyor.
 *
 * KAPANIŞTAN HEMEN SONRA DA YARIM (8 Kasım). Kural "kapanıştan sonra o bar
 * artık tam bir seans" diyordu; besleme 15 dakika geriden geldiği için
 * 16:00–16:20 ET arasında çekilen gün barı seansın son dakikalarını henüz
 * taşımıyor ve Claude analizi o yarım barı kalıcı rapora yazabiliyordu. Bugünün
 * barı artık ancak `sessionPhase` "settled" olunca giriyor — tek tanım
 * `lib/market-hours.ts`te (kapanış + gecikme + pay; yarım gün dahil).
 */
export function completedBars(bars: readonly Bar[], status: MarketStatus): Bar[] {
  const last = bars.at(-1);
  if (!last) return [];
  if (barDate(last) === status.etDate && sessionPhase(status) !== "settled") return bars.slice(0, -1);
  return [...bars];
}

/** Üssel ortalama serisi; `out[j]` ↔ `values[period - 1 + j]`. */
function emaSeries(values: readonly number[], period: number): number[] {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((sum, v) => sum + v, 0) / period;
  const out = [prev];
  for (let i = period; i < values.length; i++) {
    prev = values[i]! * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

/** MACD (12, 26, 9). 35 seanstan kısa geçmişte null. */
function macdOf(closes: readonly number[]): MacdReading | null {
  const fast = emaSeries(closes, 12);
  const slow = emaSeries(closes, 26);
  if (slow.length === 0) return null;
  // slow[j] ↔ closes[25 + j], fast[i] ↔ closes[11 + i] → aynı gün: i = j + 14
  const line = slow.map((value, j) => fast[j + 14]! - value);
  const signal = emaSeries(line, 9);
  if (signal.length === 0) return null;
  // signal[m] ↔ line[8 + m]
  const histogram = signal.map((value, m) => line[m + 8]! - value);

  let crossSessions: number | null = null;
  for (let i = histogram.length - 1; i > 0; i--) {
    if (Math.sign(histogram[i]!) !== Math.sign(histogram[i - 1]!)) {
      crossSessions = histogram.length - 1 - i;
      break;
    }
  }

  return {
    macd: line.at(-1)!,
    signal: signal.at(-1)!,
    histogram: histogram.at(-1)!,
    crossSessions,
  };
}

/** RSI (14), Wilder yumuşatması. 15 kapanıştan kısa geçmişte null. */
function rsiOf(closes: readonly number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const delta = closes[i]! - closes[i - 1]!;
    if (delta >= 0) gain += delta;
    else loss -= delta;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  for (let i = period + 1; i < closes.length; i++) {
    const delta = closes[i]! - closes[i - 1]!;
    avgGain = (avgGain * (period - 1) + Math.max(delta, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-delta, 0)) / period;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

/** ATR (14), Wilder yumuşatması — günlük ortalama fiyat aralığı. */
function atrOf(bars: readonly Bar[], period = 14): number | null {
  if (bars.length < period + 1) return null;
  const ranges: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const { high, low } = bars[i]!;
    const prevClose = bars[i - 1]!.close;
    ranges.push(Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose)));
  }
  let atr = ranges.slice(0, period).reduce((sum, v) => sum + v, 0) / period;
  for (let i = period; i < ranges.length; i++) {
    atr = (atr * (period - 1) + ranges[i]!) / period;
  }
  return atr;
}

/**
 * Klasik pivot — önceki seansın en yüksek, en düşük ve kapanışından.
 * Gün içi işlemcilerin ortak dili; seviye uydurmak değil, herkesin aynı
 * formülle aynı sayıyı bulduğu bir referans.
 */
function pivotsOf(bar: Bar): Pivots {
  const p = (bar.high + bar.low + bar.close) / 3;
  const range = bar.high - bar.low;
  return {
    p,
    r1: 2 * p - bar.low,
    r2: p + range,
    s1: 2 * p - bar.high,
    s2: p - range,
  };
}

/**
 * 50 ile 200 günlük ortalamanın son kesişmesi — son 30 seans içinde.
 * Daha eskisi "yeni bir sinyal" değil, zaten fiyatlanmış bir durum.
 */
function crossOf(closes: readonly number[], lookback = 30): MaCross | null {
  const n = closes.length;
  if (n < 201) return null;
  const diffAt = (end: number) => {
    const slice = closes.slice(0, end);
    const fast = hareketliOrtalama(slice, 50);
    const slow = hareketliOrtalama(slice, 200);
    return fast !== null && slow !== null ? fast - slow : null;
  };
  let later = diffAt(n);
  for (let back = 1; back <= lookback && n - back >= 200; back++) {
    const earlier = diffAt(n - back);
    if (earlier === null || later === null) return null;
    if (later !== 0 && Math.sign(earlier) !== Math.sign(later)) {
      return { kind: later > 0 ? "golden" : "death", sessions: back - 1 };
    }
    later = earlier;
  }
  return null;
}

/**
 * Grafikteki tepe ve dipler — fraktal: iki yanındaki `wing` barın hepsinden
 * yüksek (ya da düşük) olan bar. Rutine ADAY seviye olarak veriliyor;
 * birbirine %1,5'ten yakın olanlar tek seviye sayılıyor, yoksa aynı bölge
 * üç ayrı "direnç" gibi görünürdü.
 */
function swingLevels(
  bars: readonly Bar[],
  price: number,
  { lookback = 120, wing = 3, count = 3 } = {},
): { highs: number[]; lows: number[] } {
  const slice = bars.slice(-lookback);
  const highs: number[] = [];
  const lows: number[] = [];
  for (let i = wing; i < slice.length - wing; i++) {
    const bar = slice[i]!;
    let isHigh = true;
    let isLow = true;
    for (let j = i - wing; j <= i + wing; j++) {
      if (j === i) continue;
      if (slice[j]!.high >= bar.high) isHigh = false;
      if (slice[j]!.low <= bar.low) isLow = false;
    }
    if (isHigh) highs.push(bar.high);
    if (isLow) lows.push(bar.low);
  }

  const cluster = (levels: number[]) => {
    const kept: number[] = [];
    for (const level of levels) {
      if (kept.every((k) => Math.abs(k - level) / k > 0.015)) kept.push(level);
      if (kept.length === count) break;
    }
    return kept.map(roundPrice);
  };

  return {
    highs: cluster(highs.filter((h) => h > price).sort((a, b) => a - b)),
    lows: cluster(lows.filter((l) => l < price).sort((a, b) => b - a)),
  };
}

/**
 * Fotoğrafa girecek kotasyon — SEMBOLÜN KENDİ SEANSI kanıtlanmadan yüzde,
 * önceki kapanış ve hacim girmez (20 Ekim).
 *
 * Yazma yolu kotasyonu yalnız PAKETİN tazeliğiyle süzüyordu ve paket,
 * içindeki EN YENİ işlemle güncel sayılıyor (`packCurrent`, lib/providers).
 * Ön seans yayınında (o dönem 12:45 UTC — kışın 07:45 ET) NVDA işlem görmüşken
 * henüz işlem görmemiş ONDS'nin kotasyonu DÜNÜN hareketini, iki seans önceki
 * kapanışı ve dünün hacmini taşıyordu; üçü de `technical_analyses.snapshot`
 * olarak kalıcı yazılıyor ve rutine "bugün" diye veriliyordu. Kural CLAUDE.md
 * "Veri dürüstlüğü" 4 ve alarmdaki `sessionReadings`in aynısı, tek farkla:
 * FİYAT kalıyor. Paket bu an çekildi, son işlem gerçekten son fiyat; onu
 * atmak sembolü ön seans yayınından düşürürdü (`data_ok` fiyata bakıyor).
 * Önceki kapanış böylece son tamamlanmış barın kapanışına, yani dünkü
 * kapanışa düşüyor (`computeSnapshot`).
 */
export function sessionQuote(quote: Quote | null, status: MarketStatus): Quote | null {
  if (!quote || isSessionTrade(quote.tradedAt, status)) return quote;
  return { ...quote, change: null, changePct: null, prevClose: null, volume: null, after: undefined };
}

/** Barlar + kotasyon → fotoğraf. Bar yoksa çağıran null kullanır. */
export function computeSnapshot(
  bars: readonly Bar[],
  quote: Quote | null,
  status: MarketStatus,
  now: Date = new Date(),
): TechnicalSnapshot {
  const done = completedBars(bars, status);
  const closes = done.map((bar) => bar.close);
  const last = done.at(-1) ?? null;
  /* FİYAT YALNIZCA CANLI KOTASYONDAN. Kotasyonda sembol yoksa fiyat sessizce
     dünkü kapanış oluyordu ve fotoğraf "analiz anında" diye onu taşıyordu:
     bağlam `data_ok: true` dönüyor, rutin eski bir fiyatın üstüne seviye
     yazıyordu. Fiyat yoksa null; bağlam o sembolü `data_ok: false` ile
     işaretliyor, prompt onu atlıyor, yazma ucu da reddediyor. */
  const price = quote?.price ?? null;
  const year = done.slice(-252);
  const volumes = done.slice(-20).map((bar) => bar.volume);
  const macd = macdOf(closes);
  const swings =
    price !== null ? swingLevels(done, price) : { highs: [], lows: [] };
  const pivots = last ? pivotsOf(last) : null;

  return {
    asOf: now.toISOString(),
    lastSession: last ? barDate(last) : null,
    sessions: closes.length,
    price: orNull(price, roundPrice),
    prevClose: orNull(quote?.prevClose ?? last?.close ?? null, roundPrice),
    changePct: orNull(quote?.changePct ?? null, (v) => roundTo(v, 2)),
    sma20: orNull(hareketliOrtalama(closes, 20), roundPrice),
    sma50: orNull(hareketliOrtalama(closes, 50), roundPrice),
    sma100: orNull(hareketliOrtalama(closes, 100), roundPrice),
    sma200: orNull(hareketliOrtalama(closes, 200), roundPrice),
    rsi14: orNull(rsiOf(closes), (v) => roundTo(v, 1)),
    macd: macd && {
      macd: roundTo(macd.macd, 3),
      signal: roundTo(macd.signal, 3),
      histogram: roundTo(macd.histogram, 3),
      crossSessions: macd.crossSessions,
    },
    atr14: orNull(atrOf(done), roundPrice),
    avgVolume20:
      volumes.length === 20
        ? Math.round(volumes.reduce((sum, v) => sum + v, 0) / 20)
        : null,
    lastVolume: last?.volume ?? null,
    todayVolume:
      status.tradingToday && status.session === "regular"
        ? (quote?.volume ?? null)
        : null,
    high52: year.length > 0 ? roundPrice(Math.max(...year.map((bar) => bar.high))) : null,
    low52: year.length > 0 ? roundPrice(Math.min(...year.map((bar) => bar.low))) : null,
    pivots: pivots && {
      p: roundPrice(pivots.p),
      r1: roundPrice(pivots.r1),
      r2: roundPrice(pivots.r2),
      s1: roundPrice(pivots.s1),
      s2: roundPrice(pivots.s2),
    },
    cross: crossOf(closes),
    swingHighs: swings.highs,
    swingLows: swings.lows,
  };
}

/* --------------------------------------------------------------------------
   Sunum yardımcıları — sayfa ve bağlam ucu aynı kuralı okusun
   -------------------------------------------------------------------------- */

/**
 * Panodaki en yeni yayın — tarih, sonra gün içi sıra (`SLOT_RANK`).
 *
 * Sıra alfabeyle yapılamaz: "midsession" alfabede "premarket"ten önce
 * geliyor. Liste sayfası ve ana sayfa paneli aynı künyeyi basıyor, hesap
 * tek yerde.
 */
export function newestEdition(
  entries: readonly { row: { sessionDate: string; slot: string } }[],
): { sessionDate: string; slot: string } | null {
  const rank = (row: { sessionDate: string; slot: string }) =>
    `${row.sessionDate}:${SLOT_RANK[row.slot as TechnicalSlot] ?? 0}`;
  let best: { sessionDate: string; slot: string } | null = null;
  for (const { row } of entries) {
    if (!best || rank(row) > rank(best)) best = row;
  }
  return best;
}

/** Detay sayfasının adresi — küçük harf, `analysisHref` ile aynı gerekçe. */
export function technicalHref(symbol: string): string {
  return `/teknik-analiz/${symbol.toLowerCase()}`;
}

/**
 * Canlı fiyatın etiketi — seans içi mi ("Şu An" kuralı), "Son Fiyat" mı.
 * Kotasyon yoksa null: çağıran fotoğraftaki fiyata ve "Analiz Anında"
 * etiketine düşer.
 *
 * KURAL "ŞU AN", METNİ DEĞİL. Aşağıdaki kanıt zinciri seans içi kotasyonu
 * ayırıyor; o etiketin görünen metni 22 Eylül'den beri "15 Dakika
 * Gecikmeli" (`technical.now`). Akış Alpaca'nın gecikmeli SIP'i ve aynı
 * ekranın veri damgası bunu söylüyor; "Şu An" tazeliği 15 dakika abartıyordu
 * (denetimde ölçüldü: Günün Hareketleri "15 Dakika Gecikmeli" derken aynı
 * paketten gelen SNDK balonda "Şu An" yazıyordu).
 *
 * TEK YERDE, ÇÜNKÜ AYNI FİYAT İKİ YERDE DURUYOR. /teknik-analiz kartı ve dağılım
 * logolarının balonu aynı kotasyonu yazıyor; kural iki kopyada ayrı
 * yaşasaydı bir gün aynı sayının birinde "Şu An", ötekinde "Son Fiyat"
 * yazardı. Ana sayfa paneli de aynı fonksiyonu soruyor.
 *
 * "Şu An" yalnızca ana seans açık ve kotasyon tazeyken. Seans dışında
 * son işlem ya dünkü kapanış ya uzatılmış seansın fiyatı; ikisine de
 * "şu an" demek sayıyı olduğundan taze gösterir.
 *
 * "ŞU AN" SEMBOL BAŞINA KANITLANIYOR. Paketin tazeliği sembollerin EN
 * YENİSİYLE ölçülüyor (`packCurrent` → `newestTrade`, lib/providers):
 * on dört sembolü taze, biri dünden kalma bir paket `stale:false` dönüyor
 * ve o bir kartın fiyatı da "Şu An" diye basılıyordu. Veri dürüstlüğü
 * kuralı bunu adıyla yasaklıyor: bir yüzde hangi seansı anlattığını
 * KANITLAMALI. Paket canlı olsa bile sembolün kendi işlemi seans gününe
 * ait değilse etiket "Son Fiyat"a düşüyor — ana sayfanın hareket paneli
 * aynı soruyu yıllardır sembol başına soruyor.
 */
export function livePriceLabel(
  quote: Quote | null | undefined,
  pack: { ok: boolean; stale?: boolean },
  status: MarketStatus,
  t: Dictionary,
): string | null {
  if (!quote) return null;
  const live =
    status.session === "regular" && pack.ok && !pack.stale && isSessionTrade(quote.tradedAt, status);
  /* Melez kotasyonda fiyat IEX'ten gerçek zamanlıysa rozet bunu söylüyor
     (2 Ekim, `lib/providers/index.ts` → `overlayRealtime`). */
  if (!live) return t.market.lastPrice;
  return quote.realtime ? t.technical.nowRealtime : t.technical.now;
}

export function slotLabel(slot: string, t: Dictionary): string {
  if (slot === "midsession") return t.technical.slotMidsession;
  if (slot === "lateday") return t.technical.slotLateday;
  return t.technical.slotPremarket;
}

/** Bir anın okuyucunun saatiyle ve künyesiyle yazılışı: "19:45 TR" / "12:45 NY". */
export function editionClock(instant: Date, locale: Locale): string {
  return `${formatInZone(instant, displayZone(locale))} ${zoneTag(locale).primary}`;
}

/**
 * Yayının saati, okuyucunun saatiyle ve künyesiyle: "19:45 TR" / "12:45 NY".
 * Kayıttan değil takvimden: rutin birkaç dakika geç koşsa da yayının adı
 * o saattir; gerçek yazılma anı `published_at`te duruyor.
 */
export function editionTime(sessionDate: string, slot: string, locale: Locale): string {
  return editionClock(
    slotInstant(sessionDate, isTechnicalSlot(slot) ? slot : "premarket"),
    locale,
  );
}

/**
 * SIRADAKİ YAYIN — okuyucunun "ne zaman tazelenecek" sorusu.
 *
 * Ekranda yayının kendi saati vardı ("Seans İçi · 19:45 TR") ama bir
 * SONRAKİNİN saati hiçbir yerde yazmıyordu. Okuyucu elindeki görüşün ne
 * kadar taze olduğunu görüyor, ne kadar süre geçerli olduğunu görmüyordu;
 * cuma akşamı açılan bir sayfada "bu görüş pazartesi sabaha kadar böyle"
 * bilgisi tek başına sayfanın yarısı kadar iş görüyor.
 *
 * TAKVİMİ SİTE BİLİYOR, VARSAYMIYOR. Saatler `SLOT_ET`de, hangi nöbetin
 * gerçekten yayımlanacağını ise `currentSlot` söylüyor — yani tatil, hafta
 * sonu ve yarım gün kendiliğinden eleniyor: yarım günde (13:00 ET kapanış)
 * kapanış öncesi nöbeti kapanıştan sonraya düşüyor ve o gün hiç
 * yayımlanmıyor. Cron `1-5` yazıyor ama asıl süzgeç bu; iki yerde iki ayrı
 * takvim tutmuyoruz.
 *
 * Ondört gün ileriye bakılıyor: en uzun tatil penceresi bile buna sığıyor.
 * Hiçbir şey bulunamazsa null döner ve çağıran satırı hiç basmaz.
 */
export function nextEdition(
  now: Date,
  holidays: MarketHoliday[],
): { at: Date; slot: TechnicalSlot } | null {
  let day = todayEt(now);
  for (let i = 0; i < 14; i++) {
    for (const slot of TECHNICAL_SLOTS) {
      const at = slotInstant(day, slot);
      if (at.getTime() <= now.getTime()) continue;
      /* Nöbetin O ANDAKİ karşılığı kendisi mi — yarım günde kapanış öncesi
         nöbeti seans dışına düşüyor ve `currentSlot` null dönüyor. */
      if (currentSlot(getMarketStatus(at, holidays)) === slot) return { at, slot };
    }
    day = addEtDays(day, 1);
  }
  return null;
}

/** Görüş bir öncekinden farklıysa rozet metni, aynıysa null. */
export function stanceChangeLabel(
  current: VerdictKey,
  previous: VerdictKey | null,
  t: Dictionary,
): string | null {
  if (previous === null || previous === current) return null;
  return current === "buy"
    ? t.technical.changedToBuy
    : current === "sell"
      ? t.technical.changedToSell
      : t.technical.changedToHold;
}

/** Fiyatın bir seviyeye uzaklığı, yüzde; biri yoksa null. */
export function distancePct(price: number | null, level: number | null): number | null {
  if (price === null || level === null || level <= 0) return null;
  return ((price - level) / level) * 100;
}

export type PlanPosition =
  | { kind: "inZone" }
  | { kind: "above" | "below"; pct: number }
  | { kind: "belowStop" };

/**
 * Fiyatın plana göre yeri — kartın "şimdi nerede" okuması.
 *
 * Yalnızca alım bölgesi varken anlamlı: SAT'ta ve bölgesiz TUT'ta okunacak
 * bir alım planı yok, orada null. Uzaklık bölgenin YAKIN ucuna ölçülür:
 * fiyat üstteyse üst uca, alttaysa alt uca, çünkü okuyucunun sorusu "bölgeye
 * ne kadar var". Stopun altındaki fiyat "bölgenin altında" değil, planın
 * bozulduğu yer; ayrı söylenir.
 */
export function planPosition(
  price: number | null,
  entryLow: number | null,
  entryHigh: number | null,
  stop: number | null,
): PlanPosition | null {
  if (price === null || entryLow === null || entryHigh === null) return null;
  if (stop !== null && price < stop) return { kind: "belowStop" };
  if (price > entryHigh) return { kind: "above", pct: ((price - entryHigh) / entryHigh) * 100 };
  if (price < entryLow) return { kind: "below", pct: ((entryLow - price) / entryLow) * 100 };
  return { kind: "inZone" };
}

type RsiZone = "overbought" | "oversold" | "neutral";

/** 70 ve 30 — göstergenin kendi tanımındaki eşikler, burada seçilmedi. */
export function rsiZone(rsi: number | null): RsiZone | null {
  if (rsi === null) return null;
  if (rsi >= 70) return "overbought";
  if (rsi <= 30) return "oversold";
  return "neutral";
}

export type LevelKind = "target" | "resistance" | "entry" | "support" | "stop";

export type Level = {
  kind: LevelKind;
  /** Bölgenin alt ucu ya da tek seviye. */
  price: number;
  /** Yalnızca alım bölgesinde: üst uç. */
  high?: number;
  /** Hedeflerde 1'den başlayan sıra. */
  order?: number;
};

type LevelSource = {
  entryLow: number | null;
  entryHigh: number | null;
  stop: number | null;
  targets: readonly number[] | null;
  supports: readonly number[];
  resistances: readonly number[];
};

/** İki seviye aynı yer mi — %0,25'ten yakınsa tek satır basılır. */
const same = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b) < 0.0025;

/**
 * Seviye merdiveni — yüksekten düşüğe.
 *
 * TEKRAR YOK. Rutin hedefi çoğu zaman bir dirence, stopu bir desteğin hemen
 * altına koyuyor; ikisi ayrı satır olarak basılınca merdivende aynı fiyat
 * iki kez duruyordu. Hedef ve stop ANLAMI taşıyan satır, o yüzden çakışan
 * direnç ve destek düşüyor; alım bölgesinin İÇİNE düşen destek de öyle.
 */
export function ladderOf(source: LevelSource): Level[] {
  const levels: Level[] = [];
  const targets = [...(source.targets ?? [])].sort((a, b) => a - b);
  targets.forEach((price, i) => levels.push({ kind: "target", price, order: i + 1 }));

  if (source.entryLow !== null && source.entryHigh !== null) {
    levels.push({ kind: "entry", price: source.entryLow, high: source.entryHigh });
  }
  if (source.stop !== null) levels.push({ kind: "stop", price: source.stop });

  const inEntry = (price: number) =>
    source.entryLow !== null &&
    source.entryHigh !== null &&
    price >= source.entryLow * 0.9975 &&
    price <= source.entryHigh * 1.0025;

  for (const price of source.resistances) {
    if (targets.some((t) => same(t, price))) continue;
    levels.push({ kind: "resistance", price });
  }
  for (const price of source.supports) {
    if (inEntry(price)) continue;
    if (source.stop !== null && same(source.stop, price)) continue;
    /* AYNI FİYAT İKİ KEZ YAZILMAZ. Rutin destek ve direnç listelerini ayrı
       yazıyor ve bir seviye ikisinde birden olabiliyor (kırılıp rol
       değiştirmiş bir seviye böyle işaretleniyor). Haritada sonuç saçmaydı:
       "Direnç 930,89 $" satırının hemen altında "Destek 930,89 $". Aynı
       çizgiyi iki kez göstermek okuyucuya iki seviye varmış gibi geliyor.
       Direnç önce eklendiği için o kalıyor; hedef ve stop çakışmaları da
       yukarıdaki iki satırda aynı mantıkla eleniyor. */
    if (levels.some((level) => level.kind === "resistance" && same(level.price, price))) continue;
    levels.push({ kind: "support", price });
  }

  return levels.sort((a, b) => (b.high ?? b.price) - (a.high ?? a.price));
}

/* --------------------------------------------------------------------------
   Planın okuması — kayıttaki seviyelerden TÜRETİLEN sayılar ve cümleler.

   Rutin görüş ve seviyeleri yazıyor; buradaki hiçbir şey yeni bir iddia
   değil, o seviyelerin aritmetiği ve fiyata göre yeri. Okuyucunun üç sorusu
   ("nereden alınır, nerede satılır, nerede vazgeçilir") kartta ve kapakta
   aynı üç hücreyle cevaplanıyor; bu bölüm o hücrelerin ve altındaki tek
   cümlenin kaynağı.
   -------------------------------------------------------------------------- */

type RiskReward = {
  /** Getiri / risk — "1 : 2,4" diye yazılır. */
  ratio: number;
  /** Ölçümün başladığı fiyat: alım bölgesinin üst ucu. */
  anchor: number;
  /** Alım bölgesinin üst ucundan stopa uzaklık, para (pozitif). */
  riskAbs: number;
  /** Alım bölgesinin üst ucundan stopa uzaklık, yüzde (pozitif). */
  riskPct: number;
  /** Alım bölgesinin üst ucundan ilk hedefe uzaklık, para (pozitif). */
  rewardAbs: number;
  /** Alım bölgesinin üst ucundan ilk hedefe uzaklık, yüzde (pozitif). */
  rewardPct: number;
};

/**
 * Risk / getiri — EN KÖTÜ GİRİŞ NOKTASINDAN.
 *
 * Risk bölgenin ÜST ucundan stopa, getiri aynı noktadan İLK hedefe ölçülür:
 * bölgenin tepesinden alan okuyucunun taşıdığı risk budur ve ilk hedef en
 * yakın kâr alma yeridir. Bölgenin ortasından ya da en uzak hedeften ölçmek
 * oranı olduğundan iyi gösterirdi. Rutin promptu ilk hedefi riskin en az
 * 1,5 katı uzağa koymayı istiyor (docs/claude-rutinler.md § 5); bu sayı
 * sayfada o kuralın tutup tutmadığını da gösteriyor.
 *
 * ÇAPA VE HAM TUTAR DA DÖNÜYOR. Bir dönem yalnızca oran ve iki yüzde
 * veriliyordu ve ekranda şu okunuyordu: "Son Fiyat 928,88 · Risk %3,0".
 * Okuyucunun doğal çıkarımı yüzdenin O FİYATTAN ölçüldüğüydü; oysa ölçüm
 * bölgenin tepesinden (916,84) başlıyor ve arada on iki dolar var. Yüzde
 * hangi sayıdan alındığı söylenmeden eksik bir ifade. `anchor` o sayıyı,
 * `riskAbs`/`rewardAbs` ise yüzdenin arkasındaki ham mesafeyi taşıyor —
 * "%3,0" soyut, "27,84 $" değil.
 */
export function riskReward(
  entryHigh: number | null,
  stop: number | null,
  targets: readonly number[],
): RiskReward | null {
  const first = [...targets].sort((a, b) => a - b)[0];
  if (entryHigh === null || stop === null || first === undefined) return null;
  const risk = entryHigh - stop;
  const reward = first - entryHigh;
  if (risk <= 0 || reward <= 0) return null;
  return {
    ratio: reward / risk,
    anchor: entryHigh,
    riskAbs: risk,
    riskPct: (risk / entryHigh) * 100,
    rewardAbs: reward,
    rewardPct: (reward / entryHigh) * 100,
  };
}

/* --------------------------------------------------------------------------
   Planı olmayan görüş — "nereden alınır, nerede satılır" yine cevaplanır.

   31 EKİM, SAHİBİNİN İSTEĞİ: "SanDisk'te neden 'Nereden Alınır / Nerede
   Satılır' kısımları yok?" Bölgesiz TUT ve SAT kartı iki soruyu hiç
   sormuyordu; yalnız "En Yakın Destek / Direnç" diye iki satır vardı ve
   okuyucu bunun alım ve satış sorusunun cevabı olduğunu kendi çeviriyordu.

   UYDURMA SEVİYE YOK. Rutin bölge yazmadıysa site bölge icat etmiyor: alım
   sorusunun cevabı "Bölge Yok" ve yanında rutinin VERDİĞİ en yakın destek,
   satış sorusunun cevabı rutinin verdiği hedef (SAT'ta tepkide satış
   seviyesi) ya da direnç. Hepsi kayıttaki sayılar.

   FİYAT SEVİYEYİ GEÇTİYSE SÖYLENİYOR. Eski hâl "en yakın direnç"i listenin
   ilk elemanı sayıyordu: fiyat direncin 0,09 $ altındayken kart "Dirence
   0,09 $ · %0,0" yazıyordu, üstüne çıktığında o bacak sessizce
   kayboluyordu. Artık üç hâl var: seviyeye doğru (uzaklığıyla), seviyede
   (%0,25'ten yakın — `ladderOf`taki "aynı yer" eşiği) ve geçilmiş (bütün
   seviyeler fiyatın yanlış tarafında; en yakın geçilen seviye ve aradaki
   yüzde).
   -------------------------------------------------------------------------- */

/** Fiyat seviyeye bundan yakınsa "seviyede" sayılır (yüzde; `ladderOf`taki `same`). */
const LEVEL_AT_PCT = 0.25;

export type OpenSide = {
  /** `toward`: seviyeye doğru; `at`: seviyede; `beyond`: bütün seviyeler geçilmiş. */
  state: "toward" | "at" | "beyond";
  /** Satış tarafında `target` (rutinin hedefi / SAT'ta tepki seviyesi) ya da `resistance`. */
  kind: "support" | "resistance" | "target";
  /** Cevabın seviyesi: en yakın olan, geçilmişse en yakın geçilen. */
  level: number;
  /** Aynı taraftaki sıradaki seviyeler (yalnız `toward`/`at`; listede sunmak için). */
  levels: number[];
  /** Fiyattan seviyeye uzaklık, yüzde, işaretsiz; fiyat yoksa null. */
  pct: number | null;
};

export type OpenPlan = {
  verdict: "hold" | "sell";
  buy: OpenSide | null;
  sell: OpenSide | null;
};

function openSide(
  values: readonly number[],
  kind: OpenSide["kind"],
  side: "below" | "above",
  price: number | null,
): OpenSide | null {
  const clean = values.filter((value) => Number.isFinite(value) && value > 0);
  if (clean.length === 0) return null;
  /* Fiyat yoksa (kotasyon da fotoğraf da yok) rutinin sırası geçerli: liste
     zaten fiyata yakından uzağa yazılıyor (docs/claude-rutinler.md § 5). */
  if (price === null || price <= 0) {
    return { state: "toward", kind, level: clean[0]!, levels: clean, pct: null };
  }
  const pctTo = (level: number) => (Math.abs(level - price) / price) * 100;
  const slack = 1 + (side === "above" ? -1 : 1) * (LEVEL_AT_PCT / 100);
  const ahead = clean
    .filter((value) => (side === "above" ? value >= price * slack : value <= price * slack))
    .sort((a, b) => (side === "above" ? a - b : b - a));
  const first = ahead[0];
  if (first !== undefined) {
    const pct = pctTo(first);
    return { state: pct < LEVEL_AT_PCT ? "at" : "toward", kind, level: first, levels: ahead, pct };
  }
  const passed = side === "above" ? Math.max(...clean) : Math.min(...clean);
  return { state: "beyond", kind, level: passed, levels: [], pct: pctTo(passed) };
}

/**
 * Planı olmayan görüşün iki cevabı. Alım bölgesi varsa (AL, bölgeli TUT)
 * null — orada plan şeridi bölge, hedef ve stopla cevaplıyor.
 * Satış tarafı: rutin hedef yazdıysa hedefler (SAT'ta "tepkide satılabilecek
 * direnç"), yazmadıysa dirençler — `PlanStrip`in eski kuralıyla aynı kaynak.
 */
export function openPlan(
  verdict: VerdictKey,
  price: number | null,
  row: {
    entryLow: number | null;
    entryHigh: number | null;
    targets: readonly number[];
    supports: readonly number[];
    resistances: readonly number[];
  },
): OpenPlan | null {
  if (verdict === "buy") return null;
  if (verdict === "hold" && row.entryLow !== null && row.entryHigh !== null) return null;
  const sellValues = row.targets.length ? row.targets : row.resistances;
  return {
    verdict,
    buy: openSide(row.supports, "support", "below", price),
    sell: openSide(sellValues, row.targets.length ? "target" : "resistance", "above", price),
  };
}

/** Bölgesiz görüşte fiyatın iki tarafa göre yeri — durumun adı ve cümlesi buradan. */
type OpenWhere =
  | "between"
  | "atSupport"
  | "belowSupport"
  | "aboveSupport"
  | "atResistance"
  | "aboveResistance"
  | "belowResistance";

/**
 * Fiyatın yeri tek anahtar. Öncelik geçilmiş seviyede (fiyat oradan
 * çıkmışsa "arasında" yanlış olur), sonra seviyede durmakta, sonra iki
 * tarafın varlığında. Seviye yoksa null — söylenecek bir yer yok.
 */
export function openWhere(open: OpenPlan): OpenWhere | null {
  const { buy, sell } = open;
  if (sell?.state === "beyond") return "aboveResistance";
  if (buy?.state === "beyond") return "belowSupport";
  if (sell?.state === "at") return "atResistance";
  if (buy?.state === "at") return "atSupport";
  if (buy && sell) return "between";
  if (sell) return "belowResistance";
  if (buy) return "aboveSupport";
  return null;
}

export type OpenRangeSegment = {
  side: "buy" | "sell";
  /** Eksen üstünde 0–1 arası uçlar (soldan sağa). */
  from: number;
  to: number;
  /** `flat`: seviyeye doğru (bekleme); `down`/`up`: seviye geçilmiş, yön renginde. */
  tone: "flat" | "up" | "down";
  pct: number;
};

export type OpenRangeLayout = {
  /** 0–1 arası konumlar; taraf yoksa null. */
  support: number | null;
  resistance: number | null;
  price: number;
  segments: OpenRangeSegment[];
};

/* Fiyatın tuttuğu ucun payı: eksenin ucu bir SEVİYE değilse (geçilmiş
   seviye ya da verilmemiş taraf) imleç kenara yapışmasın. Seviyenin tuttuğu
   uç payısız — destek ve direnç eksenin iki ucu, aralık okununca "fiyat
   aralığın neresinde" tek bakışta. */
const OPEN_RANGE_PAD = 0.12;

/**
 * Bölgesiz TUT'un ekseni (31 Ekim, sahibinin isteği: "SanDisk'te alım kısmı
 * yok … ne anlama geliyor bilmiyorum"). Destek — fiyat — direnç tek
 * doğrusal eksende; şeritler fiyattan iki seviyeye. Sayılar yalnız
 * `openPlan`dan: seviye uydurulmuyor, geçilmiş seviye geçilmiş diye
 * (şerit seviyeden fiyata, yön renginde) çiziliyor.
 */
export function openRangeLayout(open: OpenPlan, price: number | null): OpenRangeLayout | null {
  if (price === null || !Number.isFinite(price) || price <= 0) return null;
  const { buy, sell } = open;
  if (!buy && !sell) return null;
  const values = [price, buy?.level, sell?.level].filter((v): v is number => typeof v === "number");
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || price * 0.02;
  const levelAt = (v: number) => (buy && buy.level === v) || (sell && sell.level === v);
  const lo = min - (levelAt(min) ? 0 : span * OPEN_RANGE_PAD);
  const hi = max + (levelAt(max) ? 0 : span * OPEN_RANGE_PAD);
  const pos = (v: number) => (v - lo) / (hi - lo);
  const p = pos(price);
  const segments: OpenRangeSegment[] = [];
  if (buy && buy.state !== "at" && buy.pct !== null) {
    const s = pos(buy.level);
    segments.push({ side: "buy", from: Math.min(s, p), to: Math.max(s, p), tone: buy.state === "beyond" ? "down" : "flat", pct: buy.pct });
  }
  if (sell && sell.state !== "at" && sell.pct !== null) {
    const r = pos(sell.level);
    segments.push({ side: "sell", from: Math.min(r, p), to: Math.max(r, p), tone: sell.state === "beyond" ? "up" : "flat", pct: sell.pct });
  }
  return {
    support: buy ? pos(buy.level) : null,
    resistance: sell ? pos(sell.level) : null,
    price: p,
    segments,
  };
}

export type PlanReading =
  | { kind: "inZone"; stop: number | null; hold: boolean }
  | { kind: "above"; pct: number; high: number }
  | { kind: "below"; pct: number; stop: number | null }
  | { kind: "belowStop"; stop: number }
  | { kind: "wait"; open: OpenPlan }
  | { kind: "sell"; level: number | null; support: number | null };

/**
 * "Şu an ne diyor" — tek cümlenin girdisi.
 *
 * Görüş ve fiyatın plana göre yeri birleşince altı durum çıkıyor; cümleler
 * sözlükte, sayılar buradan. TUT'ta bölge varsa AL ile aynı okuma (plan
 * aynı), yalnızca bölgenin içindeyken teyit beklendiği söyleniyor. SAT'ta
 * hedefler alım hedefi değil tepkide satış seviyesi (bkz. LevelTrack).
 */
export function planReading(
  verdict: VerdictKey,
  price: number | null,
  row: {
    entryLow: number | null;
    entryHigh: number | null;
    stop: number | null;
    targets: readonly number[];
    supports: readonly number[];
    resistances: readonly number[];
  },
): PlanReading {
  /* SAT ve bölgesiz TUT `openPlan`dan okuyor (31 Ekim): "en yakın"
     listenin ilk elemanı değil, fiyatın doğru tarafındaki en yakın seviye.
     Geçilmiş bir tepki seviyesi ya da kırılmış bir destek cümleye
     "izlenecek seviye" diye girmiyor. */
  const open = openPlan(verdict, price, row);
  if (verdict === "sell") {
    const live = (side: OpenSide | null) => (side && side.state !== "beyond" ? side.level : null);
    return { kind: "sell", level: live(open?.sell ?? null), support: live(open?.buy ?? null) };
  }
  const position = planPosition(price, row.entryLow, row.entryHigh, row.stop);
  if (position === null || row.entryHigh === null) {
    return { kind: "wait", open: open ?? { verdict: "hold", buy: null, sell: null } };
  }
  switch (position.kind) {
    case "inZone":
      return { kind: "inZone", stop: row.stop, hold: verdict === "hold" };
    case "above":
      return { kind: "above", pct: position.pct, high: row.entryHigh };
    case "below":
      return { kind: "below", pct: position.pct, stop: row.stop };
    case "belowStop":
      return { kind: "belowStop", stop: row.stop! };
  }
}

/* --------------------------------------------------------------------------
   Gösterge özeti — üç kelime: trend, momentum, hacim.

   Altı panelin sayıları göstergeyi bilen okuyucu için; bilmeyen okuyucu
   "yani ne diyor" diye soruyor. Kurallar rutin promptunun görüş
   ölçütleriyle aynı (docs/claude-rutinler.md § 5 → "buy / hold / sell"),
   yani sayfa rutinin baktığı yere aynı sözlükle bakıyor. Eşikler
   göstergelerin kendi tanımından (RSI 30/70) ya da en yalın kuraldan
   (ortalamanın üstü/altı); ince ayar yok, ayar olsaydı ikinci bir görüş
   olurdu.
   -------------------------------------------------------------------------- */

type TrendSignal = {
  tone: "up" | "down" | "mixed";
  /** Fiyat 50 günlüğün üstünde mi; 50 günlük yoksa null. */
  above50: boolean | null;
  /** Fiyat 200 günlüğün üstünde mi; 200 günlük yoksa null (yeni halka arz). */
  above200: boolean | null;
};

type MomentumSignal = {
  tone: "strong" | "weak" | "overbought" | "oversold";
  rsi: number;
  /** MACD histogramı sıfırın üstünde mi; MACD yoksa null. */
  macdAbove: boolean | null;
};

type VolumeSignal = { tone: "heavy" | "normal" | "light"; ratio: number };

type IndicatorSignals = {
  trend: TrendSignal | null;
  momentum: MomentumSignal | null;
  volume: VolumeSignal | null;
};

/** Ortalamanın 1,5 katı "yoğun", %60'ı "zayıf" — arada olağan. */
const VOLUME_HEAVY = 1.5;
const VOLUME_LIGHT = 0.6;

export function indicatorSignals(snapshot: TechnicalSnapshot, price: number | null): IndicatorSignals {
  const above = (avg: number | null) => (price === null || avg === null ? null : price >= avg);
  const above50 = above(snapshot.sma50);
  const above200 = above(snapshot.sma200);
  let trend: TrendSignal | null = null;
  if (above50 !== null || above200 !== null) {
    const votes = [above50, above200].filter((v): v is boolean => v !== null);
    const tone = votes.every(Boolean) ? "up" : votes.every((v) => !v) ? "down" : "mixed";
    trend = { tone, above50, above200 };
  }

  let momentum: MomentumSignal | null = null;
  if (snapshot.rsi14 !== null) {
    const zone = rsiZone(snapshot.rsi14);
    const macdAbove = snapshot.macd ? snapshot.macd.histogram >= 0 : null;
    momentum = {
      tone:
        zone === "overbought" ? "overbought" : zone === "oversold" ? "oversold" : macdAbove === false ? "weak" : "strong",
      rsi: snapshot.rsi14,
      macdAbove,
    };
  }

  let volume: VolumeSignal | null = null;
  if (snapshot.lastVolume !== null && snapshot.avgVolume20) {
    const ratio = snapshot.lastVolume / snapshot.avgVolume20;
    volume = { tone: ratio >= VOLUME_HEAVY ? "heavy" : ratio <= VOLUME_LIGHT ? "light" : "normal", ratio };
  }

  return { trend, momentum, volume };
}

/* Eski dikey fiyat haritasının yerleşimi (`priceMapLayout`) 31 Ekim'de
   bileşeniyle birlikte silindi; yerini PriceLadder aldı (aşağıda). Esneyen
   ölçek dersi git geçmişinde, d17648d8. */

/** Seviyenin üst ucu (bölgede `high`) — merdivende sıra eşitliğini bozar. */
const topOf = (rung: Level | { kind: "price"; price: number }) =>
  "high" in rung && rung.high !== undefined ? rung.high : rung.price;

/** Seviyenin çapası: alım bölgesinde bölgenin ORTASI, gerisinde fiyatın kendisi. */
const anchorOf = (rung: Level | { kind: "price"; price: number }) =>
  "high" in rung && rung.high !== undefined && rung.kind === "entry"
    ? (rung.price + rung.high) / 2
    : rung.price;

/* --------------------------------------------------------------------------
   Fiyat merdiveni (31 Ekim) — detay sayfasının tek görsel ekseni.

   Sahibinin isteği: "çok daha görsel bir şekilde ele alalım". Detayda
   seviyeler bir tabloydu (eşit aralıklı satırlar, yanında uzaklık
   çubukları) ve not "satır aralıkları fiyat mesafesi değildir" diye
   özür diliyordu. Merdivende iki ayrı y var:
     · `y` — seviyenin GERÇEK yeri, doğrusal ölçekte. Çizgiler, bant, stop
       altı ve fiyat imleci buradan; uzaklık göze doğru gelir.
     · `labelY` — etiketin yeri. Yakın seviyelerin etiketleri çakışmasın diye
       itiliyor; asıl yer ile etiket arasını ince bir bağ çizgisi tutuyor.
   Eski haritanın (`priceMapLayout`) yaklaşımı tersiydi: ölçeği esnetip
   etiketi işaretin hizasında tutuyordu ve yakın seviyeler gerçekte
   olduklarından uzak görünüyordu. Burada ölçek dürüst, esneyen etiket.

   İtme küme yöntemiyle: çakışan etiketler bir küme olur ve küme kendi
   hedeflerinin ORTALAMASINA ortalanır — bir seviye ötekileri tek yöne
   sürüklemiyor. Kutu boyu en az `n × gap` + iki pay, yani itme hiçbir zaman
   tavana sıkışmıyor.
   -------------------------------------------------------------------------- */

export type LadderMark = (Level | { kind: "price"; price: number }) & {
  /** Seviyenin gerçek yeri (piksel, üstten); bölgede bandın ortası. */
  y: number;
  /** Etiketin yeri — çakışma itmesinden sonra. */
  labelY: number;
};

export function priceLadderLayout(
  levels: readonly Level[],
  price: number | null,
  {
    gap,
    inset,
    minHeight,
    bottomPad = 0,
    labelTop = inset / 2,
    labelBottom = inset / 2,
  }: {
    gap: number;
    inset: number;
    minHeight: number;
    /** Eksenin altında ayrılan şerit (stop altı alanı). */
    bottomPad?: number;
    /** Etiketin `labelY`si kutunun üstünden / altından en az bu kadar içeride. */
    labelTop?: number;
    labelBottom?: number;
  },
): { marks: LadderMark[]; height: number; scale: (value: number) => number; lo: number; hi: number } {
  const base: (Level | { kind: "price"; price: number })[] = [...levels];
  if (price !== null && Number.isFinite(price)) base.push({ kind: "price", price });
  const points = base.flatMap((rung) => ("high" in rung && rung.high !== undefined ? [rung.price, rung.high] : [rung.price]));
  const min = Math.min(...points);
  const max = Math.max(...points);
  const pad = (max - min) * 0.05 || max * 0.02 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const height = Math.max(minHeight, (base.length - 1) * gap + labelTop + labelBottom, base.length * gap + inset * 2 + bottomPad);
  const usable = height - inset * 2 - bottomPad;
  const scale = (value: number) => inset + ((hi - value) / (hi - lo)) * usable;

  const marks: LadderMark[] = base
    .map((rung) => {
      const y = scale(anchorOf(rung));
      return { ...rung, y, labelY: y };
    })
    .sort((a, b) => a.y - b.y || topOf(b) - topOf(a));

  /* Küme itmesi. Her küme: ilk etiketin yeri ve üye sayısı. Kümenin en iyi
     yeri, üyelerin hedeflerinden kendi sıra paylarını çıkarıp ortalamak. */
  const top = labelTop;
  const floor = height - labelBottom;
  type Cluster = { from: number; size: number; start: number };
  const place = (cluster: Cluster) => {
    let sum = 0;
    for (let i = 0; i < cluster.size; i++) sum += marks[cluster.from + i]!.y - i * gap;
    const ideal = sum / cluster.size;
    cluster.start = Math.min(Math.max(ideal, top), floor - (cluster.size - 1) * gap);
  };
  const clusters: Cluster[] = [];
  marks.forEach((_, index) => {
    const cluster: Cluster = { from: index, size: 1, start: 0 };
    place(cluster);
    clusters.push(cluster);
    while (clusters.length > 1) {
      const last = clusters[clusters.length - 1]!;
      const prev = clusters[clusters.length - 2]!;
      if (prev.start + prev.size * gap <= last.start) break;
      prev.size += last.size;
      clusters.pop();
      place(prev);
    }
  });
  for (const cluster of clusters) {
    for (let i = 0; i < cluster.size; i++) marks[cluster.from + i]!.labelY = cluster.start + i * gap;
  }

  return { marks, height, scale, lo, hi };
}

/**
 * Fiyat aralığı — para birimi BİR KEZ. "906,08 $ – 926,44 $" yerine
 * "906,08 – 926,44 $".
 *
 * İşareti iki kez yazmak aralığı 18 piksel uzatıyordu ve fiyat haritasında
 * "Alım Bölgesi" etiketini 390 pikselde iki satıra sarıyordu (ölçüldü).
 * Aralığın iki ucu zaten aynı para biriminde; ikinci sembol bilgi taşımıyor.
 * Üç yerden birden okunuyor: harita, plan şeridi ve görüş geçmişi tablosu —
 * biçim tek yerde kalsın ki üçü aynı görünsün.
 */
export function formatRange(low: number, high: number, locale: Locale): string {
  if (low === high) return formatPrice(low, locale, { currency: true });
  return `${formatPrice(low, locale)} – ${formatPrice(high, locale, { currency: true })}`;
}

/** Görüş geçmişinin bir satırı — yayın başına kayıt (`getTechnicalDetail`). */
export type PlanHistoryEntry = {
  sessionDate: string;
  slot: string;
  stance: string;
  entryLow: number | null;
  entryHigh: number | null;
  stop: number | null;
};

/** Art arda aynı kalan yayınların tek satırı: en yeni kayıt ve yayınların sırası. */
type PlanHistoryRun<T extends PlanHistoryEntry> = {
  entry: T;
  /** Grubun yayın dilimleri, ESKİDEN yeniye ("premarket", "midsession"…). */
  slots: string[];
};

/**
 * GÖRÜŞ GEÇMİŞİNDE AYNI PLAN TEK SATIR (29 Eylül).
 *
 * Rutin günde üç yayın yazıyor ve plan çoğu gün değişmiyor: NVDA'nın on iki
 * satırlık geçmişinde yedi satır bir üstündekinin birebir kopyasıydı (aynı
 * gün, aynı görüş, aynı bölge, aynı stop). Tablo 1440'ta 630, 390'da 1.165
 * piksel tutuyordu ve okuyucunun aradığı şey — plan NE ZAMAN değişti —
 * kopyaların arasında kayboluyordu.
 *
 * Birleşme yalnızca AYNI GÜN içinde ve dört alanın dördü de aynıysa: gün
 * sınırı aşılmaz (tarih sütunu yalan söylemesin), tek bir sayı farkı ayrı
 * satır demek. Girdi yeniden eskiye, çıktı da öyle.
 */
export function groupPlanHistory<T extends PlanHistoryEntry>(rows: readonly T[]): PlanHistoryRun<T>[] {
  const runs: PlanHistoryRun<T>[] = [];
  for (const row of rows) {
    const last = runs.at(-1);
    const head = last?.entry;
    if (
      last &&
      head &&
      head.sessionDate === row.sessionDate &&
      head.stance === row.stance &&
      head.entryLow === row.entryLow &&
      head.entryHigh === row.entryHigh &&
      head.stop === row.stop
    ) {
      last.slots.unshift(row.slot);
      continue;
    }
    runs.push({ entry: row, slots: [row.slot] });
  }
  return runs;
}

/**
 * Geçmiş planların ortak ölçeği: tablodaki bütün bölge ve stop sayılarının
 * en düşüğü ile en yükseği. Tek değer (ya da hiç) varsa ölçek yok — çizgi
 * olmayan bir değişimi çizmesin.
 */
export function planHistoryScale(rows: readonly PlanHistoryEntry[]): { min: number; max: number } | null {
  const values = rows.flatMap((row) =>
    [row.entryLow, row.entryHigh, row.stop].filter((value): value is number => value !== null && Number.isFinite(value)),
  );
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return max > min ? { min, max } : null;
}
