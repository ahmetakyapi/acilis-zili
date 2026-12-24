import { cache } from "react";
import { getSeries } from "./providers/fred";

/** FRED H.10 günlük kurları. `usd`: seri bir birimin dolar karşılığı mı,
 * yoksa bir doların o paradaki karşılığı mı. */
const SERIES: Record<string, { id: string; usd: boolean }> = {
  EUR: { id: "DEXUSEU", usd: true }, GBP: { id: "DEXUSUK", usd: true }, AUD: { id: "DEXUSAL", usd: true },
  TWD: { id: "DEXTAUS", usd: false }, CNY: { id: "DEXCHUS", usd: false }, DKK: { id: "DEXDNUS", usd: false },
  JPY: { id: "DEXJPUS", usd: false }, KRW: { id: "DEXKOUS", usd: false }, CAD: { id: "DEXCAUS", usd: false },
  CHF: { id: "DEXSZUS", usd: false }, HKD: { id: "DEXHKUS", usd: false }, INR: { id: "DEXINUS", usd: false },
  BRL: { id: "DEXBZUS", usd: false }, MXN: { id: "DEXMXUS", usd: false }, SEK: { id: "DEXSDUS", usd: false },
  NOK: { id: "DEXNOUS", usd: false }, SGD: { id: "DEXSIUS", usd: false }, ZAR: { id: "DEXSFUS", usd: false },
};

/** H.10 haftada bir çıkar; tatil haftasında son gün on güne dayanır. */
const MAX_AGE_DAYS = 14;

export type FxRate = { rate: number; date: string | null };

/** Son gözlemden bir birimin dolar karşılığı; bayat ya da geçersizse null. */
export function rateFrom(
  currency: string,
  latest: { date: string; value: number } | undefined,
  now = Date.now(),
): FxRate | null {
  const series = SERIES[currency];
  if (!series || !latest || !(latest.value > 0) || !Number.isFinite(latest.value)) return null;
  const age = now - Date.parse(latest.date);
  if (!(age >= 0 && age <= MAX_AGE_DAYS * 86_400_000)) return null;
  return { rate: series.usd ? latest.value : 1 / latest.value, date: latest.date };
}

/** Bir birim yabancı paranın dolar karşılığı ve kurun günü. */
export const usdPer = cache(async (currency: string | null): Promise<FxRate | null> => {
  if (currency === "USD") return { rate: 1, date: null };
  const series = currency ? SERIES[currency] : undefined;
  if (!series) return null;
  const result = await getSeries({ seriesId: series.id, slug: `fx-${currency!.toLowerCase()}`, units: "lin" }, 10);
  return result.ok ? rateFrom(currency!, result.data.observations.at(-1)) : null;
});
