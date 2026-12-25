import { getMetricUnit, getRawMetrics, spinOffsKnown } from "@/lib/stock-metrics";
import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { symbolMetrics, symbols as symbolsTable } from "@/lib/schema";
import { ALL_MEMBERS, indexMemberOf, primaryOnly } from "@/db/seed/indices";
import { currentProfileDate, foreignCapInUsd, usdMarketCapInputs } from "@/lib/market-cap";
import { parseStoredMetrics, storedMetricsFrom, type StoredMetrics } from "@/lib/scorecard";

/**
 * `symbol_metrics` tablosunun okuma ve yazma yolu.
 *
 * Tablo yokken (migration henüz uygulanmadıysa) her fonksiyon SESSİZCE
 * düşüyor: okuma `null`, yazma hiçbir şey. Skor kartı o zaman "Hazırlanıyor"
 * der, sayfanın geri kalanı etkilenmez (`lib/avatar-data.ts` ile aynı desen).
 */

/**
 * Cron koşumu başına tazelenen sembol. Günlük koşum Finnhub'a zaten ~84
 * istek atıyor ve bütçesi 100 saniye (gerekçe cron dosyasının başında);
 * on beş istek toplamı ~99'a çıkarıyor, dakikada 60 sınırıyla yüz saniyelik
 * bütçenin tam içinde. ~500 üyelik evren böylece yedi iş haftasında bir
 * dönüyor — marj, büyüme ve borç çeyrekte bir değişen ölçüler, kabul
 * edilebilir. Sayfa ziyareti kendi satırını ayrıca tazeliyor ve kota
 * dolarsa (429) paket o anda kesiliyor.
 */
const SYMBOL_METRICS_BATCH = 15;

/**
 * Sayfa ziyaretinin kendi satırını yeniden yazması için gereken yaş. Sayfa
 * metriği zaten çekiyor (Anahtar Metrikler, aynı önbellek anahtarı), yani
 * yazmanın sağlayıcı maliyeti yok; eşik yalnızca her ziyarette veritabanına
 * yazmamak için.
 */
const SELF_REFRESH_MS = 24 * 60 * 60 * 1000;

/** Skor kartının evreni: GICS sektörü bilinen, birincil sınıf endeks üyeleri. */
function scorecardUniverse(): { symbol: string; sector: string }[] {
  return primaryOnly(ALL_MEMBERS)
    .filter((member): member is typeof member & { sector: string } => Boolean(member.sector))
    .map((member) => ({ symbol: member.symbol, sector: member.sector }));
}

export type SectorMetricsRow = {
  symbol: string;
  currency: string | null;
  metrics: StoredMetrics;
  updatedAt: Date;
};

export type ScreenerMetricsRow = SectorMetricsRow & { sector: string };

/* Metrik satırı dolar yazıyorsa bunu profil de kanıtlamalı: ABD şirketi, ya
   da satır çeviri geldikten sonra yazılmış yabancı şirket. Eski tohumun yanlış
   USD etiketi tek başına değerleme kanıtı olamaz. Aynı sorguda doğrula. */
const profileColumns = {
  name: symbolsTable.name,
  country: symbolsTable.country,
  currency: symbolsTable.currency,
  updatedAt: symbolsTable.updatedAt,
};

function rowCurrency(row: { symbol: string; currency: string | null; updatedAt: Date }, profile: {
  name: string;
  country: string | null;
  currency: string | null;
  updatedAt: Date;
} | null): string | null {
  if (!profile || !currentProfileDate(profile.updatedAt)) return null;
  const reported = usdMarketCapInputs({ symbol: row.symbol, ...profile, marketCap: null, shareOutstanding: null }).currency;
  if (row.currency !== "USD") return reported === row.currency ? row.currency : null;
  return (profile.country === "US" && reported === "USD") || (reported !== null && foreignCapInUsd(row.updatedAt)) ? "USD" : null;
}

/**
 * İSTEKLER ARASI ÖNBELLEK, ON DAKİKA (20 Ekim). /tarama `searchParams`
 * okuyor: her sıralama başlığı ve hazır süzgeç bağlantısı yeni bir sunucu
 * çizimi ve her çizim tablonun tamamını (~500 satır, satır başına jsonb)
 * Neon'dan yeniden çekiyordu — aynı sonucu. Satırlar en çok günde bir
 * değişiyor (cron günde 15 sembol, sayfa ziyareti 24 saatte bir); bunlar
 * temel ölçüler, fiyat değil (fiyat `getQuotes`ten), yani on dakikalık
 * gecikme veri dürüstlüğüne dokunmuyor. `loadSymbolTable` kalıbı: hata
 * önbelleğin DIŞINDA yakalanıyor ki tablonun olmadığı anın boşluğu
 * saklanmasın. `unstable_cache` sonucu JSON'dan geçiriyor; `Date` dize
 * olarak saklanıp okurken diriltiliyor.
 */
