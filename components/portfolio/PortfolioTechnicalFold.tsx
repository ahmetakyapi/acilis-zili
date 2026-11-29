"use client";

import { useState, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import styles from "./Portfolio.module.css";

/**
 * TEKNİK PLAN KATLAMASI (29 Kasım, sahibinin sözü: "Teknik Plan'ı da katla").
 *
 * Pozisyon kartlarındaki katlamanın aynısı (`PositionsTable.tsx`): kartlar
 * sunucuda çiziliyor, fazlası `data-fold` işaretiyle katlı geliyor; bu
 * istemci kabuğu yalnız `display`i açıp kapatıyor, bilgi kaybı yok. Anahtar
 * listenin dibinde, `aria-expanded` taşıdığı için `ExpandInPlace` bastığın
 * yerde açıyor. Katlıyken sayıyı anahtar söylüyor (başlık sayacı yok);
 * genişliğe göre iki sayı, görünen tek. Eşikler `PortfolioTechnical.tsx`te.
 *
 * İlk durum katlı: sunucu HTML'i de katlı geliyor (`data-folded`), hidrasyon
 * sayfayı zıplatmıyor.
 */
export function PortfolioTechnicalFold({
  moreWide,
  moreNarrow,
  more,
  less,
  children,
}: {
  /** İki sütunda (≥ 900) katlanan kart sayısı; 0 ise anahtar orada gizli. */
  moreWide: number;
  /** Tek sütunda katlanan kart sayısı; 0 ise katlama yok. */
  moreNarrow: number;
  /** "{n} Plan Daha" kalıbı. */
  more: string;
  less: string;
  children: ReactNode;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const foldable = moreNarrow > 0;
  const folded = foldable && !unfolded;

  return (
    <>
      <ul className={styles.techGrid} data-folded={folded || undefined}>
        {children}
      </ul>
      {foldable && (
        <button
          type="button"
          className={styles.foldPositions}
          data-tech-wide-empty={moreWide === 0 || undefined}
          aria-expanded={!folded}
          onClick={() => setUnfolded((value) => !value)}
        >
          {folded ? (
            <>
              <span className={styles.techFoldWide}>{more.replace("{n}", String(moreWide))}</span>
              <span className={styles.techFoldNarrow}>{more.replace("{n}", String(moreNarrow))}</span>
            </>
          ) : (
            <span>{less}</span>
          )}
          <CaretDown size={14} weight="bold" aria-hidden className={styles.foldCaret} />
        </button>
      )}
    </>
  );
}
