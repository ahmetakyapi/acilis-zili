import { Clock, MoonStars, Sun, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { LogoTile } from "@/components/ui/primitives";
import { AnalysisBadge } from "@/components/earnings/AnalysisBadge";
import type { AnalysisBadge as AnalysisBadgeData } from "@/lib/data";
import type { AgendaDayPlan, AgendaWindow } from "@/lib/earnings-agenda";
import { earningsHref } from "@/lib/earnings-company";
import { epsSurprise, type ScheduleDay, type ScheduleRow } from "@/lib/earnings-week";
import type { Dictionary, Locale } from "@/lib/i18n";
import { daysBetweenEt, SESSION_BOUNDS } from "@/lib/market-hours";
import { clockOf, timePair, zoneTag } from "@/lib/session-clock";
import { formatEtDateLong, formatMoneyCompact, formatPrice, currencyOption } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import styles from "./WeekAgenda.module.css";

const WINDOW_ICON: Record<AgendaWindow, typeof Clock> = { bmo: SunHorizon, dmh: Sun, amc: MoonStars, other: Clock };
/** Katlı gelmeden önce görünen rozet sayısı: 390'da üç sütun × iki sıra. */
const COMPACT_OPEN = 6;

/**
 * Seçili günün listesi (sunucuda; `AgendaView` yalnız görünürlüğü yönetir).
 *
 * GÜN BAŞLIĞI BİR KEZ: tarih + uzaklık rozeti tek satır, altında
 * satırların sütun künyesi ("Şirket" · "Piyasa Değeri · EPS"). Eski
 * listede her gün kendi büyük başlığı, rozeti ve sayacıyla tekrar
 * ediyordu; okur beş gün boyunca aynı kalıbı geçiyordu.
 *
 * PENCERE BAŞINA BİR GRUP: ikon + ad + sayı, sağda zilin saati
 * ("Açılış 17:30 TR"; bilançonun dakikası değil zilin saati, uydurma
 * kesinlik yok). Grubun içinde önce satırlar (logo · sembol · ad ·
 * piyasa değeri · EPS), sonra kalanlar aynı boyda rozet (logo yoksa iki
 * harf, `LogoTile`); altı rozetten fazlası yerinde açılan katlamada
 * (`FoldToggle`). "Saati Belirsiz 21" gibi uzun grup böylece iki sıra.
 *
 * BEKLENTİ KARNESİ YOK. Açıklamasız dört halka telefonda okunmuyordu;
 * karne sağlayıcıdan şirket başına çağrı da istiyor. Tam karne bilanço
 * sayfasında (satırın gittiği yer).
 */
export function AgendaDay({
  day,
  plan,
  today,
  watchSet,
  badges,
  locale,
  t,
}: {
  day: ScheduleDay;
  plan: AgendaDayPlan<ScheduleRow>;
  today: string;
  watchSet: ReadonlySet<string>;
  badges: Record<string, AnalysisBadgeData>;
  locale: Locale;
  t: Dictionary;
}) {
  const a = t.calendarVisuals.agenda;
  const away = daysBetweenEt(today, day.date);
  const relative =
    away === 0
      ? t.calendar.today
      : away === 1
        ? t.calendar.tomorrow
        : away === -1
          ? t.calendarVisuals.companyPage.lastYesterday
          : away < 0
            ? t.calendarVisuals.companyPage.lastDaysAgo.replace("{n}", String(-away))
            : `${away} ${t.calendar.daysAway}`;
  const zone = zoneTag(locale).primary;
  const bells = t.calendarVisuals.dayList;
  const clock: Record<AgendaWindow, string | null> = {
    bmo: `${bells.bellOpen.replace("{time}", timePair(day.date, clockOf(SESSION_BOUNDS.regularOpen), locale).primary)} ${zone}`,
    amc: `${bells.bellClose.replace("{time}", day.amcClock.primary)} ${zone}`,
    dmh: null,
    other: null,
  };
  const names: Record<AgendaWindow, string> = {
    bmo: t.earnings.beforeOpen,
    dmh: t.earnings.duringMarket,
    amc: t.earnings.afterClose,
    other: t.earnings.timeUnknown,
  };

  return (
    <section aria-labelledby={`ajanda-baslik-${day.date}`} className={styles.day}>
      <header className={styles.dayHead}>
        <h3 id={`ajanda-baslik-${day.date}`}>{formatEtDateLong(day.date, locale)}</h3>
        <span className={styles.relative} data-today={away === 0 || undefined}>{relative}</span>
        {/* Günün sayısı başlıkta yazılmaz: hemen üstündeki şerit karosunun
            en büyük puntosu; 360'ta başlığı ikinci satıra itiyordu. */}
      </header>

      {day.closed ? (
        <p className={styles.void}>{a.closedDay.replace("{name}", locale === "tr" ? day.closed.nameTr : day.closed.nameEn)}</p>
      ) : plan.total === 0 ? (
        <p className={styles.void}>{a.emptyDay}</p>
      ) : (
        <>
          {plan.groups.some((group) => group.featured.length > 0) && (
            <p aria-hidden className={styles.columns}>
              <span>{a.colCompany}</span>
              <span>{a.colFigures}</span>
            </p>
          )}
          {plan.groups.map((group) => {
            const Icon = WINDOW_ICON[group.window];
            const foldId = `ajanda-${day.date}-${group.window}`;
            return (
              <div key={group.window} className={styles.group} data-window={group.window}>
                <h4 className={styles.groupHead}>
                  <span aria-hidden className={styles.groupIcon}><Icon weight="bold" /></span>
                  <span className={styles.groupName}>{names[group.window]}</span>
                  <span className={`figure ${styles.groupCount}`}>{group.featured.length + group.compact.length}</span>
                  {clock[group.window] && <span className={`figure ${styles.groupClock}`}>{clock[group.window]}</span>}
                </h4>
                {group.featured.length > 0 && (
                  <ul className={styles.rows}>
                    {group.featured.map((row) => (
                      <CompanyRow key={row.symbol} row={row} watched={watchSet.has(row.symbol)} badge={badges[`${row.symbol}:${row.reportDate}`]} locale={locale} t={t} />
                    ))}
                  </ul>
                )}
                {group.compact.length > 0 && (
                  <FoldToggle
                    id={foldId}
                    narrow={false}
                    hiddenCount={Math.max(0, group.compact.length - COMPACT_OPEN)}
                    more={a.moreCompact.replace("{count}", String(group.compact.length - COMPACT_OPEN))}
                    less={a.lessCompact}
                  >
                    <ul className={styles.chips}>
                      {group.compact.map((row, position) => (
                        <li key={row.symbol} data-fold={position >= COMPACT_OPEN ? "" : undefined}>
                          <Link href={earningsHref(row.symbol)} prefetch={false} className={styles.chip} aria-label={`${row.symbol} ${row.name ?? ""}`.trim()}>
                            <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="sm" className={styles.chipLogo} />
                            <span className={styles.chipSymbol}>{row.symbol}</span>
                            {watchSet.has(row.symbol) && <span aria-hidden className={styles.chipStar}>★</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </FoldToggle>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

/** Öne çıkan şirket satırı: bilanço sayfasına giden tek bağlantı. Analiz
    rozeti kendi bağlantısını taşıdığı için satırın kardeşi (iç içe
    bağlantı geçersiz HTML). */
function CompanyRow({
  row,
  watched,
  badge,
  locale,
  t,
}: {
  row: ScheduleRow;
  watched: boolean;
  badge: AnalysisBadgeData | undefined;
  locale: Locale;
  t: Dictionary;
}) {
  const a = t.calendarVisuals.agenda;
  const currency = currencyOption(row.currency);
  const surprise = epsSurprise(row.epsActual, row.epsEstimate)?.direction ?? null;
  const reported = row.epsActual !== null;
  const eps = reported ? row.epsActual : row.epsEstimate;
  return (
    <li className={styles.row} data-watched={watched || undefined}>
      <Link href={earningsHref(row.symbol)} prefetch={false} className={styles.rowLink}>
        <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="md" className={styles.rowLogo} />
        <span className={styles.rowWho}>
          <span className={styles.rowSymbol}>
            {row.symbol}
            {watched && <span className={styles.rowStar} title={a.watching}>★</span>}
          </span>
          <span className={styles.rowName}>{row.estimated ? `${t.earningsSeason.company.estimatedTag} · ` : ""}{row.name ?? ""}</span>
        </span>
        <span className={styles.rowFigures}>
          <span className={`figure ${styles.rowCap}`}>{row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : "–"}</span>
          <span className={`figure ${styles.rowEps}`} data-dir={reported ? surprise ?? undefined : undefined}>
            <span className="sr-only">{reported ? a.reportedEps : a.estimateEps} </span>
            <span aria-hidden>EPS </span>
            {reported && surprise === "beat" && <span aria-hidden>▲ </span>}
            {reported && surprise === "miss" && <span aria-hidden>▼ </span>}
            {eps !== null ? formatPrice(eps, locale, { currency }) : "–"}
          </span>
        </span>
      </Link>
      {badge && <AnalysisBadge badge={badge} t={t} size="sm" compact className={styles.rowBadge} />}
    </li>
  );
}
