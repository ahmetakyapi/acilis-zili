import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import pg from "pg";
import type { SQL } from "drizzle-orm";
import * as schema from "./schema";
import { DbReadOnlyError, DbUnavailableError } from "./db-errors";
import { driverFor, isWriteSql, neonBodySql, poolSettings, readOnlyMode, type DbDriver } from "./db-driver";
import { dbBlock, noteDbDriver, noteDbResponse, noteDbResult, noteDbThrow, recordDbQuery } from "./db-monitor";
import { noteTableWrite, writtenTables, writtenTablesOfSql } from "./shared-memo";

/**
 * Bağlantı tembel kurulur: DATABASE_URL yokken uygulama yine açılır,
 * sorgu atan her yer kendi hatasını yakalar ve ilgili kart "veri yok"
 * gösterir. Modül yükleme anında fırlatmak tüm sayfayı çökertirdi.
 */

/* İKİ SÜRÜCÜ (4 Aralık 2026 — Neon'un aylık ağ aktarımı kotası doldu; ana
   veritabanı VPS'te yerel Postgres, Neon günlük yedek hedefi; seçim adresten,
   gerekçe lib/db-driver.ts). Sorgu kurucusu iki sürücüde de aynı
   (`PgDatabase`); farklar üç yerde ve hepsi burada kapandı:
   - `db.batch` yalnız neon-http'de var → `runBatch` (aşağıda): Neon'da tek
     HTTP batch'i, Postgres'te tek `BEGIN…COMMIT`. İkisinde de bir deyim
     düşerse (bekçilerin sıfıra bölmesi) bütün iş geri sarılır.
   - `execute` sonucu: ikisi de `{ rows, rowCount }` taşır; tip aşağıdaki
     ortak HKT ile ikisinin kesişimi. Zaman damgası, `numeric` ve `int8` iki
     sürücüde de METİN döner (Drizzle'ın node-postgres oturumu tarih
     ayrıştırıcılarını kapatıyor; `numeric`/`int8` pg'nin varsayılanı).
   - Gözcü/kesici/yazma bildirimi: Neon'da `fetchFunction`, Postgres'te
     havuzun `query`/`connect`i (`MonitoredPool`). */
type DbQueryResult<TRow> = { rows: TRow[]; rowCount: number | null };
interface DbQueryResultHKT extends PgQueryResultHKT {
  readonly type: DbQueryResult<this["row"]>;
}

export type Database = PgDatabase<DbQueryResultHKT, typeof schema>;

/* SORGUYA SÜRE SINIRI (20 Ekim). HTTP sürücüsü her sorguyu sinyalsiz bir
   POST olarak atıyor; Neon bağlantıyı kabul edip durursa (bölgesel arıza,
   uyanamayan hesaplama) her çizim undici'nin ~300 sn'lik varsayılanına dek
   bekliyor ve tek süreçli VPS'te istekler üst üste yığılıyordu. Tasarımın
   geri kalanı ("kart veri yok der") sorgunun hızlı DÜŞTÜĞÜNÜ varsayıyor;
   sağlayıcı çağrılarındaki `withTimeout`un veritabanı karşılığı bu.
   `AbortSignal` burada güvenli: lib/providers/timeout.ts'teki çekince Next
   veri önbelleği içindi, bu istekler önbelleğe girmeyen POST. Sinyal her
   çağrıda YENİ (tek bir sinyal bir kez dolunca hep iptal kalırdı); süre
   cömert, çünkü tohumlama ve cron'un toplu yazımları da bu modülden geçiyor.
   Çağıranın kendi sinyali varsa o kazanır. (Yerel Postgres'te karşılığı
   `statement_timeout`, lib/db-driver.ts → poolSettings.) */
const DB_TIMEOUT_MS = 25_000;

/* SALT OKUNUR KİP (4 Aralık 2026). Arıza günü elle Neon'a dönülürse
   (`deploy/db-switch.sh neon --read-only`) Neon kopyası yedek olarak kalsın
   diye yazmalar gönderilmeden reddedilir: `DbReadOnlyError`. Yakalama tek
   kapıda, sürücü katmanında — yazma yollarını tek tek bulmak gerekmez.
   Yazma eylemleri zaten hatayı yakalayıp "kaydedilemedi" der; cron uçları
   `cronReadOnlySkip` (lib/api-auth.ts) ile işe hiç girmeden "atlandı" döner. */
function guardReadOnly(texts: readonly string[]): void {
  if (readOnlyMode() && texts.some(isWriteSql)) throw new DbReadOnlyError();
}

