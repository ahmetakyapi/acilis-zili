import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { RollingFigure } from "@/components/ui/RollingFigure";
import {
  LogoTile,
  Skeleton,
  TimingChip,
  type LogoTileSize,
  type TimingTone,
} from "@/components/ui/primitives";
import { analysisHref } from "@/lib/analysis";
import type { AnalysisBadge as AnalysisBadgeData } from "@/lib/data";
import {
  dayLabel,
  epsSurprise,
  splitLane,
  tileTier,
  WEEK_DAYS,
  type ScheduleRow,
  type TileTier,
  type WeekDay,
} from "@/lib/earnings-week";
import type { Dictionary, Locale } from "@/lib/i18n";
import { SESSION_BOUNDS } from "@/lib/market-hours";
import { clockOf as hhmmOf, timePair, zoneTag } from "@/lib/session-clock";
import { etDateParts, formatMoneyCompact, formatPercent } from "@/lib/utils";
import styles from "./WeekBoard.module.css";
import { earningsHref } from "@/lib/earnings-company";

/**
 * Beş günlük takvim duvarı ve kahramandaki yoğunluk nabzı.
 *
 * ŞERİTLER GÜNLER ARASINDA AYNI HATTA. İlk sürümde her gün kendi kartıydı
 * ve şeritler içeriğe göre akıyordu: salı açılış öncesi boşsa çarşambanın
 * kapanış sonrası şeridi salının açılış öncesi yüksekliğinde başlıyordu,
 * yani "kapanış sonrası kim var" sorusu beş sütunda beş farklı yükseklikte
 * aranıyordu. Duvar artık bir ızgara: satırlar şerit (açılış öncesi,
 * kapanış sonrası, saati belirsiz), sütunlar gün; günler `subgrid` ile
 * aynı satır çizgilerini paylaşıyor. Geniş ekranda şeridin adı ve saati
 * solda bir kez yazılıyor; dar ekranda gün kartları alt alta ve şerit adı
 * her kartın içinde.
 *
 * SAAT "~" İLE ve penceresinin adıyla (CLAUDE.md "Veri dürüstlüğü" 1):
 * sağlayıcı yalnızca bmo/amc veriyor. Birincil saat okuyucunun dilinde
 * (TR'de İstanbul), öteki saat yanında künye olarak. ABD saat değişimi
 * pazar günü olduğu için bir iş haftasının saatleri beş günde aynı; sol
 * sütun ilk açık günün saatini yazıyor, hücreler yine kendi saatini taşıyor.
 *
 * Görseldeki karo tavanı (`LANE_CAP`) burada YOK: görsel yer darlığından
 * kırpıyor ve "+N" yazıyor; sayfa da kalabalık şeridi kısaltıyor
 * (`splitLane`, 18 Ekim) ama kalanı atmıyor, "+N" katlamasında açıyor.
 */

type LaneKey = "bmo" | "amc" | "other";

type LaneSpec = { key: LaneKey; tone: TimingTone; title: string };

function laneSpecs(t: Dictionary): LaneSpec[] {
  const w = t.earningsExtra.week;
  return [
    { key: "bmo", tone: "pre", title: w.beforeOpen },
    { key: "amc", tone: "post", title: w.afterClose },
    { key: "other", tone: "neutral", title: w.otherTime },
  ];
}

/* ŞERİDİ SINIRLAYAN ZİL, TİLDESİZ (29 Kasım, Tur 9; sahibinin sözü: "Burası
   bana çok karmaşık geliyor"). "~16:00 ~08:00 NY" yerine "Açılış 17:30 TR"
   (öteki dilim künye): gün listesinin saat karosu ve ufkun şerit başıyla
   aynı dil (`EarningsHorizon.tsx` → "PENCERE SAATİ ZİLLE"). Açılış öncesinin
   TİPİK saati (`bmoClock`, 08:00 ET) artık yazılmıyor; zil saati kesin. */
