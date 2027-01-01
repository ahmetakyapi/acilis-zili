/**
 * Bilanço takviminin gün gün listesi: günün şirketleri hangi satıra?
 * (`components/earnings/EarningsCalendar.tsx`.)
 *
 * BAŞTAN KURGU (21 Aralık 2026; sahibinin sözü: "Cok karisik ve hic gorsel
 * durmuyo iyilestirmemiz gerek bu kabul edilemez", gün listesindeki logosuz
 * "HTD PDT DPG" çipleri ve her günde tekrar eden "Açıklayanlar" / "Saat
 * Belirsiz" grupları için). Eski üç katman (iki dev satırı, dört mini kart,
 * pencereye göre gruplu sembol çipleri) iki katmana indi:
 *   - TAM SATIR: piyasa değeri ≥ 1 Mr $ olanlar, en fazla `FEATURED_MAX`.
 *     Adla seçilmiş (spotlight) ve okurun takip ettiği şirket değer şartı
 *     olmadan girer (profili gelmemiş ONDS'nin değeri null; takip edilen
 *     küçük şirket katlamada kaybolmasın). Günde hiç büyük şirket yoksa en
 *     büyük `SPARSE_FEATURED` şirket tam satır olur (gün boş görünmesin).
 *   - KATLAMA: kalanlar, "Diğer N Şirket" açılırında sade satır.
 * Sıralama her iki katmanda da piyasa değerine göre büyükten küçüğe,
 * değeri bilinmeyen sonda, eşitlikte sembol sırası (sunucu her seferinde
 * aynı listeyi bassın).
 */

/**
 * GÜNLERİN SIRASI (1 Ocak 2027). Liste pazartesiden başlıyordu; perşembe
 * günü gelen okur önce üç bitmiş günü geçiyordu, telefon ajandası ise
 * bugünden açılıyor. Bugün ve sonrası takvim sırasında önce, biten günler
 * ardından EN YENİSİ önce (hafta bitmişse son gün başta). Girdi artan
 * sıralı; `today` işlem günü (ET), ajandayla aynı.
 */
export function fromToday<T extends { date: string }>(days: readonly T[], today: string): T[] {
  return [...days.filter((day) => day.date >= today), ...days.filter((day) => day.date < today).reverse()];
}

/** Tam satırın piyasa değeri eşiği (bilanço briefi, 21 Aralık 2026). */
export const FEATURED_MIN_CAP = 1e9;
/** Günde en çok bu kadar tam satır; fazlası katlamaya. */
export const FEATURED_MAX = 8;
/** Büyük şirketi olmayan günde öne çıkan satır sayısı. */
export const SPARSE_FEATURED = 3;

export type DayListInput = {
  symbol: string;
  /** Bilinmiyorsa null (profili gelmemiş ya da USD dışı). */
  marketCap: number | null;
  /** Değer şartı olmadan tam satıra aday (spotlight ya da takip edilen). */
  pinned?: boolean;
  /** EPS ya da gelir beklentisi var mı. `false` ise tam satıra girmez
      (21 Aralık 2026, canlı inceleme: kapalı uçlu fonların satırı üç tire
      basıyordu, "ne bekleniyor" sorusuna cevabı yok). Verilmezse var sayılır. */
  hasEstimate?: boolean;
};

/** Piyasa değerine göre azalan; bilinmeyen sonda, eşitlikte sembol. */
export function byCapDesc<T extends DayListInput>(a: T, b: T): number {
  const capA = a.marketCap ?? -1;
  const capB = b.marketCap ?? -1;
  if (capA !== capB) return capB - capA;
  return a.symbol.localeCompare(b.symbol);
}

export function splitDay<T extends DayListInput>(rows: readonly T[]): { featured: T[]; rest: T[] } {
  const sorted = [...rows].sort(byCapDesc);
  const hasEstimate = (row: T) => row.hasEstimate !== false;
  const eligible = sorted.filter(
    (row) => row.pinned || ((row.marketCap ?? 0) >= FEATURED_MIN_CAP && hasEstimate(row)),
  );
  /* Büyük şirketsiz günde yedek de beklentisi olanlardan; hiçbiri yoksa
     (yalnız fonlar) tam satır yok, gün sade satırlarla çizilir. */
  const featured = eligible.length > 0 ? eligible.slice(0, FEATURED_MAX) : sorted.filter(hasEstimate).slice(0, SPARSE_FEATURED);
  const chosen = new Set(featured);
  return { featured, rest: sorted.filter((row) => !chosen.has(row)) };
}

/** Gün başlığının rozeti: yalnız bugün, yarın ve dün (gerisini tarih söyler). */
export function dayBadge(away: number): "today" | "tomorrow" | "yesterday" | null {
  if (away === 0) return "today";
  if (away === 1) return "tomorrow";
  if (away === -1) return "yesterday";
  return null;
}