/* GÖZCÜ, KESİCİ VE YAZMA BİLDİRİMİ (4 Aralık 2026 — Neon kotası ayın 4'ünde
   bitti, her istek 402 döndü). Her Neon isteği buradan geçtiği için üç iş
   burada, tek yerde:
   - Kesici açıksa (son yanıt 402 ya da bağlantı/süre hatası) istek HİÇ
     gönderilmez, `DbUnavailableError` anında fırlar: okuma yolları zaten
     hatayı yutup boş/eski önbellekle düşüyor; artık her biri bir gidiş-dönüş
     beklemiyor ve günlüğü doldurmuyor (lib/db-monitor.ts).
   - Sayaç: saat başına sorgu ve işlem birimi uyanma tahmini (`/api/health`
     → `usage.db`).
   - Yazılan tablo, o tabloyu okuyan süreç notlarını düşürür
     (lib/shared-memo.ts) — hem gönderirken hem yanıt gelince: arada
     başlayan bir okuma eski satırı nota yazmasın. */
neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  const started = Date.now();
  const block = dbBlock(started);
  if (block) throw new DbUnavailableError(block.kind);
  guardReadOnly(neonBodySql(init?.body));
  recordDbQuery(started);
  const tables = writtenTables(init?.body);
  for (const table of tables) noteTableWrite(table);
  try {
    const response = await fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(DB_TIMEOUT_MS) });
    noteDbResponse(response.status);
    return response;
  } catch (error) {
    noteDbThrow(error);
    throw error;
  } finally {
    for (const table of tables) noteTableWrite(table);
  }
};

/* ---- Yerel Postgres: izlenen havuz ---- */

type QueryArgs = unknown[];

function sqlText(args: QueryArgs): string {
  const first = args[0];
  if (typeof first === "string") return first;
  if (first && typeof first === "object" && typeof (first as { text?: unknown }).text === "string") return (first as { text: string }).text;
  return "";
}

/* Tek deyimin izlenmesi: salt okunur bekçisi, sayaç, yazma bildirimi (gönderirken
   ve bitince — gerekçe yukarıda), sonuçla kesici. Geri çağrılı biçim
   (pg-pool'un kendi iç çağrısı) izlenmeden geçer; Drizzle söz biçimini kullanır. */
function monitored<T>(args: QueryArgs, send: () => Promise<T>): Promise<T> {
  const text = sqlText(args);
  guardReadOnly([text]);
  recordDbQuery();
  const tables = writtenTablesOfSql(text);
  for (const table of tables) noteTableWrite(table);
  return send().then(
    (result) => {
      noteDbResult(null);
      for (const table of tables) noteTableWrite(table);
      return result;
    },
    (error: unknown) => {
      noteDbResult(error);
      for (const table of tables) noteTableWrite(table);
      throw error;
    },
  );
}

type Loose = (...args: unknown[]) => unknown;
const hasCallback = (args: QueryArgs) => typeof args[args.length - 1] === "function";

/* İşlem bağlantısının deyimleri de sayılır ve bekçiden geçer; bağlantı
   havuza dönüp yeniden verildiğinde ikinci kez sarılmaz. */
function monitorClient(client: pg.PoolClient): pg.PoolClient {
  const marked = client as pg.PoolClient & { __azMonitored?: boolean };
  if (marked.__azMonitored) return client;
  marked.__azMonitored = true;
  const original = client.query.bind(client) as Loose;
  (client as unknown as { query: Loose }).query = (...args) =>
    hasCallback(args) ? original(...args) : monitored(args, () => original(...args) as Promise<unknown>);
  return client;
}

/**
 * Kesici havuzun KAPISINDA (`query`, `connect`), tek tek deyimlerde değil:
 * işlem içindeki `rollback` kesici yüzünden gönderilmeseydi açık işlemli
 * bağlantı havuza geri dönerdi. Sınıf türetmek yerine örneğin iki yöntemi
 * sarılır: pg'nin aşırı yüklemeli imzaları alt sınıfta `any` ister, depoda
 * `eslint-disable` istisnası yok (.claude/rules/altyapi-ve-guvenlik.md).
 * Drizzle'ın `instanceof Pool` denetimi bozulmaz.
 */
function monitorPool(pool: pg.Pool): pg.Pool {
  const baseQuery = pool.query.bind(pool) as Loose;
  const baseConnect = pool.connect.bind(pool) as Loose;
  const target = pool as unknown as { query: Loose; connect: Loose };
  target.query = (...args) => {
    if (hasCallback(args)) return baseQuery(...args);
    const block = dbBlock();
    if (block) return Promise.reject(new DbUnavailableError(block.kind));
    return monitored(args, () => baseQuery(...args) as Promise<unknown>);
  };
  target.connect = (...args) => {
    /* pg-pool'un kendi `query`si geri çağrılı `connect` kullanır; o yol
       yukarıda zaten izlendi. */
    if (hasCallback(args)) return baseConnect(...args);
    const block = dbBlock();
    if (block) return Promise.reject(new DbUnavailableError(block.kind));
    return (baseConnect() as Promise<pg.PoolClient>).then(monitorClient, (error: unknown) => {
      noteDbResult(error);
      throw error;
    });
  };
  return pool;
}

