/**
 * Bilançolar · Takvim — telefonun haftalık ajandası (19 Aralık 2026, mobil
 * tur 3; sahibinin sözü: "bir bakışta haftayı anlayamıyoruz, kayınca
 * deneyim kötü, kartlar çok kötü"). Ekranın kararları burada, saf
 * fonksiyonlar olarak; çizim `components/earnings/agenda/`.
 *
 * - Gün şeridi: her gün sayı, en büyük üç şirketin logosu ve pencere
 *   ayrımı (açılış öncesi / kapanış sonrası sayısı ikonla). Çubuk yok.
 * - Seçili gün: pencere başına öne çıkan şirketler satır, kalanlar aynı
 *   boyda kompakt rozet. Takip edilen şirket her zaman satırda ve başta.
 * - Tepe cümlesi veriden, kodla.
 *
 * Veri `getEarningsWeek` → `schedule` (haftanın TAM takvimi, ikinci pay
 * sınıfı hariç); yeni sorgu yok.
 */
import type { ScheduleRow } from "@/lib/earnings-week";

/** Bilançonun günün hangi penceresine düştüğü; saati duyurulmamışta `other`. */
export type AgendaWindow = "bmo" | "dmh" | "amc" | "other";

export const AGENDA_WINDOWS: readonly AgendaWindow[] = ["bmo", "dmh", "amc", "other"];

export function agendaWindow(hour: string | null | undefined): AgendaWindow {
  const key = hour?.trim().toLowerCase();
  return key === "bmo" || key === "amc" || key === "dmh" ? key : "other";
}

/** Satıra çıkmak için piyasa değeri tabanı (orta ölçek tabanı; takvim
    listesinin kart eşiğiyle aynı — `EarningsCalendar` → `MID_MIN_CAP`). */
export const FEATURED_MIN_CAP = 2e9;
/** Pencere başına en çok bu kadar satır; fazlası rozet olur. Takip edilen
    şirket tavana takılmaz (okurun kendi listesi kaybolmasın). */
export const FEATURED_PER_WINDOW = 6;
/** Gün şeridindeki logo sayısı. */
export const STRIP_LEADERS = 3;

type Row = Pick<ScheduleRow, "symbol" | "hour" | "marketCap" | "spotlight">;

export type AgendaGroup<T extends Row> = {
  window: AgendaWindow;
  /** Logolu, okunur satır: takip edilen, adla seçilen ya da orta ölçek üstü. */
  featured: T[];
  /** Kompakt rozet: kalanlar, piyasa değerine göre. */
  compact: T[];
};

export type AgendaDayPlan<T extends Row> = {
  total: number;
  counts: Record<AgendaWindow, number>;
  /** Şeritteki logolar: piyasa değeri en büyük üç (önce logolular). */
  leaders: T[];
  watched: number;
  groups: AgendaGroup<T>[];
};

/** Takip edilen önce, sonra piyasa değeri (bilinmeyen sona), eşitlikte sembol. */
export function agendaOrder<T extends Row>(rows: readonly T[], watch: ReadonlySet<string>): T[] {
  return [...rows].sort((a, b) => {
    const wa = watch.has(a.symbol) ? 1 : 0;
    const wb = watch.has(b.symbol) ? 1 : 0;
    if (wa !== wb) return wb - wa;
    const ca = a.marketCap ?? -1;
    const cb = b.marketCap ?? -1;
    if (ca !== cb) return cb - ca;
    return a.symbol.localeCompare(b.symbol);
  });
}

/** Bir günün ajandası. `hasLogo` depodaki logoyu sorar (`listLogoSrc`);
    saf kalsın diye dışarıdan gelir. */
