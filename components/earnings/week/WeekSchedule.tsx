import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { AnalysisBadge } from "@/components/earnings/AnalysisBadge";
import { timingOf } from "@/components/earnings/EarningsCalendar";
import { reportWindow } from "@/components/earnings/horizon/selection";
import { LogoTile, TimingChip } from "@/components/ui/primitives";
import type { AnalysisBadge as AnalysisBadgeData } from "@/lib/data";
import { epsSurprise, laneOf, type ScheduleDay, type ScheduleRow } from "@/lib/earnings-week";
import type { Dictionary, Locale } from "@/lib/i18n";
import { SESSION_BOUNDS } from "@/lib/market-hours";
import { clockOf, timePair, zoneTag } from "@/lib/session-clock";
import { cn, formatEtDateLong, formatMoneyCompact, formatPercent, formatPrice, NO_VALUE, currencyOption } from "@/lib/utils";
import { earningsHref } from "@/lib/earnings-company";
import { listLogoSrc } from "@/lib/logos";
import { splitDayRows } from "./day-split";
import { OtherCompanies } from "./OtherCompanies";
import styles from "./WeekSchedule.module.css";

/**
 * Haftanın Takvimi — `/bilancolar/hafta` sekmesinin gün gün tablosu.
 *
 * TAKVİM SEKMESİNİ TEKRAR ETMİYOR, TAMAMLIYOR. `/bilancolar` bugünden ileri
 * kayan bir pencere; geçmiş günü göstermiyor. Bu panel sabit bir
 * pazartesi–cuma ve TABLO dili: satırlar aynı sütunlarda, yani beş günün
 * EPS beklentisi aynı hatta okunuyor. Haftanın geçmiş günlerinde gerçekleşen
 * EPS ve beklentiden sapma da burada. Sütun yalnızca haftada en az bir
 * gerçekleşen varsa açılıyor; gelecek bir haftada boş bir sütun olurdu.
 *
 * YENİDEN KURULUM (21 Aralık 2026, sahibinin sözleri: "Cok karisik ve hic
 * gorsel durmuyo iyilestirmemiz gerek bu kabul edilemez", "aylik da
 * haftalik da falan hepsi tekrar kurgulanmali"). Gün iki kat
 * (`splitDayRows`, day-split.ts): ≥ 1 Mr $ olanlar ortak şirket satırı
 * kalıbında (logo · sembol/ad · pencere · EPS · gelir · değer), kalanlar
 * tek "Diğer N Şirket" açılırında sade satır (`OtherCompanies`). Pencere
 * pencere sembol çip kümeleri (`AlsoReporting`) ve piyasa değeri çizgisi
 * kalktı; değer metin (ufukla aynı dil). Saati belirsiz bilançoda pencere
 * etiketi basılmıyor ("Saati Belirsiz" bilgi taşımıyor).
 *
 * TELEFONDA KAYDIRMA YOK (arayuz.md). Altı sütun 358 piksele sığmıyor;
 * satırın kendisi kırılıyor: üst satırda solda kimlik, sağda TEK değer
 * (gelir beklentisi, yoksa piyasa değeri), alt satırda pencere ve EPS.
 * Geniş ekranda (≥ 900) etiketler başlık satırına çıkıyor ve hücrelerde
 * yalnızca ekran okuyucuya kalıyor.
 *
 * Satır şirket sayfasına gider (`data-cc` ile şirket kartı); analiz rozeti
 * kendi bağlantısıyla üstte (`AnalysisBadge`, iç içe bağlantı yok).
 */
export function WeekSchedule({
  schedule,
  badges,
  watchSet,
  today,
  readerToday,
  locale,
  t,
}: {
  schedule: ScheduleDay[];
  badges: Record<string, AnalysisBadgeData>;
  watchSet: ReadonlySet<string>;
  today: string;
  readerToday: string;
  locale: Locale;
  t: Dictionary;
}) {
  const e = t.earningsWeek;
  const hasActuals = schedule.some((day) =>
    [...day.listed, ...day.rest.bmo, ...day.rest.amc, ...day.rest.other].some((row) => row.epsActual !== null),
  );

  return (
    <div className={styles.schedule} data-actuals={hasActuals || undefined}>
      <div className={styles.head} aria-hidden>
        <span>{e.colCompany}</span>
        <span>{e.colTime}</span>
        <span className={styles.num}>{e.colEps}</span>
        {hasActuals && <span className={styles.num}>{e.colEpsActual}</span>}
        <span className={styles.num}>{e.colRevenue}</span>
        <span className={styles.num}>{e.colCap}</span>
        <span className={styles.num}>{e.colAnalysis}</span>
      </div>
      {schedule.map((day) => (
        <DayBlock
          key={day.date}
          day={day}
          hasActuals={hasActuals}
          badges={badges}
          watchSet={watchSet}
          today={today}
          readerToday={readerToday}
          locale={locale}
          t={t}
        />
      ))}
    </div>
  );
}

