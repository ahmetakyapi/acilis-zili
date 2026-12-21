import { leadEps, leadRevenue, type LeadFigure } from "./analysis-lead";
import { epsSurprise, revenueSurprise } from "./earnings-week";

/**
 * BİLANÇO SONUCU: BEKLENTİYİ AŞTI MI? (21 Aralık 2026, Analizler sekmesinin
 * yeniden kurgusu; sahibinin sözü: "çok karışık ve hiç görsel durmuyor").
 *
 * Analizler listesinin okuruna sorduğu tek soru bu; liste her satırda
 * onu bir rozetle yanıtlar. Kural sitenin var olan sürpriz mantığı,
 * yeni bir eşik yok:
 *
 * - Önce HBK: beklenti kayıttan geri çözülür (`recordedEstimate`, beklentinin
 *   tek kaynağı) ve yön `epsSurprise`in kuralıyla (yarım sentlik bant
 *   "eşit") bulunur. Beklenti çözülemiyorsa (zarar eden şirket) kaydın kendi
 *   sapma yüzdesinin işareti kullanılır.
 * - HBK yoksa gelir: gerçekleşen analiz kaydından, beklenti kaydın
 *   `revenueEstimate`inden; para birimi şüpheli beklenti (`revenueSurprisePct`
 *   yarım–iki kat bandı) sonuç üretmez.
 * - İkisi de yoksa `null`: rozet basılmaz, uydurma kesinlik yok.
 */
export type AnalysisOutcome = "beat" | "miss" | "inline";

export type OutcomeInput = {
  eps: number | null;
  epsSurprisePct: number | null;
  revenue: number | null;
  revenueEstimate: number | null;
  revenueYoyPct: number | null;
};

export type OutcomeRead = {
  outcome: AnalysisOutcome | null;
  /** Sonucu hangi ölçü verdi. */
  basis: "eps" | "revenue" | null;
  eps: LeadFigure;
  revenue: LeadFigure;
};

export function readOutcome(row: OutcomeInput): OutcomeRead {
  const eps = leadEps(row);
  const revenue = leadRevenue(row, row.revenueEstimate);

  if (eps.actual !== null && eps.estimate !== null) {
    const surprise = epsSurprise(eps.actual, eps.estimate);
    if (surprise) return { outcome: surprise.direction, basis: "eps", eps, revenue };
  }
  if (eps.pct !== null && Number.isFinite(eps.pct)) {
    const outcome = eps.pct > 0 ? "beat" : eps.pct < 0 ? "miss" : "inline";
    return { outcome, basis: "eps", eps, revenue };
  }
  if (revenue.basis === "estimate") {
    const surprise = revenueSurprise(revenue.actual, revenue.estimate);
    if (surprise) return { outcome: surprise.direction, basis: "revenue", eps, revenue };
  }
  return { outcome: null, basis: null, eps, revenue };
}

/** Kapaktaki sonuç dağılımı: aştı / eşit / kaçırdı sayıları. */
export function outcomeCounts(outcomes: readonly (AnalysisOutcome | null)[]) {
  const counts = { beat: 0, inline: 0, miss: 0, known: 0 };
  for (const outcome of outcomes) {
    if (!outcome) continue;
    counts[outcome]++;
    counts.known++;
  }
  return counts;
}
