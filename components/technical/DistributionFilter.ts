import type { SliceKey } from "./directory-data";
import type { TechnicalSnapshot } from "@/lib/technical";

type Filter = SliceKey | "all";

/** Yenilemede seçilen görüşün son şirketi de çıkabilir. Etkisiz bir
 * seçimde boş liste bırakmak yerine tüm takip listesine dön. */
export function distributionSelection<T extends { key: SliceKey }>(rows: T[], key: Filter) {
  const matches = key === "all" ? [] : rows.filter(row => row.key === key);
  return matches.length
    ? { active: key, visible: matches }
    : { active: "all" as const, visible: rows };
}

/** Yayındaki kapanışlardan üretilen bant taze işlemle aşılabilir. Bu
 * durumda fiyatı en yakın uca sabitlemek yeni tepeyi/dibi gizler. */
export function distributionRange(price: number | null, snapshot: Pick<TechnicalSnapshot, "sessions" | "low52" | "high52">) {
  const { sessions, low52: low, high52: high } = snapshot;
  if (!(sessions >= 252) || low === null || high === null || price === null
    || ![low, high, price].every(Number.isFinite)
    || low <= 0 || high <= low || price < low || price > high) return null;
  return { low, high, percent: 100 * (price - low) / (high - low) };
}