type BellClock = { text: string; alt: string };
function clockOf(day: WeekDay, key: LaneKey, locale: Locale, t: Dictionary): BellClock | null {
  const words = t.calendarVisuals.dayList;
  const tags = zoneTag(locale);
  const make = (word: string, pair: { primary: string; secondary: string }) => ({
    text: `${word.replace("{time}", pair.primary)} ${tags.primary}`,
    alt: `${pair.secondary} ${tags.secondary}`,
  });
  if (key === "bmo") return make(words.bellOpen, timePair(day.date, hhmmOf(SESSION_BOUNDS.regularOpen), locale));
  if (key === "amc") return make(words.bellClose, day.amcClock);
  return null;
}

function countOf(day: WeekDay): number {
  return day.bmo.length + day.amc.length + day.other.length;
}

export function WeekBoard({
  days,
  badges,
  watchSet,
  locale,
  t,
  today,
}: {
  days: WeekDay<ScheduleRow>[];
  /** `SEMBOL:TARİH` → yayımlanmış analiz; karo o zaman analize gider. */
  badges: Record<string, AnalysisBadgeData>;
  /** Okuyucunun takip ettikleri — karoda ★. */
  watchSet: ReadonlySet<string>;
  locale: Locale;
  t: Dictionary;
  /** ET takvim günü — haftanın içindeyse geçmiş günler sönük, bugün işaretli. */
  today: string;
}) {
  /* "Saati Belirsiz" satırı yalnızca haftada öyle bir şirket varsa açılıyor;
     yoksa beş sütunun altında boş bir şerit dururdu. */
  /* 10 Kasım (ikinci tur): kural ÜÇ şeride genişledi. Yalnız kapanış
     sonrası açıklanan haftada "Açılış Öncesi" satırı beş boş hücreydi;
     haftada hiç dolmayan şeridin satırı basılmaz (ufkun kuralı,
     `EarningsHorizon`). Tamamen boş haftada eksen iki ana şeritle kalır. */
  const filledLanes = laneSpecs(t).filter((lane) => days.some((day) => !day.closed && day[lane.key].length > 0));
  const lanes = filledLanes.length > 0 ? filledLanes : laneSpecs(t).filter((lane) => lane.key !== "other");
  /* BOŞ GÜN YER KAPLAMAZ (10 Kasım, ikinci tur; ufukla aynı dil). Beş eşit
     sütunda şirketsiz ya da kapalı gün, bütün şeritler boyunca taralı bir
     kutu ve ortasında "Kayda değer bilanço yok" yazısıydı: canlı haftada
     cuma 222×330 piksel (1440). Geniş ekranda boş günün sütunu dar bir
     şerit (`--wb-spine`), dolu günler kalan genişliği eşit paylaşır;
     tarama yalnız TAM TATİLDE kalır (kapalı piyasa bir bilgi), sıradan boş
     günde "0 Şirket" sayacı yeter. Ölçüm `WeekBoard.module.css` sonunda. */
  const tracks = ["max-content", ...days.map((day) => (day.closed || countOf(day) === 0 ? "var(--wb-spine)" : "minmax(0, 1fr)"))].join(" ");
  const peak = Math.max(1, ...days.map(countOf));
  const open = days.find((day) => !day.closed) ?? days[0];
  /* Karonun çizgisi HAFTANIN en büyüğüne göre, günün değil: gün ölçeğinde
     cuma günkü tek 12 milyarlık şirket tam çizgi alır ve çarşambanın
     trilyonluk şirketiyle aynı boyda görünürdü. */
  const weekPeak = Math.max(
    0,
    ...days.flatMap((day) => [...day.bmo, ...day.amc, ...day.other].map((row) => row.marketCap ?? 0)),
  );

  return (
    <div
      className={styles.board}
      style={{ "--lanes": lanes.length, "--tracks": tracks } as CSSProperties}
    >
      {/* Sol eksen: yalnızca geniş ekranda görünür, ekran okuyucudan gizli —
          her hücrenin içinde aynı ad `sr-only` olarak duruyor. */}
      <div className={styles.axis} aria-hidden>
        <span className={styles.axisHead} />
        {lanes.map((lane) => {
          const clock = open ? clockOf(open, lane.key, locale, t) : null;
          return (
            <span key={lane.key} className={styles.axisLane}>
              <TimingChip tone={lane.tone} size="sm">
                {lane.title}
              </TimingChip>
              {clock && (
                <span className={styles.axisClock}>
                  <span className="figure">{clock.text}</span>
                  <span className={`figure ${styles.axisClockAlt}`}>{clock.alt}</span>
                </span>
              )}
            </span>
          );
        })}
      </div>

      {days.map((day, index) => (
        <DayColumn
          key={day.date}
          day={day}
          lanes={lanes}
          peak={peak}
          weekPeak={weekPeak}
          badges={badges}
          watchSet={watchSet}
          index={index}
          locale={locale}
          t={t}
          today={today}
        />
      ))}
    </div>
  );
}

