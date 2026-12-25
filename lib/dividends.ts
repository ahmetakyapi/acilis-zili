import { daysBetweenEt, prevTradingDay, type MarketHoliday } from "@/lib/market-hours";
import { splitRatio, splitsAfter, type StockSplit } from "@/lib/portfolio-splits";
import type { CashDividend } from "@/lib/providers/alpaca-corporate";
import { canonicalSymbol } from "@/lib/symbols";

/**
 * Temettü hesapları — saf fonksiyonlar (takvim ve hisse paneli ortak).
 *
 * İKİ KURAL, İKİSİ DE UYDURMA KESİNLİĞE KARŞI:
 *
 * 1. YILLIK GETİRİ YALNIZCA SIKLIK KANITLANABİLİYORSA. "Tutar × 4 / fiyat"
 *    yazmak her şirketin üç ayda bir ödediğini varsaymak olurdu; aylık
 *    ödeyen bir REIT'te getiriyi üçte bire, yılda bir ödeyen bir şirkette
 *    dört katına çıkarırdı. Sıklık geçmişten çıkarılıyor: ardışık hak kesim
 *    günleri arasındaki aralıklar tutarlıysa (hepsi medyanın yakınında) ve
 *    medyan bilinen bir kalıba (aylık, çeyreklik, altı aylık, yıllık)
 *    düşüyorsa. Aksi hâlde getiri HİÇ yazılmaz.
 *
 * 2. ALMAK İÇİN SON GÜN, HAK KESİMDEN BİR ÖNCEKİ İŞLEM GÜNÜ. ABD'de takas
 *    Mayıs 2024'ten beri T+1: hak kesim günü kayıt günüyle aynı ve temettüyü
 *    almak için hisse hak kesim gününden ÖNCEKİ işlem gününün kapanışına
 *    kadar alınmış olmalı. "Önceki gün" takvim günü değil: pazartesi hak
 *    kesimde son gün cuma, cuma tatilse perşembe. Tatil takvimi
 *    `lib/market-hours.ts`te; kopyası yazılmıyor.
 */

/**
 * ÖDEMELER BUGÜNKÜ PAY BAŞINA (25 Aralık 2026). Kaynak tutarı ödendiği günkü
 * adetle veriyor: Booking 2025'te 38,40 $, Nisan 2026'daki 25:1 bölünmeden
 * sonra 0,42 $ görünüyor ve artan temettü kesilmiş gibi okunuyordu. Hak
 * kesimi bölünmeden önce olan her ödeme oranla bölünür. İlan edilmiş ama
 * gelmemiş bölünme (`today`den sonra) uygulanmaz: fiyat da bölünmemiş.
 */
export function splitAdjusted(dividends: readonly CashDividend[], splits: readonly StockSplit[], today: string): CashDividend[] {
  return dividends.map((item) => {
    const ratio = splitRatio(splitsAfter(splits, item.symbol, item.exDate, today));
    return ratio === 1 ? item : { ...item, rate: item.rate / ratio, splitAdjusted: true };
  });
}

/** CUSIP'in ilk altı hanesi ihraççıyı tanımlar. */
const ISSUER_LENGTH = 6;

/**
 * Halka arzdan önceki kayıt, aynı kodu eskiden kullanan menkulündür: SpaceX
 * (SPCX, 12 Haziran 2026) sayfası bir fonun 2023–2025 ödemelerini
 * gösteriyordu. İstisna: aynı ihraççı arzdan sonra da ödemişse tarih bir
 * yeniden yapılanmanın olabilir, kayıt kalır.
 *
 * Araya giren ihraççı (25 Aralık 2026): bir ihraççının ödemeleri başka bir
 * ihraççının iki ödemesi ARASINDA kalıyorsa kayıt koda yanlış bağlanmıştır.
 * ASML'nin 2024 toplamı bir gemi şirketinin 0,59 dolarını sayıyordu. Gerçek
 * bir ihraççı değişiminde eski olan geri dönmez, o yüzden elenmez.
 */
