/**
 * `calendarVisuals` ad alanı — takvim ekranlarının görsel turu (25 Ekim):
 * "Son Açıklanan Veriler"in sapma çizgisi, Bilançolar'ın "Haftanın Bilanço
 * Ufku" ve temettü takviminin öne çıkanları ile katlanır günleri. Ayrı
 * dosyada: birleştirmede iki büyük sözlükte çakışma alanı küçük kalsın
 * (stock-entry.ts ile aynı gerekçe).
 *
 * Şablonlarda `{n}`, `{diff}` gibi yer tutucular sayfa tarafında doldurulur;
 * sayı biçimi ve birim `lib/release-deviation.ts`te.
 */

export const calendarVisualsTr = {
  released: {
    /* Künye Title Case (CLAUDE.md "0,05 Puan" örneği): birim de büyük. */
    aboveForecast: "Beklentinin {diff} Üstünde",
    belowForecast: "Beklentinin {diff} Altında",
    inlineForecast: "Beklentiyle Aynı",
    abovePrevious: "Öncekinin {diff} Üstünde",
    belowPrevious: "Öncekinin {diff} Altında",
    inlinePrevious: "Öncekiyle Aynı",
    /** Çizginin uç künyeleri: yön sözle de yazılı, renk tek taşıyıcı değil. */
    sideBelow: "Altında",
    sideAbove: "Üstünde",
    /** Çizginin ne anlattığı — paneldeki tek açıklama satırı. */
    legend:
      "Çubuk gerçekleşen değerin beklentiden ne kadar saptığını gösterir. Beklenti yoksa önceki değer esas alınır. Renk yalnızca yönü gösterir.",
    /** Birimlerin künyedeki yazımı (Title Case). */
    unitPoint: "Puan",
    unitThousand: "Bin",
  },
  horizon: {
    title: "Haftanın Bilanço Ufku",
    /* Haftanın tepe cümlesi kalıpları: telefonun ajandası da okuyor
       (`WeekAgenda` → `agendaLead`). */
    leadThis: "Bu hafta {count} bilanço var",
    leadNext: "Gelecek hafta {count} bilanço var",
    leadPast: "Geçen haftanın takviminde {count} bilanço vardı",
    /** Hafta gezinmesi (8 Kasım): seçilen haftada bilanço yok. */
    emptyWeek: "Seçilen haftanın takviminde henüz bilanço yok.",
    /** Hafta adımının ekran okuyucu etiketi. */
    weekNav: "Ufkun haftası",
    /** En kalabalık günün rozeti (Haftalık sekme okuyor). */
    peak: "Zirve",
    countCompanies: "{count} Şirket",
    marketClosed: "Piyasa Kapalı",
    /* Yeniden kurulum (21 Aralık 2026): gün kartının sayısı (sayı kalın,
       kelime normal), sütun altındaki bağlantı ve sade günlerin sözü. */
    dayCountOne: "{count} Bilanço",
    dayCountMany: "{count} Bilanço",
    moreCompanies: "+{count} Şirket Daha",
    /** Hiç bilanço olmayan iş günü. */
    emptyDay: "Bilanço Yok",
    /** Tam tatil gününün kısa adı. */
    closedShort: "Tatil",
  },

  /* Telefonun haftalık ajandası (19 Aralık 2026, mobil tur 3;
     `components/earnings/agenda/`): gün şeridi + seçili günün listesi. */
  agenda: {
    weekNav: "Hafta seçimi",
    days: "Haftanın günleri",
    /** Tepe cümlesinin devamı (`agendaLead`). */
    /** Uzak haftanın cümle başı: başlık zaten hafta aralığı, aralık tekrar yazılmaz. */
    leadLater: "Seçilen haftada {count} bilanço var",
    leadEarlier: "Seçilen haftanın takviminde {count} bilanço vardı",
    busiest: "; en yoğun gün {day}",
    watched: "; takip ettiğin {count} şirket de aralarında",
    emptyWeek: "Bu haftanın takviminde henüz bilanço yok.",
    /** Gün karosunun ekran okuyucu etiketi. */
    dayLabel: "{weekday} {day} {month}",
    emptyDay: "Bu Gün Bilanço Yok",
    closedDay: "Piyasa Kapalı: {name}",
    /** Satır listesinin sütun künyesi (bir kez, gün başlığının altında). */
    colCompany: "Şirket",
    colFigures: "Piyasa Değeri · EPS",
    reportedEps: "Gerçekleşen EPS",
    estimateEps: "EPS Beklentisi",
    watching: "Takipte",
    moreCompact: "{count} Şirket Daha",
    lessCompact: "Daha Az Göster",
    nextDay: "Sonraki Gün",
    /** Gün karosunda sayının altındaki birim. */
    unitOne: "Şirket",
    unitMany: "Şirket",
  },
  /* Seans şeridi (10 Kasım, görsel kalite turu): bilanço kartında günün üç
     penceresi ve iki zil — `components/earnings/SessionLane.tsx`. */
  sessionLane: {
    open: "Açılış",
  },
  /* Şirket bilanço sayfası (`/bilancolar/[symbol]`), aynı tur: künye
     şeridinin ölçüleri, beklentinin son çeyreğe göre farkı, analiz
     satırındaki ilk tepki. */
  companyPage: {
    marketCap: "Piyasa Değeri",
    sector: "Sektör",
    latestRead: "Son Okunan Çeyrek",
    vsLastQuarter: "Son Çeyreğe Göre",
    reaction: "İlk Tepki",
    lockLabel: "Oylama Kapanışı",
    /* 14 Kasım görsel turu: çeyrek defteri, son rapor ve boş durumlar. */
    ledgerTitle: "Beklenti Karnesi",
    ledgerMeta: "Son {n} Çeyrek",
    ledgerBeats: "Çeyrekte Beklenti Aşıldı",
    ledgerAvgSurprise: "Ortalama Sapma",
    ledgerColQuarter: "Çeyrek",
    ledgerColEps: "EPS: Gerçekleşen ve Beklenti",
    ledgerColSurprise: "Sapma",
    /* Tur 5 (28 Kasım): "Rapor Sonrası Tepki" ile analiz satırının "İlk
       Tepki"si yan yana farklı sayı gösteriyordu (HD +%1,4 / +%2,4). Bu
       ölçü fiyat barlarından ertesi seansın KAPANIŞI; analizdeki ise
       analizin yazıldığı andaki fiyat. Ad ne ölçtüğünü söyler. */
    ledgerColReaction: "İlk Seans Kapanışı",
    ledgerEstimate: "Beklenti",
    ledgerActual: "Gerçekleşen",
    ledgerReactionShort: "İlk Seans",
    ledgerReactionNone: "Ölçülmedi",
    /* Künye iki parça: tepki cümlesi yalnız tepki sütunu açıkken eklenir. */
    ledgerNote: "Çubuk gerçekleşen hisse başına kâr, çentik rapor günündeki beklenti.",
    ledgerNoteReaction:
      "İlk seans kapanışı, raporun ardından gelen ilk seansın kapanıştan kapanışa değişimi; analizlerdeki İlk Tepki, analizin yazıldığı andaki fiyattan.",
    ledgerAria: "Son {n} çeyreğin {beats} tanesinde EPS beklentisi aşıldı.",
    moveTitle: "Beklenen Hareket",
    moveImplied: "Opsiyonların Fiyatladığı",
    moveAverage: "Geçmiş Raporların Ortalaması",
    moveCount: "Son {n} Rapor",
    moveIndicative: "Gösterge Fiyat",
    lastTitle: "Son Bilanço",
    lastReported: "Açıklandı",
    /* Tur 3 (28 Kasım): kahramanın büyük sayısı sürpriz; "ne zaman" künyeye iner. */
    lastSurprise: "Hisse Başına Kâr Sürprizi",
    lastReportedAgo: "{ago} Açıklandı",
    lastYesterday: "Dün",
    lastToday: "Bugün",
    lastDaysAgo: "{n} Gün Önce",
    lastBeat: "Beklentiyi Aştı",
    lastMiss: "Beklentinin Altında",
    lastInline: "Beklentiye Denk",
    lastEps: "Hisse Başına Kâr",
    lastRevenue: "Gelir",
    lastVsEstimate: "Beklentiye Göre",
    lastReaction: "İlk Seans Kapanışı",
    lastNext: "Sıradaki Bilanço",
    lastNextEstimated: "Tahmini",
    /* Tur 4 (28 Kasım): beklentinin kaynağı ve takvimde olmayan tahmini
       tarih (gerekçe `lib/earnings-consensus.ts`, sayfa yorumu). */
    estimateSourceAnalysis: "Beklenti: Analizin Yazıldığı Gün",
    estimateSourceProvider: "Beklenti: Finnhub",
    ledgerNoteAnalysis: "Analizi yayımlanan çeyrekte beklenti, analizin yazıldığı gündeki piyasa beklentisi; öteki çeyrekler Finnhub.",
    answerEstimated: "Şirket henüz tarih duyurmadı; son analizdeki tahmin {when}.",
    nextUnannounced: "Şirket Henüz Duyurmadı",
    noneLeaf: "Tarih Yok",
    noneLast: "Son Rapor",
    signInCta: "Giriş Yap",
    guideRead: "Rehberde Oku",
  },
  dayList: {
    largest: "En Büyükleri",
    open: "Tümünü Aç",
    close: "Kapat",
    /* Tur 9 (29 Kasım): saat karosunun ikinci satırı; pencerenin zili ve
       saati ("~00:00 TR" ve nokta izi yerine sözle). */
    bellOpen: "Açılış {time}",
    bellClose: "Kapanış {time}",
    /* Gün gün liste baştan kurgu (21 Aralık 2026): gün başlığının sayacı
       ve katlamanın adı ("Diğer 42 Şirket"). Kart altı şerit ve anlamını
       söyleyen künye (`capLegend`) aynı gün kalktı. */
    reportOne: "{n} Bilanço",
    reportMany: "{n} Bilanço",
    othersOne: "Diğer {n} Şirket",
    othersMany: "Diğer {n} Şirket",
  },
  dividends: {
    highlights: "Öne Çıkanlar",
    watchlist: "Takip Listendekiler",
    topYield: "En Yüksek Getiri",
    topYieldHint: "Pencerede yıllık getiri tahmini en yüksek ödemeler; tahmin son ödemeden ve bugünkü fiyattan.",
    lastBuyShort: "Son Alım {date}",
    /* Son alım günü geçmiş hak kesim (rozet ve öne çıkanlar satırı). */
    missed: "Kaçtı",
    lastBuyMissed: "Son Alım Kaçtı",
    payments: "{n} Ödeme",
    maxYield: "En Yüksek ~{value}",
    watchedTag: "Takipte",
  },
};

