import { DataError, Panel, PanelHeader } from "@/components/ui/primitives";
import { dayTop, reportWindow, type ReportWindow } from "./selection";
import { HorizonWeekNav } from "./HorizonWeekNav";
import { earningsHref } from "@/lib/earnings-company";
import { currentWeekStart, dayLabel, weekRangeLabel, type ScheduleRow } from "@/lib/earnings-week";
import type { EarningsWeek } from "@/lib/earnings-week-data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatMoneyCompact } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import { HorizonGrid, type HorizonDay } from "./HorizonGrid";
import styles from "./EarningsHorizon.module.css";

/**
 * HAFTANIN BİLANÇO UFKU — Bilançolar'ın zirvesi (25 Ekim).
 *
 * NEDEN: takvim sekmesi bir kart duvarıydı; "bu hafta neyi izlemeliyim"
 * sorusunun cevabı kartlar tek tek okunarak çıkıyordu. Ufuk cevabı tek
 * görselde verir: beş iş günü yan yana, her günde o günün EN BÜYÜK
 * şirketleri.
 *
 * YENİDEN KURULUM (21 Aralık 2026, sahibinin sözü, canlı ekran görüntüsüyle:
 * "Cok karisik ve hic gorsel durmuyo iyilestirmemiz gerek bu kabul
 * edilemez"). Önceki sürümde gün başına büyük sayı + yoğunluk şeridi +
 * "Zirve" rozeti + seans ikonlu sayılar; karoda logo, sembol, saat ikonu,
 * dört parçalı karne hapları ve piyasa değeri çubuğu; altında seçili
 * şirketin ayrıntı şeridi; en altta ikonlu lejant ve "Nasıl Okunur". Okurun
 * çözmesi gereken çok fazla kod vardı, logolu küçük fonlar (EBF, ARKR)
 * günlerin başındaydı ve hiçbir şey hangi raporun önemli olduğunu
 * söylemiyordu. Şimdi LEJANTSIZ bir hafta:
 *   - Gün kartı: ad + tarih solda, sağda düz metin "23 Bilanço".
 *   - Gövde: günün tüm açıklayanlarından piyasa değerine göre en büyük üç
 *     (`dayTop`, selection.ts); satır logo · sembol · kısa ad · piyasa
 *     değeri METİN olarak (arayuz.md: "Piyasa değeri gibi büyüklükler
 *     doğrudan YAZILIR") ve saati biliniyorsa pencerenin adı. Satırın
 *     tamamı şirketin bilanço sayfasına gider.
 *   - Altında yalnız gösterilenden fazlası varsa "+N Şirket Daha".
 *   - Tatil ve bilançosuz iş günü dar ve sade.
 * Karne hapları, piyasa değeri çubukları, seçim/klavye mantığı, okuma
 * şeridi, lejant ve "Nasıl Okunur" kalktı; karne sağlayıcı çağrısı
 * (`loadHorizonKarne`) artık bu panelden yapılmıyor.
 *
 * Hafta HAFTALIK SEKMENİN haftası (`currentWeekStart`): iş günü içinde bu
 * hafta, hafta sonu gelecek hafta. Takvimin "Hafta/Ay" anahtarı listeyi
 * yönetiyor; ufuk her zaman bir iş haftası.
 *
 * HAFTA HAFTA GEZİNME (8 Kasım, sahibinin isteği: "buradaki şeyleri hafta
 * hafta gezebilelim"). Başlığın sağında önceki/sonraki hafta okları ve
 * aralık; adres `?hafta=YYYY-MM-DD` (Haftalık sekmenin parametresiyle aynı
 * ad ve aynı ayrıştırıcı, `parseWeekParam`), bağlantılar `scroll={false}`.
 * Kayda değer şirketi olmayan haftada panel düşmüyor (geri dönüş okları
 * kaybolurdu): başlık + gezinme + beş sade gün. Gezinme `HORIZON_NAV_WEEKS`
 * hafta ile sınırlı: takvim verisi ileride seyreliyor.
 */
