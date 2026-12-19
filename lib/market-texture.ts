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

/** Bir sıralama ucunun başlığı. `side` hangi uç olduğunu söyler. */
export type PickLabel =
  | "topUp" /* hepsi artıda, en çok yükselenler */
  | "leastDown" /* hepsi ekside, en az düşenler */
  | "strongest" /* karışık, güçlü uç */
  | "topDown" /* hepsi ekside, en çok düşenler */
  | "leastUp" /* hepsi artıda, en az yükselenler */
  | "weakest"; /* karışık, zayıf uç */

/**
 * Ucun başlığı ve tonu. Uçtaki BÜTÜN değerler aynı işaretteyse söz o
 * yönü adlandırır ve ton o yöndür; biri bile ters (ya da sıfır) ise söz
 * "En Güçlü / En Zayıf"a döner ve ton nötrdür — yeşil sayının üstünde
 * kırmızı ok, kırmızı sayının üstünde yeşil ok olmaz.
 */
export function pickLabel(side: "up" | "down", values: readonly number[]): { label: PickLabel; tone: Tone } {
  const allUp = values.length > 0 && values.every((value) => value > 0);
  const allDown = values.length > 0 && values.every((value) => value < 0);
  if (side === "up") {
    if (allUp) return { label: "topUp", tone: "up" };
    if (allDown) return { label: "leastDown", tone: "down" };
    return { label: "strongest", tone: "flat" };
  }
  if (allDown) return { label: "topDown", tone: "down" };
  if (allUp) return { label: "leastUp", tone: "up" };
  return { label: "weakest", tone: "flat" };
}

/** Uç tema kartının başlığı: en güçlü ya da en zayıf tema, medyanın işaretine göre. */
export type ThemeEndLabel = "strongest" | "leastDown" | "weakest" | "leastUp";

export function themeEndLabel(end: "top" | "bottom", median: number | null): ThemeEndLabel {
  if (end === "top") return median !== null && median < 0 ? "leastDown" : "strongest";
  return median !== null && median > 0 ? "leastUp" : "weakest";
}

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
