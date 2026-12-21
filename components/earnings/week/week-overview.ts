import { reportWindow, dayTop, type ReportWindow } from "@/components/earnings/horizon/selection";
import { earningsHref } from "@/lib/earnings-company";
import { dayLabel, laneOf, type ScheduleDay, type ScheduleRow, type WeekLane } from "@/lib/earnings-week";
import type { Locale } from "@/lib/i18n/config";
import { listLogoSrc } from "@/lib/logos";
import { formatMoneyCompact } from "@/lib/utils";

type Scope = "all" | WeekLane;
const scopes: Scope[] = ["all", "bmo", "amc", "other"];

/** Rakamların kaynağı görsele seçilen şirketler değil, açılır listenin
 * satırları da dahil tam takvim. Yalnızca günün en büyük üç şirketi
 * istemciye iner. Logosu olmayan şirketler de sayılır ve listede kalır.
 *
 * SIRA PİYASA DEĞERİ (21 Aralık 2026, sahibinin sözü: "Cok karisik ve hic
 * gorsel durmuyo iyilestirmemiz gerek bu kabul edilemez"). Eski vitrin
 * önce takip/spotlight, sonra LOGOLU şirketleri öne alıyordu; logolu küçük
 * fonlar günün başına geçiyordu. Artık ufukla aynı kural (`dayTop`,
 * horizon/selection.ts): büyükten küçüğe, logo sırayı değiştirmez. */
function preview(rows: ScheduleRow[], locale: Locale) {
  return dayTop(rows).map((row) => ({
    symbol: row.symbol,
    name: row.name && row.name !== row.symbol ? row.name : null,
    src: listLogoSrc(row.symbol),
    cap: row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : null,
    window: reportWindow(row.hour) as ReportWindow,
    href: earningsHref(row.symbol),
  }));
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
    const segment = (rows: ScheduleRow[]) => ({ count: rows.length, top: preview(rows, locale) });
    return {
      date, closed: !!closed, label: dayLabel(date, locale),
      all: segment(all), bmo: segment(sessions.bmo), amc: segment(sessions.amc), other: segment(sessions.other),
    };
  });
  const filters = scopes.map((key) => ({ key, count: unique[key].size }));
  return { days, filters };
}

export type WeekOverviewData = ReturnType<typeof weekOverview>;
export type WeekOverviewCompany = WeekOverviewData["days"][number]["all"]["top"][number];
