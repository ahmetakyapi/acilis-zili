/**
 * `feedVisuals` ad alanı — akış ve liste ekranlarının görsel turu (25 Ekim):
 * Haberler'in tepe cümlesi, konuşulan şirketler şeridi ve saat başlıkları;
 * Analizlerim'in görüş dağılımı ve "Rapordan Bugüne" kovaları; Topluluk
 * sembol rozetleri; Bildirimler gün grupları; /teknik-analiz kapağının tek
 * etiketi (`technicalCover`, 1 Aralık 2026) (Yenilikler'in metni kendi
 * `changelog` ad alanında). Ayrı
 * dosyada: birleştirmede iki büyük sözlükte çakışma alanı küçük kalsın
 * (personal-visuals.ts ile aynı gerekçe). Hesaplar lib/feed-visuals.ts.
 *
 * Başlıklar Title Case; cümleler, künyeler ve ekran okuyucu metinleri
 * cümle düzeninde. Sayıya ek getiren kalıp yok.
 */

export const feedVisualsTr = {
  news: {
    /** Şeridin kapsam künyesi (Title Case) — lib/feed-visuals.ts → pulseScope. */
    scope: "Son {span} · {n} Haber",
    scopeOne: "Son {span} · 1 Haber",
    spanHours: "{n} Saat",
    spanHourOne: "1 Saat",
    spanDays: "{n} Gün",
    stripTitle: "En Çok Konuşulan Şirketler",
    stripHint: "Yüzde son seansın; dokununca yalnız o şirketin haberleri kalır.",
    storyCount: "{n} Haber",
    storyCountOne: "1 Haber",
    /** Şerit kartının ekran okuyucu metni. */
    companyAria: "{symbol}: {n} haberde geçiyor, haberlerini süz",
    today: "Bugün",
    yesterday: "Dün",
    timelineLabel: "Saat saat haber akışı",
  },
  analyses: {
    mixTitle: "Görüş Dağılımı",
    mixHint: "Raporların görüşü, adet ve pay olarak.",
    sinceTitle: "Rapordan Bugüne Getiri",
    sinceHint: "Her sütun o getiri aralığına düşen rapor sayısı; sıfırın solu düşüş, sağı yükseliş.",
    sentence: "{n} raporun {up} tanesinde hisse rapordan bu yana yükseldi, {down} tanesinde düştü; ortanca getiri {median}.",
    sentenceNoLive: "{n} rapor, {stocks} hisse. Rapordan bugüne getiri için güncel fiyat şu an alınamadı.",
    binAria: "{range}: {n} rapor",
    binBelow: "{to} altı",
    binAbove: "{from} üstü",
    binBetween: "{from} ile {to} arası",
    mapAria: "{symbol} fiyat haritası: son 3 ayın kapanışları, senaryo tetikleri ve rapor fiyatı",
  },
  community: {
    symbolsLabel: "Yazıda geçen hisseler",
  },
  /** /teknik-analiz kapağı (1 Aralık 2026): "Plana Göre Fiyat" şeridinin
      dördüncü dilimi — alım planı olup fiyatı bölgeye %1'den uzak olanlar
      (`atlasSummary`: plan − bölgede − yakın − stop altı). Şeridin boş
      kalan kulvarı artık adıyla okunuyor. */
  technicalCover: {
    proximityAway: "Bölgeden Uzak",
  },
  inbox: {
    today: "Bugün",
    yesterday: "Dün",
    summary: "{unread} okunmamış bildirimin var; listede toplam {n} bildirim duruyor.",
    summaryRead: "Listedeki {n} bildirimin hepsi okunmuş.",
  },
};

export const feedVisualsEn: typeof feedVisualsTr = {
  news: {
    scope: "Last {span} · {n} Stories",
    scopeOne: "Last {span} · 1 Story",
    spanHours: "{n} Hours",
    spanHourOne: "Hour",
    spanDays: "{n} Days",
    stripTitle: "Most Talked-About Companies",
    stripHint: "Percentages are last-session moves; tap a company to keep only its stories.",
    storyCount: "{n} Stories",
    storyCountOne: "1 Story",
    companyAria: "{symbol}: mentioned in {n} stories, filter its news",
    today: "Today",
    yesterday: "Yesterday",
    timelineLabel: "News feed by hour",
  },
  analyses: {
    mixTitle: "View Mix",
    mixHint: "The view of each report, as count and share.",
    sinceTitle: "Return Since Report",
    sinceHint: "Each column counts the reports in that return range; left of zero fell, right of zero rose.",
    sentence: "Since publication the stock rose after {up} of {n} reports and fell after {down}; median return {median}.",
    sentenceNoLive: "{n} reports on {stocks} stocks. A current price for the return since each report isn't available right now.",
    binAria: "{range}: {n} reports",
    binBelow: "below {to}",
    binAbove: "above {from}",
    binBetween: "{from} to {to}",
    mapAria: "{symbol} price map: last 3 months of closes, scenario triggers and the report price",
  },
  community: {
    symbolsLabel: "Stocks mentioned in the post",
  },
  technicalCover: {
    proximityAway: "Away From Zone",
  },
  inbox: {
    today: "Today",
    yesterday: "Yesterday",
    summary: "{unread} unread, {n} notifications in the list.",
    summaryRead: "All {n} notifications in the list are read.",
  },
};
