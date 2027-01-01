import { aiAnalysisTr } from "./ai-analysis";
import { communityVisualsTr } from "./community-visuals";
import { riskDeskTr } from "./risk-desk";
import { emailNotifyTr } from "./email-notify";
import { portfolioAnalysisTr } from "./portfolio-analysis";
import { datePickerTr } from "./date-picker";
import { screenQueryTr } from "./screen-query";
import { stockPuzzleTr } from "./stock-puzzle";
import { askStockTr, stockWeekTr, watchlistTodayTr } from "./page-claude";
import { daySignatureTr } from "./day-signature";
import { sessionAgeTr } from "./session-age";
import { planStatusTr } from "./technical-plan-status";
import { companyListTr } from "./company-list";
import { earningsSeasonTr } from "./earnings-season";
import { dailyChartTr } from "./daily-chart";
import { probabilitiesTr } from "./probabilities";
import { guideVisualsTr } from "./guide-visuals";
import { glossaryVisualsTr } from "./glossary-visuals";
import { taxVisualsTr } from "./tax-visuals";
import { portfolioAnalysisVisualsTr } from "./portfolio-analysis-visuals";
import { changelogTr } from "./changelog";
import { stockEntryTr } from "./stock-entry";
import { briefLedgerTr } from "./brief-ledger";
import { brandFilmTr } from "./brand-film";
import { homeDeskTr } from "./home-desk";
import { macroVisualTr } from "./macro-visual";
import { stockVisualsTr } from "./stock-visuals";
import { stockHeroTr } from "./stock-hero";
import { calendarVisualsTr } from "./calendar-visuals";
import { earningsMonthTr } from "./earnings-month";
import { personalVisualsTr } from "./personal-visuals";
import { analysisVisualsTr } from "./analysis-visuals";
import { homeVisualsTr } from "./home-visuals";
import { brokerCardsTr } from "./broker-cards";
import { feedVisualsTr } from "./feed-visuals";
import { toolVisualsTr } from "./tool-visuals";
import { searchPaletteTr } from "./search-palette";
import { portfolioWeeklyTr } from "./portfolio-weekly";
import { portfolioAdvisorTr } from "./portfolio-advisor";
import { portfolioAskTr } from "./portfolio-ask";
import { portfolioBulkTr } from "./portfolio-bulk";
import { claudeBriefTr } from "./claude-brief";
import { pushPrefsTr } from "./push-prefs";
import { calendarFeedTr } from "./calendar-feed";
import { earningsDeskTr } from "./earnings-desk";
import { homeEarningsTr } from "./home-earnings";
import { eventPagesTr, marketHolidaysTr, marketHoursTr, quickAnswersTr } from "./market-answers";

const tr = {
  brand: {
    name: "Açılış Zili",
    marketTagline: "ABD Piyasa Takibi",
    tagline: "Zil Çalmadan Önce Bugünü Gör",
    description:
      "ABD borsalarında bugün ne var: ekonomik takvim, bilanço tarihleri, haberler ve favori hisselerin tek ekranda, saatleriyle birlikte.",
  },

  /* BOŞ DURUM BAŞLIKLARI NOKTA ALMAZ. Aynı `EmptyState.title` yuvasına giren
     metinlerin bir kısmı nokta ile bitiyor bir kısmı bitmiyordu — aynı
     bileşen, aynı punto, iki farklı imla. Kural: `title` KISA BİR
     BAŞLIKTIR, nokta almaz; `hint` ise cümledir ve nokta alır. */
  nav: {
    taxTool: "Vergi Hesaplayıcı",
    /* Panel ve /menu satırının adı (25 Ekim): sayfanın başlığı "Aracı Kurum
       Karşılaştırması" panel sütununda iki satıra kırılıyordu. */
    brokers: "Aracı Kurumlar",
    themes: "Temalar",
    /* "Daha Fazla" panelinin ve /menu'nün grupları, niyete göre (25 Ekim;
       gerekçe components/layout/nav-items.ts → MORE_GROUPS). */
    moreGroupTools: "Araçlar",
    moreGroupDaily: "Her Gün",
    moreGroupMarket: "Piyasa",
    moreGroupMine: "Portföy ve Yatırım",
    moreGroupLearn: "Öğren ve Oku",
    tickerNext: "Sonraki Veriler",
    tickerPause: "Şeridi Duraklat",
    tickerResume: "Şeridi Sürdür",
    /* Alttaki sabit şeridin işaret noktası adı (ekran okuyucunun bölge
       listesinde görünen ad). */
    tickerRegion: "Piyasa Şeridi",
    today: "Bugün",
    calendar: "Takvim",
    earnings: "Bilançolar",
    companies: "Şirketler",
    watchlist: "Favoriler",
    news: "Haberler",
    macro: "Makro",
    markets: "Piyasalar",
    guide: "Rehber",
    stories: "Mercek",
    /* Şeritteki ad. EN kısa ("Technicals"), TR tam ad: "Teknik" tek başına
       neyin tekniği olduğunu söylemiyordu ve TR aralığı buna yetiyor. */
    technical: "Teknik Analiz",
    // Mobil alt çubuk etiketleri — 64px sekmede tam sığar.
    earningsShort: "Bilanço",
    marketsShort: "Piyasa",
    settings: "Ayarlar",
    search: "Ara",
    searchPlaceholder: "Hisse ara: sembol veya şirket adı",
    searchTrigger: "Sembol veya Olay Ara",
    searchPopular: "Popüler",
    searchRecent: "Son Aramalar",
    searchWritings: "Yazılar",
    /* Arama ucu 429 döndüğünde. Eskiden bu durum "sonuç yok" gibi
       görünüyordu: aradığı şirket sitede duruyorken kullanıcıya olgusal
       olarak yanlış bilgi veriliyordu. */
    searchRateLimited: "Çok hızlı arıyorsun. {saniye} sn sonra tekrar dene.",
    searchFailed: "Arama şu an yapılamadı. Tekrar dene.",
    searchHintMove: "Gez",
    searchHintOpen: "Aç",
    menu: "Menü",
    /* Masaüstü şeridinin sonundaki açılır liste. "Menü" DEĞİL: o ad mobilde
       ürünün tamamını açan dizinin adı; bu liste yalnızca şeritte olmayan
       dört ekranı taşıyor. */
    more: "Daha Fazla",
    mainNav: "Ana gezinme",
    /* İki gezinme yer imi var ve ikisi de "Ana gezinme" adını
       taşıyordu: ekran okuyucunun yer imi listesinde ayırt
       edilemiyorlardı. Masaüstü şeridi ile telefonun alt çubuğu
       kırılım noktasına göre değişse de ikisi de DOM da duruyor. */
    bottomNav: "Alt gezinme",
    skipToContent: "İçeriğe Geç",
    signIn: "Giriş Yap",
    signUp: "Kayıt Ol",
    signOut: "Çıkış Yap",
    adminRole: "Yönetici",
    account: "Hesap",
  },

  common: {
    readFailed: "Şu An Okunamıyor",
    readFailedHint: "Kayıtlar şu an okunamıyor; bu boş bir liste değil. Birazdan yeniden dene.",
    scrollPrev: "Geri Kaydır",
    scrollNext: "İleri Kaydır",
    loading: "Yükleniyor",
    /* Gezinme filminin perde yazıları (31 Ekim): süreye göre ilerler, yüzde
       iddia etmez — kaç saniye geçtiğini söyler, ne kadar kaldığını değil. */
    loaderPhases: ["Yükleniyor", "Veriler Toplanıyor", "Ekran Çiziliyor", "Hâlâ Çalışıyor"],
    submitting: "Gönderiliyor…",
    error: "Bir sorun oluştu",
    retry: "Tekrar Dene",
    noData: "Veri Yok",
    noDataHint: "Bu veri şu an alınamıyor.",
    save: "Kaydet",
    cancel: "İptal",
    delete: "Sil",
    add: "Ekle",
    close: "Kapat",
    back: "Geri",
    all: "Tümü",
    less: "Daha Az",
    showAll: "Tümünü Gör",
    breadcrumb: "Sayfa Yolu",
    source: "Kaynak",
    today: "Bugün",
    tomorrow: "Yarın",
    thisWeek: "Bu Hafta",
    empty: "Burada henüz bir şey yok",
  },

  /* Paylaş düğmesinin metinleri.

     Telefonda işletim sisteminin kendi paylaşım sayfası açılıyor ve buradaki
     hiçbir metin görünmüyor; bunlar masaüstünde açılan küçük panelin
     satırları. `copied` bir DURUM bildirimi, başlık değil — ama düğmenin
     üstünde tek başına duruyor, o yüzden Title Case. */
  share: {
    action: "Paylaş",
    title: "Bu Yazıyı Paylaş",
    /* Yazı olmayan ekranların paneli (`PageShare`). */
    pageTitle: "Bu Sayfayı Paylaş",
    copyLink: "Bağlantıyı Kopyala",
    copied: "Kopyalandı",
    onX: "X'te Paylaş",
    onLinkedIn: "LinkedIn'de Paylaş",
    onWhatsApp: "WhatsApp'ta Paylaş",
  },

  market: {
    status: "Piyasa Durumu",
    open: "Piyasa Açık",
    closed: "Piyasa Kapalı",
    preMarket: "Açılış Öncesi",
    afterHours: "Kapanış Sonrası",
    /* 23x5 gece seansı (21:00–04:00 ET) — rozet. */
    overnight: "Gece Seansı",
    pause: "Borsa Arası",
    overnightNoFeed: "Bu ekrandaki fiyatlara gece işlemleri dahil değil.",
    nextPhase: "Sıradaki Seans Geçişi",
    nightShort: "Gece",
    pauseShort: "Ara",
    holiday: "Resmî Tatil",
    weekend: "Hafta Sonu",
    live: "Canlı",
    delayed: "Gecikmeli",
    lastPrice: "Son Fiyat",
    change: "Değişim",
    prevClose: "Önceki Kapanış",
    volume: "Hacim",
    marketCap: "Piyasa Değeri",
    // Yarım gün: kapanış zili 13:00 ET. Takvim şeridi ve ana sayfanın zil künyesi aynı kelimeyi kullanıyor.
    earlyClose: "Erken Kapanış",
    /* Bu seansa ait işlem yoksa yüzde bir önceki seansı anlatıyor; ana
       sayfanın dünya ve endeks satırları bunu künyeyle söylüyor. */
    lastClose: "Son Kapanış",
  },

  directory: {
    earningsActivity: "Takvim Yoğunluğu",
    earningsBusiest: "En Yoğun Gün",
    reportsCount: "{n} Bilanço",
    reportsCountOne: "{n} Bilanço",
    marketLeaders: "Piyasanın Devleri",
    leadersShort: "Liderler",
    sectorsShort: "Sektörler",
    unavailable: "Sıralama için yeterli piyasa değeri yok.",
    leadersByCap: "Piyasa Değerine Göre",

    companyCount: "Şirket",
    sectorCount: "Sektör",
    scheduledReports: "Takvimdeki Bilanço",
    followedCompanies: "Takip Edilen Şirket",
    analysisDescription: "Gerçekleşen sonuçlar, piyasanın beklentileri ve bir sonraki çeyreğe bakış.",
  },

  dayFlow: {
    previewDay: "Sıradaki İşlem Günü",
    /* BUGÜN SOLDA, SIRADAKİ GÜN SAĞDA (22 Aralık 2026, sahibinin sözü:
       "yan taraf boş, biraz daha rahat olsun"): iki kartın künyesi. Önizlenen
       gün takvimde ertesi günse "Yarın" (`previewIsTomorrow`). */
    todayCard: "Bugün",
    previewTomorrow: "Yarın",
    /* Sonuç bildiriminin (8-K / 2.02) künyesi: "SEC Bildirimi · 23:02 TR". */
    secFiling: "SEC Bildirimi",
    marketDay: "Piyasa Günü",
    timelineHint: "Sonuç ve analiz için bir olay seç.",

    auto: "Otomatik Güncelleme",
    checked: "Son Kontrol",
    retry: "Yeniden Dene",
    offline: "Güncelleme Bekleniyor",
    scheduled: "Planlandı",
    awaiting: "Sonuç Bekleniyor",
    /* Sayısal sonucu olmayan olay (Fed Başkanı'nın basın toplantısı, 28 Ekim):
       beklenecek bir sonuç yok — `displayFlowStatus`. */
    live: "Sürüyor",
    held: "Gerçekleşti",
    released: "Açıklandı",
    analyzed: "Analiz Hazır",
    partial: "Sonuçlar Geliyor",
    actual: "Gerçekleşen",
    forecast: "Beklenti",
    previous: "Önceki",
    readAnalysis: "Analizi Oku",
    viewCompany: "Şirkete Git",
    /* Katlı şirket listesinin düğmesi — çok şirketli bilançoda ilk üç satır
       açık, kalanı bu butonla yerinde açılır (DayFlow → "KATLI LİSTE"). */
    moreMembers: "{count} Şirket Daha",
    calendar: "Takvimde Gör",
    calendarSource: "Ekonomik Takvim",
    timeUnknown: "Saat Belirtilmedi",
    economic: "Ekonomik Veri",
    earnings: "Bilanço",
    emptyTitle: "Bugün Planlanmış Açıklama Yok",
    emptyHint: "Yeni veri ve bilanço kayıtları geldiğinde bu akış kendiliğinden güncellenir.",
    // Akış 50 milyar doların altındaki bilançoları göstermiyor; o gün yalnız onlar varsa "açıklama yok" yanlış olurdu.
    emptyMajorTitle: "Büyük Bir Açıklama Yok",
    /* Düz dil (22 Aralık 2026): "akış yalnızca büyük ve takip edilen
       şirketleri gösterir" sitenin iç kuralını anlatıyordu, okura ne olduğunu
       değil. Sayı eşik altı (50 milyar $) ve takip edilmeyen şirketler. */
    emptyMajorHint: "Bugün {count} şirket bilanço açıklıyor, hiçbiri büyük şirketlerden değil.",
    emptyMajorLink: "Bilanço Takvimi",
    /* Gün gezinmesi (21 Ekim): oklar önceki/sonraki işlem gününe gider. */
    dayNav: "Gün seçimi",
    prevDay: "Önceki işlem günü",
    nextDay: "Sonraki işlem günü",
    backToToday: "Bugüne Dön",
    dayFailed: "Bu gün yüklenemedi. Yeniden dene ya da bugüne dön.",
    emptyDayTitle: "Bu Gün Planlanmış Açıklama Yok",
    emptyDayHint: "Önceki ya da sonraki günlere oklarla geçebilirsin.",
    /* SIRADAKİ GÜNE BAKIŞ (31 Ekim): bugün boşken akış sıradaki işlem gününün
       planlı olaylarını önizler (DayFlow → DayPreview). */
    previewLead: "Sıradaki işlem günü {day}: akışta {n} olay planlı.",
    /* Tek olay: Türkçede cümle aynı kalır, İngilizcede tekil ("1 event"). */
    previewLeadOne: "Sıradaki işlem günü {day}: akışta 1 olay planlı.",
    previewHidden: "Ayrıca {count} küçük şirket bilanço açıklıyor.",
    previewMore: "+{n} Olay Daha",
    previewOpen: "Günün Tamamını Gör",
    emptyMajorDayHint: "Bu gün {count} şirket bilanço açıklıyor, hiçbiri büyük şirketlerden değil.",
    selectEvent: "Olay ayrıntılarını göster",
    events: "Günün Olayları",
    /* Başlığın yanındaki karne hapı (29 Ekim). */
    eventsCount: "{n} Olay",
    eventsDone: "{n}/{total} Açıklandı",
    /* Bilanço satırının logo rozetlerinin özeti (6 Kasım): hisse başına kârı
       açıklanan şirketlerden kaçı beklentiyi aştı. */
    beatCount: "{n}/{total} Beklentiyi Aştı",
    next: "Sonraki Olaylar",
    back: "Önceki Olaylar",
    source: "Kaynak",
    revenue: "Gelir",
    eps: "Hisse Başına Kâr",
    // Bilanço satırının ölçüleri: açıklanmadan önce beklenti, sonra sürpriz.
    revenueEstimate: "Gelir Beklentisi",
    /* Kısa ad (19 Aralık 2026, mobil tur 2): 390'da iki sütunlu künyede
       "Hisse Başına Kâr / Beklentisi" iki satıra sarıyordu; HBK sitenin
       yerleşik kısaltması ("HBK Sürprizi"). */
    epsEstimate: "HBK Beklentisi",
    surprise: "Beklentiye Göre",
    beat: "Beklentiyi Aştı",
    miss: "Beklentinin Altında",
    inline: "Beklentiye Eşit",
    scheduledHint: "Açıklandığında sonuçlar burada güncellenir.",
    pendingHint: "Açıklama saatinin gelmesi sonucun yayımlandığı anlamına gelmez. Kaynak verisi bekleniyor.",
    liveNote: "30 Saniyede Bir Kontrol",
    closed: "Seans Kapalı",
    updatedAnnouncement: "Günün akışı güncellendi.",
    sourceDelayed: "Kaynak Güncellemesi Bekleniyor",
    /* GÜNÜN EKSENİ (14 Kasım; components/today/flow/FlowAxis.tsx). */
    axis: {
      bands: { pre: "Ön Seans", regular: "Seans", after: "Akşam Seansı" },
      closedDay: "Piyasa Kapalı",
      importance: { high: "Yüksek Önem", medium: "Orta Önem", low: "Düşük Önem" },
      /* Başlık cümlesinin künyesi: sıradaki olay, süren toplantı, sonucu
         beklenen, başka günün ilk olayı, biten günün son olayı. */
      lead: { next: "Sıradaki", live: "Sürüyor", awaiting: "Sonuç Bekleniyor", first: "İlk Olay", last: "Günün Son Olayı" },
      remaining: "Kaldı",
      units: { day: "g", hour: "sa", minute: "dk" },
      openDay: "Bu günü aç.",
    },

    /* AÇIKLAMA CÜMLELERİ — "bu da ne?" sorusunun cevabı.
       Başlıklar olayın ADINI söylüyor ama adı bilmeyene bir şey anlatmıyor:
       "FOMC" ile "Nokta Grafiği" okuyucunun yarısına hiçbir şey ifade etmez.
       Anahtar tarihi atılmış slug, yani cümle olay TÜRÜ başına yazılıyor ve
       her tekrarında aynısı görünüyor. Cümleler kısa ve tanım niteliğinde:
       ne olduğu, kimin açıkladığı ve niye izlendiği. Tahmin ya da yorum YOK —
       "faizler düşebilir" demek yatırım tavsiyesi olurdu. */
    notes: {
      "fomc-rate": "ABD merkez bankası Fed'in politika faizini belirlediği toplantının sonucu. Yaklaşık altı haftada bir açıklanır ve borçlanma maliyetini doğrudan değiştirdiği için piyasanın en yakından izlediği başlıktır.",
      "fomc-sep": "Fed üyelerinin önümüzdeki yıllar için faiz, büyüme, enflasyon ve işsizlik tahminleri. Her üyenin faiz beklentisi grafikte bir nokta olduğu için \u201cnokta grafiği\u201d deniyor: noktaların nerede toplandığı Fed'in yönü hakkında fikir verir. Yılda dört kez yayımlanır.",
      "fomc-presser": "Faiz kararının ardından Fed Başkanı'nın soruları yanıtladığı toplantı. Kararın metninde yer almayan gerekçeler burada söylendiği için piyasa çoğu zaman karara değil bu toplantıya tepki verir.",
      "nfp": "ABD'de bir ayda tarım dışı sektörlerde işe alınan ve işten çıkarılan kişilerin net farkı. İstihdamın gücünü gösterdiği için Fed'in faiz kararlarında baktığı iki veriden biridir.",
      "cpi": "Tüketici Fiyat Endeksi: hanelerin aldığı mal ve hizmetlerin fiyatlarındaki değişim, yani enflasyon. Fed'in faiz kararlarında baktığı öteki veri budur.",
      "core-cpi": "TÜFE'nin gıda ve enerji hariç hesaplanmış hâli. Bu iki kalem hava koşulu ve petrol fiyatıyla sert oynadığı için çıkarılır; kalan sayı enflasyonun kalıcı eğilimini daha iyi gösterir.",
      "unemployment": "İş arayan ama iş bulamayanların iş gücüne oranı. Tarım dışı istihdamla aynı raporda açıklanır ve iş gücü piyasasının soğuyup soğumadığını gösterir.",
      "jobless-claims": "O hafta ilk kez işsizlik maaşı başvurusu yapan kişi sayısı. Haftalık yayımlandığı için iş gücü piyasasındaki bozulmayı aylık verilerden önce haber verir.",

      "consumer-confidence": "Conference Board'un hanelere bugünkü ekonomik durumu ve önümüzdeki altı ayı sorduğu anketin endeksi. Harcama niyetini erken gösterdiği için izlenir; ABD ekonomisinin üçte ikisi tüketim harcamasıdır.",
      "consumer-sentiment": "Michigan Üniversitesi'nin hane anketinden çıkan güven endeksi. Ayın ortasında öncü, sonunda kesin sonuç açıklanır; anket hanelerin enflasyon beklentisini de verdiği için Fed de bakar.",
      "fomc-minutes": "Fed'in son faiz toplantısında konuşulanların özeti. Karardan üç hafta sonra yayımlanır; üyelerin nerede anlaşıp nerede ayrıştığını gösterdiği için sonraki kararın ipuçları burada aranır.",
      "core-pce": "Kişisel tüketim harcamaları fiyat endeksinin gıda ve enerji hariç hâli. Fed %2'lik enflasyon hedefini PCE endeksiyle tanımladığı için kararlarında TÜFE'den çok buna bakar.",
    },

    /* Kaynak adları — ham sağlayıcı anahtarı ekrana basılmaz. Panelde
       "Kaynak: federalreserve" yazıyordu; bu bir veri tabanı değeri, okuyucuya
       söylenecek bir ad değil. Listede olmayan kaynak olduğu gibi yazılır. */
    issuers: {
      federalreserve: "Fed",
      "bls-rule": "ABD İstatistik Bürosu (BLS)",
      "bls-schedule": "ABD İstatistik Bürosu (BLS)",
      "dol-rule": "ABD Çalışma Bakanlığı",
      "cb-rule": "The Conference Board",
      "bea-schedule": "ABD Ekonomik Analiz Bürosu (BEA)",
      "umich-schedule": "Michigan Üniversitesi",
      /* Takvimin FRED yayın takviminden gelen satırları (`lib/calendar-sync.ts`). */
      "fred-release": "FRED (St. Louis Fed)",
    },
  },

  dayRail: {
    title: "Günün Seyri",
    now: "Şimdi",
    bell: "Açılış Zili",
    // Şerit ekseninde kısa biçim kullanılır — "AÇILIŞ ZİLİ" komşu etiketlere girer.
    openShort: "Açılış",
    closeShort: "Kapanış",
    earningsNote: "Bilanço",
    watchedNote: "Takipte",
    preOpen: "Açılış Öncesi Başlıyor",
    afterClose: "Kapanış Sonrası Bitiyor",
    /* Eksendeki kalın mavi bandın adı — açılış ile kapanış arası. Bandın
       iki ucundaki saatler onun nerede başlayıp bittiğini söylüyordu ama
       bandın kendisinin ne olduğunu söyleyen bir şey yoktu. */
    marketHours: "Piyasa Saatleri",
    /* Piyasalar kapağındaki saat kartının ikinci satırı (telefon, 15 Aralık). */
    marketHoursHint: "Seans Saatleri ve Tatiller",
    noEvents: "Bugün planlanmış veri açıklaması yok",
  },

  today: {
    indexCards: "Fon Kartları",
    indexCompare: "Getirileri Karşılaştır",
    indexChart: "Seans içindeki fiyatları yön tuşlarıyla incele.",
    /* Haftaya Bakış: saati açıklanmamış olayın zaman sütunu (29 Kasım, Tur 9). */
    weekNoTime: "Saat Belirsiz",
    countdownOpen: "Açılış Ziline Kalan",
    countdownClose: "Kapanış Ziline Kalan",
    /* Telefonda sayacın altındaki zil cümlesi (components/today/BellLine,
       19 Aralık 2026). {suffix} saatin okunuşuna uyan ek: 17:30'da, 23:00'te. */
    bellRings: "{day} {time}'{suffix} Çalıyor",
    /* Gizli sekmenin başlığı, hedef geçtiğinde (components/today/TabCountdown). */
    tabRangOpen: "Açılış Zili Çaldı",
    /* Sekme başlığında birimler açık yazılır (17 Ekim, sahibinin isteği:
       "Açılışa 1 Gün 14 Saat"); sayaçtaki kısa "g/sa/dk" dar yer içindi. */
    tabUnits: { day: "Gün", hour: "Saat", minute: "Dakika" },
    /* Sekmede cümle "Kaldı" ile biter (18 Ekim, sahibinin isteği). */
    tabToOpen: "Açılışa {d} Kaldı",
    tabToClose: "Kapanışa {d} Kaldı",
    tabRangClose: "Kapanış Zili Çaldı",
    /* Kahraman zili düğmesinin adı (HeroBell). */
    ringBell: "Zili Çal",
    countdownDays: "Gün",
    countdownHours: "Saat",
    countdownMinutes: "Dakika",
    countdownSeconds: "Saniye",
    experienceEyebrow: "ABD Piyasalarına Açılan Penceren",
    experienceOverview: "Piyasa Özeti",
    experienceIndexNote: "ABD Endekslerini İzleyen Fonlar",
    /* Endeks kartının yedek çizgisinin künyesi (lib/index-week.ts). */
    indexWeek: "5 Seans",
    /* Teknik panelin rayda kümeyi tek satırda tutan "+N" karosunun künyesi (TechnicalPanel). */
    technicalMore: "{n} Hisse Daha Göster",
    technicalLess: "Daha Az Göster",
    themeExtremesMeta: "Üye Medyanı",
    /* Uç kartların altındaki kalan temaların başlığı (MarketTexture → OtherThemes, 29 Kasım). */
    otherThemes: "Diğer Temalar",
    experienceFlowNote: "Veriler, bilançolar ve seansın dönüm noktaları.",
    /* Gün akışında okla başka güne geçilince başlık (21 Ekim): "Bugünün
       Akışı" dünü gösterirken yanlış söylüyordu; tarih kapsülde yazılı. */
    pastFlow: "Geride Kalan Gün",
    pastFlowNote: "Seçtiğin günün verileri, bilançoları ve sonuçları.",
    futureFlow: "Yaklaşan Gün",
    futureFlowNote: "Seçtiğin gün için planlanan veriler ve bilançolar.",
    title: "Bugün",
    briefTitle: "Günün Özeti",
    briefWeeklyTitle: "Haftanın Özeti",
    briefEmpty: "Henüz günlük özet yazılmadı.",
    briefWeeklyEmpty: "Henüz haftalık özet yazılmadı.",
    briefFailed: "Bülten şu an okunamıyor; birazdan yeniden dene.",
    briefPeriod: "Özet Dönemi",
    /* Günlük özet 09:00 ET'de (kışın 17:00, yazın 16:00 TR; saat
       lib/data.ts → BRIEF_PUBLISH'ten o günün tarihiyle), haftalık pazartesi
       09:30 TR'de yazılıyor; o saate
       kadar en son yazılan metin duruyor ve tarihi burada söyleniyor.

       Cümle "bugünün özeti şu saatte gelecek" değil, "bu özet her gün şu
       saatte yazılır" diyor: rutin gecikirse ya da o gün hiç yazılmazsa
       ikincisi hâlâ doğru kalıyor, birincisi yalan oluyordu.
       DEĞİŞTİ (29 Kasım, Görsel Tur 9): cümle gri kutudan künyeye indi
       (BriefSwitch); tarih künyede zaten yazılı, burada yalnız sıradaki
       özetin saati. "Civarı" ve haftanın günü aynı dürüstlüğü taşıyor. */
    briefStaleNote: "Sıradaki Özet {time} Civarı",
    briefWeeklyStaleNote: "Sıradaki Özet Pazartesi {time}",
    indices: "Endeksler",
    /* Ön seans / akşam seansı hareketleri — yalnızca o pencerede basılan
       panel. "Günün en çok artanları" burada kullanılamaz: gösterilen şey
       günün değil, henüz açılmamış (ya da kapanmış) seansın hareketi. */
    preMarketMovers: "Açılış Öncesi Hareketleri",
    afterHoursMovers: "Kapanış Sonrası Hareketleri",
    moversUp: "Yükselenler",
    moversDown: "Düşenler",
    moversEmpty: "Bu seansta henüz işlem gören sembol yok.",
    /* Künye NE TARANDIĞINI söylüyor: liste bütün borsanın değil, endeks
       üyelerinin taraması ve içinde yalnızca bu seansta gerçekten işlem
       görenler var. */
    moversNote:
      "{n} Endeks Üyesi Tarandı · Yalnız Bu Seansta İşlem Görenler",
    /* ---- Günün hareketleri (yan kolon) ----
       PANEL ARTIK HER SEANSTA VAR. Ön seans ve akşam seansı için yazılmıştı
       ve yalnızca o iki pencerede basılıyordu; seans açıkken ana sayfada
       tek bir hissenin bugün ne yaptığını gösteren hiçbir şey yoktu (kendi
       favorilerin dışında). Başlık seansa göre değişiyor: kapalıyken
       gösterilen şey "günün" değil son kapanışın sıralaması ve künye bunu
       söylüyor.
       "Öne Çıkanlar" DENMEDİ: aynı sayfanın altında `topNews` zaten "Öne
       Çıkan Haberler" diyor, üstelik öne çıkarmak bir editör kararıdır —
       burada yapılan şey sıralama. */
    dayMovers: "Günün Hareketleri",
    /* "Son Kapanışın Hareketleri"ydi: 390'da sağdaki bağlantıyı ikinci
       satıra itiyordu (1 Ocak 2027). Seansı yine başlık söylüyor. */
    dayMoversClosed: "Kapanış Hareketleri",
    dayMoversNote: "{n} Endeks Üyesi Tarandı · Seans İçi",
    dayMoversClosedNote: "{n} Endeks Üyesi Tarandı · Son Kapanışa Göre",
    dayMoversEmpty: "Sıralama için yeterli fiyat verisi yok.",

    schedule: "Bugünün Takvimi",
    earningsToday: "Bugünün Bilançoları",
    earningsOn: "{day} Bilançoları",
    watchlistSummary: "Favorilerin",
    /* Ana sayfanın portföy özeti (28 Eylül) — Mercek seçkisinin altında. */
    portfolioSummary: "Portföyün",
    portfolioValue: "Toplam Değer",
    portfolioPnlUsd: "Dolar K/Z",
    portfolioPnlTl: "Lira K/Z",
    portfolioWeights: "Dağılım",
    portfolioOther: "Diğer",
    portfolioPositions: "{n} Pozisyon",
    portfolioPositionsOne: "{n} Pozisyon",
    portfolioPartial: "Bazı pozisyonların fiyatı ya da kuru alınamadı; toplam kısmi.",
    portfolioAria: "{symbol}, portföydeki pay: yüzde {pct}",
    /* Panelin yeniden tasarımı (10 Kasım gecesi) — gerekçe components/today/home/PortfolioSlot.tsx. */
    portfolioToday: "Bugün",
    portfolioColTotal: "Toplam",
    portfolioOtherHint: "Diğer: {symbols}",
    portfolioRiskLink: "Risk Okuması",
    portfolioEmptyBody: "Pozisyonlarını ekle; bugünkü değişim, kâr/zarar ve dağılım her sabah burada.",
    portfolioEmptyAction: "Pozisyon Ekle",
    watchlistEmpty: "Henüz favori eklemedin.",
    // Ana sayfadaki "son yazılanlar" bloğu
    /* "Son Analizler" ne analizi olduğunu söylemiyordu: ana sayfada
       yanında mercek yazıları ve haberler duruyor, üçü de birer
       "analiz" sayılabilir. Başlık artık türü adıyla söylüyor.
       1 Ocak 2027: "Son" düştü, 360'ta bağlantı ikinci satıra iniyordu. */
    latestAnalyses: "Bilanço Analizleri",
    /* Son Bilanço Analizleri satır listesinin sütun başlığı (14 Kasım). */
    analysesCompany: "Şirket",
    analysesVerdict: "Görüş",
    latestStories: "Son Mercek Yazıları",
    topNews: "Öne Çıkan Haberler",
    /* Bölüm başlığının yanındaki künye. Liste "son haberler" değil bir
       SEÇKİ: kırk haberlik havuzdan altısı alınıyor ve sembol başına en
       fazla ikisi giriyor. Başlık bunu söylemiyordu. */
    topNewsNote: "Son {n} Haberden Seçildi",
    weekAhead: "Haftaya Bakış",
    weekReport: "1 Bilanço",
    weekReports: "{count} Bilanço",
    weekEventsMissing: "Ekonomik takvim alınamadı.",
    weekReportsMissing: "Bilanço takvimi alınamadı.",
    weekAheadEmpty: "Önümüzdeki hafta için planlanmış önemli veri yok.",
    /* OKUNAMAYAN TAKVİM BOŞ TAKVİM DEĞİL (14 Ekim). Bilanço ve haftaya
       bakış panelleri veritabanı düştüğünde "bilanço açıklaması yok" ve
       "önemli veri yok" diyordu — BAC, MS ve BLK'nın açıkladığı bir günde
       bile. Takvim ve haftalık bilanço ekranlarının `ok: false` dalıyla
       aynı söz: hata der, boşluk iddia etmez. */
    calendarFailedHint: "Takvim şu an okunamıyor; bu boş bir takvim değil. Birazdan yeniden dene.",
    worldMarkets: "Dünya Piyasaları",
    /* KÜNYE DÖRT CÜMLEDEN BİRE İNDİ. Birinci cümle SATIRLARIN KENDİSİYLE
       tekrar ediyordu — her satır zaten "MSCI Türkiye · BIST'i izleyen ABD
       fonu" yazıyor, yani neyin gösterildiği künyeye kalmamış. Üçüncü cümle
       ("fonun kendi fiyatı yazılmıyor, çünkü bir piyasa seviyesi değil") bir
       TASARIM GEREKÇESİ, okuyucunun ihtiyacı değil; kararın kendisi bu
       yorumda yaşıyor ve ekrandan indi. Kalan tek cümle okuyucunun gerçekten
       bilmesi gereken şey: yön güvenilir, yüzde değil. */
    worldMarketsHint:
      "ABD'de dolar bazında işlem gören MSCI ülke fonlarının günlük değişimi. Yönü yerel endeksle aynı, yüzdesi kur ve seans farkıyla ayrışabilir.",
    // Geri sayımın kısa birimleri — "18 dk 42 sn"
    unitD: "g",
    unitH: "sa",
    unitM: "dk",
    unitS: "sn",
    macroSummary: "Makro",
    todayFlow: "Bugünün Akışı",
    /* KAYNAK SATIRI BESLEMEYİ ADIYLA SÖYLÜYOR. Bir dönem "Alpaca IEX"
       yazıyordu ve o besleme konsolide hacmin yirmide birini görüyordu;
       gerekçe `lib/providers/alpaca.ts` başında. Gecikme de artık "olabilir"
       değil, bilinen bir sayı. */
    sourceLine:
      "Fiyat: Alpaca konsolide veri akışı · Profil ve bilanço: Finnhub · Makro: FRED",
    sourceNote: "Endeksler ve ülke borsaları ABD'deki fonlarla izlenir · seans içinde fiyat gerçek zamanlı (IEX); az işlem gören semboller, hacim ve seans dışı 15 dakika gecikmeli",
    // Kahramanın zil künyesi: hangi zile sayıldığı ve bir sonraki zil.
    bellOpen: "Açılış Zili",
    bellClose: "Kapanış Zili",
    nextOpen: "Sonraki Açılış",
    bellsLabel: "Zil Saatleri",
    /* Dünya satırlarının HİÇBİRİ bu seansta işlem görmediyse künyenin ilk
       cümlesinin yerine geçer: yüzdeler bugünün değil son kapanışın. */
    worldLastCloseHint: "Yüzdeler son kapanışa göre; bu seansta işlem yok. Yönü yerel endeksle aynı, yüzdesi kur ve seans farkıyla ayrışabilir.",
    // Giriş yapmamış okuyucu: bir listesi olabilir, "henüz yok" demek yanlış.
    watchlistSignedOutTitle: "Favorilerini Burada Gör",
    watchlistSignedOutHint: "Giriş yapınca takip ettiğin semboller fiyatıyla burada listelenir.",
    // Yüzen bölüm dizini: adı ve altı durağı. Kısa, çünkü telefonda altısı tek şeritte.
    // Dizinin sağındaki küçük geri sayımın öneki: "Açılışa 01 sa 04 dk".
    /* Sektörler ve temalar bandı (28 Eylül): günün hareketi genişten dara.
       Sektör adları ve fon künyesi `marketExtras`ten, tema adları ve
       sıralama başlığı `themes`ten okunuyor; burada yalnızca bandın kendi
       metinleri var. */
    textureTitle: "Sektörler ve Temalar",
    textureNote: "Günün hareketi önce on bir sektörde, sonra tematik listelerde.",
    sectorsHeading: "Sektörler",
    sectorsLink: "Sektör Tablosu",
    themesLink: "Tüm Temalar",
    /* Son kapanışa "Günün En Güçlüsü" denmiyor (dünü bugün diye anlatmak
       olurdu); künye hangi günü anlattığını adıyla söylüyor. */
    /* HANGİ EVREN (28 Eylül). Kartlar "Günün En Güçlüsü" diyordu ve
       Enerji +%1,32 iken en güçlü olarak +%0,01'lik bir tema gösteriliyordu;
       okuyucu haklı olarak "yanlış mı" diye sordu. İki ölçü ayrı evren:
       sektörler SPDR fonunun (piyasa değeri ağırlıklı) değişimi, temalar
       üye hisselerin eşit ağırlıklı medyanı. Etiketler ve künyeler bunu
       adıyla söylüyor. */
    sectorsWeight: "Piyasa Değeri Ağırlıklı",
    /* Şeridin genişlik künyesi (9 Ekim): bu seansta yükselen ve düşen fon
       sayısı, başlığın yanında bölünmüş bir çubukla. Künye, cümle değil. */
    sectorsBreadth: "{up} Yükselen · {down} Düşen",
    sectorsMedian: "Sektör Medyanı",
    /* Telefonda sektörlerin iki ucu (MarketTexture → SectorTiles, 15 Aralık).
       Uçta yön tersse (hepsi ekside bir günde "en çok yükselen" de düşüyor)
       söz Güçlü/Zayıf'a döner. */
    sectorsTopUp: "En Çok Yükselen",
    sectorsTopDown: "En Çok Düşen",
    sectorsStrongest: "En Güçlü",
    sectorsWeakest: "En Zayıf",
    /* Uçtaki değerler aynı yöndeyse söz o yönü adlandırır (19 Aralık 2026;
       sahibinin ekran görüntüsü: hepsi artıdayken "En Zayıf" altında yeşil
       +%0,13). Karar lib/market-texture.ts → pickLabel. */
    sectorsLeastUp: "En Az Yükselen",
    sectorsLeastDown: "En Az Düşen",
    /* Ölçerin yanındaki tek satır hüküm (lib/market-texture.ts → breadthVerdict). */
    sectorsVerdict: {
      broadUp: "Geniş Tabanlı Yükseliş",
      leanUp: "Yükseliş Ağırlıklı",
      mixed: "Karışık Seyir",
      leanDown: "Düşüş Ağırlıklı",
      broadDown: "Geniş Tabanlı Düşüş",
    },
    /* Isı şeridinin ekran okuyucu adı: on bir sektör en güçlüden en zayıfa. */
    sectorsStripLabel: "Sektörler en güçlüden en zayıfa: {list}",
    sectorsBreadthLabel: "On bir sektörün {up} tanesi yükseliyor, {down} tanesi düşüyor",
    themesHeading: "Temalar",
    /* Medyan işareti uçla çelişince (lib/market-texture.ts → themeEndLabel). */
    /* Uç tema kartının yükselen / düşen şeridi (MarketTexture → ExtremeCard). */
  },

  calendar: {
    title: "Ekonomik Takvim",
    subtitle: "ABD makro veri açıklamaları ve Fed toplantıları",
    impact: "Etki",
    impactHigh: "Yüksek",
    impactMedium: "Orta",
    impactLow: "Düşük",
    actual: "Gerçekleşen",
    forecast: "Beklenti",
    previous: "Önceki",
    time: "Saat",
    event: "Olay",
    day: "Gün",
    week: "Hafta",
    month: "Ay",
    empty: "Bu aralıkta planlanmış veri açıklaması yok",
    timesNote: "Saatler Türkiye saatiyle · altında New York (NY)",
    // Gün başlığındaki uzaklık rozeti: "Bugün" · "Yarın" · "3 gün sonra"
    today: "Bugün",
    tomorrow: "Yarın",
    daysAway: "Gün Sonra",
    // Sayaç: Türkçede sayıdan sonra tekil kalır, ikisi de aynı.
    eventOne: "Olay",
    eventMany: "Olay",
    highImpactShort: "Yüksek Etkili",
    // Kapağın üst künyesi sözlükte; sayfada dile göre ikili ifade vardı.
    eyebrow: "Ekonominin Ajandası",
    nextHigh: "Sıradaki Yüksek Etkili Açıklama",
    nextRelease: "Sıradaki Açıklama",
    noRelease: "Açıklama Yok",
    todayEmpty: "Bugün planlanmış veri açıklaması yok.",
    nextDay: "Sıradaki Açıklama Günü",
    released: "Açıklandı",
    scheduled: "Planlandı",
    datesNav: "Açıklama Günleri",
    pickedNote: "Yalnızca seçili gün gösteriliyor.",
    allDays: "Tüm Günler",
    viewLabel: "Takvim Görünümü",
    /* Önem süzgeci açıkken "açıklama yok" demek YANLIŞ olurdu: o gün başka
       önemde bir açıklama olabilir. Cümle süzgeci söylüyor. */
    emptyFiltered: "Seçili önemde bu aralıkta açıklama yok.",
    /* Lejant cümlesi (panel künyesi): rengin ne demek olduğu. Cümle,
       cümle düzeninde. */
    impactNote:
      "Yüksek etkili veriler (Fed kararı, enflasyon, istihdam) piyasayı en çok oynatan açıklamalardır; orta ve düşük etkililer daha sınırlı tepki görür.",
    // Kapak kartının geri sayımı. Birim ekleri küçük harf (CLAUDE.md).
    countdown: "Kalan Süre",
    unitDay: "gün",
    unitHour: "sa",
    unitMinute: "dk",
    unitSecond: "sn",
    // Altı haftalık görünüm.
    aheadTitle: "Önümüzdeki Altı Hafta",
    aheadHighlights: "Yüksek Etkili",
    aheadNoHigh: "Yüksek etkili açıklama yok.",
    thisWeek: "Bu Hafta",
    // Son Açıklanan Veriler + Claude notu (18 Ekim; lib/release-notes.ts).
    releasedTitle: "Son Açıklanan Veriler",
    releasedWindow: "Son 10 Gün",
    releasedVsForecast: { above: "Beklentinin Üstünde", below: "Beklentinin Altında", inline: "Beklentiyle Aynı" },
    releasedVsPrevious: { above: "Öncekinin Üstünde", below: "Öncekinin Altında", inline: "Öncekiyle Aynı" },
    releasedContext: "Genelde Ne Anlama Gelir",
    releasedLoading: "Claude veriyi yorumluyor…",
    releasedUnavailable: "Not şu an hazırlanamadı; birazdan yeniden dene.",
    releasedDisclosure:
      "Notlar yalnız açıklanan değerden, beklentiden ve önceki değerden Claude ile yazıldı. Piyasa için söylenen genel eğilimdir, bugünün fiyatı için tahmin değildir; yatırım tavsiyesi değildir.",
  },

  /* Takvim kapağının sol kolonu: bu ayın önemli açıklamaları (18 Ekim).
     Gerekçe components/calendar/MonthReleases.tsx. */
  calendarMonth: {
    title: "Bu Ayın Önemli Verileri",
    // Saati geçmiş ama değeri gelmemiş satır: yayın iddiası taşımaz.
    passed: "Geçti",
    // "+3 Veri Daha" — sayı + isim kalıbı, künye.
    more: "Veri Daha",
    monthView: "Ay Görünümü",
    listLabel: "Bu ayın yüksek ve orta etkili veri açıklamaları",
    /* Künye (24 Kasım): sıradakiler öne alındığı için kalan sayılır. */
    highLeft: "{n} Yüksek Etkili Kaldı",
    highDone: "{n} Yüksek Etkili Açıklandı",
  },

  earnings: {
    emptyWatchlist: "Favorilerinde bu aralıkta bilanço yok",
    emptyWatchlistHint:
      "Takip ettiğin şirketlerden hiçbiri bu tarih aralığında sonuç açıklamıyor.",
    clearFilter: "Filtreyi Kaldır",
    subtitle: "Şirketlerin finansal sonuç açıklama tarihleri",
    beforeOpen: "Açılış Öncesi",
    afterClose: "Kapanış Sonrası",
    duringMarket: "Seans İçi",
    timeUnknown: "Saat Belirsiz",
    /* Takvim kartında beklenti satırlarının yerini alan künye. Cümle değil
       künye olduğu için Title Case. */
    noEstimate: "Beklenti Yok",
    epsEstimate: "EPS Beklentisi",
    /* Kompakt yuvanın öneki — "Yaklaşan Bilançolar" panelinde sayının
       yanında tek kelime. Analizler tablosunun başlığı "HBK / Beklenti"
       dediği için aynı sayfada aynı kısaltma. */
    epsEstimateShort: "HBK",
    /* Yaklaşan bilanço kartındaki geçmiş bağlamı. "Geçen çeyrek" DEĞİL
       "son açıklanan": aradaki çeyrek atlanmış olabilir ve tarih zaten
       yanında yazıyor. */
    /* Yaklaşan bilanço kartındaki geçmiş bağlamı. Ham sayı DEĞİL karne:
       tarih, gerçekleşen ve sapma zaten aşağıdaki Geçmiş Bilançolar
       tablosunda var; burada olan şey o tablonun SÖYLEMEDİĞİ özet. */
    beatRecord: "Beklenti Karnesi",
    epsAvgSurprise: "Ortalama Sapma",
    epsLatest: "Son Çeyrek EPS",
    epsBeatCount: "{beat}/{total} Çeyrekte Aşıldı",
    beatRecordLine: "Son {total} çeyreğin {beat} tanesinde beklenti aşıldı",
    beatRecordNone: "Son {total} çeyrekte beklenti aşılmadı",
    beatRecordAll: "Son {total} çeyreğin tamamında beklenti aşıldı",
    epsActual: "Açıklanan EPS",
    revenueEstimate: "Gelir Beklentisi",
    revenueActual: "Açıklanan Gelir",
    surprise: "Sapma",
    quarter: "Çeyrek",
    timing: "Zamanlama",
    period: "Dönem",
    reportDate: "Rapor Tarihi",
    revenueShort: "Gelir",
    epsFull: "EPS (Hisse Başına Kâr) · Gerçekleşen değer beklentiyle aynı ölçüde, genellikle tek seferlik kalemlerden arındırılmıştır; F/K ise şirketin resmî (GAAP) kârından hesaplanır.",
    spotlight: "Öne Çıkanlar",
    addToCalendar: "Takvime Ekle",
    alsoReporting: "Diğer Açıklayanlar",
    /* Kartı olmayan günde liste günün tamamı: "Diğer" yanlış (19 Aralık). */
    reportingAll: "Açıklayanlar",
    /* Telefonda listenin başındaki aralık anahtarının künyesi (19 Aralık). */
    rangeLabel: "Liste Aralığı",
    /* Türkçede sayıdan sonra çoğul eki gelmez, iki değer de aynı; ayrım
       İngilizce için — "1 companies" yazıyordu. Desen `eventOne/eventMany`
       çiftinden geliyor, o zaten bu iş için vardı ama dört yere
       uygulanmamıştı. */
    companyOne: "Şirket",
    companyMany: "Şirket",
    empty: "Bu aralıkta bilanço açıklaması yok",
    marketCapShort: "PD",
    rangeWeek: "Hafta",
    rangeMonth: "Ay",
    /* Listenin altındaki aralık anahtarının yanındaki satır. Cümle, künye
       değil — Title Case kapsamı dışında. */
    endOfWeekList: "Haftanın sonu. Bir ay ilerisini görmek için aralığı değiştir.",
    endOfMonthList: "Ayın sonu. Daha yakın bir pencere için haftaya dön.",
    /* Tek satır: uzun hâli 1024px kapağın ikinci satırına tek kelime
       bırakıyordu. Sıralama ölçütü zaten sütun başlığında yazılı. */
    subtitleLong: "Şirketlerin finansal sonuç açıklama tarihleri · piyasa değerine göre sıralı",
    /* Bilançolar ekranının üç sekmesi — takvim, analizler ve takip listesi
       aynı konunun üç görünümü, ayrı sayfalar değil. */
    tabCalendar: "Takvim",
    tabAnalyses: "Analizler",
    tabWatchlistShort: "Takip",
    tabWatchlist: "Takip Ettiklerim",
    /* Dar sütunlarda tam etiket komşu hücreye taşıyor. */
    beforeOpenShort: "Açılış Öncesi",
    afterCloseShort: "Kap. Sonrası",
    /* Günün analizi kartındaki üçüncü ölçünün adı. Yanındaki ikisi "Gelir"
       ve "EPS" derken bu yalnızca bir ok ve yüzdeydi; okuyucu üç yüzdeden
       birinin neyin yüzdesi olduğunu bilemiyordu. */
    reactionShort: "Hisse",
  },

  /* Bilanço analizleri — açıklanmış çeyreğin okunmuş hâli. */
  analysis: {
    title: "Bilançolar",
    reportNavigation: "Rapor Bölümleri",
    reportOverview: "Genel Bakış",
    reportOutlook: "İleriye Bakış",
    /* Bölüm adı = sekme adı (gerekçe `stock.chapterValuation` üstünde).
       "Detaylı Değerlendirme" sekmesi "Özet" panelinde açılıyordu. */
    chapterFigures: "Rakamlar",
    chapterReading: "Değerlendirme",
    listTitle: "Son Bilanço Analizleri",
    filteredReports: "Listelenen Raporlarda Görüş Dağılımı",
    /* Paylaşım kartının üst künyesi — kart sabit Türkçe basıyordu. */
    ogEyebrow: "Bilanço Analizi",
    /* Hisse sayfasındaki panel — orada zaten şirketin içindesin, adı
       tekrar etmeye gerek yok. */
    symbolPanelTitle: "Bilanço Analizleri",
    /* Takvim sekmesinin altındaki şerit — analizler geçmiş bilançolara ait
       olduğu için ileriye bakan takvimde kendiliğinden görünmüyorlar. */
    recentStrip: "Son Yazılan Analizler",
    symbolPanelAll: "Tüm Analizler",
    thisWeekAnalyzed: "Bu Hafta Analiz Edilenler",
    upcomingEarnings: "Yaklaşan Bilançolar",
    goToCalendar: "Takvime Git",
    /* Rozetin kuyruğundaki bağlantı. Bir süre "Karne →" yazıyordu ve o
       kelime artık var olmayan bir PNG'yi işaret ediyordu — bağlantının
       gittiği yer baştan beri analiz sayfasıydı. */
    /* Rozetin bağlantı kısmı: ok metinde değil ikonda (AnalysisBadge). */
    analysisOpen: "Analiz",
    analysisOpenLabel: "{symbol} bilanço analizi: görüş {verdict}, skor {score}",

    /* Kayıtta buy/hold/sell duruyor; ekranda okunan bunlar. */
    verdictBuy: "AL",
    verdictHold: "TUT",
    verdictSell: "SAT",
    verdictLabel: "Genel Görüş",
    /* Paylaşım kartındaki hedef fiyat çipi — sabit "Hedef" yazıyordu. */
    ogTarget: "Hedef",

    /* Tablo 1180px ve kendi kabında yatay kayıyor; kap klavyeyle
       odaklanabilir olduğu için bir adı olmak zorunda. */
    tableRegion: "Analiz Tablosu",
    /* Satırı kaplayan bağlantının adı — satır artık bağlantı değil,
       içinde bağlantı taşıyan bir satır. */
    rowLink: "{symbol} · {period} analizini aç",
    colSymbol: "Sembol",
    colCompany: "Şirket · Dönem",
    colReported: "Açıklanma",
    colRevenue: "Gelir · Yıllık",
    colEps: "HBK / Beklenti",
    colReaction: "Hisse Tepkisi",
    colScore: "Skor",
    colVerdict: "Görüş",
    colCard: "Analiz",
    /* Türkçede sayıdan sonra çoğul eki gelmiyor; çift İngilizce için. */
    colCardMany: "Analiz",

    searchPlaceholder: "Sembol veya şirket ara",
    searchEmpty: "\"{query}\" ile eşleşen analiz yok.",
    searchClear: "Aramayı Temizle",
    resultCountOne: "{count} Analiz",
    resultCountMany: "{count} Analiz",
    sortDate: "Tarihe Göre",
    sortScore: "Skora Göre",
    sortReaction: "Tepkiye Göre",
    /* Telefonda kısa ama tam adlar (19 Aralık, mobil tur): üç düğme ve
       Kart/Liste anahtarı tek satıra sığsın. */
    sortDateShort: "Tarih",
    sortScoreShort: "Skor",
    sortReactionShort: "Tepki",
    filterAll: "Tümü",
    filterThisWeek: "Bu Hafta",
    filterWatchlist: "Takip Ettiklerim",

    summary: "Özet",
    detailed: "Detaylı Değerlendirme",
    strengths: "Güçlü Yönler",
    risks: "Riskler",
    upcomingDev: "Beklenen Gelişmeler",
    quarterlyRevenue: "Çeyreklik Gelir",
    /* Birim sütunların üstünde altı kez tekrar etmesin diye başlıkta. */
    unitBillionUsd: "Milyar $",
    unitMillionUsd: "Milyon $",
    legendActual: "Gerçekleşen",
    legendProjected: "Şirket Öngörüsü",
    guidanceTitle: "{period} Şirket Öngörüsü",
    guidanceTitleFallback: "Gelecek Çeyrek Öngörüsü",
    legendRange: "Şirket Aralığı",
    legendConsensus: "Piyasa Beklentisi",
    /* Öngörü çubuklarının ekseni orta noktaya göre YÜZDE sapma ve kart
       içinde ortak: en geniş bant ekseni belirliyor. Bu satır olmadan uzun
       bir çubuk "geniş aralık" diye okunuyor, oysa yalnızca "bu karttaki en
       geniş bant" demek. {value} eksenin ucundaki yüzdeyle doluyor. */
    /* İŞARETLERİN NE ANLATTIĞI DÜZ TÜRKÇEYLE. Not bir dönem yalnızca
       "Çubuklar orta noktaya göre ölçekli · eksen ±%5,8" diyordu: doğru ama
       yalnızca grafiği zaten çözmüş birine bir şey söylüyordu. Okuyucunun
       sorduğu soru "mavi ne, siyah ne" idi ve cevabı hiçbir yerde yazmıyordu.
       Cümle olduğu için Title Case kapsamı dışında. */
    /* Öngörü satırındaki renkli yargı. Kayıtta `evaluation` yoksa bandın
       iki ucu ile piyasa beklentisi karşılaştırılıp buradan seçilir. */
    guidanceAbove: "Beklenti Aralığın Üstünde",
    guidanceBelow: "Beklenti Aralığın Altında",
    guidanceInline: "Beklentiyle Uyumlu",
    /* Grafik künyeleri — kayıtta künye yoksa gövdedeki sayılardan kurulur. */
    revenueGrowthYoy: "Yıllık Gelir Büyümesi",
    epsSurprise: "Hisse Başına Kâr Sapması",
    stockReaction: "Bilanço Sonrası Tepki",
    nextPeriod: "Sonraki Dönem",
    /* Tur 5 (28 Kasım): konuşmacı her zaman CEO değil (Dell: Başkan
       Yardımcısı & COO); etiket unvandan bağımsız. */
    ceoMessage: "Yönetimden",
    analystTarget: "Ort. Analist Hedefi",
    analystTargetCount: "Ort. Analist Hedefi ({count})",
    upsidePotential: "Yükseliş Potansiyeli",
    closePrice: "Bilanço Günü Kapanışı",
    /* Kayıttaki fiyat donuk, bu canlı. İkisi tanımı gereği farklı sayı;
       adları da farklı olmalı ki yan yana dururken hata gibi okunmasın. */
    livePrice: "Şu An",
    /* Borsa kapalıyken "Şu An" yerine bu yazılıyor. "Önceki Kapanış"
       DEĞİL: sayfada bir de "Bilanço Günü Kapanışı" var ve "önceki",
       bilançodan önceki kapanış diye okunuyordu. Kastedilen en son
       kapanış. */
    lastClose: "Son Kapanış",
    sinceReport: "Bilanço Gününden Bugüne",
    reactionNote: "Yazıldığı Andaki Tepki",
    return1y: "1 Yıllık Getiri",
    /* Değerleme künyesi. Kısaltmalar Türkiye'de yerleşik olduğu gibi
       bırakıldı — F/K açılımıyla yazılınca ("Fiyat / Kazanç") künye
       satırına sığmıyor ve zaten kimse öyle aramıyor. */
    /* Kayıttan gelen ölçülerin penceresi. Küçük harf çünkü künye, başlık
       değil. "analiz günü" denmedi: okuyucu analizin ne zaman yazıldığını
       bilmiyor, bilanço gününü ise kartın hemen üstünde okuyor. */
    asOfReport: "Bilanço Günü",
    asOfToday: "Bugün",
    peRatio: "F/K",
    pegRatio: "PEG",
    netMargin: "Net Kâr Marjı",
    /* Ölçünün penceresi — künye, başlık değil; cümle düzeninde kalıyor.
       "TTM" yazılmadı: sitenin okuru Türkçe okuyor ve kısaltma burada
       kazanç sağlamıyor. */
    trailing12m: "Son 12 Ay",
    afterHours: "Seans Sonrası",
    nextEarnings: "Sonraki Bilanço",
    /* BİLANÇO DETAYI, 24 Eylül. Potansiyel artık kapaktaki fiyattan
       ölçülüyor ve hangi fiyattan ölçüldüğü yazılı; hedefin kendisi
       bilanço günü ortalaması olarak künyeleniyor. */
    upsideFromToday: "Bugünkü Fiyata Göre",
    upsideFromReport: "Bilanço Günü Kapanışına Göre",
    aboveTarget: "Hedefin Üzerinde",
    peAtToday: "Bugünkü Fiyatla",
    newerAnalysis: "Daha Yeni Analiz",
    guidanceTitleReported: "{period} Öngörüsü (Açıklandı)",
    readMore: "Devamını Oku",
    readLess: "Daha Az Göster",
    missingQuarter: "Eksik Çeyrek",
    quarterOnQuarter: "Çeyreklik",
    yearOnYear: "Yıllık",
    preparedWith: "Claude ile Hazırlandı",
    readMinutes: "{count} Dakikalık Okuma",

    empty: "Henüz yayımlanmış bilanço analizi yok",
    emptyHint:
      "Bir şirket bilançosunu açıkladıktan sonra değerlendirmesi burada yayımlanır.",
    emptyWatchlist: "Takip ettiklerin için henüz analiz yok",
    emptyWatchlistHint:
      "Favorilerine eklediğin şirketlerden biri bilanço açıkladığında analizi burada görünür.",
    emptyFilter: "Bu filtreyle eşleşen analiz yok.",
    notFound: "Analiz Bulunamadı",
    notFoundHint: "Bağlantı eski olabilir; listeden tekrar dene.",
    signedOut: "Takip Listesi için Giriş Yap",
    signedOutHint:
      "Favorilerine eklediğin şirketlerin bilanço ve analizleri bu sekmede toplanır.",
    watchlistAnalyses: "Takip Ettiklerinin Analizleri",
    watchlistCalendar: "Takip Ettiklerinin Takvimi",

    fallbackNote:
      "Bu analiz henüz Türkçeye çevrilmedi; orijinal diliyle gösteriliyor.",
    publishNote: "Analizler bilanço açıklandıktan sonra ~1 saat içinde yayımlanır.",
    disclaimer:
      "Bu analiz şirketin resmi bilanço bülteni ve kazanç çağrısına dayanır. Yatırım Tavsiyesi Değildir.",
    sourcesLabel: "Kaynaklar",
    // Seçim piyasa değerine, sıra tarihe göre: künye ikisini birden söylüyor.
    upcomingOrderNote: "En Büyük Şirketler · Tarih Sırasıyla",
    upcomingOrderNoteWatch: "Takip Ettiklerin ve En Büyükler · Tarih Sırasıyla",
    openAnalysisAria: "{company} analizini aç",
  },

  /* Teknik analiz — /teknik-analiz ve /teknik-analiz/[sembol].
     Görüş etiketleri (AL/TUT/SAT) `analysis` bloğundan okunuyor: aynı karar,
     aynı sözlük. Burada yalnızca bu ekranlara özgü olanlar var. */
  technical: {
    atPublicationComment: "Yayın Anındaki Yorum",
    notAdviceShort: "Yatırım Tavsiyesi Değildir",
    sinceAnalysis: "Analizden Bu Yana",
    eyebrow: "Günlük Teknik Görünüm",
    title: "Teknik Analiz",
    /* Tek satır: uzun hâli 1024px kapağın ikinci satırına iki kelime
       bırakıyordu. */
    description: "Takip edilen hisselerde trend, destek-direnç, alım bölgesi ve stop.",
    slotPremarket: "Açılış Öncesi",
    slotMidsession: "Seans İçi",
    slotLateday: "Kapanış Öncesi",
    latestEdition: "Son Yayın",
    nextEdition: "Sıradaki Yayın",
    /* Saat künyesinin yanındaki kalan süre (NextEditionIn). */
    nextEditionIn: "{d} Sonra",
    scheduleLabel: "Yayın Saatleri",
    schedule: "Her işlem günü {pre}, {mid} ve {late}",
    /* GÜNÜN YAYINLARI ŞERİDİ (8 Kasım) — `EditionTrack`. Düğüm etiketleri
       kısa: 390'da düğüm sütunu ~80 piksel ve etiket hap içinde tek satır. */
    editionTrack: {
      label: "Günün Yayınları",
      latest: "Son Yayın",
      current: "Bu Yayın",
      next: "Sıradaki",
      nextIn: "Sıradaki Yayına {d}",
    },
    /* Kapaktaki hücrelerin yüzdesi — kural eski `TechnicalPulse` → "KAPAĞIN SAĞ KOLONU" (git geçmişinde). */
    pulseChangeNote: "Yüzdeler günün değişimi: seans sürerken anlık fiyattan, değilse son yayın anından.",
    /* Ana sayfa panelinde hissenin bugünkü durumu (24 Kasım;
       lib/technical-status.ts). Künye: Title Case; `{pct}` uzaklık. */
    status: {
      zone: "Alım Bölgesinde",
      stopBroken: "Stopun Altında",
      stop: "Stopa {pct}",
      overbought: "Aşırı Alım · RSI {rsi}",
      oversold: "Aşırı Satım · RSI {rsi}",
      resistance: "Dirence {pct}",
      support: "Desteğe {pct}",
      atResistance: "Dirençte",
      atSupport: "Destekte",
    },
    statusNote: "Günlük değişim ve seviyelere uzaklık, yayın anındaki fiyata göre hesaplanır.",
    highlights: "Bugün Öne Çıkanlar",
    /* Kapaktaki gösterge çizimlerinin künyeleri (`SignalGauges`). */
    gauges: {
      avg50: "50G",
      avg200: "200G",
      average: "Ort.",
    },
    /* Kapaktaki yatay fiyat ölçeği (`LevelScale`). */
    levelScale: "Fiyat Ölçeği",
    /* Kart rayındaki çentik adları (`LevelTrack`): kısa hâller. */
    railZone: "Bölge",
    railSell: "Tepki {n}",
    changedToBuy: "Ala Döndü",
    changedToHold: "Tuta Döndü",
    changedToSell: "Sata Döndü",
    stanceLabel: "Teknik Görünüm",
    /* Şirket sayfasındaki teknik kartta görüşün kaynağı ve ufku (28 Kasım
       2026, Görsel Tur 4): aynı ekranda Claude, analist ve teknik görüş yan
       yana; hangisinin ne olduğu hapın yanında yazıyor. */
    stockCardSource: "Günlük Teknik Görünüm",
    readAnalysis: "Analizi Oku",
    shareTitle: "Bu Analizi Paylaş",
    /* "Şu An" DEĞİL: kotasyon Alpaca'nın 15 dakika gecikmeli SIP akışı ve aynı
       ekranın veri damgası bunu söylüyor. Etiket tazeliği abartmasın. */
    now: "15 Dakika Gecikmeli",
    /* Melez kotasyonda fiyat IEX'ten gerçek zamanlıysa (lib/providers/index.ts). */
    nowRealtime: "Gerçek Zamanlı",
    /* Detay ekranında fiyatın ADI; gecikme yanında rozet olarak (`now`).
       Etiketin kendisi "15 Dakika Gecikmeli" olunca okuyucu fiyatın ne
       olduğunu değil yalnızca ne kadar geç olduğunu okuyordu. */
    currentPrice: "Güncel Fiyat",
    atAnalysis: "Analiz Anında",
    levelPassed: "Geçildi",
    levelBroken: "Kırıldı",
    levelsNote: "Fiyata Uzaklık",
    /* Kapak grafiğinin seviye merceği (26 Kasım; `PriceChart`): grafikteki
       dar bandın sağda büyütülmüş hâli. Büyütme yalnız ≥ 1,5 katta yazılır. */
    lensTitle: "Seviye Bandı",
    lensZoom: "{n} Kat Yakın",
    target: "Hedef {n}",
    targetsLabel: "Hedefler",
    resistance: "Direnç",
    entryZone: "Alım Bölgesi",
    support: "Destek",
    stop: "Stop",
    summary: "Değerlendirme",
    indicators: "Göstergeler",
    movingAverages: "Hareketli Ortalamalar",
    goldenCross: "Altın Kesişim",
    deathCross: "Ölüm Kesişimi",
    sessionsAgo: "{n} Seans Önce",
    sessionsAgoOne: "1 Seans Önce",
    lastSession: "Son Seansta",
    aboveMa: "{n} Günlüğün Üzerinde",
    belowMa: "{n} Günlüğün Altında",
    notEnoughHistory: "Yeterli Geçmiş Yok",
    rsi: "RSI (14)",
    rsiOverbought: "Aşırı Alım",
    rsiOversold: "Aşırı Satım",
    rsiNeutral: "Nötr Bölge",
    macd: "MACD (12, 26, 9)",
    macdLine: "MACD",
    macdSignal: "Sinyal",
    macdHistogram: "Histogram",
    macdNote: "Sıfır çizgisinin sağı pozitif, solu negatif. Histogram, MACD ile sinyal arasındaki farktır.",
    macdAbove: "Sinyalin Üzerinde",
    macdBelow: "Sinyalin Altında",
    crossedLastSession: "Son Seansta Kesişti",
    crossedSessionsAgo: "{n} Seans Önce Kesişti",
    crossedSessionsAgoOne: "1 Seans Önce Kesişti",
    volume: "Hacim",
    volumeLast: "Son Seans",
    volumeAverage: "20 Günlük Ortalama",
    volumeRatio: "Ortalamaya Oran",
    volumeToday: "Gün İçi ({time} İtibarıyla)",
    atr: "Günlük Aralık (ATR 14)",
    atrShare: "Fiyata Oranı",
    range52: "52 Haftalık Bant",
    range52Low: "Dip",
    range52High: "Tepe",
    range52Below: "Tepenin {n} Altında",
    range52AtHigh: "Tepede",
    /* NE ANLATIYOR — HER KUTUNUN BAŞINDA.
       Göstergeler sayfası RSI, MACD ve pivot gibi adları hiç açıklamadan
       basıyordu: değeri okuyan ama ölçünün ne olduğunu bilmeyen okuyucu
       için sayfa bir gösterge paneli değil bir bilmeceydi. Her kutu artık
       başlığının altında bir-iki cümleyle kendini anlatıyor; cümleler
       jargonsuz ve iddiasız — "şu sayı şu demek", "al" ya da "sat" değil. */
    maLead:
      "Son 20, 50, 100 ve 200 seansın ortalama kapanışı. Fiyat ortalamanın üstündeyse o dönemde alan taraf önde, altındaysa satan taraf.",
    rsiLead:
      "Yükselişin hızını 0 ile 100 arasında ölçer. 70'in üstü hızlı yükseliş, 30'un altı hızlı düşüş demek, tek başına al ya da sat sinyali değil.",
    macdLead:
      "İki hareketli ortalamanın arasındaki farkı izler. MACD sinyal çizgisinin üstündeyse hareket hızlanıyor, altındaysa yavaşlıyor demektir.",
    volumeLead:
      "O seansta kaç hisse el değiştirdi. Ortalamanın üstü hareketin arkasında gerçek ilgi olduğunu, altı hareketin cılız kaldığını gösterir.",
    atrLead:
      "Fiyatın bir günde ortalama ne kadar oynadığı. Stop bu salınımın içinde kalırsa sıradan bir gün bile onu tetikler.",
    range52Lead:
      "Son bir yılın en düşük ve en yüksek fiyatı; işaret bugünkü fiyatın bu bandın neresinde durduğunu gösterir.",
    pivotsLead:
      "Önceki seansın en yüksek, en düşük ve kapanışından hesaplanan referans fiyatlar. P denge noktası: üstü alıcının, altı satıcının bölgesi sayılır. R direnç, S destek adayıdır.",
    pivotR2: "2. Direnç",
    pivotR1: "1. Direnç",
    pivotP: "Denge Noktası",
    pivotS1: "1. Destek",
    pivotS2: "2. Destek",
    levelInZone: "Fiyat Bölgenin İçinde",
    maNote: "Yüzde, güncel fiyatın ortalamaya göre farkı; seviye defterindeki uzaklık ise fiyattan seviyeye.",
    pivots: "Pivot Seviyeleri",
    scenarios: "Senaryolar",
    bullCase: "Yükseliş Senaryosu",
    bearCase: "Düşüş Senaryosu",
    volumeRead: "Hacim Okuması",
    watch: "Dikkat Edilecekler",
    history: "Görüş Geçmişi",
    historyDate: "Tarih",
    historyEdition: "Yayın",
    historyStance: "Görüş",
    historyPlan: "Planın Seyri",
    historyRuns: "{n} Yayın",
    historyNote:
      "Aynı gün aynı kalan yayınlar tek satırda. Çubukta alım bölgesi ve stop (kırmızı çentik), tablodaki en düşük ve en yüksek seviye arasında ortak ölçekte.",
    moreSymbols: "Diğer Şirketler",
    noEditionYet: "Yayın Bekliyor",
    companyPage: "Şirket Sayfası",
    allStocks: "Bütün Hisseler",
    snapshotNoteClosed: "Göstergeler {date} kapanışına göre hesaplandı.",
    snapshotNote:
      "Göstergeler {date} kapanışına göre hesaplandı; fiyat 15 dakika gecikmelidir.",
    snapshotNoteRealtime:
      "Göstergeler {date} kapanışına göre hesaplandı; fiyat gerçek zamanlıdır (IEX).",
    method:
      "Ortalamalar, RSI, MACD, hacim ve pivot seviyeleri sitenin kendi günlük fiyat verisinden hesaplanır. Görüş, seviyeler ve senaryolar bu göstergelerin üzerine Claude tarafından yazılır.",
    disclaimer:
      "Buradaki görüş ve seviyeler teknik göstergelerin bir yorumudur. Yatırım Tavsiyesi Değildir; karar vermeden önce kendi araştırmanı yap.",
    langNote: "Bu analizin Türkçesi henüz yok; orijinal diliyle gösteriliyor.",
    /* Metin çevrilmemişse kartta duran rozet — orijinalin dil kodu. */
    originalBadge: "TR",
    empty: "Güncel Teknik Analiz Yok",
    emptyHint:
      "Analizler her işlem günü açılıştan önce ve seans içinde yayımlanır; beş günden eski görüşler burada gösterilmez.",
    notListed: "Bu Hisse Teknik Analiz Listesinde Yok",
    notListedHint: "Teknik analizi her işlem günü yayımlanan {n} hisse:",
    noAnalysis: "Bu Hisse için Henüz Analiz Yok",
    archiveLabel: "Teknik Analiz Arşivi",
    archiveNote: "Bu hisse artık takip listesinde yok. Fiyat ve seviyeler {date} tarihli yayına aittir.",
    noAnalysisHint: "Bu hissenin analizi her işlem günü açılıştan önce ve seans içinde yayımlanır.",
    distribution: "Görüş Dağılımı",
    stockCount: "{n} Hisse",
    stockCountOne: "{n} Hisse",
    trackedLabel: "Takipte",
    boardTitle: "Hisse Planları",
    /* BEKLEYEN SEMBOL — listeye yeni girmiş, ilk yayını henüz yok. */
    pendingLabel: "Bekliyor",
    /* Türkçede sayıdan sonra çoğul eki gelmiyor, iki değer de aynı; çift
       İngilizce için var (bkz. `plural`, lib/utils.ts). */
    pendingNoteOne:
      "{symbols} takip listesine yeni eklendi; ilk yayından sonra kartı burada görünecek.",
    pendingNoteMany:
      "{symbols} takip listesine yeni eklendi; ilk yayından sonra kartları burada görünecek.",
    /* GECİKEN YAYIN, YENİ SEMBOL DEĞİL. Pano yalnızca beş günden taze
       yayını taşıyor; bir sembolün yayını aksarsa panodan düşüyordu ve
       "listeye yeni eklendi" künyesiyle basılıyordu — daha önce onlarca kez
       yayımlanmış bir hisse için bu doğru değil. İki hâl artık ayrı
       cümleyle söyleniyor; ikisi de sessizce kaybolmuyor. */
    lapsedNoteOne:
      "{symbols} için son beş günde yeni yayın yok; kartı yeniden yayımlandığında görünecek.",
    lapsedNoteMany:
      "{symbols} için son beş günde yeni yayın yok; kartları yeniden yayımlandıklarında görünecek.",
    /* Telefonda kart katlaması (29 Kasım 2026, Görsel Tur 9 — gerekçe teknik-analiz/page.tsx). */
    foldMore: "{n} Hisse Daha",
    indicatorsMore: "Dört Gösterge Daha",
    foldLess: "Daha Az Göster",
    filterLabel: "Görüşe Göre Süz",
    filterAll: "Tümü",
    sellLevel: "Satış Seviyesi {n}",
    /* ---- Plan: üç soru, üç hücre ---- */
    planEntry: "Nereden Alınır",
    planTargets: "Nerede Satılır",
    planStop: "Nerede Vazgeçilir",
    planNearestSupport: "En Yakın Destek",
    planNearestResistance: "En Yakın Direnç",
    planNone: "Bu Yayında Yok",
    /* ---- Planı olmayan görüş (31 Ekim) ----
       Bölgesiz TUT ve SAT de "nereden alınır / nerede satılır" sorusuna
       cevap veriyor; sayılar rutinin seviyeleri, hâller fiyatın onlara göre
       yeri (gerekçe lib/technical.ts → openPlan). */
    openPlan: {
      noZone: "Bölge Yok",
      noBuy: "Alım Yok",
      toward: { support: "Destek", resistance: "Direnç", target: "Hedef", sellLevel: "Tepkide" },
      at: { support: "Destekte", resistance: "Dirençte", target: "Hedefte", sellLevel: "Tepki Seviyesinde" },
      beyond: { support: "Destek Kırıldı", resistance: "Direnç Geçildi", target: "Hedef Geçildi", sellLevel: "Seviye Geçildi" },
      legToward: { support: "Desteğe", resistance: "Dirence", target: "Hedefe", sellLevel: "Tepkiye" },
      legBeyond: { support: "Desteğin Altında", resistance: "Direncin Üstünde", target: "Hedefin Üstünde", sellLevel: "Seviyenin Üstünde" },
      whyHold: "Görüş TUT ve fiyat {where}: bu yayında alım bölgesi yok.",
      whyHoldPlain: "Görüş TUT: bu yayında alım bölgesi yok.",
      whySell: "Görüş SAT: alım planı yok, yükselişler satış için izlenir.",
      where: {
        between: "destekle direnç arasında",
        atSupport: "destekte",
        belowSupport: "desteğin altında",
        aboveSupport: "desteğin üstünde",
        atResistance: "dirençte",
        aboveResistance: "direncin üstünde",
        belowResistance: "direncin altında",
      },
      /* Bölgesiz TUT'un durum adı, ekseni ve "bundan sonra" cümlesi
         (31 Ekim; gerekçe components/technical/OpenRange.tsx). Cümleler
         seviye dilinde, "buradan alınır" yok — koşul rutinin kendi
         kuralından (`openWatchText`, open-plan.ts). Eski "Alım için
         izlenecek seviye …" / "Satış için izlenecek seviye …" cümleleri
         okura alım ve satış yeri gösteriyordu; kalktı. */
      noZoneTitle: "Alım Bölgesi Yok",
      state: {
        between: "Fiyat Destekle Direnç Arasında",
        atSupport: "Fiyat Destekte",
        belowSupport: "Fiyat Desteğin Altında",
        aboveSupport: "Fiyat Desteğin Üstünde",
        atResistance: "Fiyat Dirençte",
        aboveResistance: "Fiyat Direncin Üstünde",
        belowResistance: "Fiyat Direncin Altında",
      },
      watchBoth: "{support} desteği kırılırsa ya da {resistance} direnci aşılırsa sonraki yayın seviyeleri ve görüşü yeniden değerlendirir.",
      watchSupport: "{support} desteği kırılırsa sonraki yayın seviyeleri ve görüşü yeniden değerlendirir.",
      watchResistance: "{resistance} direnci aşılırsa sonraki yayın seviyeleri ve görüşü yeniden değerlendirir.",
      brokeSupport: "Fiyat {level} desteğinin altına indi; sonraki yayın seviyeleri ve görüşü yeniden değerlendirir.",
      clearedResistance: "Fiyat {level} direncinin üstüne çıktı; sonraki yayın seviyeleri ve görüşü yeniden değerlendirir.",
      rangeLabel: "Destek ile Direnç Arası",
      noLevels: "Seviyeler bir sonraki yayında yenilenir.",
      atLevel: "Fiyat Seviyede",
    },
    riskReward: "Risk / Getiri",
    /* "1 : 2,4" — bir birim riske karşı kaç birim getiri. */
    riskRewardValue: "1 : {n}",
    riskOverReward: "Bu planda risk, ilk hedefin getirisinden büyük.",
    /* Bacakların adı; yanına ham tutar ve yüzde yazılıyor. */
    riskLeg: "Risk",
    rewardLeg: "Getiri",
    /* Yüzdenin çapası — hangi fiyattan ölçüldüğü söylenmeden eksik. */
    riskAnchor: "Bölgenin Tepesinden · {n}",
    /* Liste kartının dar rayında çapanın yalnızca adı: sayı bir satır
       yukarıda, alım aralığının üst ucu olarak zaten yazılı. */
    riskAnchorLabel: "Bölgenin Tepesinden",
    readingLabel: "Planın Okuması",
    /* Cümleler: görüş ve fiyatın plana göre yeri birleşince altı durum. */
    readingInZone: "Fiyat alım bölgesinin içinde; plan alımı burada, vazgeçme noktasını {stop} altında görüyor.",
    readingInZoneNoStop: "Fiyat alım bölgesinin içinde; plan alımı burada görüyor.",
    readingHoldInZone: "Fiyat alım bölgesinde ama görüş TUT: plan alım için teyit (kapanış, hacim) bekliyor.",
    readingAbove: "Fiyat bölgenin {n} üstünde; plan kovalamıyor, {high} seviyesine geri çekilmeyi bekliyor.",
    readingBelow: "Fiyat bölgenin {n} altında ama stopun üstünde; {stop} tutundukça plan geçerli.",
    readingBelowNoStop: "Fiyat bölgenin {n} altında; plan bir sonraki yayında gözden geçirilir.",
    readingBelowStop: "Fiyat stopun ({stop}) altında; plan bozuldu, bir sonraki yayın yeni seviye kurar.",
    readingSell: "Görüş SAT: tepkiler {level} çevresinde satış için izlenir; {support} desteği kırılırsa düşüş sürer.",
    readingSellLevel: "Görüş SAT: tepkiler {level} çevresinde satış için izlenir.",
    readingSellSupport: "Görüş SAT: {support} desteği kırılırsa düşüş sürer.",
    readingSellPlain: "Görüş SAT: yeni alım planı yok.",
    /* ---- Gösterge özeti ---- */
    signalsLabel: "Göstergelerin Özeti",
    signalTrend: "Trend",
    signalMomentum: "Momentum",
    signalRange: "52 Haftalık Yer",
    trendUp: "Yukarı",
    trendDown: "Aşağı",
    trendMixed: "Karışık",
    trendAboveBoth: "50 ve 200 Günlüğün Üstünde",
    trendBelowBoth: "50 ve 200 Günlüğün Altında",
    trendAbove50Below200: "50 Günlüğün Üstünde, 200'ün Altında",
    trendBelow50Above200: "50 Günlüğün Altında, 200'ün Üstünde",
    momentumStrong: "Olumlu",
    momentumWeak: "Zayıf",
    momentumDetail: "RSI {rsi} · MACD {macd}",
    momentumDetailRsi: "RSI {rsi}",
    volumeHeavy: "Yoğun",
    volumeNormal: "Olağan",
    volumeLight: "Zayıf",
    volumeDetail: "Ortalamanın {n} Katı",
    rangeDetail: "Dip {low} · Tepe {high}",
    /* ---- Fiyat haritası ---- */
    levelRationale: "Seviyelerin Dayanağı",
    priceMap: "Fiyat Haritası",
    thesisLabel: "Görüşün Gerekçesi",
    sectionsLabel: "Analiz Bölümleri",
    // Dağılım logosunun bilgi kartı, yayını bekleyen sembolde.
    /* ---- Hisse Planları, 23 Eylül ----
       Telefonda dağılımın logo satırları gizli; bekleyen sayısı başlık
       künyesine iniyor ki hiçbir yerde kaybolmasın. */
    pendingCount: "{n} Bekliyor",
    /* Panoda son yayından eski bir kart — ayağında adıyla söyleniyor. */
    earlierEdition: "Önceki Yayın",
    /* SAT ve bölgesiz TUT kartının bacakları: fiyattan seviyeye uzaklık. */
    planToResistance: "Dirence",
    /* Pano künyesi: kaç kart bölgede, bölgeye %1'den yakın, stopun altında. */
    proximityLabel: "Plana Göre Fiyat",
    /* ---- Görüşler ne demek ----
       Görüş kartta tek kelime (AL/TUT/SAT) ve okuyucu onu bir emir gibi
       okuyordu: "şimdi hepsini al", "şimdi hepsini sat". Rutinin tanımı
       öyle değil (docs/claude-rutinler.md § 5): AL bir alım BÖLGESİ ve
       vazgeçme noktası olan plan, SAT yeni alım olmaması ve tepkide
       azaltma. Metinler o tanımı okuyucunun iki durumuna (pozisyonu var /
       yok) ve kademe sorusuna çeviriyor; tanımda olmayan bir şey (oran,
       vade, yüzde) uydurmuyor. */
    stanceGuide: {
      detailTitle: "{stance} Ne Demek?",
      boardTitle: "AL, TUT, SAT Ne Demek?",
      boardLead:
        "Görüş bir emir değil, planın tek kelimelik özetidir. Üçü de aynı soruya cevap verir: bugünkü grafikte yeni bir alım için gerekçe var mı, varsa nereden alınır ve nerede vazgeçilir.",
      noPosition: "Pozisyonun Yoksa",
      hasPosition: "Pozisyonun Varsa",
      whatToDo: "Ne Yapmalı?",
      scaling: "Kademeli mi, Tek Seferde mi?",
      othersLabel: "Öteki Görüşler",
      stickyTitle: "Görüş Neden Kolay Değişmez",
      sticky:
        "Görüş her yayında gözden geçirilir ama somut bir tetik olmadan değişmez: bir ortalamanın kırılması, stopun altına inilmesi ya da alım bölgesinin yeniden kurulması. Göstergeler günlük kapanışlardan hesaplanır; plan gün içi al-sat için değil, günlük grafiği okuyanlar için yazılır.",
      guideLink: "Ayrıntılı Rehber",
      buy: {
        short: "Trend yukarı; alım bölgesi, stop ve hedefler belli.",
        meaning:
          "Trend yukarı: fiyat 50 günlük ortalamanın üstünde ve bir desteğin üzerinde alım bölgesi kurulmuş. Stop ve hedefler belli, ilk hedef riskin en az 1,5 katı uzakta. “Hemen al” değil, “bu bölgede alım planı geçerli” demek.",
        noPosition:
          "Alım bölgenin içinde düşünülür. Fiyat bölgenin üstündeyse plan kovalamaz, geri çekilmeyi bekler; stopun altına inerse plan bozulur ve alım yapılmaz.",
        hasPosition:
          "Pozisyon taşınır, stop vazgeçme noktası olarak izlenir. Hedefler kâr almanın duraklarıdır: fiyat bir hedefe vardığında bir kısmını satıp kalanı sonraki hedefe taşımak yaygın bir yöntemdir.",
        scaling:
          "Bölge tek fiyat değil bir aralık. Alımı bölgeye yaymak (bir kısmı üst uçta, kalanı alt uca doğru) tek bir fiyata bağlanmayı önler. Tek seferde almak da plana aykırı değil, ama o zaman risk bölgenin tepesinden stopa kadar ölçülür. Tutarı stop mesafesi belirler: stop çalışırsa ne kadar kaybedileceği baştan bilinmeli.",
      },
      hold: {
        short: "Tablo karışık ya da fiyat bölgeden uzak; teyit bekleniyor.",
        meaning:
          "Tablo karışık ya da trend sağlam ama fiyat alım bölgesinden uzak. Ne yeni alım ne satış için yeterli gerekçe var; plan bir seviyenin netleşmesini bekliyor.",
        noPosition:
          "Acele edilmez. Alım bölgesi verilmişse fiyatın oraya gelmesi ve teyit (bölgede tutunan bir kapanış, ortalamanın üstünde hacim) beklenir; bölge yoksa listelenen destek ve dirençler izlenir.",
        hasPosition:
          "TUT satmak demek değil: pozisyon taşınır. Stop verilmişse o seviye, verilmemişse en yakın destek izlenir; aşağı kırılırsa görüş SAT'a dönebilir.",
        scaling:
          "Yeni alım teyitten sonra ve yine bölgeye yayılarak düşünülür. Var olan pozisyona eklemek için AL görüşünü beklemek, zayıflayan bir hissede pozisyonu büyütmenin önüne geçer.",
      },
      sell: {
        short: "Trend aşağı; yeni alım yok, tepkiler azaltma fırsatı.",
        meaning:
          "Trend aşağı: fiyat 50 ve 200 günlük ortalamaların altında. Yeni alım planı olmadığı için alım bölgesi ve stop yayımlanmaz; listelenen seviyeler, fiyat tepki verirse takılabileceği dirençlerdir.",
        noPosition:
          "Yeni alım yapılmaz; bu bir açığa satış önerisi de değil. Alım için görüşün TUT'a ya da AL'a dönmesi, yani fiyatın ortalamaları geri alması beklenir.",
        hasPosition:
          "“Hepsini hemen sat” demek değil. Plan, fiyatın dirençlere yükseldiği tepkileri pozisyonu azaltma fırsatı olarak görür. Destek kırılırsa düşüş sürer; o durumda tepki beklemek riski büyütür.",
        scaling:
          "Çıkış da kademeli olabilir: ilk dirençte bir kısmı, sonrakinde kalanı. Ne kadarının satılacağını maliyetin, portföydeki ağırlık ve vergi durumu belirler; ekran bunları bilemez.",
      },
    },
  },

  companies: {
    searchLabel: "Şirket Bul",
    searchPlaceholder: "Şirket veya sembol",
    searchSubmit: "Ara",
    searchResults: "“{query}” için {n} şirket",
    clearSearch: "Aramayı Temizle",
    searchEmpty: "Eşleşen Şirket Yok",
    searchEmptyHint: "Başka bir ad veya sembol dene; seçili sektör aramayı daraltır.",
    title: "Şirketler",
    subtitle: "Takip edilen şirketler: sektör, piyasa değeri ve hacim",
    sector: "Sektör",
    allSectors: "Tüm Sektörler",
    company: "Şirket",
    name: "Şirket Adı",
    price: "Fiyat",
    change: "Değişim",
    weekChange: "Haftalık",
    weekChangeHint: "Son 5 işlem gününün kapanışına göre değişim. Takvim haftası değil, seans sayısı.",
    empty: "Henüz şirket verisi yok",
    emptyHint:
      "Şirket profilleri hisse sayfaları ziyaret edildikçe ve günlük senkronla dolar.",
    // Cümle, başlık değil: sayaç tablonun altında bir bilgi satırı.
    showing: "{total} şirketin {n} tanesi",
    showMore: "Daha Fazla Göster",
    noQuoteNote:
      "Bu listedeki {n} şirketin fiyat, değişim ve hacim verisi sağlayıcıdan alınamadı. Kapsam dışındaki veya seyrek işlem gören semboller boş görünebilir.",
  },

  stock: {
    latestAnalysis: "Son Bilanço Analizi",
    earningsShortcut: "Bilançolara Git",
    experienceOverview: "Genel Bakış",
    experienceNav: "Şirket sayfası bölümleri",
    experienceEyebrow: "Şirket Dosyası",
    /* Fon sayfasının künyesi: "Şirket Dosyası" bir ETF için yanlış ad. */
    fundEyebrow: "Fon Dosyası",
    /* Profil kartının tek büyük okuması piyasa değeri; künye neyle
       hesaplandığını söylüyor (lib/data.ts → liveMarketCap). */
    capLiveNote: "Canlı Fiyatla Hesaplandı",
    capRank: "Piyasa Değeri Sırası",
    capRankOf: "Takip Edilen {n} Şirket İçinde",
    capLeader: "En Büyük: {symbol} · {value}",
    /* "S&P 500'deki", "Nasdaq 100'deki": iki endeksin sayısı da aynı eki
       alıyor (beş yüz-de, yüz-de); yeni bir endeks eklenirse eki denetle. */
    capRankOfIndex: "{index}'deki {n} Şirket İçinde",
    /* Profilin ikinci turu (1 Ekim) — gerekçe ProfileCard. Sayıya ek
       getiren kalıp yok ("%0,4'ü" gibi): ek rakamın okunuşuna bağlı ve
       her değerde değişirdi; sayı etiketin sonunda, eksiz. */
    capIndexShare: "{index} Toplamındaki Payı {value}",
    capTrackedShare: "Takip Edilenlerin Toplamındaki Payı {value}",
    capAbove: "{rank}. {symbol} · {value} Önde",
    capBelow: "{rank}. {symbol} · {value} Geride",
    capLens: "{n} Kat Büyütülmüş",
    bandAtLow: "Yılın Dibinde",
    bandAtHigh: "Yılın Zirvesinde",
    /* BÖLÜM ADI = SEKME ADI (23 Eylül). Sekmeler "Anahtar Metrikler" ve
       "Geçmiş Bilançolar" diyordu, tıklanınca açılan bölümler ise
       "Değerleme ve Beklentiler" ve "Çeyrek Çeyrek Performans": okuyucu
       tıkladığı yeri başka bir adla buluyordu. İkisi artık aynı anahtardan
       okunuyor; kısa, çünkü 390 pikselde dört sekme tek şeritte kayıyor. */
    chapterValuation: "Değerleme",
    chapterEarnings: "Bilançolar",
    chapterContext: "Gündem",
    profile: "Şirket Profili",
    sector: "Sektör",
    industry: "Alt Sektör",
    exchange: "Borsa",
    ipoDate: "Halka Arz",
    website: "Web Sitesi",
    metrics: "Temel Göstergeler",
    peRatio: "F/K Oranı",
    forwardPe: "İleri F/K (4 Çeyrek)",
    movingAverages: "Hareketli Ortalamalar",
    movingAverageRow: "{n} Günlük",
    /* Fiyat cetvelindeki çentik etiketi — dar, satırdaki adın kısası. */
    movingAverageShort: "{n}G",
    currentQuote: "Son Fiyat",
    movingAveragesShort:
      "Ortalama için yeterli geçmiş yok; elimizde {n} işlem günü var.",
    /* Sağlayıcı başka bir menkul kıymetin rakamlarını gönderdiğinde.
       Ölçüldü: BRK.B için A sınıfının rakamları geliyor. */
    spinOffNote:
      "Şirket bir bölümünü ayrı hisse olarak dağıttı ({symbol}, {date}). Son 12 ayın kârı eski şirketi de içerdiği için F/K ve kâr ölçüleri yazılmıyor; fiyat geçmişi ayrılmaya göre düzeltildi.",
    metricsMismatch:
      "Hisse başına ölçülerin bu paya ait olduğu doğrulanamadı; bu yüzden gösterilmiyor.",
    eps: "Hisse Başına Kâr",
    dividend: "Temettü Verimi",
    beta: "Beta",
    /* Aynı dize `analysis` ve `compare` bölümlerinde de var. Üçüncü kopya
       bilinçli: bu kartın satır etiketlerinin TAMAMI `stock` altında ve
       tek bir satır için başka bölüme uzanmak, sözlüğün bölüm sınırını
       ekranın sınırı olmaktan çıkarırdı. */
    netMargin: "Net Kâr Marjı",
    /* PAYDA ETİKETTE YAZILI ve bu zorunlu: hemen yanındaki Katılım
       Taraması da bir borç oranı gösteriyor ama paydası PİYASA DEĞERİ
       ("Faizli Borç / Piyasa Değeri"). İki oran aynı ekranda ve farklı
       tabanda; "Borç Oranı" gibi paydasız bir ad ikisini ayırt edilemez
       hâle getirirdi. Analist kartındaki iki farklı yüzde tabanının
       karışması tam olarak bu yüzden bir kez sorun olmuştu. */
    debtToEquity: "Borç / Özsermaye",
    high52: "52 Hafta En Yüksek",
    low52: "52 Hafta En Düşük",
    /* Bant bloğunun başlığı — iki ayrı satırın yerini alıyor. */
    country: "Ülke",
    week52Range: "52 Hafta Aralığı",
    /* İşaretçinin ne olduğunu SÖYLEYEN künye: dipten tepeye giden yolun ne
       kadarı geride kaldı. SAYI EKİ YOK ve bu zorunlu — Türkçede ek sayının
       OKUNUŞUNA göre değişiyor ("%90'ında" ama "%5'inde", "%72'sinde") ve
       yüzde her hissede farklı. Sabit bir ek çoğu sayıda yanlış olurdu;
       "içinde" edatı sayıdan önce gelip sorunu tümüyle ortadan kaldırıyor. */
    /* Yabancı ihraççıda çevrilmiş kârın dayanağı; {unit} yalnız bir ABD birimi
       tek paydan farklıysa basılır. */
    convertedEpsNote: "Hisse başı kâr {code} tutarından çevrildi ({date} kuru, 1 $ = {rate} {code}).",
    convertedEpsUnit: "ABD'de işlem gören bir birim {n} adi paya karşılık gelir.",
    homeCurrencyNote:
      "Hisse başı kâr şirketin raporlama parasında, {code} cinsinden; başlıktaki dolar fiyatıyla doğrudan karşılaştırılamaz. F/K oranı da o borsanın kendi içinde hesaplanmıştır.",
    analysts: "Analist Görüşleri",
    /* Kartın boşluğunu DOLDURAN değil, boşluğa HAK EDEN metin. Gerekçesi
       bileşenin kendi künyesinde: dağılımın en sık yanlış okunan üç yanı
       (hedef sanılması, zamanlama sanılması, öncü sanılması) tek paragrafta.
       Cümle olduğu için Title Case değil. */
    analystsNote:
      "Bu beş kova, hisseyi izleyen analistlerin 12 aylık tavsiyesidir; bir fiyat hedefi değildir ve ne zaman sorusunu yanıtlamaz. Tavsiyeler topluca ve geç değişir: dağılım çoğunlukla fiyatın ardından döner, önünden değil.",
    strongBuy: "Güçlü Al",
    buy: "Al",
    hold: "Tut",
    sell: "Sat",
    strongSell: "Güçlü Sat",
    /* Analist kartının dip künyesi — ölçünün altındaki mikro künye,
       başlık değil: cümle düzeninde kalıyor. */
    /* "Al Yönünde": Güçlü Al + Al toplamı. Rozet etiketi olduğu için
       Title Case. "Alım Tarafı" YAZILMADI —
       Türkçe finans dilinde o ifade kurumsal yatırımcıyı (buy-side)
       çağrıştırıyor, burada kastedilen tavsiyenin yönü. */
    analystLeaning: "Al Yönünde",
    valuationMore: "Ortalamalar ve Analist Seyri",
    analystOne: "Analist",
    analystMany: "Analist",
    analystListingNote:
      "Tavsiyeler şirketin ana kotasyonu ({code}) için toplanmıştır; bu sayfadaki fiyat ABD'de işlem gören payına aittir.",
    companyNews: "Şirket Haberleri",
    pastEarnings: "Geçmiş Bilançolar",
    nextEarnings: "Yaklaşan Bilanço",
    addToWatchlist: "Favorilere Ekle",
    removeFromWatchlist: "Favorilerden Çıkar",
    inWatchlist: "Favorilerde",
    addToPortfolio: "Portföye Ekle",
    inPortfolio: "Portföyünde {n} Adet",
    /* Künye açıklaması ŞABLON. Sabit Türkçe yazılmıştı ve dil ne olursa
       olsun "Fiyat, grafik, bilanço geçmişi ve haberler." gidiyordu — aynı
       fonksiyon sektör etiketini zaten çeviriyor olmasına rağmen.
       `{ad}` şirket adı ya da sembol, `{sektor}` varsa sektör. */
    metaWithSector: "{ad}, {sektor}. Fiyat, grafik, bilanço geçmişi ve haberler.",
    metaPlain: "{ad} hissesi: fiyat, grafik, bilanço geçmişi ve haberler.",
    metaFund: "{ad} ({sembol}): {izledigi}. Fiyat, grafik ve fon künyesi.",
    notFound: "Bu Sembol Bulunamadı",
    notFoundHint: "Sembolü kontrol et veya arama kutusundan tekrar dene.",
    throttled: "Biraz Yavaşla",
    throttledHint:
      "Kısa sürede çok fazla farklı hisse açtın. Veri sağlayıcılarımızın ücretsiz kotasını korumak için bir dakika beklemen gerekiyor.",
    peers: "Aynı Sektörden Şirketler",
    fundProfile: "Fon Künyesi",
    fundKind: "Tür",
    fundKindLabel: "Borsa Yatırım Fonu (ETF)",
    fundTracks: "İzlediği Piyasa",
    fundIssuer: "Fon Yöneticisi",
    fundNoteCountry:
      "Bu bir ABD borsa yatırım fonudur; ilgili ülkenin endeksinin kendisi değildir. Dolar cinsinden ve ABD seansında işlem görür. Yerel endeksle aynı yönü gösterir, ama kur farkı ve seans kayması yüzünden yüzdeler birebir tutmaz.",
    fundNoteIndex:
      "Bu bir borsa yatırım fonudur; endeksin kendisi değil, onu izleyen üründür. Fiyatı endeks seviyesinin bir oranıdır, günlük değişimi ise endeksle neredeyse birebir aynıdır.",
    fundKindActive: "Aktif Yönetilen ETF",
    fundNoteSector:
      "Bu fon sektörün kendisi değil, S&P 500'ün o sektördeki şirketlerini tutan bir sepettir. Şirketler piyasa değeriyle ağırlıklandırılır, ama tek şirketin payına tavan konur; bu yüzden ağırlıklar sektördeki gerçek paylardan biraz farklıdır.",
    fundNoteThemeIndex:
      "Bu fon bir temayı tanımlayan kurallı bir endeksi izler: hangi şirketin girip çıkacağını ve ağırlığını endeksin yöntemi belirler, fon yöneticisi değil. Endeks belli aralıklarla yeniden dengelenir.",
    fundNoteThematic:
      "Bu fon bir endeksi izlemez; neyi ne kadar tutacağına fon yöneticisi karar verir ve içerik sık değişebilir. Bazı pozisyonlar swap gibi türev ürünlerle tutulabilir.",
    compliance: "Katılım Taraması",
    compliancePass: "Ön Elemeyi Geçiyor",
    complianceReview: "İnceleme Gerekir",
    complianceFail: "Ön Elemeyi Geçemiyor",
    complianceDebt: "Faizli Borç / Piyasa Değeri",
    complianceCash: "Nakit ve Faizli Varlık / Piyasa Değeri",
    complianceLimit: "Sınır",
    complianceUnknown: "Bu şirket için bilanço oranları alınamadı.",
    /* İki ölçüt de yoksa tek cümle (29 Kasım 2026, Görsel Tur 9; ComplianceCard). */
    complianceNoData: "Faaliyet alanı ve bilanço oranları henüz elimizde yok; bu şirket taranamadı.",
    /* Alt sektör yalnızca endeks tohumundan geliyor; tohumda olmayan
       sembolde faaliyet alanı kriteri hiç çalışmıyor. Eskiden bu sessizdi
       ve kart yine "Ön Elemeyi Geçiyor" diyordu — bkz. lib/compliance.ts
       → `businessKnown`. */
    complianceNoSector:
      "Bu şirketin alt sektörü elimizdeki listede yok; faaliyet alanı ölçütü taranamadı.",
    /* Hisse başı bilanço değerleri ana borsanın parasında, fiyat dolar;
       oran hesaplanmıyor, kur uydurulmuyor. Para birimi kodu JSX'te
       yanına basılıyor. Bkz. lib/compliance.ts → `currency`. */
    complianceForeignCurrency:
      "Şirket bilançosunu dolar dışında bir para birimiyle raporluyor; oranlar dolar fiyatıyla hesaplanamıyor.",
    complianceMissing:
      "Faiz geliri oranı (sınır: gelirin %5'i) ücretsiz veri kaynağımızda yok; bu ölçüt taranamıyor.",
    /* Katlanan bloğun TETİKLEYİCİSİ — en önemli cümle açıkta kalsın diye
       disclaimer'ın ilk cümlesi buraya alındı. */
    complianceNotFatwa: "Bu Bir Fetva Değildir",
    complianceDisclaimer:
      "Faaliyet alanı ve AAOIFI'nin yaygın finansal eşiklerine dayanan otomatik bir ön elemedir; kesin hüküm için bağlı olduğun görüşe ve uzman kurulların denetimine bakmalısın.",
    complianceReasons: {
      banking: "Ana faaliyeti faizli finans (bankacılık, aracılık, ödeme)",
      insurance: "Ana faaliyeti konvansiyonel sigortacılık",
      alcohol: "Alkollü içecek üretimi",
      tobacco: "Tütün ürünleri",
      gambling: "Kumar ve bahis",
      weapons: "Savunma sanayi ve silah",
      adult: "Eğlence içeriği, gelir kırılımı incelenmeli",
      pork: "Gıda üretimi, domuz ürünü içerip içermediği incelenmeli",
    },
  },

  chart: {
    ranges: {
      "1D": "1G",
      "1W": "1H",
      "1M": "1A",
      "3M": "3A",
      "6M": "6A",
      YTD: "YBB",
      "1Y": "1Y",
      "5Y": "5Y",
    },
    rangeLabels: {
      "1D": "Bugün",
      "1W": "Son 1 Hafta",
      "1M": "Son 1 Ay",
      "3M": "Son 3 Ay",
      "6M": "Son 6 Ay",
      YTD: "Yılbaşından Beri",
      "1Y": "Son 1 Yıl",
      "5Y": "Son 5 Yıl",
    },
    area: "Çizgi",
    /* Aralık ve mod düğmeleri sahte `tablist` idi; artık `role="group"` ve
       grubun bir adı olması gerekiyor. */
    rangeGroup: "Grafik Aralığı",
    modeGroup: "Grafik Türü",
    /* Telefonda "Daha" düğmesinin adı (29 Kasım 2026, Görsel Tur 9; PriceChart). */
    moreOptions: "Diğer aralıklar ve grafik seçenekleri",
    moreRanges: "Diğer Aralıklar",
    candles: "Mum",
    periodReturn: "Getiri",
    periodHigh: "En Yüksek",
    periodLow: "En Düşük",
    noChartData: "Bu aralık için grafik verisi yok.",
    sessionHours: "Seans Saatleri",
    sessionPre: "Ön Seans",
    sessionRegular: "Seans",
    sessionAfter: "Akşam Seansı",
    sessionOvernight: "Gece",
    sessionOvernightNote: "Bu dönemde gece seansı yok",
    /* 23x5 (7 Aralık 2026'dan): gece seansı işlem görüyor, 20:00–21:00 ET borsa arası. */
    sessionOvernightLive: "Gece Seansı",
    sessionOvernightLiveNote: "Gece fiyatları henüz grafikte yok",
    sessionPause: "Borsa Arası",
    /* 1G grafiğindeki kesikli çizginin eksen etiketi — dar, kısaltılmış. */
    prevCloseShort: "Önc. Kapanış",
  },

  watchlist: {
    title: "Favorilerim",
    subtitle: "Kategorilere ayrılmış takip listelerin",
    newList: "Yeni Liste",
    newListName: "Liste Adı",
    listNamePlaceholder: "Örn. Yapay Zekâ, Yarı İletken, Temettü",
    createList: "Liste Oluştur",
    renameList: "Listeyi Yeniden Adlandır",
    deleteList: "Listeyi Sil",
    /* Satırdaki çöp kutusu YALNIZCA o sembolü çıkarıyor ama etiketi
       "Listeyi Sil"di: ekran okuyucu "Listeyi Sil: NVDA" diyor ve
       kullanıcı tüm listeyi sileceğini sanıyordu. Yıkıcı bir eylemde
       yanlış etiket, ya işlemi hiç yaptırmaz ya da istenmeyeni yaptırır. */
    removeSymbol: "Listeden Çıkar",
    /* Renk seçimi beş `sr-only` radio; etiketleri boştu ve ekran
       okuyucu beşini de ayırt edilemez biçimde okuyordu. */
    colorLegend: "Liste Rengi",
    colorNames: {
      primary: "Mavi",
      brass: "Amber",
      up: "Yeşil",
      down: "Kırmızı",
      flat: "Gri",
    },
    /* Silme onayı listenin KENDİ başlığında, tarayıcının yerli onay
       kutusunda değil (14 Ekim). Soru listenin adını, ipucu kaç sembolün
       gideceğini söylüyor. */
    deleteListQuestion: "“{name}” listesi silinsin mi?",
    deleteListHint: "İçindeki {n} sembol de silinir; bu geri alınamaz.",
    deleteListHintEmpty: "Liste boş; bu geri alınamaz.",
    addSymbol: "Sembol Ekle",
    symbolPlaceholder: "Sembol ara: örn. NVDA",
    alreadyInList: "Bu sembol listede zaten var",
    listFull: "Bu liste dolu (en fazla 200 sembol); yeni bir liste aç ya da birini çıkar",
    listsFull: "En fazla 20 liste açılabilir; yenisi için birini sil.",
    listNameEmpty: "Liste adı boş olamaz.",
    heartFull: "İlk listen dolu (200 sembol); favorilerden birini çıkar ya da başka listeye ekle.",
    empty: "Bu listede henüz sembol yok",
    /* Boş durumun BAŞLIĞI — Title Case ve noktasız. Tek başına gri bir
       cümle olarak basılıyordu ve altındaki ipucundan ayırt edilmiyordu;
       artık panelin h2'si, ipucu gövdesi. */
    emptyAll: "Henüz Bir Takip Listen Yok",
    emptyAllHint: "İlk listeni oluştur, sonra izlemek istediğin sembolleri ekle.",
    color: "Renk",
    note: "Not",
    noteAdd: "Not Ekle",
    noteEdit: "Notu Düzenle",
    notePlaceholder: "Neden takip ediyorsun? Örn. 230 altında alım düşün",
    noteSave: "Kaydet",
    noteFailed: "Not kaydedilemedi; tekrar dene.",
    /* Liste açma, adlandırma ve sembol ekleme düşünce (20 Ekim) — sürüm
       sonrası bayat sekme, ağ ya da oran kovası. Sessiz donma yerine bu. */
    actionFailed: "Değişiklik kaydedilemedi; tekrar dene.",
    moveUp: "Yukarı Taşı",
    dragHint: "Sürükleyerek sırala",
    moveDown: "Aşağı Taşı",
  },

  ipo: {
    title: "Halka Arz Takvimi",
    window: "Önümüzdeki 6 Hafta",
    empty: "Bu aralıkta planlanmış halka arz yok",
    emptyHint: "Yeni bir arz takvime girince burada listelenir.",
    statusExpected: "Beklenen",
    statusPriced: "Fiyatlandı",
    statusFiled: "Başvuruldu",
    shares: "Adet",
    /* İkinci bir cümle daha vardı ve okuyucuyu "Hisse Senedi ve Likidite
       rehberlerine" yolluyordu — ama DÜZ METİNDİ, tıklanmıyordu; üstelik
       İngilizce karşılığı hiç yazılmamıştı, yani aynı yuvada iki dil iki
       farklı şey söylüyordu. Yönlendirme kaldırılmadı, doğru araca taşındı:
       sayfanın altındaki GuideHint artık halka arz ve likidite rehberlerini
       de gerçek bağlantı olarak basıyor. */
    hint: "Fiyat aralığı ve büyüklük, arz tamamlanana kadar değişebilir; \u201cbeklenen\u201d kayıtlarda tarih de kayabilir.",
  },

  compare: {
    eyebrow: "Yan Yana",
    title: "Karşılaştır",
    subtitle:
      "İkiden dörde kadar hisseyi aynı ölçekte oku: getiri, değerleme ve oynaklık tek tabloda.",
    empty: "Karşılaştırmak için Sembol Seç",
    /* Eski metin ekranı yalanlıyordu: sembol eklemenin yolu bu ekranın
       içinde de var (`CompareAdd`), bir hisse sayfasına gitmek gerekmiyor. */
    emptyHint:
      "Aşağıdaki kutuya sembol ya da şirket adı yaz, ya da hazır setlerden biriyle başla.",
    presets: "Hazır Setler",
    /* BOŞ EKRAN İKİNCİ TUR. "Sembol seç" demek yetmiyordu: hazır setler düz
       birer çipti ("Yarı İletken · NVDA · AMD · AVGO · MU") ve okuyucu bir
       seti seçmeden önce ne alacağını göremiyordu. Setler artık logolu
       kartlar ve her biri NİYE bir arada durduğunu tek satırda söylüyor —
       başlık setin adını veriyordu, sorusunu değil. */
    presetsHint:
      "Her set dört sembolle açılır; istediğini çıkarıp yerine başkasını koyabilirsin.",
    presetChipsNote:
      "Aynı talep döngüsünü paylaşan dört yonga üreticisi; ayrıştıkları yer görünür olur.",
    presetMegaNote:
      "Piyasa değerine göre en büyük dört teknoloji şirketi: endeksteki en ağır isimler.",
    presetIndicesNote:
      "Dört ayrı endeksi izleyen fonlar: piyasanın tamamı, teknoloji, sanayi devleri ve küçük ölçekli şirketler.",
    presetMemory: "Bellek ve Depolama",
    presetMemoryNote:
      "Aynı yapay zekâ talebinden beslenen dört üretici; ikisi ABD dışında işlem görüyor ve tablo bunu künyesinde söylüyor.",
    howTitle: "Nasıl Okunur",
    howScale: "Aynı Ölçek",
    howScaleText:
      "Her seri kendi başlangıç gününe göre yüzdeye çevrilir; hepsi sıfırdan çıkar, fiyat seviyeleri karşılaştırılmaz.",
    howRange: "Tek Aralık",
    howRangeText:
      "Başlıktaki aralık butonu grafiği, şeritteki getiriyi ve tablodaki dönem satırını birlikte değiştirir.",
    howGroups: "Dört Grup",
    howGroupsText:
      "Tablo getiri, değerleme, risk ve şirket bilgisi olmak üzere dört grupta okunur.",
    /* ARALIK ARTIK İSTEMCİDE DEĞİŞİYOR. Şeridin sağ sütunu seçili aralığın
       adını taşıyor: sayının hangi pencereye ait olduğu sayının kendi
       üstünde yazıyor, ekranın öteki ucundaki düğmede değil. */
    selected: "Seçilenler",
    dayShort: "Bugün",
    periodColumn: "{range} Getirisi",
    rangeAnnounce: "Aralık {range} olarak değiştirildi",
    /* METİN SEBEBİ DOĞRU SÖYLESİN. Önce "sağlayıcıdan yeni bar gelmedi"
       yazıyordu ama bu hâl oraya hiç düşmüyor: sağlayıcı gerçekten bar
       döndürmediğinde uç `{ok:true, series:[]}` veriyor ve ekran
       `chartMissing` yoluna gidiyor. Buraya yalnızca ağ kopması ya da
       reddedilen istek (429/400) düşüyor. */
    rangeFailed: "Aralık Verisi Alınamadı",
    rangeFailedHint:
      "İstek tamamlanmadı; bağlantını kontrol edip tekrar deneyebilirsin. Ekrandaki öteki ölçüler aralıktan bağımsız, onlar yerinde duruyor.",
    presetChips: "Yarı İletken",
    presetMega: "Mega Ölçek",
    presetIndices: "Endeks Fonları",
    chartTitle: "Dönem Getirisi",
    chartReading: "Grafiğe dokun veya yön tuşlarını kullan.",
    chartHint: "Her çizgi, ilk kapanışa göre yüzde değişimi gösterir.",
    metric: "Metrik",
    dayChange: "Günlük Değişim",
    periodChange: "Dönem Getirisi",
    range52: "52 Hafta Aralığı",
    homeCurrencyNote:
      "{symbols} kârını {codes} cinsinden raporluyor: F/K oranı sağlayıcının hazır değeri, fiyat satırı ise ABD kotasyonunun doları. İki ölçü doğrudan karşılaştırılamaz.",
    /* Sözcük sırası dile bağlı; birleştirme İngilizcede "NVDA Remove From
       List" üretiyordu. Kalıp tam cümle, yer tutucu sözlükte. */
    remove: "{symbol} Sembolünü Listeden Çıkar",
    partialPeriod: "Kısmi Dönem",
    addSymbol: "Sembol Ekle",
    addPlaceholder: "Sembol ya da şirket adı",
    addCta: "Karşılaştır",
    trimmedNote:
      "Bağlantıdaki fazladan semboller alınmadı. Bu ekran en çok dört sembol gösterir.",
    unknownSymbols:
      "{symbols} için veri bulunamadı; o sütun boş kalıyor.",
    rangeLabel: "Grafik Aralığı",
    chartMissing: "Grafik Verisi Alınamadı",
    chartMissingHint:
      "Sağlayıcı bu semboller için bar döndürmedi; dönem getirisi satırı da bu yüzden boş.",
    tableRegion: "Karşılaştırma Tablosu",
    tableTitle: "Ölçü Tablosu",
    secondSymbolHint:
      "Tek seri kendi başlangıcına göre yüzdeye çevrildiği için sıfırdan çıkan bir çizgiden başka bir şey söylemiyor.",
    fullHint: "Sınır dört sembol; birini çıkarınca yenisini ekleyebilirsin.",
    seatHint: "Dörde kadar hisse aynı ölçekte yan yana okunur.",
    dividendNone: "Ödemiyor",
    metricsUnavailable:
      "{symbols} için ölçü verisi alınamadı: F/K, beta ve 52 hafta bandı o sütunda boş.",
    quotesUnavailable: "Kotasyonlar alınamadı; fiyat ve günlük değişim boş.",
    groupReturn: "Getiri",
    groupValuation: "Değerleme",
    groupRisk: "Risk",
    groupCompany: "Şirket",
    netMargin: "Net Kâr Marjı",
    sector: "Sektör",
    compareFirstFour: "İlk Dördünü Karşılaştır",
    /* Claude Karşılaştırma Notu (18 Ekim) — components/markets/CompareNoteCard.tsx. */
    note: {
      title: "Claude Karşılaştırma Notu",
      window: "{range} · {dates}",
      basis: "Dolar Bazında · Tamamlanmış Seanslar",
      basisWeekly: "Dolar Bazında · Haftalık Kapanışlar",
      columns: { symbol: "Sembol", return: "Getiri", drawdown: "En Derin Düşüş", volatility: "Yıllık Oynaklık" },
      market: "S&P 500",
      since: "Başlangıç {date}",
      gridLabel: "Seçili aralıkta getiri, en derin düşüş ve yıllık oynaklık",
      loading: "Claude karşılaştırmayı hazırlıyor…",
      budget: "Bugünkü Claude notu sayısı doldu; bu karşılaştırmanın notu yarın yeniden hazırlanabilir. Ölçüler ve grafik yukarıda.",
      unavailable: "Not şu an hazırlanamadı; birazdan yeniden dene.",
      retry: "Yeniden Dene",
      disclosure:
        "Bu not, seçili aralığın tamamlanmış seanslarından ve şirketlerin son on iki aylık ölçülerinden Claude ile yazıldı. Getiri, düşüş ve oynaklık kodda hesaplandı. Hangisinin alınacağını söylemez; yatırım tavsiyesi değildir.",
    },
  },

  markets: {
    dayRange: "Gün Aralığı",
    fearTitle: "Korku Endeksi",
    fearCalm: "Sakin",
    fearNormal: "Normal",
    fearTense: "Tedirgin",
    fearHigh: "Gergin",
    fearPanic: "Panik",
    title: "Piyasalar",
    subtitle: "Endeksler ve Gün İçi Hareketler",
    yields: "ABD Tahvil Faizleri",
    yieldY2: "2 Yıllık",
    yieldY5: "5 Yıllık",
    yieldY10: "10 Yıllık",
    yieldY30: "30 Yıllık",
    pulseTitle: "Faiz ve Oynaklık",
    curveShort: "Getiri Eğrisi",
    curveBasis: "10 − 2 Yıllık",
    point: "Puan",
    curveNormal: "Normal Eğri",
    curveInverted: "Ters Eğri",
    breadth: "Piyasa Genişliği",
    advancingShare: "Yükselenlerin Payı",
    breadthCoverage: "{total} şirketin {known} tanesinde değişim verisi mevcut.",
    heatmap: "Isı Haritası",
    /* 18 Ekim: harita ağaç düzeninde, karonun alanı piyasa değeri. Telefon
       künyesi ("ilk 20") kalktı; otuzu da her genişlikte haritada.
       10 Kasım: metin görselle çelişiyordu — ağaç düzeni aynı gün eşit
       karolara döndü (sahibinin isteği) ama cümle "karonun alanı piyasa
       değerini gösterir" demeye devam etti. Büyüklüğü taşıyan şey SIRA. */
    /* 1 Ocak 2027: iki satırlık cümle → künye; rengi ölçek, sırayı başlık
       altı söylüyor. */
    heatScope: "En Büyük {n} Şirket",
    heatLastClose: "Yüzdeler son kapanışa ait; yön rengi yalnızca bu seansın hareketinde kullanılır.",
    heatMixed: "Şirketlerin yüzdeleri henüz aynı seansı anlatmıyor; yön rengi seans oturunca gelir.",
    heatSmallTitle: "Haritada Küçük Kalanlar",
    heatUnsized: "Piyasa Değeri Bilinmeyenler",
    prevClose: "Önceki Kapanış",
    /* Seçim şeridindeki okuma: üyelerin günlük değişiminin ortancası. */
    medianStock: "Medyan Hisse",
    medianPreMarket: "Açılış Öncesi Medyanı",
    medianLastClose: "Son Kapanış Medyanı",
    medianMissing: "Üyelerin yüzdeleri henüz aynı seansı anlatmıyor.",
    heatScaleHint: "Renk yoğunluğu eşikleri: yüzde 0,5, 1,5 ve 3; yeşil yükseliş, kırmızı düşüş.",
    heatDayRange: "Gün İçi Aralık",
    heatOpenCompany: "Şirketi İncele",
    moversCompare: "Karşılaştır",
    advancing: "Artıda",
    declining: "Ekside",
    unchanged: "Yatay",
    topGainers: "En Çok Artanlar",
    topLosers: "En Çok Düşenler",
    contribution: "Katkı",
    contributionHint:
      "Katkı, hissenin bu seansta endeksi kaç puan yukarı ya da aşağı taşıdığını gösterir. Dow fiyat ağırlıklı bir endekstir. Her hissenin dolar bazındaki değişimi endeksin bölenine oranlanarak hesaplanır.",
    constituents: "Endeks Bileşenleri",
    constituentsOpen: "Daha Fazla Şirket",
    constituentsMore: "{n} Şirket Daha",
    constituentsLess: "Daha Az Göster",
    /* 28 Kasım 2026 (görsel tur 3): katlama her genişlikte; genişlik
       panelinin medyan künyesi. */
    constituentsAll: "Tümünü Gör",
    indexSelect: "Endeks Seç",
    /* 29 Kasım 2026: kapak tek seçicili sekmeli panel (IndexCard.tsx). */
    fundPage: "Fon Sayfası",
    fundOf: "{name} endeksini izleyen fonun ({proxy}) sayfası",
    breadthScope: "{name} · {n} Şirket",
    medianOf: "{n} şirketin ortadaki değeri.",
    /* Telefonda sıralama şeridi (10 Kasım gece; BoardSortMenu.tsx): başlık
       satırı listede yok, sıralama tek butonda. */
    phoneSort: "Sırala",
    phoneSortDesc: "Büyükten küçüğe",
    phoneSortAsc: "Küçükten büyüğe",
    /* 19 Aralık 2026, mobil tur 3: Endeks Bileşenleri'nin telefon hapları
       ve değer sütunlarının adı (MembersTable.tsx → `SortPills`). */
    sortPillsLabel: "Sıralama",
    sortRising: "Artanlar",
    sortFalling: "Düşenler",
    sortWeek: "Haftalık",
    sortCap: "Piyasa Değeri",
    /* Telefonda dört segment tek sırada (1 Ocak 2027); tam ad aria-label. */
    sortCapShort: "Değer",
    phoneDay: "Gün",
    phoneWeek: "Hafta",
    asOf: "Liste Kompozisyonu",
    /* 10 Kasım, görsel tur: dağılım çizimi, hareket ölçeği, açılış imi. */
    distributionCaption: "Günlük Değişim Dağılımı",
    distributionAria: "{n} şirketin günlük değişim dağılımı; medyan {median}.",
    /* 14 Kasım, görsel tur: dağılım kahraman boyda (IndexSelection.tsx). */
    distributionMedian: "Medyan",
    distributionTotal: "{n} Şirket",
    openTick: "Açılış",
    /* 10 Kasım, bileşen tablosu: haftalık sütun, piyasa değeri payı, künye. */
    capShare: "Pay",
    capShareNote:
      "Pay, şirketin piyasa değerinin bu endeksteki şirketlerin toplam piyasa değerine oranıdır; resmî endeks ağırlığı değildir.",
    laneScaleNote: "Şeritlerin tam boyu bu listeye göre: Değişim {day}, Haftalık {week}.",
    laneOverNote: "Ölçeği aşan çubuk kola dayanır, ucu kesiktir.",
    weekNote: "Haftalık, son 5 işlem gününe göre değişimdir; takvim haftası değil, seans sayısı.",
  },

  news: {
    headlinesOnly: "Yalnız Başlıklar",
    eyebrow: "ABD Piyasalarından",
    title: "Haberler",
    subtitle: "Piyasa ve şirket haberleri",
    all: "Tümü",
    general: "Genel",
    empty: "Şu an gösterilecek haber yok.",
    readAtSource: "Kaynakta Oku",
    translated: "Türkçeye Çevrildi",
    notFound: "Haber Bulunamadı",
    notFoundHint: "Bu haber kaldırılmış olabilir.",
    relatedSymbols: "Haberde Geçen Şirketler",
    related: "Benzer Haberler",
    fullStoryTitle: "Haberin Tamamı Kaynağında",
    fullStoryHint:
      "Burada gördüğün özet, haber sağlayıcısından geliyor; metnin devamı yayıncının sitesinde",
    neutral: "Nötr",
    /* Akışın katlaması (28 Kasım, Görsel Tur 7): ilk saatler açık, eskisi
       yerinde açılır. Sayıyı anahtar söyler. */
    olderMore: "Daha Eski {n} Haberi Göster",
    olderMoreOne: "Daha Eski 1 Haberi Göster",
    olderLess: "Eski Haberleri Gizle",
  },

  brief: {
    eyebrow: "Piyasa Özeti",
    title: "Günlük Bülten",
    subtitle: "Her işlem günü ABD açılışından önce · geçmiş günler arşivde",
    archiveLink: "Geçmiş Bültenler",
    archiveTitle: "Arşiv",
    empty: "Bu güne ait bülten bulunamadı.",
    emptyHint: "Bülten ABD açılışından önce hazırlanır; hafta sonu ve tatillerde olmayabilir.",
    noArchive: "Henüz arşivlenmiş bülten yok.",
    today: "Bugün",
    thisWeek: "Bu Hafta",
    periodDaily: "Günlük",
    /* Sayfa başlığı ile SEKME adı ayrı: sekmede "Haftalık" doğru (yanında
       "Günlük" duruyor, tamlama gereksiz), sayfa başlığında ise çıplak bir
       sıfat kalıyordu — günlük görünüm "Günlük Bülten" derken haftalık
       görünüm yalnızca "Haftalık" diyordu. */
    periodWeekly: "Haftalık",
    weeklyTitle: "Haftalık Bülten",
    /* Haftalık bülten iki soruyu birlikte cevaplıyor ve bu, ekranda
       söylenmezse anlaşılmıyor: kayıt biten haftanın adına açılıyor ama
       içinde önümüzdeki haftanın takvimi de var. */
    weeklySubtitle:
      "Her pazartesi hazırlanan hafta değerlendirmesi · geçen hafta ne oldu, bu hafta ne var",
    weeklyFrame: "Geçen Hafta Ne Oldu · Bu Hafta Ne Var",
    weeklyRange: "{start} - {end}",
    nextWeekly: "Sıradaki Haftalık {when} TR",
    weeklyNotForecast:
      "Bu hafta bölümü bir takvimdir, tahmin değil: neyin açıklanacağını söyler, ne çıkacağını değil.",
    writtenBy: "Hazırlayan",
    byClaude: "Claude",
    byRules: "Kural Tabanlı",
    /* Bülten henüz bu dile çevrilmediyse orijinal gösterilir; not bunu söyler. */
    fallbackNote:
      "Bu bülten henüz Türkçeye çevrilmedi; orijinal diliyle gösteriliyor.",
  },

  guide: {
    search: "Rehberde Ara",
    noResults: "Bu aramayla eşleşen yazı yok.",
    title: "Rehber",
    eyebrow: "Kavramlar",
    subtitle:
      "Piyasada sürekli duyduğun kavramlar: tanımı, örneği ve nerede işine yaradığı.",
    allTopics: "Tümü",
    readMinutes: "Dk Okuma",
    related: "Bunları da Oku",
    backToList: "Rehbere Dön",
    empty: "Bu başlıkta henüz yazı yok.",
    cardCta: "Oku",
    /* "Yalnızca Bunlar" Türkçede kurulmayan bir kalıptı — işaret zamiri
       neyi gösterdiğini söylemiyordu. Bağlantı konunun kendi sayfasını
       açıyor; adı da onu söylüyor. */
    /* Bir dönem "mikro künye, cümle düzeninde" diye muaf tutuluyordu.
       CLAUDE.md o muafiyeti gerekçesiyle geri aldı: aynı ekranda Title Case
       bir rozetin altında küçük harfle başlayan bir künye duruyordu ve sonuç
       tutarsızlıktı. Cümle olmayan her metin Title Case. */
    curriculumRange: "Müfredatın {from}-{to}. Yazısı",
    onlyThis: "Konuyu Aç",
    phoneFoldMore: "Kalan {n} Yazıyı Göster",
    phoneFoldLess: "Daha Az Göster",
    /* Müfredat şeridi — liste sayfasının girişindeki dört konu karosu. */
    curriculum: "Nereden Başlamalı",
    /* Şeridin başlığı "Nereden Başlamalı" diyordu ama sayfada başlamayı
       tek tuşla mümkün kılan hiçbir şey yoktu. */
    startFirst: "Baştan Başla",
    articleOne: "Yazı",
    articleMany: "Yazı",
    prevArticle: "Önceki Yazı",
    nextArticle: "Sıradaki Yazı",
    contextLabel: "Bunu Anlamak için",
  },

  stories: {
    liveChartNote: "Yazı {date} tarihli, grafik bugüne kadar güncel",
    searchSymbol: "Sembol Ara",
    symbolPlaceholder: "Sembol",
    clearFilter: "Tüm Yazıları Gör",
    listView: "Liste Görünümü",
    title: "Mercek",
    eyebrow: "Mercek Altında",
    /* TEK SATIR. Uzun hâli ("...uzun yazılar: ne oldu, neden oldu, ne
       öğretti.") kapağın dar kolonunda ikinci satıra yalnızca iki kelime
       bırakıyordu — öksüz satır, boşluk gibi okunuyor. Cümle üç soruyu iki
       kelimeye indirip aynı şeyi söylüyor. */
    subtitle: "Piyasa Gündeminde Derinlemesine Analizler",
    latest: "Son Yazı",
    archive: "Önceki Yazılar",
    /* Sayaç `companies.showing`den ödünç alınıyordu ve "25 şirketin 24
       tanesi" yazıyordu — burada sayılan şirket değil YAZI. */
    showing: "{total} yazının {n} tanesi",
    showMore: "Daha Fazla Göster",
    /* Sayfanın kendini tanıttığı bant — "Mercek" adı tek başına burada ne
       yazıldığını söylemiyor ve liste haber akışından ayırt edilemiyordu. */
    whatShort: "Altı ay sonra da merak edilecek olaylar.",
    howShort: "Doğrulanmış rakamlar, künyede kaynaklar.",
    rhythmShort: "Her gün değil, olay olduğunda.",
    whatTitle: "Ne Yazılır",
    howTitle: "Nasıl Yazılır",
    rhythmTitle: "Ne Sıklıkla",
    bridge: "Günlük haber akışı ve kavram anlatımları ayrı bölümlerde:",
    moreCompaniesOne: "+{count} Şirket Daha",
    moreCompaniesMany: "+{count} Şirket Daha",
    lastClose: "Son Kapanış",
    sinceEvent: "Olaydan Bugüne",
    /* Ay başlığında BİR KEZ (28 Kasım, Görsel Tur 7): kart dibindeki
       rakamın künyesi her kartta "NVDA · Olaydan Bugüne" diye yineleniyordu. */
    sinceEventNote: "Yüzdeler Olaydan Bugüne",
    /* Hisse sayfasındaki blok. Kardeş panelle (analysis.symbolPanelTitle)
       aynı kural: şirketin içindesin, adını başlıkta tekrar etme. Ama tür
       adıyla söylensin — yalın "Mercek" bloğun ne listelediğini
       söylemiyordu. */
    symbolPanelTitle: "Mercek Yazıları",
    symbolPanelAll: "Tüm Yazılar",
    symbolPanelCountOne: "{count} Yazı",
    symbolPanelCountMany: "{count} Yazı",
    filterLabel: "Şirkete Göre",
    filterAll: "Tümü",
    emptyFilter: "Bu şirket hakkında henüz yazı yok.",
    sources: "Kaynaklar",
    relatedSymbols: "Yazıda Geçen Şirketler",
    eventDate: "Olay Tarihi",
    readMinutes: "Dk Okuma",
    backToList: "Mercek'e Dön",
    moreStories: "Arşivden Diğer Yazılar",
    empty: "Henüz yayımlanmış yazı yok.",
    emptyHint:
      "Piyasada anlatmaya değer bir olay yaşandığında burada mercek altına alınır.",
    notFound: "Yazı Bulunamadı",
    notFoundHint: "Bağlantı eski olabilir; listeden tekrar dene.",
    /* Yazı henüz bu dile çevrilmediyse orijinal gösterilir; bu not onu söyler. */
    fallbackNote:
      "Bu yazı henüz Türkçeye çevrilmedi; orijinal diliyle gösteriliyor.",
    disclaimer:
      "Bu yazı yayımlandığı tarihteki kamuya açık haber kaynaklarına dayanır. Yatırım Tavsiyesi Değildir.",
    /** Yazının nasıl yazıldığı (8 Kasım): okur kimin, nasıl yazdığını
        yazının içinde görsün — kaynak sayiyla.com § 9, Google'ın "kim, nasıl,
        neden" soruları. Bağlantı metni ayrı: cümle sonunda Hakkında'ya. */
    provenance:
      "Bu yazıyı, Anthropic'in Claude modeliyle çalışan zamanlanmış rutinimiz yukarıdaki kaynaklardan yazdı; yayımlanan metin panelden düzeltilir ve önceki hâli saklanır.",
    provenanceLink: "Nasıl Yazıyoruz",
    /** Görünür güncelleme künyesi; yalnız metin yayından sonraki bir günde
        düzeltildiyse. */
    updatedOn: "{date} Güncellendi",
    // Okuma rayı ve mobil içindekiler.
    inThisArticle: "Bu Yazıda",
    sectionCountOne: "{count} Bölüm",
    sectionCountMany: "{count} Bölüm",
    tocLabel: "İçindekiler",
    sourceCountOne: "{count} Kaynak",
    sourceCountMany: "{count} Kaynak",
    sourcesFoldMore: "Kalan {n} Kaynağı Göster",
    opensInNewTab: "yeni sekmede açılır",
    /* Rayın şirket künyesi: "olaydan bugüne" hangi kapanışa kadar. */
    closeOn: "{date} Kapanışı",
    phoneFoldMore: "Kalan {n} Yazıyı Göster",
    phoneFoldLess: "Daha Az Göster",
    /* Mercek dizini (18 Ekim): manşetin eylem satırı ve künyesi. */
    readStory: "Yazıyı Oku",
    companyCountOne: "{count} Şirket",
    companyCountMany: "{count} Şirket",
    /* Mercek yeniden tasarımı (10 Kasım 2026). Ay başlığındaki gün şeridinin
       ekran okuyucu adı (cümle; `aria-label`), okuma rayının kalan süresi ve
       yazı sonu şeridi. */
    monthStripLabel: "{month} günlerine göre yazı dağılımı",
    railRemaining: "~{count} Dk Kaldı",
    railDone: "Okundu",
    endGlossary: "Sözlük",
    endGuide: "Rehber",
    endTerms: "Kavramlar İçin",
  },

  macro: {
    title: "Makro Göstergeler",
    subtitle: "ABD ekonomisinin son açıklanan verileri: enflasyon, iş gücü, faiz ve büyüme, her biri ait olduğu dönemle.",
    previous: "Önceki",
    nextRelease: "Sonraki Açıklama",
    /* "Henüz Açıklanmadı" verinin kendisi açıklanmamış gibi okunuyordu
       (28 Kasım 2026); eksik olan sıradaki yayının TARİHİ. */
    noNextRelease: "Takvimimizde Yok",
    unchanged: "Değişmedi",
    eyebrow: "ABD Ekonomisi",
    pick: "Gösterge seç",
    history: "Geçmiş Gözlem",
    historyEmpty: "Geçmiş gözlemler henüz yeterli değil.",
    groupInflation: "Enflasyon",
    groupLabor: "İş Gücü",
    groupPolicy: "Para Politikası",
    groupGrowth: "Büyüme ve Risk",
    all: "Tüm Göstergeler",
    threshold: "Eşik",
  },

  auth: {
    showPassword: "Şifreyi Göster",
    hidePassword: "Şifreyi Gizle",
    signInTitle: "Giriş Yap",
    /* Başlık markanın kendi cümlesi. Bir dönem "Sabah Altı Sekmeye Bakmayı
       Bırak" yazıyordu: ürünün ne olduğunu değil, kullanıcının neyi
       bırakması gerektiğini anlatan, herhangi bir SaaS'a yapıştırılabilecek
       bir cümleydi ve sitenin adıyla hiç konuşmuyordu. Zil bu ürünün
       merkezindeki nesne — ana sayfanın en büyük sayısı ona geri sayıyor. */
    pitchTitle: "Zil Çalmadan Önce Hazır Ol",
    countdownUnits: { days: "Gün", hours: "Saat", minutes: "Dakika", seconds: "Saniye" },
    /* KISA CÜMLELER. Tek uzun cümle ve bir uzun tire vardı; vurgu
       dağılıyordu. Dört kısa cümle her iddiayı tek başına bırakıyor. */
    pitchBody:
      "Bugün ne açıklanacak, kim bilanço verecek, takip ettiklerin nerede duruyor. Hepsi tek ekranda, Türkiye saatiyle. Okumak için hesap gerekmiyor. Hesap açarsan listelerin seninle kalır.",
    /* "Takip listen, notlarınla birlikte" diyordu ve NOT DİYE BİR ŞEY YOK:
       şemada sütun duruyor (`symbols`e bağlı `note`), yazan-okuyan arayüz
       hiç yazılmadı. Hesap açmaya ikna etmesi gereken sayfa olmayan bir
       özelliği vadediyordu. Not eklememe kararı verildi; vaat, hesabın
       gerçekten verdiği şeyle değiştirildi: listeler cihazlar arasında
       taşınıyor ve takip edilenlerin bilançoları ayrı sekmede toplanıyor
       (/bilancolar/takip). */
    featureLists: "Takip listelerin her cihazda seninle",
    featureAlerts: "Takip ettiklerinin bilançoları tek sekmede, saatleriyle",
    /* Manşetle aynı imgeyi kullanıyor: "Zil Çalmadan Önce Hazır Ol". */
    featureBrief: "Her işlem günü, zil çalmadan önce yazılmış bülten",
    featureFree: "Reklamsız ve ücretsiz",
    privacyNote:
      "Reklam yok, veri satışı yok. Hesabını yalnızca listelerini saklamak için kullanırız.",
    signInSubtitle: "Takip listelerine dönmek için giriş yap.",
    signUpTitle: "Hesap Oluştur",
    signUpSubtitle: "Kendi takip listeni kurmak için hesap aç.",
    username: "Kullanıcı Adı",
    /* Yer tutucu etiketin Title Case kopyasıydı ve hiçbir bilgi
       katmıyordu — üstelik yer tutucu bir başlık değil, beklenen biçimi
       gösteren bir örnek. İngilizcesi zaten öyle yapıyor ("username"). */
    usernamePlaceholder: "kullaniciadi",
    /* GİRİŞTE iki kapı da açık: `authorize` kullanıcı adı ya da e-posta ile
       eşleştiriyor. Alan etiketi bunu söylemezse ikinci kapı görünmez
       kalır — kullanıcı adını unutan biri hesabını kaybetmiş sanır. */
    identifier: "Kullanıcı Adı veya E-posta",
    identifierPlaceholder: "Kullanıcı adın ya da e-postan",
    email: "E-posta",
    emailPlaceholder: "ornek@eposta.com",
    password: "Şifre",
    passwordPlaceholder: "En az 8 karakter",
    passwordConfirm: "Şifre Tekrar",
    submitSignIn: "Giriş Yap",
    submitSignUp: "Hesap Oluştur",
    noAccount: "Hesabın yok mu?",
    hasAccount: "Zaten hesabın var mı?",
    errors: {
      invalidCredentials: "Bilgiler hatalı. Kullanıcı adını, e-postanı ve şifreni kontrol et.",
      usernameTaken: "Bu kullanıcı adı alınmış.",
      emailTaken:
        "Bu bilgilerle hesap açılamadı. Zaten bir hesabın varsa giriş yap.",
      usernameFormat:
        "Kullanıcı adı 3-20 karakter olmalı; harf, rakam, alt çizgi kullanabilirsin.",
      passwordLength: "Şifre en az 8 karakter olmalı.",
      passwordTooLong: "Şifre çok uzun: en fazla 72 bayt olabilir (ş, ğ, ı gibi Türkçe harfler iki sayılır).",
      passwordWeak: "Şifren kullanıcı adını ya da e-postanı içermemeli.",
      passwordCommon: "Bu şifre çok kolay tahmin ediliyor. Birkaç kelimeyi yan yana yazmayı dene.",
      passwordMismatch: "Şifreler eşleşmiyor.",
      emailFormat: "Geçerli bir e-posta adresi gir.",
      generic: "Giriş yapılamadı. Tekrar dene.",
      tooManyAttempts:
        "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.",
    },
  },

  settings: {
    avatarTitle: "Profil İkonu",
    avatarHint: "Hesabın başlıkta ve menüde bu karoyla görünür. Rengini ve ikonunu istediğin zaman değiştirebilirsin.",
    avatarInitials: "Baş Harfler",
    avatarIconLabel: "İkon",
    avatarColorLabel: "Renk",
    avatarSaved: "Kaydedildi",
    avatarFailed: "İkon kaydedilemedi, birazdan tekrar dene.",
    avatarNames: {
      bell: "Zil",
      bull: "Boğa",
      bear: "Ayı",
      candles: "Mumlar",
      rocket: "Roket",
      compass: "Pusula",
      trend: "Yükseliş",
      pie: "Portföy",
      coin: "Madeni Para",
      briefcase: "Evrak Çantası",
      owl: "Gece Baykuşu",
      diamond: "Elmas",
      bolt: "Yıldırım",
      shield: "Kalkan",
      globe: "Dünya",
      target: "Hedef",
    },
    avatarColors: {
      blue: "Mavi",
      navy: "Lacivert",
      teal: "Turkuaz",
      violet: "Lavanta",
      brass: "Pirinç",
      ink: "Mürekkep",
      silver: "Gümüş",
    },
    title: "Ayarlar",
    subtitle: "Hesap bilgilerin, tema ve dil tercihlerin, verilerinle ilgili hakların.",
    appearance: "Görünüm",
    language: "Dil",
    theme: "Tema",
    themeLight: "Açık",
    themeDark: "Koyu",
    account: "Hesap",
    privacyTitle: "Verilerin",
    privacyHint:
      "Hangi verini neden sakladığımız, nereye gittiği ve haklarının tamamı KVKK sayfasında yazılı.",
    privacyLink: "KVKK ve Gizlilik Metni",
    deleteTitle: "Hesabı Sil",
    deleteHint:
      "Hesabın, takip listelerin, portföyün ve fiyat alarmların kalıcı olarak silinir. Bu işlem geri alınamaz.",
    deleteOpen: "Hesabımı Sil",
    deleteConfirmLabel: "Onay",
    deleteConfirmHint: "Silmek için kullanıcı adını yaz:",
    deleteSubmit: "Kalıcı Olarak Sil",
    deleteWarning:
      "Bu işlem geri alınamaz. Hesabın, takip listelerin ve notların, portföy pozisyonların ve satışların, fiyat alarmların ve profil ikonun veritabanından silinir. Silmeden önce Verilerimi İndir ile bir kopya alabilirsin.",
    deleteNotSignedIn: "Oturum bulunamadı. Tekrar giriş yap.",
    deleteConfirmMismatch: "Kullanıcı adı eşleşmedi.",
    deleteWrongPassword: "Şifre hatalı.",
    deleteTooMany: "Çok fazla deneme. Biraz bekleyip tekrar dene.",
  },

  legal: {
    eyebrow: "Yasal",
    privacyTitle: "KVKK Aydınlatma Metni ve Gizlilik",
    disclaimerTitle: "Bu Site Ne Değildir",
    updatedAt: "Son güncelleme:",
    manageAccount: "Hesap Ayarlarına Git",
    contact: "Başvuru ve İletişim",
  },

  menu: {
    eyebrow: "Tüm Bölümler",
    title: "Menü",
    filter: {
      search: "Menüde ara",
      clear: "Aramayı Temizle",
      empty: "Bu aramayla eşleşen bir bölüm yok.",
      matches: "{n} bölüm bulundu.",
    },
    groupAccount: "Hesap ve Site",
    guestTitle: "Misafir",
    guestHint: "Takip listesi tutmak için hesap açman yeterli.",
    signedInHint: "Listelerin bu hesapta saklanıyor.",
    /* Menü satırlarının altındaki mikro etiketler Title Case. Bunlar cümle
       değil, satırın ne olduğunu söyleyen ADLAR — "Endeksler, Tahviller,
       Sektörler". Bağlaçlar (ve/and) küçük kalır. */
    hintMarkets: "Endeksler, Tahviller, Sektörler",
    hintCompanies: "Şirket Dizini ve Arama",
    hintMacro: "TÜFE, İstihdam, Faiz",
    hintEarnings: "Bilanço Takvimi ve Beklentiler",
    hintCalendar: "Ekonomik Veri Takvimi",
    hintCompare: "Hisseleri Yan Yana Oku",
    hintScreening: "Hisseyi Kurallarla Sına",
    hintScreener: "Temel Verilerle Süz",
    hintTechnical: "Günlük Görüş, Destek ve Direnç",
    hintGuide: "Kavram Anlatan Yazılar",
    hintStories: "Piyasada Yaşananların Uzun Anlatımı",
    hintCommunity: "Üyelerin Piyasa Yazıları",
    hintMyPosts: "Taslakların ve Yayındaki Yazıların",
    hintReport: "Yolculuğunun Kişisel Özeti",
    hintNews: "Çevrilmiş Piyasa Haberleri",
    hintBrief: "Günlük ve Haftalık Bülten",
    hintWatchlist: "Takip Listelerin",
    hintPortfolio: "Pozisyonlar ve Kâr/Zarar",
    hintInvestors: "Kim Ne Aldı, Ne Sattı",
    hintThemes: "Yapay Zekâ, Yarı İletken, Katılım",
    hintGlossary: "Terimler, A’dan Z’ye",
    hintTax: "Kazanç ve Temettü Vergisi",
    hintSettings: "Hesap, Tema ve Dil",
    hintPrivacy: "Verilerin ve Haklarının Tamamı",
  },

  footer: {
    blurb:
      "ABD borsalarını Türkçe takip etmek için yapılmış kişisel bir proje. Ücretsiz, reklamsız ve açık kaynak.",
    feed: "RSS",
    sectionMarket: "Piyasa",
    sectionRead: "Okuma",
    sectionAccount: "Hesap",
    briefArchive: "Bülten Arşivi",
    privacy: "KVKK ve Gizlilik",
    contact: "İletişim",
    builtBy: "Ahmet Akyapı",
    copyright: "© {year} Açılış Zili",
    disclaimer: "Yatırım Tavsiyesi Değildir",
    digestTitle: "Haftanın Özeti",
    digestHint: "Her pazar sabahı geride kalan haftanın bilançoları ve yeni haftanın takvimi, tek postada.",
    digestCta: "E-Postayla Al",
  },

  errors: {
    notFoundTitle: "Bu Sayfa Bulunamadı",
    notFoundHint:
      "Bağlantı eski olabilir ya da adres yanlış yazılmış olabilir. Aradığın şey büyük ihtimalle hâlâ sitede.",
    shortcuts: "Kısayollar",
    searchHint: "Sembol aramak için üstteki arama kutusunu kullan.",
  },

  data: {
    stale: "Bu veri güncel olmayabilir",
    failed: "Veri alınamadı",
    /* İkinci cümle "Son bilinen değer gösteriliyor." idi ve YANLIŞTI:
       `DataError` yalnızca `!result.ok` dalında çiziliyor, yani ekranda hiçbir
       değer YOK — kart boş. Okuyucuya gördüğü sayının eski olduğunu söylemek
       ile hiç sayı olmadığını söylemek farklı iki şey; birincisi de zaten
       ayrı bir anahtarda yazılı (`stale`). */
    failedHint: "Sağlayıcıya ulaşılamıyor; bu kart şimdilik boş.",
    delayedNote:
      "Seans içinde fiyat IEX'ten gerçek zamanlıdır; az işlem gören sembollerde ve seans dışında konsolide veri akışından (SIP) 15 dakika gecikmeli gelir. Gün içi hacim, açılış ve önceki kapanış bütün borsaların toplamıdır.",
    /* Kaynak adları SÖZLÜKTE: "önbellek" ve "takvim" sabit bir tablodan
       geliyordu ve İngilizce sitede de Türkçe basılıyordu. */
    delayed: "15 Dakika Gecikmeli",
    partlyDelayed: "Az İşlem Görenler 15 Dk Gecikmeli",
    /* Seans dışında listelerdeki değişim sütununun künyesi.
       Konsolide tape'e geçtikten sonra açılış öncesi işlemler akıyor ama
       her sembol her sabah işlem görmüyor: gören sembol bu sabahın
       hareketini, görmeyen son kapanışın hareketini gösteriyor. İkisi de
       "son işleme göre değişim" ama referans günleri farklı — satır satır
       aynı sütunda durduklarında bunu söylemek gerekiyor. */
    extendedNote: "Seans Dışı: Değişim Her Sembolün Son İşlemine Göre",
    sourceCache: "Önbellek",
    sourceSeed: "Takvim",
    /* CÜMLE TAM YAZILIYOR, parça parça birleştirilmiyor. Damga
       "{saat} {kelime}" sırasıyla kuruluyordu; Türkçede doğru ama İngilizcede
       "5:05 PM updated" çıkıyordu — sözcük sırası dile ait, bu yüzden yer
       tutuculu tam cümle. */
    updatedAt: "{time} Güncellendi",
    /* TARİH DE YAZILIYOR — ve bu bir hata düzeltmesiydi. Damga yalnızca saat
       basıyordu ("22:47 Güncellendi") ve dünden kalmış bir kayıt ekranda
       bugünmüş gibi duruyordu: okuyucunun bildirdiği "başka bir tarihin
       verisi geliyor" şikâyetinin görünen yüzü buydu. Damganın doğru anı
       taşıması bir kez düzeltilmişti (bkz. `quotesFromCache`) ama BİÇİM
       onu geri gizliyordu. Tarih yalnızca bugün DEĞİLSE yazılır; bugünse
       fazladan bir kelime olurdu. */
    updatedOn: "{date} {time} Güncellendi",
    mayBeStale: "Güncel Olmayabilir",
  },

  /* Hakkında ve Metodoloji (`/hakkinda`), gömülü parçalar (`/gomulu/*`) ve
     Açılış Kartı (`/seans-silueti/[tarih]/kart`). Üçü de sitenin kendini dışarıya
     anlattığı yüzeyler; tek ad alanında duruyorlar. */
  about: {
    metaTitle: "Hakkında ve Metodoloji",
    metaDescription:
      "Açılış Zili'ni kim yapıyor, veriler nereden geliyor, yazılar nasıl üretiliyor ve neden ücretsiz. Sitenin çalışma biçiminin açık anlatımı.",
    eyebrow: "Hakkında",
    title: "Hakkında ve Metodoloji",
    intro:
      "Sayılar nereden geliyor, yazıları kim yazıyor ve hangisine ne kadar güvenebilirsin: sitenin çalışma biçimi, açıkça.",
    clockTitle: "Seans Saatleri",
    clockZone: "Türkiye Saatiyle",
    clockSecondaryZone: "NY",
    clockOpen: "Açılış Zili",
    clockClose: "Kapanış Zili",
    clockPre: "Ön Seans",
    clockRegular: "Ana Seans",
    clockAfter: "Kapanış Sonrası",
    clockOvernight: "Gece Seansı",
    clockAria: "Günün 24 saati içinde seans pencereleri",
    footerLink: "Hakkında",
    whoTitle: "Kim Yapıyor",
    whoBody: [
      "Açılış Zili, geliştirici Ahmet Akyapı'nın kişisel projesi. Bir şirket, aracı kurum ya da yatırım danışmanı değil; arkasında reklam veren ya da sponsor yok.",
      "Neden var: ABD borsalarını Türkiye'den izleyen herkes her gün aynı çeviriyi yapıyordu. Kaynaklar New York saatiyle yayın yapıyor, bir bilanço \"kapanış sonrası\" deniyor ve bunun Türkiye saatiyle kaç olduğunu herkes kendi hesaplıyor; ABD yaz saatine geçince hesap bir saat kayıyor. Site bu çeviriyi bir kez ve doğru yapmak için kuruldu.",
    ],
    whoLink: "ahmetakyapi.com",
    dataTitle: "Veri Nereden Geliyor",
    dataIntro:
      "Sitedeki her sayının adı belli bir kaynağı var. Site sayı uydurmuyor; kaynağın verdiğini hesaplıyor, biçimlendiriyor ve damgalıyor.",
    sources: [
      { name: "Alpaca", what: "Hisse ve fon fiyatları, grafik barları. Seans içinde fiyat gerçek zamanlı (IEX); hacim, grafik ve seans dışı konsolide tape (SIP), 15 dakika gecikmeli." },
      { name: "IEX", what: "Seans içindeki gerçek zamanlı fiyat. Data provided for free by IEX.", href: "https://www.iexexchange.io/" },
      { name: "Finnhub", what: "Şirket profilleri, haberler, bilanço takvimi, analist dağılımı ve halka arzlar." },
      { name: "FRED", what: "ABD makro serileri: enflasyon, istihdam, büyüme ve faiz." },
      { name: "U.S. Treasury ve Cboe", what: "Tahvil getirileri ve VIX için resmî günlük kapanışlar." },
      { name: "TCMB", what: "Dolar/TL kuru, bültenin kendi tarihiyle." },
    ],
    flowSources: "Kaynaklar",
    flowScreen: "Ekranda",
    flowFallback: "Cevap Yoksa",
    stampSource: "Alpaca",
    stampDelay: "Gerçek Zamanlı ya da 15 Dakika Gecikmeli",
    stampTime: "Çekildiği Saat",
    stampStale: "Bayatsa İşaretlenir",
    stampCaption: "Her veri kartının altındaki damga: kaynağın adı, gecikme ve verinin çekildiği saat.",
    layersTitle: "Üç Katmanlı Veri",
    layersIntro:
      "Her fiyat isteği sırayla üç kapıdan geçiyor. Hiçbir aşamada tahmin ya da uydurma değer üretilmiyor.",
    layers: [
      { title: "Canlı Sağlayıcı", body: "Önce asıl kaynak soruluyor." },
      { title: "Yedek Sağlayıcı", body: "Asıl kaynak cevap vermezse ikinci kaynak deneniyor." },
      { title: "Son Bilinen Değer", body: "İkisi de düşerse veritabanındaki son kayıt gösteriliyor ve kartın künyesi bunu söylüyor." },
    ],
    stampTitle: "Kaynak ve Saat Damgası",
    stampBody: [
      "Her veri kartının altında kaynağın adı ve verinin çekildiği saat yazıyor; ana sayfanın telefon görünümünde bu bilgi sayfanın en altında tek notta toplanıyor. Seans içinde fiyat gerçek zamanlı (IEX), az işlem gören sembollerde ve seans dışında 15 dakika gecikmeli; damga hangisi olduğunu söylüyor. Kayıt dünden kaldıysa tarih de yazılıyor; bayat olabilecek bir kayıt ayrıca işaretleniyor.",
      "Bir yüzde hangi seansı anlattığını kanıtlamıyorsa \"bugün\" diye gösterilmiyor. Bir ölçü dürüstçe gösterilemiyorsa hiç gösterilmiyor: kart boş kalıyor ya da ölçü kaldırılıyor.",
    ],
    timeTitle: "Saat Türkiye Saatiyle",
    timeBody:
      "Birincil saat İstanbul, New York saati yanında duruyor. Site hiçbir yere sabit saat yazmıyor, her saati o günün tarihiyle hesaplıyor; ABD yaz saatine geçince de doğru kalıyor. Kapaktaki seans saatleri de bugünün tarihiyle hesaplandı.",
    contentTitle: "Yazılar Nasıl Üretiliyor",
    contentBody: [
      "Bülten, Mercek yazıları, bilanço analizleri ve teknik analizler, Anthropic'in yapay zekâ modeli Claude ile çalışan zamanlanmış rutinler tarafından yazılıyor. Bunu saklamıyoruz: yazıların altında bir insan adı yok, çünkü onları bir insan yazmıyor.",
    ],
    contentSteps: [
      { title: "Site Hesaplar", body: "Ortalamalar, RSI, MACD ve pivot seviyeleri sitenin kendi fiyat verisinden hesaplanıp rutine veriliyor." },
      { title: "Rutin Yazar", body: "Zamanlanmış rutin yalnızca yorumu yazıyor; sayı üretmiyor." },
      { title: "Yazma Katmanı Denetler", body: "Biçim doğrulanıyor; o seansa ait olduğu kanıtlanmayan fiyat metne giremiyor." },
      { title: "Sahip Düzeltir", body: "Yayımlanan metin panelden okunup düzeltiliyor, önceki hâli saklanıyor." },
    ],
    contentNote:
      "Rehber yazıları ise kodun içinde duruyor; her değişiklikleri incelemeden geçiyor.",
    rhythmTitle: "Yayın Ritmi",
    rhythm: [
      { when: "Her Gün", what: "Bülten" },
      { when: "Günde İki", what: "Mercek Yazısı" },
      { when: "Ertesi Gün", what: "Bilanço Analizleri" },
      { when: "İşlem Günlerinde Üç", what: "Teknik Analiz" },
      { when: "Pazartesi", what: "Haftalık Bülten" },
    ],
    freeTitle: "İlkeler",
    principles: [
      { title: "Reklamsız", body: "Sitede reklam, sponsorlu içerik ya da ücretli üyelik yok." },
      { title: "Ücretsiz", body: "Hiçbir içerik ücretli değil; hesap yalnızca kendi listelerin ve portföyün için." },
      { title: "Açık Kaynak", body: "Kodun tamamı GitHub'da: bir sayının nasıl hesaplandığını kodunda okuyabilirsin." },
      { title: "Uydurma Sayı Yok", body: "Kaynağı olmayan sayı basılmıyor; dürüstçe gösterilemeyen ölçü hiç gösterilmiyor." },
    ],
    repoLink: "Kaynak Kodu",
    issuesLink: "Hata Bildir",
    privacyTitle: "Gizlilik",
    privacyBody:
      "Sayfa ölçümü çerezsiz: IP adresi, tam yönlendiren adres ve tarayıcı kimliği saklanmıyor, üçüncü taraf analitik yok. Hesap açarsan tutulan her alan aydınlatma metninde tek tek sayılı.",
    privacyLink: "KVKK ve Gizlilik",
    disclaimerTitle: "Yatırım Tavsiyesi Değildir",
    disclaimerBody:
      "Sitedeki hiçbir sayı, görüş ya da yazı bir alım satım önerisi değil. Teknik analizdeki Al, Tut ve Sat görüşleri bir yöntemin çıktısı; senin birikimini, risk tercihini ve vergi durumunu bilmiyor. Karar vermeden önce lisanslı bir yatırım danışmanına başvur.",
    embedTitle: "Sitene Ekle",
    embedIntro:
      "Açılış geri sayımını ya da haftanın bilançolarını kendi sitene ekleyebilirsin. Kodu kopyalayıp sayfana yapıştırman yeterli; koyu zemin için adresteki tema değerini koyu yap.",
    embedCountdown: "Açılış Geri Sayımı",
    embedEarnings: "Haftanın Bilançoları",
    embedCopy: "Kodu Kopyala",
    embedCopied: "Kopyalandı",
    embedCodeLabel: "{name} için gömme kodu",
    embedPreviewLabel: "{name} önizlemesi",
    embed: {
      attribution: "Açılış Zili",
      attributionLabel: "Açılış Zili'ni yeni sekmede aç",
      openAt: "Açılış",
      closeAt: "Kapanış",
      earningsTitle: "Haftanın Bilançoları",
      earningsEmpty: "Bu hafta için gösterilecek bilanço bulunamadı.",
      nextDay: "Ertesi Gün",
      earningsMixed: "Seans saatleri güne göre değişir.",
      /* Ek saate değil "TR"ye bitişiyor: "16:30'dan" ünlü uyumu saatin
         okunuşuna bağlı ve saat kışın kayıyor (session-clock.ts,
         dayBoundaryNote ile aynı kural). */
      earningsNote:
        "Açılış öncesi {open} TR'den önce, kapanış sonrası {close} TR'den sonra açıklanır.",
      earningsSource: "Finnhub Takvimi",
      allEarnings: "Tüm Takvim",
      metaCountdown: "Açılış Geri Sayımı",
      metaEarnings: "Haftanın Bilançoları",
    },
    card: {
      eyebrow: "Açılış Kartı",
      trTime: "TR",
      marketClosed: "Piyasa Kapalı",
      weekend: "Hafta Sonu",
      halfDay: "Yarım Gün",
      eventsEmpty: "Takvimde öne çıkan bir veri ya da bilanço yok.",
      timeUnknown: "Saat Belirsiz",
      movesSession: "Seans İçi",
      movesPre: "Açılış Öncesi İşlem",
      movesAfter: "Kapanış Sonrası İşlem",
      movesLastClose: "Önceki Kapanış · {date}",
    },
  },
  /* Verilerimi İndir (28 Eylül) — Ayarlar → Verilerin. KVKK veri
     taşınabilirliği; içerik lib/account-export-format.ts. */
  dataExport: {
    title: "Verilerimi İndir",
    hint:
      "Hesabının tuttuğu her şey tek dosyada: hesap bilgilerin, takip listelerin ve renkleri, listelerdeki semboller ve notların, portföy pozisyonların, profil ikonun. JSON tam kopyadır, CSV listelerini tablo programında açmak için.",
    json: "JSON Olarak İndir",
    csv: "CSV Olarak İndir",
  },
  /* Piyasa panoları, makro ikinci halka ve temettü (28 Eylül). Ayrı ad
     alanı: aynı gün başka paketler de sözlüğe anahtar ekliyor. */
  marketExtras: {
    boardsLabel: "Piyasa Geneli",
    /* ---- Sektör ve emtia panoları ---- */
    sectorsTitle: "Sektör Performansı",
    sectorsMeta: "11 SPDR Sektör Fonu",
    /* 19 Aralık 2026, mobil tur 3: sektör matrisinin tek satırlık özeti
       (EtfBoards.tsx → `sectorBreadthLine`); uzun lider cümlesinin yerine. */
    sectorsUp: "Son bir ayda {total} sektörün {up} tanesi yükseldi.",
    sectorsUpAll: "Son bir ayda {total} sektörün hepsi yükseldi.",
    sectorsUpNone: "Son bir ayda {total} sektörün hiçbiri yükselmedi.",
    sectorColumn: "Sektör",
    colDay: "1G",
    colDayLong: "Günlük Değişim",
    colWeek: "1H",
    colWeekLong: "Son 1 Hafta",
    colMonth: "1A",
    colMonthLong: "Son 1 Ay",
    colQuarter: "3A",
    colQuarterLong: "Son 3 Ay",
    colYtd: "YBB",
    colYtdLong: "Yılbaşından Beri",
    dayNote:
      "1G bu seansın değişimidir; bu seansta işlem görmemiş bir fonda yüzde son kapanışı anlatır ve Son Kapanış işaretiyle yazılır.",
    periodNote:
      "1H, 1A ve 3A son kapanıştan takvimle geriye sayılır: bir hafta, bir ay, üç ay; YBB önceki yılın son kapanışından hesaplanır. Getiriler günlük kapanışlardan hesaplanan fiyat getirisidir, temettü dahil değildir.",
    sectorsMore: "{n} Sektör Daha",
    fundsMore: "{n} Fon Daha",
    returnsThrough: "Dönem Getirileri {date} Kapanışına Kadar",
    commoditiesTitle: "Emtia",
    commoditiesMeta: "Borsada İşlem Gören Fonlar",
    commodityGroup: "Emtia Fonları",
    cryptoGroup: "Spot Kripto Fonları",
    fundColumn: "Fon",
    priceColumn: "Fon Fiyatı ($)",
    etfLabel: "{name} ETF",

    /* ---- Piyasa Nabzı ---- */
    pulseTitle: "Piyasa Nabzı",
    pulseDetails: "Ayrıntılar",
    pulseLead: "Beş göstergeyle yatırımcının ruh hâli: 0 korku, 100 iştah. Her gösterge son altı aya göre puanlanır.",
    bandNoteExtremeFear: "Yatırımcı panikte, riskten kaçıyor.",
    bandNoteFear: "Yatırımcı temkinli, riskten kaçıyor.",
    bandNoteNeutral: "Ne korku ne iştah ağır basıyor.",
    bandNoteGreed: "Yatırımcı risk almaya istekli.",
    bandNoteExtremeGreed: "Coşku yüksek, iştah aşırıya kaçıyor.",
    hintVix: "Beklenen dalgalanma; yükseldikçe puan düşer",
    hintMomentum: "Endeksin {days} günlük ortalamasına uzaklığı",
    hintBreadth: "S&P 500'de yükselen hisselerin payı",
    hintCredit: "Riskli şirketlerin borç primi; açıldıkça puan düşer",
    hintSafeHaven: "Son {days} günde hisse mi tahvil mi kazandırdı",
    gaugeAria: "Piyasa nabzı 100 üzerinden {score}: {band}",
    pulseInsufficient: "Genel puan için yeterli bileşen yok",
    pulseInsufficientShort: "Yetersiz Veri",
    pulseAverageOf: "{n} Bileşenin Ortalaması",
    bandExtremeFear: "Aşırı Korku",
    bandFear: "Korku",
    bandNeutral: "Nötr",
    bandGreed: "İştah",
    bandExtremeGreed: "Aşırı İştah",
    pulseVix: "Oynaklık (VIX)",
    pulseMomentum: "S&P 500 Momentumu",
    pulseBreadth: "Piyasa Genişliği",
    pulseCredit: "Yüksek Getirili Tahvil Farkı",
    pulseSafeHaven: "Güvenli Liman Talebi",
    rawVix: "VIX {value} · {days} Günlük Ortalama {average}",
    rawCredit: "Fark {value} Puan · {days} Günlük Ortalama {average}",
    rawMomentum: "SPY, {days} Günlük Ortalamasına Göre {distance}",
    rawSafeHaven: "{days} Gün: SPY {stocks} · TLT {bonds}",
    rawBreadth: "Artıdaki Üye Payı {share}",
    pulseExtended: "Seans Dışı",
    pulseMethod:
      "Her bileşenin bugünkü okuması, kendi son 126 işlem gününün (yaklaşık altı ay) içinde yüzdelik sıraya çevrilir; VIX ve tahvil farkında sıra ters çevrilir, çünkü yükselmeleri gerginlik demektir. Genişlik doğrudan artıdaki hisselerin payıdır. Genel puan mevcut bileşenlerin ağırlıksız ortalamasıdır.",
    pulseRelative:
      "Puan göreli bir ölçüdür: son altı aya göre okunur. Sakin bir dönemin korku bölgesi, tarihsel bir krizle aynı şey değildir. Yatırım tavsiyesi değildir.",
    pulseMissing: "Hesaplanamayan bileşenler: {names}.",
    pulseMinimum: "Genel puan en az {n} bileşenle yazılır.",
    pulseNoHighsLows:
      "52 haftalık zirve ve dip sayısı kullanılmıyor: her endeks üyesi için bir yıllık fiyat geçmişi gerekiyor ve bu ekranın verisinden türetilemiyor.",
    pulseSources:
      "Kaynaklar: VIX Cboe (yedek FRED), yüksek getirili tahvil farkı ICE BofA serisi FRED üzerinden, SPY ve TLT günlük kapanışları ile S&P 500 kotasyonları Alpaca.",
    /* 10 Kasım: yöntem metinleri katlamada; emtia panosunda YBB çizgisi. */
    pulseHowTo: "Nasıl Okunur",
    trendColumn: "YBB Seyri",
    /* 14 Kasım, görsel tur: emtia çubuklarının yazılı ölçeği (EtfBoards.tsx).
       29 Kasım (Tur 9b): "Tam Çubuk" jargon bulundu; çubuğun sonu = o dönemin
       yazılan hareketi, ucu kesik çubuk = hareket ölçekten büyük. */
    barScale: "Çubuğun Sonu",

    /* ---- Makro ikinci halka ---- */
    weekEnding: "{date} ile Biten Hafta",
    sahmBelow: "Eşiğin Altında",
    sahmTriggered: "Eşik Aşıldı",
    sahmNote:
      "Sahm kuralı: işsizlik oranının üç aylık ortalaması, önceki 12 ayın en düşük üç aylık ortalamasının {threshold} puan üzerine çıktığında resesyonun başladığına dair tarihsel bir sinyal verir. Gösterge sinyaldir, tahmin değil.",
    curveNormalStatus: "Normal Eğri",
    curveInvertedStatus: "Ters Eğri",
    curveNote:
      "10 yıllık tahvil faizinden 3 aylık bono faizi çıkarılır. Fark eksiye düştüğünde (ters eğri) kısa vadeli borçlanma uzun vadeliden pahalıdır; bu durum geçmişte resesyonlardan önce görülmüştür ama zamanlaması değişkendir.",
    fomcTitle: "Sonraki FOMC Kararı",
    fomcDaysLeft: "Gün Kaldı",
    fomcCalendar: "Bugünden toplantı gününe kadar günler",
    fomcProjections: "Nokta Grafiği ile",
    fomcTarget: "Mevcut Hedef Aralık",
    observed: "Gözlem",
    fomcNoPricing:
      "Piyasanın faiz beklentisini gösteren vadeli fiyatlamaya erişimimiz yok; bu yüzden karar olasılığı yazılmıyor. Tarih Fed'in yayımladığı toplantı takviminden.",

    /* ---- Takvim türleri ve temettü ---- */
    calendarKinds: "Takvim Türü",
    calendarEconomic: "Ekonomik Takvim",
    calendarDividends: "Temettü Takvimi",
    dividendTitle: "Temettü Takvimi",
    dividendSubtitle: "Endeks şirketlerinin yaklaşan hak kesim günleri, tutarları ve temettüyü almak için son alım günü",
    dividendMeta: "Önümüzdeki {weeks} Hafta · {n} Ödeme",
    /* Kahramandaki özet ve dört haftalık şerit. */
    dividendNext: "Sıradaki Hak Kesim",
    dividendNextCompanies: "Sıradaki hak kesim gününde ödeyen şirketler",
    dividendPaymentsUnit: "Ödeme",
    dividendPaymentsCount: "{n} Ödeme",
    dividendMore: "+{n}",
    dividendStripLabel: "Önümüzdeki dört haftanın hak kesim günleri",
    dividendEmpty: "Bu dönemde hak kesimi olan temettü yok",
    dividendEmptyHint: "Liste endeks üyelerini kapsar; şirketler temettüyü genellikle hak kesimden birkaç hafta önce ilan eder.",
    exDate: "Hak Kesim Günü",
    lastBuy: "Almak İçin Son Gün",
    perShare: "Hisse Başı",
    special: "Özel Temettü",
    payable: "Ödeme",
    yieldEstimate: "Yıllık Getiri Tahmini",
    freqMonthly: "Aylık Ödeme",
    freqQuarterly: "Çeyreklik Ödeme",
    freqSemiannual: "Altı Ayda Bir",
    freqAnnual: "Yıllık Ödeme",
    t1Rule:
      "ABD'de takas T+1: temettüyü almak için hisseyi hak kesim gününden önceki işlem gününün kapanışına kadar almış olmalısın. Hak kesim günü ya da sonrasında alınan hisse o temettüyü almaz.",
    yieldMethod:
      "Yıllık getiri tahmini son olağan temettü × yıllık ödeme sayısı ÷ son fiyattır; ödeme sıklığı geçmiş ödemelerden kanıtlanamıyorsa, ödeme özel ya da yabancı ihraççıdansa yazılmaz.",
    withholding:
      "ABD temettülerinden kaynakta vergi kesilir: Türkiye ile ABD arasındaki anlaşma gereği bireysel yatırımcıda W-8BEN formu verilmişse %20, verilmemişse %30. Tutarlar vergi öncesi, hisse başı brüttür.",
    /* Merkezi ABD dışında olan ihraççı (24 Aralık 2026): kayıt şirketin
       ülkesindeki kesinti düşülmüş geliyor (Accenture 1,71 $ ilan etti, kayıt
       1,2825 $). Gerekçe ve ölçüm lib/dividends.ts → `dividendYield`. */
    withholdingForeign:
      "Şirketin merkezi ABD dışında: temettüden ABD stopajı değil, şirketin kendi ülkesinin vergisi kesilir ve oran ülkeye göre değişir. Buradaki tutarlar genellikle o kesintiden sonra hesaba geçen tutarlardır.",
    foreignRows:
      "Merkezi ABD dışında olan şirketlerin tutarı (ör. Accenture, Medtronic) o ülkedeki kesintiden sonradır; şirketin ilan ettiği tutar daha yüksek olabilir.",
    afterSourceTax: "Kaynak Vergisi Sonrası",
    taxGuide: "Vergi Rehberi",
    w8benGuide: "W-8BEN Nedir",
    dividendCoverage: "Kapsam: S&P 500, Nasdaq 100 ve Dow Jones üyeleri; iki sınıflı şirketler tek satır.",
    dividendSplitNote: "Geçmiş tutarlar hisse bölünmesine göre bugünkü pay başına yazıldı.",
    dividendSource: "Alpaca Kurumsal İşlemler",
    panelTitle: "Temettü",
    panelNone: "Son üç yılda nakit temettü ödemesi yok.",
    amount: "Tutar",
    partialYear: "Kısmi Yıl",
    payments: "{n} Ödeme",
    paymentsOne: "{n} Ödeme",
    recentPayments: "Son Ödemeler",
    howTitle: "Nasıl Hesaplanıyor",
  },
  /* ---- Programatik sayfalar: sözlük, temalar, karşılaştırma çiftleri ----
     Üç yeni rota ailesinin metni; içerik (terim tanımları, tema ve çift
     paragrafları) `content/` altında, burada yalnızca arayüz. */
  glossary: {
    eyebrow: "Piyasa Terimleri",
    title: "Sözlük",
    subtitle:
      "Borsada, bilançoda ve Fed kararlarında geçen terimlerin kısa ve düz tanımı.",
    filterLabel: "Terimlerde ara",
    filterPlaceholder: "Terim ara: F/K, RSI, stopaj…",
    categoryLabel: "Kategoriye göre süz",
    allCategories: "Tümü",
    noResults: "Eşleşen Terim Yok",
    noResultsHint: "Kısaltmayı ya da Türkçe adını dene; süzgeçleri temizlemek de işe yarar.",
    count: "{count} Terim",
    letterLabel: "Baş harfe göre süz",
    clear: "Süzgeçleri Temizle",
    clearQuery: "Aramayı temizle",
    links: "{count} Bağlantı",
    metricTerms: "Terim",
    metricCategories: "Kategori",
    metricLinks: "Terimler Arası Bağlantı",
    example: "Örnek",
    conceptTitle: "Kavramın Şekli",
    conceptNote: "Kavramsal çizim; gerçek bir seriyi göstermiyor.",
    concept: {
      maturity: "Vade",
      yield: "Getiri",
      short: "Kısa",
      long: "Uzun",
      overbought: "Aşırı Alım",
      oversold: "Aşırı Satım",
      neutral: "Nötr Bölge",
    },
    neighbors: "Kategoride gezin",
    previous: "Önceki Terim",
    next: "Sonraki Terim",
    backToList: "Sözlüğe Dön",
    definition: "Tanım",
    related: "İlgili Terimler",
    guide: "Rehberde Ayrıntısı",
    metaTitle: "{term} Nedir?",
    /* Dizinin keşif yüzeyi (28 Eylül, ikinci tur): günün terimi, kategori
       atlası ve terim sayfasındaki kategori konumu. */
    spotlight: "Günün Terimi",
    readDefinition: "Tanımı Oku",
    openCategory: "Kategoriyi Aç",
    position: "Kategoride {index} / {total}",
    /* Terim penceresi (29 Eylül): kart ayrı sayfaya değil pencereye açılıyor. */
    openFull: "Terim Sayfasını Aç",
    close: "Kapat",
    peekError: "Tanım şu an yüklenemedi; terim sayfasından okuyabilirsin.",
  },
  themes: {
    /* Temalar panosunda yazılı sayım, medyan künyesi ve "Devamını Gör"
       (22 Aralık 2026, sahibinin sözleri: "12 1 falan da okunakli olmamis",
       "9 taneden sonra devamini gor falan ciksin"). */
    tallyUp: "Yükselen",
    tallyDown: "Düşen",
    tallyFlat: "Yatay",
    tallyMissing: "Veri Yok",
    medianOf: "{count} Şirketin Medyanı",
    showMore: "Devamını Gör",
    showLess: "Daha Az Göster",
    moreCount: "{count} Şirket Daha",
    eyebrow: "Tematik Listeler",
    title: "Temalar",
    subtitle:
      "Bir hikâyenin etrafında toplanan ABD hisseleri, günün hareketi ve piyasa değeriyle.",
    backToList: "Temalara Dön",
    todayTitle: "Temanın Günü",
    companies: "{count} Şirket",
    median: "Günün Medyanı",
    medianSession: "Bu Seans",
    medianLastClose: "Son Kapanış",
    medianPreMarket: "Açılış Öncesi",
    /* Sıralamanın künyesi pencereye göre tek ifade — "Günün Medyanı · Son
       Kapanış" aynı satırda iki ayrı günü söylüyordu. */
    medianPre: "Açılış Öncesi Medyanı",
    medianClose: "Son Kapanış Medyanı",
    /* Medyana giren üye sayısı, tüm üyelerden azsa (künye). */
    coverage: "{count}/{total} Üye",
    medianMissing:
      "Üyelerin yüzdeleri farklı seansları anlatıyor; iki günden tek bir medyan kurulmuyor.",
    breadth: "Yükselen / Düşen",
    tableTitle: "Şirketler",
    tableRegion: "Tema şirketleri tablosu",
    colCompany: "Şirket",
    colPrice: "Son Fiyat",
    colDay: "Günlük Değişim",
    colCap: "Piyasa Değeri",
    benchmark: "Karşılaştırma Ölçütü",
    lastClose: "Son Kapanış",
    whyTitle: "Neden Bu Şirketler",
    listNote:
      "Liste editoryal bir seçimdir, yatırım tavsiyesi değildir. Sıralama piyasa değerine göredir; ana borsası ABD dışında olan şirketlerin piyasa değeri karşılaştırılamadığı için boş kalır.",
    compareTop: "İlk Dördü Karşılaştır",
    quotesUnavailable: "Fiyatlar şu an alınamadı; liste fiyatsız gösteriliyor.",
    katilimPool:
      "Endeks üyeleri arasından piyasa değeri en büyük {pool} şirket tarandı; ön elemeyi geçenlerin en büyük {max} tanesi gösteriliyor.",
    katilimEmpty:
      "Bugün ön elemeyi geçen şirket bulunamadı ya da bilanço oranları alınamadı.",
    /* GÖRSEL KATMAN (28 Eylül): dizinin sıralaması ve dağılım şeridi,
       detayın kare haritası, ölçüt kıyası ve sıralanabilir tablo. */
    rankTitle: "Günün Sıralaması",
    rankTitlePre: "Açılış Öncesi Sıralaması",
    /* Sıralamanın künyesi yalnızca ÖLÇÜYÜ söylüyor; pencere başlıkta.
       "Açılış Öncesi Sıralaması · Açılış Öncesi Medyanı" 768 pikselde
       başlık satırını ikiye kırıyordu (ölçüldü). */
    rankMeta: "Üye Medyanı",
    rankTitleClose: "Son Kapanış Sıralaması",
    /* Kapaktaki oran çubuğunun başlığı (29 Eylül). */
    themesBreadth: "Temaların Yönü",
    up: "Yükselen",
    down: "Düşen",
    spreadLabel: "{count} üyenin hareketi: {up} yükselen, {down} düşen.",
    spreadMissing: "Üyelerin hareketi henüz aynı seansı anlatmıyor.",
    mapTitle: "Temanın Haritası",
    mapHint: "Karo boyu piyasa değerini, rengi günün hareketini gösterir.",
    mapLastClose:
      "Yüzdeler son kapanışa ait; yön rengi yalnızca bu seansın hareketinde kullanılır.",
    mapUnsized: "Piyasa Değeri Karşılaştırılamayan",
    /* Haritanın küçük üyeleri ve künye kartı (28 Eylül). */
    mapSmall: "Diğer {count}",
    mapSmallTitle: "Haritada Küçük Kalanlar",
    mapShare: "Temadaki Payı",
    benchMedian: "Tema Medyanı",
    benchAbove: "Tema medyanı ölçütün {diff} puan üstünde.",
    benchBelow: "Tema medyanı ölçütün {diff} puan altında.",
    benchEven: "Tema medyanı ölçütle aynı yerde.",
    benchMixed: "Tema ve ölçüt farklı seansları anlatıyor; kıyas kurulmuyor.",
    noBench: "Bu temayı izleyen bir fon yok. Medyan, üyelerin günlük yüzdelerinin ortadaki değeri: tek bir şirketin sert günü onu sürüklemez.",
    best: "En Güçlü Üye",
    worst: "En Zayıf Üye",
    otherThemes: "Diğer Temalar",
    /* YENİDEN TASARIM (10 Kasım): dizin panosu, kapaktaki fark çizgisi,
       detayın kapak okuması ve tek katlı tablo. */
    boardTheme: "Tema",
    boardNote: "Büyük sayı temadaki şirketlerin günlük değişiminin medyanı; çubuk sıfırdan ona uzanır, bütün çubuklar aynı ölçekte. Her karo bir şirket ve günlük değişimi, temanın yönünde sıralı.",
    /* GÖRSEL SIRALAMA (10 Kasım akşamı): üye ısı şeridinin künyesi. */
    /* Gece (10 Kasım): iki uç kutusu kapaktan kalktı; etiket tek başına okunur oldu. */
    gapLabel: "En Güçlü ile En Zayıf Arası",
    gapPoints: "{points} Puan",
    largest: "En Büyük Üye",
    tableAll: "Tümünü Göster · {count}",
    tableLastCloseNote: "Kesikli kulvar: yüzde son kapanışa ait, günün ölçeğine girmiyor.",
    tableScaleNote: "Şeridin tam boyu bu temaya göre: {day}.",
    sortBy: "{column} sütununa göre sırala",
    /* KAHRAMAN KARTLAR (29 Kasım): panonun iki ucu. Pencere panel başlığında
       ("Son Kapanış Sıralaması"), etiket yalnız konumu söylüyor. */
    heroLead: "En Güçlü Tema",
    heroLag: "En Zayıf Tema",
  },
  pairs: {
    eyebrow: "Karşı Karşıya",
    title: "{names}",
    metaTitle: "{names} Karşılaştırması",
    othersMore: "{n} Karşılaştırma Daha",
    othersLess: "Daha Az Göster",
    subtitle:
      "Aynı grafikte, aynı ölçekte: getiri, değerleme ve risk ölçüleri yan yana.",
    introTitle: "Bu İkili Neden Karşılaştırılır",
    others: "Diğer Karşılaştırmalar",
    /* 14 Kasım: dizindeki liste ve hisse sayfasındaki bağlantı paneli. */
    ready: "Hazır Çiftler",
    forSymbol: "Karşılaştırmalar",
    /* Kahramanda iki şirketin arasındaki mühür ve paylaştırma çubuğu. */
    versus: "ve",
    capShare: "Toplam Piyasa Değerinden Pay",
    joiner: " ve ",
  },
  /* HİSSE SAYFASININ DERİNLİK PANELLERİ (28 Eylül) — içeriden işlemler,
     beklenen hareket, analist dağılımı değişimi, skor kartı, teknik
     fotoğraf ve şirket özeti. Ayrı ad alanı: `stock` bloğu zaten yüz
     altmış satır ve bu paneller kendi kaynaklarını ve kendi künyelerini
     taşıyor. `{ek}` Türkçe ek yer tutucusu (lib/scorecard.ts → trAblative);
     İngilizce metinde yok. */
  /* Değerleme oranları — canlı fiyattan kurulanlar (2 Ekim). */
  valuation: {
    priceToBook: "PD/DD",
  },

  /* Analist kartındaki ortalama hedef fiyat şeridi (30 Eylül). Kaynak en son
     bilanço analizi; künye hangi analizden ve hangi tarihte olduğunu söyler. */
  /* ETF detayında fonun içindekiler (4 Ekim). */
  fundHoldings: {
    title: "Fonun İçindekiler",
    meta: "{count} Hisse · İlk 10'un Payı {share}",
    intro: "Fonun en büyük pozisyonları ve fon içindeki ağırlıkları.",
    rank: "Sıra",
    company: "Şirket",
    weight: "Ağırlık",
    showRest: "{count} Pozisyon Daha",
    error: "Fonun içeriği şu an alınamadı.",
    sourceSsga: "State Street Günlük Dosyası",
    sourceRoundhill: "Roundhill Günlük Dosyası",
    sourceTema: "Tema Günlük Dosyası",
    sourceNport: "SEC N-PORT Beyanı",
    sourceTidal: "SP Funds Günlük Dosyası",
    sourceGlobalX: "Global X Günlük Dosyası",
    sourceVanEck: "VanEck Günlük Dosyası",
    asOf: "{date} İtibarıyla",
    noteDaily: "Ağırlıklar fonu çıkaran kurumun günlük dosyasından; nakit ve teminat kalemleri listede yok.",
    noteNport:
      "Invesco günlük dosyasını otomatik erişime açmadığı için kaynak, fonun SEC'e verdiği çeyreklik portföy beyanı. Beyan çeyrek sonundan yaklaşık iki ay sonra yayımlanıyor; ağırlıklar o tarihteki hâli gösteriyor, bugünkü değil.",
    noteSwap:
      "Swap ile tutulan pozisyonlar dayanak hisseyle birleştirildi (fonun kendi hesabı da böyle). Swap'lar kaldıraç gibi çalıştığı için hisse ağırlıklarının toplamı %100'ü geçebilir.",
  },
  /* Portföyde teknik analizi yapılan pozisyonların planı (2 Ekim). */
  portfolioTechnical: {
    title: "Teknik Plan",
    meta: "{n} Pozisyon Teknik Analizde",
    metaOne: "1 Pozisyon Teknik Analizde",
    intro: "Portföyündeki hisselerden günlük teknik analizi yapılanların alım bölgesi, satış hedefleri ve stop seviyesi.",
    price: "Şu Anki Fiyat",
    pnlUp: "{pct} Kârda",
    pnlDown: "{pct} Zararda",
    avgCost: "Maliyetin",
    toTarget: "İlk Hedefe",
    toSellLevel: "İlk Satış Seviyesine",
    targetsPassed: "Hedefler Geçildi",
    toStop: "Stopa",
    belowStop: "Stopun Altında",
    stopVsCost: "Stop Maliyetinin {dir}",
    stopAboveCost: "Üstünde",
    stopBelowCost: "Altında",
    /** Katlama anahtarı (29 Kasım): katlıyken sayıyı anahtar söyler. */
    showMore: "{n} Plan Daha",
    showFewer: "Daha Az Göster",
    note: "Seviyeler günlük teknik analizden gelir ve her yayında yenilenir; uzaklıklar pozisyon tablosundaki fiyatla hesaplanır. Yatırım tavsiyesi değildir.",
  },
  /* Hisse seçimi (3 Ekim) — kural tabanlı eleme ve uyum puanı. */
  /** Seans Zili figürü (components/figures/session-bell). Künyeler Title Case. */
  /** Hisse sayfasının Claude notları (components/stock/StockInsightCard.tsx). */
  newsInsight: {
    briefingTitle: "Günün Gündemi",
    briefingWindow: "Son 24 Saat · {n} Haberden",
    storyCount: "{n} Haber",
    weekTitle: "Haftanın Gündemi",
    weekWindow: "Son 7 Gün · {n} Haberden",
    weekLoading: "Claude son yedi günün haberlerini okuyor…",
    tabDay: "Bugün",
    tabWeek: "Bu Hafta",
    scopeLabel: "Gündemin kapsamı",
    briefingLoading: "Claude son 24 saatin haberlerini okuyor…",
    explainerTitle: "Bu Haber Ne Anlatıyor",
    explainerLoading: "Claude haberi sade dille açıyor…",
    /* Bekleme filmi (components/news/NewsFilm.tsx): sahne adları Title Case,
       her biri en çok 16 harf (16/15 + 1,5 sn okunur; sahne 3,1 sn). */
    film: {
      scene: "{n}/{total}",
      explainer: ["Haber Masada", "Haber Okunuyor", "Türkçeye Geçiyor", "Öz Çıkarılıyor", "Claude Notu Yazıyor"],
      briefing: ["Haberler Masada", "Haberler Okunuyor", "Türkçeye Geçiyor", "Konular Ayrılıyor", "Claude Gündemi Yazıyor"],
    },
    unavailable: "Not şu an hazırlanamadı; birazdan yeniden dene.",
    briefingDisclosure: "Başlıklar ve özetler, listedeki haberlerden Claude ile yazıldı. Haberlerde olmayan bilgi eklemez; ayrıntı ve doğrulama için habere git. Yatırım tavsiyesi değildir.",
    explainerDisclosure: "Bu açıklama yalnız yukarıdaki haber metninden Claude ile yazıldı; habere bilgi eklemez. Ayrıntı için kaynağı oku. Yatırım tavsiyesi değildir.",
  },
  portfolioScan: {
    title: "Günlük Portföy Taraması",
    by: "Claude",
    session: "{date} Kapanışıyla",
    loading: "Claude portföyünü son seansın kapanışıyla tarıyor…",
    unavailable: "Tarama metni şu an yazılamadı; ölçüler aşağıda.",
    failed: "Tarama şu an yüklenemedi; birazdan yeniden dene.",
    partial: "{covered} pozisyonun {total} tanesi okunabildi; kalanın son seans verisi yok.",
    disclosure: "Bu tarama pozisyonlarından, son tamamlanmış seansın kapanışından, sitenin teknik analizlerinden ve son manşetlerden Claude ile yazıldı; her gün ilk açılışta yenilenir. Yatırım tavsiyesi değildir.",
    portfolioDay: "Portföy · Son Seans",
    portfolioFive: "Portföy · 5 Seans",
    themesTitle: "Öne Çıkanlar",
    positionsTitle: "Pozisyon Pozisyon",
    cols: { day: "Son Seans", five: "5 Seans", month: "21 Seans", cost: "Maliyete Göre" },
    themeKinds: {
      concentration: "Yoğunlaşma",
      momentum: "Momentum",
      calendar: "Takvim",
      technical: "Teknik",
      news: "Haber",
      sector: "Sektör",
      risk: "Risk",
    },
    flags: {
      earnings: "Bilanço {day}",
      nearHigh: "3 Ay Zirvesine Yakın",
      nearLow: "3 Ay Dibine Yakın",
      news: "{n} Haber",
      technical: "Teknik: {stance}",
    },
    fiveAria: "{symbol}, son 5 seans: {pct}",
    plan: {
      title: "Kişisel Plan",
      badge: "Yalnız Sana",
      actions: { add: "Ekle", hold: "Tut", trim: "Azalt", sell: "Sat" },
      takeProfit: "Kâr Al",
      stopLoss: "Zarar Kes",
      disclosure: "Kişisel Plan yalnız senin hesabında görünür. Seviyeler sitenin teknik analizlerinden, üç aylık banttan ve maliyetinden seçildi; görüş Claude'undur, lisanslı yatırım danışmanlığı değildir. Karar senin.",
    },
  },
  stockInsight: {
    moveTitle: "Bu Hafta Neden Hareket Etti",
    film: {
      scenes: ["Dosya: {symbol}", "Bir Hafta, Beş Seans", "Dedektif İz Sürüyor", "Tanıklar Konuşuyor", "İpler Bağlanıyor", "Claude Raporu Yazıyor"],
      scene: "{n}/{total}",
    },
    earningsTitle: "Son Bilançonun Kısa Notu",
    previewTitle: "Bilanço Öncesi Önizleme",
    upcoming: "{date} Açıklanacak",
    timing: { bmo: "Açılış Öncesi", amc: "Kapanış Sonrası", other: "Saati Belirsiz" },
    consensus: "Bu Çeyreğin Beklentisi",
    month: "Son 20 Seans",
    track: "Son Dört Çeyrekte Hisse Başına Kâr Sürprizi",
    window: "Son 5 Seans · {range}",
    market: "S&P 500 Aynı Dönemde {pct}",
    reported: "{date} Açıklandı",
    reaction: "İlk Seans Tepkisi",
    explained: { news: "Haberden", market: "Piyasayla Birlikte", mixed: "Haber ve Piyasa", unclear: "Sebep Net Değil" },
    source: "Kaynak",
    daily: "Gün Gün Değişim",
    compare: "Beş Seansta",
    pathTitle: "Beş Seansın Seyri, S&P 500 ile",
    aboveMarket: "Piyasanın {pts} Puan Üstünde",
    belowMarket: "Piyasanın {pts} Puan Altında",
    inlineMarket: "Piyasayla Aynı",
    highVolume: "İşlem hacmi 20 seans ortalamasının üstünde",
    volumeTimes: "Hacim {x}×",
    estimate: "Beklenti",
    actual: "Gerçekleşen",
    eps: "Hisse Başına Kâr",
    revenue: "Gelir",
    verdict: { beat: "Beklentiyi Aştı", miss: "Beklentinin Altında", inline: "Beklentiye Paralel" },
    loading: "Claude notu hazırlıyor…",
    unavailable: "Not şu an hazırlanamadı; birazdan yeniden dene.",
    disclosure: "Bu not, sayfadaki fiyat verisinden ve şirketin haberlerinden Claude ile yazıldı. Haberlerde olmayan bir sebep uydurmaz; yatırım tavsiyesi değildir.",
  },
  sessionBell: {
    /* Telefonda katlı panel (29 Kasım, Tur 9; SessionBellFold.tsx). */
    foldHint: "Seansı seç veya açılış ve kapanış zillerini oynat.",
    foldOpen: "Kadranı Aç",
    foldClose: "Kadranı Kapat",
    title: "Seans Zili",
    stamp: "NY",
    clock: "{tr} TR · {ny} NY",
    sessions: { pre: "Ön Seans", regular: "Asıl Seans", after: "Akşam Seansı", closed: "Piyasa Kapalı" },
    toOpen: "Açılışa {d}",
    toClose: "Kapanışa {d}",
    units: { day: "g", hour: "sa", minute: "dk" },
    previewing: "Önizleme",
    playingDay: "Günün Tekrarı",
    back: "Şimdiye Dön",
    play: "Günü Oynat",
    playing: "Oynatılıyor",
    openBell: "Açılış Zili",
    closeBell: "Kapanış Zili",
    /* Gün şeridinde zil rozetlerinin altı: "Açılış 17:30". */
    openShort: "Açılış",
    closeShort: "Kapanış",
    chipsLabel: "Oynatmak için bir seans seç",
    /* Yalnız ince işaretçide görünür (bell.css `.sb-hint`): dokunmatikte
       seans kartları ve not aynı işi görüyor. */
    dialHint: "Bir saat seçerek seansı incele.",
    note: "Asıl seansın açılış zili {open}, kapanış zili {close}.",
    weekend: "hafta sonu",
    closedNote: "Piyasa kapalı ({name}). Sıradaki açılış {next}.",
    previewHeading: "Sıradaki İşlem Günü · {date}",
    previewDay: "{day} Önizlemesi",
    label: "New York saatiyle 24 saatlik seans kadranı",
    ring: "Zili Çal",
    dialKeys: "Ok tuşlarıyla 15 dakika ilerle veya geri git. Esc ile şimdiye dön.",
  },
  screening: {
    eyebrow: "Önce Ele, Sonra İncele",
    title: "Hisse Seçimi",
    description: "Bir hisseyi incelemeye değer kılan kuralları elimizdeki verilerle ölç: büyüklük, büyüme, kârlılık, sağlık, fiyat gücü ve sahiplik.",
    pickLabel: "Hisse Seç",
    /* 19 Aralık 2026 (mobil tur 2): eski metin 390'da "…MU, Nvi" diye kesiliyordu. */
    pickPlaceholder: "Örn. MU ya da Nvidia",
    /** Sembol alanının öneri listesi (components/screening/SymbolPicker.tsx). */
    picker: {
      listLabel: "Önerilen Hisseler", searching: "Aranıyor",
      noResults: "Bu aramayla eşleşen hisse yok.",
      error: "Öneriler şu an yüklenemedi; sembolü yazıp devam edebilirsin.",
      useTyped: "{symbol} ile Devam Et",
    },
    pickAction: "Kuralları Uygula",
    pickHint: "Takip edilen ABD hisselerinden birini yaz; değerlendirme sitenin kendi verileriyle yapılır.",
    quickTitle: "Hızlı Bakış",
    quickMeta: "Teknik Analizde Takip Edilen {n} Hisse",
    quickNote: "Puanlar kurallara uyumu ölçer; sıralama bir alım listesi değil, araştırma sırasıdır.",
    rulesTitle: "Kurallar",
    rulesMeta: "{n} Ölçülebilir Kural",
    rulesIntro: "Kurallar iki işe yarar: zayıf adayları baştan elemek ve güçlü adayları neden güçlü olduklarıyla göstermek. Eşikler yaygın büyüme hissesi taramalarının tabanlarıdır.",
    measureLabel: "Nasıl Ölçülüyor",
    stepsTitle: "Nasıl Kullanılır",
    steps: [
      { title: "Ele", body: "Küçük, sığ ve nakdi tükenen şirketler eleme kurallarına takılır; bunlar puanı ne olursa olsun araştırma listesinin dışında kalır." },
      { title: "Ölç", body: "Büyüme, kârlılık, sağlık ve fiyat gücü kuralları geçti, dikkat ya da kaldı diye işaretlenir; ölçülemeyen kural puana girmez." },
      { title: "İncele", body: "Puan bir başlangıç noktası. Şirketin hikâyesini, değerlemesini ve grafiğini ayrıca oku; sıradaki adımlar listesi nereden başlayacağını söyler." },
      { title: "Bekle", body: "Her fırsatı yakalamak zorunda değilsin. Kuralları rahatça geçen aday çıkana kadar beklemek de bir karardır." },
    ],
    principlesTitle: "Üç İlke",
    principles: [
      { title: "Düşmüş Hisse Ucuz Değildir", body: "Zirvesinin yarısına inmiş bir hisse çoğu zaman bir sebeple indi. Fiyatın eskiden ne olduğu bugünkü değerini anlatmaz." },
      { title: "Taramadan Geçmek Alım Sebebi Değildir", body: "Kurallar araştırmaya değer adayı bulur. Alım kararı şirketi, değerlemeyi ve riski ayrıca tartmayı ister." },
      { title: "Büyümenin Bir Nedeni Olmalı", body: "Yeni bir ürün, sözleşme, yönetim değişikliği ya da sektör dönüşümü: beklentinin arkasında somut bir neden aranır." },
    ],
    categories: {
      gate: "Eleme",
      growth: "Büyüme",
      profitability: "Kârlılık",
      health: "Finansal Sağlık",
      strength: "Fiyat Gücü",
      ownership: "Sahiplik",
      catalyst: "Katalizör Sinyalleri",
    },
    categoryWhy: {
      gate: "Çok küçük ya da az işlem gören hisselerde fiyat birkaç emirle oynar; gerektiğinde çıkamayacağın pozisyon taşınmaz.",
      growth: "Fiyatı uzun vadede taşıyan hisse başına kârdır. Kârın çift haneli büyümesi ve satışın onu desteklemesi aranır.",
      profitability: "Büyüyen ama zarar eden şirket büyümeyi finansmana borçludur; kâr eden şirket kendi büyümesini taşır.",
      health: "Nakdi tükenen şirket ya borçlanır ya da yeni hisse çıkarır; ikisi de mevcut ortağın payını küçültür.",
      strength: "Piyasa iyi şirketi genellikle fiyatıyla önceden fark eder. Sektörünün ve endeksin gerisinde kalan hisse sırasını beklemez.",
      ownership: "Hisse sayısı sürekli artıyorsa şirket büyüse bile hisse başına düşen değer büyümez. Başarılı fonların ilgisi ikinci bir teyittir.",
      catalyst: "Analist beklentisinin yönü, hedef fiyata potansiyel ve son bilançonun niteliği büyümenin arkasındaki nedeni dolaylı olarak gösterir.",
    },
    checks: {
      marketCap: { name: "Piyasa Değeri", rule: "En az 300 milyon dolar" },
      price: { name: "Hisse Fiyatı", rule: "En az 5 dolar" },
      liquidity: { name: "Likidite", rule: "Günde ortalama 500 bin adet ve 10 milyon dolar" },
      epsGrowthQ: { name: "Çeyreklik EPS Büyümesi", rule: "Geçen yılın aynı çeyreğine göre en az %10" },
      salesGrowthQ: { name: "Çeyreklik Satış Büyümesi", rule: "Geçen yılın aynı çeyreğine göre en az %10" },
      epsGrowth3Y: { name: "Üç Yıllık EPS Büyümesi", rule: "Yıllıklandırılmış en az %10" },
      growthSource: { name: "Büyümenin Kaynağı", rule: "Kâr büyürken satış da en az %5 büyümeli" },
      profitable: { name: "Kârlılık", rule: "Son on iki ayda hisse başına kâr pozitif" },
      margins: { name: "Marjlar", rule: "Brüt, faaliyet ve net marj pozitif; yalnız brüt pozitifse Dikkat" },
      currentRatio: { name: "Cari Oran", rule: "En az 1 — kısa vadeli varlık borçları karşılamalı" },
      debt: { name: "Borç / Özsermaye", rule: "En fazla 1; 2'nin üstü kaldı" },
      runway: { name: "Nakit Pisti", rule: "Serbest nakit akışı pozitif; nakit yakıyor ama iki yıl yetiyorsa Dikkat" },
      vsMarket: { name: "Piyasaya Göre", rule: "Altı aylık getiri S&P 500'ün gerisinde değil" },
      vsSector: { name: "Sektörüne Göre", rule: "Altı aylık getiri sektör fonunun gerisinde değil" },
      aboveLow: { name: "52 Haftalık Dipten Uzaklık", rule: "Dibin en az %30 üstünde" },
      nearHigh: { name: "52 Haftalık Zirveye Uzaklık", rule: "Zirvenin en fazla %25 altında" },
      dilution: { name: "Sulandırma", rule: "Hisse sayısı yılda en fazla %2 artmalı" },
      funds: { name: "Ünlü Fon İlgisi", rule: "Takip edilen fonlarda artıranlar azaltanlardan az değil" },
      insiders: { name: "İçeriden İşlemler", rule: "Son altı ayda güçlü net satış yok" },
      analystTrend: { name: "Analist Eğilimi", rule: "Al önerilerinin payı üç ayda artıyor" },
      upside: { name: "Hedef Fiyata Potansiyel", rule: "Ortalama hedefe en az %10" },
      earningsQuality: { name: "Son Bilançonun Niteliği", rule: "Bilanço analizi skoru en az 60" },
    },
    pro: {
      marketCap: "Piyasa değeri {value}; büyüklük tabanının rahatça üstünde.",
      price: "Hisse fiyatı {value}; kuruşluk hisse bölgesinin dışında.",
      liquidity: "Günde ortalama {value} adet işlem görüyor; pozisyon rahatça açılıp kapanır.",
      epsGrowthQ: "Hisse başına kâr son çeyrekte yıllık {value} büyüdü.",
      salesGrowthQ: "Satışlar son çeyrekte yıllık {value} büyüdü.",
      epsGrowth3Y: "Hisse başına kâr üç yıldır yılda ortalama {value} büyüyor.",
      growthSource: "Kâr büyümesi satış büyümesiyle destekleniyor.",
      profitable: "Son on iki ayda hisse başına {value} kâr etti.",
      margins: "Brüt, faaliyet ve net marjların hepsi pozitif; faaliyet marjı {value}.",
      currentRatio: "Cari oran {value}; kısa vadeli borçları rahatça karşılıyor.",
      debt: "Borç / özsermaye {value}; borç yükü hafif.",
      runway: "Serbest nakit akışı pozitif; şirket kendi nakdini üretiyor.",
      vsMarket: "Son altı ayda S&P 500'ü {value} geride bıraktı.",
      vsSector: "Son altı ayda sektörünü {value} geride bıraktı.",
      aboveLow: "Fiyat 52 haftalık dibinin {value} üstünde.",
      nearHigh: "Fiyat 52 haftalık zirvesine yakın; zirvenin {value} altında.",
      dilution: "Hisse sayısı yılda {value} değişti; ortaklık payı korunuyor.",
      funds: "Takip edilen ünlü fonlardan {value} tanesi pozisyonda ve ilgi azalmıyor.",
      insiders: "Son altı ayda içeriden net alım var.",
      analystTrend: "Al önerilerinin payı üç ayda {value} arttı.",
      upside: "Ortalama hedef fiyata {value} potansiyel var.",
      earningsQuality: "Son bilanço analizinin skoru {value}.",
    },
    con: {
      marketCap: "Piyasa değeri {value}; 300 milyon dolarlık tabanın altında, eleme kuralına takılıyor.",
      price: "Hisse fiyatı {value}; 5 doların altında, eleme kuralına takılıyor.",
      liquidity: "İşlem hacmi sığ: günde ortalama {value} adet.",
      epsGrowthQ: "Hisse başına kâr son çeyrekte yıllık {value} değişti; %10'luk tabanın altında.",
      salesGrowthQ: "Satışlar son çeyrekte yıllık {value} değişti; %10'luk tabanın altında.",
      epsGrowth3Y: "Üç yıllık kâr büyümesi yılda {value}; %10'luk tabanın altında.",
      growthSource: "Kâr büyüyor ama satış büyümesi {value}; büyüme işin kendisinden gelmiyor olabilir.",
      profitable: "Son on iki ayda hisse başına {value}; şirket zarar ediyor.",
      margins: "Marjların en az biri negatif; faaliyet marjı {value}.",
      currentRatio: "Cari oran {value}; kısa vadeli borçlar dönen varlıklardan fazla.",
      debt: "Borç / özsermaye {value}; borç yükü ağır.",
      runway: "Nakit yakıyor; eldeki nakit bu hızla yaklaşık {value} yıl yeter.",
      vsMarket: "Son altı ayda S&P 500'ün {value} gerisinde kaldı.",
      vsSector: "Son altı ayda sektörünün {value} gerisinde kaldı.",
      aboveLow: "Fiyat 52 haftalık dibine yakın; dibin yalnızca {value} üstünde.",
      nearHigh: "Fiyat 52 haftalık zirvesinin {value} altında.",
      dilution: "Hisse sayısı yılda {value} arttı; mevcut ortakların payı küçülüyor.",
      funds: "Takip edilen ünlü fonlarda azaltanlar artıranlardan fazla.",
      insiders: "Son altı ayda içeriden güçlü net satış var.",
      analystTrend: "Al önerilerinin payı üç ayda {value} düştü.",
      upside: "Ortalama hedef fiyata potansiyel {value}; sınırlı.",
      earningsQuality: "Son bilanço analizinin skoru {value}; zayıf bir çeyrek.",
    },
    suggestions: {
      catalyst: "Büyümeyi taşıyacak somut nedeni yaz: yeni ürün, sözleşme, yönetim ya da sektör dönüşümü. Bir cümleyle anlatamıyorsan beklemek daha iyi bir seçenek olabilir.",
      fallen: "Hisse zirvesinden çok uzak. Düşüşün nedenini (bilanço, rekabet, sektör) bulmadan ucuzladı diye değerlendirme; dönüşün teyidini fiyattan bekle.",
      earlyBase: "Fiyat dibinden yeni ayrılıyor. Trendin oturduğunu görmek için 50 ve 200 günlük ortalamaların üzerine kalıcı çıkışı izle.",
      laggard: "Piyasa ya da sektör yükselirken geride kalıyor. Aynı sektörün öncüleriyle karşılaştır; geride kalmanın bir nedeni olabilir.",
      earningsSoon: "Bilanço {days} gün sonra. Sonuç fiyatı sert oynatabilir; bu riski hesaba kat.",
      dilution: "Hisse sayısı artıyor. Büyümenin ne kadarının hisse başına kaldığına bak: geri alım mı var, yeni hisse ihracı mı?",
      growthSource: "Kâr satıştan hızlı büyüyor. Marj genişlemesinin kalıcı mı (fiyatlama gücü) yoksa geçici mi (maliyet kesintisi, tek seferlik kalem) olduğunu kontrol et.",
      burn: "Şirket nakit yakıyor. Son bilançoda finansman planına (borç, hisse ihracı, nakit tamponu) bak.",
      richValuation: "İleri F/K {pe}. Beklentinin büyük kısmı fiyatlanmış olabilir; değerlemeyi sektördeki benzerleriyle karşılaştır.",
      liquidity: "İşlem hacmi düşük. Alım-satım farkı ve büyük emirlerin fiyatı oynatma riski var.",
      baseEffect: "Büyüme oranı olağan dışı yüksek; büyük olasılıkla geçen yılın çok düşük tabanından geliyor. Oranı değil, gelir ve kârın dolar olarak ne kadar büyüdüğünü oku.",
    },
    bands: {
      strong: "Öncelikli İncele",
      worth: "İncelemeye Değer",
      mixed: "Karışık Tablo",
      weak: "Kurallara Uymuyor",
      eliminated: "Elemeye Takıldı",
      limited: "Veri Yetersiz",
    },
    bandHints: {
      strong: "Kuralların büyük çoğunluğunu geçiyor; araştırma listesinin başına alınabilir. Bu bir alım sinyali değil: hikâyeyi, değerlemeyi ve fiyatın ne kadar koştuğunu ayrıca tart.",
      worth: "Güçlü yanları ağır basıyor; zayıf yanların nedenini anlamak için incelemeye değer.",
      mixed: "Güçlü ve zayıf yanlar dengede. Kalan kuralların neden geçmediği kararı belirler.",
      weak: "Kuralların çoğunda geride. Bu yaklaşımla öncelikli bir aday değil.",
      eliminated: "Eleme kurallarından en az birine takılıyor; puanı ne olursa olsun bu yaklaşımda araştırma listesine girmez.",
      limited: "Kuralların yeterince büyük bir kısmı ölçülemedi; puan bir hüküm vermiyor.",
    },
    status: { pass: "Geçti", warn: "Dikkat", fail: "Kaldı", neutral: "Nötr", na: "Veri Yok", notApplicable: "Uygulanmaz" },
    /* Baz etkisi tavanını aşan büyüme (lib/screening.ts → THRESHOLDS.baseEffect):
       durum "Baz Etkisi" etiketiyle dikkat tonunda, cümle kendi kalıbında. */
    baseEffect: {
      epsGrowthQ: "Hisse başına kâr son çeyrekte yıllık {value} büyüdü; geçen yılın tabanı çok düşük olduğu için oran büyümeyi abartıyor.",
      salesGrowthQ: "Satışlar son çeyrekte yıllık {value} büyüdü; oran büyük ölçüde düşük bir tabandan geliyor.",
      epsGrowth3Y: "Üç yıllık kâr büyümesi yılda {value}; başlangıç yılının kârı çok düşük olduğu için oran yanıltıcı.",
    },
    cashPositive: "Nakit Akışı Pozitif",
    baseEffectStatus: "Baz Etkisi",
    flagsTitle: "Önce Bayraklar",
    failLabel: "Kural Kaldı",
    warnLabel: "Dikkat",
    noFlags: "Kuralların hiçbiri kalmadı ve dikkat isteyen bir nokta yok.",
    moreFlags: "+{n} Daha",
    reportTitle: "{symbol} Kural Kontrolü",
    scoreLabel: "Uyum Puanı",
    coverage: "Kuralların %{n} Kadarı Ölçüldü",
    categoriesTitle: "Kategoriler",
    checksTitle: "Kural Kural",
    checksMore: "Geçen {n} Kuralı Göster",
    checksLess: "Geçen Kuralları Gizle",
    /** Kural Tezgâhı figürü (components/figures/rule-bench). Künyeler Title Case. */
    bench: {
      title: "Kural Tezgâhı",
      score: "Puan",
      noScore: "Puan Yok",
      counts: { pass: "Geçti", warn: "Dikkat", fail: "Kaldı", neutral: "Nötr", na: "Veri Yok" },
      stationsLabel: "İstasyonlar",
      gatePass: "Geçti",
      gateFail: "Elendi",
      blocked: "Kapıdan geçemedi; kurallar yine de ölçüldü",
      note: "Her lamba bir kural: yeşil geçti, sarı dikkat, kırmızı kaldı, gri nötr ya da veri yok. Bir istasyona dokun, kuralları gör.",
      label:
        "{symbol} için kural tezgâhı: hisse bir iş parçası olarak rayda yedi istasyondan geçer. Her istasyonun lambaları o kategorinin kurallarıdır; yeşil geçti, sarı dikkat, kırmızı kaldı, sönük olanın verisi yok.",
    },
    prosTitle: "Güçlü Yanlar",
    consTitle: "Zayıf Yanlar",
    nextTitle: "Sıradaki Adımlar",
    manualTitle: "Senin Kontrol Edeceklerin",
    manual: [
      "Büyümeyi taşıyacak somut bir neden var mı ve bunu bir cümleyle anlatabiliyor musun?",
      "Değerleme sektördeki benzerlerine göre nerede duruyor?",
      "Grafik trendi teyit ediyor mu, yoksa düşen bir fiyata mı karşı geliyorsun?",
      "Pozisyon büyüklüğü, yanılırsan kaldırabileceğin kaybı aşmıyor mu?",
    ],
    financialNote: "Banka ve sigortada cari oran, borç / özsermaye ve serbest nakit akışı işin doğası gereği farklı okunur; bu kurallar uygulanmaz.",
    noneLabel: "Yok",
    links: { company: "Şirket Sayfası", technical: "Teknik Analiz", analysis: "Son Bilanço Analizi", compare: "Piyasayla Karşılaştır" },
    methodNote: "Puan, ölçülebilen kuralların kategori ağırlıklarıyla ortalamasıdır: büyüme 30, fiyat gücü 20, kârlılık 15, sağlık 15, sahiplik 10, katalizör 10. Geçti tam, dikkat yarım puan; nötr ve ölçülemeyen kural puana girmez, kategorinin ağırlığı ölçülen kural payı kadar sayılır. “Öncelikli İncele” için kuralların en az %70'i ve en az iki büyüme kuralı ölçülmüş olmalı. Eleme kuralına takılan hissenin puanı 45 ile sınırlıdır. %300'ü aşan büyüme oranı baz etkisi sayılır ve dikkat olarak işaretlenir.",
    sourcesNote: "Kaynaklar: fiyat Alpaca, temel finansallar ve analist dağılımı Finnhub, hisse sayısı SEC dosyaları, ünlü fonlar 13F bildirimleri, hedef fiyat ve bilanço skoru sitenin kendi analizleri.",
    notAdvice: "Bu bir yatırım tavsiyesi değildir; kurallara uyumu ölçen bir araştırma aracıdır.",
    notFoundTitle: "Bu Sembol Değerlendirilemedi",
    notFoundBody: "Sembol için fiyat ya da şirket bilgisi alınamadı. Yazımı kontrol et ya da biraz sonra yeniden dene.",
    stockLink: "Kural Kontrolü",
    shareTitle: "Bu Kural Kontrolünü Paylaş",
    reportSubtitle: "{name} kuralların karşısında: hangi kuralı geçiyor, hangisinde geride ve sırada ne var.",
    metaReport: "{name} ({symbol}) hisse seçimi kurallarına göre: büyüme, kârlılık, finansal sağlık, fiyat gücü ve sahiplik kontrolleri, artı ve eksi yönler.",
    unitPoints: "{n} Puan",
    unitPointsText: "{n} puan",
    unitYears: "{n} Yıl",
    unitShares: "{n} Adet",
    unitFunds: "{n} Fon",
    outOf: "/ 100",
    colRule: "Kural",
    colValue: "Ölçü",
    colStatus: "Durum",
    weight: "Ağırlık {n}",
    measured: "{m}/{n} Ölçüldü",
    marketCapLabel: "Piyasa Değeri",
    priceLabel: "Fiyat",
    earningsLabel: "Sonraki Bilanço",
    earningsIn: "{days} Gün Sonra",
    earningsToday: "Bugün",
    linksLabel: "İlgili sayfalar",
    quickUnavailable: "Hızlı bakış şu an hesaplanamadı; tek tek semboller yine açılıyor.",
    otherTitle: "Başka Bir Hisse",
  },
  analystTarget: {
    current: "Güncel Ortalama Hedef",
    range: "Hedef Aralığı",
    label: "Ortalama Hedef Fiyat",
    upside: "Potansiyel",
    analysts: "{n} Analist",
    from: "{period} Analizinden · {date}",
  },

  stockDepth: {
    insiderTitle: "İçeriden İşlemler",
    insiderWindow: "Son 90 Gün",
    insiderBuy: "Açık Piyasa Alım",
    insiderSell: "Açık Piyasa Satış",
    insiderNet: "Net",
    insiderPersonOne: "{n} Kişi",
    insiderPersonMany: "{n} Kişi",
    insiderNoOpenMarket:
      "Son 90 günde açık piyasadan alım ya da satış yok; listedeki hareketler ödül, vergi kesintisi, hediye ya da opsiyon kaynaklı.",
    insiderEmpty: "Son 90 günde dosyalanmış içeriden işlem yok.",
    insiderEmptyHint:
      "ABD dışındaki ihraççılar Form 4 dosyalamak zorunda değil; ADR'lerde bu liste çoğu zaman boştur.",
    insiderColDate: "Tarih",
    insiderColName: "Kişi",
    insiderColType: "İşlem",
    insiderColShares: "Pay",
    insiderColPrice: "Fiyat",
    insiderColValue: "Tutar",
    insiderDerivative: "Türev",
    /* Kişinin görevi — Form 4'ün bildirim sahibi bayraklarından. Unvanın
       kendisi lib/insider-people.ts'teki parça sözlüğüyle çevriliyor. */
    insiderRoleDirector: "Yönetim Kurulu Üyesi",
    insiderRoleTenPercent: "%10 Hissedar",
    insiderRoleOfficer: "Üst Yönetici",
    insiderRolesNote:
      "İsmin altındaki görev, kişinin son Form 4 dosyasındaki beyanından okunur; dosya okunamadığında satır yalnızca isimle kalır. Sözlükte karşılığı olmayan unvanlar dosyadaki hâliyle, İngilizce yazılır.",
    insiderMore: "Tabloda en yeni {shown} işlem var; daha eski {n} işlem listelenmedi.",
    /* Dar ekranda katlanan satırların anahtarı (FoldToggle). */
    insiderShowMore: "{n} İşlem Daha Göster",
    investorsShowMore: "{n} Yatırımcı Daha Göster",
    peersShowMore: "{n} Şirket Daha Göster",
    /* Aynı Sektörden Şirketler'de sayfanın kendi satırının künyesi (28 Kasım 2026). */
    peersHere: "Bu Sayfa",
    insiderCodes: {
      P: "Açık Piyasa Alım",
      S: "Açık Piyasa Satış",
      A: "Hisse Ödülü",
      D: "Şirkete Devir",
      F: "Vergi Kesintisi",
      M: "Opsiyon Kullanımı",
      X: "Opsiyon Kullanımı",
      O: "Opsiyon Kullanımı",
      C: "Dönüştürme",
      G: "Hediye",
      J: "Diğer",
      K: "Swap",
      I: "Takdirî İşlem",
      W: "Miras",
      V: "Gönüllü Bildirim",
      E: "Vade Sonu",
      H: "Vade Sonu",
      U: "Devralma Teklifi",
      L: "Küçük Alım",
      Z: "Oy Tröstü",
    },
    insiderCodeOther: "Diğer ({code})",
    insiderPriceDropped: "{n} işlemin fiyatı hisseyle tutmadığı için gösterilmiyor ve özete katılmıyor.",
    insiderPriceWhy: "Fiyatı tutmayan kayıt başka bir menkulün ya da para biriminin fiyatını taşıyor olabilir.",
    insiderOnlyBuy: "Yalnız Alım",
    insiderOnlySell: "Yalnız Satış",
    insiderAllMore: "Tüm İşlemler ve Ayrıntılar",
    dividendMore: "Ödemeler ve Vergi",
    /* Panelin okuma katmanı (29 Eylül): işlem çipi, alım/satış dengesi
       çubuğu, MSPR ekseninin yön etiketleri ve notları toplayan "Nasıl
       Okunur" açılır satırı. Gerekçe InsiderPanel.tsx başında. */
    insiderChipBuy: "Alım",
    insiderChipSell: "Satış",
    insiderBalance: "Alım ve Satış Dengesi",
    insiderBalanceShare: "Alım %{buy} · Satış %{sell}",
    /* Denge şeridinin büyük sayısı (29 Kasım 2026, Görsel Tur 9). */
    insiderNetOpen: "Net Açık Piyasa",
    insiderLegend:
      "Renkli türler açık piyasa kararlarıdır; sönük satırlar ödül, vergi kesintisi, hediye ya da opsiyon kullanımı gibi karar olmayan hareketlerdir.",
    insiderHowTitle: "Nasıl Okunur",
    howRead: "Nasıl Okunur",
    /* Panelin ikinci katmanını açan tek anahtar (1 Ocak 2027; FoldToggle). */
    detailsMore: "Ayrıntıları Göster",
    detailsLess: "Ayrıntıları Gizle",
    metricsMore: "{n} Ölçü Daha",
    sentimentLatest: "Son Değer ({month}): {value}",
    sentimentTitle: "İçeriden Alım Dengesi",
    sentimentNote:
      "Ölçü (MSPR, aylık içeriden alım oranı) −100 ile 100 arasında: 100 o ay yalnızca alım, −100 yalnızca satış demek. Boş ay, kaynakta o ay için hesaplanmış bir değer olmadığını gösterir; son aylar kaynağa gecikmeli düşebilir.",
    insiderNote:
      "Satırlar SEC Form 4 dosyalarından; aynı dosyanın parçaları tek işlem olarak birleştirildi. Özet yalnızca açık piyasa alım ve satışlarını sayar: ödül, vergi kesintisi, hediye ve opsiyon kullanımı bir alım satım kararı değildir. Önceden planlanmış (10b5-1) satışlar kaynakta ayrıca işaretlenmez.",

    emTitle: "Beklenen Hareket",
    emHowTitle: "Nasıl Hesaplanıyor",
    emImplied: "Opsiyonların Fiyatladığı",
    emImpliedDetail: "{expiry} Vadesi · {strike} Kullanım · Straddle {straddle}",
    emIndicative: "Gösterge Fiyat",
    emImpliedNote:
      "Başa baş alım ve satım opsiyonlarının orta fiyatları toplamının hisse fiyatına oranı. Vadeye kadar olan bütün hareketi fiyatlar, yalnızca bilançoyu değil. Kotasyonlar türetilmiş gösterge beslemesinden gelir, OPRA'nın kendisi değildir.",
    emReason: {
      "no-quotes": "Bu vade için opsiyon kotasyonu alınamadı.",
      "wide-spread":
        "Başa baş opsiyonların alış satış aralığı çok geniş; orta fiyat güvenilir bir tahmin olmadığı için sayı gösterilmiyor.",
      "no-atm": "Hisse fiyatına yakın bir kullanım fiyatında kotasyon yok.",
      "no-expiry": "Raporu kapsayan bir opsiyon vadesi bulunamadı.",
      stale: "Opsiyon kotasyonları güncel değil; sayı gösterilmiyor.",
      "bad-spot": "Hisse fiyatı alınamadığı için oran kurulamadı.",
    },
    emHistory: "Geçmiş Raporların Ertesinde",
    emFigHint: "Gri şerit opsiyonların fiyatladığı ±{band} aralık; renkli çubuk o raporun ertesindeki hareket.",
    emFigReadout: "Son {n} raporun {k} tanesi bandın dışına çıktı.",
    emFigReadoutNone: "Son {n} raporun hepsi bandın içinde kaldı.",
    emAverage: "Ortalama Mutlak Hareket",
    emAverageCount: "Son {n} Rapor",
    /* Beklenen Hareket: fiyat karşılığı ve ortak ölçekli figür (26 Kasım 2026). */
    emRange: "Fiyat Karşılığı",
    emRangeMeta: "{spot} Üzerinden ±{move}",
    emFigTitle: "Aynı Ölçekte Bant, Ortalama ve Geçmiş",
    emRowBand: "Fiyatlanan",
    emRowBandSub: "Opsiyonlar",
    emRowAverage: "Ortalama",
    emAverageTooFew: "Ortalama için en az {n} ölçülmüş rapor gerekiyor.",
    emHistoryEmpty: "Bu şirket için kayıtlı geçmiş rapor tarihi henüz yok.",
    emColReport: "Rapor",
    emColTiming: "Zaman",
    emColMove: "Hareket",
    emTimingUnknown: "Saat Bilinmiyor",
    emBarsMissing: "Fiyat Yok",
    emHistoryNote:
      "Açılış öncesi raporda önceki kapanıştan rapor gününün kapanışına, kapanış sonrası raporda rapor gününün kapanışından ertesi seansın kapanışına kadar ölçülür. Saati bilinmeyen rapor ortalamaya girmez. Rapor tarihleri sitenin kendi takviminden; takvim biriktikçe liste sekiz rapora uzar.",

    atTitle: "Analist Görüşleri Nasıl Değişti",
    atChange: "Değişim",
    /* Telefonda sütun başlığı — altı sütun kaydırmasız sığsın diye. */
    atChangeShort: "Fark",
    atTotal: "Toplam",
    atBuyShare: "Al Tarafı",

    scTitle: "Hisse Skor Kartı",
    scPeers: "{n} Şirket",
    scAxes: {
      valuation: "Değerleme",
      growth: "Büyüme",
      profitability: "Kârlılık",
      health: "Bilanço Sağlığı",
      momentum: "Momentum",
    },
    scSentence: {
      valuation: "Sektörünün %{p}{ek} ucuz",
      growth: "Sektörünün %{p}{ek} hızlı büyüyor",
      profitability: "Sektörünün %{p}{ek} kârlı",
      health: "Borç ve likiditede sektörünün %{p}{ek} önde",
      momentum: "Son 6 ayda sektörünün %{p}{ek} önde",
    },
    scMetrics: {
      earningsYield: "Kâr Getirisi",
      salesYield: "Satış Getirisi",
      revenueGrowth: "Gelir Büyümesi",
      epsGrowth: "EPS Büyümesi",
      operatingMargin: "Faaliyet Marjı",
      netMargin: "Net Marj",
      roe: "Özsermaye Getirisi",
      debtToEquity: "Borç / Özsermaye",
      currentRatio: "Cari Oran",
      momentum: "6 Aylık Getiri",
    },
    scNote: "Sektörün endeks üyeleri arasındaki konum; not ya da tavsiye değil.",
    scHow: "Dolu şerit şirketin yüzdeliği kadar uzar, üstündeki koyu çentik sektörün medyanı. Sektör GICS sınıfına göre; değerleme canlı fiyatla kurulur.",
    scStrip: "Sektördeki {n} şirketin dağılımı: medyan {m}, bu şirket {p}",
    scScale: { low: "Sektörün Altı", mid: "Medyan", high: "Sektörün Üstü" },
    scScaleShort: { low: "Alt", mid: "Medyan", high: "Üst" },
    scOldest: "En Eski Ölçü {date}",

    tsTitle: "Teknik Görünüm",
    tsAsOf: "{date} Kapanışı",
    tsMa20: "20 Günlük Ortalama",
    /* Seyrek geçmiş (29 Kasım 2026, Görsel Tur 9): değeri olmayan gösterge satırı basılmıyor; eksikler tek cümlede. */
    tsSparse: "{n} seanslık geçmiş {list} için yetmiyor; değerler birikince burada görünecek.",
    tsSparseList: { ma20: "20 günlük ortalama", rsi: "RSI", macd: "MACD", atr: "ATR", avgVolume: "ortalama hacim" },
    tsCrossGolden: "50 Günlük Ortalama 200 Günlüğün Üstüne Geçti",
    tsCrossDeath: "50 Günlük Ortalama 200 Günlüğün Altına İndi",
    /* Teknik Görünüm yeniden çizimi (21 Aralık 2026; sahibinin sözü: "çok daha görsel olsun"). Gerekçe TechnicalSnapshotPanel.tsx. */
    tsGauges: "Gösterge Özeti",
    tsPrice: "Fiyat",
    tsPivotShort: { s2: "S2", s1: "S1", p: "P", r1: "R1", r2: "R2" },
    tsPivotKey: "S Destek · P Denge Noktası · R Direnç",
    tsPlace: {
      below: "Fiyat {level} Altında",
      above: "Fiyat {level} Üstünde",
      at: "Fiyat {level} Seviyesinde",
      between: "Fiyat {low} ile {high} Arasında",
    },
    tsPlaceOf: { s2: "2. Desteğin", s1: "1. Desteğin", p: "Denge Noktasının", r1: "1. Direncin", r2: "2. Direncin" },
    tsMaRef: "Ortalama {value}",
    tsMacdDetail: "MACD {macd} · Sinyal {signal}",
    tsVolumeDetail: "Son {last} · Ort. {avg}",
    tsAtrHint: "Şeritteki gri bant fiyatın bir günlük olağan salınımı (± ATR).",
    tsNote:
      "Göstergeler son tamamlanmış seansın kapanışından hesaplanır; aynı hesap Teknik Analiz sayfasındaki hisselerde de kullanılıyor. RSI'da 70'in üstü aşırı alım, 30'un altı aşırı satım bölgesi sayılır; bu adlar ölçeğin işaretidir, al ya da sat önerisi değildir. Pivotlar önceki seansın en yüksek, en düşük ve kapanışından hesaplanır: S destek, R direnç adayı, P denge noktası. 50, 100 ve 200 günlük ortalamalar Değerleme bölümündeki panelde.",

    sumTitle: "Şirket Özeti",
    sumNextApprox: "{clock} · {window}",
    sumIndexOne: "{ad}, {list} endeksinin üyesi.",
    sumIndexMany: "{ad}, {list} endekslerinin üyesi.",
    sumSector: "Şirket {sektor} sektöründe yer alıyor.",
    sumSectorSub: "Şirket {sektor} sektöründe, {alt} alt sektöründe yer alıyor.",
    sumNext: "Sonraki bilanço {date} tarihinde {window} açıklanacak.",
    sumNextUnknown: "Sonraki bilanço {date} tarihinde bekleniyor; açıklama saati henüz belli değil.",
    sumPeers: "Aynı alt sektörde {n} endeks şirketi daha var.",
    sumFactIndex: "Endeks Üyeliği",
    sumFactSub: "Alt Sektör",
    sumFactNext: "Sonraki Bilanço",
    sumFactPeers: "Aynı Alt Sektörde",
    sumPeerCount: "{n} Endeks Şirketi",
    listJoin: " ve ",
    metaIndex: "{list} üyesi.",
    metaNext: "Sonraki bilanço: {date}.",
  },
  /* ==========================================================================
     TL perspektifi, vergi hesaplayıcısı ve portföy (gerekçeler lib/fx.ts ve
     lib/tax.ts başında). Tek ad alanı: dört ekranın ortak kur dili burada.
     ========================================================================== */
  lira: {
    compare: {
      currencyLabel: "Para Birimi",
      currencies: { usd: "USD", tl: "TL", reel: "Reel TL" },
      currencyLongs: {
        usd: "Dolar Cinsinden",
        tl: "Lira Cinsinden",
        reel: "Enflasyondan Arındırılmış Lira",
      },
      currencyAnnounce: "Para birimi {currency} olarak değiştirildi",
      periodColumns: {
        usd: "{range} Getirisi",
        tl: "{range} TL Getirisi",
        reel: "{range} Reel Getiri",
      },
      partUsd: "USD",
      partFx: "Kur",
      partTl: "TL",
      partInflation: "TÜFE",
      fxNote:
        "Kur: {from} {fromRate} ₺, {to} {toRate} ₺ ({pct}). TCMB döviz alış, bülten günleriyle.",
      fxPathNote:
        "Uçlar TCMB'nin günlük kuru; aradaki aylar FRED aylık ortalaması, noktalar arası doğrusal. Dönem getirisi yalnızca iki uçtan hesaplanır.",
      fxPathFlat:
        "Aylık kur serisi alınamadı; grafikte ara noktalar iki uç arasında doğrusal. Dönem getirisi bundan etkilenmez.",
      cpiNote:
        "TÜFE: {from} ile {to} arası {pct} (TCMB EVDS, 2025=100). Son açıklanan aydan sonrası için enflasyon sıfır sayılır.",
      fxPathShort:
        "Aralık kısa; aradaki günler iki ucun günlük kuru arasında doğrusal. Dönem getirisi yalnızca iki uçtan hesaplanır.",
      multiplyNote:
        "Bileşenler toplanmaz, çarpılır: (1 + USD getirisi) × (1 + kur değişimi) − 1 = TL getirisi.",
      fxFailed: "Kur Alınamadı",
      fxFailedHint: "TCMB bültenine ya da enflasyon verisine şu an ulaşılamıyor; dolar görünümü çalışıyor.",
    },
    chart: {
      currencyGroup: "Para Birimi",
      usd: "USD",
      tl: "TL",
      usdLong: "Dolar Cinsinden",
      tlLong: "Lira Cinsinden",
      fxNote: "TL: TCMB döviz alış, {from} {fromRate} ₺ ile {to} {toRate} ₺ arası.",
      fxMonthly: "Ara aylar FRED aylık ortalaması, noktalar arası doğrusal.",
      fxLinear: "Aradaki günler iki uç arasında doğrusal.",
      fxFailed: "Kur alınamadı; grafik dolar cinsinden gösteriliyor.",
    },
    favorites: {
      tlNote: "TL karşılıkları TCMB döviz alış kuruyla: 1 USD = {rate} ₺ ({date} bülteni).",
      tlUnavailable: "Kur alınamadı; TL karşılıkları şu an gösterilmiyor.",
    },
    tax: {
      eyebrow: "Hesaplayıcı",
      title: "Yurt Dışı Hisse Vergisi",
      subtitle:
        "Sattığın hisse ve aldığın temettü için beyan gerekip gerekmediğini ve tahmini vergiyi gör. Hesap tarayıcında kalır, hiçbir şey kaydedilmez.",
      paths: {
        label: "Sorunu Seç",
        saleTitle: "Hisse Sattım",
        saleHint: "Kazanç, Matrah ve Tahmini Vergi",
        dividendTitle: "Temettü Aldım",
        dividendHint: "Beyan Sınırı ve ABD Stopajı",
        filingTitle: "Ne Zaman Beyan Ederim?",
        filingHint: "Takvim, Yer ve Belgeler",
      },
      /* Kapağın sol kolonundaki üç ölçü ve sonuç kartının şeridi (6 Kasım;
         gerekçe `components/tax/TaxCover.tsx`, `TaxRibbon.tsx`). */
      cover: {
        label: "Bu Yılın Ölçüleri",
        withholding: "ABD Stopajı · W-8BEN",
        threshold: "{year} Temettü Beyan Sınırı",
        /* Sınır önceki yıldan taşındığında künyenin altındaki not (6 Kasım,
           inceleme): "2025 Sınırı" tek başına güncel yılın sınırı gibi okunuyordu. */
        thresholdCarriedNote: "{year} Sınırı Henüz Yayımlanmadı",
        filing: "{year} Geliri Beyanı",
        filingValue: "Mart {filing}",
      },
      ribbon: {
        title: "Kazançtan Vergiye",
        gain: "Net Kazanç",
        loss: "Net Zarar",
        base: "Matrah",
        tax: "Tahmini Vergi",
        taxNote: "%{rate} Dilim",
        sourceTitle: "Kazancın Kaynağı",
        price: "Hisse Fiyatından",
        priceNote: "Dolar Kazancı × Satış Kuru",
        fx: "Kur Farkından",
        fxNote: "Maliyet × Kur Artışı",
        index: "Endekslemeyle Düşen",
        fxShare: "TL kazancının %{pct} kadarı kurdaki artıştan geliyor.",
        /* Endeksleme varken payda endeksleme ÖNCESİ kazanç (fiyat + kur); üstteki
           Net Kazanç endeksleme sonrası (6 Kasım, inceleme — `TaxRibbon`). */
        fxShareIndexed: "Endeksleme öncesi TL kazancının %{pct} kadarı kurdaki artıştan geliyor.",
      },
      preview: {
        title: "Sonuç Böyle Görünecek",
        /* Örnek sembol bilerek gerçek değil (`exampleSymbol`, tax-ui.ts); cümlede
           "10 adet ORNEK" yapay okunuyordu (6 Kasım); sembol cümleden çıktı. */
        lead: "Varsayımsal bir hisseden {qty} adet, {buy} alınıp {sell} satılırsa.",
      },
      form: {
        symbolPlaceholder: "Örn. AAPL",
        unitShares: "Adet",
        keyboardHint: "Enter ile sonraki alana geçebilirsin.",
        searching: "Aranıyor",
        suggestions: "Sembol önerileri",
      },
      mobileBar: {
        label: "Sonuç Özeti",
        show: "Sonuca Git",
      },
      calcTitle: "Vergini Hesapla",
      modeLabel: "Hesap Türü",
      tabSale: "Hisse Satışı",
      tabDividend: "Temettü",
      yearLabel: "Vergi Yılı",
      notAdvice: "Vergi Danışmanlığı Değildir",
      notAdviceBody:
        "GİB rehberlerine dayanan bir tahmindir; beyannamen için mali müşavirine danış. Kuralların kaynakları sayfanın sonunda.",
      rateDayLabel: "Kur Günü",
      rateDaySame: "İşlem Günü",
      rateDayPrevious: "Bir Önceki İş Günü",
      rateDayHint:
        "Varsayılan, işlem gününde ilan edilen kur; hafta sonu ve tatilde son iş günü. Uygulamada bir önceki iş gününün kurunu kullananlar da var.",
      settingsTitle: "Hesap Ayarları",
      stepBuy: "Alış",
      stepSell: "Satış",
      stepIndex: "Yİ-ÜFE Endeksi",
      symbol: "Sembol",
      quantity: "Adet",
      sellQuantity: "Satılan Adet",
      buyDate: "Alış Tarihi",
      sellDate: "Satış Tarihi",
      date: "Tarih",
      priceUsd: "Hisse Başı Fiyat (USD)",
      commissionToggle: "Komisyon Ekle",
      buyCommission: "Alış Komisyonu (USD)",
      sellCommission: "Satış Komisyonu (USD)",
      commissionUsd: "Komisyon (USD)",
      rateChip: "TCMB Alış Kuru · {date}",
      bulletinOf: "{date} Bülteni",
      rateLoading: "Kur Getiriliyor",
      rateMissing: "Kur Yok",
      sellBeforeBuy: "Satış tarihi alış tarihinden önce olamaz.",
      yearMoved: "Satış {year} yılında; vergi yılı {year} olarak seçildi.",
      advancedOn: "Birden Fazla İşlem",
      advancedOff: "Tek Alış ve Satış",
      advancedHint:
        "Farklı günlerde alıp sattıysan her işlemi ayrı gir; satışlar en eski alıştan başlayarak eşleşir (ilk giren ilk çıkar).",
      side: "Tür",
      sideBuy: "Alış",
      sideSell: "Satış",
      addBuy: "Alış Ekle",
      addSell: "Satış Ekle",
      removeAria: "{row}. satırı sil",
      emptyTrades: "Henüz işlem yok. Bir alış ve bir satış ekleyerek başla.",
      imported: "Portföyden {count} pozisyon alış olarak aktarıldı; satışlarını ekle.",
      indexAuto: "Endeksler TCMB EVDS'den (Yİ-ÜFE, 2003=100) otomatik geliyor.",
      indexManual:
        "Endeks kaynağı şu an kapalı; TÜİK'in Yİ-ÜFE (2003=100) değerlerini yaz. Boş bırakırsan endeksleme yapılmaz.",
      indexMonthLabel: "Yİ-ÜFE · {month}",
      indexNote:
        "Endeksleme yalnızca kazançlı satışa uygulanır ve kazancı en fazla sıfıra indirir; zarar doğurup doğuramayacağına dair açık bir düzenleme bulunamadığı için temkinli yol seçildi.",
      resultLabel: "Sonuç",
      resultEmptySale: "Alışı ve satışı girdiğinde sonuç burada belirir.",
      resultEmptyDividend: "Temettüyü girdiğinde sonuç burada belirir.",
      verdictYes: "Beyan Etmen Gerekiyor",
      verdictNo: "Beyan Gerekmiyor",
      verdictYesBody:
        "Menkul kıymet kazancında yıllık istisna yok: net kazanç varsa tutar ne olursa olsun beyan edilir.",
      verdictNoBody:
        "Bu yıl net kazanç yok. Zarar yalnızca aynı yılın menkul kıymet kazançlarından düşülür, sonraki yıla devretmez.",
      netGain: "Net Kazanç",
      netLoss: "Net Zarar",
      estTax: "Tahmini Vergi",
      estTaxBetween: "ile",
      estTaxHint:
        "Alt uç, bu kazanç tek gelirinse {year} tarifesiyle; üst uç en yüksek dilim olan %{top}. Ücret ya da başka gelirin varsa sonuç ikisinin arasına düşer.",
      flowTitle: "Kazanç Nasıl Oluştu",
      flowCostTl: "TL Maliyet",
      flowIndexed: "Endeksli Maliyet",
      flowProceeds: "Satış Bedeli",
      flowGain: "Kazanç",
      flowLoss: "Zarar",
      flowManyRates: "Her Lot Kendi Kuruyla",
      flowIndexUp: "Yİ-ÜFE +%{pct}, Maliyet Endekslendi",
      flowIndexBelow: "Yİ-ÜFE +%{pct}, %10 Eşiğinin Altında",
      flowIndexNone: "Endeks Girilmedi",
      flowIndexNoGain: "Satış Kazançlı Değil, Endeks Yok",
      lotsTitle: "Lot Dökümü",
      costTl: "TL Maliyet",
      indexRatio: "Yİ-ÜFE Oranı",
      taxCostTl: "Vergiye Esas Maliyet",
      proceedsTl: "TL Satış Bedeli",
      gainTl: "Kazanç / Zarar",
      costUsdColumn: "Maliyet (USD)",
      proceedsUsdColumn: "Satış Tutarı (USD)",
      buyRate: "Alış Kuru",
      sellRate: "Satış Kuru",
      indexedBadge: "Endeksli",
      shortfall: "{symbol}: {date} satışında {quantity} adedin alışı girilmemiş; bu kısım hesaba katılmadı.",
      incomplete: "Bazı kur ya da endeksler eksik; toplam yalnızca tamamlanan satırları içeriyor.",
      noSalesInYear: "Seçili yılda satış yok; kazanç, satışın yılına göre hesaplanır.",
      ratesFailed: "Bazı kurlar alınamadı; tarihi kontrol edip yeniden dene.",
      retry: "Tekrar Dene",
      dividendHint: "Temettü brüt tutarıyla beyan edilir ve ödeme gününün kuruyla liraya çevrilir.",
      paymentDate: "Ödeme Tarihi",
      grossUsd: "Brüt Tutar (USD)",
      w8Label: "W-8BEN Verdin mi?",
      w8Yes: "Evet · %20",
      w8No: "Hayır · %30",
      w8Statement: "Ekstre · %{pct}",
      readAs: "{value} olarak okundu; ondalık için virgül kullan.",
      symbolInvalid: "Sembol harfle başlar; yalnızca harf, nokta ve tire içerir.",
      notNumber: "Sayı olarak okunamadı.",
      notPositive: "Sıfırdan büyük bir sayı yaz.",
      notNegative: "Eksi bir tutar olamaz.",
      taxBase: "Matrah",
      bracketTableTitle: "{year} Gelir Vergisi Tarifesi",
      bracketTableHint:
        "Vergi dilim dilim hesaplanır: her oran yalnızca o dilime düşen kısma uygulanır. İşaretli satır, bu kazanç tek gelirinse matrahının düştüğü dilim.",
      bracketYours: "Senin Matrahın",
      bracketOver: "{amount} Üstü",
      bracketSlice: "Bu Dilimden",
      bracketRange: "Gelir Aralığı",
      bracketRate: "Oran",
      thresholdCarried: "{year} beyan sınırı henüz yayımlanmadı; {from} sınırı kullanılıyor, değiştirebilirsin.",
      bracket: "Dilim",
      rangeLow: "Alt Uç",
      rangeHigh: "Üst Uç · %{top}",
      rangeLabel: "Tahmini vergi aralığı: alt uç {low}, üst uç {high}",
      basisTitle: "Hesabın Dayanağı",
      basisRate: "TCMB Alış Kuru",
      exampleFilled:
        "Örnek işlem dolduruldu; sonuç gerçek TCMB kurlarıyla hesaplanıyor. Kendi işlemin için alanları değiştir.",
      needTitle: "Sonuca Giden Yol",
      needDone: "Tamam",
      /* Boş sonucun akış şeması (31 Ekim): üç girdi, iki sonuç düğümü. */
      needFlow: {
        progress: "{done}/3 Girdi Hazır",
        progressLabel: "Üç girdinin {done} tanesi hazır",
        buy: "Alış",
        buyHint: "Sembol, Adet, Tarih, Fiyat",
        sell: "Satış",
        sellHint: "Tarih, Fiyat, Adet",
        rate: "TCMB Kuru",
        rateHint: "Alış ve Satış Günlerinin Döviz Alış Kuru",
        base: "Matrah",
        baseHint: "TL Kazanç, Gerekirse Yİ-ÜFE ile Endekslenir",
        tax: "Tahmini Vergi",
        taxHint: "Gelir Vergisi Dilimlerine Göre Aralık",
        waiting: "Bekliyor",
        busy: "Kur Alınıyor",
        result: "Sonuç",
      },
      scaleTitle: "Tarifedeki Yerin",
      scaleLabel: "Matrahın tarifedeki yeri: {base}, %{rate} diliminde.",
      nextBracket: "%{rate} Dilimine {amount} Var",
      topBracket: "En Üst Dilimdesin",
      import: {
        open: "Ekstreden Aktar",
        formats: "Midas PDF · IBKR CSV ya da PDF",
        privacy: "Dosyan Cihazından Çıkmaz",
        privacyBody:
          "Ekstre yalnızca bu sekmede, tarayıcında okunur. Hiçbir sunucuya yüklenmez, hiçbir yere kaydedilmez.",
        drop: "Ekstreni Buraya Bırak",
        choose: "Dosya Seç",
        dragHint: "ya da dosyayı bu alana sürükle",
        ibkrTip:
          "IBKR kullanıyorsan en güvenilir yol CSV: Performance & Reports → Statements → Activity, biçim olarak CSV seç.",
        reading: "Ekstre Okunuyor",
        readingPage: "Sayfa {page}/{total}",
        passwordTitle: "Şifreli PDF",
        passwordBody: "Bu ekstre şifreli. Şifre yalnızca dosyayı bu sekmede açmak için kullanılır.",
        passwordWrong: "Şifre dosyayı açmadı, tekrar dene.",
        passwordLabel: "PDF Şifresi",
        unlock: "Dosyayı Aç",
        errorTitle: "Dosya Okunamadı",
        errorBody:
          "Bu dosyadan metin çıkarılamadı. Taranmış bir görüntü PDF'i olabilir; ekstreyi kurumunun uygulamasından yeniden indirmeyi dene.",
        errorType: "Yalnızca PDF ve CSV dosyaları okunabiliyor.",
        errorSize: "Dosya çok büyük; en fazla {mb} MB.",
        emptyTitle: "İşlem Bulunamadı",
        emptyBody:
          "Bu dosyada alış, satış ya da temettüye benzeyen bir satır tanıyamadık. İşlem dökümünü (hesap ekstresi) seçtiğinden emin ol.",
        brokerMidas: "Midas",
        brokerIbkr: "Interactive Brokers",
        brokerOwn: "Açılış Zili Dökümü",
        brokerUnknown: "Tanınmayan Biçim",
        unknownNote:
          "Kurumu tanıyamadık; satırlar genel bir tanıyıcıyla okundu. Aktarmadan önce her satırı ekstrenle karşılaştır.",
        found: "{trades} İşlem · {dividends} Temettü",
        skippedCount: "{count} Satır Atlandı",
        skippedCountOne: "{count} Satır Atlandı",
        reviewTitle: "Okunanları Kontrol Et",
        reviewBody:
          "Yalnızca işaretli satırlar aktarılır. Hücreleri burada düzeltebilirsin; okunamayan alanlar boş bırakıldı, uydurulmadı.",
        tradesTitle: "İşlemler",
        dividendsTitle: "Temettüler",
        colNote: "Durum",
        colGross: "Brüt ($)",
        colWithheld: "Kesilen ($)",
        selectAll: "Bu tablodaki bütün satırları seç",
        selectRow: "{symbol} satırını aktar",
        skippedTitle: "Atlanan Satırlar",
        skippedHint:
          "İşleme benzeyen ama sembol, yön, adet ya da fiyatı okunamayan satırlar. Gerekirse hesaplayıcıya elle ekle.",
        reasons: {
          noSymbol: "Sembol Yok",
          noSide: "Yön Yok",
          noQuantity: "Adet Yok",
          noPrice: "Fiyat Yok",
          notStock: "Hisse Değil",
          unreadable: "Okunamadı",
        },
        flags: {
          noDate: "Tarih Yok",
          noCommission: "Komisyon Yok",
          currency: "Dolar Değil",
          amountMismatch: "Tutar Tutmuyor",
          symbolOdd: "Sembol Şüpheli",
          dateRange: "Tarih Aralık Dışı",
          noWithholding: "Kesinti Yok",
          unverified: "Doğrulanamadı",
        },
        flagHelp: {
          noDate: "Tarih okunamadı; kur için tarihi yaz.",
          noCommission: "Komisyon okunamadı; sıfır sayılır.",
          currency: "İşlem dolar değil; hesaplayıcı dolar bekliyor.",
          amountMismatch: "Adet × fiyat ekstredeki tutarı tutmuyor; sütunlar kaymış olabilir.",
          symbolOdd: "Sembol hesaplayıcının biçimine uymuyor.",
          dateRange: "TCMB kurunun olmadığı ya da gelecekteki bir gün.",
          noWithholding: "Kesilen vergi okunamadı; W-8BEN oranı varsayılır.",
          unverified: "Sütun sırası bilinmeyen bir belge; adet ve fiyatı ekstrenle karşılaştır.",
        },
        ok: "Tamam",
        apply: "{count} Satırı Aktar",
        cancel: "Vazgeç",
        another: "Başka Dosya",
        applied: "Ekstreden {trades} işlem ve {dividends} temettü aktarıldı; kurlar her satıra kendiliğinden geliyor.",
      },
      withholding: "ABD Stopajı",
      addDividend: "Temettü Ekle",
      grossTl: "Brüt TL",
      withheldTl: "ABD'de Kesilen",
      withheldHint: "Türkiye'de bu gelire düşen vergiden mahsup edilir, fazlası iade edilmez. Belgesi aracı kurumun 1042-S formu.",
      totalGrossTl: "Toplam Brüt TL",
      dividendOver: "Toplam {total}, {year} sınırı {limit} tutarını aşıyor; temettünün tamamı beyan edilir.",
      dividendUnder: "Toplam {total}, {year} sınırı {limit} altında kalıyor; bu gelir tek başına beyan gerektirmez.",
      meterLimit: "{limit} Sınır",
      thresholdLabel: "Beyan Sınırı ({year})",
      thresholdSource: "GVK 86/1-c, {source}",
      thresholdHint:
        "Sınır, stopaja tabi tutulmamış bütün menkul ve gayrimenkul sermaye iratlarının toplamına uygulanır; başka yurt dışı gelirin varsa onları da ekle.",
      exportCsv: "CSV İndir",
      csvName: "yurt-disi-hisse-vergisi-{year}.csv",
      how: {
        title: "Nasıl Hesaplanır",
        label: "Hesap Adımları",
        lead: "Hesaplayıcı bu altı adımı senin yerine yapar; sen yalnızca işlemlerini girersin. Sayılar {year} vergi yılının kurallarından.",
        step1Title: "İşlemlerini Gir",
        step1Body:
          "Alış ve satışı elle yaz ya da ekstreni yükle; dosya cihazından çıkmaz. Satış, ilk giren ilk çıkar sırasıyla en eski alıştan düşülür.",
        step2Title: "TCMB Kuruyla Liraya Çevir",
        step2Body:
          "Maliyet alış, satış bedeli satış, temettü ödeme gününün TCMB döviz alış kuruyla çevrilir. Kur farkı da vergilenir; komisyon kazancı azaltır.",
        step3Title: "Yİ-ÜFE ile Endeksle",
        step3Body:
          "Yİ-ÜFE alıştan önceki aydan satıştan önceki aya %{pct} ya da daha çok arttıysa maliyet endekslenir; yalnızca kazançlı satışta ve kazancı en fazla sıfıra indirerek.",
        step4Title: "Kazanç ve Temettüyü Topla",
        step4Body:
          "Yıl içindeki kazanç ve zarar mahsup edilir; hisse satışında istisna yoktur. Tevkifatsız sermaye iratlarının toplamı {thresholdYear} sınırı olan {threshold} tutarını aşarsa temettünün tamamı beyana girer.",
        step5Title: "Dilimlere Göre Vergi",
        step5Body:
          "Matrah tarifeden geçer: {first} tutarına kadar %{min}, en üst dilimde %{max}. ABD'de kesilen stopaj (W-8BEN ile %{w8}, yoksa %{none}) bu gelire düşen vergiden mahsup edilir.",
        step6Title: "Mart'ta Beyan Et",
        step6Body:
          "{year} geliri {filing} Mart'ında Hazır Beyan Sistemi'nden beyan edilir; vergi 31 Mart ve 31 Temmuz'da iki taksitte ödenir.",
        step6Link: "Takvim ve Belgeler",
        start: "Hesaplayıcıya Dön",
        more: "Kalan {n} Adımı ve Örneği Göster",
        less: "Daha Az Göster",
        readHow: "Nasıl Hesaplanır",
        tariffSource: "Kaynak: {source}.",
        exampleTitle: "Örnek: {qty} Adet {symbol}",
        exampleTag: "Varsayımsal Kur ve Endeks",
        exampleLead:
          "Bir satışın altı adımdan geçişi. Kurlar ve endeks yuvarlak, varsayımsal sayılar; aritmetik hesaplayıcının kullandığı kodla yapıldı.",
        exampleSymbol: "ORNEK",
        exTradeNote: "{qty} Adet × {price}",
        exGainNote: "Endekslemesiz {amount} Olurdu",
        exTaxNote: "%{rate} Dilim · Kazanç Tek Gelirse",
        exFile: "Beyan ve Ödeme",
        exFileValue: "Mart {filing}",
        exFileNote: "İki Taksit · {half} + {half}",
        exampleTry: "Örnekle Dene",
        exampleTryHint: "Aynı işlemi hesaplayıcıya doldurur; sonuç gerçek TCMB kurlarıyla çıkar.",
      },
      filing: {
        title: "Ne Zaman, Nereye, Hangi Belgeyle",
        lead: "{year} yılının satış kazancı ve temettüsü {filing} Mart'ında yıllık gelir vergisi beyannamesiyle bildirilir.",
        timelineLabel: "{year} Geliri İçin Beyan Takvimi",
        tradeYear: "İşlem Yılı",
        tradeYearDate: "{year} Boyunca",
        open: "Beyan Başlar",
        form: "1042-S Gelir",
        formDate: "{date}'a Kadar",
        deadline: "Son Gün ve 1. Taksit",
        second: "2. Taksit",
        today: "Bugün",
        installments: "Vergi iki eşit taksitte ödenir: ilki 31 Mart, ikincisi 31 Temmuz.",
        whereTitle: "Nereye",
        whereBody:
          "Beyanname GİB Hazır Beyan Sistemi'nden verilir; e-Devlet şifrenle kendin verebilir ya da mali müşavirine verdirebilirsin.",
        whereLink: "Hazır Beyan Sistemi",
        docsTitle: "Hazırlaman Gerekenler",
        docStatement: "Aracı Kurum Ekstresi",
        docStatementBody: "Alış ve satış tarihleri, adet, fiyat ve komisyon.",
        docForm: "Form 1042-S",
        docFormBody: "ABD'de kesilen temettü vergisini gösterir; aracı kurum en geç 15 Mart'ta gönderir.",
        docW8: "W-8BEN",
        docW8Body: "Verdiysen temettüde %20, vermediysen %30 kesilir.",
        docCsv: "Bu Sayfanın Dökümü",
        docCsvBody: "CSV olarak indir: kurlar ve hesap satır satır.",
        readW8: "W-8BEN Rehberi",
        /* 24 Ekim: hesap taşıyan okuyucu ekstrede alış tarihini kaybetmesin. */
        readTransfer: "Hesap Taşırken Ekstre",
        readGuide: "Yurt Dışı Hisse Vergisi Rehberi",
      },
      guideTitle: "Bilmen Gerekenler",
      guide: {
        tariffLead: "Oran basamak basamak artar ve her oran yalnızca kendi dilimine düşen kısma uygulanır.",
        ladderLabel: "{year} tarifesi, alttan üste {count} dilim",
        sliceRange: "{from} ile {to} arası: %{rate}",
        sliceOver: "{from} üstü: %{rate}",
        sampleKey: "Örnek Matrahın Geçtiği Dilimler",
        restKey: "Üst Dilimler",
        sampleTitle: "Örnek: {amount} Matrah",
        sampleLead: "Vergi her dilimden ayrı hesaplanıp toplanır; bu matrah ilk {count} dilimi doldurur.",
        sliceName: "%{rate} Dilimi",
        sliceTotal: "Toplam Vergi",
        marginal: "Marjinal Oran",
        marginalHint: "Matrahın son lirasına uygulanan oran.",
        effective: "Ortalama Oran",
        effectiveHint: "Toplam vergi bölü matrah.",
        sampleNote:
          "Hesap, kazanç tek gelirse geçerli; ücret gibi başka bir gelir varsa alt dilimleri o doldurur ve oran yükselir.",
        calcLink: "Kendi Matrahını Hesapla",
        details: "Ayrıntılar",
        w8With: "W-8BEN İle",
        w8Without: "W-8BEN Yoksa",
        formBy: "Form 1042-S",
        calendarLink: "Beyan Takvimi",
        firstBracket: "İlk Dilim Sınırı",
        dividendLimit: "Temettü Beyan Sınırı",
        changesFrom: "{year}: {value}",
        sourcesCount: "{count} Kaynak",
      },
      sections: {
        changesTitle: "2026'da Ne Değişti",
        changesBody:
          "Doğrudan yurt dışı hisse satış kazancının vergilemesinde 2026 için bir rejim değişikliği yok: kazanç yine yıllık beyannameyle bildiriliyor. Değişenler şunlar: tarife dilimleri güncellendi (ilk dilim 190.000 TL), temettü için beyan sınırı 22.000 TL'ye çıktı, yurt dışı iştirak kazancı istisnasının sermaye şartı %50'den %20'ye indi (CBK 11257; portföy yatırımcısını ilgilendirmez) ve serbest fonlarda stopaj oranları değişti (7566 sayılı Kanun ve 27 Mart 2026 tarihli karar). Araştırma Eylül 2026 itibarıyladır.",
        w8Title: "W-8BEN ve 1042-S",
        w8Body:
          "W-8BEN, ABD'ye vergi mukimi olmadığını bildiren formdur. Verilmişse Türkiye ile ABD arasındaki anlaşma temettü stopajını bireysel yatırımcıda %20 ile sınırlar; verilmemişse %30 kesilir. 1042-S, yıl içinde kesilen vergiyi gösteren belgedir ve Türkiye'deki mahsup için kullanılır; hesaplayıcıdaki oranı bu formdaki oranla karşılaştır.",
        sourcesTitle: "Kaynaklar",
      },
      sources: {
        dki: "GİB, Diğer Kazanç ve İratlar Rehberi 2025",
        msi: "GİB, Menkul Sermaye İradı Rehberi (Şubat 2026)",
        ykb: "Yapı Kredi, Yabancı Hisse Senedi Gelirlerinde (2026 Yılı) Vergi Durumu",
        turmob: "TÜRMOB Sirküleri 2026/65 (CBK 11257)",
        irs: "IRS, Form 1042-S Talimatı",
      },
      dataNote: "Kurlar: TCMB döviz alış (günlük bülten). Endeks: TÜİK Yİ-ÜFE, 2003=100.",
      notAdviceFoot: "Bu sayfadaki hesaplar GİB rehberlerine dayanan bir tahmindir; beyannameni vermeden önce mali müşavirine danış.",
    },
    portfolio: {
      addFromStock: "{symbol} Portföye Ekle",
      /* Tutar gizleme (10 Kasım) — sözleşme lib/privacy.ts. */
      /* Pozisyon kartlarının katlaması (28 Kasım) — gerekçe PositionsTable → FOLD_WIDE. */
      showMorePositions: "{n} Pozisyon Daha",
      showFewerPositions: "Daha Az Göster",
      todayLabel: "Bugün",
      hideAmounts: "Tutarları Gizle",
      showAmounts: "Tutarları Göster",
      eyebrow: "Hesabım",
      title: "Portföy",
      subtitle: "Pozisyonlarının dolar ve lira kâr/zararı; TL maliyet alış gününün kuruyla, bugünkü değer bugünün kuruyla.",
      unavailableTitle: "Portföy Şu An Açılamıyor",
      unavailableBody:
        "Portföy kaydı bu sunucuda henüz hazır değil. Takip listelerin ve hesabın etkilenmedi; biraz sonra yeniden dene.",
      emptyTitle: "Henüz Pozisyon Yok",
      emptyBody: "Elindeki hisseyi tek tek ekle ya da aracı kurum ekstreni yükle; kâr/zarar dolar ve lira olarak hesaplanır.",
      addTitle: "Pozisyon Ekle",
      symbol: "Sembol",
      quantity: "Adet",
      costUsd: "Alış Fiyatı (USD)",
      boughtAt: "Alış Tarihi",
      note: "Not",
      notePlaceholder: "İsteğe bağlı, örn. aracı kurum",
      add: "Ekle",
      adding: "Ekleniyor",
      remove: "Sil",
      removeAria: "{symbol} pozisyonunu sil",
      errors: {
        invalid: "Alanları kontrol et: sembol, pozitif adet ve fiyat, bugünden ileri olmayan bir tarih.",
        limit: "En fazla {max} pozisyon eklenebilir.",
        rateLimited: "Çok hızlı denedin; bir dakika sonra yeniden dene.",
        failed: "Kaydedilemedi; biraz sonra yeniden dene.",
        signedOut: "Oturumun kapanmış; yeniden giriş yap.",
        stale: "Bu pozisyon başka bir yerde değişti ya da silindi; hiçbir şey kaydedilmedi. Sayfayı yenileyip yeniden aç.",
      },
      positionsTitle: "Pozisyonlar",
      price: "Fiyat",
      value: "Değer",
      pnlUsd: "K/Z (USD)",
      pnlTl: "K/Z (TL)",
      costTl: "TL Maliyet",
      valueTl: "TL Değer",
      rateAt: "{date} Kuru {rate} ₺",
      noQuote: "Fiyat Yok",
      totals: "Toplam",
      totalValue: "Toplam Değer",
      sectorTitle: "Sektör Ağırlığı",
      sectorHint: "Güncel dolar değerine göre.",
      otherSector: "Diğer",
      todayRate: "Bugünkü kur: 1 USD = {rate} ₺ ({date} bülteni, TCMB döviz alış).",
      fxMissing: "Kur alınamadı; TL sütunları şu an boş.",
      staleNote: "Fiyatlar güncel olmayabilir; kâr/zarar son alınan fiyatla hesaplandı.",
      exportToTax: "Vergi Hesaplayıcıya Aktar",
      /** Kapaktaki ikincil eylemlerin menüsü (25 Ekim, HeroMoreActions). */
      moreActions: "Diğer",
      exportHint: "Pozisyonların alış olarak vergi hesaplayıcısına geçer; hiçbir şey sunucuya gönderilmez.",
      notAdvice: "Yatırım tavsiyesi değildir.",
      /* Kahramandaki dağılım halkası ve toplam şeridinin kaynak çubuğu. */
      pricedAllocation: "Fiyatı Bilinen Hisseler",
      allocationTitle: "Dağılım",
      positionsUnit: "Pozisyon",
      allocationEmpty: "İlk pozisyonunu eklediğinde dağılım burada çizilir.",
      weight: "Ağırlık",
      sourceTitle: "Lira K/Z'nin Kaynağı",
      fromStock: "Hisseden",
      fromFx: "Kurdan",
      /* Getiri bölümü ve pozisyon listesi (2 Ekim yeniden düzeni). */
      returnsTitle: "Getiri",
      usdBasis: "Dolar Bazında",
      tlBasis: "Lira Bazında",
      breakdownTitle: "Lira Getirin Nereden Geldi",
      fromStockHint: "Dolar kârının bugünkü kurla karşılığı",
      fromFxHint: "Doların alıştan bu yana değer kazanması",
      tlTotal: "Lira Getirisi",
      fxStoryUp:
        "Pozisyonlarını aldığın günlerde dolar ortalama {buy} idi, bugün {today}; kur {chg} yükseldi. Lira getirinin dolar getirisinden {gap} puan yüksek olmasının sebebi bu.",
      fxStoryDown:
        "Pozisyonlarını aldığın günlerde dolar ortalama {buy} idi, bugün {today}; kur {chg} düştü. Lira getirinin dolar getirisinden {gap} puan düşük olmasının sebebi bu.",
      fxStoryFlat: "Pozisyonlarını aldığın günlerin kuru bugünkünden farksız; lira ve dolar getirisi aynı yerde.",
      usdReturn: "Dolar Getirisi",
      tlReturn: "Lira Getirisi",
      costShort: "Maliyet",
      buyRateShort: "Alış Kuru",
      fxPart: "Kur Katkısı",
      /* Elle sıralama (2 Ekim). */
      sortBy: "Sırala",
      sortLargest: "En Büyük",
      sortDay: "Günlük",
      sortPnl: "Toplam K/Z",
      sortDefault: "En Büyük Pozisyon Üstte",
      sortManual: "Senin Sıran",
      sortEdit: "Sırayı Düzenle",
      sortDone: "Bitti",
      sortReset: "En Büyük Üstte",
      sortHint: "Okları kullanarak pozisyonları istediğin sıraya koy.",
      moveUp: "{symbol} pozisyonunu yukarı taşı",
      moveDown: "{symbol} pozisyonunu aşağı taşı",
      sortFailed: "Sıra kaydedilemedi; biraz sonra yeniden dene.",
      /* Yeni ekleme akışı (28 Eylül): sembol arama, fiyat önerisi, düzenleme,
         geri alma ve ekstreden içe aktarma. */
      emptyAddTitle: "İlk Pozisyonunu Ekle",
      emptyAddBody: "Hisseyi ara, adedi yaz; son bir yıl içindeki bir gün için kapanış fiyatını önerelim.",
      emptyImportTitle: "PDF'ten İçe Aktar",
      emptyImportBody: "Midas ya da Interactive Brokers ekstreni seç; işlemler cihazında okunur.",
      importAction: "PDF'ten İçe Aktar",
      edit: "Düzenle",
      editAria: "{symbol} pozisyonunu düzenle",
      openStock: "Hisse Sayfası",
      undo: "Geri Al",
      toastAdded: "{symbol} portföye eklendi.",
      toastAddedBeforeSale: "{symbol} kaydedildi. Bu alış kayıtlı bir satışından eski; o satışın kârı değişmedi. Güncellemek için satışı geri alıp yeniden gir.",
      unpricedNote: "Fiyatı bulunamadığı için toplamlara girmeyen: {symbols} (maliyeti {cost}). Sembol yanlışsa pozisyonu düzelt.",
      toastUpdated: "{symbol} güncellendi.",
      toastRemoved: "{symbol} silindi.",
      toastRestored: "{symbol} geri geldi.",
      toastImportedBeforeSale: "{n} satır eklendi. Bazıları kayıtlı bir satışından eski; o satışların kârı değişmedi. Güncellemek için satışı geri alıp yeniden gir.",
      toastImported: "{n} satır portföye eklendi.",
      toastImportUndone: "Aktarım geri alındı.",
      toastFailed: "İşlem tamamlanamadı; biraz sonra yeniden dene.",
      dismiss: "Kapat",
      composer: {
        addTitle: "Pozisyon Ekle",
        editTitle: "Pozisyonu Düzenle",
        close: "Kapat",
        symbolLabel: "Hisse",
        symbolPlaceholder: "Ad ya da sembol, örn. Apple veya AAPL",
        searching: "Aranıyor",
        noResults: "Sonuç bulunamadı.",
        searchError: "Arama şu an yanıt vermiyor.",
        useTyped: "{symbol} Sembolünü Kullan",
        change: "Değiştir",
        quantityLabel: "Adet",
        quantityPlaceholder: "örn. 10 ya da 0,5",
        priceModeLabel: "Fiyatı Nasıl Gireceksin",
        perShare: "Hisse Başı",
        total: "Toplam Tutar",
        priceLabel: "Alış Fiyatı (USD)",
        totalLabel: "Ödediğin Toplam (USD)",
        dateLabel: "Alış Tarihi",
        suggestLoading: "O günün fiyatına bakılıyor",
        splitSince: "Hisse {date} günü bölündü ({ratio}). Adet ve fiyatı bölünme sonrasına göre yaz.",
        closedDay: "Bu gün ABD borsası kapalıydı. İşlem gününü kontrol et.",
        suggestClose: "{date} Kapanışı",
        suggestPrevious: "{date} Kapanışı, Son İşlem Günü",
        suggestLast: "Son Fiyat",
        suggestUse: "Kullan",
        suggestNone: "Bu gün için kapanış fiyatı yok; fiyatı kendin yaz.",
        perShareIs: "Hisse Başı {price}",
        summaryCost: "Maliyet",
        summaryFx: "{date} Kuru {rate} ₺",
        summaryFxMissing: "Alış günü kuru alınamadı; TL maliyet tabloda boş kalır.",
        noteToggle: "Not Ekle",
        noteLabel: "Not",
        notePlaceholder: "İsteğe bağlı, örn. aracı kurum",
        submitAdd: "Portföye Ekle",
        submitEdit: "Değişiklikleri Kaydet",
        saving: "Kaydediliyor",
        cancel: "Vazgeç",
        readAs: "{value} olarak okundu",
        errSymbol: "Bir hisse seç ya da sembolü yaz.",
        errSymbolFormat: "Sembol yalnızca harf, nokta ve tire taşıyabilir.",
        errQuantity: "Sıfırdan büyük bir adet yaz.",
        errPrice: "Sıfırdan büyük bir tutar yaz.",
        errQuantityMax: "Bu adet çok büyük; en fazla 1 milyar yazılabilir.",
        errPriceMax: "Hisse başı fiyat çok büyük; en fazla 10 milyon $ yazılabilir.",
        errDate: "{min} ile bugün arasında bir tarih seç.",
      },
      importer: {
        title: "PDF'ten İçe Aktar",
        close: "Kapat",
        dropTitle: "Ekstreni Buraya Bırak",
        dropBody: "Birden fazla aylık ekstre birlikte seçilebilir.",
        choose: "Dosya Seç",
        privacy: "Dosyan cihazında okunur, sunucuya gönderilmez.",
        supportedTitle: "Desteklenen Ekstreler",
        supportedMidas: "Midas: aylık Hesap Ekstresi (PDF). Uygulamada Profil, Belgeler, Ekstreler.",
        supportedIbkr: "Interactive Brokers: Activity Statement (PDF ya da CSV).",
        reading: "{file} okunuyor",
        readingPage: "Sayfa {page}/{pages}",
        passwordTitle: "Bu PDF Şifreli",
        passwordBody: "Ekstrenin şifresini yaz; şifre de cihazından çıkmaz.",
        passwordWrong: "Şifre tutmadı; yeniden dene.",
        passwordLabel: "PDF Şifresi",
        unlock: "Aç",
        errorTitle: "Ekstre Okunamadı",
        errorType: "Yalnızca PDF ya da CSV dosyası okunabiliyor.",
        errorSize: "Dosya {mb} MB sınırını aşıyor.",
        errorBody: "Bu dosyada okunabilir işlem satırı bulunamadı. Taranmış, yani resim olarak kaydedilmiş PDF'ler okunamıyor.",
        errorUnknown: "Aracı kurum tanınmadı ve hiçbir işlem güvenle okunamadı.",
        errorNoTrades: "Ekstre okundu ama içinde hisse alış ya da satışı yok.",
        another: "Başka Dosya Seç",
        reviewTitle: "Bulunan İşlemler",
        brokerMidas: "Midas",
        brokerIbkr: "Interactive Brokers",
        brokerOwn: "Açılış Zili Dökümü",
        brokerUnknown: "Tanınmayan Biçim",
        unknownHint: "Biçim tanınmadı; satırlar tahminle okundu ve hiçbiri seçili gelmedi. Her satırı kaynağıyla karşılaştırıp kendin seç.",
        tradesCount: "{n} İşlem",
        tradesCountOne: "{n} İşlem",
        selectedCount: "{n} Seçili",
        selectAll: "Tümünü Seç",
        colSymbol: "Sembol",
        colDate: "Tarih",
        colSide: "Yön",
        colQuantity: "Adet",
        colPrice: "Fiyat (USD)",
        sideBuy: "Alış",
        sideSell: "Satış",
        includeRow: "{symbol}, {date}, {side} işlemini dahil et",
        flagHint: "İşaretli satırlar seçili gelmez; kaynağını kontrol edip kendin seçebilirsin.",
        flags: {
          noDate: "Tarih Okunamadı",
          currency: "USD Değil",
          amountMismatch: "Tutar Tutmuyor",
          symbolOdd: "Sembol Şüpheli",
          dateRange: "Tarih Aralık Dışı",
          unverified: "Doğrulanamadı",
          noCommission: "Komisyon Yok",
          noWithholding: "Stopaj Yok",
        },
        positionsTitle: "Eklenecek Pozisyonlar",
        modeLabel: "Satır Düzeni",
        modeLots: "Alış Başına",
        modeSymbol: "Sembol Başına",
        statusNew: "Yeni",
        statusConflict: "Portföyde Var",
        statusClosed: "Kapanmış",
        statusIncomplete: "Eksik Geçmiş",
        statusDuplicate: "Zaten Ekli",
        lots: "{n} Satır",
        avgCost: "Ortalama {price}",
        closedNote: "Tamamı satılmış; eklenmeyecek.",
        incompleteNote: "Satışlar ekstredeki alışlardan {qty} adet fazla. Önceki ekstreler olmadan kalan bilinemiyor; eklenmeyecek.",
        /* Hisse bölünmesi (24 Aralık) — ekstre işlem gününün adedini yazar. */
        splitNote: "{splits} bölünmeye göre düzeltildi.",
        reverseSplitNote: "{splits} birleşmeye göre düzeltildi.",
        splitChecking: "Hisse bölünmeleri kontrol ediliyor",
        splitFailedTitle: "Bölünmeler Kontrol Edilemedi",
        splitFailedBody: "Bölünme kaydı şu an alınamıyor. Alışından sonra bölünen bir hissenin ekstredeki adedi ve fiyatı bugünküyle tutmaz. Yeniden dene ya da ekstredeki rakamlarla eklemeyi kendin seç.",
        splitRetry: "Yeniden Dene",
        splitAllow: "Kontrol Edilmeden Ekle",
        statusUnverified: "Bölünme Bilinmiyor",
        splitPrivacy: "Bölünmeleri bulmak için sunucuya yalnız hisse sembolleri ve en eski işlem günü gider.",
        duplicateNote: "{n} satır portföyünde birebir var; atlandı.",
        conflictQuestion: "Portföyünde {symbol} zaten var. Yeni alışlar yanına eklensin mi?",
        merge: "Birleştir",
        skip: "Atla",
        mergeAll: "Hepsini Birleştir",
        skipAll: "Hepsini Atla",
        conflictsPending: "{n} sembol için karar bekleniyor.",
        nothingToAdd: "Eklenecek açık pozisyon yok.",
        apply: "{n} Satırı Portföye Ekle",
        applying: "Ekleniyor",
        limit: "Bu aktarımla portföy {max} satır sınırını aşıyor; Sembol Başına düzenini dene ya da daha az satır seç.",
        methodTitle: "Hesap Yöntemi",
        method: "Her işlem önce bugünkü adede çevrilir: hisse sonradan bölündüyse adet çarpılır, fiyat bölünür, tutar değişmez. Satışlar ilk giren ilk çıkar (FIFO) yöntemiyle en eski alıştan düşülür. Kalan her alış kendi tarihi ve fiyatıyla ayrı satır olur; TL maliyet o günün kuruyla hesaplanır. Ortalama maliyet, kalan alışların adet ağırlıklı ortalamasıdır. Komisyon maliyete eklenmez.",
        methodSymbol: "Sembol Başına düzeninde tarih en eski kalan alışın günüdür ve TL maliyet yalnızca o günün kuruyla hesaplanır.",
        methodScope: "Ekstre bütün geçmişini kapsamıyorsa satış yanlış alıştan düşebilir; bütün aylık ekstreleri birlikte seç.",
        back: "Geri",
      },
    },
  },
  /* Bilanço analizinin ekleri ("30 Saniyede", segment ve KPI verisi) ve
     Haftalık Bilanço Takvimi. Ayrı ad alanı: iki özellik de sonradan geldi
     ve `analysis` ile `earnings` zaten yüzlerce anahtar taşıyor. */
  earningsExtra: {
    summaryTitle: "Bilanço Özeti",
    summaryMeta: "30 Saniyede",
    /* Liste kartındaki tek satırlık ipucunun künyesi. */
    teaserLabel: "30 Saniyede",
    dataTitle: "Segment ve KPI Verisi",
    segmentsTitle: "Segment Gelirleri",
    kpisTitle: "Şirkete Özgü Ölçüler",
    segmentsHeading: "Gelirin Segmentlere Dağılımı",
    kpisHeading: "Öne Çıkan Ölçüler",
    share: "Pay",
    yearly: "Yıllık",
    sourceLabel: "Kaynak",
    /* Künye cümleleri — paragraf, Title Case değil. */
    segmentBasis: "Paylar segment toplamı üzerinden hesaplandı: {total}.",
    segmentGap:
      "Segment toplamı konsolide gelirden ({revenue}) farklı; şirketin eliminasyon ve diğer satırları bu tabloda yok.",
    kpiNote:
      "Ölçüler yalnızca şirketin kendi belgelerinden alınır; her birinin yanında hangi belge olduğu yazılı.",
    sources: {
      "press-release": "Basın Bülteni",
      "shareholder-letter": "Hissedar Mektubu",
      "10-Q": "10-Q",
      "10-K": "10-K",
      "8-K": "8-K",
    },
    week: {
      eyebrow: "Bilanço Haftası",
      title: "Haftalık Bilanço Takvimi",
      /* PageHeader açıklaması — cümle. */
      description:
        "Gelecek haftanın kayda değer bilançoları, gün gün ve Türkiye saatiyle: açılış öncesi ve kapanış sonrası.",
      metaTitle: "Haftalık Bilanço Takvimi · {range}",
      metaDescription:
        "{range} haftasında bilanço açıklayacak kayda değer şirketler, gün gün, açılış öncesi ve kapanış sonrası.",
      boardTitle: "Açıklayacak Şirketler",
      prevWeek: "Önceki Hafta",
      nextWeek: "Sonraki Hafta",
      thisWeek: "Bu Hafta",
      navLabel: "Hafta seçimi",
      beforeOpen: "Açılış Öncesi",
      afterClose: "Kapanış Sonrası",
      otherTime: "Saati Belirsiz",
      marketClosed: "Borsa Kapalı",
      emptyDay: "Kayda değer bilanço yok",
      empty: "Bu hafta için kayda değer bilanço bulunamadı",
      emptyHint:
        "Takvim sağlayıcıdan her gün tazeleniyor; uzak haftalar henüz boş olabilir.",
      countCompanies: "{count} Şirket",
      countOf: "Takvimdeki {total} şirketin {count} tanesi gösteriliyor.",
      statCompanies: "Şirket",
      statBeforeOpen: "Açılış Öncesi",
      statAfterClose: "Kapanış Sonrası",
      statBusiest: "En Yoğun Gün",
      imagesTitle: "Paylaşım Görselleri",
      imageLandscape: "Yatay · 1200×630",
      imagePortrait: "Dikey · 1080×1350",
      download: "Görseli İndir",
      /* Kahramandaki indirme düğmeleri — hangi biçim olduğu düğmenin adında. */
      downloadLandscape: "Yatay Görsel",
      downloadPortrait: "Dikey Görsel",
      /* Kahramandaki yoğunluk grafiğinin başlığı. */
      pulseTitle: "Günlere Göre",
      shareTitle: "Bu Haftayı Paylaş",
      landscapeAlt: "{range} haftasının bilanço takvimi, yatay paylaşım görseli",
      portraitAlt: "{range} haftasının bilanço takvimi, dikey paylaşım görseli",
      /* Künye paragrafları — cümle. */
      noteTimes:
        "Saatler yaklaşık: sağlayıcı dakika değil yalnızca pencereyi veriyor. Açılış öncesi bilançolar çoğunlukla ana seanstan bir buçuk saat önce, kapanış sonrası bilançolar kapanış zilinden hemen sonra açıklanıyor.",
      noteSelection:
        "Seçim: S&P 500, Nasdaq-100 ve Dow üyeleri, 10 milyar doların üzerindeki şirketler ve takip listemizdeki adlar; en fazla {max} şirket, büyükten küçüğe.",
      openCalendar: "Takvimin Tamamı",
      /* Takvim sekmesindeki bağlantı. */
      calendarLink: "Haftalık Takvim Görseli",
      ogFooter: "Saatler Türkiye Saatiyle, Yaklaşık",
      ogMore: "+{count}",
    },
  },

  /* Haftalık sekme (29 Eylül) — /bilancolar/hafta: En Çok Beklenenler
     ızgarası ve haftanın tam takvimi. Görsel ve eski sayfanın metinleri
     `earningsExtra.week`te kalıyor. */
  earningsWeek: {
    weekTotal: "Tüm Şirketler",
    weekSessions: "Seansa Göre Filtrele",
    weekSelectionOne: "Paylaşım Seçkisi · 1 Şirket",
    weekSelection: "Paylaşım Seçkisi · {count} Şirket",
    weekDayList: "{date} için tam listeyi aç",
    weekOther: "Diğer Saatler",
    tab: "Haftalık",
    /* PageHeader açıklaması — cümle. */
    description:
      "Pazartesiden cumaya bir hafta: en büyük bilançolar tek bakışta, altında gün gün tam takvim. Saatler Türkiye saatiyle.",
    anticipatedTitle: "En Çok Beklenenler",
    anticipatedMeta: "Piyasa Değerine Göre",
    scheduleTitle: "Haftanın Takvimi",
    colCompany: "Şirket",
    colTime: "Saat",
    colEps: "EPS Beklentisi",
    colEpsActual: "Gerçekleşen EPS",
    colRevenue: "Gelir Beklentisi",
    colCap: "Piyasa Değeri",
    colAnalysis: "Analiz",
    epsShort: "EPS",
    revenueShort: "Gelir",
    capShort: "Değer",
    actualShort: "Gerçekleşen",
    beat: "Beklentiyi Aştı",
    miss: "Beklentinin Altında",
    inline: "Beklentiye Eşit",
    pending: "Bekleniyor",
    analysis: "Analiz",
    /* Şeridin "+N" katlaması (18 Ekim) — künye, Title Case. */
    moreTiles: "{count} Şirket Daha",
    lessTiles: "Daha Az",
    /* "Diğer N Şirket" açılırı (21 Aralık 2026) — künye, Title Case. */
    otherCompaniesOne: "Diğer {count} Şirket",
    otherCompaniesMany: "Diğer {count} Şirket",
    /* Boş ve hata durumları — başlık Title Case, gövde cümle. */
    dayEmpty: "Bu gün takvimde bilanço yok.",
    errorTitle: "Takvim Alınamadı",
    errorHint: "Bilanço takvimi şu an okunamıyor; bu bir boş hafta değil. Birazdan yeniden dene.",
    /* Künye paragrafları — cümle. */
    noteCriterion:
      "Sıralama ölçütü piyasa değeri. Duyarlılık ya da ilgi puanı kullanmıyoruz: elimizde dürüstçe ölçebildiğimiz bir tane yok.",
    noteTiers:
      "Büyük karo 500 milyar doların, orta karo 100 milyar doların üzerindeki şirketler; karonun altındaki çizgi haftanın en büyüğüne göre uzunluk. Kalabalık bir şeritte en büyükler görünür, kalanlar şeridin altındaki “+N” katlamasında.",
    noteSchedule:
      "Her gün piyasa değeri 1 milyar doların üzerindeki şirketler adıyla listeleniyor, en fazla {max}; kalanlar günün altındaki açılır listede.",
    noteSurprise: "Gerçekleşen EPS'nin yanındaki yüzde, beklentiden sapma.",
  },

  /* Ünlü yatırımcılar (28 Eylül) — /yatirimcilar, detay ve hisse paneli. */
  /* Şirket kartı — logo ve karoların üstünde açılan ortak okuma
     (components/ui/CompanyCard.tsx). Künyeler Title Case: cümle değiller. */
  companyCard: {
    adsUnit: "1 ADS = {n} Yerel Hisse",
    usdPrice: "Fiyat ($)",
    previousClose: "Önceki Kapanış",
    sector: "Sektör",
    marketCap: "Piyasa Değeri",
    price: "Fiyat",
    session: "Seans İçi",
    sessionClose: "Seans Kapanışı",
    preMarket: "Açılış Öncesi",
    afterHours: "Kapanış Sonrası",
    lastClose: "Son Kapanış",
    portfolioShare: "Portföydeki Pay",
    quarterMove: "Bu Çeyrek",
    dayRange: "Gün İçi Aralık",
    /* Aralığın uçları ve fiyatın bölgesi (21 Aralık 2026) — gerekçe lib/day-range.ts. */
    rangeLow: "En Düşük",
    rangeHigh: "En Yüksek",
    rangeZone: {
      atHigh: "Günün Zirvesinde",
      nearHigh: "Günün Zirvesine Yakın",
      middle: "Günün Ortasında",
      nearLow: "Günün Dibine Yakın",
      atLow: "Günün Dibinde",
    },
  },
  ark: {
    title: "ARK'ın Son İşlemleri",
    meta: "ETF Dosyaları · Günlük",
    buys: "Alımlar",
    sells: "Satışlar",
    dayMeta: "{from} ile {to} Dosyaları Arası",
    opened: "Yeni Pozisyon",
    closed: "Pozisyonu Kapattı",
    shares: "{count} Adet",
    sharesOne: "{count} Adet",
    empty: "Bu tarafta işlem yok.",
    first: "ARK dosyaları {date} tarihinden beri kaydediliyor; ilk karşılaştırma bir sonraki işlem gününün dosyasıyla gelecek.",
    earlierTitle: "Önceki Günler",
    dayCounts: "{buys} Alış · {sells} Satış",
    noTrades: "İşlem Yok",
    note:
      "ARK altı aktif ETF'sinin (ARKK, ARKW, ARKQ, ARKG, ARKF, ARKX) elindeki hisseleri her gün yayımlıyor; iki günün dosyası arasındaki fark bir önceki işlem günündeki alım ve satımları gösterir. ETF'ye para girip çıktığında bütün pozisyonlar aynı oranda büyüyüp küçüldüğü için bu ortak oran ayıklanıyor; kalan sapma işlem sayılıyor.",
    noteValue: "Tutar, dosyadaki kapanış fiyatıyla yaklaşık hesaplanır. Nakit fonu ve sembolü olmayan satırlar gösterilmez.",
  },
  investors: {
    eyebrow: "Ünlü Yatırımcılar",
    title: "Ünlü Yatırımcılar",
    subtitle: "Buffett'tan Pelosi'ye ünlü yatırımcıların bildirdiği portföyler ve bu çeyrekte neyi alıp sattıkları.",
    lagNote: "13F çeyrek bitiminden 45 gün sonraya kadar verilebilir: buradaki portföyler {date} günündeki durumu anlatıyor, bugünü değil.",
    periodLabel: "Dönem",
    quarter: "{q}. Çeyrek {year}",
    asOf: "{date} İtibarıyla",
    filedOn: "{date} Bildirildi",
    moversTitle: "Hisse Hisse Alanlar ve Satanlar",
    moversMeta: "{period} · {count} Yatırımcı",
    moversSellers: "Satanlar",
    moversBuyers: "Alanlar",
    moversOpened: "Yeni Aldı",
    moversAria: "{ticker}: {buy} yatırımcı aldı, {sell} yatırımcı sattı.",
    moversWhoBuy: "Alanlar: {names}.",
    moversWhoSell: "Satanlar: {names}.",
    moversEmpty: "Bu çeyrekte iki ya da daha çok yatırımcının aynı yöne gittiği bir hisse yok.",
    moversNote: "Her yüz bir yatırımcı: yeşil hat bu çeyrek hisseyi yeni alan ya da artıran, kırmızı hat azaltan ya da tamamen satan yatırımcılar; hattın koyu parçası yeni alım ve tamamen satış. Kartlar net farka göre sıralı, çubuklar bütün kartlarda aynı ölçekte. Yalnızca bu çeyreği bildirmiş yatırımcılar sayılıyor ve en az iki yatırımcının aynı yöne gittiği hisseler listede; ölçü dolar değil kişi sayısı.",
    cardsTitle: "Yatırımcılar",
    portfolioValue: "Hisse Portföyü",
    positions: "{count} Pozisyon",
    positionsOne: "{count} Pozisyon",
    positionsLabel: "Pozisyon",
    topHoldings: "En Büyük Pozisyonlar",
    moveNew: "Yeni",
    moveIncreased: "Artırdı",
    moveDecreased: "Azalttı",
    moveSoldOut: "Tamamen Sattı",
    moveUnchanged: "Aynı",
    moveFirst: "İlk Bildirim",
    fundClosed: "Fon Kapandı",
    closedNote: "{firm}, {date} itibarıyla SEC kaydını kapattı. Son bildirim {quarter} dönemine ait; aşağıdaki hareketler o dönemi anlatıyor, bugünü değil.",
    closedNoteUndated: "{firm} SEC kaydını kapattı. Son bildirim {quarter} dönemine ait; aşağıdaki hareketler o dönemi anlatıyor, bugünü değil.",
    lastQuarterTitle: "Son Bildirimde Ne Yaptı",
    congressBadge: "Kongre Bildirimi",
    recentTrades: "Son İşlemler",
    buys: "{count} Alış",
    buysOne: "{count} Alış",
    sells: "{count} Satış",
    sellsOne: "{count} Satış",
    txBuy: "Alış",
    txSell: "Satış",
    txPartial: "Kısmi Satış",
    txExchange: "Değişim",
    ownerSpouse: "Eşi",
    ownerJoint: "Ortak",
    ownerChild: "Çocuğu",
    ownerSelf: "Kendisi",
    amountUnknown: "Tutar Yok",
    amountOver: "{low} Üstü",
    optionShort: "Opsiyon",
    optionCall: "Alım Opsiyonu",
    optionPut: "Satım Opsiyonu",
    detailOptions: "{contracts} Kontrat {right} · Kullanım {strike} · Vade {expiry}",
    detailExercise: "{contracts} Kontrat {right} Kullanıldı · {shares} Hisse · Kullanım {strike}",
    detailBuyShares: "{shares} Hisse Alındı",
    detailSellShares: "{shares} Hisse Satıldı",
    detailOriginal: "Bildirimin Açıklaması",
    back: "Tüm Yatırımcılar",
    stripFiled: "Bildirim",
    stripOptions: "Opsiyonlar · Dayanak",
    stripSource: "Kaynak",
    sourceSec: "SEC Dosyası",
    sourcePdf: "Bildirim PDF",
    share: "Pay",
    didTitle: "Bu Çeyrek Ne Yaptı",
    didMeta: "{prev} ile {cur} Arası",
    didEmpty: "Bu grupta pozisyon yok.",
    didFirst: "Önceki dönemin bildirimi olmadığı için alım ve satım hesaplanamıyor.",
    more: "+{count} Daha",
    tableTitle: "Tüm Pozisyonlar",
    colRank: "Sıra",
    colCompany: "Şirket",
    colShares: "Adet",
    colValue: "Değer",
    colWeight: "Ağırlık",
    colChange: "Değişim",
    tableRest: "Kalan {count} Pozisyonu Göster",
    /* "{ratio}'e" eki sayıya göre değişiyor ("10'a", "2'ye"); oran iki
       nokta ile yazılıyor, ek gerekmiyor. Ters bölünme ayrı kalıp. */
    splitNote: "{ratio}:1 Bölünmeye Göre",
    reverseSplitNote: "1:{ratio} Ters Bölünmeye Göre",
    optionsTitle: "Opsiyonlar",
    optionsNote: "Opsiyon satırındaki değer ödenen prim değil, opsiyonun kapsadığı dayanak hisselerin çeyrek sonu değeridir. Bu satırlar hisse portföyüne ve ağırlıklara katılmaz.",
    colType: "Tür",
    colUnderlying: "Dayanak Değer",
    historyTitle: "Son Çeyrekler",
    historyNote: "Her çubuk o çeyreğin sonundaki hisse portföyü; opsiyonlar dahil değil.",
    note13f: "13F yalnızca ABD'de işlem gören uzun pozisyonları ve opsiyonları gösterir; açığa satışlar, nakit ve yurt dışı hisseler görünmez. Bildirim çeyrek bitiminden 45 gün sonraya kadar gecikebilir.",
    noteMoves: "Alım ve satım iki ardışık bildirimin HİSSE ADEDİ farkından hesaplanıyor; fiyat değişimi alım sayılmıyor. Hisse bölünmesi adetlerden ayıklanıyor.",
    noteScaled: "Bu yönetici değerleri bin dolar olarak bildirdi; ekranda dolara çevrildi.",
    noteAmend: "Bu dönem sonradan verilen {count} düzeltme dosyasıyla birlikte okunuyor.",
    noteTickers: "Sembolü bulunamayan pozisyonlar (tahvil, yurt dışı hisse, kapanmış şirket) bildirimdeki adıyla yazılıyor.",
    congressNote: "Kongre üyeleri ve eşleri 1.000 doları aşan hisse işlemlerini 45 gün içinde bildirmek zorunda. Tutar yalnızca aralık olarak bildiriliyor; işlemin gerçek büyüklüğü bilinmiyor.",
    congressOwnerNote: "\"Eşi\" satırları Paul Pelosi adına bildirilen işlemler.",
    disclaimerTitle: "Yatırım Tavsiyesi Değildir",
    disclaimer: "Bu ekran kamuya açık bildirimleri gösterir. Bu yatırımcıların işlemlerini taklit etmek bir öneri değildir; veriler haftalar hatta aylar gecikmelidir ve pozisyonun tamamını göstermez.",
    photoCredit: "Fotoğraf",
    photoCropped: "Kırpıldı",
    publicDomain: "Kamu Malı",
    tradesTitle: "İşlem Listesi",
    byTickerTitle: "Hisse Bazında",
    byTickerHint: "Her satır bir şirket; çubuk bildirilen işlem sayısı.",
    colDate: "İşlem Tarihi",
    colAsset: "Varlık",
    colAmount: "Tutar Aralığı",
    colOwner: "Sahip",
    colDetail: "Ayrıntı",
    colNotified: "Bildirim",
    stripTrades: "İşlem",
    stripBuys: "Alış",
    stripSells: "Satış",
    stripLastFiled: "Son Bildirim",
    panelTitle: "Ünlü Yatırımcılar",
    panelWeight: "Portföyde {weight}",
    panelExited: "Son Dönemde Tamamen Sattı",
    panelCongress: "Kongre İşlemleri",
    panelAll: "Tümünü Gör",
    emptyTitle: "Henüz Veri Yok",
    emptyHint: "Bildirimler günlük senkronla çekiliyor; ilk senkrondan sonra burada görünecek.",
    /* Dizin kart ızgarası ve detay kartları (25 Ekim). */
    leanUp: "Net Alıcı",
    leanDown: "Net Satıcı",
    leanFlat: "Dengede",
    leanAria: "Bu çeyrek {lean}: {buy} alım yönünde, {sell} satış yönünde pozisyon hareketi.",
    shareLabel: "Sermayedeki Payı",
    capitalLabel: "Takip Edilen Sermaye",
    capitalFundsCount: "{count} Fon",
    /* Tekil dallar (6 Kasım, inceleme): EN "1 Other Funds" yazıyordu. TR'de
       sayıdan sonra isim tekil kalır; dal yine ayrı ki iki dil aynı anahtarı okusun. */
    capitalFundsCountOne: "{count} Fon",
    capitalOther: "Diğer {count} Fon",
    capitalOtherOne: "Diğer {count} Fon",
    capitalLeadAria: "{name}: takip edilen sermayenin {share} kadarı, {value}.",
    portfolioLabel: "Portföy",
    capitalStripAria: "Takip edilen sermayenin fonlara göre dağılımı",
    highlightNew: "Yeni Pozisyon Açtı",
    highlightUp: "Adedi {pct} Artırdı",
    highlightDown: "Adedi {pct} Azalttı",
    highlightOut: "Tamamen Sattı",
    highlightLabel: "Çeyreğin En Büyük Hamlesi",
    periodOld: "{quarter} Bildirimi",
    lastTrade: "Son İşlem {date}",
    cardNote: "Pay, en son çeyreği bildirmiş açık fonların hisse portföyü toplamına göre; çubuklar bütün kartlarda aynı ölçekte (%0 ile %100 arası). Kapanan fon, son çeyreği henüz bildirmemiş fon ve Kongre üyesi toplama girmiyor. Kartın tepesindeki şerit ve rozet bu çeyreğin yönü: yeni alınan ve artırılan pozisyon sayısı (alış), azaltılan ve tamamen satılandan (satış) fazlaysa Net Alıcı; yeşil-kırmızı çizgi bu iki sayının oranı. Çeyreğin en büyük hamlesi, el değiştiren hisse adedinin çeyrek sonu değeri en büyük olan hareket; yüzde, pozisyonun hisse ADEDİNDEKİ değişim (fiyat hareketi değil).",
    topRest: "Kalan {count} Pozisyon {weight}",
    topThree: "İlk Üç Pozisyon",
    tableShow: "Tüm Pozisyonlar · {count}",
  },
  /* PORTFÖYDE GÜNLÜK DEĞİŞİM — gerekçe lib/portfolio.ts. Seans adları companyCard'dan. */
  portfolioDay: {
    title: "Günlük",
    excluded: "{n} pozisyonun bu seansa ait fiyatı yok; günlük toplama girmedi.",
    salesUnknown: "Satış kaydın okunamadı; bu seansta satış yaptıysan günlük toplamda yok.",
    soldExcluded: "Bu seansta satılan {symbols} için önceki kapanış yok; o satış günlük toplama girmedi.",
  },
  /* ŞİFRE DEĞİŞTİRME — gerekçe app/actions/auth.ts → changePasswordAction. */
  passwordChange: {
    open: "Şifreyi Değiştir",
    current: "Mevcut Şifre",
    next: "Yeni Şifre",
    confirm: "Yeni Şifre (Tekrar)",
    hint: "En az 8 karakter; kullanıcı adını ya da e-postanı içermesin.",
    submit: "Şifreyi Kaydet",
    saving: "Kaydediliyor…",
    cancel: "Vazgeç",
    saved: "Şifren değişti. Başka cihazlardaki açık oturumlar kapandı; orada yeni şifrenle giriş yapman gerekecek.",
    wrongCurrent: "Mevcut şifre hatalı.",
    sameAsOld: "Yeni şifre eskisiyle aynı olamaz.",
    tooMany: "Çok fazla deneme. Biraz bekleyip tekrar dene.",
    signedOut: "Oturum bulunamadı. Tekrar giriş yap.",
    failed: "Şifre şu an değiştirilemedi; biraz sonra tekrar dene.",
  },
  /* HERKESE AÇIK PROFİL (15 Ekim) — /uye/[kullanici] sayfası ve Ayarlar'daki
     panel. Varsayılan gizli; gerekçe lib/schema.ts → userProfiles. */
  profile: {
    title: "Profil",
    subtitle: "Açılış Zili üyelik profili.",
    joined: "Katılım",
    badgeEarly: "Erken Üye",
    badgeYear: "{n}. Yıl",
    badgeAuthor: "Yazar",
    postsTitle: "Yazılar",
    reportsTitle: "Claude Analizleri",
    reportCount: "{n} Rapor",
    reportsNote: "Raporlar o günün verisiyle Claude tarafından üretilmiş tarihli belgelerdir; yatırım tavsiyesi değildir.",
    postCount: "{n} Yazı",
    postCountOne: "1 Yazı",
    watchlistsTitle: "Takip Listeleri",
    listCount: "{n} Sembol",
    /* EN'de tekil/çoğul ayrışıyor ("1 Symbols" olmaz); anahtar iki dilde de var. */
    listCountOne: "1 Sembol",
    moreSymbols: "+{n}",
    quiet: "Bu profil şimdilik yalnızca künyesini paylaşıyor.",
    watchlistNote: "Takip listesi sahibinin kişisel seçimidir; yatırım tavsiyesi değildir.",
    privateTitle: "Profilin Gizli",
    privateHint: "Bu sayfayı yalnızca sen görüyorsun; profil herkese açılmadan adres dışarıya 404 verir.",
    privateCta: "Profil Ayarlarına Git",
    /* Kanıtlı portföy vitrini — tutar yok, yüzde var (lib/profile-showcase.ts). */
    showcase: {
      title: "Portföy Dağılımı",
      meta: "{n} Sembol",
      metaOne: "1 Sembol",
      since: "Başlangıç",
      returnLabel: "Doğrulanmış Getiri",
      returnHint: "Eldeki pozisyonların kayıtlı alış günlerinden site hesaplar; satılanlar dahil değil.",
      spyLabel: "Aynı Dönemde SPY",
      spyHint: "Aynı aylarda aynı tutar SPY'a yatırılsaydı.",
      weightsTitle: "Ağırlıklar",
      sectorsTitle: "Sektör Dağılımı",
      otherSector: "Diğer",
      note: "Getiri, profil sahibinin kaydettiği alış günlerinden sitenin kendisi tarafından hesaplanır; tutar, adet ve maliyet hiçbir durumda gösterilmez, Başlangıç künyesi en eski alışın yalnızca ayını söyler. Yalnız elde tutulan hisseler sayılır, satılanların sonucu girmez. USD üzerinden, temettü hariç. Yatırım tavsiyesi değildir.",
      spyPartial: "SPY kıyası maliyetin %{pct} kadarını kapsıyor; serinin indiği tarihten eski alışlar kıyasa giremiyor.",
      excluded: "{n} pozisyonun güncel fiyatı alınamadı; ağırlıklar ve getiri onlarsız kuruldu.",
    },
    settings: {
      title: "Herkese Açık Profil",
      hint: "Profilin kapalı başlar ve sen açmadan kimseye görünmez. Açarsan /uye/kullanıcı-adın adresinde yalnızca burada işaretlediğin bloklar yayımlanır.",
      bioLabel: "Tanıtım",
      bioLimit: "En çok {n} karakter.",
      bioPlaceholder: "Kendini bir iki cümleyle anlat; boş da bırakabilirsin.",
      publicLabel: "Profilim Herkese Açık",
      publicHint: "Kullanıcı adın, profil karon, katılım ayın ve tanıtımın görünür.",
      watchlistsLabel: "Takip Listelerim Görünsün",
      watchlistsHint: "Liste adları ve semboller görünür; sembollere yazdığın notlar asla görünmez.",
      portfolioLabel: "Portföy Dağılımım Görünsün",
      portfolioHint: "Yalnızca ağırlık yüzdeleri, getiri oranı ve en eski alışının ay-yıl'ı görünür; tutar, adet, maliyet ve gün bazında tarihler asla görünmez.",
      closedNote: "Profil kapalıyken adresin kimseye açılmaz; işaretlediğin bloklar profili açtığında yayına girer.",
      submit: "Kaydet",
      saving: "Kaydediliyor…",
      saved: "Profil ayarların kaydedildi.",
      failed: "Kaydedilemedi; biraz sonra tekrar dene.",
      unavailable: "Profil şu an kaydedilemiyor; biraz sonra tekrar dene.",
      view: "Profilini Gör",
    },
  },
  /* BİLDİRİM MERKEZİ (15 Ekim) — başlıktaki zil ve /bildirimler. */
  inbox: {
    title: "Bildirimler",
    subtitle: "Alarmların, bilanço hatırlatmaların ve yazılarınla ilgili gelişmeler tek yerde.",
    bell: "Bildirimler",
    bellUnread: "{n} okunmamış bildirim",
    bellUnreadOne: "{n} okunmamış bildirim",
    markAll: "Tümünü Okundu Say",
    emptyTitle: "Henüz Bildirim Yok",
    emptyHint: "Alarm kurduğunda, bilanço hatırlatmasını açtığında ya da yazın onaydan geçtiğinde burada görünür.",
    unavailable: "Bildirimler şu an açılamıyor; biraz sonra tekrar dene.",
    pushHint: "Bu bildirimlerin telefonuna da gelmesi için Ayarlar'da bildirimleri aç.",
    pushLink: "Bildirim Ayarları",
    kinds: {
      alert: "Fiyat Alarmı",
      percent: "Yüzde Alarmı",
      earnings: "Bilanço",
      post_approved: "Yazın",
      post_rejected: "Yazın",
    },
    /* Görsel Tur 5 (28 Kasım): süzgeç rayı, kanal kartı, okunmamış noktası. */
    newDot: "Okunmamış",
    unavailableTitle: "Bildirimler Açılamadı",
    filterLabel: "Bildirimleri türe göre süz",
    filterAll: "Tümü",
    groups: { alerts: "Alarmlar", earnings: "Bilanço", posts: "Yazıların" },
    channelsTitle: "Nereye Gelir",
    channelInbox: "Bu Liste",
    channelInboxOn: "Her Zaman",
    channelPush: "Telefon ve Tarayıcı",
    channelPushOn: "{n} Cihazda Açık",
    channelPushOnOne: "{n} Cihazda Açık",
    channelEmail: "E-posta Alarmı",
    channelOn: "Açık",
    channelOff: "Kapalı",
    channelPending: "Onay Bekliyor",
    channelUnconfirmed: "Adres Onaysız",
    retention: "Burada son 50 bildirim görünür; 90 günden eskisi kendiliğinden silinir.",
    approvedTitle: "Yazın Yayında",
    approvedBody: "\u201C{title}\u201D onaylandı ve toplulukta yayımlandı.",
    rejectedTitle: "Yazın Geri Gönderildi",
    rejectedBody: "\u201C{title}\u201D için moderasyon notu var; düzeltip yeniden gönderebilirsin.",
  },
  /* ZİL RAPORU (15 Ekim; 25 Ekim karne düzeni) — /zil-raporu; gerekçe lib/report-data.ts ve components/report/BellReport.tsx. */
  bellReport: {
    title: "Zil Raporu",
    subtitle: "Açılış Zili'ndeki kaydının özeti; her sayı senin verinden, hiçbiri tahmin değil.",
    memberLine: "{date} tarihinden beri üyesin; bu sürede New York'ta {sessions} seans açılıp kapandı.",
    moodRing: "Zil çalıyor: izlediğin, kurduğun ve yazdığın şeyler aşağıda tek sayfada.",
    moodWait: "Zil uyandı: ilk adım atıldı, eksik kalanları Sıradaki paneli gösteriyor.",
    moodSleep: "Zil uyuyor: henüz liste, alarm ya da portföy yok; Sıradaki panelinden başlayabilirsin.",
    figuresLabel: "Rapor Ölçüleri",
    memberLabel: "Üyelik",
    memberValue: "{n} Gün",
    memberSub: "Başlangıç {date}",
    sessionsLabel: "Geçen Seans",
    sessionsSub: "Haftalık · NYSE Takvimi",
    watchLabel: "Takip",
    watchValue: "{n} Sembol",
    watchSubOne: "Tek Listede",
    watchSub: "{n} Listede",
    returnLabel: "Portföy Getirisi",
    returnSubSpy: "SPY {spy}",
    returnSub: "Maliyete Göre",
    youShort: "Sen",
    alertsLabel: "Çalan Alarm",
    /* Bölünmez boşluk: oran satır sonunda "3 /" ile "5" diye kopmasın. */
    alertsValue: "{hit}\u00a0/\u00a0{total}",
    alertsSub: "Kurulanlardan",
    postsLabel: "Yazı",
    postsSub: "Toplulukta Yayında",
    sessionsNote: "Seans sayısı NYSE tatil takvimiyle hesaplanır; yarım günler seans sayılır. Gün sayısı kayıt gününü de içerir.",
    portfolioTitle: "Portföyün",
    portfolioMeta: "{n} Sembol · Başlangıç {month}",
    portfolioMetaOne: "1 Sembol · Başlangıç {month}",
    yoursLabel: "Senin Getirin",
    spyLabel: "Aynı Aylarda SPY",
    gapAhead: "Aynı aylarda aynı tutarı SPY'a yatırsaydın ulaşacağın getirinin {gap} puan önündesin.",
    gapBehind: "Aynı aylarda aynı tutarı SPY'a yatırsaydın ulaşacağın getirinin {gap} puan gerisindesin.",
    gapLevel: "Aynı aylarda aynı tutarı SPY'a yatırsaydın ulaşacağın getiriyle başa baştasın.",
    noSpy: "SPY kıyası kurulamadı; getiri yalnız kendi alışlarından.",
    extremesTitle: "Uçlar",
    mostGain: "En Çok Kazandıran",
    leastGain: "En Az Kazandıran",
    leastLoss: "En Az Düşen",
    mostLoss: "En Çok Düşen",
    flat: "Yatay Kalan",
    portfolioNote: "Getiri kayıtlı alış günlerinden sitenin kendisi tarafından hesaplanır; USD üzerinden, temettü hariç. Yalnız elinde tuttuğun hisseler sayılır. Tutar, adet ve maliyet gösterilmez; profilindeki vitrinle aynı hesap. Yatırım tavsiyesi değildir.",
    spyPartial: "SPY kıyası maliyetin %{pct} kadarını kapsıyor; serinin indiği tarihten eski alışlar kıyasa giremiyor.",
    excluded: "{n} pozisyonun güncel fiyatı alınamadı; getiri onlarsız kuruldu.",
    toPortfolio: "Portföye Git",
    watchTitle: "Takip Ettiklerin",
    watchMeta: "{n} Sembol · {lists} Liste",
    watchMore: "+{n} Sembol",
    watchHint: "En son eklediğin önde; her sembol kendi sayfasına gider.",
    toWatchlists: "Listelere Git",
    alertsTitle: "Alarmların",
    alertsLine: "Kurduğun {total} alarmdan {hit} tanesi çaldı, {waiting} tanesi bekliyor.",
    alertsLineAll: "Kurduğun {total} alarmın hepsi çaldı.",
    alertsLineNone: "Kurduğun {total} alarmdan henüz hiçbiri çalmadı.",
    alertsNote: "Fiyat hedefleri ve günlük değişim eşikleri birlikte sayılır; her alarm tek seferlik çalar ve durur.",
    toAlerts: "Alarmlara Git",
    postsTitle: "Yazıların",
    postsMeta: "{n} Yazı",
    postsMetaOne: "1 Yazı",
    toPosts: "Tümünü Gör",
    nextTitle: "Sıradaki",
    nextPublic: "Profilin herkese açık; yazıların ve seçtiğin bloklar orada duruyor.",
    nextPrivate: "Profilin şimdilik gizli; açarsan bu kaydın seçtiğin kısmı başkalarına da görünür.",
    toProfile: "Profiline Git",
    stepWatch: "Takip Listesi Kur",
    stepWatchHint: "İzlediğin şirketler raporda logolarıyla görünür.",
    stepAlert: "Alarm Kur",
    stepAlertHint: "Fiyat ya da günlük değişim eşiği; çalanlar burada sayılır.",
    stepPortfolio: "Portföyünü Ekle",
    stepPortfolioHint: "Getirin, aynı günlerde alınmış SPY ile yan yana ölçülür.",
    stepWrite: "Bir Yazı Yaz",
    stepWriteHint: "Toplulukta yayımlanan yazıların burada listelenir.",
    memberValueOne: "{n} Gün",
    watchValueOne: "{n} Sembol",
    watchMetaOneList: "{n} Sembol · 1 Liste",
    alertsLineOneWaiting: "Kurduğun tek alarm henüz çalmadı.",
    alertsLineOneRang: "Kurduğun tek alarm çaldı.",
    privateNote: "Bu rapor yalnız sana görünür ve paylaşım bağlantısı yok; başkalarına açmak istediğin kısmı profilinden seçersin.",
  },
  /* TOPLULUK (15 Ekim) — kullanıcı yazıları: /topluluk, /yazilarim,
     editör. Moderasyon ekranı admin'de ve yalnızca Türkçe (AdminUI kuralı).
     Gerekçe lib/schema.ts → userPosts. */
  community: {
    feed: {
      title: "Topluluk",
      subtitle: "Üyelerin yazdığı, yayından önce okunup onaylanmış piyasa yazıları.",
      listTitle: "Son Yazılar",
      write: "Sen de Yaz",
      emptyTitle: "İlk Yazı Seni Bekliyor",
      emptyHint: "Topluluk akışı henüz boş; ilk yazıyı sen yayımlayabilirsin.",
      note: "Yazılar yazarlarının görüşüdür ve yayından önce yalnızca kurallara uygunluk için okunur; yatırım tavsiyesi değildir.",
      authors: "{n} Yazar",
      howTitle: "Nasıl Yazılır",
      steps: [
        { title: "Şablon Seç", body: "Hazır bir iskeletle başla ya da boş sayfa aç." },
        { title: "Yaz ve Önizle", body: "Metni yaz, görsel blokları ekle; önizleme yanında anında çizilir." },
        { title: "Onaya Gönder", body: "Kurallara uygunluk için okunur, onaydan sonra kullanıcı adınla yayımlanır." },
      ],
      templatesTitle: "Şablonla Başla",
      templatesHint: "Bir iskelet seç; editör örnek bloklarla dolu açılır, köşeli parantezleri doldurman yeter.",
    },
    templates: {
      tez: { label: "Hisse Tezi", hint: "Bir şirketi neden izlediğini anlat: tez, kanıt, riskler." },
      bilanco: { label: "Bilanço Notu", hint: "Açıklanan çeyreği beklentiyle kıyasla." },
      karsilastirma: { label: "İki Hisse Karşılaştırması", hint: "Aynı sektörden iki şirketi yan yana tart." },
      makro: { label: "Makro Okuma", hint: "Bir veri ya da kararın piyasaya yolunu zincirle anlat." },
    },
    post: {
      back: "Topluluğa Dön",
      disclaimer: "Bu yazı {author} imzasıyla yayımlanmıştır ve yazarının görüşüdür; Açılış Zili'nin görüşünü yansıtmaz, yatırım tavsiyesi değildir.",
      report: "Bu Yazıyı Bildir",
    },
    mine: {
      title: "Yazılarım",
      subtitle: "Taslakların, kuyruktakiler ve yayındakiler tek listede.",
      listTitle: "Bütün Yazıların",
      count: "{n} Yazı",
      countOne: "1 Yazı",
      newPost: "Yeni Yazı",
      view: "Yayında Gör",
      emptyTitle: "Henüz Yazın Yok",
      emptyHint: "İlk yazını yaz; onaydan geçince /topluluk'ta kullanıcı adınla yayımlanır.",
      unavailable: "Yazılar Şu An Açılamıyor",
      unavailableHint: "Biraz sonra tekrar dene.",
      rules: "Yazılar yayından önce okunur: yatırım tavsiyesi dili (al, sat, kesin kazanç), reklam ve kaynaksız kesin iddialar geri gönderilir. Yayımlanan yazı profilinde ve toplulukta kullanıcı adınla görünür.",
    },
    status: {
      draft: "Taslak",
      pending: "Kuyrukta",
      published: "Yayında",
      rejected: "Geri Gönderildi",
    },
    editor: {
      titleLabel: "Başlık",
      titlePlaceholder: "Yazının başlığı",
      dekLabel: "Giriş Cümlesi",
      dekPlaceholder: "Yazıyı bir-iki cümleyle tanıt; kartta ve sayfa başında görünür.",
      symbolsLabel: "Semboller",
      symbolsPlaceholder: "NVDA, AMD",
      symbolsHint: "Virgülle ayır, en çok 12; yazı bu hisselerle ilişkilenir.",
      bodyLabel: "Gövde",
      bodyPlaceholder: "Yazını buraya... Görsel anlatım için yukarıdaki blok çiplerini kullan.",
      bodyHint: "En az 200 karakter. Bloklar (::: sayilar, ::: zaman...) metinden çizilir; fotoğraf yüklenmez.",
      blocksLabel: "Görsel Bloklar",
      previewLabel: "Önizleme",
      previewFresh: "Güncel",
      previewStale: "Değişiklik Var",
      previewDrawing: "Çiziliyor…",
      previewFailed: "Çizilemedi",
      previewEmpty: "Gövdeyi yazmaya başlayınca önizleme burada belirir.",
      saveFirst: "Göndermeden önce kaydet.",
      publishedEditNote: "Bu yazı yayında: kaydettiğin değişiklik yayından kalkar ve yeniden onaya girer.",
      save: "Kaydet",
      saving: "Kaydediliyor…",
      saved: "Kaydedildi.",
      savedRequeued: "Kaydedildi; yazı yayındaydı, onaydan geçmesi için yeniden kuyruğa alındı.",
      submitReview: "Kuyruğa Gönder",
      withdraw: "Geri Çek",
      delete: "Sil",
      deleteConfirm: "Yazı kalıcı olarak silinecek. Emin misin?",
      viewPublished: "Yayında Gör",
      rejectedNote: "Geri gönderildi:",
      newSubtitle: "Bir şablon seç, yaz ve yanında yayındaki hâlini gör; hazır olunca onaya gönder.",
      editSubtitle: "Değişikliklerini yap, önizlemede kontrol et; kaydedince yazı yeniden onaya girer.",
      backToPosts: "Yazılarım",
      steps: ["Şablon Seç", "Yaz ve Önizle", "Onaya Gönder"],
      stepsLabel: "Yazının Adımları",
      templatesTitle: "Şablonla Başla",
      templatesHint: "Şablon başlığı, girişi ve örnek blokları doldurur; köşeli parantezli yerleri kendi fikrinle değiştir.",
      blank: "Boş Sayfa",
      blankHint: "Kendi kurgunla sıfırdan başla.",
      templateConfirm: "Şablon şu anki metnin yerini alacak. Devam edilsin mi?",
      writeTitle: "Yazı",
      viewWrite: "Yaz",
      viewPreview: "Önizle",
      viewLabel: "Görünüm",
      blocksIdle: "Bir bloğun üstüne gel, ne çizdiğini gör; tıkla, imlecin olduğu yere örneğiyle eklensin.",
      markdownHint: "## Ara Başlık · **kalın** · - madde · $NVDA sembol bağlantısı",
      blockHints: {
        sayilar: "Büyük puntolu rakamlar ve kısa notları.",
        bar: "Değerleri yan yana çubuklarla kıyaslar.",
        pay: "Bir bütünün dilimleri, en çok altı.",
        akis: "Adım adım zincir: neden ve sonuç.",
        oncesi: "Tam iki satır: önce ve sonra.",
        zaman: "Tarihli olaylar dizisi.",
        grafik: "Canlı fiyat grafiği: SEMBOL | ARALIK | başlık.",
        ornek: "Adım adım çözülmüş bir örnek.",
        dikkat: "Okuyucuyu uyaran kutu.",
        ozet: "Bölümün ya da yazının dersi.",
        tanim: "Bir terim ve tanımı.",
      } as Record<string, string>,
      checklistTitle: "Göndermeden Önce",
      checkTitle: "Başlık yazıldı",
      checkDek: "Giriş cümlesi yazıldı",
      checkBody: "Gövde en az 200 karakter ({n}/200)",
      checkBrackets: "Şablondaki köşeli parantezler dolduruldu",
      checkBlock: "En az bir görsel blok var (önerilir)",
      previewHint: "Okuyucunun göreceği hâl; grafikler yayında canlı çizilir.",
      previewUntitled: "Başlıksız Yazı",
      errors: {
        auth: "Oturumun kapanmış; tekrar giriş yap.",
        input: "Eksik ya da sınır dışı alan var; işaretli kutuyu kontrol et.",
        limit: "En fazla 50 yazın olabilir; eskilerden birini sil.",
        unavailable: "Şu an kaydedilemedi; biraz sonra tekrar dene.",
        notFound: "Yazı bulunamadı.",
        conflict: "Yazının durumu bu arada değişti (moderasyon karar vermiş olabilir); güncel durumu kontrol edip yeniden kaydet.",
      },
      /* Eylem şeridi (25 Ekim, PostEditor): bölge adı ve durum yuvası. */
      actionsLabel: "Yazı Eylemleri",
      statusUnsaved: "Kaydedilmemiş Değişiklik",
      statusClean: "Değişiklik Yok",
      statusNew: "Henüz Kaydedilmedi",
    },
  },
  /* HİSSE TARAYICI (15 Ekim) — /tarama; symbol_metrics üstüne süzgeçli dizin.
     "screening" ad alanı Hisse Seçimi'nin (/hisse-secimi), karıştırma. */
  screener: {
    title: "Hisse Tarayıcı",
    subtitle: "Endeks üyelerini temel ölçülerle süz ve sırala: F/K, gelir büyümesi, net marj, özkaynak kârlılığı, borçluluk.",
    allSectors: "Tüm Sektörler",
    presetAll: "Süzgeçsiz",
    presets: {
      deger: "Değer",
      buyume: "Büyüme",
      karlilik: "Kârlılık",
      saglam: "Sağlam Bilanço",
    },
    /* Ölçüt çipte değil panel künyesinde yazılır — süzgeç ne yaptığını söyler. */
    presetHints: {
      deger: "F/K < 20",
      buyume: "Gelir Büyümesi ≥ %15",
      karlilik: "Net Marj ≥ %15",
      saglam: "Borç/Özkaynak < 1 · Cari Oran ≥ 1,5",
    },
    company: "Şirket",
    sector: "Sektör",
    colFk: "F/K",
    colFkHint: "Canlı fiyat / son 12 ay kârı; zarar edende ve bayat kotasyonda boş.",
    colGrowth: "Büyüme",
    colGrowthHint: "Gelir, son 12 ay, yıllık değişim.",
    colMargin: "Net Marj",
    colMarginHint: "Net kâr / gelir, son 12 ay.",
    colRoe: "ROE",
    colRoeHint: "Özkaynak kârlılığı, son 12 ay.",
    colDebt: "Borç/Özk",
    colDebtHint: "Toplam borç / özkaynak; negatif özkaynakta boş.",
    colCap: "Piyasa Değeri",
    showing: "{n} / {total} Şirket",
    showMore: "Daha Fazla Göster",
    empty: "Bu Süzgeçten Geçen Şirket Yok",
    emptyHint: "Süzgeci gevşet ya da sektörü değiştir.",
    preparing: "Tarayıcı Hazırlanıyor",
    preparingHint: "Metrik tablosu kademeli dolduruluyor; birkaç gün içinde burada şirketler sıralanacak.",
    coverage: "Kapsam: GICS sektörü bilinen {n} endeks üyesi — dizindeki her şirket değil. Metrikler kademeli tazelenir; boş hücre o ölçünün henüz alınmadığını söyler. Yatırım tavsiyesi değildir.",
  },
  /* ŞİFRE SIFIRLAMA (9 Ekim) — gerekçe lib/schema.ts → passwordResets. */
  passwordReset: {
    forgot: "Şifremi Unuttum",
    requestTitle: "Şifreni Sıfırla",
    requestSubtitle: "Hesabının e-posta adresini yaz; şifreni yenilemen için bir bağlantı gönderelim.",
    email: "E-posta",
    emailPlaceholder: "ornek@eposta.com",
    requestSubmit: "Bağlantı Gönder",
    requestSent: "Bu adrese kayıtlı bir hesap varsa sıfırlama bağlantısı birkaç dakika içinde gelir. Bağlantı 30 dakika geçerli; gelmezse gereksiz klasörüne bak.",
    resetTitle: "Yeni Şifre Belirle",
    resetSubtitle: "Yeni şifreni iki kez yaz. Kaydettiğinde bağlantı kullanılmış sayılır.",
    newPassword: "Yeni Şifre",
    confirmPassword: "Yeni Şifre (Tekrar)",
    resetSubmit: "Şifreyi Kaydet",
    invalidTitle: "Bağlantı Geçersiz",
    invalid: "Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyebilirsin.",
    requestAgain: "Yeni Bağlantı İste",
    done: "Şifren yenilendi. Yeni şifrenle giriş yapabilirsin.",
    backToSignIn: "Giriş Sayfasına Dön",
    remembered: "Şifreni hatırladın mı?",
    tooMany: "Çok fazla istek. Biraz bekleyip tekrar dene.",
    failed: "Şu an işlenemedi; biraz sonra tekrar dene.",
    mail: {
      subject: "Açılış Zili · Şifre Sıfırlama",
      preheader: "Yeni şifreni belirlemek için bağlantın hazır; 30 dakika geçerli.",
      heroTitle: "Şifreni Yenile",
      heroLead: "Hesabın için bir sıfırlama isteği aldık. Tek dokunuşla yeni şifreni belirleyebilirsin.",
      greeting: "Merhaba {username},",
      body: "Aşağıdaki buton seni şifre belirleme ekranına götürür. Yeni şifreni kaydettiğin anda bağlantı kullanılmış sayılır ve açık oturumların kapanır; girişte artık yeni şifren geçer.",
      button: "Yeni Şifre Belirle",
      metaRequested: "İstek Zamanı",
      metaValidity: "Geçerlilik",
      metaValidityValue: "30 Dakika",
      metaUse: "Kullanım",
      metaUseValue: "Tek Seferlik",
      zoneName: "İstanbul",
      fallback: "Buton açılmazsa bu adresi tarayıcına yapıştır:",
      noteTitle: "Bu İsteği Sen Yapmadıysan",
      ignore: "Bu e-postayı yok sayabilirsin; şifren değişmez. Bağlantı yalnızca bu adrese gönderildi ve 30 dakika sonra kendiliğinden geçersiz olur.",
      noReply: "Bu e-posta yanıt almayan bir adresten otomatik gönderildi; lütfen yanıtlama.",
      signature: "Açılış Zili",
      footerHome: "aciliszili.com",
      footerPrivacy: "KVKK ve Gizlilik",
    },
  },
  /* BİLDİRİMLER (9 Ekim) — gerekçe lib/push.ts; ekran
     components/notifications/PushSettings.tsx. */
  /* TELEFONDA KATLAMA (9 Ekim) — uzun kart ve listelerin dar ekran anahtarı. */
  compact: {
    more: "Ayrıntıyı Göster",
    less: "Ayrıntıyı Gizle",
    showAll: "Tümünü Göster",
    showLess: "Daha Az Göster",
  },
  notifications: {
    title: "Bildirimler",
    hint: "Alarm ve seçtiğin özetler bu cihaza bildirim olarak gelir; site kapalıyken de. İzin cihaz başına verilir: telefonda ve bilgisayarda ayrı ayrı aç.",
    enable: "Bu Cihazda Aç",
    enabling: "Açılıyor…",
    disabling: "Kapatılıyor…",
    disable: "Bu Cihazda Kapat",
    test: "Deneme Bildirimi Gönder",
    testSent: "Deneme bildirimi gönderildi.",
    testFailed: "Bildirim gönderilemedi; biraz sonra tekrar dene.",
    on: "Bu Cihazda Açık",
    off: "Bu Cihazda Kapalı",
    devices: "{n} Cihaz",
    devicesOne: "{n} Cihaz",
    denied: "Tarayıcı bu site için bildirim iznini engellemiş. Adres çubuğundaki site ayarlarından izni açıp sayfayı yenile.",
    unsupported: "Bu tarayıcı web bildirimlerini desteklemiyor. iPhone ve iPad'de önce Paylaş → Ana Ekrana Ekle ile siteyi uygulama olarak ekle, sonra oradan aç.",
    unavailable: "Bildirimler bu sunucuda henüz açılmadı.",
    failed: "Bildirim açılamadı; biraz sonra tekrar dene.",
    testTitle: "Açılış Zili",
    testBody: "Bildirimler bu cihazda çalışıyor.",
    alertTitle: "{symbol} Alarmı",
    alertAbove: "{symbol} {target} üstüne çıktı · Şimdi {price}",
    alertBelow: "{symbol} {target} altına indi · Şimdi {price}",
    /* Yüzde alarmı ve bilanço hatırlatması (15 Ekim). */
    percentUp: "{symbol} bugün {change} · {threshold} eşiğin aşıldı",
    percentDown: "{symbol} bugün {change} · {threshold} eşiğin aşıldı",
    earningsTitle: "Bilanço Yarın",
    earningsBody: "Takip ettiğin {n} şirket yarın ({date}) bilanço açıklıyor: {symbols}",
    earningsBodyOne: "{symbols} yarın ({date}) {window} bilanço açıklıyor.",
    earningsWindow: { bmo: "açılış öncesi", amc: "kapanış sonrası", dmh: "seans içinde" },
    earningsPref: "Bilanço Hatırlatması",
    earningsPrefHint: "Takip ettiklerinden birinin bilançosu yarınsa akşam tek bildirim gelir.",
    earningsPrefFailed: "Tercih şu an kaydedilemedi; biraz sonra tekrar dene.",
    alarmNote: "Seans boyunca alarmlar beş dakikada bir sunucuda da kontrol edilir; bildirimleri açtığın cihazlara haber gelir. Tetiklenme saati fiyatın hedefi geçtiği an değil, bunun görüldüğü kontroldür.",
    alarmHint: "Alarm tetiklenince bildirim almak için",
    alarmHintLink: "Bildirimleri Aç",
  },

  /* PORTFÖY SATIŞLARI — gerekçe lib/schema.ts → portfolioSales. */
  portfolioSales: {
    sell: "Sat",
    sellAria: "{symbol} Sat",
    sheetTitle: "{symbol} Sat",
    held: "Eldeki Adet",
    heldLots: "{n} Parti",
    quantity: "Satılan Adet",
    all: "Tümü",
    price: "Satış Fiyatı (Hisse Başı)",
    date: "Satış Tarihi",
    fifoNote: "Satış ilk giren ilk çıkar kuralıyla en eski alışlarından düşülür; vergi hesabı da böyle yapılır.",
    previewTitle: "Bu Satışın Dolar Kârı",
    previewCost: "Maliyet",
    previewProceeds: "Satış Tutarı",
    previewNote: "Lira tarafı alış ve satış günlerinin TCMB kuruyla, kayıttan sonra hesaplanır.",
    submit: "Satışı Kaydet",
    saving: "Kaydediliyor…",
    cancel: "Vazgeç",
    errQuantity: "Satılan adedi yaz.",
    errTooMany: "Bu tarihle en fazla {qty} adet satılabilir. Daha ileri tarihli bir satış bu adetleri kullandıysa önce onu geri al.",
    errNoLots: "Bu tarihte elinde bu hisseden yoktu; ilk alışından sonraki bir gün seç.",
    errPrice: "Satış fiyatını yaz.",
    errDate: "Geçerli bir tarih seç.",
    toastSold: "{symbol} satışı kaydedildi",
    toastUndone: "{symbol} satışı geri alındı",
    realizedTitle: "Gerçekleşen Kâr/Zarar",
    realizedEmpty: "Henüz satış yok. Bir pozisyonu sattığında kârı burada dolar ve lira olarak görünür.",
    lotsNote: "{n} Partiden",
    yearTitle: "{year} Satışları",
    yearCount: "{n} Satış",
    overall: "Açık Pozisyonlarla Toplam",
    usd: "Dolar",
    tl: "Lira",
    proceeds: "Satış Tutarı",
    undo: "Geri Al",
    undoAria: "{symbol} satışını geri al",
    realizedNote: "Lira kârında maliyet her partinin alış günündeki, gelir satış günündeki TCMB döviz alış kuruyla. Beyan tutarı için vergi hesaplayıcısı Yİ-ÜFE endekslemesini ve istisnaları da uygular.",
    rateMissing: "Kur Yok",
  },
  /* FİYAT ALARMLARI — gerekçe lib/schema.ts → priceAlerts. */
  priceAlerts: {
    button: "Fiyat Alarmı Kur",
    buttonActive: "{n} Alarm Kurulu",
    sheetTitle: "{symbol} Fiyat Alarmı",
    panelTitle: "Fiyat Alarmları",
    intro: "Hedef fiyatı yaz; fiyat oraya vardığında bu sayfada, favorilerinde ve ana sayfada işaretlenir.",
    now: "Şu An",
    target: "Hedef Fiyat",
    targetPlaceholder: "Örn. 250",
    submit: "Alarm Kur",
    submitting: "Kuruluyor…",
    above: "Üstüne Çıkarsa",
    below: "Altına İnerse",
    directionLabel: "Yön",
    noPriceHint: "Güncel fiyat şu an yok; hedefin hangi yönde olduğunu seç.",
    willFire: "Fiyat {target} {direction} haber verilir.",
    willFireAbove: "üstüne çıkarsa",
    willFireBelow: "altına inerse",
    pending: "Bekliyor",
    hit: "Hedefe Ulaştı",
    seenAt: "{time} Kontrolde Görüldü",
    toGo: "Hedefe {pct}",
    since: "{date} Kuruldu",
    delete: "Alarmı Sil",
    rearm: "Yeniden Kur",
    close: "Kapat",
    existing: "Bu Hissedeki Alarmlar",
    emptyTitle: "Henüz Alarm Yok",
    empty: "Bir hisse sayfasındaki zil butonuyla hedef fiyat kurabilirsin.",
    note: "Seans boyunca alarmlar beş dakikada bir sunucuda kontrol edilir ve tetiklenince başlıktaki zile düşer; bu sunucuda anlık bildirim kapalı. Tetiklenme saati fiyatın hedefi geçtiği an değil, bunun görüldüğü kontroldür.",
    loginHint: "Fiyat alarmı kurmak için giriş yap",
    created: "Alarm kuruldu.",
    hitBanner: "{n} Alarm Hedefe Ulaştı",
    colSymbol: "Hisse",
    colStatus: "Durum",
    /* Yüzde alarmları (15 Ekim) — gerekçe lib/schema.ts → percentAlerts. */
    modePrice: "Fiyat Hedefi",
    modePercent: "Günlük Değişim",
    pctIntro: "Eşiği yaz; gün içi değişim oraya ulaştığında bildirim gelir. Seans boyunca beş dakikada bir sunucuda kontrol edilir.",
    threshold: "Eşik (%)",
    thresholdPlaceholder: "Örn. 5",
    pctUp: "Çıkarsa",
    pctDown: "Düşerse",
    pctWillFireUp: "Gün içinde %{threshold} ve üstüne çıkarsa haber verilir.",
    pctWillFireDown: "Gün içinde %{threshold} ve ötesine düşerse haber verilir.",
    pctRowUp: "Günde +%{threshold}",
    pctRowDown: "Günde −%{threshold}",
    pctSeen: "{pct} Görüldü",
    existingPct: "Bu Hissedeki Yüzde Alarmları",
    pctArmsNext: "Sonraki Seansta Devreye Girer",
    errors: {
      auth: "Oturumun kapanmış; tekrar giriş yap.",
      target: "Geçerli bir fiyat yaz (ör. 245,50).",
      direction: "Güncel fiyat alınamadı; hedefin yönünü seç.",
      threshold: "Eşik %0,5 ile %90 arasında, en fazla iki ondalıkla olmalı.",
      same: "Hedef şu anki fiyatla aynı; biraz yukarı ya da aşağı yaz.",
      limit: "En fazla 50 alarm kurulabilir; eskilerden birini sil.",
      symbolLimit: "Bu hisse için en fazla 5 alarm kurulabilir.",
      unavailable: "Alarm şu an kurulamadı; biraz sonra tekrar dene.",
    },
  },
  /* Tarih seçici — metin ayrı dosyada, gerekçesi orada. */
  aiAnalysis: aiAnalysisTr,
  datePicker: datePickerTr,
  emailNotify: emailNotifyTr,
  screenQuery: screenQueryTr,
  /* Hisseyi Bil — günlük bulmaca (24 Ekim); metin ayrı dosyada. */
  stockPuzzle: stockPuzzleTr,
  /* Paylaşım kartı (24 Ekim) — `lib/og.tsx` künyeleri. Title Case. */
  ogCard: {
    monthTrend: "Son 1 Ay",
  },
  /* Aracı kurum karşılaştırması (24 Ekim) — /araci-kurumlar. Veri ve
     kaynaklar `content/brokers.ts`; burada yalnız arayüz metni. */
  brokers: {
    title: "Aracı Kurum Karşılaştırması",
    subtitle:
      "Türkiye'den ABD hissesi alınabilen kurumların ücretleri; her hücre kurumun kendi tarifesinden, kaynağıyla.",
    menuHint: "ABD Hissesi Ücretleri",
    tableTitle: "Kurum Kurum ABD Tarifesi",
    tableLead:
      "Satır sırası bir sıralama değil: yerli kurumlar önce, yabancı kurum sonda. Köşeli sayı hücrenin kaynağına götürür; kurumun resmî sayfasında bulunamayan bilgi için \"Belirtilmemiş\" yazar, tahmin yazılmaz.",
    tableRegion: "Aracı kurum tarifeleri tablosu; yana kaydırılabilir",
    columns: {
      broker: "Kurum",
      commission: "ABD İşlem Komisyonu",
      minimum: "Asgari Ücret",
      custody: "Saklama ve ADR",
      fractional: "Kesirli Hisse",
      data: "Anlık Veri",
      w8ben: "W-8BEN",
      options: "ABD Opsiyonu",
      license: "Lisans",
    },
    unspecified: "Belirtilmemiş",
    sourceRef: "Kaynak {n}: {title}",
    counterparty: "Yurt Dışında: {name}",
    foreign: "Yurt Dışı Kurum",
    notPriced: "Hesaplanmadı",
    scenarioIncluded:
      "Hesaba yalnız tarifedeki işlem komisyonu girdi. Kur farkı, saklama ücreti, borsa ve SEC ücretleri dahil değil. BSMV Garanti BBVA Yatırım'ın oranına dahil, Gedik'te %5 ayrıca ekleniyor, öteki kurumların tarifesi bunu belirtmiyor.",
    outsideTitle: "Tabloda Olmayanlar",
    outside: [
      {
        term: "Döviz Çevirme Farkı",
        body: "Liradan dolara geçerken kurun içinde ödenen fark çoğu tarifede yazmıyor ve çoğu zaman komisyondan büyük. Garanti BBVA Yatırım binde 5 yazıyor, QNB Invest yalnız farklı para biriminde işlemde %0,5. Hesap açmadan önce hangi kurdan çevrildiğini sor.",
      },
      {
        term: "Hisseyi Başka Kuruma Taşımak",
        body: "Yurt dışı hisseyi başka kuruma göndermek ücretli olabilir; QNB Invest'in sayfası talimat başına 1.500 TL + BSMV yazıyor. Taşırken alış tarihlerini ve maliyetini nasıl koruyacağın rehberde.",
      },
      {
        term: "Yatırımcı Koruması",
        body: "Yerli kurumda Yatırımcı Tazmin Merkezi, yabancı kurumda o ülkenin programı geçerli. İkisi de kurumun batmasına karşıdır, fiyatın düşmesine karşı değil.",
      },
      {
        term: "Kampanyalar",
        body: "Süreli indirimler tabloya alınmadı; süreleri bittiğinde tablo yanlış kalırdı.",
      },
      {
        term: "Listede Olmayan Kurumlar",
        body: "Ak Yatırım ve Deniz Yatırım gibi SPK listesinde olan başka kurumlar da ABD hissesine aracılık ediyor; resmî ABD tarifeleri bulunamadığı için eklenmedi.",
      },
    ],
    guideLink: "Aracı Kurum Seçerken Nelere Bakılır?",
    transferLink: "Bankadan Aracı Kuruma Geçiş",
    taxLink: "Vergi Hesaplayıcı",
    neutralityTitle: "Tarafsızlık Notu",
    neutrality:
      "Bu sayfa hiçbir kurumu önermez ve sıralamaz. Bağlantılar yalnız kurumların tarife sayfalarına gider; hiçbiri yönlendirme ya da ortaklık kodu taşımaz, hiçbiri hesap açma sayfasına gitmez. Tarifeler sık değişir: işlem yapmadan önce kurumun güncel tarifesini kendin oku.",
    notAdvice: "Yatırım Tavsiyesi Değildir",
    sourcesTitle: "Kaynaklar",
    sourcesLead:
      "Her kaynak kurumun kendi sayfası ya da tarife belgesi. Lisans durumu SPK'nın aracı kurum faaliyet izinleri listesinden.",
    checkedOn: "{date} Okundu",
    docDate: "Belge: {date}",
    stampSource: "Kurumların Resmî Tarifeleri",
    stampChecked: "{date} Doğrulandı",
  },
  /* Sayfanın içinde Claude (24 Ekim) — metin ayrı dosyada, gerekçesi orada. */
  watchlistToday: watchlistTodayTr,
  askStock: askStockTr,
  /* Zil ve Günün İmzası (24 Ekim) — metin ayrı dosyada. */
  daySignature: daySignatureTr,
  /* Bilanço Sezonu (24 Ekim) — metin ayrı dosyada, gerekçesi orada. */
  earningsSeason: earningsSeasonTr,
  /* Günün Grafiği (24 Ekim) — metin ayrı dosyada. */
  dailyChart: dailyChartTr,
  /* Portföy analizi (24 Ekim) — metin ayrı dosyada, gerekçesi orada. */
  portfolioAnalysis: portfolioAnalysisTr,
  /* Yenilikler (25 Ekim) — metin ayrı dosyada; girişler content/changelog.ts. */
  changelog: changelogTr,
  /* Şirket ekranlarının kısa yolları (25 Ekim UX turu) — metin ayrı dosyada. */
  stockEntry: stockEntryTr,
  /* Teknik analiz görselleri (25 Ekim, görsel zirve turu): /teknik-analiz tepesindeki
     plan atlası ve detay sayfasındaki senaryo rayı. Cümle şablonları
     `lib/technical-visuals.ts` → `atlasSentence`. */
  technicalVisuals: {
    chartLevelAction: "Grafikte Göster",
    chartDaily: "Günlük Kapanış",
    filteredPlans: "{n} Hisse Planı Gösteriliyor",
    filteredPlansOne: "{n} Hisse Planı Gösteriliyor",
    planDetails: "Planın Ayrıntıları",
    jumpToPlan: "{symbol} Planına Git",
    atlasTitle: "{n} Hisse, Tek Harita",
    atlasLabel: "Planların ortak ölçekte haritası",
    sentenceZoneSome: "{total} alım planının {n} tanesinde fiyat bölgede",
    sentenceZoneNone: "{total} alım planının hiçbirinde fiyat bölgede değil",
    sentenceNearOne: "{n} tanesi bölgeye %1'den yakın",
    sentenceNearMany: "{n} tanesi bölgeye %1'den yakın",
    sentenceStopOne: "{n} tanesi stopa %3'ten yakın",
    sentenceStopMany: "{n} tanesi stopa %3'ten yakın",
    sentenceStopNone: "hiçbiri stopa %3'ten yakın değil",
    sentenceBelowOne: "{n} tanesi stopun altında",
    sentenceBelowMany: "{n} tanesi stopun altında",
    scaleNote: "Her satır kendi planının ölçeğinde: stop 0, ilk hedef 1. Çubuk stoptan fiyatın bugünkü yerine uzanır; satırlar çubuğun boyuna göre sıralı.",
    priceBasis: "Fiyat",
    legendZone: "Alım Bölgesi",
    legendPrice: "Fiyat",
    legendSnapshot: "Analiz Anındaki Fiyat",
    legendStop: "Stop",
    legendTarget: "Hedef",
    axisStop: "Stop",
    axisTarget: "1. Hedef",
    axisSupport: "Destek",
    axisSell: "Satış Seviyesi",
    columnPlan: "Bölgeye Göre",
    columnLevels: "Seviyeye Göre",
    sellScaleNote: "Satış görüşünde alım planı yok: 0 en yakın destek, 1 en yakın satış seviyesi.",
    inZone: "Bölgede",
    belowStop: "Stop Altı",
    noLevels: "Bu yayında çizilecek seviye yok",
    noPlan: "Bu yayında alım planı yok",
    details: "Ayrıntı",
    openPlan: "Planı Aç",
    hint: "Satırın üzerine gelin; ayrıntı burada görünür.",
    distanceStop: "Stopa Uzaklık",
    distanceSell: "Satış Seviyesine",
    distanceSupport: "Desteğe",
    railTitle: "Senaryolar Fiyat Ekseninde",
    railBullTrigger: "Yükseliş Tetiği",
    railBearTrigger: "Düşüş Tetiği",
    railNearestResistance: "En Yakın Direnç",
    railNearestSupport: "En Yakın Destek",
    railRatio: "Yukarı / Aşağı",
    railPath: "Sonraki Duraklar",
    railNote: "Seviyeler senaryo metninden; yalnız kayıttaki bir seviyeyle eşleşen sayılar çizilir. Uzaklıklar rayın üstündeki fiyattan ölçülür.",
    /* Kapağın fiyat grafiği, seviye defteri, görüş şeridi (14 Kasım görsel turu). */
    chartSell: "Satış {n}",
    chartZone: "Bölge",
    chartLabel: "{from} ile {to} arasında günlük kapanış çizgisi, hareketli ortalamalar ve yayındaki seviyeler",
    chartNote: "Son Altı Ay · Günlük Kapanış",
    chartOffScale: "{n} Uzak Seviye Defterde",
    levelsTitle: "Seviyeler",
    levelsHint: "Uzaklıklar şu anki fiyattan ölçülür; çubuğun ortasındaki çentik fiyatın yeridir.",
    stanceStripLabel: "Son {n} yayın gününde görüş",
    stanceStripSince: "{date} Tarihinden Beri {stance}",
    stanceStripSteady: "Son {n} Yayın Gününde Hep {stance}",
    historyDetail: "Yayınlara Göre Plan",
    planTitle: "Plan",
    macdGap: "Sinyale Fark",
  },
  /* Bültenin Kayıt Defteri bandı (25 Ekim görsel zirve) — metin ayrı dosyada. */
  briefLedger: briefLedgerTr,
  homeDesk: homeDeskTr,
  /* Tanıtım filmi, Hakkında sayfası (8 Kasım) — metin ayrı dosyada. */
  brandFilm: brandFilmTr,
  /* Makro ve piyasa görselleri (25 Ekim görsel turu) — metin ayrı dosyada. */
  macroVisual: macroVisualTr,
  /* Hisse sayfası ve kural kontrolünün görsel katmanı (25 Ekim) — metin ayrı dosyada. */
  stockVisuals: stockVisualsTr,
  stockHero: stockHeroTr,
  /* Takvim görselleri (25 Ekim görsel turu) — metin ayrı dosyada. */
  calendarVisuals: calendarVisualsTr,
  /* Bilançolar takviminin Ay ızgarası (21 Aralık 2026) — metin ayrı dosyada. */
  earningsMonth: earningsMonthTr,
  /* Kişisel ekranların görsel turu (25 Ekim) — metin ayrı dosyada. */
  personalVisuals: personalVisualsTr,
  /* Olasılıklar (25 Ekim) — metin ayrı dosyada. */
  probabilities: probabilitiesTr,
  /* Bilanço karnesinin görsel turu (25 Ekim) — metin ayrı dosyada. */
  analysisVisuals: analysisVisualsTr,
  /* Ana sayfa telefon turu 3 (19 Aralık 2026) — metin ayrı dosyada. */
  homeVisuals: homeVisualsTr,
  /* Aracı kurum kartları ve yan yana karşılaştırma (25 Ekim görsel turu) — metin ayrı dosyada. */
  brokerCards: brokerCardsTr,
  /* Öğrenme ve hesap araçlarının görsel turu (25 Ekim) — metin ayrı dosyalarda. */
  guideVisuals: guideVisualsTr,
  glossaryVisuals: glossaryVisualsTr,
  taxVisuals: taxVisualsTr,
  portfolioAnalysisVisuals: portfolioAnalysisVisualsTr,
  /* Akış ve liste ekranlarının görsel turu (25 Ekim) — metin ayrı dosyada. */
  feedVisuals: feedVisualsTr,
  /* Araç ekranlarının görsel turu (25 Ekim) — metin ayrı dosyada. */
  toolVisuals: toolVisualsTr,
  /* ⌘K paletinin site içi sonuçları (14 Kasım) — metin ayrı dosyada. */
  searchPalette: searchPaletteTr,
  /* Risk Masası (25 Ekim) — kişiye özel ekran; metin ayrı dosyada. */
  riskDesk: riskDeskTr,
  /* Topluluk ekranlarının görsel turu (25 Ekim) — metin ayrı dosyada. */
  communityVisuals: communityVisualsTr,
  /* Bu Hafta Neden Hareket Etti, kompakt kart (25 Ekim) — metin page-claude.ts. */
  stockWeek: stockWeekTr,
  /* Geçmiş seansı anlatan ana sayfa panellerinin künyesi (28 Ekim) — metin ayrı dosyada. */
  sessionAge: sessionAgeTr,
  /* Teknik planın durumu: açılış listesi, kart cümlesi, fiyat şeridi (19 Aralık 2026) — metin ayrı dosyada. */
  planStatus: planStatusTr,
  /* Şirketler sayfasının telefon açılışı ve liste satırı (19 Aralık 2026) — metin ayrı dosyada. */
  companyList: companyListTr,
  portfolioWeekly: portfolioWeeklyTr,
  portfolioAdvisor: portfolioAdvisorTr,
  portfolioAsk: portfolioAskTr,
  /* Portföyün Toplu Güncelle penceresi (3 Aralık 2026) — metin ayrı dosyada. */
  portfolioBulk: portfolioBulkTr,
  claudeBrief: claudeBriefTr,
  pushPrefs: pushPrefsTr,
  calendarFeed: calendarFeedTr,
  earningsDesk: earningsDeskTr,
  homeEarnings: homeEarningsTr,
  /* Soru sayfaları (14 Kasım): borsa saatleri, tatil günleri, takvim olay
     sayfaları ve aralarındaki bağlantı şeridi. */
  marketHours: marketHoursTr,
  marketHolidays: marketHolidaysTr,
  eventPages: eventPagesTr,
  quickAnswers: quickAnswersTr,
};

export default tr;
