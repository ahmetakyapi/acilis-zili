/**
 * KAPALI UÇLU FON, ADINDAN (25 Aralık 2026). Takvim sağlayıcısı bunları da
 * bilanço açıklayan şirket diye veriyor; şirketi az günde değerleriyle başa
 * geçiyorlardı (21 Aralık: HTD, PDT, DPG). Liste onları tutar ama şirketlerin
 * ARKASINA alır. Tek başına "Trust" sayılmaz: gayrimenkul ortaklığı ve banka
 * adında da geçiyor (Northern Trust).
 */
const FUND = /\bfunds?\b|\bmunicipal\b|\b(rate|income|dividend|yield) trust\b/i;

export function isFundName(name: string | null | undefined): boolean {
  return Boolean(name && FUND.test(name));
}

/** Şirket önce, sonra piyasa değeri, eşitlikte sembol: gün listelerinin ortak sırası. */
export function byDayRank(
  a: { symbol: string; marketCap: number | null; name?: string | null },
  b: { symbol: string; marketCap: number | null; name?: string | null },
): number {
  return (
    Number(isFundName(a.name)) - Number(isFundName(b.name)) ||
    (b.marketCap ?? -1) - (a.marketCap ?? -1) ||
    a.symbol.localeCompare(b.symbol)
  );
}
