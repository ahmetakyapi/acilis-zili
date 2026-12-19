/**
 * Sektör matrisinin tek satırlık özeti (19 Aralık 2026, mobil tur 3).
 *
 * NEDEN: matrisin üstünde iki satırlık lider cümlesi ("Son bir ayda öne
 * çıkan …, en çok geride kalan …, 11 sektörün 9 tanesi artıda"), altında
 * renk lejantı ve "En Koyu Renk" ölçek satırı duruyordu; sahibinin sözü:
 * "karmaşık olmuş, uzun açıklamalar okumayı azaltıyor". Lider ve geride
 * kalan matrisin kendisinde okunuyor (1A sütunu, sıralanabilir); yazıya
 * yalnız matrisin bir bakışta vermediği şey kalır: kaç sektör yükseldi.
 *
 * Etiket değerin işaretine göre doğru (ORTAK kural: "hepsi pozitifken
 * 'En Zayıf' değil"): hepsi yükseldiyse "hepsi", hiçbiri yükselmediyse
 * "hiçbiri" kalıbı; ölçülemeyen durumda (iki değerden az) cümle yok.
 * Sayım `sectorLeaders` ile aynı kaynaktan (lib/macro-visual.ts).
 */
export type BreadthCopy = { some: string; all: string; none: string };

export function sectorBreadthLine(
  counts: { up: number; total: number } | null,
  copy: BreadthCopy,
): string | null {
  if (!counts || counts.total < 2) return null;
  const { up, total } = counts;
  const template = up >= total ? copy.all : up <= 0 ? copy.none : copy.some;
  return template.replace("{up}", String(up)).replace("{total}", String(total));
}
