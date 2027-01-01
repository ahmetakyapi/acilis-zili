"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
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
  /** Ekran okuyucu için tam gün adı: "Pazartesi 21 Ara". */
  label: string;
};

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
 * GÜN ŞERİDİ SADELEŞTİ (1 Ocak 2027; sahibinin sözü: "çok karışık duruyor …
 * google apple design systemleri gibi çok premium, anlaşılabilir"). 19
 * Aralık sürümünde karo beş katmandı: gün, sayı, üst üste üç logo ve adı
 * yazılmamış iki ikonlu sayı ("☾ 1", "◷ 8"); logolar 22 pikselde
 * okunmuyor, listede zaten bir daha geliyordu. Şimdi üç satır: gün + tarih,
 * sayı, sayının birimi; altında günün yoğunluğu tek çubukta (haftanın en
 * kalabalık gününe göre). 19 Aralık'ta çubuk "anlamı yazılı değil" diye
 * kalkmıştı; artık hemen üstünde sayısı ve birimi yazıyor.
 *
 * SEÇİM TEK İM: karolar kutusuz, seçilinin arkasında tek açık mavi zemin
 * günden güne KAYAR (`.marker`, yalnız `translate`). Koyu degrade karo
 * kalktı: ekranın en ağır lekesi geçmiş bir günün üstündeydi. Takip edilen
 * şirket yıldızı da karodan indi; tepe cümlesi ve satırın yıldızı söylüyor.
 */
export function AgendaView({
  days,
  initial,
  panels,
  labels,
  nextWeek,
}: {
  days: AgendaStripDay[];
  initial: string | null;
  panels: { date: string; node: ReactNode }[];
  labels: { days: string; today: string; closed: string; watching: string; nextDay: string; countCompanies: string; unitOne: string; unitMany: string; windows: Record<AgendaWindow, string> };
  /** Haftanın son dolu gününde "Sonraki Gün"ün yerine geçer. */
  nextWeek: { href: string; label: string; range: string } | null;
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

  const busiest = Math.max(1, ...days.map((day) => (day.closed ? 0 : day.total)));

  const pick = (date: string, focus = false) => {
    setActive(date);
    if (focus) tabs.current[days.findIndex((day) => day.date === date)]?.focus();
  };

  return (
    <div className={styles.view}>
      <div ref={strip} className={styles.strip} role="tablist" aria-label={labels.days} data-draw>
        <span aria-hidden className={styles.marker} style={{ "--at": index } as CSSProperties} />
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
                <>
                  <span aria-hidden className={`figure ${styles.dayCount}`}>{day.total > 0 ? day.total : "–"}</span>
                  <span aria-hidden className={styles.dayUnit}>{day.total > 0 ? (day.total === 1 ? labels.unitOne : labels.unitMany) : ""}</span>
                  <span aria-hidden className={`value-lane ${styles.dayLane}`}>
                    {day.total > 0 && (
                      <i className={`value-bar bar-fill ${styles.dayBar}`} style={{ left: 0, width: `${Math.max(12, Math.round((day.total / busiest) * 100))}%`, "--i": position } as CSSProperties} />
                    )}
                  </span>
                </>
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
          {!next && nextWeek && panel.date === current?.date && (
            <Link href={nextWeek.href} scroll={false} className={styles.nextDay}>
              <span>{nextWeek.label}</span>
              <span className={`figure ${styles.nextDayWhat}`}>{nextWeek.range}</span>
              <ArrowRight size={16} weight="bold" aria-hidden />
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}
