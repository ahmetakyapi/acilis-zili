import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { DataError, Panel, PanelHeader } from "@/components/ui/primitives";
import { AgendaDay } from "./AgendaDay";
import { AgendaView, type AgendaStripDay } from "./AgendaView";
import type { AnalysisBadge } from "@/lib/data";
import { agendaLead, busiestDay, initialAgendaDay, planAgendaDay, stripSplit } from "@/lib/earnings-agenda";
import { HORIZON_NAV_WEEKS, horizonWhen } from "@/lib/earnings-horizon";
import { currentWeekStart, dayLabel, weekRangeShort } from "@/lib/earnings-week";
import type { EarningsWeek } from "@/lib/earnings-week-data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { addEtDays } from "@/lib/market-hours";
import { etDateParts } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import styles from "./WeekAgenda.module.css";

/**
 * TELEFONUN HAFTALIK AJANDASI (19 Aralık 2026, mobil tur 3).
 *
 * Sahibinin sözü (390 ekran görüntüleriyle): "ne olduğu anlaşılmıyor,
 * deneyim çok kötü, kartlar çok kötü; bir bakışta haftayı anlayamıyoruz,
 * kayınca deneyim kötü". Eski telefon ekranı üç katmandı: ufkun gün
 * seçicisi (anlamı yazılmamış yoğunluk çubukları), seçili günün iki karosu
 * + açıklamasız dört halka + dört satırlık lejant, ve altında gün gün
 * tekrar eden başlıklarla logosuz sembol kutuları. Aynı gün üç kez, üç
 * ayrı dille anlatılıyordu (ölçüldü, 390, sahte veri: sayfa 8042 piksel).
 *
 * Şimdi tek akış: gün şeridi (gün, sayı, yoğunluk çubuğu) ve hemen altında
 * seçili günün TAM listesi — büyükler satır, kalanlar katlı (1 Ocak 2027
 * sadeleşmesi, gerekçe `AgendaView.tsx` ve `AgendaDay.tsx`). Gün değişince
 * liste yerinde değişir; başka gün bölümü, tekrar eden başlık, lejant yok.
 * Karar mantığı saf fonksiyonlarda: `lib/earnings-agenda.ts` (testi
 * `tests/earnings-agenda.test.ts`).
 *
 * Yalnız < 768 piksel. Geniş ekranda ufuk ızgarası ve gün gün liste
 * değişmedi (sayfa ikisini CSS ile ayırır — `takvim.module.css`).
 * Veri `getEarningsWeek` (Haftalık sekmeyle aynı okuma; yeni sorgu yok).
 */
export function WeekAgenda({
  week,
  today,
  readerToday,
  watchSet,
  badges,
  extraQuery = "",
  className,
  locale,
  t,
}: {
  week: EarningsWeek;
  /** ET takvim günü. */
  today: string;
  /** Okurun günü — "Bugün" rozeti ve açılış günü. */
  readerToday: string;
  watchSet: ReadonlySet<string>;
  badges: Record<string, AnalysisBadge>;
  /** Hafta bağlantılarına eklenen öteki parametreler ("aralik=ay"). */
  extraQuery?: string;
  className?: string;
  locale: Locale;
  t: Dictionary;
}) {
  const a = t.calendarVisuals.agenda;
  const h = t.calendarVisuals.horizon;
  const w = t.earningsExtra.week;
  const thisMonday = currentWeekStart(today);
  const range = weekRangeShort(week.monday, locale);
  const nav = <WeekSteps monday={week.monday} thisMonday={thisMonday} extraQuery={extraQuery} labels={{ prev: w.prevWeek, next: w.nextWeek, thisWeek: w.thisWeek, nav: a.weekNav }} />;

  if (week.failed) {
    return (
      <Panel className={`${styles.panel} ${className ?? ""}`}>
        <PanelHeader title={range} action={nav} />
        <DataError message={t.earningsWeek.errorTitle} hint={t.earningsWeek.errorHint} />
      </Panel>
    );
  }

  const hasLogo = (symbol: string) => listLogoSrc(symbol) !== null;
  const plans = week.schedule.map((day) => {
    const rows = [...day.listed, ...day.rest.bmo, ...day.rest.amc, ...day.rest.other];
    return { day, plan: planAgendaDay(rows, watchSet, hasLogo) };
  });

  const strip: AgendaStripDay[] = plans.map(({ day, plan }) => {
    const label = dayLabel(day.date, locale);
    const parts = etDateParts(day.date, locale);
    return {
      date: day.date,
      weekday: label.weekday,
      short: label.short,
      dayNumber: parts.day,
      state: day.date === readerToday ? "today" : day.date < readerToday ? "past" : "ahead",
      closed: day.closed !== null,
      total: plan.total,
      watched: plan.watched,
      /* Tatilde şerit yalnız "Tatil" der: o güne düşen kayıt (sağlayıcının
         tahmini tarihi) panelde, piyasa kapalı satırının altında değil. */
      split: day.closed ? [] : stripSplit(plan.counts),
      label: a.dayLabel.replace("{weekday}", label.weekday).replace("{day}", parts.day).replace("{month}", parts.month),
    };
  });

  const busiest = busiestDay(strip);
  const watched = plans.reduce((sum, { plan }) => sum + plan.watched, 0);
  const when = horizonWhen(week.monday, thisMonday, today);
  /* Başlık hafta aralığı: uzak haftada cümle aralığı ikinci kez yazmaz. */
  const head = { this: h.leadThis, next: h.leadNext, past: h.leadPast, earlier: a.leadEarlier, later: a.leadLater }[when];
  const numberFormat = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US");
  const lead = agendaLead({
    total: week.total,
    busiest: busiest?.weekday ?? null,
    watched,
    words: { head, busiest: a.busiest, watched: a.watched, empty: a.emptyWeek },
    formatCount: (value) => numberFormat.format(value),
  });

  /* İşlem günü (ET), okurun günü değil: Türkiye'de gece yarısı geçince
     kapanış sonrası bilançolar sürerken liste ertesi güne açılıyordu. */
  const initial = initialAgendaDay(strip, today);

  /* HAFTANIN SONUNDA SIRADAKİ HAFTA (1 Ocak 2027). Son dolu günde "Sonraki
     Gün" yoktu ve liste çıkmaza giriyordu; cuma tatilinde ekran zaten son
     güne açılıyor. Sınır başlıktaki okla aynı (`HORIZON_NAV_WEEKS`). */
  const following = addEtDays(week.monday, 7);
  const nextWeek =
    weekOffset(following, thisMonday) <= HORIZON_NAV_WEEKS
      ? { href: weekHref(following, thisMonday, extraQuery), label: w.nextWeek, range: weekRangeShort(following, locale) }
      : null;

  return (
    <Panel className={`${styles.panel} ${className ?? ""}`} data-motion-reveal>
      <PanelHeader title={range} action={nav} />
      <p className={styles.lead}>{lead}</p>
      {/* `key` hafta: gezinmede seçili gün önceki haftadan taşınmasın. */}
      <AgendaView
        key={week.monday}
        days={strip}
        initial={initial}
        labels={{ days: a.days, today: t.calendar.today, closed: h.closedShort, watching: a.watching, nextDay: a.nextDay, countCompanies: h.countCompanies, unitOne: a.unitOne, unitMany: a.unitMany, windows: windowNames(t) }}
        nextWeek={nextWeek}
        panels={plans.map(({ day, plan }) => ({
          date: day.date,
          node: (
            <AgendaDay
              day={day}
              plan={plan}
              today={readerToday}
              watchSet={watchSet}
              badges={badges}
              locale={locale}
              t={t}
            />
          ),
        }))}
      />
    </Panel>
  );
}

