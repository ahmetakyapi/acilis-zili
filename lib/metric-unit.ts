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

/** Özkaynağa bölünen ya da özkaynağın kendisi olan alanlar. */
const EQUITY_FIELDS = [
  "roeTTM", "roeRfy", "roe5Y", "pb", "pbQuarterly", "pbAnnual",
  "bookValuePerShareQuarterly", "bookValuePerShareAnnual",
  "tangibleBookValuePerShareQuarterly", "tangibleBookValuePerShareAnnual",
  "totalDebt/totalEquityQuarterly", "totalDebt/totalEquityAnnual",
  "longTermDebt/equityQuarterly", "longTermDebt/equityAnnual",
];
const REVENUE_GROWTH_FIELDS = ["revenueGrowthTTMYoy", "revenueGrowthQuarterlyYoy", "revenueGrowth3Y", "revenueGrowth5Y"];
/** İki bilanço dönemi: bundan eski özkaynak, son bilançonun özkaynağı değil. */
const EQUITY_LAG_MS = 200 * 86_400_000;

/**
 * SAĞLAYICININ DONMUŞ VE KARIŞIK ALANLARI (25 Aralık 2026, ölçüldü).
 *
 * 1) Özkaynağı eksiye düşen şirkette sağlayıcı özkaynaklı oranları yazmayı
 *    bırakıyor ve düz alanda SON ARTI çeyreği tutuyor: PM'nin PD/DD'si
 *    (2.558) ve borç/özsermayesi (186) Mart 2012'den, HCA ve LOW'unki
 *    2021'den. Serinin dönem tarihi bunu söylüyor: özkaynak serisi varlık
 *    serisinden iki dönemden fazla gerideyse oranlar boşaltılır ve
 *    `negativeEquity` işaretlenir (skor kartı bu şirketi borçta sona koyar).
 * 2) Büyük bankalarda satış serisi hiç yok, düz alan ise brüt faiz gelirini
 *    net gelire bölüyor: JPM +%109, BAC +%99, C +%99 (SEC'e göre %5–13).
 *    Satış serisi olmayan şirkette gelir büyümesi bilinmiyor sayılır.
 */
export function dropUnreliable(metric: Record<string, unknown>, quarterly: Series | null): Record<string, unknown> {
  if (!quarterly) return metric;
  const latest = (key: string) => Math.max(...(quarterly[key] ?? []).map((point) => Date.parse(point.period)).filter(Number.isFinite));
  const balance = latest("totalDebtToTotalAsset");
  const equity = latest("bookValue");
  const next = { ...metric };
  if (Number.isFinite(balance) && Number.isFinite(equity) && balance - equity > EQUITY_LAG_MS) {
    for (const key of EQUITY_FIELDS) if (key in next) next[key] = null;
    next.negativeEquity = true;
  }
  if (Number.isFinite(equity) && !quarterly.salesPerShare?.length) {
    for (const key of REVENUE_GROWTH_FIELDS) if (key in next) next[key] = null;
  }
  return next;
}
