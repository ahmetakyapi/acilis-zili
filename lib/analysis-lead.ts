import { recordedEstimate } from "./earnings-consensus";

/**
 * ÖNE ÇIKAN ANALİZ KARTININ ÖLÇÜLERİ (21 Aralık 2026, sahibinin isteği:
 * "gelir değeri, beklenti falan da yazsın, yanında yüzdesel değeri yazsın").
 *
 * Kart üç yüzde taşıyordu (yıllık gelir büyümesi, HBK sürprizi, ilk
 * tepki); okur MU'nun "▲ %366"sının hangi tutara, "▲ %3,9"un hangi
 * beklentiye göre olduğunu analiz metnine inmeden göremiyordu. Bu saf
 * yardımcı her ölçünün TUTARINI, BEKLENTİSİNİ ve sapma yüzdesini aynı
 * kurala bağlar; çizim `LatestAnalyses`te.
 *
 * - Gelir: gerçekleşen analiz kaydından, beklenti takvimden (çağıran
 *   okur). Beklenti gerçekleşenin yarısıyla iki katı arasında değilse
 *   KULLANILMAZ: sağlayıcı yabancı şirketin beklentisini kendi para
 *   biriminde verebiliyor (TSM'de TWD; `formatMoneyCompact` notu) ve o
 *   zaman "%3.000 aştı" gibi uydurma bir sapma çıkardı.
 * - HBK: beklenti kayıttan geri çözülür (`recordedEstimate`, sitenin tek
 *   beklenti kuralı); sapma kaydın kendi yüzdesi.
 */
export type LeadFigure = {
  /** Gerçekleşen tutar; yoksa `null`. */
  actual: number | null;
  /** Beklenti; bilinmiyorsa `null`. */
  estimate: number | null;
  /** Hapın yüzdesi: beklentiye göre sapma (varsa), yoksa yedek ölçü. */
  pct: number | null;
  /** Hapın neyi anlattığı: beklentiye göre mi, yıllık mı. */
  basis: "estimate" | "yoy" | null;
};

const ESTIMATE_RATIO_MIN = 0.5;
const ESTIMATE_RATIO_MAX = 2;

/** Gerçekleşen geliri beklentisiyle karşılaştırır; güvenilmezse `null`. */
export function revenueSurprisePct(actual: number | null, estimate: number | null): number | null {
  if (actual === null || estimate === null || !Number.isFinite(actual) || !Number.isFinite(estimate)) return null;
  if (!(actual > 0) || !(estimate > 0)) return null;
  const ratio = actual / estimate;
  if (ratio < ESTIMATE_RATIO_MIN || ratio > ESTIMATE_RATIO_MAX) return null;
  return (ratio - 1) * 100;
}

export function leadRevenue(row: { revenue: number | null; revenueYoyPct: number | null }, estimate: number | null): LeadFigure {
  const surprise = revenueSurprisePct(row.revenue, estimate);
  if (surprise !== null) return { actual: row.revenue, estimate, pct: surprise, basis: "estimate" };
  return {
    actual: row.revenue,
    estimate: null,
    pct: row.revenueYoyPct,
    basis: row.revenueYoyPct === null ? null : "yoy",
  };
}

export function leadEps(row: { eps: number | null; epsSurprisePct: number | null }): LeadFigure {
  return {
    actual: row.eps,
    estimate: recordedEstimate(row.eps, row.epsSurprisePct),
    pct: row.epsSurprisePct,
    basis: row.epsSurprisePct === null ? null : "estimate",
  };
}
