import { getHolidays, type AnalysisIndexRow } from "@/lib/data";
import { completedCloses, storyReaction } from "@/lib/earnings-story";
import { normalizeTiming } from "@/lib/expected-move";
import { addEtDays, getMarketStatus } from "@/lib/market-hours";
import { getDailyCloses } from "@/lib/providers/alpaca-options";

/** Bir ekranda en çok bu kadar satır ölçülür (sembol başına bir bar isteği). */
const MEASURED_MAX = 60;
/** Rapordan önceki kapanışa uzun hafta sonunda da yetişen pay. */
const LOOKBACK_DAYS = 10;

/**
 * Liste satırlarının fiyat tepkisi: ilk seans KAPANDIYSA barlardan ölçülen
 * kapanıştan kapanışa değişim (25 Aralık 2026).
 *
 * Kayıttaki `reaction_pct` analizin yazıldığı andaki hareket: açılış öncesi
 * raporda seans içi, kapanış sonrasında seans dışı fiyat. Liste ikisini tek
 * adla yan yana koyuyor ve ona göre sıralıyordu. `reactionMeasured` hangi
 * ölçünün basıldığını söyler, ad ona göre seçilir (`reactionName`). Seans
 * kapanmadıysa, pencere bilinmiyorsa ya da bar okunamazsa kayıt kalır.
 *
 * Kapanış, barın ÇEKİLDİĞİ ana göre tamamlanmış sayılır: önbellekteki
 * paketin son barı seans ortasında yazılmış olabilir.
 */
export async function withFirstSession(rows: readonly AnalysisIndexRow[]): Promise<AnalysisIndexRow[]> {
  const holidays = await getHolidays().catch(() => null);
  if (!holidays) return [...rows];
  const newest = new Set([...rows].sort((a, b) => b.reportDate.localeCompare(a.reportDate)).slice(0, MEASURED_MAX));
  return Promise.all(
    rows.map(async (row) => {
      const timing = normalizeTiming(row.timing);
      if (!newest.has(row) || !timing) return row;
      const bars = await getDailyCloses(row.symbol, addEtDays(row.reportDate, -LOOKBACK_DAYS)).catch(() => null);
      if (!bars?.ok) return row;
      const closes = completedCloses(bars.data, getMarketStatus(bars.fetchedAt, holidays));
      const move = storyReaction({ date: row.reportDate, timing }, [], closes);
      return move ? { ...row, reactionPct: move.movePct, reactionMeasured: true } : row;
    }),
  );
}
