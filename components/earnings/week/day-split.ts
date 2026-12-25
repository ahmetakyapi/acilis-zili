/**
 * HAFTANIN TAKVİMİ: GÜNÜN İKİ KATI (21 Aralık 2026, sahibinin sözleri:
 * "Cok karisik ve hic gorsel durmuyo iyilestirmemiz gerek bu kabul
 * edilemez", "aylik da haftalik da falan hepsi tekrar kurgulanmali").
 *
 * Önceki sürüm günü üçe bölüyordu: adıyla listelenenler (takip/spotlight
 * önce, 12'ye kadar) ve altında pencere pencere logosuz sembol çipleri
 * ("Açılış Öncesi / Kapanış Sonrası / Saati Belirsiz"). Okur "HTD PDT DPG"
 * çiplerinden hiçbir şey okuyamıyordu ve aynı üç grup her günde tekrar
 * ediyordu. Şimdi iki kat, ikisi de PİYASA DEĞERİNE göre büyükten küçüğe
 * (bütün sekmelerin ortak sırası, `dayTop` ile aynı kural):
 *   - `main`: piyasa değeri ≥ 1 Mr $ olanlar, en çok `DAY_MAIN_MAX`;
 *     günde hiç büyük şirket yoksa en büyük `DAY_MAIN_FLOOR` tanesi.
 *   - `others`: kalanların hepsi, tek "Diğer N Şirket" açılırında.
 * Değeri bilinmeyen sona; eşitlikte sembol sırası (çizim her istekte aynı).
 * Aynı sembol aynı gün iki kez gelmez.
 */

export const DAY_MAIN_MIN_CAP = 1e9;
export const DAY_MAIN_MAX = 8;
export const DAY_MAIN_FLOOR = 3;

export function splitDayRows<R extends { symbol: string; marketCap: number | null; epsEstimate?: number | null; revenueEstimate?: number | null }>(
  rows: readonly R[],
): { main: R[]; others: R[] } {
  const seen = new Set<string>();
  const ordered = [...rows]
    .sort((a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1) || a.symbol.localeCompare(b.symbol))
    .filter((row) => {
      if (seen.has(row.symbol)) return false;
      seen.add(row.symbol);
      return true;
    });
  let cut = 0;
  while (cut < ordered.length && cut < DAY_MAIN_MAX && (ordered[cut].marketCap ?? 0) >= DAY_MAIN_MIN_CAP) cut++;
  if (cut === 0) {
    /* Sakin günün ilk üçü beklentisi olanlardan: değere göre başta kapalı
       uçlu fonlar geliyordu (HTD, PDT, DPG), onların bilançosu okunmuyor. */
    const followed = ordered.filter((row) => (row.epsEstimate ?? row.revenueEstimate ?? null) !== null).slice(0, DAY_MAIN_FLOOR);
    if (followed.length > 0) return { main: followed, others: ordered.filter((row) => !followed.includes(row)) };
    cut = Math.min(DAY_MAIN_FLOOR, ordered.length);
  }
  return { main: ordered.slice(0, cut), others: ordered.slice(cut) };
}
