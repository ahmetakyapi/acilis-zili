import { cache } from "react";
import { unstable_cache } from "next/cache";
import { desc } from "drizzle-orm";
import { memoShared } from "./shared-memo";
import { db } from "./db";
import { probabilitySnapshots } from "./schema";
import { fetchKalshiSnapshot } from "./providers/kalshi";
import { isFresh, isSnapshot, preferLiveSnapshot, type ProbabilitySnapshot } from "./probabilities";

/**
 * Olasılıklar — okuma ve yazma (25 Ekim). Saf mantık `lib/probabilities.ts`.
 *
 * OKUMA SIRASI:
 * 1. Tablodaki en son anlık görüntü (cron günde bir yazıyor). 36 saatten
 *    eskiyse kullanılmaz (veri dürüstlüğü 2: eski veri büyük puntoyla yok).
 * 2. Tablo yoksa (migration uygulanmadı), boşsa ya da kayıt bayatsa
 *    önbellekli CANLI okuma: `unstable_cache`, altı saatte bir tazelenir.
 *    Okuyucu isteği sağlayıcıya gitmez; en kötü hâlde altı saatte bir istek.
 *    Kod migration'dan önce yayına indiğinde sayfa boş açılmasın diye.
 * 3. İkisi de yoksa null — panel "veri alınamadı" der, sayfa çökmez.
 *
 * HATA ÖNBELLEĞİN DIŞINDA: canlı okuma hata fırlatır (boş görüntü
 * saklanmaz), yakalama aşağıda.
 */

type ProbabilityBoard = {
  snapshot: ProbabilitySnapshot;
  /** "table": cron'un yazdığı kayıt; "live": önbellekli canlı yedek. */
  origin: "table" | "live";
};

/** Canlı yedeğin ömrü — günlük kaydın yokluğunda bile günde dört istek. */
const LIVE_REVALIDATE_SECONDS = 6 * 60 * 60;

/**
 * DÜŞEN KAYNAĞA ARA (devre kesici). Hata önbelleğe girmiyor; kaynak düşükken
 * her istek canlı okumayı yeniden deneyip zaman aşımını (12 sn) bekleyecekti.
 * Künye Takvim'de ve Makro'da da basıldığı için o sayfalar da beklerdi.
 * Başarısız denemeden sonra 15 dakika canlı okuma denenmez; süreç başına
 * (VPS'te tek süreç) bir bayrak yeter.
 */
const LIVE_RETRY_AFTER_MS = 15 * 60 * 1000;
let liveFailedAt = 0;

function yutuldu(kaynak: string, error: unknown): void {
  const mesaj = error instanceof Error ? error.message : String(error);
  console.error(`[olasılıklar] ${kaynak}: ${mesaj}`);
}

/** Postgres "relation does not exist" — Drizzle hatayı `cause` içine sarıyor. */
export function isMissingTable(error: unknown): boolean {
  const codeOf = (value: unknown): unknown =>
    typeof value === "object" && value !== null && "code" in value ? value.code : undefined;
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined;
  return codeOf(error) === "42P01" || codeOf(cause) === "42P01";
}

/** En son kayıt; tablo yoksa ya da okunamazsa hata FIRLATIR (cron ayırt ediyor). */
/* SÜREÇ NOTUNDA (4 Aralık 2026 — Neon kotası). Saatlik cron
   (`deploy/cron-olasiliklar.sh`) günde 24 kez bu satırı okuyup çoğunda
   "fresh" deyip dönüyordu: günde 24 işlem birimi uyanması, 23'ü boşuna.
   Satır yalnız `saveSnapshot` ile değişir; `lib/db.ts` o yazmayı nota
   bildirir ve not düşer (lib/shared-memo.ts). Tavan 6 saat (betik ya da
   başka süreç yazarsa). Sayfa da aynı notu okur. Hata notlanmaz;
   `isMissingTable` ayrımı çağıranda aynen işler. */
export async function readLatestSnapshot(): Promise<{ snapshot: ProbabilitySnapshot; takenAt: Date } | null> {
  return memoShared("probability-latest", { ttlMs: 6 * 3_600_000, tables: ["probability_snapshots"] }, async () => {
    const [row] = await db
      .select({ payload: probabilitySnapshots.payload, takenAt: probabilitySnapshots.takenAt })
      .from(probabilitySnapshots)
      .orderBy(desc(probabilitySnapshots.takenAt))
      .limit(1);
    if (!row || !isSnapshot(row.payload)) return null;
    return { snapshot: row.payload, takenAt: row.takenAt };
  });
}

export async function saveSnapshot(snapshot: ProbabilitySnapshot): Promise<void> {
  await db.insert(probabilitySnapshots).values({
    takenAt: new Date(snapshot.takenAt),
    source: snapshot.source,
    payload: snapshot,
  });
}

let liveRequest: Promise<ProbabilitySnapshot> | null = null;
const loadLive = unstable_cache(
  async function loadLiveProbabilities(): Promise<ProbabilitySnapshot> {
    /* Süresi geçmiş önbellek arka planda tazelenirken de aynı devre
       kesiciyi kullan. Eşzamanlı ilk okumalar tek sağlayıcı çağrısını paylaşır. */
    if (Date.now() - liveFailedAt < LIVE_RETRY_AFTER_MS) throw new Error("kalshi: yeniden deneme bekleniyor");
    liveRequest ??= fetchKalshiSnapshot()
      .catch((error) => {
        liveFailedAt = Date.now();
        throw error;
      })
      .finally(() => { liveRequest = null; });
    return liveRequest;
  },
  /* Sürümlü anahtar (CLAUDE.md): dönen şekil değişirse `-v2`. */
  ["probability-live-v2"],
  { revalidate: LIVE_REVALIDATE_SECONDS },
);

/* Olasılıklar ekranında altı saatten sonra önbellekli kaynağı da dene.
   Diğer sayfalardaki küçük etiketler bu denemeyi beklemez. Günlük cron
   ayrı çalışır, okuyucu isteğinde tabloya hiçbir şey yazılmaz. */
export const getProbabilityBoard = cache(async function getProbabilityBoard(
  refresh = false,
): Promise<ProbabilityBoard | null> {
  let stored: ProbabilityBoard | null = null;
  try {
    const latest = await readLatestSnapshot();
    if (latest && isFresh(latest.snapshot)) {
      stored = { snapshot: latest.snapshot, origin: "table" };
      if (!refresh || Date.now() - Date.parse(latest.snapshot.takenAt) < LIVE_REVALIDATE_SECONDS * 1000) return stored;
    }
  } catch (error) {
    if (!isMissingTable(error)) yutuldu("tablo", error);
  }
  if (Date.now() - liveFailedAt < LIVE_RETRY_AFTER_MS) return stored;
  try {
    const live = await loadLive();
    if (preferLiveSnapshot(stored?.snapshot ?? null, live)) return { snapshot: live, origin: "live" };
  } catch (error) {
    liveFailedAt = Date.now();
    yutuldu("canlı", error);
  }
  return stored;
});
