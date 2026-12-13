"use client";

import { CaretDown, Clock } from "@phosphor-icons/react";
import { VerdictIcon } from "@/components/ui/VerdictPill";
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
  const [choice, setChoice] = useState<SliceKey | "all" | null>(null);
  const { active, visible } = distributionSelection(rows, choice ?? "all");
  const expanded = choice !== null;
  const count = visible.length;
  const filtered = active !== "all";
  const stamps = new Set(visible.map(row => row.stamp).filter(Boolean));
  const shared = filtered ? (stamps.size === 1 ? [...stamps][0] : null) : labels.basis;
  return (
    <div className={styles.distribution}>
      <div className={styles.overview}>
        <div className={styles.heading}>
          <h2 id="technical-distribution" className="text-base">{labels.title}</h2>
          <button type="button" className={styles.reset} aria-expanded={expanded && !filtered}
            aria-controls="technical-stocks"
            aria-label={`${labels.all} · ${rows.length} ${labels.tracked}`}
            onClick={() => setChoice(expanded && !filtered ? null : "all")}>
            {filtered ? `${labels.all} ${rows.length}` : (rows.length === 1 ? labels.filteredOne : labels.filtered).replace("{n}", String(rows.length))}
            <CaretDown size={14} weight="bold" aria-hidden />
          </button>
        </div>
        {/* Sayılar ve her bir kısa çubuk aynı paydadan. Oran ve fiyat ayrıntısı için
            her görüşü ayrıca açmak mümkün, seçim planlara taşınmıyor. */}
        <div className={styles.summary} role="group" aria-label={labels.filter}>
          {slices.filter(slice => slice.key !== "pending" || slice.count > 0).map(slice => (
            <button key={slice.key} type="button" data-slice={slice.key}
              disabled={!slice.count} title={slice.percent}
              aria-expanded={active === slice.key}
              aria-controls="technical-stocks"
              onClick={() => setChoice(active === slice.key ? null : slice.key)}>
              <span className="inline-flex items-center gap-1">
                {slice.key === "pending" ? <Clock size="1.1em" weight="bold" aria-hidden /> : <VerdictIcon verdict={slice.key} />}
                {slice.label}
              </span>
              <b className="numeral">{slice.count}</b>
              <span className="sr-only">{slice.percent}</span>
              <span className={styles.meter} aria-hidden><i style={{ width: `${slice.share * 100}%` }} /></span>
            </button>
          ))}
        </div>
      </div>
      <div className={styles.results} hidden={!expanded}>
        {shared && <p className={styles.source}>{shared}</p>}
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
    </div>
  );
}
