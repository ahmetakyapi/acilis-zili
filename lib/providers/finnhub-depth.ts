import { finnhubFetch } from "./finnhub";
import { fail, ok, type ProviderResult } from "./types";
import type { RawInsiderRow } from "@/lib/insider";

/**
 * Hisse sayfasının derinlik panelleri için Finnhub uçları.
 *
 * Üçü de ücretsiz katmanda açık (28 Eylül'de denendi): `/stock/insider-
 * transactions`, `/stock/insider-sentiment`, `/stock/metric`. Kapalı olanlar
 * (`/stock/upgrade-downgrade`, `/stock/price-target`, `/stock/dividend`,
 * `/stock/revenue-breakdown`) 403 dönüyor; onları isteyen bir panel yok.
 */

/**
 * İçeriden işlemlerin tazeliği. Form 4 işlemden sonraki İKİ iş günü içinde
 * dosyalanıyor, yani veri zaten günlük ritimde geliyor; altı saat bir
 * dosyanın ekrana en geç yarım iş gününde düşmesi demek. Sembol başına tek
 * istek ve sayfa önbelleği sunucuda ortak: ziyaretle artmıyor.
 */
const INSIDER_REVALIDATE_S = 6 * 60 * 60;

type RawInsiderResponse = {
  data?: {
    name?: string;
    share?: number | null;
    change?: number | null;
    filingDate?: string | null;
    transactionDate?: string | null;
    transactionCode?: string | null;
    transactionPrice?: number | null;
    id?: string | null;
    isDerivative?: boolean | null;
  }[];
};

export async function getInsiderTransactions(
  symbol: string,
  from: string,
): Promise<ProviderResult<RawInsiderRow[]>> {
  const result = await finnhubFetch<RawInsiderResponse>(
    "/stock/insider-transactions",
    { symbol, from },
    { revalidate: INSIDER_REVALIDATE_S, tags: [`insider:${symbol}`] },
  );
  if (!result.ok) return result;
  const rows = (result.data?.data ?? []).map((row) => ({
    name: row.name?.trim() || "?",
    share: row.share ?? null,
    change: row.change ?? null,
    filingDate: row.filingDate ?? null,
    transactionDate: row.transactionDate ?? null,
    transactionCode: row.transactionCode ?? null,
    transactionPrice: row.transactionPrice ?? null,
    id: row.id ?? null,
    isDerivative: row.isDerivative ?? null,
  }));
  return ok(rows, "finnhub", { fetchedAt: result.fetchedAt });
}

type InsiderSentimentRow = {
  year: number;
  month: number;
  change: number | null;
  mspr: number | null;
};

export async function getInsiderSentiment(
  symbol: string,
  from: string,
  to: string,
): Promise<ProviderResult<InsiderSentimentRow[]>> {
  const result = await finnhubFetch<{ data?: InsiderSentimentRow[] }>(
    "/stock/insider-sentiment",
    { symbol, from, to },
    { revalidate: INSIDER_REVALIDATE_S, tags: [`insider-sentiment:${symbol}`] },
  );
  if (!result.ok) return result;
  return ok(result.data?.data ?? [], "finnhub", { fetchedAt: result.fetchedAt });
}

type SeriesPoint = { period: string; v: number };
type MetricSeries = {
  annual: Record<string, SeriesPoint[]>;
  quarterly: Record<string, SeriesPoint[]>;
};
type MetricAll = { metric: Record<string, unknown> | null; series: MetricSeries | null };

/* Yanıttaki serilerden OKUNANLAR (`lib/metric-unit.ts` → dropUnreliable,
   `lib/stock-metrics.ts` bilanço günü, `lib/screening-data.ts`). Yenisini
   okuyan adını buraya ekler, yoksa boş gelir (tests/metric-notes.test.ts
   okunan adları denetler). */
const ANNUAL_SERIES = ["eps", "fcfPerShareTTM"] as const;
const QUARTERLY_SERIES = ["bookValue", "totalDebtToTotalAsset", "salesPerShare", "fcfPerShareTTM"] as const;

const pick = (source: Record<string, SeriesPoint[]> | undefined, keys: readonly string[]) =>
  Object.fromEntries(keys.flatMap((key) => (source?.[key] ? [[key, source[key]!]] : [])));

