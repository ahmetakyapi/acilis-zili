/**
 * Sektörler ve Temalar bandının söz kararları — saf, test edilir
 * (`components/today/home/MarketTexture.tsx`, `tests/market-texture.test.ts`).
 *
 * NEDEN AYRI DOSYA (19 Aralık 2026, sahibinin sözü telefon ekran
 * görüntüsüyle: "burası da daha görsel ve daha anlaşılabilir olmalı").
 * Bütün sektörlerin yükseldiği bir günde sağ sütun "↓ En Zayıf" başlığı
 * ve kırmızı okla yeşil +%0,13 / +%0,20 gösteriyordu; temalarda da "En
 * Zayıf Tema" yeşil ▲ +%0,24 taşıyordu. Söz ile sayı çelişince okur sayıya
 * değil söze takılıyor. Kural: başlığın sözü, oku ve rengi DEĞERLERİN
 * İŞARETİNDEN gelir; uçtaki değerler aynı yönde değilse söz nötr kalır.
 */

export type Tone = "up" | "down" | "flat";

/** Günün genişlik hükmü: on bir sektörün kaçı aynı yöne gitti. */
export type BreadthVerdict = "broadUp" | "leanUp" | "mixed" | "leanDown" | "broadDown";

/**
 * EŞİKLER. Geniş tabanlı = sayılan fonların en az %80'i aynı yönde (on
 * birde dokuz). Yükselen ile düşen arasında en çok bir fark varsa (6–5,
 * 5–5) karışık; aradaki her şey ağırlıklı. Yatay fonlar iki tarafa da
 * sayılmaz ama paydada kalır: 8 yükselen + 3 yatay "geniş tabanlı" değil.
 */
export const BROAD_SHARE = 0.8;

export function breadthVerdict(up: number, down: number, total: number): { verdict: BreadthVerdict; tone: Tone } {
  if (total <= 0) return { verdict: "mixed", tone: "flat" };
  if (up / total >= BROAD_SHARE) return { verdict: "broadUp", tone: "up" };
  if (down / total >= BROAD_SHARE) return { verdict: "broadDown", tone: "down" };
  if (Math.abs(up - down) <= 1) return { verdict: "mixed", tone: "flat" };
  return up > down ? { verdict: "leanUp", tone: "up" } : { verdict: "leanDown", tone: "down" };
}
