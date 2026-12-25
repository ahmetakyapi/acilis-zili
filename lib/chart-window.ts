import { SESSION_BOUNDS, closeMinutesFor, etParts, todayEt, type MarketHoliday } from "@/lib/market-hours";
import type { Bar, ChartRange } from "@/lib/providers/types";

/**
 * SEÇİLİ ARALIĞIN PENCERESİ — grafik, karşılaştırma ve dönem getirileri için
 * tek kural (25 Aralık 2026).
 *
 * NEDEN: sağlayıcıdan aralık payıyla isteniyor (hafta sonu, tatil) ve pay
 * kırpılmadan çiziliyordu: "Son 6 Ay" 190 günü, "Son 1 Ay" 35 günü
 * ölçüyordu. Taban da ilk barın AÇILIŞIYDI. TSLA'nın altı aylık getirisi bu
 * yüzden ters işaretliydi; aynı "1 Ay" /piyasalar'da artı, karşılaştırmada
 * eksi okunuyordu.
 *
 * KURAL: dönem son barın gününden takvimle geri sayılır (1 ay → önceki ayın
 * aynı günü, o gün yoksa ayın sonu; YBB → 31 Aralık). Taban, o gün ya da
 * öncesindeki SON KAPANIŞ. Seri tabandan başlar, yani ilk nokta %0'dır.
 */

const MONTHS: Partial<Record<ChartRange, number>> = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12, "5Y": 60 };

export function shiftDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Haftalık bar pazartesiyle damgalı, kapanışı cumanın. */
const WEEK_CLOSE_DAYS = 4;

/** Barın KAPANIŞININ günü — kur bu günden okunur (süren haftada bugün). */
export function closeDay(time: number, range: ChartRange, today = todayEt()): string {
  const day = etParts(new Date(time * 1000)).dateStr;
  if (range !== "5Y") return day;
  const friday = shiftDays(day, WEEK_CLOSE_DAYS);
  return friday < today ? friday : today;
}

/** Dönemin başladığı gün: tabanın kapanışı bu gün ya da öncesinde. 1G'de null. */
export function windowStart(range: ChartRange, lastDate: string): string | null {
  if (range === "1D") return null;
  if (range === "1W") return shiftDays(lastDate, -7);
  if (range === "YTD") return `${Number(lastDate.slice(0, 4)) - 1}-12-31`;
  const [year, month, day] = lastDate.split("-").map(Number) as [number, number, number];
  const first = new Date(Date.UTC(year, month - 1 - MONTHS[range]!, 1));
  const lastOfMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, lastOfMonth));
  return first.toISOString().slice(0, 10);
}

/** Tabanın dizini (`start` ya da öncesindeki son gün); seri daha yeniyse -1. */
export function baseIndex(dates: readonly string[], start: string): number {
  for (let i = dates.length - 1; i >= 0; i--) if (dates[i]! <= start) return i;
  return -1;
}

/**
 * Barları pencereye kırpar. `full: false` → seri dönemden kısa (yeni halka
 * arz): seri olduğu gibi kalır ve ekran aralığın adını değil gerçek
 * tarihleri yazar. Kırpılmış seriye yeniden uygulanınca aynısını verir.
 */
export function windowBars<T extends Pick<Bar, "time">>(
  bars: readonly T[],
  range: ChartRange,
  /** Yarım günde kapanış 13:00; yalnız 1H'nin tabanı için. */
  holidays: MarketHoliday[] = [],
): { bars: T[]; full: boolean } {
  if (range === "1D" || bars.length === 0) return { bars: [...bars], full: true };
  const intraday = range === "1W";
  const stamps = bars.map((bar) => {
    if (intraday) return etParts(new Date(bar.time * 1000)).dateStr;
    const day = new Date(bar.time * 1000).toISOString().slice(0, 10);
    return range === "5Y" ? shiftDays(day, WEEK_CLOSE_DAYS) : day;
  });
  let index = baseIndex(stamps, windowStart(range, stamps.at(-1)!)!);
  if (index < 0) return { bars: [...bars], full: false };
  /* Gün içi seride taban akşam seansının değil, seansın kapanışı. */
  if (intraday) {
    const close = holidays.length > 0 ? closeMinutesFor(stamps[index]!, holidays) : SESSION_BOUNDS.regularClose;
    for (let i = index; i >= 0 && stamps[i] === stamps[index]; i--) {
      const at = etParts(new Date(bars[i]!.time * 1000));
      if (at.minutes < close) {
        index = i;
        break;
      }
    }
  }
  return { bars: bars.slice(index), full: true };
}
