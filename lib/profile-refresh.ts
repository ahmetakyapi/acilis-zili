import { indexMemberOf } from "../db/seed/indices";
import { currentProfileDate, ordinarySharesPerAds, positiveNumber, usdMarketCapInputs } from "./market-cap";
import { PROVIDER_TIMEOUT_MS, withTimeout } from "./providers/timeout";
import type { CompanyProfile, ProviderResult } from "./providers/types";
import { providerSaving } from "./providers/usage";

type ProfileRow = Pick<CompanyProfile, "symbol" | "country" | "currency" | "marketCap" | "shareOutstanding">;
const DAY = 86_400_000;

/* Birimi eksik eski kayıt, "USD" varsayımıyla kurtarılmaz. Bilinen ADS
   için ülke, para ve adi pay adedi üçü birlikte gereklidir. Diğer yabancı
   şirketlerin yerel profili de saklanabilir, USD hesabı ayrıca doğrulanır. */
export function usableProfile(row: ProfileRow): boolean {
  if (!row.country?.trim() || !row.currency?.trim()) return false;
  if (ordinarySharesPerAds(row.symbol) !== null) {
    return usdMarketCapInputs({ ...row, name: "" }).shareOutstanding !== null;
  }
  return positiveNumber(row.shareOutstanding) !== null || positiveNumber(row.marketCap) !== null;
}

/* Tek VPS sürecinde son başarısız denemeyi geçici olarak hatırla.
   updatedAt yalnız gerçek profilin tarihidir. Süreç yeniden başlarsa
   en kötü durumda erken bir yeniden deneme olur. Süresi dolan tekrarlar
   sıra başında birikse de her turda yeni adaylara yer ayır. */
const retryAt = new Map<string, number>();

export function profileQueue(
  rows: readonly (ProfileRow & { updatedAt: Date })[],
  limit: number,
  now = Date.now(),
  retries: ReadonlyMap<string, number> = retryAt,
): string[] {
  const candidates = rows.flatMap((row) => {
    const retry = retries.get(row.symbol);
    if (retry !== undefined && retry > now) return [];
    const age = row.updatedAt.getTime();
    const incomplete = !usableProfile(row);
    const priority = incomplete && ordinarySharesPerAds(row.symbol) !== null ? 0
      : (incomplete || !currentProfileDate(row.updatedAt, now)) && indexMemberOf(row.symbol) ? 1 : 2;
    return [{ symbol: row.symbol, age, priority, retry }];
  }).sort((a, b) => a.priority - b.priority || a.age - b.age || a.symbol.localeCompare(b.symbol));

  const fresh = candidates.filter((c) => c.retry === undefined);
  const due = candidates.filter((c) => c.retry !== undefined).sort((a, b) => a.retry! - b.retry!);
  const reserve = Math.min(due.length, Math.floor(limit / 4));
  const count = Math.min(fresh.length, limit - reserve);
  return [...fresh.slice(0, count), ...due.slice(0, limit - count)].map((c) => c.symbol);
}

export async function refreshProfiles(
  symbols: readonly string[],
  deadline: number,
  refresh: (symbol: string) => Promise<ProviderResult<CompanyProfile>>,
  options: { paceMs?: number; retries?: Map<string, number>; now?: () => number } = {},
) {
  const { paceMs = 0, retries = retryAt, now = Date.now } = options;
  const targets = [...new Set(symbols)];
  let written = 0;
  let attempted = 0;
  let next = 0;
  for (const symbol of targets) {
    if ((retries.get(symbol) ?? 0) > now()) continue;
    // Son isteğin gövdesi için de pay bırak. 429 sonrasında yeni çağrı yok.
    if (Math.max(next, now()) + PROVIDER_TIMEOUT_MS >= deadline || providerSaving("finnhub")) break;
    if (next > now()) await new Promise((resolve) => setTimeout(resolve, next - now()));
    if (now() + PROVIDER_TIMEOUT_MS >= deadline || providerSaving("finnhub")) break;
    next = now() + paceMs;
    attempted++;
    const result = await withTimeout(refresh(symbol), deadline - now()).catch(() => null);
    if (!result) break;
    if (!result.ok && (result.reason === "rate-limited" || result.reason === "missing-key")) break;
    if (result.ok && result.source === "finnhub" && !result.stale && result.data.symbol === symbol &&
        currentProfileDate(result.fetchedAt, now()) && usableProfile(result.data)) {
      retries.delete(symbol);
      written++;
    } else {
      const missing = !result.ok && (result.reason === "not-found" || result.reason === "empty");
      retries.set(symbol, now() + (missing ? 7 * DAY : DAY / 4));
    }
  }
  return { written, attempted, skipped: targets.length - attempted };
}
