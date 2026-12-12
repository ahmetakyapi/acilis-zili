/** Aynı birimdeki büyüklükler tek sıfırdan okunur. Tek yönlü dizide
 * sıfır en uçtadır, iki yönlü dizide iki kolun birim uzunluğu eşittir. */
export function barDomain(values: readonly number[]) {
  const maxUp = Math.max(0, ...values);
  const maxDown = Math.max(0, ...values.map(v => -v));
  const span = maxUp + maxDown || 1;
  return {
    maxUp, maxDown, span,
    zero: 100 * (maxDown / span),
    position(value: number) {
      return {
        left: 100 * ((maxDown + Math.min(0, value)) / span),
        width: 100 * (Math.abs(value) / span),
      };
    },
  };
}
