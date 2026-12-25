/** Fed hedef aralığının saf hesabı; veri tarafı `getFedTarget` (lib/macro-data.ts). */

export type FedTarget = {
  lower: number;
  upper: number;
  date: string;
  fetchedAt: Date;
  /** Bu aralığın yürürlüğe girdiği gün; pencerede değişmediyse null. */
  since: string | null;
  previous: { lower: number; upper: number } | null;
  /** Üst uç, ay sonları: basamaklı çizgi. */
  trail: { date: string; value: number }[];
};

type Point = { date: string; value: number };

/**
 * Günlük iki uçtan yürürlükteki aralık, başlangıcı ve bir önceki aralık (saf).
 * İki uç AYNI GÜNÜN gözlemi olmalı: biri güncellenip öteki bir gün geride
 * kalırsa aralık iki ayrı kararın yarısından kurulurdu.
 */
export function targetFrom(upper: Point[], lower: Point[]): Omit<FedTarget, "fetchedAt"> | null {
  const last = upper.at(-1);
  if (!last || lower.at(-1)?.date !== last.date) return null;
  const lows = new Map(lower.map((point) => [point.date, point.value]));
  const days = upper.flatMap((point) => {
    const low = lows.get(point.date);
    return low === undefined ? [] : [{ date: point.date, upper: point.value, lower: low }];
  });
  const now = days.at(-1)!;
  const before = days.findLastIndex((day) => day.upper !== now.upper || day.lower !== now.lower);
  const months = new Map(upper.map((point) => [point.date.slice(0, 7), point]));
  return {
    lower: now.lower,
    upper: now.upper,
    date: now.date,
    since: before === -1 ? null : days[before + 1].date,
    previous: before === -1 ? null : { lower: days[before].lower, upper: days[before].upper },
    trail: [...months.values()],
  };
}

/**
 * KARAR GÜNÜ: FRED yeni aralığı ertesi gün yazıyor; o arada gün akışı yeni
 * kararı, ana sayfa hücresi eskisini gösterirdi. Bülten FRED'in son gününden
 * yeni ya da aynı günlüyse karar geçerlidir. Yürürlük kararın ertesi günü.
 */
export function withDecision<T extends Omit<FedTarget, "fetchedAt">>(
  target: T,
  decision: { date: string; effective: string; lower: number; upper: number } | null,
): T {
  if (!decision || decision.date < target.date) return target;
  if (decision.lower === target.lower && decision.upper === target.upper) return target;
  return {
    ...target,
    lower: decision.lower,
    upper: decision.upper,
    date: decision.date,
    since: decision.effective,
    previous: { lower: target.lower, upper: target.upper },
    trail: [...target.trail.filter((point) => point.date.slice(0, 7) !== decision.date.slice(0, 7)), { date: decision.date, value: decision.upper }],
  };
}
