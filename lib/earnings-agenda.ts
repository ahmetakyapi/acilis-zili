/**
 * Bilançolar · Takvim — telefonun haftalık ajandası (19 Aralık 2026, mobil
 * tur 3; sahibinin sözü: "bir bakışta haftayı anlayamıyoruz, kayınca
 * deneyim kötü, kartlar çok kötü"). Ekranın kararları burada, saf
 * fonksiyonlar olarak; çizim `components/earnings/agenda/`.
 *
 * - Gün şeridi: gün, şirket sayısı ve tek yoğunluk çubuğu (1 Ocak 2027;
 *   üst üste logolar ve ikonlu sayılar kalktı, gerekçe `AgendaView.tsx`).
 *   Pencere ayrımı yalnız ekran okuyucuya okunur (`stripSplit`).
 * - Seçili gün: pencere başına büyükten küçüğe en az üç satır, kalan
 *   şirketler katlı. Takip edilen şirket her zaman satırda ve başta.
 * - Tepe cümlesi veriden, kodla.
 *
 * Veri `getEarningsWeek` → `schedule` (haftanın TAM takvimi, ikinci pay
 * sınıfı hariç); yeni sorgu yok.
 */
import { isFundName } from "@/components/earnings/fund-name";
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
/** Büyük şirketi az pencerede de bu kadar satır (1 Ocak 2027). Canlıda
    "Saat Belirsiz 29" gibi tatil haftası grupları yalnız iki harfli
    kutulardan oluşuyordu; okur kimin açıkladığını göremiyordu. Kalan ilk
    şirketler adıyla satıra çıkar, önce logosu olanlar. */
export const FEATURED_MIN_ROWS = 3;

type Row = Pick<ScheduleRow, "symbol" | "hour" | "marketCap" | "spotlight"> & { name?: string | null };

export type AgendaGroup<T extends Row> = {
  window: AgendaWindow;
  /** Okunur satır: takip edilen, adla seçilen, orta ölçek üstü; yetmezse ilk sıradakiler. */
  featured: T[];
  /** Katlı gelenler, aynı sırada. */
  compact: T[];
};

export type AgendaDayPlan<T extends Row> = {
  total: number;
  counts: Record<AgendaWindow, number>;
  watched: number;
  groups: AgendaGroup<T>[];
};

/** Takip edilen önce, şirket kapalı uçlu fondan önce (`isFundName`, gün
    listelerinin ortak kuralı), sonra piyasa değeri (bilinmeyen sona),
    eşitlikte sembol. */
export function agendaOrder<T extends Row>(rows: readonly T[], watch: ReadonlySet<string>): T[] {
  return [...rows].sort((a, b) => {
    const wa = watch.has(a.symbol) ? 1 : 0;
    const wb = watch.has(b.symbol) ? 1 : 0;
    if (wa !== wb) return wb - wa;
    const fund = Number(isFundName(a.name)) - Number(isFundName(b.name));
    if (fund !== 0) return fund;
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

  const groups: AgendaGroup<T>[] = [];
  for (const window of AGENDA_WINDOWS) {
    const list = agendaOrder(unique.filter((row) => agendaWindow(row.hour) === window), watch);
    if (list.length === 0) continue;
    /* Logosuz büyük şirket de satırda (1 Ocak 2027): eskiden logosu depoda
       olmayan 14 Mr $'lık şirket, küçük fonlarla aynı kutuya düşüyordu. */
    const chosen = new Set<string>();
    let room = perWindow;
    for (const row of list) {
      if (watch.has(row.symbol)) chosen.add(row.symbol);
      else if (room > 0 && !isFundName(row.name) && ((row.marketCap ?? 0) >= FEATURED_MIN_CAP || row.spotlight)) {
        chosen.add(row.symbol);
        room -= 1;
      }
    }
    const waiting = list.filter((row) => !chosen.has(row.symbol));
    for (const row of [...waiting.filter((item) => hasLogo(item.symbol)), ...waiting.filter((item) => !hasLogo(item.symbol))]) {
      if (chosen.size >= FEATURED_MIN_ROWS) break;
      chosen.add(row.symbol);
    }
    // Tek şirket için katlama açılmaz: "1 Şirket Daha" satırın kendisi kadar yer tutar.
    if (list.length - chosen.size === 1) for (const row of list) chosen.add(row.symbol);
    groups.push({
      window,
      featured: list.filter((row) => chosen.has(row.symbol)),
      compact: list.filter((row) => !chosen.has(row.symbol)),
    });
  }

  return {
    total: unique.length,
    counts,
    watched: unique.filter((row) => watch.has(row.symbol)).length,
    groups,
  };
}

/** Gün karosunun ekran okuyucu metnindeki pencere ayrımı: açılış öncesi ve kapanış sonrası (seans içi
    açılış öncesine yakın sayılmaz, kendi sayısıyla `dmh`). İkisi de boşsa
    saati belirsizlerin sayısı tek başına. */
export function stripSplit(counts: Record<AgendaWindow, number>): { window: AgendaWindow; count: number }[] {
  const parts = (["bmo", "amc"] as const)
    .filter((window) => counts[window] > 0)
    .map((window) => ({ window, count: counts[window] }));
  if (parts.length > 0) return parts;
  if (counts.dmh > 0) return [{ window: "dmh", count: counts.dmh }];
  return counts.other > 0 ? [{ window: "other", count: counts.other }] : [];
}

/**
 * Açılışta seçili gün: bugün (açık ve bilançolu) → sonraki ilk bilançolu
 * açık gün → haftada ilerisi kalmadıysa bugünden ÖNCEKİ EN YAKIN dolu gün.
 *
 * Son kol 1 Ocak 2027'de eklendi (sahibinin ekran görüntüsü: cuma tatildi
 * ve ekran dört gün önceki pazartesiye açılıyordu). Haftanın sonunda en
 * yararlı gün sonuçları en taze olan son işlem günü. Bitmiş bir haftaya
 * geri gidildiyse (bugün o haftada değil) okuma baştan başlar: ilk dolu gün.
 */
export function initialAgendaDay(
  days: readonly { date: string; closed: boolean; total: number }[],
  today: string,
): string | null {
  const open = days.filter((day) => !day.closed && day.total > 0);
  const ahead = open.find((day) => day.date >= today);
  const current = days.some((day) => day.date === today);
  return (ahead ?? (current ? open[open.length - 1] : undefined) ?? open[0] ?? days[0])?.date ?? null;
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
