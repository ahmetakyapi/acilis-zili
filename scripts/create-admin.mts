import { config } from "dotenv";

config({ path: ".env.local" });

/**
 * SAHİBİN HESABINI AÇAR — yönetici rolüyle (4 Aralık 2026).
 *
 *   OWNER_USERNAME=… OWNER_EMAIL=… OWNER_RESET_FILE=/yol/dosya npx tsx scripts/create-admin.mts
 *
 * NEDEN. Ana veritabanı boş bir yerel Postgres'e taşındı (Neon kotası;
 * docs/deploy-vps.md → "Veritabanı: VPS Postgres + Neon Yedek"); üyeler 1
 * Ocak 2027 birleştirmesine dek yok. Sahip yeniden kayıt olmak yerine
 * hesabının açılmasını istedi. Sunucuda Database iş akışı → create-admin
 * çağırır; ad ve adres GitHub SECRET'larından gelir (depo ve Actions
 * günlükleri herkese açık), argv'den değil ortamdan okunur.
 *
 * NASIL. Kayıt eyleminin AYNI deyimi (`createAccountSql`, lib/account-create.ts:
 * kullanıcı + varsayılan takip listesi tek ifadede), aynı normalizasyon
 * (`normalizeUsername`, küçük harf e-posta) ve aynı özet (bcrypt, maliyet 12).
 * Parola `randomBytes(32)` — HİÇBİR YERE yazılmaz, basılmaz; kimse bilmez.
 * Sahip parolasını "Şifremi Unuttum" ile kendisi belirler. E-posta anahtarı
 * yoksa o akış sayfada basılmıyor (`emailConfigured`); o durumda sitenin kendi
 * sıfırlama mekanizmasıyla (`issueResetToken`: tek kullanımlık, 30 dk,
 * tabloda yalnız SHA-256 özeti) bir bağlantı üretilip YALNIZ
 * `OWNER_RESET_FILE` dosyasına (0600) yazılır; günlüğe yazılmaz.
 *
 * Hesap varsa (ad ya da adres) DOKUNULMAZ, kod 3 ile çıkar.
 */

import { randomBytes } from "node:crypto";
import { writeFileSync, chmodSync } from "node:fs";

const rawUsername = process.env.OWNER_USERNAME ?? "";
const rawEmail = process.env.OWNER_EMAIL ?? "";
const resetFile = process.env.OWNER_RESET_FILE ?? "";
const alwaysLink = process.env.OWNER_RESET_LINK === "1";

const { normalizeUsername } = await import("../lib/utils");
const username = normalizeUsername(rawUsername);
const email = rawEmail.trim().toLowerCase();
/* Kayıt formunun kuralları (app/actions/auth.ts → usernameSchema, signUpSchema). */
if (!/^[a-z0-9_]{3,20}$/.test(username)) {
  console.error("OWNER_USERNAME geçersiz (3-20, a-z 0-9 _)");
  process.exit(1);
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
  console.error("OWNER_EMAIL geçersiz");
  process.exit(1);
}

const { db } = await import("../lib/db");
const { users } = await import("../lib/schema");
const { eq, or } = await import("drizzle-orm");
const { hash } = await import("bcryptjs");
const { createAccountSql, PASSWORD_HASH_COST } = await import("../lib/account-create");

/* YALNIZ BAĞLANTI (`OWNER_RESET_ONLY=1`, iş akışı → owner-reset-link): hesap
   açılmış ama 30 dakikalık bağlantı kaçırılmışsa yenisi. Yalnız ad VE
   adres aynı yönetici hesabı için. */
const resetOnly = process.env.OWNER_RESET_ONLY === "1";
const existing = await db
  .select({ id: users.id, username: users.username, email: users.email, role: users.role })
  .from(users)
  .where(or(eq(users.username, username), eq(users.email, email)))
  .limit(2);
let userId = "";
if (resetOnly) {
  const owner = existing.find((row) => row.username === username && row.email === email && row.role === "admin");
  if (!owner) {
    console.error("Bu ad ve adresle yönetici hesabı yok; önce create-admin.");
    process.exit(3);
  }
  userId = owner.id;
} else {
  if (existing.length > 0) {
    console.error("Bu kullanıcı adı ya da e-posta ile bir hesap zaten var; dokunulmadı. Yönetici yapmak için: promote-admin.");
    process.exit(3);
  }
  const passwordHash = await hash(randomBytes(32).toString("base64url"), PASSWORD_HASH_COST);
  const created = await db.execute(createAccountSql({ username, email, passwordHash, locale: "tr", role: "admin" }));
  userId = String((created.rows[0] as { id?: unknown } | undefined)?.id ?? "");
  if (!userId) {
    console.error("Hesap yazılamadı");
    process.exit(1);
  }
  console.log(`Hesap açıldı: ${username} (yönetici). Parola rastgele ve hiçbir yerde kayıtlı değil.`);
}

const { emailConfigured } = await import("../lib/email");
if (emailConfigured() && !alwaysLink && !resetOnly) {
  console.log('Parola: sitede "Şifremi Unuttum" → bu e-posta adresine bağlantı gider (e-posta anahtarı tanımlı).');
  process.exit(0);
}
if (!emailConfigured()) {
  console.log('UYARI: e-posta anahtarı yok — "Şifremi Unuttum" sayfada basılmıyor. Tek kullanımlık bağlantı üretiliyor.');
}
if (!resetFile) {
  console.error("OWNER_RESET_FILE verilmedi; bağlantı üretilmedi. Hesap açık, parola bilinmiyor: e-posta anahtarı tanımlanınca Şifremi Unuttum.");
  process.exit(0);
}
const { issueResetToken } = await import("../lib/password-reset");
const { SITE_URL } = await import("../lib/site");
const token = await issueResetToken(userId);
if (!token) {
  console.error("Sıfırlama bağlantısı yazılamadı");
  process.exit(1);
}
writeFileSync(
  resetFile,
  `Tek kullanımlık parola belirleme bağlantısı (30 dakika geçerli, bir kez kullanılır):\n${SITE_URL}/sifre-sifirla?anahtar=${token}\n`,
  { mode: 0o600 },
);
chmodSync(resetFile, 0o600);
console.log(`Bağlantı yalnız sunucudaki dosyaya yazıldı (0600): ${resetFile} — 30 dakika geçerli. Okuyup sil.`);
process.exit(0);
