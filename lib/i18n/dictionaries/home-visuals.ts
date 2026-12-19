/**
 * `homeVisuals` ad alanı — ana sayfanın telefon turu 3 (19 Aralık 2026):
 * Piyasa Nabzı göstergelerinin tarafı, Dünya Piyasaları'nın bölge grupları.
 * Ayrı dosyada: birleştirmede iki büyük sözlükte çakışma alanı küçük kalsın
 * (`analysis-visuals.ts` ile aynı gerekçe). Etiketler Title Case.
 */

export const homeVisualsTr = {
  pulse: {
    sideFear: "Korku Tarafında",
    sideNeutral: "Ortada",
    sideAppetite: "İştah Tarafında",
    /* Eksenin iki ucu; puanın 0–100 olduğunu eksenin kendisi söyler. */
    axisFear: "Korku",
    axisAppetite: "İştah",
    readingAria: "{name}: 100 üzerinden {score}, {side}",
  },
  world: {
    regionEurope: "Avrupa",
    regionAsia: "Asya",
    regionOther: "Diğer",
  },
};

export const homeVisualsEn: typeof homeVisualsTr = {
  pulse: {
    sideFear: "Fear Side",
    sideNeutral: "Neutral",
    sideAppetite: "Appetite Side",
    axisFear: "Fear",
    axisAppetite: "Appetite",
    readingAria: "{name}: {score} out of 100, {side}",
  },
  world: {
    regionEurope: "Europe",
    regionAsia: "Asia",
    regionOther: "Other",
  },
};
