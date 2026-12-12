import { Sparkle } from "@phosphor-icons/react/dist/ssr";
import calendar from "@/components/calendar/CalendarExperience.module.css";
import { ReleaseNote } from "@/components/calendar/ReleaseNote";
import { ImpactDots, Panel, PanelHeader } from "@/components/ui/primitives";
import type { Dictionary, Locale } from "@/lib/i18n";
import { deviationSpans, deviationVerdict, legendMark, releaseDeviation, seriesKey } from "@/lib/release-deviation";
import { DeviationLine } from "./DeviationLine";
import { compareReleased } from "@/lib/release-notes-core";
import { hasActual } from "@/lib/day-flow";
import type { Occurrence } from "@/lib/event-pages";
import { longDate } from "@/lib/market-answers";
import type { EconomicEventRow } from "@/lib/schema";
import { timePair, zoneTag } from "@/lib/session-clock";
import { cn, etDateParts, formatEventValue } from "@/lib/utils";
import styles from "./ReleasedData.module.css";

/**
 * Son Açıklanan Veriler (18 Ekim, sahibinin isteği: "veri açıklanınca
 * Claude notu"). Takvim ileriye bakıyor; açıklanan bir verinin "ne çıktı,
 * beklentiye göre nerede, genelde ne demek" sorusu ekranda cevapsızdı —
 * satır yalnızca üç sayı taşıyordu.
 *
 * Son on günün açıklanmış yüksek/orta etkili en çok dört verisi
 * (`pickReleased`, lib/release-notes-core.ts); hiç yoksa panel basılmaz.
 * Her kart: tarih ve saat (TR önce), başlık, üç değer, SAPMA ÇİZGİSİ, yön
 * künyesi ve Claude notu.
 *
 * SAPMA ÇİZGİSİ (25 Ekim). Üç değer sıfırdan başlayan üç çubuktu; 194 bin
 * ile 200 bin aynı boyda görünüyordu ve kartın sorusu ("beklentiye göre
 * nerede") çizimden okunmuyordu. Çizgi artık beklentiyi sıfır alıyor
 * (`releaseDeviation`, gerekçesi orada): ortada beklenti çizgisi, gri
 * çentik önceki, nokta gerçekleşen; nokta beklentiden kendi yerine bir kez
 * kayıyor (`data-motion-draw="travel"`, hareketi azaltana son kare).
 * Altındaki künye farkı birimiyle söylüyor: "Beklentinin 6 Bin Altında".
 *
 * RENK YALNIZ YÖN, YARGI DEĞİL. Yüksek işsizlik başvurusu da "üstünde"dir;
 * yeşil "iyi" demek değil, "beklentinin üstünde" demek. Bu yüzden renk tek
 * taşıyıcı değil: künye yönü sözle ve ▲/▼ ile yazıyor, rayın iki ucu
 * "Altında"/"Üstünde" diye adlı, panelin dibindeki satır kuralı açıkça
 * söylüyor. Yön ve rozet, Claude'a verilen `vsForecast` ile aynı
 * fonksiyondan (`compareReleased`).
 *
 * Değerler VERİTABANINDAKİ satırdan: notu yazan uç da oradan okuyor; ekrandaki
 * sayı ile notta geçen sayı aynı kaynaktan gelir.
 */
