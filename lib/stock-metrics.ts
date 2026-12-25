import { cache } from "react";
import { symbolEarnings } from "./earnings-next";
import { forwardEpsOf } from "./forward-eps";
import { addEtDays, todayEt } from "./market-hours";
import { listingOf, rowUnits, trailingEps } from "./listing";
import { getStatus, getSymbolNames } from "./data";
import { usdMarketCapInputs } from "./market-cap";
import { getCompanyProfile, getDisplayBars } from "./providers";
import { getEarningsSurprises, keyMetricsFrom } from "./providers/finnhub";
import * as depth from "./providers/finnhub-depth";
import { getDailyBarsBetween } from "./providers/alpaca";
import { getSpinOffs, getStockSplits, type SpinOffRecord } from "./providers/alpaca-corporate";
import { BAR_ADJUSTMENT, PAID_ADJUSTMENT } from "./providers/bar-adjustment";
import { ok, type KeyMetrics, type ProviderResult } from "./providers/types";
import { dropAfterSpinOff, isMaterialSpinOff, SPIN_OFF_WINDOW_DAYS } from "./spin-off";
import { bandsOverlap, dropUnreliable, metricFactor, scaleMetrics, scaleSeries, type MetricUnit } from "./metric-unit";

/**
 * HİSSE BAŞI ÖLÇÜLERİN TEK KAPISI (24 Aralık 2026).
 *
 * Sağlayıcı yabancı şirketin kârını ADİ PAY başına ve raporlama parasında,
 * BRK.B'ninkini A payı başına veriyor. Ekranlar bunu tek tek ayıklıyordu ve
 * unutulan her yerde TWD tutarı `$` ile basılıyordu. Burada tutarlar bir kez
 * "ABD'de işlem gören bir birim, dolar"a çevrilir; hisse başı ölçü isteyen
 * herkes sağlayıcı dosyasını değil bu dosyayı çağırır. Çevrilemiyorsa
 * `currency` raporlama parasını taşır ve fiyatla bölünmez.
 */
export const getMetricUnit = cache(async (symbol: string): Promise<MetricUnit> => {
  const listing = listingOf(symbol);
  if (listing) return metricFactor(listing.currency, listing.perUnit);
  const meta = (await getSymbolNames([symbol]).catch(() => ({} as Awaited<ReturnType<typeof getSymbolNames>>)))[symbol];
  // Birimi kanıtlanmamış yabancı pay (adet saklı değerle uyuşmuyor) bölünmez.
  if (meta?.foreign && meta.shareOutstanding === null) {
    return { currency: meta.currency === "USD" ? null : meta.currency, factor: 1, conversion: null };
  }
  /* Tablodaki profil tazelenmemişse canlı profile sorulur: AAPL'ın F/K'sı
     yalnız satırı eskidiği için gizlenmesin. */
  let currency = meta?.currency ?? null;
  if (!currency) {
    const profile = await getCompanyProfile(symbol).catch(() => null);
    const inputs = profile?.ok && !profile.stale ? usdMarketCapInputs(profile.data) : null;
    currency = inputs && !inputs.unitUnproven ? inputs.currency : null;
  }
  return metricFactor(currency, 1);
});

/** 52 hafta bandı sitenin kendi günlük barlarından: her zaman dolar, bölünmeye
 * göre düzeltilmiş ve bugünü de kapsar. Sağlayıcının alanı GOOG'da öteki
 * sınıfın, TSLA'da bir seans eskiydi (498,83 yerine 491,97). */
const yearBand = cache(async (symbol: string) => {
  const bars = await getDisplayBars(symbol, "1Y", await getStatus()).catch(() => null);
  if (!bars?.ok || bars.stale || bars.data.length === 0) return null;
  return {
    high: Math.max(...bars.data.map((bar) => bar.high)),
    low: Math.min(...bars.data.map((bar) => bar.low)),
  };
});

/* Liste istek içinde tekil: ana sayfa sembol başına bir kez, 16 kez çözüyordu. */
const spinOffList = cache((today: string) => getSpinOffs(addEtDays(today, -SPIN_OFF_WINDOW_DAYS), today));

/** Son dört çeyrekte fiyatın onda birinden fazlasını götüren ayrılma
 * (`lib/spin-off.ts`). Liste ortak ve önbellekli; bar isteği yalnız listede
 * olan sembole gider. Okunamazsa null: ölçüler bugünkü gibi kalır. */
export const getSpinOff = cache(async (symbol: string): Promise<{ exDate: string; newSymbol: string } | null> => {
  const today = todayEt();
  const list = await spinOffList(today);
  const hits = list.ok ? list.data.filter((row) => row.symbol === symbol && row.exDate <= today).sort((a, b) => b.exDate.localeCompare(a.exDate)) : [];
  const material = await Promise.all(hits.map((hit) => isMaterial(symbol, hit.exDate)));
  return hits.find((_, index) => material[index]) ?? null;
});

/** Ayrılma listesi okunabildi mi: ekran listesiz de çizilir, YAZAN yol bekler. */
export async function spinOffsKnown(): Promise<SpinOffRecord[] | null> {
  const today = todayEt();
  const list = await spinOffList(today);
  return list.ok ? list.data : null;
}