export const calendarVisualsEn: typeof calendarVisualsTr = {
  released: {
    aboveForecast: "{diff} Above Forecast",
    belowForecast: "{diff} Below Forecast",
    /* Title Case'te edat küçük ("Same as Previous" ile aynı kalıp; 6 Kasım,
       inceleme — "In Line With Forecast" tek büyük edatlı künyeydi). */
    inlineForecast: "In Line with Forecast",
    abovePrevious: "{diff} Above Previous",
    belowPrevious: "{diff} Below Previous",
    inlinePrevious: "Same as Previous",
    sideBelow: "Below",
    sideAbove: "Above",
    legend:
      "The bar shows the difference from the forecast, or from the previous value if no forecast is available. Color shows direction only.",
    unitPoint: "pp",
    unitThousand: "K",
  },
  horizon: {
    title: "The Week's Earnings Horizon",
    leadThis: "{count} reports this week",
    leadNext: "{count} reports next week",
    leadPast: "{count} companies were scheduled to report last week",
    emptyWeek: "No reports on the selected week's calendar yet.",
    weekNav: "Horizon week",
    peak: "Peak",
    countCompanies: "{count} Companies",
    marketClosed: "Market Closed",
    dayCountOne: "{count} Report",
    dayCountMany: "{count} Reports",
    moreCompanies: "+{count} More Companies",
    emptyDay: "No Reports",
    closedShort: "Holiday",
  },

  agenda: {
    weekNav: "Choose week",
    days: "Days of the week",
    leadLater: "{count} reports in the selected week",
    leadEarlier: "{count} companies were scheduled to report in the selected week",
    busiest: "; the busiest day is {day}",
    watched: "; {count} you follow are among them",
    emptyWeek: "No earnings on this week's calendar yet.",
    dayLabel: "{weekday} {month} {day}",
    emptyDay: "No Reports This Day",
    closedDay: "Market Closed: {name}",
    colCompany: "Company",
    colFigures: "Market Cap · EPS",
    reportedEps: "Reported EPS",
    estimateEps: "EPS Estimate",
    watching: "Following",
    moreCompact: "{count} More Companies",
    lessCompact: "Show Less",
    nextDay: "Next Day",
    unitOne: "Report",
    unitMany: "Reports",
  },
  sessionLane: {
    open: "Open",
  },
  companyPage: {
    marketCap: "Market Cap",
    sector: "Sector",
    latestRead: "Latest Read",
    vsLastQuarter: "vs Last Quarter",
    reaction: "First Reaction",
    lockLabel: "Voting Closes",
    ledgerTitle: "Beat Record",
    ledgerMeta: "Last {n} Quarters",
    ledgerBeats: "Quarters Beat Estimates",
    ledgerAvgSurprise: "Average Surprise",
    ledgerColQuarter: "Quarter",
    ledgerColEps: "EPS: Actual and Estimate",
    ledgerColSurprise: "Surprise",
    ledgerColReaction: "First-Session Close",
    ledgerEstimate: "Estimate",
    ledgerActual: "Actual",
    ledgerReactionShort: "First Session",
    ledgerReactionNone: "Not Measured",
    ledgerNote: "The bar is reported earnings per share, the notch is the estimate on report day.",
    ledgerNoteReaction:
      "First-session close is the close-to-close change of the first session after the report; First Reaction in analyses uses the price when the analysis was written.",
    ledgerAria: "EPS beat estimates in {beats} of the last {n} quarters.",
    moveTitle: "Expected Move",
    moveImplied: "Priced by Options",
    moveAverage: "Average of Past Reports",
    moveCount: "Last {n} Reports",
    moveIndicative: "Indicative Price",
    lastTitle: "Latest Earnings",
    lastReported: "Reported",
    lastSurprise: "EPS Surprise",
    lastReportedAgo: "Reported {ago}",
    lastYesterday: "Yesterday",
    lastToday: "Today",
    lastDaysAgo: "{n} Days Ago",
    lastBeat: "Beat Estimates",
    lastMiss: "Missed Estimates",
    lastInline: "In Line With Estimates",
    lastEps: "Earnings per Share",
    lastRevenue: "Revenue",
    lastVsEstimate: "vs Estimate",
    lastReaction: "First-Session Close",
    lastNext: "Next Earnings",
    lastNextEstimated: "Estimated",
    estimateSourceAnalysis: "Estimate: Consensus at Analysis",
    estimateSourceProvider: "Estimate: Finnhub Consensus",
    ledgerNoteAnalysis: "For quarters with a published analysis the estimate is the consensus on the day it was written; other quarters use Finnhub.",
    answerEstimated: "The company hasn't announced a date yet; the latest analysis estimates {when}.",
    nextUnannounced: "Not Yet Announced",
    noneLeaf: "No Date",
    noneLast: "Last Report",
    signInCta: "Sign In",
    guideRead: "Read in the Guide",
  },
  dayList: {
    largest: "Largest",
    open: "Show All",
    close: "Close",
    bellOpen: "Open {time}",
    bellClose: "Close {time}",
    reportOne: "{n} Report",
    reportMany: "{n} Reports",
    othersOne: "{n} Other Company",
    othersMany: "{n} Other Companies",
  },
  dividends: {
    highlights: "Highlights",
    watchlist: "On Your Watchlist",
    topYield: "Highest Yield",
    topYieldHint: "Payments in the window with the highest estimated annual yield; the estimate uses the latest payment and today's price.",
    lastBuyShort: "Buy By {date}",
    missed: "Missed",
    lastBuyMissed: "Buy-By Passed",
    payments: "{n} Payments",
    maxYield: "Top ~{value}",
    watchedTag: "Watching",
  },
};
