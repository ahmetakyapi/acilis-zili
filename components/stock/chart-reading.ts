/** Fiyat, teknik ve karşılaştırma grafiklerinde aynı klavye davranışı.
 * undefined tarayıcıya bırakır, null açık okumayı kapatır. İlk sol
 * ok son, ilk sağ ok ilk gerçek barı seçer. */
export function barKeyIndex(
  key: string,
  active: number | null,
  count: number,
  shift = false,
): number | null | undefined {
  if (count < 1) return undefined;
  const step = shift ? 5 : 1;
  switch (key) {
    case "ArrowLeft":
      return active === null ? count - 1 : Math.max(0, active - step);
    case "ArrowRight":
      return active === null ? 0 : Math.min(count - 1, active + step);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "Escape":
      return null;
    default:
      return undefined;
  }
}

/**
 * 1G ve 1H'de son barlar tek borsadan (IEX), öncesi konsolide (SIP).
 * Bunları aynı hacim ölçeğine koymak seans sonunda sahte bir düşüş üretir.
 * Günlük ve haftalık barlarda tek kaynak var. Boş veri ile sıfırı ayır.
 */
export function canPlotVolume(
  range: import("@/lib/providers/types").ChartRange,
  bars: readonly { volume: number }[],
): boolean {
  return range !== "1D" && range !== "1W" && bars.length >= 2 &&
    bars.every(({ volume }) => Number.isFinite(volume) && volume >= 0) &&
    bars.some(({ volume }) => volume > 0);
}

/** Bir günlük açılış fiyatı, önceki seansın kapanışı yerine geçemez.
 * Seanslar arası boşluğu yok saymak günlük getiriyi değiştirir. */
export function chartReturnPct(price: number, reference: number | null): number | null {
  if (reference === null || !Number.isFinite(reference) || reference <= 0 || !Number.isFinite(price)) return null;
  return ((price - reference) / reference) * 100;
}