export function ReleasedData({
  events,
  notes = false,
  history = false,
  locale,
  t,
}: ({
  events: EconomicEventRow[]; notes: boolean; history?: false;
} | {
  /** Bir olayın son açıklamaları. Tarihler okuyucunun takviminde.
      Eski veri için bugünün notu ve son on gün künyesi gösterilmez. */
  events: (Occurrence & { date: string })[]; history: true; notes?: false;
}) & {
  locale: Locale;
  t: Dictionary;
}) {
  if (events.length === 0) return null;
  const c = t.calendar;
  const v = t.calendarVisuals.released;
  const tags = zoneTag(locale);
  const impactLabel: Record<string, string> = { high: c.impactHigh, medium: c.impactMedium, low: c.impactLow };
  const weekday = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { weekday: "short", timeZone: "UTC" });
  const anyLine = events.some((event) => releaseDeviation(event.actual, event.forecast, event.previous) !== null);
  /* Aynı serinin kartları ortak ölçekte (gerekçe `lib/release-deviation.ts`). */
  /* Olay sayfasında farklı kaynak önekleri aynı seriyi anlatır. Yalnız
     birimleri de aynı olan açıklamaların sapmaları karşılaştırılır. */
  const scaleOf = (event: EconomicEventRow | Occurrence) => history ? event.unit ?? "" : seriesKey(event.slug);
  const spans = deviationSpans(history ? events.map((event) => ({ ...event, slug: scaleOf(event) })) : events);
  const titleOf = (event: EconomicEventRow | Occurrence) => locale === "tr" ? event.titleTr : event.titleEn;
  const repeatTitle = history && events.every((event) => titleOf(event) === titleOf(events[0]));

  return (
    <Panel className={styles.panel} data-motion-reveal>
      <PanelHeader
        title={history ? t.eventPages.recentTitle : c.releasedTitle}
        meta={history && !repeatTitle ? undefined : <span className={styles.meta}>{history ? titleOf(events[0]) : c.releasedWindow}</span>}
        action={notes ? <Sparkle className={styles.icon} size={18} weight="duotone" aria-hidden /> : undefined}
        className={calendar.panelHead}
      />
      <ol className={styles.cards} data-count={events.length}>
        {events.map((event) => {
          const { day, month } = etDateParts(event.eventDate, locale);
          const times = event.eventTimeEt ? timePair(event.eventDate, event.eventTimeEt, locale) : null;
          const deviation = releaseDeviation(event.actual, event.forecast, event.previous, { span: spans.get(scaleOf(event)) });
          const vsForecast = compareReleased(event.actual, event.forecast);
          const vsPrevious = compareReleased(event.actual, event.previous);
          /* Çizgi yoksa (düz sayı değil) eski rozet: yön sözle, farksız. */
          const fallback = vsForecast ? c.releasedVsForecast[vsForecast] : vsPrevious ? c.releasedVsPrevious[vsPrevious] : null;
          const rows = ([
            { key: "actual", label: c.actual, value: event.actual },
            { key: "forecast", label: c.forecast, value: event.forecast },
            { key: "previous", label: c.previous, value: event.previous },
          ] as const).filter((row) => hasActual(row.value));
          return (
            <li key={`${event.slug}-${event.eventDate}`} className={styles.card}>
              {"date" in event ? (
                <time className={cn(styles.when, "numeral")} dateTime={event.date}>{longDate(event.date, locale)}</time>
              ) : (
                <div className={styles.cardHead}>
                  <span className={cn(styles.when, "numeral")}>
                    {day} {month} {weekday.format(new Date(`${event.eventDate}T12:00:00Z`))}
                    {times && (
                      <>
                        <span aria-hidden> · </span>
                        {times.primary} {tags.primary}
                      </>
                    )}
                  </span>
                  <ImpactDots importance={event.importance} label={impactLabel[event.importance] ?? event.importance} />
                </div>
              )}
              {!repeatTitle && <p className={styles.title}>{titleOf(event)}</p>}
              {/* ÜÇ DEĞER YAN YANA, işaretleri çizginin lejantı: nokta
                  gerçekleşen, dik çizgi beklenti, gri çentik önceki. Sayı
                  metinde duruyor; çizgi onun konum hâli (`aria-hidden`). */}
              <dl className={styles.figures}>
                {rows.map((row) => {
                  /* İşaret tabandan (`legendMark`, 6 Kasım, inceleme). */
                  const mark = legendMark(row.key, deviation);
                  return (
                    <div key={row.key} className={styles.figure} data-kind={row.key} data-dir={row.key === "actual" ? deviation?.direction : undefined}>
                      <dt className={styles.figureLabel}>
                        {mark && <i aria-hidden className={styles.key} data-mark={mark} />}
                        {row.label}
                      </dt>
                      <dd className={cn(styles.figureValue, "numeral")}>{formatEventValue(row.value, event.unit, locale) ?? row.value}</dd>
                    </div>
                  );
                })}
              </dl>
              {deviation ? (
                <>
                  <DeviationLine deviation={deviation} below={v.sideBelow} above={v.sideAbove} baseLabel={deviation.base === "forecast" ? c.forecast : c.previous} />
                  <p className={styles.verdictLine}>
                    <span className={styles.verdict} data-dir={deviation.direction}>
                      {deviation.direction !== "inline" && (
                        <span aria-hidden className={styles.glyph}>
                          {deviation.direction === "above" ? "▲" : "▼"}
                        </span>
                      )}
                      {deviationVerdict(deviation, event.unit, locale, v, "base")}
                    </span>
                    {deviation.previousDirection && deviation.previousDiff !== null && (
                      <span className={styles.verdictSecondary}>{deviationVerdict(deviation, event.unit, locale, v, "previous")}</span>
                    )}
                  </p>
                </>
              ) : (
                fallback && <span className={styles.verdictPill}>{fallback}</span>
              )}
              {notes && "id" in event && (
                <ReleaseNote
                  id={event.id}
                  locale={locale}
                  labels={{ context: c.releasedContext, loading: c.releasedLoading, unavailable: c.releasedUnavailable }}
                />
              )}
            </li>
          );
        })}
      </ol>
      {(anyLine || notes) && (
        <div className={calendar.foot}>
          {anyLine && <p>{v.legend}</p>}
          {notes && <p>{c.releasedDisclosure}</p>}
        </div>
      )}
    </Panel>
  );
}

/* Künye metni (`deviationVerdict`) ve sapma çizgisi (`DeviationLine`) 6
   Kasım'da ortak modüllere taşındı: ana sayfanın "Bugünün Akışı" da aynı
   veriye aynı çizgiyi ve cümleyi basıyor. */
