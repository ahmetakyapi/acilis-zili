import { cn } from "@/lib/utils";

/**
 * Kavramın kendi notasyonunu taşıyan karo — σ, ETF, 4×, EPS.
 *
 * Marka karosuyla aynı zemin, kenar ve gölgeyi kullanır: rehber sayfası
 * ürünün geri kalanından kopuk bir "blog" gibi durmasın diye. Mürekkep
 * `--mark-ink`, `--on-primary` değil — o koyu temada koyu lacivert ve
 * lacivert karoda işaret kayboluyordu. İkon
 * kütüphanesi kasten kullanılmadı; bir kavramı en iyi kendi işareti anlatır
 * ve genel amaçlı bir ikon seti burada hep yaklaşık kalıyor.
 */
export function GlyphTile({
  glyph,
  size = 52,
  className,
}: {
  glyph: string;
  size?: number;
  className?: string;
}) {
  // Uzun işaretler (ETF, EPS, Fed) küçülür ki karo taşmasın.
  /* METİN TABANI 12 (10 Kasım, telefon turu). 36 piksellik karoda üç
     harfli işaret 10,08 pikseldi ("F/K", "Mr$", "ETF", "TÜFE": 19 ekranın
     dibindeki rehber kartlarında, ölçüldü 390). Punto 12'nin altına inmez;
     sığmayan uzun işarette (beş harf: "IE↔US", "Beyan") KARO genişler
     (`minWidth` + yatay dolgu), harf küçülmez. Çağıranlar da büyüdü
     (GuideHint 36 → 44). */
  const fontSize = Math.max(
    12,
    glyph.length >= 3 ? size * 0.28 : glyph.length === 2 ? size * 0.36 : size * 0.46,
  );

  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center font-semibold tracking-[var(--track-title)]",
        className,
      )}
      style={{
        minWidth: size,
        height: size,
        paddingInline: glyph.length >= 3 ? 4 : 0,
        whiteSpace: "nowrap",
        borderRadius: size / 3,
        background: "var(--mark-gradient)",
        boxShadow: "var(--mark-shadow), inset 0 0 0 1px var(--mark-edge)",
        color: "var(--mark-ink)",
        fontSize,
      }}
    >
      {glyph}
    </span>
  );
}