/**
 * `/stock/metric?metric=all` SÜREÇTE BİR KEZ ÇÖZÜLÜR (25 Aralık 2026 profili).
 *
 * Yanıt sembol başına ~250 KB ve çoğu okunmayan seri. Veri önbelleği ağ
 * isteğini önlüyordu ama JSON her sayfa çiziminde baştan çözülüyordu: ana
 * sayfa 16 sembolü ikişer kez, yani istek başına ~6 MB. Not yalnız okunan
 * alanları tutar. `memoShared` DEĞİL: gece taraması binlerce sembol geçiyor
 * ve ortak deftere yazsa veritabanı notlarını düşürürdü. Hata notlanmaz;
 * veri zaten 24 saatlik, on dakikalık not tazeliği değiştirmez.
 */
const METRIC_NOTE_MS = 10 * 60_000;
const METRIC_NOTES_MAX = 300;
const metricNotes = new Map<string, { at: number; result: Promise<ProviderResult<MetricAll>> }>();

/** Testler için. */
export function resetMetricNotes(): void {
  metricNotes.clear();
}

function metricAll(symbol: string): Promise<ProviderResult<MetricAll>> {
  const known = metricNotes.get(symbol);
  if (known && Date.now() - known.at < METRIC_NOTE_MS) return known.result;
  const drop = () => {
    if (metricNotes.get(symbol)?.result === result) metricNotes.delete(symbol);
  };
  const result: Promise<ProviderResult<MetricAll>> = readMetricAll(symbol).then(
    (value) => {
      if (!value.ok || value.stale) drop();
      return value;
    },
    (error: unknown) => {
      drop();
      throw error;
    },
  );
  metricNotes.delete(symbol);
  if (metricNotes.size >= METRIC_NOTES_MAX) metricNotes.delete(metricNotes.keys().next().value!);
  metricNotes.set(symbol, { at: Date.now(), result });
  return result;
}

async function readMetricAll(symbol: string): Promise<ProviderResult<MetricAll>> {
  const result = await finnhubFetch<{ metric?: Record<string, unknown>; series?: Partial<MetricSeries> }>(
    "/stock/metric",
    { symbol, metric: "all" },
    { revalidate: 86400, tags: [`metrics:${symbol}`] },
  );
  if (!result.ok) return result;
  const series = result.data?.series;
  return ok(
    {
      metric: result.data?.metric ?? null,
      series: series
        ? { annual: pick(series.annual, ANNUAL_SERIES), quarterly: pick(series.quarterly, QUARTERLY_SERIES) }
        : null,
    },
    "finnhub",
    { fetchedAt: result.fetchedAt, stale: result.stale },
  );
}

/**
 * `/stock/metric?metric=all`in HAM alan sözlüğü.
 *
 * `getKeyMetrics` aynı ucun on bir alanını ekranın tipine çeviriyor; skor
 * kartı başka alanlar istiyor (büyüme, faaliyet marjı, cari oran). Üçü de
 * `metricAll`dan okur, sağlayıcıya bir kez gidilir.
 */
export async function getRawMetrics(
  symbol: string,
): Promise<ProviderResult<Record<string, unknown>>> {
  const result = await metricAll(symbol);
  if (!result.ok) return result;
  const metric = result.data.metric;
  if (!metric || Object.keys(metric).length === 0) {
    return fail("finnhub", "empty", "Metrik verisi yok");
  }
  return ok(metric, "finnhub", { fetchedAt: result.fetchedAt });
}

/**
 * Aynı yanıtın SERİLERİ (3 Ekim) — hisse seçimi yıllık EPS (üç yıllık
 * büyüme) ve son on iki ayın hisse başına serbest nakit akışını buradan
 * okuyor. Yalnız yukarıda adı geçen seriler döner.
 */
export async function getMetricSeries(symbol: string): Promise<ProviderResult<MetricSeries>> {
  const result = await metricAll(symbol);
  if (!result.ok) return result;
  const series = result.data.series;
  if (!series) return fail("finnhub", "empty", "Seri verisi yok");
  return ok(series, "finnhub", { fetchedAt: result.fetchedAt });
}
