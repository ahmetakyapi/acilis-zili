import { byDayRank } from "../fund-name";

/** Bilançonun açıklandığı pencere. Haftalık seçim "other" içinde seans
 *  içini de taşır; ufuk saati bilinen şirketi belirsiz göstermesin diye
 *  "dmh" ayrı okunur. */
export type ReportWindow = "bmo" | "dmh" | "amc" | "other";

export function reportWindow(hour: string | null): ReportWindow {
  const key = hour?.trim().toLowerCase();
  return key === "bmo" || key === "amc" || key === "dmh" ? key : "other";
}

/** Gün sütununda çizilen şirket sayısı. Yoğun günde (60+ bilanço) de
 *  sütun bu kadar satır: yükseklik sabit, fazlası "+N Şirket Daha". */
export const DAY_TOP = 3;

/**
 * GÜNÜN EN BÜYÜKLERİ (21 Aralık 2026, sahibinin sözü: "Cok karisik ve hic
 * gorsel durmuyo iyilestirmemiz gerek bu kabul edilemez"). Sütunun
 * şirketleri o günün TÜM açıklayanlarından PİYASA DEĞERİNE göre seçilir.
 * 29 Kasım'daki "logolu şirket önce" kuralı (eski `dayLeaders`) kalktı:
 * logolu küçük fonlar (EBF, ARKR, EFR, AFB) günün başına geçiyor ve hangi
 * raporun önemli olduğunu hiçbir şey söylemiyordu. Değeri bilinmeyen sona;
 * eşitlikte sembol sırası (çizim her istekte aynı). Aynı sembol iki kez
 * gelmez. Kapalı uçlu fonlar şirketlerden sonra (`byDayRank`).
 */
export function dayTop<R extends { symbol: string; marketCap: number | null; name?: string | null }>(
  rows: readonly R[],
  limit: number = DAY_TOP,
): R[] {
  const seen = new Set<string>();
  const out: R[] = [];
  const sorted = [...rows].sort(byDayRank);
  for (const row of sorted) {
    if (out.length >= limit) break;
    if (seen.has(row.symbol)) continue;
    seen.add(row.symbol);
    out.push(row);
  }
  return out;
}
