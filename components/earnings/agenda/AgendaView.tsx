"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Clock, MoonStars, Star, Sun, SunHorizon } from "@phosphor-icons/react";
import { LogoTile } from "@/components/ui/primitives";
import type { AgendaWindow } from "@/lib/earnings-agenda";
import styles from "./WeekAgenda.module.css";

export type AgendaStripDay = {
  date: string;
  weekday: string;
  /** "Pzt" */
  short: string;
  dayNumber: string;
  state: "past" | "today" | "ahead";
  closed: boolean;
  total: number;
  watched: number;
  split: { window: AgendaWindow; count: number }[];
  leaders: { symbol: string; logo: string | null }[];
  /** Ekran okuyucu için tam gün adı: "Pazartesi 21 Ara". */
  label: string;
};

export const WINDOW_ICON: Record<AgendaWindow, typeof Clock> = { bmo: SunHorizon, dmh: Sun, amc: MoonStars, other: Clock };

const TAB_ID = (date: string) => `ajanda-gun-${date}`;
const PANEL_ID = (date: string) => `ajanda-liste-${date}`;
/** Ana sayfanın "Bugünün Bilançoları" bağlantısı gün gün listenin çapasına
    (`#earnings-day-…`) iner; telefonda o liste gizli, ajanda aynı çapayı
    okuyup günü açar. */
const HASH = /^#earnings-day-(\d{4}-\d{2}-\d{2})$/;

/**
 * Ajandanın etkileşimli katmanı: gün şeridi (sekme listesi) ve seçili günün
 * paneli. Panellerin hepsi sunucuda çizilir (`AgendaDay`), burada yalnız
 * hangisinin açık olduğu tutulur; JS gelmeden açılış günü görünür.
 *
 * GÜN ŞERİDİ (gerekçe `WeekAgenda.tsx`). Karo 54–66 piksel (360–390):
 * gün + numara, günün sayısı (şeridin en büyük puntosu), en büyük üç
 * şirketin logosu üst üste, altında pencere ayrımı ikonla ("☀ 14",
 * "☾ 8"; iki satır, üç haneli sayı da sığsın). Seçili gün marka
 * degradesinde (`--mark-gradient`), bugün mavi kenar ve mavi gün adıyla,
 * tatil kesik kenarlı ve "Tatil" yazılı. Çubuk yok: eski yoğunluk
 * çubuğunun anlamı yazılı değildi, sayı aynı şeyi doğrudan söylüyor.
 */
export function AgendaView({
  days,
  initial,
  panels,
  labels,
}: {
  days: AgendaStripDay[];
  initial: string | null;
  panels: { date: string; node: ReactNode }[];
  labels: { days: string; today: string; closed: string; watching: string; nextDay: string; countCompanies: string; windows: Record<AgendaWindow, string> };
}) {
  const [active, setActive] = useState<string | null>(initial ?? days[0]?.date ?? null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fromHash = () => {
      const match = HASH.exec(window.location.hash);
      if (!match || !days.some((day) => day.date === match[1])) return;
      setActive(match[1]);
      strip.current?.scrollIntoView({ block: "start" });
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [days]);

  const index = Math.max(0, days.findIndex((day) => day.date === active));
  const current = days[index];
  const next = days.slice(index + 1).find((day) => !day.closed && day.total > 0) ?? null;

  const pick = (date: string, focus = false) => {
    setActive(date);
    if (focus) tabs.current[days.findIndex((day) => day.date === date)]?.focus();
  };

  return (
    <div className={styles.view}>
      <div ref={strip} className={styles.strip} role="tablist" aria-label={labels.days}>
        {days.map((day, position) => {
          const chosen = day.date === current?.date;
          return (
            <button
              key={day.date}
              ref={(node) => { tabs.current[position] = node; }}
              id={TAB_ID(day.date)}
              type="button"
              role="tab"
              aria-selected={chosen}
              aria-controls={PANEL_ID(day.date)}
              tabIndex={chosen ? 0 : -1}
              className={styles.dayCard}
              data-state={day.state}
              data-closed={day.closed || undefined}
              data-empty={(!day.closed && day.total === 0) || undefined}
              onClick={() => pick(day.date)}
              onKeyDown={(event) => {
                const target = event.key === "ArrowRight" ? (position + 1) % days.length
                  : event.key === "ArrowLeft" ? (position + days.length - 1) % days.length
                    : event.key === "Home" ? 0
                      : event.key === "End" ? days.length - 1 : null;
                if (target === null) return;
                event.preventDefault();
                pick(days[target].date, true);
              }}
            >
              <span className="sr-only">
                {/* Sayı birimiyle okunur ("14 Şirket"), birimsiz "14" değil (19 Aralık 2026). */}
                {[day.label, day.state === "today" && labels.today, day.closed ? labels.closed : labels.countCompanies.replace("{count}", String(day.total)),
                  ...day.split.map((part) => `${labels.windows[part.window]} ${part.count}`),
                  day.watched > 0 && `${labels.watching} ${day.watched}`].filter(Boolean).join(", ")}
              </span>
              <span aria-hidden className={styles.dayTop}>
                <span className={styles.dayName}>{day.short}</span>
                <span className={`figure ${styles.dayNumber}`}>{day.dayNumber}</span>
              </span>
              {day.closed ? (
                <span aria-hidden className={styles.dayClosed}>{labels.closed}</span>
              ) : (
                <span aria-hidden className={`figure ${styles.dayCount}`}>{day.total > 0 ? day.total : "–"}</span>
              )}
              <span aria-hidden className={styles.dayLogos}>
                {day.leaders.map((leader) => (
                  <LogoTile key={leader.symbol} symbol={leader.symbol} logoUrl={leader.logo} size="xs" className={styles.dayLogo} />
                ))}
              </span>
              <span aria-hidden className={styles.daySplit}>
                {day.split.map((part) => {
                  const Icon = WINDOW_ICON[part.window];
                  return (
                    <span key={part.window} className={styles.splitPart} data-window={part.window}>
                      <Icon weight="bold" />
                      <span className="figure">{part.count}</span>
                    </span>
                  );
                })}
              </span>
              {day.watched > 0 && (
                <span aria-hidden className={styles.dayStar}>
                  <Star weight="fill" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {panels.map((panel) => (
        <div
          key={panel.date}
          id={PANEL_ID(panel.date)}
          role="tabpanel"
          aria-labelledby={TAB_ID(panel.date)}
          hidden={panel.date !== current?.date}
          className={styles.dayPanel}
        >
          {panel.node}
          {next && panel.date === current?.date && (
            <button
              type="button"
              className={styles.nextDay}
              onClick={() => {
                pick(next.date);
                const top = strip.current?.getBoundingClientRect().top ?? 0;
                if (top < 0) strip.current?.scrollIntoView({ block: "start" });
              }}
            >
              <span>{labels.nextDay}</span>
              <span className={styles.nextDayWhat}>
                {next.label}
                <span aria-hidden> · </span>
                <span className="figure">{labels.countCompanies.replace("{count}", String(next.total))}</span>
              </span>
              <ArrowRight size={16} weight="bold" aria-hidden />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
