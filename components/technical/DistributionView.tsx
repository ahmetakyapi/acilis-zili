"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { SliceKey, stanceSlices } from "./directory-data";
import styles from "./Distribution.module.css";

type Slice = ReturnType<typeof stanceSlices>[number] & { label: string; percent: string };
export type DistributionRow = { key: SliceKey; symbol: string; content: ReactNode };
type Labels = {
  title: string;
  filter: string;
  all: string;
  tracked: string;
  basis: string | null;
  filtered: string;
  filteredOne: string;
};

/* İki ayrı süzgeç durumu tutmuyoruz. Panonun yerel radyoları hem
   klavyeden hem başlıktan değişebilir. Geri dönüşte tarayıcının
   geri yüklediği seçimi de aynı kaynaktan oku. */
const selector = 'input[name="technical-stance"]';
function selection() {
  return document.querySelector<HTMLInputElement>(selector + ":checked")?.value ?? "all";
}
function subscribe(refresh: () => void) {
  const changed = (event: Event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches(selector)) refresh();
  };
  document.addEventListener("change", changed);
  window.addEventListener("pageshow", refresh);
  return () => {
    document.removeEventListener("change", changed);
    window.removeEventListener("pageshow", refresh);
  };
}

export function DistributionView({ slices, rows, labels }: {
  slices: Slice[];
  rows: DistributionRow[];
  labels: Labels;
}) {
  const active = useSyncExternalStore(subscribe, selection, () => "all");
  const selected = slices.find((slice) => slice.key === active);
  const count = selected?.count ?? rows.filter((row) => row.key !== "pending").length;
  const apply = (key: SliceKey | "all") => {
    const value = active === key ? "all" : key;
    document.querySelector<HTMLInputElement>(selector + `[value="${value}"]`)?.click();
  };
  return (
    <div className={styles.distribution}>
      <div className={styles.heading}>
        <h2 id="technical-distribution" className="text-base">{labels.title}</h2>
        {labels.basis && <span>{labels.basis}</span>}
      </div>
      <div className={styles.summary} role="group" aria-label={labels.filter}>
        <button
          type="button"
          className={styles.reset}
          aria-pressed={!selected}
          aria-label={`${labels.all} · ${rows.length} ${labels.tracked}`}
          aria-controls="technical-stocks technical-plans"
          onClick={() => apply("all")}
        >
          <span className={styles.dial} data-draw aria-hidden>
            <svg viewBox="0 0 120 120" fill="none">
              {slices.map((slice) => slice.arc && (
                <path key={slice.key} d={slice.arc} data-slice={slice.key}
                  data-selected={selected ? selected.key === slice.key : undefined}
                  data-motion-draw="arc" pathLength="1" strokeDasharray="1" />
              ))}
            </svg>
            <b className="numeral">{rows.length}</b>
          </span>
          {labels.all}
        </button>
        {slices.filter((slice) => slice.key !== "pending" || slice.count > 0).map((slice) => (
          <button key={slice.key} type="button" data-slice={slice.key}
            disabled={slice.count === 0 || slice.key === "pending"}
            aria-pressed={selected?.key === slice.key}
            aria-controls="technical-stocks technical-plans"
            onClick={() => apply(slice.key)}>
            <span>{slice.label}</span>
            <b className="numeral">{slice.count}</b>
            <span className="numeral">{slice.percent}</span>
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">
        {(count === 1 ? labels.filteredOne : labels.filtered).replace("{n}", String(count))}
      </span>
      {/* Önceki üçlü sayfalarda 16. şirketi görmek için beş kez ilerlemek
          gerekiyordu. Tek listede Tab sırası yayındaki sırayı izler.
          Filtre yalnız aşağıdaki planları daraltır. Dağılımda eşleşeni
          işaretleyerek diğer şirketler ve sol kolonla denge korunur. */}
      <ul id="technical-stocks" aria-labelledby="technical-distribution" className={styles.companies}>
        {rows.map(({ symbol, key, content }) => (
          <li key={symbol} data-match={selected?.key === key || undefined}>{content}</li>
        ))}
      </ul>
    </div>
  );
}
