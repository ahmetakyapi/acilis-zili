import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";
import { DbUnavailableError } from "./db-errors";
import { dbBlock, noteDbResponse, noteDbThrow, recordDbQuery } from "./db-monitor";
import { noteTableWrite, writtenTables } from "./shared-memo";

/**
 * Bağlantı tembel kurulur: DATABASE_URL yokken uygulama yine açılır,
 * sorgu atan her yer kendi hatasını yakalar ve ilgili kart "veri yok"
 * gösterir. Modül yükleme anında fırlatmak tüm sayfayı çökertirdi.
 */

type Database = NeonHttpDatabase<typeof schema>;

let instance: Database | null = null;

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
   Çağıranın kendi sinyali varsa o kazanır. */
const DB_TIMEOUT_MS = 25_000;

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

function connect(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL tanımlı değil. .env.local dosyasına Neon bağlantı adresini ekle.",
    );
  }
  return drizzle(neon(url), { schema });
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    instance ??= connect();
    return Reflect.get(instance, prop, instance);
  },
});
