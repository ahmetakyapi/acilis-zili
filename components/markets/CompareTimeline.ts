import { periodChangePct, type CompareSeries } from "@/lib/compare";

/** Tabanı, son fiyatı ve zaman ekseni olmayan seri yüzdeye çevrilemez.
 * Şerit, tablo ve grafik aynı serileri kullanır. */
export function comparableSeries({ closes, times }: CompareSeries): boolean {
  if (closes.length < 2 || times?.length !== closes.length) return false;
  let previous = -Infinity;
  for (let i = 0; i < times.length; i++) {
    const day = Math.floor(times[i] / 86400);
    if (!Number.isFinite(day) || day <= previous || !Number.isFinite(closes[i]) || closes[i] <= 0) return false;
    previous = day;
  }
  return true;
}

/**
 * Dönem grafiğinin takvimi. Okuma SADECE gerçek bar günlerinde durur.
 * 1A–5Y dizilerindeki günlük/haftalık barlar aynı günü 04:00Z ya da
 * 05:00Z olarak verebilir. Kapsam künyesi gibi UTC takvim günüyle eşle.
 * Cuma ve pazartesinin ortasına dokunmak bir pazar getirisi üretmemeli.
 */
export function compareTimeline(series: readonly CompareSeries[]) {
  const dates = new Set<number>();
  const lines = [];
  for (const entry of series) {
    if (!comparableSeries(entry)) continue;
    const { symbol, closes, times } = entry;
    const base = closes[0];
    const values = new Map<number, number>();
    for (let i = 0; i < times.length; i++) {
      const day = Math.floor(times[i] / 86400);
      const value = ((closes[i] - base) / base) * 100;
      values.set(day, value);
    }
    for (const day of values.keys()) dates.add(day);
    lines.push({ symbol, values, last: periodChangePct(entry)! });
  }
  const days = Array.from(dates).sort((a, b) => a - b);
  return { days, lines };
}

/** Eksik barın üzerinden çizgi geçmez. İki boşluğun arasında ya da serinin
 * ucunda tek başına kalan gerçek bar da kaybolmamalı. SVG'de yalnız M
 * çizilmez, yuvarlak uçlu sıfır uzunlukta bir parça ise tam o noktayı basar. */
export function compareLinePath(
  days: readonly number[],
  values: ReadonlyMap<number, number>,
  width: number,
  yAt: (value: number) => number,
): string {
  const first = days[0];
  const span = days[days.length - 1] - first;
  if (days.length < 2 || span <= 0) return "";
  let path = "";
  let open = false;
  for (const [i, day] of days.entries()) {
    const value = values.get(day);
    if (value === undefined) {
      open = false;
      continue;
    }
    const x = ((day - first) / span) * width;
    path += `${open ? "L" : "M"}${x.toFixed(2)},${yAt(value).toFixed(2)}`;
    if (!open && !values.has(days[i + 1])) path += "h0";
    open = true;
  }
  return path;
}

/** Seri başına iki doğrusal tarama yerine aynı zaman ekseninde tek arama. */
export function nearestBarIndex(days: readonly number[], day: number): number {
  let left = 0;
  let right = days.length - 1;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (days[mid] < day) left = mid + 1;
    else right = mid;
  }
  return left > 0 && day - days[left - 1] <= days[left] - day ? left - 1 : left;
}
