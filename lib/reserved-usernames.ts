/**
 * Kayıtta verilmeyen adlar (25 Aralık) — profil adresi (`/uye/<ad>`) ve
 * yayımlanan üye yazısı bu adı imza olarak basıyor; siteyi ya da yönetimi
 * temsil ediyormuş gibi duran ad verilmez. Yalnız YENİ kayıtta: mevcut
 * hesaplara dokunmaz. Alt çizgi ve sondaki rakam atılarak bakılır.
 */
const RESERVED = new Set([
  "admin", "administrator", "moderator", "yonetim", "yonetici", "editor", "destek", "support",
  "yardim", "help", "resmi", "official", "sistem", "system", "root", "guvenlik", "security",
  "acilis", "zil", "aciliszili", "zilraporu", "claude", "anthropic",
]);

export function isReservedUsername(username: string): boolean {
  return RESERVED.has(username.replace(/_/g, "").replace(/\d+$/, ""));
}
