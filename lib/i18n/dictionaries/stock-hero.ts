/**
 * `stockHero` ad alanı — hisse sayfasının mobil okunabilirlik turu 3
 * (19 Aralık 2026). Karşılama ekranının durum cümlesi, 52 hafta şeridinin
 * tek cümlesi, Son 5 Seans, Analist Hedefleri ölçeği, ortalamaların satırları,
 * temettü künyesi ve bilanço çubukları. Ayrı dosyada: paralel turda iki büyük
 * sözlükte çakışma alanı küçük kalsın (stock-visuals.ts ile aynı gerekçe).
 * Cümleleri kuran saf fonksiyonlar `components/stock/stock-lines.ts`.
 */

export const stockHeroTr = {
  /* ---- Karşılama ---- */
  /** Fiyatın altındaki haftalık değişimin etiketi (son beş tamamlanmış seans). */
  week: "5 Seans",
  /* ---- Kapak (1 Ocak 2027): fiyatın künyesi ve grafiğin altındaki ölçüler ---- */
  today: "Bugün",
  factsLabel: "Günün Ölçüleri",
  factPrevClose: "Önceki Kapanış",
  factWeek: "Son 5 Seans",
  factDayRange: "Gün Aralığı",
  factYearRange: "52 Hafta Aralığı",
  /* ---- Şirket Profili (1 Ocak 2027): sıra kulvarı ve iki komşu ---- */
  rankIn: "{index} Sırası",
  rankTracked: "Takip Edilen Şirketlerde Sırası",
  gapAhead: "{value} Önde",
  gapBehind: "{value} Geride",

  /* ---- 52 Haftalık Aralık ---- */
  bandPrice: "Fiyat",

  /* ---- Son 5 Seans ---- */
  sessionsTitle: "Son 5 Seans",
  sessionDay: "Gün",
  sessionClose: "Kapanış",
  sessionChange: "Değişim",
  weekDetail: "Haftanın Ayrıntısı",

  /* ---- Analist Hedefleri ---- */
  targetsTitle: "Analist Hedefleri",
  targetLow: "En Düşük",
  targetMean: "Ortalama",
  targetHigh: "En Yüksek",
  targetPrice: "Fiyat",
  targetUp: "Analistlerin ortalama hedefi bugünkü fiyattan {pct} yüksek.",
  targetDown: "Analistlerin ortalama hedefi bugünkü fiyattan {pct} düşük.",
  targetFlat: "Ortalama hedef fiyata çok yakın.",
  targetPotential: "Potansiyel",
  recommendations: "Öneri Dağılımı",

  /* ---- Hareketli Ortalamalar ---- */
  maAbove: "Üstünde",
  maBelow: "Altında",
  maDays: "{n} Günlük",

  /* ---- Şirket Özeti ---- */
  readMore: "Devamını Oku",

  /* ---- Bilançolar ---- */
  revenue: "Gelir",
  eps: "EPS",

  /* ---- Temettü ---- */
  dividendYield: "Verim",
  dividendLast: "Son Ödeme",
  dividendNext: "Sıradaki",
  dividendNextUnknown: "Açıklanmadı",
};

export const stockHeroEn: typeof stockHeroTr = {
  week: "5 Sessions",
  today: "Today",
  factsLabel: "Key Figures",
  factPrevClose: "Previous Close",
  factWeek: "Last 5 Sessions",
  factDayRange: "Day Range",
  factYearRange: "52-Week Range",
  rankIn: "{index} Rank",
  rankTracked: "Rank Among Tracked Companies",
  gapAhead: "{value} Ahead",
  gapBehind: "{value} Behind",

  bandPrice: "Price",

  sessionsTitle: "Last 5 Sessions",
  sessionDay: "Day",
  sessionClose: "Close",
  sessionChange: "Change",
  weekDetail: "Week in Detail",

  targetsTitle: "Analyst Targets",
  targetLow: "Low",
  targetMean: "Average",
  targetHigh: "High",
  targetPrice: "Price",
  targetUp: "The average analyst target is {pct} above today's price.",
  targetDown: "The average analyst target is {pct} below today's price.",
  targetFlat: "The average target is close to the price.",
  targetPotential: "Potential",
  recommendations: "Recommendations",

  maAbove: "Above",
  maBelow: "Below",
  maDays: "{n}-Day",

  readMore: "Read More",


  revenue: "Revenue",
  eps: "EPS",

  dividendYield: "Yield",
  dividendLast: "Last Payment",
  dividendNext: "Next",
  dividendNextUnknown: "Not Announced",
};
