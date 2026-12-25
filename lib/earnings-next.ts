import { cache } from "react";
import { getNextEarnings, loadTimingHabits, nextReportOf, type CalendarRow, type NextReport } from "./data";
import { dropDoubtfulWindows } from "./earnings-dates";
import { addEtDays, todayEt } from "./market-hours";
import { getEarningsCalendar } from "./providers/finnhub";
import { withTimeout } from "./providers/timeout";
import type { EarningsEntry } from "./providers/types";

/**
 * Sembolün bilanço geçmişi + geleceği, sağlayıcıdan (geçmiş ~13 ay, gelecek
 * ~13 ay: ileri F/K dört çeyreğin beklentisini okuyor; 6 saat önbellekli). Yerel tablo yalnız yakın aralığı tutar.
 */
export async function symbolEarnings(symbol: string): Promise<EarningsEntry[]> {
  const today = todayEt();
  const result = await getEarningsCalendar(addEtDays(today, -400), addEtDays(today, 400), symbol);
  return result.ok ? result.data : [];
}

/** Sayfanın kabuğu yedeği en çok bu kadar bekler; geç gelen yanıt önbelleğe
    düşer, sonraki istek onu okur. */
const FALLBACK_WAIT_MS = 2_500;

/** `listed`: satır yerel tabloda mı (oylama yalnız o satırlara açılır). */
export type NextRow = CalendarRow & { listed: boolean };

/**
 * TEK ŞİRKETLİK EKRANLARIN sıradaki bilançosu: yerel takvim, yoksa sağlayıcı.
 *
 * 24 Aralık denetimi: /hisse/NVDA "23 Şubat" yazarken /bilancolar/nvda
 * "Takvimde Tarih Yok" diyordu, çünkü yedek yalnız bir karttaydı. Listeler
 * ve taramalar `getNextEarnings`te kalır: sembol başına sağlayıcı isteği
 * orada kotayı yerdi. Çağıran, sembolün gerçek olduğunu ya da hız sınırından
 * geçtiğini ÖNCE bilmeli: uydurma adres sağlayıcı isteği harcamasın.
 */
export const getNextRow = cache(async function getNextRow(symbol: string): Promise<NextRow | null> {
  const own = await getNextEarnings(symbol);
  if (own) return { ...own, listed: true };
  const today = todayEt();
  const [rows, habits] = await Promise.all([
    withTimeout(symbolEarnings(symbol), FALLBACK_WAIT_MS).catch(() => []),
    loadTimingHabits(),
  ]);
  const found = dropDoubtfulWindows(rows, habits, today)
    .filter((row) => row.symbol === symbol && row.reportDate >= today && row.epsActual === null && row.revenueActual === null)
    .sort((a, b) => a.reportDate.localeCompare(b.reportDate))[0];
  return found ? { ...found, id: `${symbol}|${found.reportDate}`, updatedAt: new Date(), listed: false } : null;
});

export async function getNextReportFor(symbol: string): Promise<NextReport | null> {
  const row = await getNextRow(symbol.toUpperCase());
  return row ? nextReportOf(row) : null;
}
