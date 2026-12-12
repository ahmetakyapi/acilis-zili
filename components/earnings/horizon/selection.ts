import type { WeekLane } from "@/lib/earnings-week";

type Tile = { symbol: string; scale: number };
type Day<T extends Tile = Tile> = {
  date: string;
  closed: boolean;
  count: number;
  lanes: Record<WeekLane, T[]>;
};

/** Yalnız ekranda görünen karolar seçilebilir. Bir günün son karosu
 *  süzülünce diğer günden bir şirketi bu güne taşımamak gerekir. */
export function selectedTile<T extends Tile>(day?: Day<T>, selected?: string | null): T | null {
  if (!day || day.closed) return null;
  const tiles = [...day.lanes.bmo, ...day.lanes.amc, ...day.lanes.other];
  return tiles.find((tile) => tile.symbol === selected) ??
    tiles.reduce<T | null>((best, tile) => !best || tile.scale > best.scale ? tile : best, null);
}

/** Önce yaklaşan, sonra geçmiş günler. Logosu olan hiç şirket yoksa
 *  sayıdan tam listeye gidilebilen bir gün aç. */
export function openingDay<D extends Day>(days: D[], today: string, peak?: string): D | null {
  const open = days.filter((day) => !day.closed);
  const filled = open.filter((day) => selectedTile(day));
  const candidates = filled.length ? filled : open.filter((day) => day.count > 0);
  return candidates.find((day) => day.date >= today) ??
    candidates.find((day) => day.date === peak) ??
    candidates[0] ?? open.find((day) => day.date >= today) ?? open[0] ?? null;
}
