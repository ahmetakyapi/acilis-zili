/**
 * AYIN BİLANÇO TAKVİMİ: ızgaranın saf mantığı (21 Aralık 2026).
 *
 * NEDEN: Takvim sekmesinde "Ay" seçen okurun sorusu "bu dört-beş haftanın
 * hangi günleri kalabalık, hangi büyük şirketler hangi gün" ve eski Takvim
 * Yoğunluğu (hafta toplamı çubukları) bunu cevaplamıyordu; sahibinin sözü:
 * "Buralar falan da cok kotu aylik da haftalik da falan hepsi tekrar
 * kurgulanmali". Yerine gerçek bir ay ızgarası: satırlar haftalar, sütunlar
 * Pzt–Cum (hafta sonu bilanço yok denecek kadar az, beş sütun telefonda da
 * sığıyor). Hücre o günün sayısını ve piyasa değerine göre en büyük
 * şirketlerini taşır; çizim `components/earnings/month/EarningsMonth.tsx`.
 *
 * Tarihler "YYYY-MM-DD" ET takvim günü; hesap UTC öğlende (yaz saati
 * kaymaz). Veri yalnız sayfanın zaten okuduğu satırlardan, yeni sorgu yok.
 */

/** Hücrede çizilen en büyük şirket sayısı. */
export const MONTH_TOP = 3;

export type MonthRowInput = {
  symbol: string;
  reportDate: string;
  /** USD piyasa değeri; bilinmiyorsa null (sıralamada sona). */
  marketCap: number | null;
};

export type MonthHoliday = { date: string; earlyCloseEt: string | null };

export type MonthCellKind = "open" | "closed" | "out";

export type MonthCell = {
  date: string;
  /** "open": aralıkta iş günü; "closed": tam gün tatil; "out": aralık dışı. */
  kind: MonthCellKind;
  /** Ayın günü (1–31). */
  day: number;
  /** Ay adı bu hücrede yazılsın mı (ızgaranın ilk hücresi ya da ayın ilk
      görünen iş günü). */
  showMonth: boolean;
  today: boolean;
  past: boolean;
  count: number;
  /** Piyasa değerine göre en büyükler (en fazla `MONTH_TOP`). */
  top: { symbol: string; marketCap: number | null }[];
  /** 0–1, `count / ayın en yoğun günü`. Tonun tek kaynağı. */
  heat: number;
};

export type MonthGrid = {
  weeks: MonthCell[][];
  /** Aralıktaki tekil (sembol, gün) sayısı, hafta sonu dahil. */
  total: number;
  /** En yoğun günün sayısı. */
  max: number;
};

const DAY_MS = 86_400_000;

function utcNoon(date: string): number {
  return Date.parse(`${date}T12:00:00Z`);
}

export function shiftDate(date: string, days: number): string {
  return new Date(utcNoon(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Pazartesi 0 … Pazar 6. */
function weekdayIndex(date: string): number {
  return (new Date(utcNoon(date)).getUTCDay() + 6) % 7;
}

export function mondayOf(date: string): string {
  return shiftDate(date, -weekdayIndex(date));
}

/**
 * Ay ızgarası. `from`–`to` aralığını kapsayan haftalar (Pzt–Cum); aralık
 * dışında kalan iş günleri "out" hücre olarak yer tutar ki sütunlar
 * hizalı kalsın. Beş iş günü de aralık dışında kalan hafta (aralık hafta
 * sonu başlıyorsa önceki hafta) basılmaz.
 */
export function buildMonthGrid({
  rows,
  from,
  to,
  holidays = [],
  today,
  topN = MONTH_TOP,
}: {
  rows: readonly MonthRowInput[];
  from: string;
  to: string;
  holidays?: readonly MonthHoliday[];
  /** Okurun bugünü: çerçeve ve geçmiş günlerin solukluğu. */
  today: string;
  topN?: number;
}): MonthGrid {
  const closed = new Set(holidays.filter((holiday) => holiday.earlyCloseEt === null).map((holiday) => holiday.date));

  // Gün → sembol → satır (aynı sembol aynı günde bir kez sayılır).
  const byDay = new Map<string, Map<string, MonthRowInput>>();
  for (const row of rows) {
    if (row.reportDate < from || row.reportDate > to) continue;
    let day = byDay.get(row.reportDate);
    if (!day) byDay.set(row.reportDate, (day = new Map()));
    const seen = day.get(row.symbol);
    if (!seen || (seen.marketCap === null && row.marketCap !== null)) day.set(row.symbol, row);
  }
  let total = 0;
  for (const day of byDay.values()) total += day.size;

  const weeks: MonthCell[][] = [];
  let max = 0;
  let previousMonth: string | null = null;
  for (let monday = mondayOf(from); monday <= to; monday = shiftDate(monday, 7)) {
    const cells: MonthCell[] = [];
    for (let index = 0; index < 5; index++) {
      const date = shiftDate(monday, index);
      const inRange = date >= from && date <= to;
      const kind: MonthCellKind = !inRange ? "out" : closed.has(date) ? "closed" : "open";
      const list = kind === "out" ? [] : [...(byDay.get(date)?.values() ?? [])];
      list.sort((a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1) || a.symbol.localeCompare(b.symbol));
      const count = list.length;
      if (count > max) max = count;
      cells.push({
        date,
        kind,
        day: Number(date.slice(8, 10)),
        showMonth: false,
        today: date === today,
        past: date < today,
        count,
        top: list.slice(0, topN).map(({ symbol, marketCap }) => ({ symbol, marketCap })),
        heat: 0,
      });
    }
    if (cells.every((cell) => cell.kind === "out")) continue;
    for (const cell of cells) {
      const month = cell.date.slice(0, 7);
      cell.showMonth = month !== previousMonth;
      previousMonth = month;
    }
    weeks.push(cells);
  }
  for (const week of weeks) for (const cell of week) cell.heat = max > 0 ? cell.count / max : 0;
  return { weeks, total, max };
}
