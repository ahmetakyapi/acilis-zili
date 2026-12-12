"use client";

import { useState } from "react";
import { ArrowDown, Clock, MoonStars, SquaresFour, SunHorizon, TrendUp } from "@phosphor-icons/react/dist/ssr";
import { LogoImage } from "@/components/ui/LogoImage";
import type { WeekOverviewData } from "./week-overview";
import styles from "./WeekOverview.module.css";

const icons = { all: SquaresFour, bmo: SunHorizon, amc: MoonStars, other: Clock };
type Scope = keyof typeof icons;

/** Günün tamamı tek bağlantı. Seanslar yalnız infografiği süzer,
 * bağlantının gittiği günlük tabloda bütün şirketler okunabilir. */
export function WeekOverview({ data, labels, today }: {
  data: WeekOverviewData;
  labels: Record<Scope, string> & {
    sessions: string; list: string; peak: string; closed: string;
  };
  today: string;
}) {
  const [scope, setScope] = useState<Scope>("all");
  const active = data.filters.find((f) => f.key === scope)!;
  const lanes = data.filters.filter((f) => f.key !== "all" && f.count > 0);
  return (
    <div className={styles.overview}>
      <div className={styles.filters} role="group" aria-label={labels.sessions}>
        {data.filters.map(({ key, count }) => {
          const Icon = icons[key];
          return (
            <button key={key} type="button" data-session={key} aria-pressed={scope === key}
              disabled={!count} aria-controls="week-overview-days"
              onClick={() => setScope(key)}>
              <Icon weight="fill" size={19} aria-hidden />
              <span>{labels[key]}</span>
              <strong className="numeral">{count}</strong>
            </button>
          );
        })}
      </div>
      <ol className={styles.days} id="week-overview-days" aria-label={labels[scope]}>
        {data.days.map((day, index) => {
          const { count, logos } = day[scope];
          // Eşit zirvelerden yalnız birini seçmek aynı yükteki günü gizler.
          const peak = count > 0 && count === active.peak;
          const date = day.label.weekday + " " + day.label.day;
          const breakdown = lanes.map(({ key }) => labels[key] + " " + day[key].count).join(", ");
          const name = [
            labels.list.replace("{date}", date), labels[scope] + " " + count,
            peak && labels.peak, day.closed && labels.closed,
            scope === "all" && breakdown, ...logos.map((item) => item.symbol),
          ].filter(Boolean).join(" · ");
          return (
            <li key={day.date} data-peak={peak || undefined}>
              <a className={styles.day} href={"#week-schedule-" + day.date}
                aria-label={name} aria-current={today === day.date ? "date" : undefined}>
                <time dateTime={day.date}>
                  <strong>{day.label.weekday}</strong>
                  <span>{day.label.day}</span>
                </time>
                <span className={styles.magnitude}>
                  <b className="numeral">{count}</b>
                  {peak && <span className={styles.peak} title={labels.peak}>
                    <TrendUp size={16} weight="bold" aria-hidden /><span>{labels.peak}</span>
                  </span>}
                  <ArrowDown size={16} weight="bold" className={styles.arrow} aria-hidden />
                </span>
                <span className={styles.track} title={breakdown} aria-hidden>
                  {count > 0 && (
                    <span className="bar-fill" key={scope}
                      style={{ width: (100 * count / active.peak) + "%", animationDelay: "calc(" + index + " * var(--step))" }}>
                      {lanes.map(({ key }) => (scope === "all" || scope === key) && day[key].count > 0 && (
                        <i key={key} data-session={key} style={{ flexGrow: day[key].count }} />
                      ))}
                    </span>
                  )}
                </span>
                <span className={styles.companies} aria-hidden>
                  {logos.map(({ symbol, name, src }) => {
                    const fallback = <span className={styles.initials}>{symbol.slice(0, 2)}</span>;
                    return (
                      <span className={styles.company} title={name || symbol} key={symbol}>
                        {src ? <LogoImage src={src} px={40} boxClass={styles.logo + " bg-logo-plate"} fallback={fallback} /> : fallback}
                        <span className={styles.symbol}>{symbol}</span>
                      </span>
                    );
                  })}
                  {!count && day.closed && <span className={styles.closed}>{labels.closed}</span>}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <span role="status" className="sr-only">
        {labels[scope]} {active.count}. {data.days.map((d) => d.label.weekday + " " + d[scope].count).join(", ")}
      </span>
    </div>
  );
}
