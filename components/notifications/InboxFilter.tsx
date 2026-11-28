"use client";

import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import type { InboxGroup } from "@/lib/inbox-view";
import { SELECTION_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import styles from "./InboxList.module.css";

/**
 * BİLDİRİM SÜZGECİ (28 Kasım 2026, Görsel Tur 5).
 *
 * Panelin tepesindeki tür şeridi ("Fiyat Alarmı 3", "Yazın 1", "Yazın 1")
 * yalnız sayıyordu, basılmıyordu; iki yazı türü aynı adla iki ayrı çip
 * basıyordu. Şerit artık başlık kartının künye satırında bir SÜZGEÇ: Tümü
 * · Alarmlar · Bilanço · Yazıların, seçim hapı `layoutId` ile kayar
 * (katalog: Seçim imi → `SELECTION_TRANSITION`; BriefSwitch'in hapıyla
 * aynı).
 *
 * Süzme İSTEMCİDE ve CSS'le: liste sunucuda bir kez basılır, kap
 * `data-filter` taşır, satır ve gün bölümü `data-group` (bölüm boşlukla
 * ayrılmış grup listesi, `~=`). Adrese yazılmıyor: elli satırlık kişisel
 * bir kutuda süzgeç paylaşılan bir görünüm değil, bakış. Kökte `:has()`
 * yok (arayuz.md) — boş kalan gün bölümünü kendi `data-group`u gizler.
 */

type FilterKey = "all" | InboxGroup;

const FilterContext = createContext<{ value: FilterKey; set: (key: FilterKey) => void }>({
  value: "all",
  set: () => {},
});

export function InboxFilterProvider({ children }: { children: ReactNode }) {
  const [value, set] = useState<FilterKey>("all");
  return <FilterContext.Provider value={{ value, set }}>{children}</FilterContext.Provider>;
}

export function InboxFilterRail({
  options,
  label,
}: {
  options: { key: FilterKey; label: string; count: number }[];
  label: string;
}) {
  const { value, set } = useContext(FilterContext);
  const pillId = useId();
  return (
    <div role="group" aria-label={label} className={styles.rail}>
      {options.map((option) => {
        const active = value === option.key;
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={active}
            onClick={() => set(option.key)}
            className={cn(styles.railButton, active && styles.railActive)}
          >
            {active && (
              <motion.span
                aria-hidden
                layoutId={`${pillId}-inbox-pill`}
                className={styles.railPill}
                transition={SELECTION_TRANSITION}
              />
            )}
            <span className={styles.railLabel}>{option.label}</span>
            <span className={cn("numeral", styles.railCount)}>{option.count}</span>
          </button>
        );
      })}
    </div>
  );
}

export function InboxFilterScope({ children, className }: { children: ReactNode; className?: string }) {
  const { value } = useContext(FilterContext);
  return (
    <div className={className} data-filter={value}>
      {children}
    </div>
  );
}
