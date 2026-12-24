import { usdPer } from "./usd-rate";

export type MetricUnit = {
  /** Hisse başı tutarların parası: "USD" ise bir ABD birimi başınadır ve
   * kotasyona bölünebilir; başka kodda ana paydır; null ise bilinmiyor. */
  currency: string | null;
  factor: number;
  conversion: { from: string; rate: number; date: string | null; perUnit: number } | null;
};

export async function metricFactor(currency: string | null, perUnit: number): Promise<MetricUnit> {
  if (currency === "USD" && perUnit === 1) return { currency, factor: 1, conversion: null };
  const fx = await usdPer(currency);
  if (!fx || !currency) return { currency: currency === "USD" ? null : currency, factor: 1, conversion: null };
  return { currency: "USD", factor: fx.rate * perUnit, conversion: { from: currency, rate: fx.rate, date: fx.date, perUnit } };
}

const PER_SHARE = [
  "epsTTM", "epsBasicExclExtraItemsTTM", "revenuePerShareTTM",
  "bookValuePerShareQuarterly", "bookValuePerShareAnnual",
  "cashPerSharePerShareQuarterly", "cashPerSharePerShareAnnual",
];

/** Yalnız hisse başı TUTARLAR çevrilir; oranlar ve büyümeler birimsizdir. */
export function scaleMetrics(metric: Record<string, unknown>, factor: number): Record<string, unknown> {
  if (factor === 1) return metric;
  const next = { ...metric };
  for (const key of PER_SHARE) if (typeof next[key] === "number") next[key] = (next[key] as number) * factor;
  return next;
}

type Series = Record<string, { period: string; v: number }[]>;
export function scaleSeries(series: Series, factor: number): Series {
  if (factor === 1) return series;
  return Object.fromEntries(Object.entries(series).map(([key, points]) => [
    key, /^eps$|PerShare/.test(key) ? points.map((point) => ({ ...point, v: point.v * factor })) : points,
  ]));
}

/** Bilinmeyen uç bir çelişki kanıtı değildir. */
export function bandsOverlap(own: { low: number; high: number }, low: unknown, high: unknown): boolean {
  if (typeof low !== "number" || typeof high !== "number") return true;
  return low <= own.high && high >= own.low;
}
