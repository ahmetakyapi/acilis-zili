"use client";

import { useId, useState, type PointerEvent, type ReactNode } from "react";
import { barKeyIndex } from "@/components/stock/chart-reading";
import { NO_VALUE, formatEtDateMedium, formatPrice } from "@/lib/utils";
import { toggleChartLevel, type ChartLevel } from "./price-chart";
import styles from "./PriceChart.module.css";

/**
 * Grafiğin tek istemci adası: üzerine gelince, ok tuşuyla ya da dokununca
 * o seansın tarihi, kapanışı ve çizilen hareketli ortalamaları. Çizim sunucuda;
 * bu katman yalnız OKUR. İmleç çıkınca ve parmak kalkınca
 * okuma temizlenir (`kucuk-ama-kritik.md` → dokunmatik okuma). Hareket yok:
 * okuma bir geri bildirim, çizim değil.
 *
 * `touch-action: pan-y` (CSS): yatay sürükleme okur, dikey kaydırma sayfada
 * kalır; telefonda grafik kaydırmayı yutmuyor.
 */
export function PriceChartScrub({
  children,
  months,
  priceLabel,
  levels,
  headings,
  dates,
  closes,
  averages,
  label,
  min,
  max,
  locale,
}: {
  children: ReactNode;
  months: ReactNode;
  priceLabel: string | null;
  levels: readonly {
    key: string; name: string; tone: ChartLevel["tone"]; value: string; distance: string;
    y: number; top?: number; bottom?: number;
  }[];
  headings: { levels: string; distance: string; action: string; averages: string };
  dates: readonly string[];
  closes: readonly number[];
  averages: readonly { window: number; name: string; values: readonly (number | null)[] }[];
  label: string;
  min: number;
  max: number;
  locale: string;
}) {
  const plotId = useId();
  const [pinned, setPinned] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [windows, setWindows] = useState<number[]>([]);
  const active = levels.find((row) => row.key === (preview ?? pinned));
  const [at, setAt] = useState<number | null>(null);
  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setAt(Math.round(ratio * (closes.length - 1)));
  };
  const clear = () => setAt(null);
  const x = at === null ? 0 : (at / Math.max(1, closes.length - 1)) * 100;
  const y = at === null ? 0 : (1 - (closes[at]! - min) / (max - min || 1)) * 100;
  const index = at ?? closes.length - 1;
  const date = priceLabel && index === closes.length - 1 ? priceLabel : formatEtDateMedium(dates[index]!, locale);
  const pct = (value: number) => `${value * 100}%`;
  return (
    <div className={styles.layout} data-levels={levels.length || undefined} onKeyDown={(event) => {
      if (event.key === "Escape") {
        setPinned(null);
        setPreview(null);
      }
    }}>
      <div className={styles.series}>
        {/* Okuma çizimin üstüne çıkmaz. Sabit satırda gün, fiyat ve o
            güne ait ortalamalar birlikte değişir. Her ortalama bağımsız. */}
        <div className={styles.readings}>
          <span role="status" aria-atomic="true" className={styles.readPrice}>
            <span>{date}</span>
            <b className="numeral">{formatPrice(closes[index], locale, { currency: true })}</b>
          </span>
          <div className={styles.averages} role="group" aria-label={headings.averages}>
            {averages.map(({ name, window, values }) => (
              <button
                key={window}
                type="button"
                aria-controls={plotId}
                aria-pressed={windows.includes(window)}
                data-window={window}
                onClick={() => setWindows((prev) => prev.includes(window) ? prev.filter((n) => n !== window) : [...prev, window])}
              >
                <span>{name}</span>
                <b className="numeral">{values[index] == null ? NO_VALUE : formatPrice(values[index], locale)}</b>
              </button>
            ))}
          </div>
        </div>
        <div id={plotId} className={styles.plot} data-show={windows.join(" ")}>
          {children}
          {active && (
            <div key={active.key} aria-hidden className={styles.marker} data-tone={active.tone}>
              {active.top !== undefined && active.bottom !== undefined && active.bottom > active.top && (
                <span className={styles.band} style={{ top: pct(active.top), height: pct(active.bottom - active.top) }} />
              )}
              <span className={styles.guide} style={{ top: pct(active.y) }} data-below={active.y < .2 || undefined}>
                <span>{active.name} <b className="numeral">{active.value}</b></span>
              </span>
            </div>
          )}
          <div
            className={styles.scrub}
            tabIndex={0}
            role="group"
            aria-label={label}
            aria-keyshortcuts="ArrowLeft ArrowRight Home End Escape"
            onKeyDown={(event) => {
              if (event.altKey || event.metaKey || event.ctrlKey) return;
              const next = barKeyIndex(event.key, at, closes.length, event.shiftKey);
              if (next === undefined) return;
              event.preventDefault();
              setAt(next);
            }}
            onBlur={clear}
            onPointerMove={read}
            onPointerDown={read}
            onPointerLeave={clear}
            onPointerUp={(event) => event.pointerType !== "mouse" && clear()}
            onPointerCancel={clear}
          >
            {at !== null && (
              <>
                <span className={styles.scrubLine} style={{ left: `${x}%` }} />
                <span className={styles.scrubDot} style={{ left: `${x}%`, top: `${y}%` }} />
              </>
            )}
          </div>
        </div>
        {months}
      </div>
      {levels.length > 0 && (
        <section className={styles.levels} aria-label={headings.levels}>
          <div className={styles.head}>
            <b>{headings.levels}</b>
            {priceLabel && <span>{headings.distance}</span>}
          </div>
          <ol className={styles.list}>
            {levels.map((level) => (
              <li key={level.key}>
                <button
                  type="button"
                  data-tone={level.tone}
                  data-active={active?.key === level.key || undefined}
                  aria-controls={plotId}
                  aria-pressed={pinned === level.key}
                  className={styles.row}
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") setPreview(level.key); }}
                  onPointerLeave={() => setPreview(null)}
                  onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setPreview(level.key); }}
                  onBlur={() => setPreview(null)}
                  onClick={() => {
                    setPreview(null);
                    setPinned((previous) => toggleChartLevel(previous, level.key));
                  }}
                >
                  <span className={styles.rowName}>{level.name}</span>
                  <b className={`numeral ${styles.rowValue}`}>{level.value}</b>
                  {priceLabel && <span className={`numeral ${styles.rowDistance}`}>{level.distance}</span>}
                  <span className="sr-only">{headings.action}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
