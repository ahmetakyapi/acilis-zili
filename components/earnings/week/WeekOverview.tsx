"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Clock, MoonStars, SquaresFour, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import type { ReportWindow } from "@/components/earnings/horizon/selection";
import type { WeekOverviewData } from "./week-overview";
import styles from "./WeekOverview.module.css";

const icons = { all: SquaresFour, bmo: SunHorizon, amc: MoonStars, other: Clock };
type Scope = keyof typeof icons;

type Labels = Record<Scope, string> & {
  sessions: string;
  /** "{date} için tam listeyi aç" — gün başlığının erişilebilir adı. */
  list: string;
  closed: string;
  closedShort: string;
  empty: string;
  today: string;
  dayCountOne: string;
  dayCountMany: string;
  more: string;
  windows: Record<Exclude<ReportWindow, "other">, string>;
};

/* HAFTA DEĞİŞİMİNİN YÖNÜ — ufkun kuralı (`HorizonGrid.tsx` → `lastMonday`):
   yeni hafta GELDİĞİ yönden kayar. Önceki hafta modül değişkeninde, çünkü
   bileşen haftayla (`Suspense key`) yeniden kuruluyor; yalnız istemcide ve
   yerleşim efektinde yazılıyor. */
let lastMonday: string | null = null;

/**
 * Haftalık sekmenin tepesi: beş gün, her günde o günün en büyük üç şirketi.
 *
 * YENİDEN KURULUM (21 Aralık 2026, sahibinin sözleri: "Cok karisik ve hic
 * gorsel durmuyo iyilestirmemiz gerek bu kabul edilemez", "aylik da
 * haftalik da falan hepsi tekrar kurgulanmali"). Gün sütunu büyük sayı +
 * çizgili seans oran çubuğu + "Zirve" rozeti + üç küçük logo idi; okur
 * çubuğun dilimlerini ve zirveyi çözmek zorundaydı. Şimdi Takvim
 * sekmesinin ufkuyla (`components/earnings/horizon/`) AYNI dil: gün kartı
 * (ad, tarih, "23 Bilanço"), içinde piyasa değerine göre en büyük üç şirket
 * (logo · sembol/ad · piyasa değeri, satır bağlantı), gerekirse "+N Şirket
 * Daha" (günün takvim bölümüne iner). Çubuk ve zirve kalktı.
 *
 * Seans süzgeci kalıyor ama sakin bir segment: sayılar düz metin, seçili
 * segment yükseltilmiş hap. Süzgeç kartların sayısını ve üç şirketi seçer;
 * saati belirsiz olanlar "Diğer Saatler"de.
 */
export function WeekOverview({ data, labels, today, monday }: {
  data: WeekOverviewData;
  labels: Labels;
  today: string;
  monday: string;
}) {
  const [scope, setScope] = useState<Scope>("all");
  const gridRef = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const previous = lastMonday;
    lastMonday = monday;
    if (previous && previous !== monday && gridRef.current) gridRef.current.dataset.from = monday > previous ? "next" : "prev";
  }, [monday]);

  const kinds = data.days.map((day) => (day.closed ? "closed" : day[scope].count === 0 ? "empty" : "open"));
  /* Geniş kapta açık gün eşit pay, tatil ve bilançosuz gün dar (ufkun
     şablonu). Dar ve orta kapta CSS kendi şablonunu kullanır. */
  const columns = kinds.map((kind) => (kind === "open" ? "minmax(0, 1fr)" : "minmax(92px, .42fr)")).join(" ");
  const active = data.filters.find((f) => f.key === scope)!;

  return (
    <div className={styles.overview}>
      <div className={styles.filters} role="group" aria-label={labels.sessions}>
        {data.filters.map(({ key, count }) => {
          const Icon = icons[key];
          return (
            <button key={key} type="button" data-session={key} aria-pressed={scope === key}
              disabled={!count} aria-controls="week-overview-days"
              onClick={() => setScope(key)}>
              <Icon weight="fill" size={16} aria-hidden />
              <span className={styles.filterLabel}>{labels[key]}</span>
              <b className="figure">{count}</b>
            </button>
          );
        })}
      </div>
      <div className={styles.daysFrame}>
        {/* `key` süzgeç: seçim değişince kartlar kısa bir girişle oturur. */}
        <ol key={scope} ref={gridRef} className={styles.grid} id="week-overview-days"
          aria-label={labels[scope]} style={{ "--days": columns } as CSSProperties}>
          {data.days.map((day, index) => {
            const kind = kinds[index];
            const { count, top } = day[scope];
            const isToday = today === day.date;
            const anchor = "#week-schedule-" + day.date;
            const [before, after = ""] = (count === 1 ? labels.dayCountOne : labels.dayCountMany).split("{count}");
            const more = count - top.length;
            return (
              <li key={day.date} className={styles.day} data-kind={kind} data-today={isToday || undefined}>
                <a className={styles.head} href={anchor}
                  aria-label={labels.list.replace("{date}", day.label.weekday + " " + day.label.day)}
                  aria-current={isToday ? "date" : undefined}>
                  <span className={styles.when}>
                    <span className={styles.weekday}>{day.label.weekday}</span>
                    <span className={styles.dateLine}>
                      <time className={styles.date} dateTime={day.date}>{day.label.day}</time>
                      {isToday && <span className={styles.todayPill}>{labels.today}</span>}
                    </span>
                  </span>
                  {kind === "open" && (
                    <span className={styles.count}>{before}<b className="figure">{count}</b>{after}</span>
                  )}
                </a>
                {kind === "closed" && <p className={styles.quiet}>{labels.closedShort}<span className="sr-only">, {labels.closed}</span></p>}
                {kind === "empty" && <p className={styles.quiet}>{labels.empty}</p>}
                {kind === "open" && (
                  <ul className={styles.rows}>
                    {top.map((row) => (
                      <li key={row.symbol}>
                        <Link href={row.href} prefetch={false} className={styles.row} data-cc={row.symbol}>
                          <LogoTile symbol={row.symbol} logoUrl={row.src} size="lg" className={styles.logo} />
                          <span className={styles.id}>
                            <span className={styles.symbol}>{row.symbol}</span>
                            {row.name && <span className={styles.name}>{row.name}</span>}
                          </span>
                          <span className={styles.cap}>
                            <span className={"figure " + styles.capValue} data-empty={row.cap ? undefined : ""}>{row.cap ?? "–"}</span>
                            {/* Pencere adı yalnız "Tüm Şirketler"de ve saati
                                biliniyorsa; süzgeçte zaten seçili pencere. */}
                            {scope === "all" && row.window !== "other" && (
                              <span className={styles.window}>{labels.windows[row.window]}</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {kind === "open" && more > 0 && (
                  <a href={anchor} className={styles.more}>{labels.more.replace("{count}", String(more))}</a>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <span role="status" className="sr-only">
        {labels[scope]} {active.count}. {data.days.map((d) => d.label.weekday + " " + d[scope].count).join(", ")}
      </span>
    </div>
  );
}
