/**
 * BİLANÇO TARİHİ NE KADAR KESİN — saf kurallar (testi `tests/earnings-dates.test.ts`).
 *
 * 24 Aralık 2026 denetimi: sağlayıcının takvimindeki 11 duyurulu şirketin
 * 8'inde gün ya da pencere yanlış ya da eksikti ve site hepsini kesinmiş
 * gibi yazıyordu. Sağlayıcı tarihin tahmin mi duyuru mu olduğunu söylemiyor.
 * Üç kural:
 *   1. Tarih yalnız elle kayıt (şirketin duyurusu, kaynağıyla) doğrularsa
 *      kesin (`confirmed`); ötekilerin hepsi "Tahmini".
 *   2. Elle kayıt sağlayıcının önüne geçer; beklenti alanları sağlayıcının
 *      aynı çeyrek satırından kalır.
 *   3. Pencere, şirketin okunmuş bilançolarındaki pencereyle uyuşuyorsa
 *      yazılır, çelişiyorsa yazılmaz. Geçmişi bilinmeyen şirkette yalnız son
 *      `WINDOW_TRUST_DAYS` günde: 25 Aralık 2026'da sağlayıcı KO, WMT ve
 *      JPM'nin 2027 raporlarına "amc" diyordu (üçü de açılıştan önce
 *      açıklar); uzak tarihte alan bilgi değil dolgu. Yanlış saat,
 *      saatsizlikten kötü.
 */

type Dated = {
  symbol: string;
  reportDate: string;
  hour: string | null;
  epsActual: number | null;
  revenueActual: number | null;
};

type Manual = { symbol: string; reportDate: string; timing: string; status: string; closedReason: string | null };

export type DatedRow<T> = T & {
  /** Tarih ve pencere şirketin duyurusundan doğrulandı mı. */
  confirmed?: boolean;
};

/** Aynı çeyreğin raporu sayılan uzaklık (gerekçe `lib/earnings-overrides.ts`). */
const SAME_REPORT_DAYS = 45;

const dayGap = (a: string, b: string) =>
  Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;

const reported = (row: Pick<Dated, "epsActual" | "revenueActual">) => row.epsActual !== null || row.revenueActual !== null;

/** Sonucu gelmiş satır hiçbir elle kayıtla silinmez: rapor olmuş, sayısı var. */
export function applyManualDates<T extends Dated, M extends Manual>(
  provider: readonly T[],
  manual: readonly M[],
  synth: (row: M) => T,
): DatedRow<T>[] {
  let rows: DatedRow<T>[] = [...provider];
  for (const entry of manual) {
    const near = rows
      .filter((row) => row.symbol === entry.symbol && dayGap(row.reportDate, entry.reportDate) <= SAME_REPORT_DAYS)
      .sort((a, b) => dayGap(a.reportDate, entry.reportDate) - dayGap(b.reportDate, entry.reportDate));
    if (entry.status === "closed") {
      if (entry.closedReason !== "provider-match") continue;
      rows = rows.map((row) =>
        near.includes(row) && row.reportDate === entry.reportDate && row.hour === entry.timing ? { ...row, confirmed: true } : row);
      continue;
    }
    if (near.some(reported)) {
      /* Rapor o gün geldiyse doğrulanmış pencere sonuçtan sonra da durur. */
      rows = rows.map((row) =>
        near.includes(row) && row.reportDate === entry.reportDate ? { ...row, hour: entry.timing, confirmed: true } : row);
      continue;
    }
    rows = rows.filter((row) => !near.includes(row));
    rows.push({ ...(near[0] ?? synth(entry)), reportDate: entry.reportDate, hour: entry.timing, confirmed: true });
  }
  return rows.sort((a, b) => a.reportDate.localeCompare(b.reportDate));
}

/** Sembol → okunmuş bilançolarının penceresi. Çeyrekten çeyreğe değişen
    şirkette alışkanlık yok, kayıt da yok. */
export function timingHabits(rows: readonly { symbol: string; timing: string | null }[]): Record<string, string> {
  const seen = new Map<string, Set<string>>();
  for (const row of rows) {
    const timing = row.timing?.trim().toLowerCase();
    if (timing !== "bmo" && timing !== "amc") continue;
    const set = seen.get(row.symbol) ?? new Set<string>();
    seen.set(row.symbol, set.add(timing));
  }
  return Object.fromEntries([...seen].filter(([, set]) => set.size === 1).map(([symbol, set]) => [symbol, [...set][0]!]));
}

const WINDOW_TRUST_DAYS = 7;

export function dropDoubtfulWindows<T extends Dated>(
  rows: readonly DatedRow<T>[],
  habits: Record<string, string>,
  today: string,
): DatedRow<T>[] {
  return rows.map((row) => {
    if (!row.hour || row.confirmed) return row;
    const habit = habits[row.symbol];
    /* Sonuç gelince de sınanır: reddedilen pencere raporla geri dönmesin. */
    const settled = reported(row) || row.reportDate < today;
    const trusted = habit ? row.hour === habit : settled || dayGap(today, row.reportDate) <= WINDOW_TRUST_DAYS;
    return trusted ? row : { ...row, hour: null };
  });
}

/** Sağlayıcının sonuç yazmaya başladığı saat: ön seansın açılışı (04:00 ET). */
const RESULTS_FROM_MINUTES = 4 * 60;

/** Sonucu canlı sorulacak günler: bugün ve son işlem günü, yalnız o günde
    sonuçsuz satır varsa. Daha eskisi günlük koşunun tablosunda. */
export function pendingResultDays(
  rows: readonly Pick<Dated, "reportDate" | "epsActual" | "revenueActual">[],
  clock: { today: string; etMinutes: number; previous: string },
): string[] {
  const days = clock.etMinutes >= RESULTS_FROM_MINUTES ? [clock.previous, clock.today] : [clock.previous];
  return days.filter((day) => rows.some((row) => row.reportDate === day && !reported(row)));
}

type Result = Dated & { epsEstimate: number | null; revenueEstimate: number | null };

/** Canlı sonucu satıra işler; canlıda olmayan alan tablodakini silmez. */
export function fillResults<T extends Result & { confirmed?: boolean }>(rows: readonly T[], live: readonly Result[]): T[] {
  const byKey = new Map(live.filter(reported).map((row) => [`${row.symbol}|${row.reportDate}`, row]));
  if (byKey.size === 0) return [...rows];
  return rows.map((row) => {
    const hit = reported(row) ? undefined : byKey.get(`${row.symbol}|${row.reportDate}`);
    if (!hit) return row;
    return {
      ...row,
      hour: row.confirmed ? row.hour : (hit.hour ?? row.hour),
      epsActual: hit.epsActual,
      revenueActual: hit.revenueActual,
      epsEstimate: hit.epsEstimate ?? row.epsEstimate,
      revenueEstimate: hit.revenueEstimate ?? row.revenueEstimate,
    };
  });
}