function DayColumn({
  day,
  lanes,
  peak,
  weekPeak,
  badges,
  watchSet,
  index,
  locale,
  t,
  today,
}: {
  day: WeekDay<ScheduleRow>;
  lanes: LaneSpec[];
  peak: number;
  weekPeak: number;
  badges: Record<string, AnalysisBadgeData>;
  watchSet: ReadonlySet<string>;
  index: number;
  locale: Locale;
  t: Dictionary;
  today: string;
}) {
  const w = t.earningsExtra.week;
  const label = dayLabel(day.date, locale);
  const count = countOf(day);
  /* Gün numarası display puntoda, ay yanında künye: takvim şeridinin ve
     yaklaşan bilançoların tarih karosuyla aynı parçalar (`etDateParts`). */
  const { day: dayNumber, month: monthShort } = etDateParts(day.date, locale);
  const state = day.date === today ? "today" : day.date < today ? "past" : "ahead";
  const empty = day.closed || count === 0;

  return (
    <section
      className={styles.day}
      aria-labelledby={`week-day-${day.date}`}
      data-state={state}
      data-empty={empty || undefined}
      data-closed={day.closed ? "" : undefined}
      style={{ "--i": index } as CSSProperties}
    >
      <header className={styles.dayHead}>
        <div className={styles.dayTitle}>
          {/* Gün başlığı bir h3: panelin h2'si "En Çok Beklenenler". */}
          <h3 id={`week-day-${day.date}`} className={styles.dayName}>
            <span className={styles.dayNameFull}>{label.weekday}</span>
            {/* Boş günün dar şeridinde kısa ad (geniş ekran; CSS biri gösterir). */}
            <span className={styles.dayNameShort}>{label.short}</span>
          </h3>
          {state === "today" && <span className={styles.todayTag}>{t.calendar.today}</span>}
        </div>
        <p className={styles.dayDate}>
          <span className={`figure ${styles.dayNumber}`}>{dayNumber}</span>
          <span className={styles.dayMonth}>{monthShort}</span>
          <span className={`figure ${styles.dayCount}`}>
            {w.countCompanies.replace("{count}", String(count))}
          </span>
        </p>
        {/* GÜNÜN YOĞUNLUĞU BİR UZUNLUK. En kalabalık gün tam dolu; sayı
            hemen üstünde yazılı, çubuk onu okumadan karşılaştırmak için
            (CLAUDE.md "karşılaştırılan her büyüklük bir de çizgi"). */}
        <span className={styles.density} aria-hidden>
          <span
            className={styles.densityFill}
            style={{ "--ratio": count / peak } as CSSProperties}
          />
        </span>
      </header>

      {empty ? (
        <p className={styles.dayEmpty}>{day.closed ? w.marketClosed : w.emptyDay}</p>
      ) : (
        lanes.map((lane) => (
          <Lane
            key={lane.key}
            lane={lane}
            rows={day[lane.key]}
            clock={clockOf(day, lane.key, locale, t)}
            weekPeak={weekPeak}
            badges={badges}
            watchSet={watchSet}
            locale={locale}
            t={t}
          />
        ))
      )}
    </section>
  );
}

