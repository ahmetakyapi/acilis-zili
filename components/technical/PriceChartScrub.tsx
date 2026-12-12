"use client";

import { useState, type PointerEvent } from "react";
import { barKeyIndex } from "@/components/stock/chart-reading";
import { formatEtDateMedium, formatPrice } from "@/lib/utils";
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
  dates,
  closes,
  averages,
  label,
  min,
  max,
  locale,
}: {
  dates: readonly string[];
  closes: readonly number[];
  averages: readonly { name: string; values: readonly (number | null)[] }[];
  label: string;
  min: number;
  max: number;
  locale: string;
}) {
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
  return (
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
      <span role="status" aria-atomic="true" className={styles.scrubRead} data-side={x > 50 ? "start" : "end"}>
        {at !== null && (
          <>
            <span>{formatEtDateMedium(dates[at]!, locale)}</span>
            <b className="numeral">{formatPrice(closes[at]!, locale, { currency: true })}</b>
            {averages.map(({ name, values }) => {
              const value = values[at];
              if (value == null) return null;
              return (
                <span key={name} className={styles.average}>
                  {name}
                  <span className="numeral">{formatPrice(value, locale, { currency: true })}</span>
                </span>
              );
            })}
          </>
        )}
      </span>
    </div>
  );
}