const loadAllMetrics = unstable_cache(
  async () => {
    const rows = await db
      .select({
        symbol: symbolMetrics.symbol,
        sector: symbolMetrics.sector,
        currency: symbolMetrics.currency,
        metrics: symbolMetrics.metrics,
        updatedAt: symbolMetrics.updatedAt,
        profile: profileColumns,
      })
      .from(symbolMetrics)
      .leftJoin(symbolsTable, eq(symbolsTable.symbol, symbolMetrics.symbol));
    return rows.map(({ profile, ...row }) => ({
      ...row,
      currency: rowCurrency(row, profile),
      updatedAt: row.updatedAt.toISOString(),
    }));
  },
  /* Sürümlü anahtar (20 Ekim): önbellek dağıtımlar arası ortak; `metrics`
     jsonb'sinin ya da satırın şekli değişirse sürüm artar (bkz. CLAUDE.md). */
  ["symbol-metrics-all-v3"],
  { revalidate: 600 },
);

/**
 * Tablonun TAMAMI — hisse tarayıcısı (/tarama) için (15 Ekim).
 *
 * Skor kartı tek sektör soruyor (`getSectorMetrics`); tarayıcı bütün
 * evreni sıralıyor ve 11 ayrı sorgu yerine tek okuma. Evren zaten tavanlı
 * (~500 GICS'li endeks üyesi), satır başına tek jsonb — tek sorgu ucuz.
 * Tablo yokken null: sayfa "Hazırlanıyor" der (avatar-data kalıbı).
 */
export async function getAllMetrics(): Promise<ScreenerMetricsRow[] | null> {
  try {
    const rows = await loadAllMetrics();
    return rows.flatMap((row) => {
      const metrics = parseStoredMetrics(row.metrics);
      /* Sektörsüz satır evrende zaten yok (rememberOwnMetrics yazmıyor);
         sütun tipi gevşek diye tarayıcıya null sektör sızdırılmaz. */
      return metrics && row.sector
        ? [{ ...row, sector: row.sector, metrics, updatedAt: new Date(row.updatedAt) }]
        : [];
    });
  } catch {
    return null;
  }
}

/**
 * Sektördeki bütün satırlar; tablo yoksa null.
 *
 * İSTEK İÇİ ÖNBELLEK (25 Ekim): hisse sayfasında iki panel aynı sektörü
 * soruyor — Hisse Skor Kartı ve Temel Göstergeler'in sektör kulvarı
 * (`_panels/peer-spreads.ts`). Argüman dize, `cache()` kimlikle eşlediği
 * için anahtar sorunu yok; ikinci panel aynı satırları ek sorgu olmadan
 * alıyor ve iki panelin evreni ayrışamıyor.
 */
export const getSectorMetrics = cache(async function getSectorMetrics(sector: string): Promise<SectorMetricsRow[] | null> {
  try {
    const rows = await db
      .select({
        symbol: symbolMetrics.symbol,
        currency: symbolMetrics.currency,
        metrics: symbolMetrics.metrics,
        updatedAt: symbolMetrics.updatedAt,
        profile: profileColumns,
      })
      .from(symbolMetrics)
      .leftJoin(symbolsTable, eq(symbolsTable.symbol, symbolMetrics.symbol))
      .where(eq(symbolMetrics.sector, sector));
    return rows.flatMap(({ profile, ...row }) => {
      const metrics = parseStoredMetrics(row.metrics);
      const currency = rowCurrency(row, profile);
      return metrics ? [{ ...row, metrics, currency }] : [];
    });
  } catch {
    return null;
  }
});

async function upsert(symbol: string, sector: string, currency: string | null, metrics: StoredMetrics): Promise<boolean> {
  try {
    const now = new Date();
    await db
      .insert(symbolMetrics)
      .values({ symbol, sector, currency, metrics, updatedAt: now })
      .onConflictDoUpdate({
        target: symbolMetrics.symbol,
        set: { sector, currency, metrics, updatedAt: now },
      });
    return true;
  } catch {
    return false;
  }
}

/**
 * Sayfa ziyaretinde kendi satırını yaz — ham metrik zaten çekilmiş.
 * Evrenin dışındaki sembol (GICS yok) yazılmıyor: sektörsüz bir satır hiçbir
 * karşılaştırmaya giremez.
 */