function weekOffset(monday: string, thisMonday: string): number {
  return Math.round((Date.parse(`${monday}T00:00:00Z`) - Date.parse(`${thisMonday}T00:00:00Z`)) / (7 * 86_400_000));
}

function weekHref(target: string, thisMonday: string, extraQuery: string): string {
  const params = new URLSearchParams(extraQuery);
  if (target === thisMonday) params.delete("hafta");
  else params.set("hafta", target);
  const query = params.toString();
  return query ? `/bilancolar?${query}` : "/bilancolar";
}

export function windowNames(t: Dictionary) {
  return {
    bmo: t.earnings.beforeOpen,
    dmh: t.earnings.duringMarket,
    amc: t.earnings.afterClose,
    other: t.earnings.timeUnknown,
  };
}

/** Başlığın sağındaki hafta adımı: başlığın kendisi hafta aralığı olduğu
    için ray yalnız iki ok (ufkun `HorizonWeekNav`ı aralığı rayın ortasında
    taşır; burada aynı bilgi iki kez yazılırdı). Adres `?hafta=`, sınır
    `HORIZON_NAV_WEEKS`, `scroll={false}` — ufukla aynı kurallar. */
function WeekSteps({
  monday,
  thisMonday,
  extraQuery,
  labels,
}: {
  monday: string;
  thisMonday: string;
  extraQuery: string;
  labels: { prev: string; next: string; thisWeek: string; nav: string };
}) {
  const href = (target: string) => weekHref(target, thisMonday, extraQuery);
  const offset = weekOffset(monday, thisMonday);
  const step = (dir: "prev" | "next") => {
    const Icon = dir === "prev" ? CaretLeft : CaretRight;
    const label = dir === "prev" ? labels.prev : labels.next;
    const open = dir === "prev" ? offset > -HORIZON_NAV_WEEKS : offset < HORIZON_NAV_WEEKS;
    return open ? (
      <Link href={href(addEtDays(monday, dir === "prev" ? -7 : 7))} scroll={false} className={`tap-44 ${styles.step}`} aria-label={label}>
        <Icon size={16} weight="bold" aria-hidden />
      </Link>
    ) : (
      <span className={styles.step} aria-disabled="true" aria-label={label}>
        <Icon size={16} weight="bold" aria-hidden />
      </span>
    );
  };
  return (
    <nav aria-label={labels.nav} className={styles.steps}>
      {monday !== thisMonday && (
        <Link href={href(thisMonday)} scroll={false} className={`tap-44 ${styles.home}`}>
          {labels.thisWeek}
        </Link>
      )}
      {step("prev")}
      {step("next")}
    </nav>
  );
}
