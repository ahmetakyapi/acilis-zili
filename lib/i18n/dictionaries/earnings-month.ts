/**
 * `earningsMonth` ad alanı — Bilançolar · Takvim sekmesinin "Ay" görünümü
 * (21 Aralık 2026; `components/earnings/month/EarningsMonth.tsx`). Ayrı
 * dosyada: paralel turda iki büyük sözlükte çakışma alanı küçük kalsın
 * (`calendar-visuals.ts` ile aynı gerekçe).
 */

export const earningsMonthTr = {
  title: "Ayın Bilanço Takvimi",
  /** Başlığın sağındaki toplam ve hücredeki sayı (Title Case künye). */
  countOne: "{count} Bilanço",
  countMany: "{count} Bilanço",
  /** Hücrede sayının yanındaki kelime (sayı ayrı, kalın). */
  wordOne: "Bilanço",
  wordMany: "Bilanço",
  /** Tam gün tatil hücresi. */
  holiday: "Tatil",
  /** Izgaranın ekran okuyucu adı. */
  gridLabel: "Günlere göre bilanço sayısı ve en büyük şirketler",
  /** Hücre bağlantısının ekran okuyucu cümleleri. */
  cellLabel: "{date}: {count} bilanço, en büyükleri {symbols}",
  cellEmpty: "{date}: bilanço yok",
  cellHoliday: "{date}: piyasa kapalı",
  today: "Bugün",
};

export const earningsMonthEn: typeof earningsMonthTr = {
  title: "This Month's Earnings Calendar",
  countOne: "{count} Report",
  countMany: "{count} Reports",
  wordOne: "Report",
  wordMany: "Reports",
  holiday: "Holiday",
  gridLabel: "Earnings reports per day and the largest companies",
  cellLabel: "{date}: {count} reports, largest {symbols}",
  cellEmpty: "{date}: no reports",
  cellHoliday: "{date}: market closed",
  today: "Today",
};
