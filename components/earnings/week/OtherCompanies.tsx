"use client";

import { useId, useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import styles from "./WeekSchedule.module.css";

/**
 * "Diğer N Şirket" — Haftanın Takvimi'nde günün küçük açıklayanları
 * (21 Aralık 2026, sahibinin sözü: "Cok karisik ve hic gorsel durmuyo").
 *
 * `AlsoReporting`in pencere pencere logosuz sembol çiplerinin ("HTD PDT
 * DPG") yerine TEK açılır: açılınca logo · sembol · ad · piyasa değeri sade
 * satırlar, piyasa değerine göre büyükten küçüğe (`splitDayRows`). Pencere
 * etiketi ve gruplama yok: küçük şirketin saati okurun sorusu değil.
 *
 * AÇILANA KADAR ÇİZİLMİYOR (yük gerekçesi `AlsoReporting` başında: kapalı
 * `<details>` içindeki 1.354 çip 1,13 MB HTML'di). Satırlar istemciye veri
 * olarak iniyor, düğmeye basılınca çiziliyor. Açılış yükseklik değil,
 * saydamlık + 4 piksel (yalnız transform/opacity, telefon kuralı);
 * `prefers-reduced-motion` altında yok (CSS).
 */

export type OtherCompany = {
  symbol: string;
  name: string | null;
  logoUrl: string | null;
  capText: string | null;
  href: string;
};

export function OtherCompanies({ label, rows }: { label: string; rows: OtherCompany[] }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (rows.length === 0) return null;
  return (
    <div className={styles.others}>
      <button
        type="button"
        className={styles.othersToggle}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{label}</span>
        <CaretDown size={15} weight="bold" aria-hidden className={styles.othersCaret} />
      </button>
      <ol id={listId} className={styles.othersList} hidden={!open}>
        {open &&
          rows.map((row) => (
            <li key={row.symbol}>
              <Link href={row.href} prefetch={false} className={styles.otherRow} data-cc={row.symbol}>
                <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="sm" className={styles.otherLogo} />
                <span className={styles.otherId}>
                  <span className={styles.otherSymbol}>{row.symbol}</span>
                  {row.name && <span className={styles.otherName}>{row.name}</span>}
                </span>
                <span className={styles.otherCap} data-empty={row.capText ? undefined : ""}>
                  {row.capText ?? "–"}
                </span>
              </Link>
            </li>
          ))}
      </ol>
    </div>
  );
}
