/**
 * Şirketler listesinin telefon kararları (19 Aralık 2026, mobil tur 3;
 * sahibinin sözü: "piyasa değerleri sıralaması ve ilk karşılama ekranı çok
 * kötü olmuş… hissenin fiyatı, değeri falan da yazmalı").
 *
 * Saf fonksiyonlar: sayfa (app/(app)/sirketler/page.tsx) yalnız sonucu basar,
 * testi tests/company-list.test.ts.
 */

export type ListSort = "cap" | "hacim" | "fiyat" | "degisim" | "hafta";
export type ListDir = "asc" | "desc";

export type LedeLabels = {
  ledeAll: string;
  ledeGroup: string;
  ledeSearch: string;
  ledeAllOne: string;
  ledeGroupOne: string;
  ledeSearchOne: string;
  order: Record<
    | "capDesc" | "capAsc" | "changeDesc" | "changeAsc" | "weekDesc" | "weekAsc"
    | "priceDesc" | "priceAsc" | "volumeDesc" | "volumeAsc",
    string
  >;
};

const ORDER_KEY: Record<ListSort, "cap" | "change" | "week" | "price" | "volume"> = {
  cap: "cap",
  degisim: "change",
  hafta: "week",
  fiyat: "price",
  hacim: "volume",
};

/** Sıralamanın okura söylenen hâli: "piyasa değerine göre", "bugün en çok düşenler önde". */
export function orderPhrase(sort: ListSort, dir: ListDir, labels: LedeLabels): string {
  const key = `${ORDER_KEY[sort]}${dir === "asc" ? "Asc" : "Desc"}` as keyof LedeLabels["order"];
  return labels.order[key];
}

/**
 * Açılışın tek cümlesi: kaç şirket, hangi kümede, neye göre dizili.
 *
 * Kalıp `{n}` yer tutucusunu KORUR: sayfa sayıyı kendi bileşeniyle
 * (`RollingFigure`, yükleme sayacı) basar, cümlenin geri kalanı düz metin.
 * Öncelik arama > sektör > bütün dizin; aramanın sonucu bir sektör kümesi
 * değil, tek tek eşleşmeler.
 */
export function directoryLede(
  { count, group, query, sort, dir }: { count: number; group: string | null; query: string; sort: ListSort; dir: ListDir },
  labels: LedeLabels,
): string {
  // Tek şirkette tekil kalıp ("1 company"); Türkçede iki kalıp aynı.
  const one = count === 1;
  const template = query
    ? (one ? labels.ledeSearchOne : labels.ledeSearch)
    : group
      ? (one ? labels.ledeGroupOne : labels.ledeGroup)
      : (one ? labels.ledeAllOne : labels.ledeAll);
  return template
    .replace("{order}", orderPhrase(sort, dir, labels))
    // İşlev: sektör adında `$&` gibi bir kalıp `replace`in diline girmesin.
    .replace("{group}", () => group ?? "");
}

/** `{n}`in iki yanı: sayfa ortasına sayıyı kendi bileşeniyle koyar. */
export function splitCount(text: string): [string, string] {
  const at = text.indexOf("{n}");
  if (at < 0) return [text, ""];
  return [text.slice(0, at), text.slice(at + 3)];
}

export type SortPill = {
  id: "cap" | "gainers" | "losers" | "week";
  sort: "cap" | "degisim" | "hafta";
  dir: ListDir;
  active: boolean;
};

/** Hapların sözlük anahtarları — Piyasalar ve Şirketler AYNI etiketleri basar
 *  (`t.markets.sort*`; 19 Aralık 2026 birleştirme incelemesi: aynı dört
 *  etiket iki ad alanında tekrar ediyordu). */
export const SORT_PILL_LABEL = {
  cap: "sortCap",
  gainers: "sortRising",
  losers: "sortFalling",
  week: "sortWeek",
} as const satisfies Record<SortPill["id"], string>;

/**
 * Telefonda görünür sıralama hapları: Piyasa Değeri · Artanlar · Düşenler ·
 * Haftalık. TEK KURAL iki ekranda: Şirketler dizini ve Piyasalar'daki Endeks
 * Bileşenleri (`MembersTable`) bu fonksiyonu okur (19 Aralık 2026,
 * birleştirme incelemesi: Piyasalar "Piyasa Değeri"ni yalnız azalan yönde
 * etkin sayıyordu, paylaşılan `?yon=asc` adresinde hiçbir hap seçili
 * görünmüyordu; sıra da iki ekranda farklıydı).
 *
 * - Artanlar ve Düşenler aynı ölçünün iki yönü; ikisi ayrı hap çünkü okurun
 *   sorusu "yön çevir" değil "bugün kim düştü".
 * - Piyasa Değeri ve Haftalık sıralamanın iki yönünde de etkin görünür
 *   (paylaşılan bir `?yon=asc` adresinde de okur hangi ölçüye bakıldığını
 *   görsün); bağlantıları hep azalan yöne gider.
 * - Haftalık değişim verisi yoksa (barlar gelmedi) hap basılmaz: boş sütuna
 *   sıralama önermek. Okur zaten haftalığa göre diziliyse hap kalır.
 * - Öteki sıralar (fiyat, hacim, ad, katkı; yalnız masaüstü başlığından ya
 *   da paylaşılan adresten) hiçbir hapı etkin yapmaz.
 */
export function phoneSortPills(sort: string, dir: ListDir, hasWeek: boolean): SortPill[] {
  const pills: SortPill[] = [
    { id: "cap", sort: "cap", dir: "desc", active: sort === "cap" },
    { id: "gainers", sort: "degisim", dir: "desc", active: sort === "degisim" && dir === "desc" },
    { id: "losers", sort: "degisim", dir: "asc", active: sort === "degisim" && dir === "asc" },
  ];
  if (hasWeek || sort === "hafta") pills.push({ id: "week", sort: "hafta", dir: "desc", active: sort === "hafta" });
  return pills;
}