/**
 * ŞERİT BİR LOGO MOZAİĞİ, LİSTE DEĞİL (29 Eylül). Şerit 48 piksellik
 * satırlardan bir listeydi: logo, sembol, ad, piyasa değeri — dört şirketin
 * dördü de aynı boyda ve "hangisi haftanın olayı" sorusu sayı okunarak
 * cevaplanıyordu. Earnings Whispers'ın haftalık ızgarası bu soruyu logoyla
 * cevaplıyor ama ölçütünü söylemiyor. Burada karo boyu ölçütün kendisi
 * (`tileTier`, piyasa değeri üç basamak) ve karonun altındaki çizgi sürekli
 * büyüklük: haftanın en büyüğüne göre uzunluk. Sıra şerit içinde büyükten
 * küçüğe (`buildWeek`).
 *
 * KARO YATAY, ŞERİT TAVANLI (18 Ekim). Sahibinin isteği: "büyük ekranda
 * haftayı kaydırmadan göreyim". Karo logonun ALTINA sembol ve değer dizen
 * 90 piksellik bir kuleydi; artık logo solda, sembol ve değer yanında tek
 * blok. Büyük karo (≥500 milyar) satırın tamamını alıp adını yazmaya devam
 * ediyor — haftanın olayı hâlâ bir bakışta. Şerit en fazla altı hücre
 * gösteriyor (`splitLane`); kalanı "+N" katlaması, özetinde gizlenen
 * şirketlerin logoları. Ölçüm `WeekBoard.module.css` → `.tiles`.
 *
 * Tıklama bilançonun analizine gider, analiz yoksa şirket sayfasına: haftanın
 * geçmiş günlerinde okuyucunun aradığı şey açıklamanın ne dediği.
 */
function Lane({
  lane,
  rows,
  clock,
  weekPeak,
  badges,
  watchSet,
  locale,
  t,
}: {
  lane: LaneSpec;
  rows: ScheduleRow[];
  clock: BellClock | null;
  weekPeak: number;
  badges: Record<string, AnalysisBadgeData>;
  watchSet: ReadonlySet<string>;
  locale: Locale;
  t: Dictionary;
}) {
  const e = t.earningsWeek;
  const { visible, hidden } = splitLane(rows);
  const tile = (row: ScheduleRow, order: number) => (
    <Tile
      key={row.symbol}
      row={row}
      order={order}
      weekPeak={weekPeak}
      badge={badges[`${row.symbol}:${row.reportDate}`]}
      watched={watchSet.has(row.symbol)}
      locale={locale}
      t={t}
    />
  );
  return (
    <div className={styles.lane} data-lane={lane.key} data-filled={rows.length > 0 || undefined}>
      {/* Dar ekranda görünen şerit başlığı; geniş ekranda sol eksen aynı
          işi yapıyor ve bu satır yalnızca ekran okuyucuya kalıyor. */}
      <p className={styles.laneHead}>
        <TimingChip tone={lane.tone} size="sm">
          {lane.title}
        </TimingChip>
        {clock && (
          <>
            <span className={`figure ${styles.laneClock}`}>{clock.text}</span>
            <span className={`figure ${styles.laneClockAlt}`}>{clock.alt}</span>
          </>
        )}
      </p>
      {visible.length > 0 && (
        <ul className={styles.tiles}>{visible.map((row, index) => tile(row, index))}</ul>
      )}
      {hidden.length > 0 && (
        /* Katlama bastığın yerde açılır (`ExpandInPlace`): özet yerinde
           kalıyor, gizli karolar altına iniyor, özetin yazısı "Daha Az"a
           dönüyor. Yerel `details`: JavaScript'siz de açılıyor. */
        <details className={styles.more}>
          <summary className={styles.moreSummary}>
            <span className={styles.moreLogos} aria-hidden>
              {hidden.slice(0, 3).map((row) => (
                <LogoTile
                  key={row.symbol}
                  symbol={row.symbol}
                  logoUrl={row.logoUrl}
                  size="xs"
                  className={styles.moreLogo}
                />
              ))}
            </span>
            <span className={styles.moreOpen}>
              {e.moreTiles.replace("{count}", String(hidden.length))}
            </span>
            <span className={styles.moreClose}>{e.lessTiles}</span>
          </summary>
          <ul className={styles.tiles}>{hidden.map((row, index) => tile(row, index))}</ul>
        </details>
      )}
    </div>
  );
}

