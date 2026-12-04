import { classifyDbStatus, classifyDbError, type DbFailureKind } from "./db-errors";

/**
 * VERİTABANI GÖZCÜSÜ — kesici + sorgu sayacı (4 Aralık 2026).
 *
 * Her Neon isteği `lib/db.ts`teki `fetchFunction`dan geçiyor; bu modül orada
 * üç şey tutar, hepsi süreç belleğinde (`globalThis`: Turbopack sayfayı ve
 * `/api` uçlarını iki ayrı çalışma zamanında yüklüyor, modül düzeyindeki
 * değişken ikiye bölünürdü — gerekçe lib/stock-question.ts):
 *
 * 1. KESİCİ. Neon 402 (kota) ya da bağlantı/süre hatası verince sorgular bir
 *    süre HİÇ GÖNDERİLMEZ (`DbUnavailableError`, anında). Kota bitince her
 *    sayfa çizimi 10-20 sorguyu tek tek 402'ye çarptırıyor, her biri bir
 *    gidiş-dönüş bekliyor ve günlüğe satır yazıyordu; cron uçları beş
 *    dakikada bir aynı hatayı basıyordu. Süreler: kota 10 dk (402 işlem
 *    birimini uyandırmaz, yoklaması ucuz; kota dakikalar içinde dönmez),
 *    bağlantı/süre 30 sn (geçici arıza, çabuk yeniden dene). Sorgu hatası
 *    (400: sözdizimi, olmayan tablo) kesiciyi AÇMAZ — veritabanı ayakta.
 *    Durum değişince ve açık kaldıkça SAATTE BİR günlük satırı.
 *
 * 2. SAYAÇ. Saat başına sorgu (HTTP isteği; toplu istek bir sayılır) ve
 *    UYANMA tahmini: önceki sorgudan ≥ 5 dk sonra gelen sorgu Neon'un uyuyan
 *    işlem birimini uyandırır (ücretsiz planda "scale to zero" 5 dk boşta).
 *    `awakeMinutes`: her sorgu işlem birimini 5 dk daha ayakta tutar; iki
 *    sorgu arası min(aralık, 5 dk) toplanır — Neon'un işlem süresi ölçüsünün
 *    yaklaşığı. `/api/health` → `usage.db`.
 *
 * 3. UYARI EŞİĞİ. Saatlik sorgu `DB_QUERY_WARN_PER_HOUR`ı (varsayılan 600)
 *    ya da son 24 saatin uyanma sayısı `DB_WAKE_WARN_PER_DAY`ı (varsayılan
 *    48) aşınca günlüğe (`console.warn` → journald) saatte/günde BİR satır.
 *    Ölçü: 4 Aralık olayında alarm taraması tek başına günde 288 uyanma
 *    fırsatı yaratıyor ve işlem birimini hiç uyutmuyordu (24 sa × 60 dk).
 */

export const IDLE_SUSPEND_MS = 5 * 60_000;
const HOUR_MS = 3_600_000;
const HOURS_KEPT = 24;
const BLOCK_MS: Record<Exclude<DbFailureKind, "error">, number> = {
  quota: 10 * 60_000,
  timeout: 30_000,
  connection: 30_000,
};
const LOG_EVERY_MS = HOUR_MS;

type Bucket = { hour: number; queries: number; wakes: number; awakeMs: number; failures: number };

type MonitorState = {
  since: number;
  total: number;
  lastQueryAt: number | null;
  lastOkAt: number | null;
  lastFailure: { kind: Exclude<DbFailureKind, "error">; at: number } | null;
  blockedUntil: number;
  lastBlockLogAt: number;
  buckets: Bucket[];
  warnedHour: number | null;
  warnedDay: number | null;
};

const shared = globalThis as typeof globalThis & { __azDbMonitor?: MonitorState; __azDbDriver?: "neon-http" | "pg" };

/** Etkin sürücü (lib/db.ts bağlanınca yazar) — `usage.db.driver` ve günlük satırı için. */
export function noteDbDriver(driver: "neon-http" | "pg"): void {
  shared.__azDbDriver = driver;
}

function state(now: number = Date.now()): MonitorState {
  shared.__azDbMonitor ??= {
    since: now,
    total: 0,
    lastQueryAt: null,
    lastOkAt: null,
    lastFailure: null,
    blockedUntil: 0,
    lastBlockLogAt: 0,
    buckets: [],
    warnedHour: null,
    warnedDay: null,
  };
  return shared.__azDbMonitor;
}

