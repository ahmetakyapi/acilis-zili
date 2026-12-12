"use client";

import { useState, type ReactNode } from "react";
import type { SliceKey, stanceSlices } from "./directory-data";
import { distributionSelection } from "./DistributionFilter";
import styles from "./Distribution.module.css";

type Slice = ReturnType<typeof stanceSlices>[number] & { label: string; percent: string };
export type DistributionRow = { key: SliceKey; symbol: string; stamp: string | null; content: ReactNode };
type Labels = {
  title: string;
  filter: string;
  all: string;
  tracked: string;
  basis: string | null;
  filtered: string;
  filteredOne: string;
};

export function DistributionView({ slices, rows, labels }: {
  slices: Slice[];
  rows: DistributionRow[];
  labels: Labels;
}) {
  /* Plan radyolarına bağlanınca bir seçim sayfanın iki bölgesini
     değiştiriyor, üstelik planı olmayan Bekliyor seçilemiyordu. */
  const [choice, setChoice] = useState<SliceKey | "all">("all");
  const { active, visible } = distributionSelection(rows, choice);
  const count = visible.length;
  const filtered = active !== "all";
  const stamps = new Set(visible.map(row => row.stamp).filter(Boolean));
  const shared = filtered ? (stamps.size === 1 ? [...stamps][0] : null) : labels.basis;
  return (
    <div className={styles.distribution}>
      <div className={styles.heading}>
        <h2 id="technical-distribution" className="text-base">{labels.title}</h2>
        {shared && <span>{shared}</span>}
      </div>
      <div className={styles.summary} role="group" aria-label={labels.filter}>
        <button
          type="button"
          className={styles.reset}
          aria-pressed={!filtered}
          aria-label={`${labels.all} · ${rows.length} ${labels.tracked}`}
          aria-controls="technical-stocks"
          onClick={() => setChoice("all")}
        >
          <span className={styles.dial} data-draw aria-hidden>
            <svg viewBox="0 0 120 120" fill="none">
              {slices.map((slice) => slice.arc && (
                <path key={slice.key} d={slice.arc} data-slice={slice.key}
                  data-selected={filtered ? active === slice.key : undefined}
                  data-motion-draw="arc" pathLength="1" strokeDasharray="1" />
              ))}
            </svg>
            <b className="numeral">{rows.length}</b>
          </span>
          {labels.all}
        </button>
        {slices.filter((slice) => slice.key !== "pending" || slice.count > 0).map((slice) => (
          <button key={slice.key} type="button" data-slice={slice.key}
            disabled={slice.count === 0}
            aria-pressed={active === slice.key}
            aria-controls="technical-stocks"
            onClick={() => setChoice(active === slice.key ? "all" : slice.key)}>
            <span>{slice.label}</span>
            <b className="numeral">{slice.count}</b>
            <span className="numeral">{slice.percent}</span>
          </button>
        ))}
      </div>
      <span className="sr-only" role="status" aria-atomic="true">
        {slices.find(slice => slice.key === active)?.label ?? labels.all} · {(count === 1 ? labels.filteredOne : labels.filtered).replace("{n}", String(count))}
      </span>
      {/* Önceki üçlü sayfalarda 16. şirketi görmek için beş kez ilerlemek
          gerekiyordu. Tek listede Tab sırası yayındaki sırayı izler.
          Süzülen şirketler sekme sırasından da çıkar. */}
      <ul id="technical-stocks" aria-labelledby="technical-distribution" className={styles.companies}
        data-layout={!filtered ? undefined : count <= 3 ? "rows" : count <= 8 ? "pairs" : "grid"}
        data-shared={shared ? "" : undefined}>
        {visible.map(({ symbol, key, content }) => (
          <li key={symbol} data-slice={key}>{content}</li>
        ))}
      </ul>
    </div>
  );
}
