/**
 * VERİTABANI HATASININ SINIFI — saf, test edilir (4 Aralık 2026).
 *
 * OLAY: 4 Aralık 09:40 UTC'de Neon her isteğe `HTTP 402 — "Your account or
 * project has exceeded the quota"` döndü; `/api/health` 503 verdi ama
 * nedenini söyleyemiyordu ("error"), cron uçları beş dakikada bir aynı
 * hatayı günlüğe yazıyordu. Bu modül hatanın NE OLDUĞUNU söyler ki üç yer
 * ona göre davransın: sağlık ucu nedeni yazar (`reason: "quota"`), kesici
 * (lib/db-breaker.ts) sorguları bir süre hiç göndermez, okuma yolları boş ya
 * da eski önbellekle düşer (lib/shared-memo.ts) ve günlük sessiz kalır.
 *
 * SINIFLAR
 *   quota       Neon 402 (aylık işlem kotası / proje sınırı). Kendiliğinden
 *               dakikalar içinde düzelmez: ay başı sıfırlanması ya da plan.
 *   timeout     Süre sınırı (lib/db.ts → DB_TIMEOUT_MS) ya da iptal.
 *   connection  Ağ hatası, DNS, Neon 5xx (uyanamayan işlem birimi, bölgesel
 *               arıza) — geçici sayılır.
 *   error       Geri kalanı: sözdizimi, olmayan tablo (migration bekliyor),
 *               kısıt ihlali. Veritabanı AYAKTA; kesici açılmaz.
 *
 * Neon'un HTTP sürücüsü 400 dışındaki yanıtı `Server error (HTTP status
 * 402): <gövde>` metniyle, ağ hatasını `Error connecting to database: …`
 * metniyle (ve `sourceError`) fırlatıyor (node_modules/@neondatabase/
 * serverless/index.mjs); Drizzle onu `cause`a sarıyor. Sınıflama bu yüzden
 * zinciri (cause, sourceError) gezer ve iletiye bakar.
 */

export type DbFailureKind = "quota" | "timeout" | "connection" | "error";

/** Kesici açıkken sorgu hiç gönderilmeden fırlatılan hata (lib/db.ts). */
export class DbUnavailableError extends Error {
  readonly kind: Exclude<DbFailureKind, "error">;
  constructor(kind: Exclude<DbFailureKind, "error">) {
    super(`db-unavailable:${kind}`);
    this.name = "DbUnavailableError";
    this.kind = kind;
  }
}

/** HTTP durum kodunun sınıfı — kesici yanıtı buradan okur. `null` = sağlıklı yanıt (400 dahil: sorgu hatası, veritabanı ayakta). */
export function classifyDbStatus(status: number): Exclude<DbFailureKind, "error"> | null {
  if (status === 402) return "quota";
  if (status === 408 || status === 504) return "timeout";
  if (status >= 500) return "connection";
  return null;
}

const QUOTA = /HTTP status 402|exceeded the .{0,40}quota|quota exceeded/i;
const TIMEOUT = /TimeoutError|AbortError|operation was aborted|timed out|statement timeout/i;
const CONNECTION =
  /Error connecting to database|fetch failed|ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|socket hang up|HTTP status 5\d\d/i;

function chain(error: unknown): unknown[] {
  const seen: unknown[] = [];
  let current: unknown = error;
  while (current && seen.length < 6 && !seen.includes(current)) {
    seen.push(current);
    const next = current as { cause?: unknown; sourceError?: unknown };
    current = next.sourceError ?? next.cause;
  }
  return seen;
}

/** Hatanın sınıfı; hata değilse `null`. */
export function classifyDbError(error: unknown): DbFailureKind | null {
  if (error == null) return null;
  const links = chain(error);
  for (const link of links) {
    if (link instanceof DbUnavailableError) return link.kind;
    const marker = /db-unavailable:(quota|timeout|connection)/.exec(String((link as Error)?.message ?? link));
    if (marker) return marker[1] as DbFailureKind;
  }
  const text = links
    .map((link) => (link instanceof Error ? `${link.name} ${link.message}` : String(link)))
    .join(" | ");
  if (QUOTA.test(text)) return "quota";
  if (TIMEOUT.test(text)) return "timeout";
  if (CONNECTION.test(text)) return "connection";
  return "error";
}

/** Veritabanına ULAŞILAMIYOR mu (kota, süre, bağlantı) — sorgu hatası değil. */
export function isDbUnavailable(error: unknown): boolean {
  const kind = classifyDbError(error);
  return kind === "quota" || kind === "timeout" || kind === "connection";
}