/** Testler için: durumu sıfırlar. */
export function resetDbMonitor(now: number = Date.now()): void {
  shared.__azDbMonitor = undefined;
  state(now);
}

function bucketOf(s: MonitorState, now: number): Bucket {
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  let bucket = s.buckets.at(-1);
  if (!bucket || bucket.hour !== hour) {
    bucket = { hour, queries: 0, wakes: 0, awakeMs: 0, failures: 0 };
    s.buckets.push(bucket);
    while (s.buckets.length > HOURS_KEPT) s.buckets.shift();
  }
  return bucket;
}

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/* ---- Kesici ---- */

/** Kesici açıksa sınıfı ve bitişi; kapalıysa `null`. */
export function dbBlock(now: number = Date.now()): { kind: Exclude<DbFailureKind, "error">; until: number } | null {
  const s = state(now);
  if (s.lastFailure && now < s.blockedUntil) return { kind: s.lastFailure.kind, until: s.blockedUntil };
  return null;
}

function noteFailure(kind: Exclude<DbFailureKind, "error">, now: number): void {
  const s = state(now);
  const wasBlocked = s.lastFailure !== null && (s.lastOkAt === null || s.lastFailure.at > s.lastOkAt);
  s.lastFailure = { kind, at: now };
  s.blockedUntil = now + BLOCK_MS[kind];
  bucketOf(s, now).failures += 1;
  if (!wasBlocked || now - s.lastBlockLogAt >= LOG_EVERY_MS) {
    s.lastBlockLogAt = now;
    console.error(
      `[db] veritabanına ulaşılamıyor (${kind}); sorgular ${Math.round(BLOCK_MS[kind] / 1000)} sn gönderilmiyor, okumalar boş ya da önbellekli düşüyor` +
        (kind === "quota" ? " — Neon kotası doldu, docs/deploy-vps.md → \"Neon Kotası Doldu\"" : "") +
        (kind !== "quota" && shared.__azDbDriver === "pg" ? " — yerel Postgres: `systemctl status postgresql`, docs/deploy-vps.md → \"Veritabanı: VPS Postgres + Neon Yedek\"" : ""),
    );
  }
}

function noteOk(now: number): void {
  const s = state(now);
  if (s.lastFailure && (s.lastOkAt === null || s.lastFailure.at > s.lastOkAt)) {
    console.error(`[db] veritabanı yeniden yanıt veriyor (önceki hata: ${s.lastFailure.kind})`);
  }
  s.lastOkAt = now;
  s.blockedUntil = 0;
}

/** Neon'un HTTP yanıtı geldi — durum koduna göre kesiciyi günceller. */
export function noteDbResponse(status: number, now: number = Date.now()): void {
  const kind = classifyDbStatus(status);
  if (kind) noteFailure(kind, now);
  else noteOk(now);
}

/** İstek ağda düştü (yanıt yok). */
export function noteDbThrow(error: unknown, now: number = Date.now()): void {
  const kind = classifyDbError(error);
  noteFailure(kind === "quota" || kind === "timeout" ? kind : "connection", now);
}

/**
 * Yerel Postgres (node-postgres) deyimi bitti — 4 Aralık 2026, lib/db.ts →
 * "İKİ SÜRÜCÜ". HTTP yanıtı yok: başarı `null`, hata sınıfı lib/db-errors.ts
 * (SQLSTATE / errno). Sorgu hatası (sözdizimi, kısıt, olmayan tablo,
 * salt okunur kip reddi) veritabanının AYAKTA olduğunu gösterir: kesici
 * kapanır, açılmaz — HTTP yolundaki 400'ün karşılığı.
 */
export function noteDbResult(error: unknown, now: number = Date.now()): void {
  if (error == null) return noteOk(now);
  const kind = classifyDbError(error);
  if (kind === "quota" || kind === "timeout" || kind === "connection") noteFailure(kind, now);
  else noteOk(now);
}

/* ---- Sayaç ---- */

/** Bir Neon isteği gönderiliyor. */
export function recordDbQuery(now: number = Date.now()): void {
  const s = state(now);
  const bucket = bucketOf(s, now);
  bucket.queries += 1;
  s.total += 1;
  const gap = s.lastQueryAt === null ? Infinity : now - s.lastQueryAt;
  if (gap >= IDLE_SUSPEND_MS) bucket.wakes += 1;
  /* İşlem birimi önceki sorgudan sonra min(aralık, 5 dk) daha ayaktaydı. */
  if (s.lastQueryAt !== null) bucket.awakeMs += Math.min(gap, IDLE_SUSPEND_MS);
  s.lastQueryAt = now;
  warnIfOver(s, bucket, now);
}