export function EarningsHorizon({
  week,
  today,
  readerToday,
  listedDays,
  extraQuery = "",
  locale,
  t,
}: {
  week: EarningsWeek;
  /** Hafta bağlantılarına eklenen öteki parametreler ("aralik=ay"). */
  extraQuery?: string;
  /** ET takvim günü. */
  today: string;
  readerToday: string;
  /** Aynı sayfadaki listenin kapsadığı günler: "+N Şirket Daha" o günün
      bölümüne (`#earnings-day-…`) iner. Liste alınamazsa Haftalık
      sekmenin gün gün takvimine gider. */
  listedDays?: ReadonlySet<string>;
  locale: Locale;
  t: Dictionary;
}) {
  const h = t.calendarVisuals.horizon;
  const w = t.earningsExtra.week;
  const thisMonday = currentWeekStart(today);
  const range = weekRangeLabel(week.monday, locale);
  const nav = (
    <HorizonWeekNav
      monday={week.monday}
      thisMonday={thisMonday}
      range={range}
      extraQuery={extraQuery}
      labels={{ prev: w.prevWeek, next: w.nextWeek, thisWeek: w.thisWeek, nav: h.weekNav }}
    />
  );
  /* SESSİZ HAFTA (10 Kasım). Takvim OKUNAMADIYSA boşluk iddiası basılmaz:
     varsayılan haftada panel yok, gezilen haftada tek satır hata. Varsayılan
     haftada takvim de boşsa (hiç açıklayan yok) panel yine basılmaz.
     Gezilen boş hafta beş sade günle çizilir (geri dönüş okları kalsın). */
  if (week.failed || (week.picked === 0 && week.total === 0 && week.monday === thisMonday)) {
    if (week.monday === thisMonday) return null;
    return (
      <Panel className={styles.panel}>
        <PanelHeader title={h.title} action={nav} />
        <DataError message={t.earningsWeek.errorTitle} hint={t.earningsWeek.errorHint} />
      </Panel>
    );
  }

  /* Pencere adı yalnız saati bilinen bilançoda ("Saati Belirsiz" yazılmaz:
     bilgi taşımayan künye, sahibinin "gereksiz detaylar" sözü). */
  const windowText: Record<ReportWindow, string | null> = {
    bmo: w.beforeOpen,
    dmh: t.earnings.duringMarket,
    amc: w.afterClose,
    other: null,
  };
  const scheduleByDate = new Map(week.schedule.map((day) => [day.date, day]));
  /* Günün TÜM açıklayanları: adıyla listelenenler + pencere pencere kalanlar
     (`week.schedule`, Haftalık sekmeyle aynı kaynak). Sütunun en büyükleri
     buradan seçilir, kayda değer süzgecinden değil: büyük şirket her
     durumda görünür, küçük fon başa geçmez. */
  const allRows = (date: string): ScheduleRow[] => {
    const entry = scheduleByDate.get(date);
    if (!entry) return [];
    return [...entry.listed, ...entry.rest.bmo, ...entry.rest.amc, ...entry.rest.other];
  };
  const countWord = (count: number) => (count === 1 ? h.dayCountOne : h.dayCountMany);

  const days: HorizonDay[] = week.days.map((day) => {
    const label = dayLabel(day.date, locale);
    const rows = day.closed ? [] : allRows(day.date);
    const total = day.closed ? 0 : Math.max(scheduleByDate.get(day.date)?.total ?? 0, rows.length);
    const top = dayTop(rows);
    const more = Math.max(0, total - top.length);
    return {
      date: day.date,
      weekday: label.weekday,
      dateText: label.day,
      today: day.date === readerToday,
      kind: day.closed ? "closed" : total === 0 ? "empty" : "open",
      count: total,
      countWord: countWord(total),
      rows: top.map((row) => ({
        symbol: row.symbol,
        name: row.name && row.name !== row.symbol ? row.name : null,
        /* Liste yuvası: yalnız depodaki logo, yoksa sakin harf karosu
           (gerekçe `listLogoSrc`, lib/logos.ts). */
        logoUrl: listLogoSrc(row.symbol),
        capText: row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : null,
        windowText: windowText[reportWindow(row.hour)],
        href: earningsHref(row.symbol),
      })),
      moreText: more > 0 ? h.moreCompanies.replace("{count}", String(more)) : null,
      /* Gezilen haftanın listesi de aynı sayfada. Yedek bağlantı ancak
         o günün listesi yüklenemeyince Haftalık sekmeye geçer. */
      moreHref:
        listedDays?.has(day.date)
          ? `#earnings-day-${day.date}`
          : `/bilancolar/hafta${week.monday === thisMonday ? "" : `?hafta=${week.monday}`}#week-schedule-${day.date}`,
    };
  });

  return (
    <Panel className={styles.panel} data-motion-reveal>
      <PanelHeader title={h.title} action={nav} />
      {/* TEPE CÜMLESİ YALNIZ BOŞ HAFTADA (21 Aralık 2026, sahibinin sözü:
          "gereksiz detaylar var"): sütunlar sayıyı ve bağlantıyı zaten
          çiziyor; cümle yalnız ekranda başka söz kalmayan boş haftada. */}
      {week.total === 0 && <p className={styles.lead}>{h.emptyWeek}</p>}
      {/* `key` hafta: gezinmede yeni hafta kısa bir girişle oturur. */}
      <HorizonGrid
        key={week.monday}
        monday={week.monday}
        days={days}
        labels={{ today: t.calendar.today, closed: h.closedShort, closedLabel: h.marketClosed, empty: h.emptyDay }}
      />
    </Panel>
  );
}
