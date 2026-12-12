import { dayLabel, laneOf, type ScheduleDay, type ScheduleRow, type WeekLane } from "@/lib/earnings-week";
import type { Locale } from "@/lib/i18n/config";
import { listLogoSrc } from "@/lib/logos";

type Scope = "all" | WeekLane;
const scopes: Scope[] = ["all", "bmo", "amc", "other"];

/** Rakamların kaynağı görsele seçilen şirketler değil, açılır listenin
 * satırları da dahil tam takvim. Yalnızca üç tanıtıcı logo ve sembol
 * istemciye iner. Sıralamada takvimin önce takip, sonra büyüklük kuralı
 * korunur. Logosu olmayan şirketler de sayılır ve listede kalır. */
function preview(rows: ScheduleRow[]) {
  const ranked = [...rows].sort((a, b) =>
    Number(b.spotlight) - Number(a.spotlight) ||
    (b.marketCap ?? 0) - (a.marketCap ?? 0) ||
    a.symbol.localeCompare(b.symbol),
  );
  const logos = ranked.map(({ symbol, name }) => ({ symbol, name, src: listLogoSrc(symbol) }));
  // Günün vitrini gerçek logolara öncelik verir. Kapsam ve sıralama tam
  // listede sabit kalır, tanıtım alanında boş yuva oluşturulmaz.
  return [...logos.filter((row) => row.src), ...logos.filter((row) => !row.src)].slice(0, 3);
}

export function weekOverview(schedule: ScheduleDay[], locale: Locale) {
  const unique: Record<Scope, Set<string>> = {
    all: new Set(), bmo: new Set(), amc: new Set(), other: new Set(),
  };
  const days = schedule.map(({ date, closed, listed, rest }) => {
    const all = [...listed, ...rest.bmo, ...rest.amc, ...rest.other];
    const sessions: Record<WeekLane, ScheduleRow[]> = { bmo: [], amc: [], other: [] };
    for (const row of all) {
      const lane = laneOf(row.hour);
      sessions[lane].push(row);
      // Haftalık sayı getEarningsWeek.total gibi benzersiz şirket sayısı.
      // İki tarihte bulunan aynı ad kendi gününde takvimle tutarlı kalır.
      if (!unique.all.has(row.symbol)) {
        unique.all.add(row.symbol);
        unique[lane].add(row.symbol);
      }
    }
    const segment = (rows: ScheduleRow[]) => ({ count: rows.length, logos: preview(rows) });
    return {
      date, closed: !!closed, label: dayLabel(date, locale),
      all: segment(all), bmo: segment(sessions.bmo), amc: segment(sessions.amc), other: segment(sessions.other),
    };
  });
  const filters = scopes.map((key) => ({
    key, count: unique[key].size, peak: Math.max(0, ...days.map((day) => day[key].count)),
  }));
  return { days, filters };
}

export type WeekOverviewData = ReturnType<typeof weekOverview>;