/* Logo basamağı karoyla birlikte küçüldü (18 Ekim): yatay karoda logo
   satırın yüksekliğini belirliyor; 44 piksellik logo büyük karoyu yeniden
   kuleye çevirirdi. */
const TILE_LOGO: Record<TileTier, LogoTileSize> = { xl: "md", lg: "sm", md: "xs" };

function Tile({
  row,
  order,
  weekPeak,
  badge,
  watched,
  locale,
  t,
}: {
  row: ScheduleRow;
  /** Şerit içindeki sıra — giriş kademesinin adımı. */
  order: number;
  weekPeak: number;
  badge: AnalysisBadgeData | undefined;
  watched: boolean;
  locale: Locale;
  t: Dictionary;
}) {
  const e = t.earningsWeek;
  const tier = tileTier(row.marketCap);
  const surprise = epsSurprise(row.epsActual, row.epsEstimate);
  const cap = row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : null;
  const verdict = surprise ? e[surprise.direction] : null;
  /* Yarım karoda "Analiz" yazısı sığmıyor, nokta oluyor; sözlü hâli burada. */
  const label = [row.symbol, row.name, cap, verdict, badge ? e.analysis : null]
    .filter(Boolean)
    .join(" · ");
  /* Çizgi en az 4 piksel: 10 milyarlık bir şirket 1,2 trilyonluk haftada
     %0,8 — sıfır uzunluk "değeri yok" gibi okunurdu. */
  const ratio = row.marketCap !== null && weekPeak > 0 ? row.marketCap / weekPeak : 0;

  return (
    <li className={styles.tileItem} data-tier={tier} style={{ "--j": order } as CSSProperties}>
      <Link
        /* Analizi yoksa şirketin bilanço sayfası (24 Ekim) — gerekçe EarningsCalendar. */
        href={badge ? analysisHref(badge.symbol, badge.period) : earningsHref(row.symbol)}
        prefetch={false}
        className={styles.tile}
        aria-label={label}
        data-week-tile
        data-cc={row.symbol}
      >
        <LogoTile
          symbol={row.symbol}
          logoUrl={row.logoUrl}
          size={TILE_LOGO[tier]}
          className={styles.tileLogo}
        />
        <span className={styles.tileText}>
          <span className={styles.tileSymbol}>
            {watched && (
              <span aria-hidden className={styles.tileStar}>
                ★
              </span>
            )}
            {row.symbol}
          </span>
          {tier === "xl" && row.name && <span className={styles.tileName}>{row.name}</span>}
          {cap && <span className={`figure ${styles.tileCap}`}>{cap}</span>}
        </span>
        {surprise && (
          /* Küçük karoda yüzde sığmıyor; sonuç 6 piksellik renkli NOKTAYDI
             ve beat/miss yalnız renkten okunuyordu (kırmızı-yeşil ayırt
             edemeyen okuyucuya hiçbir şey söylemiyordu). Nokta yön glifine
             döndü (14 Ekim): biçim + renk birlikte. `aria-hidden` duruyor —
             sonucun sözlü hâli karonun kendi etiketinde (`verdict`). Yarım
             karo (18 Ekim'den beri orta basamak da) yalnız glif basıyor. */
          <span className={styles.tileResult} data-dir={surprise.direction} aria-hidden>
            {tier === "xl" && surprise.ratio !== null
              ? formatPercent(surprise.ratio * 100, locale, 0)
              : surprise.direction === "beat" ? "▲" : surprise.direction === "miss" ? "▼" : "="}
          </span>
        )}
        {/* Yarım karoda rozet yalnız nokta: içine "Analiz" yazılıp
            `color: transparent` + `overflow: hidden` ile 7 piksele
            kırpılıyordu (olc.mjs, her genişlikte "kırpık 31 px"). Nokta artık
            boş öğe; sözlü hâli yine bağlantının etiketinde (`label`). */}
        {badge && <span className={styles.tileBadge} aria-hidden>{tier === "xl" ? e.analysis : null}</span>}
        <span className={styles.tileBar} aria-hidden>
          <span style={{ "--ratio": ratio } as CSSProperties} />
        </span>
      </Link>
    </li>
  );
}

