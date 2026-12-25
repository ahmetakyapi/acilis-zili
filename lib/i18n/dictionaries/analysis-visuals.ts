/**
 * `analysisVisuals` ad alanı — bilanço karnesinin görsel turu (25 Ekim):
 * tepe cümlesi, güçlü yön / risk kartı, okuma dizini,
 * kaynak kartları ve analiz listesinin kart görünümü. Ayrı dosyada:
 * birleştirmede iki büyük sözlükte çakışma alanı küçük kalsın.
 *
 * Başlıklar Title Case. Tepe cümlesi (`reportLede`) 28 Kasım 2026'da
 * kalktı: aynı üç sayı kapakta hemen altında duruyordu (dönem sayfası).
 */

export const analysisVisualsTr = {
  balanceTitle: "Güçlü Yönler ve Riskler",
  balanceCount: "{strengths} Güçlü Yön · {risks} Risk",
  ceoTopics: "Çağrıda Öne Çıkanlar",
  sourceDocument: "Belge",
  /* Tur 3 (28 Kasım): telefonda katlanan listeler. */
  pointsMore: "{n} Madde Daha",
  sourcesMore: "{n} Kaynak Daha",
  foldLess: "Daha Az Göster",
  /* Mobil Tur 3 (19 Aralık 2026): açılıştaki durum cümlesi (kodla kurulur,
     `lib/report-opening.ts` → `reportStatusLine`). Parçalar küçük harfle başlar; cümleyi
     kuran işlev ilk harfi büyütür. */
  opening: {
    eps: { up: "kâr beklentiyi aştı", down: "kâr beklentinin altında kaldı", flat: "kâr beklentiye denk geldi" },
    revenue: { fast: "gelir hızla büyüyor", up: "gelir büyüyor", flat: "gelir yatay seyrediyor", down: "gelir geriliyor" },
    reaction: { up: "hisse ilk tepkide yükseldi", down: "hisse ilk tepkide geriledi", flat: "hisse ilk tepkide yatay kaldı" },
    but: "ama",
  },
  list: {
    view: "Görünüm",
    cards: "Kart",
    rows: "Liste",
    reaction: "İlk Tepki",
    /** İlk seans kapandıysa ölçülen değişim (lib/first-session.ts). */
    reactionClose: "İlk Seans",
    revenue: "Gelir (Yıllık)",
    eps: "HBK Sürprizi",
    more: "Daha Fazla Göster",
    shown: "{shown} / {total}",
    leadRevenue: "Gelir",
    leadEps: "HBK",
    estimate: "Beklenti {value}",
    yoy: "Yıllık {value}",
    surpriseLabel: "Beklentiye Göre",
    yoyLabel: "Geçen Yılın Aynı Çeyreğine Göre",
    yoyShort: "Yıllık",
    reactionNote: "Bilanço Sonrası Fiyat Hareketi",
    /* Analizler sekmesinin yeniden kurgusu (21 Aralık 2026): kartın ve
       satırın sonuç rozeti, kapaktaki sonuç dağılımı, tablonun sütunu. */
    outcome: { beat: "Aştı", miss: "Kaçırdı", inline: "Beklentide" },
    colOutcome: "Sonuç",
    overviewTitle: "Beklentiye Göre Sonuçlar",
  },
  /* Takip Ettiklerim sekmesinin kabuğu (21 Aralık 2026). Başlıklar Title
     Case, ipuçları cümle. */
  watch: {
    upcomingTitle: "Yaklaşan Bilançolar",
    analysesTitle: "Son Analizler",
    signedOutTitle: "Takip Ettiğin Şirketlerin Bilançoları Tek Yerde",
    emptyTitle: "Henüz Şirket Takip Etmiyorsun",
    hint: "Takip ettiğin şirketlerin bilanço günleri ve analizleri bu sekmede toplanır.",
    browse: "Şirketlere Göz At",
    noUpcoming: "Bu aralıkta takip ettiğin şirketlerden bilanço açıklayan yok.",
  },
};

export const analysisVisualsEn: typeof analysisVisualsTr = {
  balanceTitle: "Strengths and Risks",
  balanceCount: "{strengths} Strengths · {risks} Risks",
  ceoTopics: "Highlighted on the Call",
  sourceDocument: "Document",
  pointsMore: "{n} More",
  sourcesMore: "{n} More Sources",
  foldLess: "Show Less",
  opening: {
    eps: { up: "earnings beat estimates", down: "earnings missed estimates", flat: "earnings matched estimates" },
    revenue: { fast: "revenue is growing fast", up: "revenue is growing", flat: "revenue is flat", down: "revenue is shrinking" },
    reaction: { up: "the stock rose on the first reaction", down: "the stock fell on the first reaction", flat: "the stock was flat on the first reaction" },
    but: "but",
  },
  list: {
    view: "View",
    cards: "Cards",
    rows: "List",
    reaction: "First Reaction",
    reactionClose: "First Session",
    revenue: "Revenue (YoY)",
    eps: "EPS Surprise",
    more: "Show More",
    shown: "{shown} of {total}",
    leadRevenue: "Revenue",
    leadEps: "EPS",
    estimate: "Est. {value}",
    yoy: "YoY {value}",
    surpriseLabel: "vs. Estimate",
    yoyLabel: "vs. Same Quarter Last Year",
    yoyShort: "Year Over Year",
    reactionNote: "Post-Earnings Price Move",
    outcome: { beat: "Beat", miss: "Missed", inline: "In Line" },
    colOutcome: "Result",
    overviewTitle: "Results vs. Estimates",
  },
  watch: {
    upcomingTitle: "Upcoming Earnings",
    analysesTitle: "Latest Analyses",
    signedOutTitle: "Earnings for the Companies You Follow, in One Place",
    emptyTitle: "You Are Not Following Any Companies Yet",
    hint: "Report dates and analyses for the companies you follow are collected in this tab.",
    browse: "Browse Companies",
    noUpcoming: "None of the companies you follow report in this range.",
  },
};
