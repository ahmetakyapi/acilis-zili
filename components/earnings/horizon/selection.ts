import type { WeekLane } from "@/lib/earnings-week";

/** Haftalık seçim "other" içinde seans içini de taşır. Saati bilinen
 *  şirketi belirsiz göstermemek için ufukta ayrı bir pencere açılır. */
export const WINDOWS = ["bmo", "dmh", "amc", "other"] as const;
export type ReportWindow = typeof WINDOWS[number];

export function reportWindow(hour: string | null): ReportWindow {
  const key = hour?.trim().toLowerCase();
  return key === "bmo" || key === "amc" || key === "dmh" ? key : "other";
}

/** Logo seçimi ile seans sayısı ayrı kaynaklardan gelir. Önizlemede
 *  adı görünen şirket “+N” hesabına yeniden girmez. */
export function windowPreview(
  rows: readonly { symbol: string; marketCap: number | null; hour: string | null }[],
  window: ReportWindow,
  tiles: readonly { symbol: string }[],
) {
  const shown = new Set(tiles.map((tile) => tile.symbol));
  const rest = rows.filter((row) => reportWindow(row.hour) === window && !shown.has(row.symbol))
    .sort((a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1));
  const names = rest.slice(0, Math.max(0, 3 - shown.size)).map((row) => row.symbol);
  return { count: shown.size + rest.length, names, more: rest.length - names.length };
}

type Tile = { symbol: string; scale: number };
type Day<T extends Tile = Tile> = {
  date: string;
  closed: boolean;
  count: number;
  lanes: Record<WeekLane, T[]> & { dmh?: T[] };
};

/** Yalnız ekranda görünen karolar seçilebilir. Bir günün son karosu
 *  süzülünce diğer günden bir şirketi bu güne taşımamak gerekir. */
export function selectedTile<T extends Tile>(day?: Day<T>, selected?: string | null): T | null {
  if (!day || day.closed) return null;
  const tiles = WINDOWS.flatMap((key) => day.lanes[key] ?? []);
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

/** Gün sütununda kaç şirket satırı çizilir (karne sağlayıcı kotası bu
 *  tavanla sınırlı: beş gün × iki şirket). */
export const DAY_LEADERS = 2;

/** GÜNÜN ÖNDEKİLERİ (21 Aralık 2026, sahibinin sözü: "gereksiz boşluklar…
 *  alanları daha iyi kullansın ve çok daha görsel olsun"). Önce haftalık
 *  seçimin logolu şirketleri, yoksa günün tüm takviminden logolu en
 *  büyükler (29 Kasım: "logosuz şirketlere çok yer vermeyelim"). Logolu
 *  şirket yetmeyince kalan yuva logosuzların en büyüğüyle dolar: salı ve
 *  çarşamba sütununda yalnız çıplak "EPAC", "MLEC" sembolü duruyordu. Logosuz
 *  satır da aynı kalıpta (harf karosu, ad, piyasa değeri). Sıra piyasa
 *  değerine göre; değeri bilinmeyen sona. */
export function dayLeaders<R extends { symbol: string; marketCap: number | null }>(
  notable: readonly R[],
  full: readonly R[],
  hasLogo: (row: R) => boolean,
  limit = DAY_LEADERS,
): R[] {
  const byCap = (a: R, b: R) => (b.marketCap ?? -1) - (a.marketCap ?? -1);
  const logoed = notable.filter(hasLogo);
  const first = (logoed.length ? logoed : full.filter((row) => row.marketCap !== null && hasLogo(row))).slice().sort(byCap);
  const out: R[] = [];
  const seen = new Set<string>();
  const add = (row: R) => {
    if (out.length >= limit || seen.has(row.symbol)) return;
    seen.add(row.symbol);
    out.push(row);
  };
  first.forEach(add);
  [...notable, ...full].sort(byCap).forEach(add);
  return out.sort(byCap);
}