/* ---------------------------------------------------------------------------
   Kahramanın görseli — haftanın nabzı
   --------------------------------------------------------------------------- */

/**
 * Beş sütunluk yoğunluk grafiği: her gün, açılış öncesi ve kapanış sonrası
 * iki katman halinde, en kalabalık güne göre ölçekli.
 *
 * ÖLÇÜLER BURADA, PANELDE DEĞİL. Panonun altında dört kutuluk bir ölçü
 * şeridi vardı (şirket, açılış öncesi, kapanış sonrası, en yoğun gün) ve
 * aynı dört sayı artık bu grafiğin kendisi: toplam büyük puntoyla, şerit
 * sayıları lejantta, en yoğun gün sütununun üstünde. Aynı sayının iki
 * yerde durması yerine bir kez ve bir şekille.
 *
 * Sütunlar yüklemede sıfırdan büyüyor (CSS, kahraman ilk ekranda ve
 * `MotionExperience` ilk ekrandaki öğeye dokunmuyor); hareketi azaltan
 * okuyucu son hâli görüyor.
 */
export function WeekPulse({
  days,
  picked,
  locale,
  t,
}: {
  days: WeekDay[];
  picked: number;
  locale: Locale;
  t: Dictionary;
}) {
  const w = t.earningsExtra.week;
  const counts = days.map(countOf);
  const peak = Math.max(0, ...counts);
  /* En yoğun gün yalnızca bir gün öne çıkıyorsa işaretleniyor: eşitlikte
     "Salı" demek, Perşembe'yi de aynı sayıyla saklamak olurdu. */
  const busiest =
    peak > 0 && counts.filter((count) => count === peak).length === 1 ? counts.indexOf(peak) : -1;
  const bmo = days.reduce((sum, day) => sum + day.bmo.length, 0);
  const amc = days.reduce((sum, day) => sum + day.amc.length, 0);
  const other = days.reduce((sum, day) => sum + day.other.length, 0);
  const scale = Math.max(1, peak);

  return (
    <div className={styles.pulse}>
      <div className={styles.pulseTop}>
        {/* Panel başlığının kalıbı (`PanelHeader` ile aynı sınıflar, 25 Ekim):
            nabız kapaktan kendi paneline indi ve başlığı yandaki panellerle
            aynı kademede. */}
        <h2 className={`${styles.pulseTitle} display-ink display-ink-tight w-fit text-lead font-bold tracking-[-0.015em]`}>{w.pulseTitle}</h2>
        <p className={styles.pulseTotal}>
          <RollingFigure value={String(picked)} className={styles.pulseNumber} />
          <span>{w.statCompanies}</span>
        </p>
      </div>

      <ol className={styles.pulseBars} data-draw>
        {days.map((day, index) => {
          const label = dayLabel(day.date, locale);
          const total = counts[index];
          return (
            <li
              key={day.date}
              className={styles.pulseDay}
              data-peak={index === busiest || undefined}
              style={{ "--i": index } as CSSProperties}
            >
              <span aria-hidden className={`figure ${styles.pulseCount}`}>{day.closed ? "" : total}</span>
              <span className={styles.pulseColumn} aria-hidden>
                <span
                  className={styles.pulseStack}
                  style={{ "--h": total / scale } as CSSProperties}
                >
                  {day.amc.length > 0 && (
                    <span className={styles.segPost} style={{ flexGrow: day.amc.length }} />
                  )}
                  {day.other.length > 0 && (
                    <span className={styles.segOther} style={{ flexGrow: day.other.length }} />
                  )}
                  {day.bmo.length > 0 && (
                    <span className={styles.segPre} style={{ flexGrow: day.bmo.length }} />
                  )}
                </span>
              </span>
              <span className={styles.pulseLabel}>
                {total > 0 && !day.closed ? (
                  <a
                    href={`#week-day-${day.date}`}
                    aria-label={`${label.weekday} · ${w.countCompanies.replace("{count}", String(total))}`}
                  >
                    {label.short}
                  </a>
                ) : (
                  <>
                    <span className="sr-only">
                      {label.weekday} · {day.closed ? w.marketClosed : w.countCompanies.replace("{count}", "0")}
                    </span>
                    <span aria-hidden>{label.short}</span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      <dl className={styles.pulseLegend}>
        <div>
          <dt>
            <span className={styles.keyPre} aria-hidden />
            {w.statBeforeOpen}
          </dt>
          <dd className="figure">{bmo}</dd>
        </div>
        <div>
          <dt>
            <span className={styles.keyPost} aria-hidden />
            {w.statAfterClose}
          </dt>
          <dd className="figure">{amc}</dd>
        </div>
        {other > 0 && (
          <div>
            <dt>
              <span className={styles.keyOther} aria-hidden />
              {w.otherTime}
            </dt>
            <dd className="figure">{other}</dd>
          </div>
        )}
        {busiest >= 0 && (
          <div>
            <dt>{w.statBusiest}</dt>
            <dd>{dayLabel(days[busiest].date, locale).weekday}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/**
 * Nabzın yedeği — gerçek bileşenin AYNI kutuları, metinler görünmez.
 *
 * İlk yedek yalnızca yaklaşık iskelet kutuları çiziyordu ve gerçek nabızdan
 * 50 piksel kısaydı: veri inince kapak uzuyor, altındaki sekme çubuğu ve
 * hafta şeridi aşağı itiliyordu (1280'de CLS 0,14, ölçüldü). Artık aynı
 * sınıflar ve aynı satırlar basılıyor; yalnızca içerik `invisible`.
 */
export function WeekPulseSkeleton({ t }: { t: Dictionary }) {
  const w = t.earningsExtra.week;
  return (
    <div className={styles.pulse} aria-hidden>
      <div className={styles.pulseTop}>
        <p className={`${styles.pulseTitle} display-ink display-ink-tight w-fit text-lead font-bold tracking-[-0.015em]`}>{w.pulseTitle}</p>
        <p className={styles.pulseTotal}>
          <span className={`invisible ${styles.pulseNumber}`}>0</span>
          <span>{w.statCompanies}</span>
        </p>
      </div>
      <div className={styles.pulseBars}>
        {Array.from({ length: WEEK_DAYS }, (_, index) => (
          <div key={index} className={styles.pulseDay}>
            <span className={styles.pulseCount} />
            <span className={styles.pulseColumn} />
            <span className={`invisible ${styles.pulseLabel}`}>0</span>
          </div>
        ))}
      </div>
      {/* Telefonda lejant iki satıra sarıyor ("En Yoğun Gün" alta iniyor);
          yedek de orada iki satır. */}
      <div className={styles.pulseLegend}>
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-5 w-1/3 sm:hidden" />
      </div>
    </div>
  );
}

/** Panonun yedeği — beş sütun, gerçek duvarla aynı ızgara. */
export function WeekBoardSkeleton() {
  const ROWS = 2;
  return (
    <div className={styles.board} aria-hidden style={{ "--lanes": ROWS } as CSSProperties}>
      <div className={styles.axis}>
        <span className={styles.axisHead} />
        {Array.from({ length: ROWS }, (_, index) => (
          <span key={index} className={styles.axisLane}>
            <Skeleton className="h-5 w-24" />
          </span>
        ))}
      </div>
      {Array.from({ length: WEEK_DAYS }, (_, index) => (
        <div key={index} className={styles.day}>
          {/* Başlığın ızgara alanları gerçek başlığınkiler: yedek aynı
              yükseklikte durur, veri inince şeritler kaymaz. */}
          <div className={styles.dayHead}>
            <Skeleton className="h-8 w-9 [grid-area:number]" />
            <Skeleton className="h-4 w-20 [grid-area:title]" />
            <Skeleton className="h-3 w-12 [grid-area:month]" />
            <span className={styles.density} />
          </div>
          {Array.from({ length: ROWS }, (_, lane) => (
            <div key={lane} className={styles.lane}>
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