async function isMaterial(symbol: string, exDate: string): Promise<boolean> {
  const from = addEtDays(exDate, -7);
  const end = new Date(`${addEtDays(exDate, -1)}T22:00:00Z`);
  const [paid, adjusted] = await Promise.all(([PAID_ADJUSTMENT, BAR_ADJUSTMENT] as const).map((adjustment) =>
    getDailyBarsBetween([symbol], from, end, 24 * 60 * 60, adjustment)));
  const last = (result: typeof paid) => (result.ok ? (result.data[symbol]?.at(-1)?.close ?? null) : null);
  return isMaterialSpinOff(last(paid), last(adjusted));
}

/** `ownBand: false` toplu okuma içindir (cron, tema havuzu): bant için sembol
 * başına bar isteği açılmaz. Eşlenmiş şirkette bant yine barlardandır, çünkü
 * sağlayıcının bandı orada başka borsanın parasıdır. */
export const getRawMetrics = cache(async (symbol: string, ownBand = true): Promise<ProviderResult<Record<string, unknown>>> => {
  const listing = listingOf(symbol);
  const [raw, unit, ownYear, rows, spinOff] = await Promise.all([
    depth.getRawMetrics(symbol),
    getMetricUnit(symbol),
    ownBand || listing ? yearBand(symbol) : null,
    listing?.trailing === "rows" ? getEarningsSurprises(symbol) : null,
    getSpinOff(symbol).catch(() => null),
  ]);
  if (!raw.ok) return raw;
  /* Ayrılan şirkette sağlayıcının bandı düzeltilmemiş: toplu okumada da
     barlardan, bar yoksa bant boş (aşağıda). */
  const band = ownYear ?? (spinOff ? await yearBand(symbol) : null);
  /* Aynı yanıtın serileri; tek okuma `finnhub-depth.ts` → metricAll. */
  const series = await depth.getMetricSeries(symbol);
  const quarterly = series.ok ? series.data.quarterly : null;
  const balanceDay = quarterly?.bookValue?.map((point) => point.period).sort().at(-1) ?? null;
  const reliable = dropUnreliable(raw.data, quarterly);
  const metric = spinOff ? dropAfterSpinOff(reliable, spinOff.exDate, balanceDay) : { ...reliable };
  if (listing?.trailing === "rows") {
    metric.epsTTM = spinOff ? null : trailingEps(listing, null, rows?.ok ? rows.data : []);
    metric.epsBasicExclExtraItemsTTM = null;
  }
  const own = !listing && unit.currency === "USD";
  /* Sağlayıcının bandı hiç kesişmiyorsa rakamlar başka bir payındır (BRK.B'de
     A sınıfı böyle yakalanmıştı). O bant bırakılır ki `bandFiyatiKapsiyorMu`
     hisse başı tutarları elemeyi sürdürsün. */
  const foreignClass = own && !spinOff && band !== null && !bandsOverlap(band, metric["52WeekLow"], metric["52WeekHigh"]);
  if (!foreignClass) {
    metric["52WeekHigh"] = band?.high ?? (own && !spinOff ? metric["52WeekHigh"] : null);
    metric["52WeekLow"] = band?.low ?? (own && !spinOff ? metric["52WeekLow"] : null);
  }
  return ok(scaleMetrics(metric, unit.factor), raw.source, { fetchedAt: raw.fetchedAt, stale: raw.stale });
});

export async function getMetricSeries(symbol: string) {
  const [series, unit, spinOff] = await Promise.all([depth.getMetricSeries(symbol), getMetricUnit(symbol), getSpinOff(symbol).catch(() => null)]);
  if (!series.ok) return series;
  /* Seri eski şirketin: elenen ölçü buradan yeniden hesaplanmasın. */
  const none: typeof series.data = { annual: {}, quarterly: {} };
  if (spinOff) return ok(none, series.source, { fetchedAt: series.fetchedAt, stale: series.stale });
  return ok({
    annual: scaleSeries(series.data.annual, unit.factor),
    quarterly: scaleSeries(series.data.quarterly, unit.factor),
  }, series.source, { fetchedAt: series.fetchedAt, stale: series.stale });
}

const SPLIT_QUIET_DAYS = 14;

/** Önümüzdeki dört çeyreğin beklenen kârı, bir ABD birimi başına dolar
 * (`lib/forward-eps.ts`). Bilanço takvimiyle aynı istek; birimi çevrilemeyen
 * yabancı şirkette `null`. Toplu okumalar çağırmaz: sembol başına istek. */
export const getForwardEps = cache(async (symbol: string): Promise<number | null> => {
  const today = todayEt();
  const [rows, unit, splits] = await Promise.all([
    symbolEarnings(symbol).catch(() => []),
    getMetricUnit(symbol),
    getStockSplits([symbol], addEtDays(today, -SPLIT_QUIET_DAYS), today, { cached: true }),
  ]);
  /* Bölünmenin ertesinde beklentinin hangi paya ait olduğu kanıtlanamaz. */
  if (unit.currency !== "USD" || (splits.ok && splits.data.length > 0)) return null;
  const eps = forwardEpsOf(rows, today);
  return eps === null ? null : (eps * unit.factor) / rowUnits(symbol);
});

export type StockMetrics = KeyMetrics & Pick<MetricUnit, "currency" | "conversion">;

export async function getKeyMetrics(symbol: string, ownBand = true): Promise<ProviderResult<StockMetrics>> {
  const [raw, unit] = await Promise.all([getRawMetrics(symbol, ownBand), getMetricUnit(symbol)]);
  if (!raw.ok) return raw;
  return ok(
    { ...keyMetricsFrom(raw.data as Record<string, number | null>), currency: unit.currency, conversion: unit.conversion },
    raw.source,
    { fetchedAt: raw.fetchedAt, stale: raw.stale },
  );
}

