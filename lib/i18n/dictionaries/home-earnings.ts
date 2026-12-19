/**
 * `homeEarnings` ad alanı — ana sayfanın "Bugün Bilanço Açıklayanlar"
 * paneli (11 Kasım: akışla bölüşüm ve geniş düzen). Gerekçe
 * `components/today/home/EarningsToday.tsx` ve `lib/earnings-today-split.ts`.
 * Ayrı dosyada: paralel paketler sözlüğün ortasına anahtar serpiştirmesin.
 */

export const homeEarningsTr = {
  /* Geniş düzende piyasa değeri sütununun künyesi. */
  marketCap: "Piyasa Değeri",
  /* Panelin dibindeki künye: akışta duran, sonucu bekleyen bilançolar
     burada tekrar edilmiyor; semboller önde, bu söz ardında. */
  inFlow: "Saati ve Beklentisiyle Bugünün Akışı'nda",
  /* Künyenin ekran okuyucu cümlesi. {list} semboller. */
  inFlowAria: "{list}: saati ve beklentisiyle Bugünün Akışı'nda",
  /* Liste kırpıldığında başlığın anahtarı sayıyı söyler (28 Kasım, Görsel
     Tur 5): katlıyken başlık sayacı yazılmaz (`.claude/rules/arayuz.md` →
     "Yoğunluk ve tekrar"). {total} günün toplam şirket sayısı.
     19 Aralık 2026 (mobil tur 2): "Tümünü Gör (10)" 390'da başlığın yanına
     sığmayıp kendi satırına iniyordu; kısa biçim başlıkla aynı hatta. */
  showAllCount: "Tümü ({total})",
};

export const homeEarningsEn: typeof homeEarningsTr = {
  marketCap: "Market Cap",
  inFlow: "With Times and Estimates in Today's Flow",
  inFlowAria: "{list}: with times and estimates in Today's Flow",
  showAllCount: "All ({total})",
};
