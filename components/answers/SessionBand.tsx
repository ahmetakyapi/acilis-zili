import { Clock, MoonStars, PauseCircle, Sun, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { transitionClocks } from "@/components/calendar/session-band";
import type { Locale } from "@/lib/i18n";
import { longDate } from "@/lib/market-answers";
import type { SessionKey } from "@/lib/session-clock";
import styles from "./Answers.module.css";

export type SessionBandSegment = {
  key: SessionKey;
  name: string;
  /** Okura yazılan aralık — "17:30–00:00". */
  time: string;
  /** Seansın süresi (dakika): bandın eni bununla orantılı. */
  minutes: number;
};

/**
 * Günün seansları, süreleriyle orantılı tek şerit.
 *
 * `components/today/SessionRail` KULLANILMADI: o ray ana sayfanın gün
 * akışı deposuna (`day-flow-store`) bağlı bir istemci bileşeni; olay
 * rozetleri ve "şimdi" imi orada anlamlı. Buradaki soru yalnız "hangi
 * seans ne kadar sürüyor"; sunucuda basılan, durumsuz bir şerit yetiyor.
 * Dil aynı: asıl seans dolu mavi, kenar seanslar yumuşak dolgu.
 *
 * Şerit dekoratif değil ama bilgisi hemen altındaki tabloda sözle duruyor;
 * ekran okuyucuya tek cümle (`label`) okunur, parçalar gizlenir.
 */
export function SessionBand({ label, segments, current }: {
  label: string;
  segments: SessionBandSegment[];
  current?: SessionBandSegment["key"];
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={styles.band}
      data-draw
      style={{ gridTemplateColumns: segments.map((s) => `minmax(0,${s.minutes}fr)`).join(" ") }}
    >
      {segments.map((segment, index) => (
        <div key={segment.key} className={styles.seg} data-key={segment.key} data-current={current === segment.key || undefined} aria-hidden>
          <span className={`${styles.segBar} bar-fill`} style={{ animationDelay: `calc(${index} * var(--step))` }} />
          {segment.key !== "pause" && (
            <>
              <span className={styles.segName}>{segment.name}</span>
              <span className={`numeral ${styles.segTime}`}>{segment.time}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

const PHASE_ICON = {
  pre: SunHorizon,
  regular: Sun,
  after: SunHorizon,
  overnight: MoonStars,
  pause: PauseCircle,
  closed: Clock,
};

/** Gerçek geçiş anı iki kentte iki ayrı takvim gününe düşebilir.
 *  Daima tarih ve saati birlikte göster. */
export function SessionTransition({ title, phase, name, at, locale, labels }: {
  title: string;
  phase: SessionKey | "closed";
  name: string;
  at: Date;
  locale: Locale;
  labels: { colTr: string; colNy: string };
}) {
  const { tr, ny } = transitionClocks(at);
  const Icon = PHASE_ICON[phase];
  return (
    <div className={styles.transition}>
      <div className={styles.upNext}>
        <Icon aria-hidden size={26} weight="duotone" />
        <div>
          <span>{title}</span>
          <strong>{name}</strong>
        </div>
      </div>
      <dl className={styles.clocks}>
        {([["tr", labels.colTr, tr], ["ny", labels.colNy, ny]] as const).map(([key, label, clock]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <time className="numeral" dateTime={at.toISOString()}>
                <strong>{clock.time}</strong>
                <span>{longDate(clock.date, locale, { year: false })}</span>
              </time>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