export function ownPayments(dividends: readonly CashDividend[], ipoDates: Readonly<Record<string, string | null | undefined>>): CashDividend[] {
  const issuer = (item: CashDividend) => item.cusip?.slice(0, ISSUER_LENGTH) ?? null;
  const listed = (item: CashDividend) => {
    const ipo = ipoDates[canonicalSymbol(item.symbol)];
    return !ipo || item.exDate >= ipo;
  };
  const current = new Set(dividends.filter(listed).map((item) => `${item.symbol}:${issuer(item)}`));
  const spans = new Map<string, Map<string, { first: string; last: string }>>();
  for (const item of dividends) {
    const own = issuer(item);
    if (!own) continue;
    const issuers = spans.get(item.symbol) ?? new Map<string, { first: string; last: string }>();
    spans.set(item.symbol, issuers);
    const span = issuers.get(own);
    issuers.set(own, {
      first: !span || item.exDate < span.first ? item.exDate : span.first,
      last: !span || item.exDate > span.last ? item.exDate : span.last,
    });
  }
  const intruder = (item: CashDividend) => {
    const own = issuer(item);
    const issuers = spans.get(item.symbol);
    const span = own ? issuers?.get(own) : undefined;
    return Boolean(span && [...issuers!.values()].some((other) => other.first < span.first && other.last > span.last));
  };
  return dividends.filter((item) => !intruder(item)).filter((item) => listed(item) || (issuer(item) !== null && current.has(`${item.symbol}:${issuer(item)}`)));
}

type Frequency = { perYear: number; minDays: number; maxDays: number };

/**
 * Kalıplar ve aralık bantları (gün). Bantlar geniş tutuldu: şirketler
 * hak kesim gününü haftanın gününe göre birkaç gün oynatıyor (Apple 2025:
 * 91, 91, 91, 91 gün; Coca-Cola 94, 77, 102 gün).
 */
const FREQUENCIES: readonly Frequency[] = [
  { perYear: 12, minDays: 20, maxDays: 45 },
  { perYear: 4, minDays: 70, maxDays: 115 },
  { perYear: 2, minDays: 150, maxDays: 215 },
  { perYear: 1, minDays: 320, maxDays: 410 },
];

/** Aralıkların medyandan en fazla bu oranda sapmasına izin var. */
const GAP_TOLERANCE = 0.4;
/** Sıklık için gereken en az aralık sayısı (üç ödeme). */
const MIN_GAPS = 2;
/**
 * Yıllık ödeyenlerde tek aralık yeterli sayılıyor: iki yıllık geçmişte
 * yalnızca iki ödeme var ve üçüncüyü beklemek, yıllık ödeyen hiçbir
 * şirkete getiri yazmamak demek.
 */
const MIN_GAPS_ANNUAL = 1;
const HALF = 0.5;
const PERCENT = 100;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) * HALF : sorted[middle];
}

/** Olağan (özel olmayan) temettüler, hak kesim sırasıyla, gün başına tek. */
export function regularHistory(dividends: readonly CashDividend[]): CashDividend[] {
  const byDate = new Map<string, CashDividend>();
  for (const item of dividends) {
    if (item.special) continue;
    byDate.set(item.exDate, item);
  }
  return [...byDate.values()].sort((a, b) => a.exDate.localeCompare(b.exDate));
}

/**
 * Yılda kaç ödeme — geçmişten kanıtlanabiliyorsa; yoksa null.
 * Girdi tek sembolün olağan temettüleri (bkz. `regularHistory`).
 */
export function inferFrequency(history: readonly CashDividend[]): number | null {
  const dates = [...new Set(history.map((item) => item.exDate))].sort();
  const gaps: number[] = [];
  for (let index = 1; index < dates.length; index++) {
    gaps.push(daysBetweenEt(dates[index - 1], dates[index]));
  }
  if (gaps.length === 0) return null;
  const typical = median(gaps);
  const pattern = FREQUENCIES.find((entry) => typical >= entry.minDays && typical <= entry.maxDays);
  if (!pattern) return null;
  const needed = pattern.perYear === 1 ? MIN_GAPS_ANNUAL : MIN_GAPS;
  if (gaps.length < needed) return null;
  const consistent = gaps.every((gap) => Math.abs(gap - typical) <= typical * GAP_TOLERANCE);
  return consistent ? pattern.perYear : null;
}