function warnIfOver(s: MonitorState, bucket: Bucket, now: number): void {
  const hourLimit = envNumber("DB_QUERY_WARN_PER_HOUR", 600);
  if (bucket.queries > hourLimit && s.warnedHour !== bucket.hour) {
    s.warnedHour = bucket.hour;
    console.warn(`[db] uyarı: bu saat ${bucket.queries} sorgu (eşik ${hourLimit}) — /api/health → usage.db`);
  }
  /* Yerel Postgres uyumaz ve kotası yok (4 Aralık 2026): uyanma uyarısı yalnız Neon'da. */
  if (shared.__azDbDriver === "pg") return;
  const dayLimit = envNumber("DB_WAKE_WARN_PER_DAY", 48);
  const day = Math.floor(now / (24 * HOUR_MS));
  const wakes = s.buckets.reduce((sum, b) => sum + b.wakes, 0);
  if (wakes > dayLimit && s.warnedDay !== day) {
    s.warnedDay = day;
    console.warn(`[db] uyarı: son 24 saatte ~${wakes} işlem birimi uyanması (eşik ${dayLimit}) — Neon kotası hızla tükenir`);
  }
}

export type DbUsage = {
  /** Etkin sürücü; bağlantı kurulmadıysa null. `pg` iken uyanma/işlem süresi tahmini anlamsız (yerel sunucu uyumaz). */
  driver: "neon-http" | "pg" | null;
  since: string;
  total: number;
  lastQueryAt: string | null;
  last24h: { queries: number; wakes: number; awakeMinutes: number; failures: number };
  hours: { hour: string; queries: number; wakes: number; awakeMinutes: number; failures: number }[];
  breaker: { open: boolean; kind: Exclude<DbFailureKind, "error"> | null; until: string | null; lastOkAt: string | null; lastFailureAt: string | null };
};

const minutes = (ms: number) => Math.round(ms / 6_000) / 10;

/** `/api/health` → `usage.db`: süreç başından beri ve son 24 saat, saat saat. */
export function dbUsage(now: number = Date.now()): DbUsage {
  const s = state(now);
  const recent = s.buckets.filter((b) => now - b.hour < HOURS_KEPT * HOUR_MS);
  /* Son sorgunun ardından işlem birimi hâlâ ayakta olabilir: kuyruğu ekle. */
  const tail = s.lastQueryAt === null ? 0 : Math.min(now - s.lastQueryAt, IDLE_SUSPEND_MS);
  const block = dbBlock(now);
  return {
    driver: shared.__azDbDriver ?? null,
    since: new Date(s.since).toISOString(),
    total: s.total,
    lastQueryAt: s.lastQueryAt === null ? null : new Date(s.lastQueryAt).toISOString(),
    last24h: {
      queries: recent.reduce((sum, b) => sum + b.queries, 0),
      wakes: recent.reduce((sum, b) => sum + b.wakes, 0),
      awakeMinutes: minutes(recent.reduce((sum, b) => sum + b.awakeMs, 0) + tail),
      failures: recent.reduce((sum, b) => sum + b.failures, 0),
    },
    hours: recent.map((b) => ({
      hour: new Date(b.hour).toISOString(),
      queries: b.queries,
      wakes: b.wakes,
      awakeMinutes: minutes(b.awakeMs),
      failures: b.failures,
    })),
    breaker: {
      open: block !== null,
      kind: s.lastFailure?.kind ?? null,
      until: block ? new Date(block.until).toISOString() : null,
      lastOkAt: s.lastOkAt === null ? null : new Date(s.lastOkAt).toISOString(),
      lastFailureAt: s.lastFailure ? new Date(s.lastFailure.at).toISOString() : null,
    },
  };
}

/**
 * Son gözlem — sağlık ucu (lib/health.ts) veritabanını yoklamadan önce buna
 * bakar: yakın zamanda gerçek bir sorgu yanıt aldıysa ya da hata gördüyse
 * yeni bir `select 1` atmak gereksiz (ve işlem birimini uyandırır).
 */
export function lastDbObservation(now: number = Date.now()):
  | { ok: true; at: number }
  | { ok: false; kind: Exclude<DbFailureKind, "error">; at: number }
  | null {
  const s = state(now);
  const ok = s.lastOkAt;
  const fail = s.lastFailure;
  if (fail && (ok === null || fail.at > ok)) return { ok: false, kind: fail.kind, at: fail.at };
  if (ok !== null) return { ok: true, at: ok };
  return null;
}