function DayBlock({
  day,
  hasActuals,
  badges,
  watchSet,
  today,
  readerToday,
  locale,
  t,
}: {
  day: ScheduleDay;
  hasActuals: boolean;
  badges: Record<string, AnalysisBadgeData>;
  watchSet: ReadonlySet<string>;
  today: string;
  readerToday: string;
  locale: Locale;
  t: Dictionary;
}) {
  const e = t.earningsWeek;
  const w = t.earningsExtra.week;
  const h = t.calendarVisuals.horizon;
  const state = day.date === readerToday ? "today" : day.date < readerToday ? "past" : "ahead";
  const headingId = `week-schedule-${day.date}`;
  const { main, others } = splitDayRows([...day.listed, ...day.rest.bmo, ...day.rest.amc, ...day.rest.other]);
  const total = Math.max(day.total, main.length + others.length);
  const countWord = total === 1 ? h.dayCountOne : h.dayCountMany;
  const [before, after = ""] = countWord.split("{count}");
  const otherLabel = (others.length === 1 ? e.otherCompaniesOne : e.otherCompaniesMany).replace(
    "{count}",
    String(others.length),
  );

  return (
    <section className={styles.day} aria-labelledby={headingId} data-state={state}>
      <header className={styles.dayHead}>
        {/* Gün başlığı h3: panelin h2'si "Haftanın Takvimi". Tarihin
            tamamı ve gün adı başlıkta ("28 Eylül Pazartesi"), takvim
            sekmesinin gün başlığıyla aynı biçim. Sayı ufkun diliyle
            ("23 Bilanço"). */}
        <h3 id={headingId} className={styles.dayTitle}>
          {formatEtDateLong(day.date, locale)}
        </h3>
        {state === "today" && <span className={styles.todayTag}>{t.calendar.today}</span>}
        {!day.closed && total > 0 && (
          <span className={styles.dayCount}>
            {before}
            <b className="figure">{total}</b>
            {after}
          </span>
        )}
      </header>

      {day.closed ? (
        <p className={styles.dayEmpty}>{w.marketClosed}</p>
      ) : total === 0 ? (
        <p className={styles.dayEmpty}>{e.dayEmpty}</p>
      ) : (
        <>
          <ol className={styles.rows}>
            {main.map((row) => (
              <Row
                key={row.symbol}
                row={row}
                day={day}
                hasActuals={hasActuals}
                badge={badges[`${row.symbol}:${row.reportDate}`]}
                watched={watchSet.has(row.symbol)}
                today={today}
                locale={locale}
                t={t}
              />
            ))}
          </ol>
          <OtherCompanies
            label={otherLabel}
            rows={others.map((row) => ({
              symbol: row.symbol,
              name: row.name && row.name !== row.symbol ? row.name : null,
              logoUrl: listLogoSrc(row.symbol),
              capText: row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : null,
              href: earningsHref(row.symbol),
            }))}
          />
        </>
      )}
    </section>
  );
}

