/**
 * Olmayan hisse kararı (19 Aralık 2026). Tanınmayan bir sembolün sayfası ancak
 * İKİ kaynak da "yok" dediğinde 404 olur: profil `not-found` ve fiyat
 * `not-found` ya da `empty` (fiyatı 0 dönen yedek kaynak). Kota, ağ ya da
 * üst kaynak hatası 404'e çevrilmez: geçerli bir hisse kotalı bir günde
 * dizinden düşmesin (gerekçe app/(app)/hisse/[symbol]/not-found.tsx).
 */
type Outcome = { ok: true } | { ok: false; reason: string };

export function isMissingSymbol(profile: Outcome, quote: Outcome): boolean {
  if (profile.ok || profile.reason !== "not-found") return false;
  return !quote.ok && (quote.reason === "not-found" || quote.reason === "empty");
}
