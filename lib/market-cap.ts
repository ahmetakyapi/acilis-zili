import { isSessionTrade, type MarketStatus } from "./market-hours";
import type { Quote } from "./providers/types";
import { listingOf, matchesListingCode, outstandingShares } from "./listing";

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

/** Yanıt sorulan sembole mi ait? Ana kotasyon ve pay sınıfı kodları yalnız
 * `lib/listing.ts` eşlemesiyle kabul edilir. */
export const matchesProfileTicker = matchesListingCode;

/**
 * Yabancı satırda saklı piyasa değeri bu andan beri dolar. Önceki yazıcı ana
 * borsanın parasını yazabiliyordu; kod denetimi 13 Aralık'ta geldi, dolara
 * çeviri 24 Aralık 2026'da. Bu tarihten 60 gün sonra eski satır zaten elenir.
 */
export const FOREIGN_CAP_USD_SINCE = "2026-12-13T00:00:00Z";
export function foreignCapInUsd(stamp: Date | string): boolean {
  return new Date(stamp).getTime() >= Date.parse(FOREIGN_CAP_USD_SINCE);
}

export type CapInputs = {
  marketCap: number | null;
  shareOutstanding: number | null;
  /** Pay adedinin ABD birimi olduğu belgeyle kanıtlanmadı (eşlemede olmayan
   * yabancı şirket). Adet ancak saklı dolar değeriyle uyuşursa kullanılır. */
  unitUnproven?: boolean;
};
type Profile = CapInputs & {
  symbol: string;
  country: string | null;
  currency: string | null;
  name: string;
};

/** Profil → USD kotasyonla çarpılabilecek eşdeğer adet ve dolar yedeği. Dönüşüm
 * yalnız burada, bir kez uygulanır. `currency` RAPORLAMA parasıdır, tutarların
 * etiketi içindir; saklı piyasa değeri her zaman dolardır (`getProfile`).
 * Ülkesi kayıp kayıt (eski sembol tohumu) tek başına USD alanıyla adi ABD
 * payı olduğunu ispatlamaz. */
export function usdMarketCapInputs(profile: Profile, now = Date.now()): CapInputs & { currency: string | null } {
  const listing = listingOf(profile.symbol);
  const currency = profile.currency?.trim().toUpperCase() || null;
  const country = profile.country?.trim().toUpperCase() || null;
  const marketCap = positiveNumber(profile.marketCap);
  const shares = positiveNumber(profile.shareOutstanding);
  const unknown = { marketCap: null, shareOutstanding: null };
  if (listing) {
    // Satır bu şirketin profiliyle uyuşmalı: USD yazan eski TSM satırında
    // adedin ADS mi adi pay mı olduğunu kanıtlayamayız. Para birimi belgeli.
    if (currency !== listing.currency || country !== listing.country) return { ...unknown, currency: listing.currency };
    const ordinary = listing.outstanding ? outstandingShares(listing, now) : shares;
    return {
      currency,
      marketCap,
      shareOutstanding: ordinary === null ? null : positiveNumber(ordinary / listing.perUnit),
    };
  }
  if (!country || !currency) return { ...unknown, currency: country ? currency : null };
  if (country === "US") {
    if (currency !== "USD") return { ...unknown, currency };
    if (depositaryName.test(profile.name)) return { ...unknown, currency: null };
    return { currency, marketCap, shareOutstanding: shares };
  }
  return { currency, marketCap, shareOutstanding: shares, unitUnproven: true };
}

/** Birimi kanıtlanmamış adet, saklı dolar değeriyle 1,5 kat içinde uyuşmazsa
 * düşer: sekiz paylık ADS'de fark sekiz kattır, iki aylık fiyat oynaması değil. */
export function proveUnits<T extends CapInputs>(meta: T, price: number | null | undefined): T {
  if (!meta.unitUnproven) return meta;
  const stored = positiveNumber(meta.marketCap);
  const live = positiveNumber((positiveNumber(meta.shareOutstanding) ?? 0) * (positiveNumber(price) ?? 0));
  const proven = stored !== null && live !== null && Math.max(live / stored, stored / live) <= 1.5;
  return { ...meta, unitUnproven: false, shareOutstanding: proven ? meta.shareOutstanding : null };
}

/** Yalnız doğrulanmış USD girdiyle çalışır. Mertebe denetiminin
 * gerekçesi ve BRK.B örneği lib/data.ts → liveMarketCap üzerinde. */
export function capFromUsdInputs(meta: CapInputs | null | undefined, price: number | null | undefined): number | null {
  if (!meta) return null;
  if (meta.unitUnproven) return capFromUsdInputs(proveUnits(meta, price), price);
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