/* Havuz SÜREÇ BAŞINA TEK (`globalThis`): Turbopack sayfayı ve `/api`
   uçlarını iki ayrı çalışma zamanında yüklüyor; modül düzeyindeki havuz
   ikiye bölünür, bağlantı tavanı iki katına çıkardı (gerekçe
   lib/stock-question.ts). Adres değişirse (geliştirmede .env) yeni havuz. */
const shared = globalThis as typeof globalThis & { __azPgPool?: { url: string; pool: pg.Pool } };

function pgPool(url: string): pg.Pool {
  if (shared.__azPgPool?.url === url) return shared.__azPgPool.pool;
  const pool = monitorPool(new pg.Pool({ connectionString: url, ...poolSettings() }));
  /* Boştaki bağlantının hatası (sunucu yeniden başladı) dinlenmezse süreci
     DÜŞÜRÜR (Node'un yakalanmamış 'error' olayı). Kesiciye bildirilir. */
  pool.on("error", (error) => noteDbResult(error));
  shared.__azPgPool = { url, pool };
  return pool;
}

/** Testler için: verilen havuzu izlenen hâle getirir (sahte havuzla birim testi). */
export const monitorPoolForTest = monitorPool;

let instance: Database | null = null;
let activeDriver: DbDriver | null = null;

function connect(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL tanımlı değil. .env.local dosyasına veritabanı adresini ekle (Neon ya da yerel Postgres).",
    );
  }
  activeDriver = driverFor(url);
  noteDbDriver(activeDriver);
  if (activeDriver === "neon-http") return drizzleNeon(neon(url), { schema }) as unknown as Database;
  return drizzlePg(pgPool(url), { schema }) as unknown as Database;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    instance ??= connect();
    return Reflect.get(instance, prop, instance);
  },
});

/** Etkin sürücü (bağlantıyı kurar). */
export function dbDriver(): DbDriver {
  instance ??= connect();
  return activeDriver!;
}

/* ---- Toplu yazma: tek işlem ---- */

type BatchResults<T extends readonly unknown[]> = { -readonly [K in keyof T]: Awaited<T[K]> };

/**
 * DEYİMLERİ TEK İŞLEMDE KOŞTURUR — `db.batch`in sürücüden bağımsız hâli
 * (4 Aralık 2026). `build` deyimleri verilen `q` ile kurar (Postgres'te
 * işlemin kendisi, Neon'da `db`); sonuçlar sırayla döner. Semantik iki
 * sürücüde aynı: deyimler yazıldığı sırayla koşar, biri fırlatırsa
 * (bekçinin `1/0`ı, kısıt) HİÇBİRİ kalıcı olmaz ve hata çağırana gider —
 * Neon'da HTTP batch'i sunucuda tek işlem, Postgres'te `BEGIN…COMMIT`/
 * `ROLLBACK`. Deyimler arasında uygulama kodu KOŞMAZ (bekçi kalıbı buna
 * dayanıyor, lib/portfolio-write.ts); `build` yalnız kurar.
 *
 * Alt sorgu (`exists(db.select()…)`) `db` ile kurulabilir: SQL parçası,
 * oturuma bağlanmaz.
 */
export async function runBatch<const T extends readonly PromiseLike<unknown>[]>(
  build: (q: Database) => T,
): Promise<BatchResults<T>> {
  instance ??= connect();
  if (activeDriver === "neon-http") {
    const statements = build(instance);
    /* Neon'un batch'i boş liste almıyor; boş iş = boş sonuç (Postgres yolu da öyle). */
    if (statements.length === 0) return [] as unknown as BatchResults<T>;
    const neonDb = instance as unknown as NeonHttpDatabase<typeof schema>;
    return (await neonDb.batch(statements as unknown as Parameters<typeof neonDb.batch>[0])) as unknown as BatchResults<T>;
  }
  return (await instance.transaction(async (tx) => {
    const statements = build(tx as unknown as Database);
    const results: unknown[] = [];
    for (const statement of statements) results.push(await statement);
    return results;
  })) as unknown as BatchResults<T>;
}

/** Ham SQL deyimlerini tek işlemde koşturur (`runBatch` + `execute`); sonuçlar `{ rows }` biçiminde, sırayla. */
export function runStatements(statements: readonly SQL[]): Promise<unknown[]> {
  return runBatch((q) => statements.map((statement) => q.execute(statement)));
}