/**
 * Yıllık getiri tahmini, yüzde. Son olağan tutar × yıllık sıklık / fiyat.
 * Sıklık ya da fiyat yoksa, ödeme özel ya da yabancı ihraççıdansa null:
 * ADR tutarı kurla ve şirketin kendi para biriminde değişiyor, son tutarı
 * yıllığa çevirmek sahte bir kesinlik olurdu.
 */
export function annualYieldPct(
  dividend: Pick<CashDividend, "rate" | "special" | "foreign">,
  frequency: number | null,
  price: number | null | undefined,
): number | null {
  if (dividend.special || dividend.foreign || frequency === null) return null;
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;
  return ((dividend.rate * frequency) / price) * PERCENT;
}

/**
 * TEMETTÜ VERİMİ — SİTEDEKİ TEK HESAP (24 Aralık 2026).
 *
 * Temel Göstergeler, karşılaştırma tablosu, bulmaca ve Claude'a giden
 * bağlam verimi sağlayıcının hazır alanından (`dividendYieldIndicatedAnnual`)
 * okuyordu ve o alan yıllar öncesinde kalmıştı. Ölçüldü (24 Aralık 2026,
 * canlı): NVDA %0,03 (doğrusu %0,71), KO %3,14 (%2,27), T %6,85 (%4,8).
 * Intel Ağustos 2024'ten beri ödeme yapmıyor, kart "%1,14" yazıyordu; aynı
 * sayfanın Temettü paneli ise geçmişten kurduğu başka bir sayıyı. Alphabet ve
 * Meta'da alan hiç gelmiyor, düzenli ödeyen iki şirket "verim yok" okunuyordu.
 * Verim artık her yerde ödeme kayıtlarından ve ekrandaki fiyattan kurulur.
 *
 * BEŞ DURUM, çünkü beşi de okura ayrı şey söyler:
 *  - `forward`: ABD ihraççısı, sıklığı kanıtlı. Son olağan tutar × yıllık sıklık.
 *  - `declared`: merkezi ABD dışında, dolar üzerinden ilan eden şirket. Ödeme
 *    kaydı burada KAYNAK VERGİSİ DÜŞÜLMÜŞ geliyor: Accenture çeyrekte 1,71 $
 *    ilan etti, kayıtta 1,2825 $ (İrlanda %25); NXP'de %15, Linde'de kesinti
 *    yok. İlan edilen yıllık tutar sağlayıcıdan (`dividendIndicatedAnnual`),
 *    ancak kaydın yıllığı ona bu üç oranın biriyle birebir uyuyorsa: iki
 *    bağımsız kaynak aynı ödemeyi söylemeden brüt tutar yazılmaz.
 *  - `trailing`: öteki yabancı ihraççılar ve sıklığı kanıtlanamayanlar. Son on
 *    iki ayda GERÇEKTEN hesaba geçen toplam; son tutar yıllığa çevrilmez
 *    (gerekçe `annualYieldPct`).
 *  - `stopped`: ödüyordu, sırası gelen ödeme gelmedi. Verim yok.
 *  - `none`: elimizdeki pencerede hiç ödeme yok.
 * Fiyat yoksa `null`: bilinmeyen, sıfır diye yazılmaz.
 */
export type DividendYield =
  | { kind: "forward"; pct: number; annual: number; rate: number; perYear: number }
  | { kind: "declared"; pct: number; annual: number; netPct: number; sourceTaxPct: number }
  | { kind: "trailing"; pct: number; annual: number; foreign: boolean }
  | { kind: "stopped"; lastExDate: string }
  | { kind: "none" };

const DAYS_PER_YEAR = 365;
/**
 * Sırası gelen ödeme bu kadar aralık geciktiyse ödeme durmuş sayılır.
 * Çeyreklikte 137 gün: ölçülen en uzun olağan aralık 102 gün (Coca-Cola).
 */
