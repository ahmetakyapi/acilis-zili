import { isSessionTrade, type MarketStatus } from "./market-hours";
import type { Quote } from "./providers/types";
import { canonicalSymbol } from "./symbols";

/* Bir ADS kaç adi pay? Kotasyon ve oran farklı kaynaklar. Oran yalnız
   hakkı tanımlar, güncel fiyat veya ihraç edilmiş pay adedi içermez.
   TSM 20-F https://www.sec.gov/Archives/edgar/data/1046179/000162828026025362/exhibit21.htm
   SKHY 424B4 https://www.sec.gov/Archives/edgar/data/2120882/000119312526299963/d32785d424b4.htm */
const ADS = new Map([
  ["TSM", { shares: 5, currency: "TWD", country: "TW" }],
  ["SKHY", { shares: 0.1, currency: "KRW", country: "KR" }],
]);

export function ordinarySharesPerAds(symbol: string): number | null {
  return ADS.get(canonicalSymbol(symbol))?.shares ?? null;
}

export const KNOWN_ADS_SYMBOLS = [...ADS.keys()];
export const DEPOSITARY_NAME = "(^|[^A-Z])(ADR|ADS|AMERICAN DEPOSITARY|AMERICAN DEPOSITORY)([^A-Z]|$)";
const depositaryName = new RegExp(DEPOSITARY_NAME, "i");
// Günlük ve haber nöbetleri profilleri sırayla tazeler. Gerçek yenileme
// 60 günü aştıysa eski pay adedi veya piyasa değeri kullanılmaz.
export const PROFILE_CAP_DAYS = 60;
export function currentProfileDate(stamp: Date | string, now = Date.now()): boolean {
  const at = new Date(stamp).getTime();
  return Number.isFinite(at) && at <= now && now - at <= PROFILE_CAP_DAYS * 86_400_000;
}

export function positiveNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

/** Finnhub profile2 iki alanı da milyon cinsinden verir. Çarpan para
 * dönüşümü yapmaz ve negatif, taşmış ya da boş değer saklanmaz. */
export function profileUnits(millions: unknown): number | null {
  const value = positiveNumber(millions);
  return value === null ? null : positiveNumber(value * 1_000_000);
}

/** Eksik ya da başka borsaya ait profil istenen sembole yazılmaz. */
export function matchesProfileTicker(symbol: string, ticker: unknown): boolean {
  return typeof ticker === "string" && ticker.trim() !== "" &&
    canonicalSymbol(ticker) === canonicalSymbol(symbol);
}

export type CapInputs = { marketCap: number | null; shareOutstanding: number | null };
type Profile = CapInputs & {
  symbol: string;
  country: string | null;
  currency: string | null;
  name: string;
};

/** Ham profil → USD kotasyonla çarpılabilecek eşdeğer adet ve kullanılabilir
 * USD yedeği. Bu dönüşüm yalnız profil sınırında, bir kez uygulanır.
 * Eski sembol tohumunda para USD varsayılıyordu. Ülkesi kayıp kayıt, tek
 * başına USD alanıyla adi ABD payı olduğunu ispatlamaz. */
export function usdMarketCapInputs(profile: Profile): CapInputs & { currency: string | null } {
  const ads = ADS.get(canonicalSymbol(profile.symbol));
  const currency = profile.currency?.trim().toUpperCase() || null;
  const country = profile.country?.trim().toUpperCase();
  const shares = positiveNumber(profile.shareOutstanding);
  const unknown = { marketCap: null, shareOutstanding: null };
  if (ads) {
    // Yerel para ve ülke bu şirketin adi pay profiliyle uyuşmalı.
    // Örn. USD yazan eski TSM satırında adedin ADS mi adi pay mı
    // olduğunu kanıtlayamayız. Yerel piyasa değeri asla USD yedeği değil.
    if (currency !== ads.currency || country !== ads.country) return { ...unknown, currency: null };
    return {
      currency,
      marketCap: null,
      shareOutstanding: shares === null ? null : positiveNumber(shares / ads.shares),
    };
  }
  if (currency !== "USD") return { ...unknown, currency };
  if (country !== "US" || depositaryName.test(profile.name)) return { ...unknown, currency: null };
  return { currency, marketCap: positiveNumber(profile.marketCap), shareOutstanding: shares };
}

/** Yalnız doğrulanmış USD girdiyle çalışır. Mertebe denetiminin
 * gerekçesi ve BRK.B örneği lib/data.ts → liveMarketCap üzerinde. */
export function capFromUsdInputs(meta: CapInputs | null | undefined, price: number | null | undefined): number | null {
  if (!meta) return null;
  const stored = positiveNumber(meta.marketCap);
  const shares = positiveNumber(meta.shareOutstanding);
  const usd = positiveNumber(price);
  if (!shares || !usd) return stored;
  const live = positiveNumber(shares * usd);
  if (!live) return null;
  if (stored && Math.max(live / stored, stored / live) > 10) return stored;
  return live;
}

/** Son bilinen fiyat kendi tarihiyle okunabilir. Bugünkü pay adedi,
 * F/K veya seans sıralamasıyla ancak aynı seansın taze işlemi birleşir. */
export function sessionPrice(quote: Quote | undefined | null, status: MarketStatus, stale = false): number | null {
  if (stale || !quote?.tradedAt || quote.tradedAt.getTime() > Date.now() || !isSessionTrade(quote.tradedAt, status)) return null;
  return positiveNumber(quote.price);
}

/** Şirket dizinindeki kapak, sektör payları ve satırlar tek bir fiyat
 * paketini okur. Taban değer de yalnız doğrulanmış USD girdilerinden gelir.
 * Başka sembolün, başka günün veya gecikmiş paketin fiyatı tabanı ezemez. */
export function directoryValuations<T extends CapInputs & { symbol: string; storedMarketCap: number | null }>(
  companies: readonly T[],
  quotes: Readonly<Record<string, Quote>>,
  status: MarketStatus,
  stale: boolean,
): T[] {
  return companies.map(row => {
    const quote = quotes[row.symbol];
    const price = quote?.symbol === row.symbol ? sessionPrice(quote, status, stale) : null;
    if (price === null) return row;
    const marketCap = capFromUsdInputs({
      marketCap: row.storedMarketCap,
      shareOutstanding: row.shareOutstanding,
    }, price);
    return { ...row, marketCap };
  });
}
