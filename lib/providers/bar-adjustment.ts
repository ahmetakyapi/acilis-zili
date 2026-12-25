/**
 * BARLARIN DÜZELTMESİ (25 Aralık 2026). Şirket bir bölümünü ayrı hisse olarak
 * dağıtınca (spin-off) fiyat o gün düşer ama okur para kaybetmez. Yalnız
 * bölünme düzeltmesiyle HON'un 52 hafta tepesi 496 $ görünüyordu (doğrusu
 * 260), CTVA ortalamalarının %87 altındaydı.
 *
 * Temettü düzeltmesi yok: sitenin getirileri temettü hariçtir.
 */
export const BAR_ADJUSTMENT = "split,spin-off";

/** Okurun ÖDEDİĞİ fiyatla kıyaslanan seri ("Alıştan Bugüne"): ayrılan pay ayrı
 * bir pozisyondur, geçmiş fiyat maliyetle aynı ölçekte kalmalı. */
export const PAID_ADJUSTMENT = "split";

export type BarAdjustment = typeof BAR_ADJUSTMENT | typeof PAID_ADJUSTMENT;
