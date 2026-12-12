"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import styles from "./Portfolio.module.css";

type Slice = {
  key: string;
  label: string;
  value: string;
  mark: ReactNode;
  color: string;
  start: number;
  length: number;
};

/** Tutarlar istemciye gelmez. Halkanın ve listenin seçimi aynı anahtarı
 * izler. Dokununca sabitlenir, ikinci dokunuş veya Escape ile bırakılır. */
export function AllocationExplorer({ slices, center, radius, empty }: {
  slices: Slice[];
  center: ReactNode;
  radius: number;
  empty: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const active = slices.find(slice => slice.key === (preview ?? picked));
  return (
    <div className={styles.allocationBody} data-draw="">
      <div className={styles.ring}>
        <svg viewBox="0 0 120 120" aria-hidden className={styles.ringSvg}>
          <circle cx="60" cy="60" r={radius} className={slices.length ? styles.ringTrack : styles.ringGhost} />
          {slices.map((slice, index) => (
            <circle
              key={slice.key}
              cx="60" cy="60" r={radius} pathLength={100}
              className={styles.ringSlice}
              data-dim={active && active !== slice ? "" : undefined}
              style={{
                stroke: slice.color,
                "--len": slice.length,
                "--gap": 100 - slice.length,
                strokeDashoffset: -slice.start,
                "--i": index,
              } as CSSProperties}
            />
          ))}
        </svg>
        <div className={styles.ringCenter}>
          {/* Toplam yerinde kalır. Her önizleme sonunda RollingFigure yeniden başlamaz. */}
          <span className={active ? "sr-only" : "contents"}>{center}</span>
          {active && (
            <div aria-hidden className={styles.sliceReadout}>
              <strong className="numeral">{active.value}</strong>
              <span>{active.label}</span>
            </div>
          )}
        </div>
      </div>
      {slices.length === 0 ? (
        <p className={styles.allocationEmpty}>{empty}</p>
      ) : (
        <ul className={styles.legend} onKeyDown={event => {
          if (event.key === "Escape") { setPreview(null); setPicked(null); }
        }}>
          {slices.map(slice => (
            <li key={slice.key}>
              <button
                type="button"
                aria-pressed={picked === slice.key}
                data-active={active === slice || undefined}
                onPointerEnter={event => { if (event.pointerType === "mouse") setPreview(slice.key); }}
                onPointerLeave={() => setPreview(null)}
                onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setPreview(slice.key); }}
                onBlur={() => setPreview(null)}
                onClick={() => {
                  setPreview(null);
                  setPicked(current => current === slice.key ? null : slice.key);
                }}
              >
                <span className={styles.swatch} style={{ background: slice.color }} aria-hidden />
                {slice.mark}
                <span className={styles.legendLabel}>{slice.label}</span>
                <span className={`figure ${styles.legendPct}`}>{slice.value}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
