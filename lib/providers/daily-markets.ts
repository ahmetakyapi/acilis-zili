import { cache } from "react";
import { todayEt } from "@/lib/market-hours";
import { memoShared } from "@/lib/shared-memo";
import { getSeries, type SeriesRequest } from "./fred";
import { fail, ok, responseDate, type MacroObservation, type MacroSeriesData, type ProviderResult } from "./types";
import { withBody, withScreenBackup } from "./timeout";

const CBOE_URL = "https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv";
const TREASURY_URL = "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml";
const TENORS: Record<string, string> = { DGS2: "BC_2YEAR", DGS5: "BC_5YEAR", DGS10: "BC_10YEAR", DGS30: "BC_30YEAR" };
const YIELD_TAGS = ["yield-2y", "yield-5y", "yield-10y", "yield-30y"].map(slug => `macro:${slug}`);

function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
function sorted(points: MacroObservation[], asOf: string) {
  const unique = new Map(points.filter(p => validDate(p.date) && p.date <= asOf && Number.isFinite(p.value)).map(p => [p.date, p]));
  return [...unique.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function parseVixCsv(text: string, asOf: string): MacroObservation[] {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines.shift()?.replace(/^\uFEFF/, "").split(",").map(s => s.trim().toUpperCase()) ?? [];
  const dateIndex = headers.indexOf("DATE"), closeIndex = headers.indexOf("CLOSE");
  if (dateIndex < 0 || closeIndex < 0) return [];
  return sorted(lines.flatMap(line => {
    const cells = line.split(",");
    const match = cells[dateIndex]?.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const raw = cells[closeIndex]?.trim();
    if (!match || !raw || !Number.isFinite(Number(raw)) || Number(raw) <= 0) return [];
    return [{ date: `${match[3]}-${match[1]}-${match[2]}`, value: Number(raw) }];
  }), asOf);
}
export function parseTreasuryXml(text: string, seriesId: string, asOf: string): MacroObservation[] {
  const tenor = TENORS[seriesId];
  if (!tenor) return [];
  return sorted([...text.matchAll(/<entry\b[^>]*>[\s\S]*?<\/entry>/g)].flatMap(([entry]) => {
    const date = entry.match(/<d:NEW_DATE\b[^>]*>([^<]+)<\/d:NEW_DATE>/)?.[1]?.slice(0, 10);
    const match = entry.match(new RegExp(`<d:${tenor}\\b([^>]*)>([^<]*)<\\/d:${tenor}>`));
    const raw = match?.[2]?.trim();
    if (!date || !raw || /m:null=["']true["']/.test(match?.[1] ?? "") || !Number.isFinite(Number(raw))) return [];
    return [{ date, value: Number(raw) }];
  }), asOf);
}
export function dailySourceLabel(source: string) {
  return source === "cboe" ? "Cboe" : source === "treasury" ? "U.S. Treasury" : "FRED";
}

/* Doğrudan kaynak okuması İSTEK İÇİNDE TEKİL (15 Ekim taraması). Alt bilgi
   şeridi (app) altındaki her sayfada DGS2/DGS10/DGS30 soruyor, ana sayfa
   üstüne VIX + üç tahvili bir daha — fetch gövdesi Next'çe memoize edilse
   de `res.text()` decode'u ve regex taraması ÇAĞRI BAŞINA tekrar ediyordu:
   render başına ~6 tam-yıl XML taraması + ~9.000 satırlık VIX CSV parse'ı.
   Anahtar SIRALANMIŞ DEĞİL ama hepsi İLKEL (seriesId, limit, forceRefresh,
   asOf) — `cache()` ilkel argümanları değerle eşler (CLAUDE.md'deki dize
   anahtarı kuralı nesne argümanlar içindi). */
const readSource = async (
  seriesId: string,
  limit: number,
  forceRefresh: boolean,
  asOf: string,
): Promise<ProviderResult<MacroSeriesData>> => {
  const isVix = seriesId === "VIXCLS";
  const source = isVix ? "cboe" : "treasury";
  try {
    /* Gövde de süre sınırının içinde (`withBody`, 20 Ekim): Cboe CSV'si
       ~460 KB ve başlıktan sonra durursa sınır yalnız başlığı tutuyordu. */
    const fetchText = async (url: string) => {
      const { res, body } = await withBody(fetch(url, forceRefresh
        ? { cache: "no-store" }
        : { next: { revalidate: 3600, tags: isVix ? ["macro:vix"] : YIELD_TAGS } }),
        (r) => (r.ok ? r.text() : null));
      if (!res.ok || body === null) throw new Error("source-unavailable");
      return { text: body, at: responseDate(res) };
    };
    const year = Number(asOf.slice(0, 4));
    const url = (y: number) => `${TREASURY_URL}?data=daily_treasury_yield_curve&field_tdr_date_value=${y}`;
    const response = await fetchText(isVix ? CBOE_URL : url(year));
    let points = isVix ? parseVixCsv(response.text, asOf) : parseTreasuryXml(response.text, seriesId, asOf);
    // Ocak başında önceki kapanış önceki yılın dosyasında kalabilir.
    if (!isVix && points.length < Math.max(2, limit)) {
      const previous = await fetchText(url(year - 1));
      points = sorted([...parseTreasuryXml(previous.text, seriesId, asOf), ...points], asOf);
    }
    if (points.length < 2) return fail(source, "empty", "İki geçerli kapanış bulunamadı");
    const last = points.at(-1)!;
    return ok({ seriesId, latestValue: last.value, prevValue: points.at(-2)!.value, periodLabel: last.date.slice(0, 7), observations: points.slice(-limit) }, source, { fetchedAt: response.at });
  } catch {
    return fail(source, "network", "Günlük kapanış kaynağına ulaşılamadı");
  }
};

/* SÜREÇ NOTU (25 Aralık 2026 profili): `cache()` yalnız istek içinde tekil.
   Alt bilgi şeridi her sayfada durduğu için VIX'in 460 KB'lik dosyası ve
   yılın tahvil XML'i her istekte yeniden çözülüyordu; ana sayfada işlemcinin
   üçte biri buydu. Günde bir değişen kapanış on dakika notlanır, hata
   notlanmaz, zorunlu tazeleme (gece görevi) notu kullanmaz. */
const SOURCE_NOTE_MS = 10 * 60_000;
const directRead = cache((seriesId: string, limit: number, forceRefresh: boolean, asOf: string) =>
  forceRefresh
    ? readSource(seriesId, limit, true, asOf)
    : memoShared(`daily-close-v1:${seriesId}:${limit}:${asOf}`, { ttlMs: SOURCE_NOTE_MS, tables: [], keep: (value) => value.ok }, () =>
        readSource(seriesId, limit, false, asOf)),
);

/** Doğrudan yayımlanan kapanış ile FRED'in tarihlerini karşılaştırır.
 * Seviyeler veya önceki kapanışlar iki sağlayıcı arasında karıştırılmaz. */
export async function getDailyMarketSeries(definition: SeriesRequest, limit = 2, options: { forceRefresh?: boolean; screen?: boolean } = {}): Promise<ProviderResult<MacroSeriesData>> {
  const isVix = definition.seriesId === "VIXCLS";
  if (!isVix && !TENORS[definition.seriesId]) return getSeries(definition, limit, options);
  const primary = directRead(definition.seriesId, limit, Boolean(options.forceRefresh), todayEt());
  const secondary = getSeries(definition, limit, options);
  const complete = Promise.all([primary, secondary]).then(([direct, fred]) => {
    if (!direct.ok) return fred;
    if (!fred.ok) return direct;
    return (fred.data.observations.at(-1)?.date ?? "") > (direct.data.observations.at(-1)?.date ?? "") ? fred : direct;
  });
  if (!options.screen || options.forceRefresh) return complete;
  // İki yanıt da zamanında geldiyse güncel olan kazanır. Şeritte tek
  // kaynak yeterlidir. Başarısız erken yanıt, diğerini devreden çıkarmaz.
  return withScreenBackup(complete, 1200, async () => {
    const first = await Promise.race([primary, secondary]);
    return first.ok && first.data.observations.length ? first : null;
  });
}
