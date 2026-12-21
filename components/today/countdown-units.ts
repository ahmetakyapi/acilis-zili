/**
 * GERİ SAYIMIN HANGİ BİRİMLERİ GÖSTERDİĞİ — saf, sunucu ve istemci ortak.
 *
 * Sayaç dört birim taşıyordu ve saniye her zaman görünürdü: hafta sonu
 * "02 : 00 : 13 : 58" iki gün boyunca saniyede bir kıpırdıyordu. Sahibinin
 * sözü (19 Aralık 2026, telefon ekran görüntüsüyle): "Karşılama ekranı çok
 * karmaşık; daha görsel, daha güzel, net okunabilir, anlaşılabilir, rahat
 * bir şekilde olmalı." İki gün kala saniye bilgi değil, gürültü.
 *
 * `secondsWithin` verilince (kahraman verir, gömülü sayaç vermez):
 * - gün varken  → Gün · Saat · Dakika      ("02 Gün 00 Saat 13 Dakika")
 * - gün yokken  → Saat · Dakika            ("05 Saat 13 Dakika")
 * - son pencere → Dakika · Saniye          ("59 Dakika 12 Saniye")
 * Pencere bir saatse son saatte saat birimi zaten 0'dır; sıfır birim
 * basılmaz.
 *
 * 21 Aralık 2026: kahramanın penceresi 24 saat (page.tsx). Sahibinin sözü,
 * aynı gün "02 : 08" ekranıyla: "Geri sayımı da iyileştirelim, çok eksik
 * hissettiriyor." İki grup kolonun ortasında seyrek duruyor, sayaç donuk
 * görünüyordu. Gün içinde artık Saat · Dakika · Saniye; günler kala
 * (hafta sonu, tatil) 19 Aralık kararı geçerli: Gün · Saat · Dakika,
 * saniye yok. Son on saniyenin atışı ve sıfırdaki zil saniyeyi istediği için
 * pencere 10 saniyeden kısa verilmemeli.
 *
 * `secondsWithin` yoksa eski davranış: gün yalnız > 0 iken, saat · dakika ·
 * saniye her zaman (gömülü `/gomulu/geri-sayim` bayt bayt aynı kalır).
 */
export type CountdownUnit = "d" | "h" | "m" | "s";

export const COUNTDOWN_UNITS: readonly CountdownUnit[] = ["d", "h", "m", "s"];

export function splitRemaining(total: number): Record<CountdownUnit, number> {
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}

export function countdownUnits(remaining: number, secondsWithin?: number): CountdownUnit[] {
  const { d, h } = splitRemaining(remaining);
  if (secondsWithin === undefined) return d > 0 ? ["d", "h", "m", "s"] : ["h", "m", "s"];
  const units: CountdownUnit[] = [];
  if (d > 0) units.push("d");
  if (d > 0 || h > 0) units.push("h");
  units.push("m");
  if (remaining < secondsWithin) units.push("s");
  return units;
}
