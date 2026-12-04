import type { DbFailureKind } from "./db-errors";

/**
 * SAĞLIK UCUNUN VERİTABANI YOKLAMASI NE ZAMAN ATILIR — saf, test edilir
 * (4 Aralık 2026).
 *
 * `/api/health` her çağrıda `select 1` + yedi-dokuz durum sorgusu atıyordu
 * (4 Aralık ölçümü: çağrı başına 10 sorgu). Dakikada bir soran bir izleyici
 * tek başına Neon'un işlem birimini hiç uyutmazdı (ücretsiz planda 5 dk
 * boşta kalınca uyur, işlem süresi aylık kotalı — kota ayın 4'ünde bitti).
 * Şimdi yoklama son GÖZLEMİ ya da son yoklamayı yeniden kullanır:
 *
 *   - Gözlem: sitenin kendi sorgularından biri yakın zamanda yanıt aldı mı,
 *     hata mı gördü (lib/db-monitor.ts → `lastDbObservation`). Gerçek trafik
 *     varken ayrı bir `select 1` hiçbir şey öğretmez.
 *   - Önbellek: son canlı yoklamanın sonucu.
 *   - İkisinden EN YENİSİ seçilir. Başarı 10 dakika, hata 60 saniye geçerli:
 *     hata hızlı yeniden denenir (402 yanıtı işlem birimini uyandırmaz, ucuz),
 *     başarı seyrek — boş saatlerde izleyici işlem birimini en çok 10 dakikada
 *     bir uyandırır. Kesici açıksa (lib/db-monitor.ts) hata, süresi dolana dek
 *     geçerli kalır.
 *
 * Yanıt kaynağı (`source`) ve yaşı (`ageSec`) gövdeye yazılır: izleyici "ok"un
 * ne kadar eski olduğunu görür. SINIRI: boş saatlerde veritabanı düşerse
 * sağlık ucu bunu en geç 10 dakika sonra söyler; sitede trafik varsa gözlem
 * anında.
 */

export const PROBE_OK_TTL_MS = 10 * 60_000;
export const PROBE_FAIL_TTL_MS = 60_000;

export type ProbeReason = "not-configured" | DbFailureKind;
export type ProbeResult = { ok: true; latencyMs: number | null } | { ok: false; reason: ProbeReason };
export type ProbeSource = "observed" | "cache" | "live";
export type DbProbe = ProbeResult & { source: ProbeSource; ageSec: number };

type Observation = { ok: true; at: number } | { ok: false; kind: Exclude<DbFailureKind, "error">; at: number } | null;
type Cached = { result: ProbeResult; at: number } | null;

/** Yeniden kullanılabilir sonuç; yoksa `null` (canlı yokla). */
export function reuseProbe(
  now: number,
  observation: Observation,
  cached: Cached,
  breakerOpen: boolean,
): DbProbe | null {
  const candidates: { result: ProbeResult; at: number; source: ProbeSource }[] = [];
  if (observation) {
    candidates.push({
      result: observation.ok ? { ok: true, latencyMs: null } : { ok: false, reason: observation.kind },
      at: observation.at,
      source: "observed",
    });
  }
  if (cached) candidates.push({ ...cached, source: "cache" });
  if (candidates.length === 0) return null;
  const latest = candidates.reduce((a, b) => (b.at > a.at ? b : a));
  const age = now - latest.at;
  const valid = latest.result.ok ? age < PROBE_OK_TTL_MS : breakerOpen || age < PROBE_FAIL_TTL_MS;
  if (!valid || age < 0) return null;
  return { ...latest.result, source: latest.source, ageSec: Math.round(age / 1000) };
}
