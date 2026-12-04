/**
 * SÜRÜCÜ SEÇİMİ VE SQL SINIFLAMASI — saf, test edilir (4 Aralık 2026).
 *
 * OLAY VE KARAR. 4 Aralık'ta Neon'un ücretsiz planında aylık ağ aktarımı
 * (egress, 5 GB) doldu; her istek HTTP 402 döndü ve 1 Ocak 2027'deki
 * sıfırlanmaya dek Neon'dan veri OKUMAK imkânsız. Sahibin onayladığı karar:
 * ana veritabanı VPS'te yerel Postgres, Neon günde bir kez yedek hedefi
 * (docs/deploy-vps.md → "Veritabanı: VPS Postgres + Neon Yedek"). Kod iki
 * sürücüyü de taşır ki arıza günü elle Neon'a dönmek yalnız bir ortam
 * değişkeni olsun (`deploy/db-switch.sh neon`).
 *
 * SEÇİM ADRESTEN. `DATABASE_URL`'in ana bilgisayarı `*.neon.tech` ise Neon'un
 * HTTP sürücüsü (eski yol, değişmedi), değilse node-postgres havuzu. Ayrı
 * bir `DB_DRIVER` bayrağı yok: adres ile sürücü birbirinden ayrı düşemesin
 * (Neon adresine TCP ile de bağlanılabilir ama HTTP yolu kesici ve sayaçla
 * ölçülüp test edilmiş yol).
 */

export type DbDriver = "neon-http" | "pg";

/** Adresin sürücüsü. Çözümlenemeyen adres `pg` sayılır (bağlanırken kendi hatasını verir). */
export function driverFor(url: string): DbDriver {
  try {
    const host = new URL(url).hostname.toLowerCase();
    /* `*.mockdb.test`: ölçüm aracının sahte Neon'u (.claude/skills/olcum →
       sahte-saglayici.cjs, HTTP gövdesini yanıtlar). `.test` gerçek ağda
       çözülmez; araç bu yolla HTTP sürücüsünde kalır. */
    if (host === "neon.tech" || host.endsWith(".neon.tech") || host.endsWith(".mockdb.test")) return "neon-http";
    return "pg";
  } catch {
    return "pg";
  }
}

function envInt(env: Record<string, string | undefined>, name: string, fallback: number, max: number): number {
  const value = Number(env[name]);
  return Number.isInteger(value) && value > 0 ? Math.min(value, max) : fallback;
}

/**
 * HAVUZ AYARI. Küçük, çünkü aynı sunucuda aynı anda İKİ uygulama süreci
 * yaşar (mavi-yeşil geçişte eski ve yeni örnek birkaç saniye birlikte) ve
 * tohumlama/migration betikleri de bağlanır; sunucunun `max_connections`ı
 * deploy/postgres-setup.sh'ta 40. Süreç başına 6 bağlantı × 2 süreç + betikler
 * tavanın yarısında kalır. Next'in sayfa ve `/api` çalışma zamanları aynı
 * süreçte TEK havuzu paylaşır (`globalThis`, lib/db.ts).
 *
 * `statement_timeout` sunucu tarafında deyimi keser (25 sn — HTTP yolundaki
 * `DB_TIMEOUT_MS` ile aynı gerekçe: tasarım sorgunun hızlı DÜŞTÜĞÜNÜ
 * varsayıyor; tohumlama ve cron'un toplu yazımları da bu sınırın altında).
 * `connectionTimeoutMillis` havuzdan bağlantı beklemeyi sınırlar: Postgres
 * kapalıyken istek 5 sn'de düşer, kesici açılır. Boştaki bağlantı 30 sn'de
 * kapanır (bellek: her Postgres bağlantısı ayrı bir süreç).
 */
export function poolSettings(env: Record<string, string | undefined> = process.env) {
  return {
    max: envInt(env, "DB_POOL_MAX", 6, 20),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: envInt(env, "DB_STATEMENT_TIMEOUT_MS", 25_000, 600_000),
    application_name: "acilis-zili",
  };
}

/**
 * YAZMA DEYİMİ Mİ — salt okunur kip (`DB_READ_ONLY=1`) için. Bilerek geniş:
 * kaçan bir yazma salt okunur Neon kopyasını değiştirebilirdi, fazladan
 * reddedilen bir okuma yalnız "veri yok" demek. Deyimin başı (DML/DDL),
 * gövdenin herhangi bir yerindeki `insert into` / `delete from` (kayıt
 * eylemindeki CTE gibi), `update <tablo> set` ve satır kilidi
 * (`for update`: yalnız yazma akışlarında kullanılıyor). Parametre değerleri
 * metinde yok, yani kullanıcı metninde geçen "insert into" yanlış alarm
 * vermez. `begin`/`commit`/`rollback` yazma değil.
 */
export function isWriteSql(text: unknown): boolean {
  if (typeof text !== "string") return false;
  if (/^\s*(?:insert|update|delete|merge|create|drop|alter|truncate|grant|revoke|lock|copy|vacuum|reindex|cluster|comment|refresh)\b/i.test(text)) return true;
  if (/\b(?:insert\s+into|delete\s+from)\b/i.test(text)) return true;
  if (/\bupdate\s+(?:"[^"]+"|[A-Za-z_][A-Za-z0-9_.]*)\s+set\b/i.test(text)) return true;
  if (/\bfor\s+(?:no\s+key\s+)?update\b/i.test(text)) return true;
  return /\b(?:nextval|setval|pg_advisory_xact_lock|pg_advisory_lock)\s*\(/i.test(text);
}

/** Neon HTTP isteğinin gövdesindeki deyimler: `{"query": …}` ya da toplu `{"queries": [{"query": …}]}`. */
export function neonBodySql(body: unknown): string[] {
  if (typeof body !== "string" || body.length === 0) return [];
  try {
    const parsed = JSON.parse(body) as { query?: unknown; queries?: { query?: unknown }[] };
    if (typeof parsed.query === "string") return [parsed.query];
    if (Array.isArray(parsed.queries)) return parsed.queries.map((q) => q?.query).filter((q): q is string => typeof q === "string");
  } catch {
    /* Gövde JSON değilse deyim yok sayılır; yazma tespiti `writtenTables`in düz kalıbına düşer. */
  }
  return [];
}

/** `DB_READ_ONLY` açık mı (1/true/yes). */
export function readOnlyMode(env: Record<string, string | undefined> = process.env): boolean {
  return /^(1|true|yes|on)$/i.test((env.DB_READ_ONLY ?? "").trim());
}