export async function rememberOwnMetrics(
  symbol: string,
  raw: Record<string, unknown>,
  currency: string | null,
  existing: SectorMetricsRow | undefined,
): Promise<void> {
  const sector = indexMemberOf(symbol)?.sector;
  if (!sector) return;
  if (existing && Date.now() - existing.updatedAt.getTime() < SELF_REFRESH_MS) return;
  if (!(await spinOffsKnown())) return;
  await upsert(symbol, sector, currency, storedMetricsFrom(raw));
}

/** Bu andan önce yazılan satırlar `dropUnreliable`dan geçmedi. */
const UNRELIABLE_BEFORE = new Date("2026-12-26T00:00:00Z");

/** Donmuş özkaynak oranı ya da şişmiş banka büyümesi taşıyor olabilir: tur
 *  günde 15 sembolle yedi hafta sürer, bunlar bir kez öne alınır. */
export function looksUnreliable(sector: string | null, m: StoredMetrics): boolean {
  return (m.debtToEquity ?? 0) > 10 || Math.abs(m.roeTTM ?? 0) > 150 || (sector === "Financials" && (m.revenueGrowthTTMYoy ?? 0) > 30);
}

/**
 * Cron adımı: hiç yazılmamış semboller önce, sonra en eski güncellenenler.
 *
 * Hiç yazılmamışlar SEKTÖR SEKTÖR sıralanıyor: bir sektörün yüzdeliği ancak
 * `SCORECARD_MIN_PEERS` komşu dolunca açılıyor. Sembolleri sektörler arasında
 * dağıtmak, ilk haftalarda hiçbir sektörü eşiğe ulaştırmadan hepsini yarım
 * bırakırdı; sırayla doldurmak ilk koşumda bir sektörü açıyor.
 */
export async function refreshSymbolMetrics({
  limit = SYMBOL_METRICS_BATCH,
  outOfTime,
}: {
  limit?: number;
  outOfTime: () => boolean;
}): Promise<string> {
  let existing: Map<string, number>;
  /* Liste okunamazsa düzeltilmemiş kâr tabloya kalıcı yazılırdı. */
  const spinOffs = await spinOffsKnown();
  if (!spinOffs) return "atlandı: şirket ayrılması listesi okunamadı";
  const spinOffDay = new Map(spinOffs.map((row) => [row.symbol, Date.parse(`${row.exDate}T12:00:00Z`)]));
  const suspect = new Set<string>();
  try {
    const rows = await db
      .select({ symbol: symbolMetrics.symbol, updatedAt: symbolMetrics.updatedAt, sector: symbolMetrics.sector, metrics: symbolMetrics.metrics })
      .from(symbolMetrics);
    for (const row of rows) {
      const metrics = parseStoredMetrics(row.metrics);
      if (metrics && row.updatedAt < UNRELIABLE_BEFORE && looksUnreliable(row.sector, metrics)) suspect.add(row.symbol);
      const day = spinOffDay.get(row.symbol);
      if (day !== undefined && row.updatedAt.getTime() < Math.max(day, UNRELIABLE_BEFORE.getTime())) suspect.add(row.symbol);
    }
    existing = new Map(rows.map((row) => [row.symbol, row.updatedAt.getTime()]));
  } catch {
    return "atlandı: symbol_metrics tablosu yok";
  }

  const universe = scorecardUniverse();
  const missing = universe
    .filter((entry) => !existing.has(entry.symbol))
    .sort((a, b) => a.sector.localeCompare(b.sector));
  const stale = universe
    .filter((entry) => existing.has(entry.symbol))
    .sort((a, b) => Number(suspect.has(b.symbol)) - Number(suspect.has(a.symbol)) || existing.get(a.symbol)! - existing.get(b.symbol)!);
  const targets = [...missing, ...stale].slice(0, limit);
  if (targets.length === 0) return "0";

  let written = 0;
  let skipped = 0;
  let failed = 0;
  for (const entry of targets) {
    if (outOfTime()) {
      skipped++;
      continue;
    }
    const result = await getRawMetrics(entry.symbol, false);
    if (!result.ok) {
      failed++;
      /* Kota dolduysa kalanı zorlamak yalnızca 429 biriktirir. */
      if (result.reason === "rate-limited") break;
      continue;
    }
    if (await upsert(entry.symbol, entry.sector, (await getMetricUnit(entry.symbol)).currency, storedMetricsFrom(result.data))) {
      written++;
    }
  }
  const notes = [skipped > 0 ? `${skipped} atlandı` : null, failed > 0 ? `${failed} hata` : null].filter(Boolean);
  return notes.length > 0 ? `${written} (${notes.join(", ")})` : String(written);
}