function Row({
  row,
  day,
  hasActuals,
  badge,
  watched,
  today,
  locale,
  t,
}: {
  row: ScheduleRow;
  day: ScheduleDay;
  hasActuals: boolean;
  badge: AnalysisBadgeData | undefined;
  watched: boolean;
  today: string;
  locale: Locale;
  t: Dictionary;
}) {
  const e = t.earningsWeek;
  /* SAATİ BELİRSİZSE ETİKET YOK (21 Aralık 2026, sahibinin "gereksiz
     detaylar" sözü): "Saati Belirsiz" çipi bilgi taşımıyordu. Seans içi
     (dmh) bilinen bir pencere, çipi kalır. */
  const known = reportWindow(row.hour) !== "other";
  const timing = known ? timingOf(row.hour, t) : null;
  const lane = laneOf(row.hour);
  /* ZİL SAATİ, TİLDESİZ (29 Kasım, Tur 9; sahibinin sözü: "Burası bana
     çok karmaşık geliyor"). Pencereyi sınırlayan zil sözle ("Kapanış
     00:00 TR"); tek saat, okurun saati. Bilançonun dakikası yazılmıyor
     (veri dürüstlüğü 1). */
  const bell =
    lane === "bmo"
      ? { word: t.calendarVisuals.dayList.bellOpen, pair: timePair(day.date, clockOf(SESSION_BOUNDS.regularOpen), locale) }
      : lane === "amc"
        ? { word: t.calendarVisuals.dayList.bellClose, pair: day.amcClock }
        : null;
  const surprise = epsSurprise(row.epsActual, row.epsEstimate);
  /* `currencyOption`: `currency` boş dize olabiliyor (gerekçe EarningsCalendar
     `cardFigures`). Tahminler ana borsanın parasında. */
  const eps =
    row.epsEstimate !== null ? formatPrice(row.epsEstimate, locale, { currency: currencyOption(row.currency) }) : null;
  const actual =
    row.epsActual !== null ? formatPrice(row.epsActual, locale, { currency: currencyOption(row.currency) }) : null;
  const revenue =
    row.revenueEstimate !== null ? formatMoneyCompact(row.revenueEstimate, locale, currencyOption(row.currency)) : null;
  const cap = row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : null;
  /* Telefonda sağdaki tek değer: gelir beklentisi, yoksa piyasa değeri. */
  const lead = revenue ? "revenue" : "cap";

  return (
    <li className={styles.row} data-sched-row data-lead={lead}>
      <Link
        /* Şirketin bilanço sayfası (24 Ekim) — gerekçe EarningsCalendar. */
        href={earningsHref(row.symbol)}
        prefetch={false}
        className={styles.cover}
        aria-label={row.name ? `${row.symbol} · ${row.name}` : row.symbol}
        data-cc={row.symbol}
      />
      <span className={styles.company}>
        {/* Liste yuvası: depodaki logo, yoksa sakin harf karosu (ufukla
            aynı, gerekçe `listLogoSrc`). */}
        <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="md" className={styles.logo} />
        <span className={styles.companyText}>
          <span className={styles.symbol}>
            {watched && (
              <span aria-hidden className={styles.star}>
                ★
              </span>
            )}
            {row.symbol}
          </span>
          {((row.name && row.name !== row.symbol) || row.estimated) && (
            <span className={styles.name}>
              {[row.estimated ? t.earningsSeason.company.estimatedTag : null, row.name !== row.symbol ? row.name : null].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
      </span>

      {/* Geniş ekranda `display: contents` (her biri kendi sütununda);
          telefonda ikinci satır: pencere · EPS · gerçekleşen. */}
      <span className={styles.meta}>
        <span className={styles.time}>
          {timing && (
            <TimingChip tone={timing.tone} size="sm">
              {timing.short}
            </TimingChip>
          )}
          {bell && (
            <span className={cn("figure", styles.clock)}>
              {bell.word.replace("{time}", bell.pair.primary)} {zoneTag(locale).primary}
            </span>
          )}
        </span>
        <span className={styles.fig} data-empty={eps ? undefined : ""}>
          <span className={styles.label}>{e.epsShort}</span>
          <span className={cn("figure", styles.value, !eps && styles.none)}>{eps ?? NO_VALUE}</span>
        </span>
        {/* BOŞ GERÇEKLEŞEN TELEFONDA BASILMIYOR (29 Kasım, Tur 9b; sahibinin
            onayı: "kalksın ve sadeleşsin"). Geniş ekranda sütun tablonun
            parçası, "–" başlığın altında hizalı bir boşluk. */}
        {hasActuals && (
          <span className={styles.fig} data-empty={actual ? undefined : ""}>
            <span className={styles.label}>{e.actualShort}</span>
            {actual ? (
              <span className={styles.actual}>
                <span className={cn("figure", styles.value)}>{actual}</span>
                {surprise && (
                  <span
                    className={cn("figure", styles.surprise)}
                    data-dir={surprise.direction}
                    title={e[surprise.direction]}
                  >
                    {surprise.ratio === null ? (
                      e[surprise.direction]
                    ) : (
                      <>
                        {formatPercent(surprise.ratio * 100, locale, 1)}
                        <span className="sr-only"> · {e[surprise.direction]}</span>
                      </>
                    )}
                  </span>
                )}
              </span>
            ) : (
              <span className={cn(styles.value, styles.none)}>
                {row.reportDate >= today ? e.pending : NO_VALUE}
              </span>
            )}
          </span>
        )}
      </span>

      <span className={cn(styles.fig, styles.revenue)}>
        <span className={styles.label}>{e.colRevenue}</span>
        <span className={cn("figure", styles.value, !revenue && styles.none)}>{revenue ?? NO_VALUE}</span>
      </span>
      <span className={cn(styles.fig, styles.cap)}>
        <span className={styles.label}>{e.colCap}</span>
        <span className={cn("figure", styles.value, !cap && styles.none)}>{cap ?? NO_VALUE}</span>
      </span>

      <span className={styles.analysis}>
        {badge && <AnalysisBadge badge={badge} t={t} size="sm" compact />}
      </span>
    </li>
  );
}
