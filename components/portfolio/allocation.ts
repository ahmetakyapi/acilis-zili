/** Halkada ayrı dilim alan en büyük pozisyon sayısı; kalanı "Diğer". */
export const RING_SLICES = 4;
export type AllocationSlice = {
  key: string;
  label: string;
  symbol: string | null;
  logoUrl: string | null;
  pct: number;
  /** "Diğer" diliminde kaç sembol toplandı (lejant karosunda "+4"). */
  restCount?: number;
};

/** Pozisyonları halkanın dilimlerine indirir: en büyük dört + kalanın toplamı. */
export function allocationSlices(
  items: readonly { symbol: string; logoUrl: string | null; valueUsd: number | null }[],
  otherLabel: string,
): AllocationSlice[] {
  /* Aynı sembol iki kez alınmış olabilir (farklı tarihler): halkada tek
     dilim, çünkü soru "neyim var", "kaç alışım var" değil. */
  const bySymbol = new Map<string, { logoUrl: string | null; value: number }>();
  let total = 0;
  for (const item of items) {
    if (item.valueUsd === null || !Number.isFinite(item.valueUsd) || item.valueUsd <= 0) continue;
    const entry = bySymbol.get(item.symbol) ?? { logoUrl: item.logoUrl, value: 0 };
    entry.value += item.valueUsd;
    bySymbol.set(item.symbol, entry);
    total += item.valueUsd;
  }
  if (total <= 0) return [];
  const sorted = [...bySymbol.entries()].sort((a, b) => b[1].value - a[1].value);
  /* Pay ailesinde dört ton var; beşinci bir sembol gri tonu alsaydı "Diğer"
     dilimiyle karışırdı. Dördün ötesi tek dilim. */
  const head = sorted.slice(0, RING_SLICES);
  const rest = sorted.slice(head.length).reduce((sum, [, entry]) => sum + entry.value, 0);
  const slices: AllocationSlice[] = head.map(([symbol, entry]) => ({
    key: symbol,
    label: symbol,
    symbol,
    logoUrl: entry.logoUrl,
    pct: (entry.value / total) * 100,
  }));
  if (rest > 0)
    slices.push({
      key: "rest",
      label: otherLabel,
      symbol: null,
      logoUrl: null,
      pct: (rest / total) * 100,
      restCount: sorted.length - head.length,
    });
  return slices;
}

/** Sabit %0,9 aralık küçük pozisyonun tamamını siliyordu. En küçük
 * dilimin en çok beşte birini ayır. Sınırlar gerçek paylardan gelir. */
export function sliceLengths(slices: readonly AllocationSlice[]) {
  const gap = slices.length > 1 ? Math.min(0.9, ...slices.map(slice => slice.pct / 5)) : 0;
  let start = 0;
  return slices.map(slice => {
    const arc = { start, length: slice.pct - gap };
    start += slice.pct;
    return arc;
  });
}

/** Lejanttaki Diğer de dahil, yalnızca dilimlere giren tekil hisseler. */
export function pricedCount(slices: readonly AllocationSlice[]) {
  return slices.reduce((sum, slice) => sum + (slice.restCount ?? 1), 0);
}
