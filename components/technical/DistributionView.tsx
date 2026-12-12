"use client";

import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SliceKey, stanceSlices } from "./directory-data";
import styles from "./Distribution.module.css";

type Slice = ReturnType<typeof stanceSlices>[number] & { label: string; percent: string };
export type DistributionRow = { key: SliceKey; symbol: string; content: ReactNode };
type Labels = {
  title: string;
  filter: string;
  all: string;
  tracked: string;
  previous: string;
  next: string;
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
  const visible = selected ? rows.filter((row) => row.key === selected.key) : rows;
  const count = visible.filter((row) => row.key !== "pending").length;
  const apply = (key: SliceKey | "all") => {
    const value = active === key ? "all" : key;
    document.querySelector<HTMLInputElement>(selector + `[value="${value}"]`)?.click();
  };
  return (
    <div className={styles.distribution}>
      <div className={styles.heading}>
        <h2 id="technical-distribution" className="text-base">{labels.title}</h2>
        <button
          type="button"
          className={styles.reset}
          aria-pressed={!selected}
          aria-controls="technical-plans"
          onClick={() => apply("all")}
        >
          {selected && <X size={13} weight="bold" aria-hidden />}
          {labels.all}
        </button>
      </div>
      <div className={styles.summary}>
        <div className={styles.dial} data-draw aria-hidden>
          <svg viewBox="0 0 120 120" fill="none">
            {slices.map((slice) => slice.arc && (
              <path key={slice.key} d={slice.arc} data-slice={slice.key}
                data-selected={selected ? selected.key === slice.key : undefined}
                data-motion-draw="arc" pathLength="1" strokeDasharray="1" />
            ))}
          </svg>
          <div>
            <b className="numeral">{selected ? selected.count : rows.length}</b>
            <span>{selected ? selected.label : labels.tracked}</span>
          </div>
        </div>
        <div role="group" aria-label={labels.filter} className={styles.legend}>
          {slices.filter((slice) => slice.key !== "pending" || slice.count > 0).map((slice) => (
            <button key={slice.key} type="button" data-slice={slice.key}
              disabled={slice.count === 0 || slice.key === "pending"}
              aria-pressed={selected?.key === slice.key}
              aria-controls="technical-plans"
              onClick={() => apply(slice.key)}>
              <i aria-hidden />
              <span>{slice.label}</span>
              <b className="numeral">{slice.count}</b>
              <span className="numeral">{slice.percent}</span>
            </button>
          ))}
        </div>
      </div>
      <span className="sr-only" role="status">
        {(count === 1 ? labels.filteredOne : labels.filtered).replace("{n}", String(count))}
      </span>
      <CompanyPages key={active} rows={visible} labels={labels} />
    </div>
  );
}

/* Üç satırlık sayfa: bütün şirketler sunucu çıktısında bağlantı olarak
   durur. Parmakla kaydırma, oklar ve Tab aynı kaydırma alanını kullanır. */
function CompanyPages({ rows, labels }: { rows: DistributionRow[]; labels: Labels }) {
  const [page, setPage] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const size = 3;
  const pages = Math.ceil(rows.length / size);
  const move = (delta: number) => {
    const node = rail.current;
    if (node) node.scrollTo({ left: (page + delta) * node.clientWidth });
  };
  return (
    <div className={styles.companies}>
      <div className={styles.rail} ref={rail} onScroll={({ currentTarget: node }) => {
        if (node.clientWidth) setPage(Math.min(pages - 1, Math.max(0, Math.round(node.scrollLeft / node.clientWidth))));
      }}>
        {Array.from({ length: pages }, (_, index) => (
          <ul key={index} className={styles.page}>
            {rows.slice(index * size, (index + 1) * size).map(({ symbol, content }) => <li key={symbol}>{content}</li>)}
          </ul>
        ))}
      </div>
      {pages > 1 && (
        <div className={styles.navigation}>
          <button type="button" aria-label={labels.previous} aria-disabled={page === 0} onClick={() => page > 0 && move(-1)}>
            <CaretLeft size={16} weight="bold" aria-hidden />
          </button>
          <span className="numeral" aria-live="polite" aria-atomic="true">{page + 1} / {pages}</span>
          <button type="button" aria-label={labels.next} aria-disabled={page + 1 >= pages} onClick={() => page + 1 < pages && move(1)}>
            <CaretRight size={16} weight="bold" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