export function planAgendaDay<T extends Row>(
  rows: readonly T[],
  watch: ReadonlySet<string>,
  hasLogo: (symbol: string) => boolean,
  perWindow: number = FEATURED_PER_WINDOW,
): AgendaDayPlan<T> {
  const seen = new Set<string>();
  const unique = rows.filter((row) => (seen.has(row.symbol) ? false : (seen.add(row.symbol), true)));
  const counts: Record<AgendaWindow, number> = { bmo: 0, dmh: 0, amc: 0, other: 0 };
  for (const row of unique) counts[agendaWindow(row.hour)] += 1;

  const byCap = agendaOrder(unique, new Set());
  const logoed = byCap.filter((row) => hasLogo(row.symbol));
  const leaders = [...logoed, ...byCap.filter((row) => !hasLogo(row.symbol))].slice(0, STRIP_LEADERS);

  const groups: AgendaGroup<T>[] = [];
  for (const window of AGENDA_WINDOWS) {
    const list = agendaOrder(unique.filter((row) => agendaWindow(row.hour) === window), watch);
    if (list.length === 0) continue;
    const featured: T[] = [];
    const compact: T[] = [];
    for (const row of list) {
      const isWatched = watch.has(row.symbol);
      const notable = hasLogo(row.symbol) && ((row.marketCap ?? 0) >= FEATURED_MIN_CAP || row.spotlight);
      const room = featured.filter((item) => !watch.has(item.symbol)).length < perWindow;
      if (isWatched || (notable && room)) featured.push(row);
      else compact.push(row);
    }
    groups.push({ window, featured, compact });
  }

  return {
    total: unique.length,
    counts,
    leaders,
    watched: unique.filter((row) => watch.has(row.symbol)).length,
    groups,
  };
}

/** Şeritteki pencere ayrımı: açılış öncesi ve kapanış sonrası (seans içi
    açılış öncesine yakın sayılmaz, kendi sayısıyla `dmh`). İkisi de boşsa
    saati belirsizlerin sayısı tek başına. En çok iki parça: 60 piksellik
    karoya üç sayı sığmıyor (ölçü `AgendaStrip`). */
export function stripSplit(counts: Record<AgendaWindow, number>): { window: AgendaWindow; count: number }[] {
  const parts = (["bmo", "amc"] as const)
    .filter((window) => counts[window] > 0)
    .map((window) => ({ window, count: counts[window] }));
  if (parts.length > 0) return parts;
  if (counts.dmh > 0) return [{ window: "dmh", count: counts.dmh }];
  return counts.other > 0 ? [{ window: "other", count: counts.other }] : [];
}

/** Açılışta seçili gün: bugün (açık ve bilançolu) → sonraki ilk bilançolu
    açık gün → haftanın ilk bilançolu açık günü → ilk gün. */
export function initialAgendaDay(
  days: readonly { date: string; closed: boolean; total: number }[],
  today: string,
): string | null {
  const open = days.filter((day) => !day.closed && day.total > 0);
  return (open.find((day) => day.date >= today) ?? open[0] ?? days[0])?.date ?? null;
}

/** En kalabalık açık gün; eşitlikte önce gelen. Hiç bilanço yoksa null. */
export function busiestDay<D extends { date: string; closed: boolean; total: number }>(days: readonly D[]): D | null {
  let best: D | null = null;
  for (const day of days) {
    if (day.closed || day.total === 0) continue;
    if (!best || day.total > best.total) best = day;
  }
  return best;
}

export type AgendaLeadWords = {
  /** "{count}" yer tutuculu baş: "Gelecek hafta {count} bilanço var". */
  head: string;
  /** "; en yoğun gün {day}" */
  busiest: string;
  /** "; takip ettiğin {count} şirket açıklıyor" */
  watched: string;
  empty: string;
};

/**
 * Tepedeki tek kısa cümle. Okurun kendi listesi en yoğun günden önemli:
 * takip edilen şirket varsa cümle onu söyler, yoksa en yoğun günü.
 * "Gelecek hafta 33 bilanço var; en yoğun gün Pazartesi."
 */
export function agendaLead({
  total,
  busiest,
  watched,
  words,
  formatCount,
}: {
  total: number;
  busiest: string | null;
  watched: number;
  words: AgendaLeadWords;
  formatCount: (value: number) => string;
}): string {
  if (total === 0) return words.empty;
  const head = words.head.replace("{count}", formatCount(total));
  if (watched > 0) return `${head}${words.watched.replace("{count}", formatCount(watched))}.`;
  if (busiest) return `${head}${words.busiest.replace("{day}", busiest)}.`;
  return `${head}.`;
}