const STOPPED_AFTER_INTERVALS = 1.5;
/**
 * Dolar üzerinden ilan eden yabancı merkezli endeks üyelerinde ölçülen kaynak
 * kesintileri (24 Aralık 2026, on üç şirket): yok (Linde, Chubb, Garmin,
 * Seagate), %15 Hollanda (NXP), %25 İrlanda (Accenture, Medtronic, Eaton, Aon,
 * Trane, CRH, TE, Johnson Controls). Liste uzadıkça rastlantı eşleşmesi artar.
 */
const SOURCE_TAX_RATES = [0, 0.15, 0.25] as const;
const SOURCE_TAX_TOLERANCE = 0.01;

/** Aynı gün birden çok kayıt (Petrobras: özkaynak faizi + temettü) ayrı ödemedir, toplanır. */
function totalOn(history: readonly CashDividend[], days: ReadonlySet<string>): number {
  return history.reduce((sum, item) => (days.has(item.exDate) ? sum + item.rate : sum), 0);
}

export function dividendYield(
  dividends: readonly CashDividend[],
  price: number | null | undefined,
  today: string,
  indicatedAnnual: number | null = null,
): DividendYield | null {
  const paid = dividends.filter((item) => !item.special && Number.isFinite(item.rate) && item.rate > 0);
  if (paid.length === 0) return { kind: "none" };
  const days = [...new Set(paid.map((item) => item.exDate))].sort();
  const lastExDate = days.at(-1)!;
  const frequency = inferFrequency(paid);
  const interval = DAYS_PER_YEAR / (frequency ?? 1);
  if (daysBetweenEt(lastExDate, today) > interval * STOPPED_AFTER_INTERVALS) return { kind: "stopped", lastExDate };
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;

  const latest = paid.filter((item) => item.exDate === lastExDate);
  const foreign = latest.some((item) => item.foreign);
  if (frequency !== null && latest.length === 1) {
    const { rate } = latest[0]!;
    const recorded = rate * frequency;
    if (!foreign) {
      return { kind: "forward", pct: (recorded / price) * PERCENT, annual: recorded, rate, perYear: frequency };
    }
    if (indicatedAnnual !== null && Number.isFinite(indicatedAnnual) && indicatedAnnual > 0) {
      const kept = recorded / indicatedAnnual;
      const tax = SOURCE_TAX_RATES.find((candidate) => Math.abs(kept - (1 - candidate)) <= SOURCE_TAX_TOLERANCE);
      if (tax !== undefined) {
        const pct = (indicatedAnnual / price) * PERCENT;
        return { kind: "declared", pct, annual: indicatedAnnual, netPct: pct * (1 - tax), sourceTaxPct: tax * PERCENT };
      }
    }
  }
  /* Son on iki ay: sıklık kanıtlıysa SON O KADAR ÖDEME GÜNÜ, değilse takvim
     penceresi. Düz 365 günlük pencere hak kesimi birkaç gün oynayan şirkette
     üç ya da beş çeyrek sayıyordu. İlan edilmiş ama hak kesimi gelmemiş ödeme
     "son on iki ay"a girmez. */
  const past = days.filter((day) => day <= today);
  const window = frequency !== null
    ? past.slice(-frequency)
    : past.filter((day) => daysBetweenEt(day, today) < DAYS_PER_YEAR);
  const annual = totalOn(paid, new Set(window));
  if (annual <= 0) return null;
  return { kind: "trailing", pct: (annual / price) * PERCENT, annual, foreign };
}

/** Karşılaştırmada ve ipucunda tek sayı: ödemeyen şirket 0, bilinmeyen null. */
export function yieldNumber(result: DividendYield | null): number | null {
  if (!result) return null;
  return result.kind === "none" || result.kind === "stopped" ? 0 : result.pct;
}

/**
 * Temettüyü almak için hissenin en geç alınması gereken işlem günü.
 * Tatil listesi okunamadıysa null: hafta sonunu bilmek yetmiyor, bir
 * tatil pazartesisinin öncesinde yanlış gün yazılırdı.
 */
export function lastBuyDay(exDate: string, holidays: readonly MarketHoliday[] | null): string | null {
  if (!holidays) return null;
  return prevTradingDay(exDate, [...holidays]);
}
