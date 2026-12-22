"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import styles from "./ThemeBoard.module.css";

/**
 * Üye karolarının "Devamını Gör" sarmalayıcısı (22 Aralık 2026, sahibinin
 * sözü: "9 taneden sonra devamini gor falan ciksin").
 *
 * Karoların HEPSİ sunucuda basılı; ilk `MEMBER_PREVIEW`ten sonrakiler
 * `data-extra` taşır ve kapalıyken CSS ile gizlenir. Bu bileşen yalnız
 * `data-open`ı ve düğmeyi yönetiyor: JS yüklenmeden de ilk 9 karo doğru
 * görünür, istemciye karo kodu inmez. Düğme kartın bağlantı katmanının
 * ÜSTÜNDE (kart bağlantısı başlıkta, `::after` ile kartı kaplıyor; düğme
 * bağlantının içinde değil, geçersiz iç içe etkileşim yok).
 */
export function MemberExpand({
  children,
  hidden,
  label,
  className,
  style,
  showMore,
  showLess,
  moreCount,
}: {
  children: ReactNode;
  /** Kapalıyken gizlenen üye sayısı; 0 ise düğme yok. */
  hidden: number;
  label: string;
  className?: string;
  style?: CSSProperties;
  showMore: string;
  showLess: string;
  /** "{count} Şirket Daha" kalıbı, sayısı yerleştirilmiş. */
  moreCount: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={styles.membersBox} data-open={open || undefined}>
      <div id={id} className={className} style={style} role="list" aria-label={label}>
        {children}
      </div>
      {hidden > 0 && (
        <button
          type="button"
          className={styles.moreButton}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{open ? showLess : showMore}</span>
          {!open && <span className={styles.moreCount}>{moreCount}</span>}
          <CaretDown weight="bold" size={14} className={cn(styles.moreCaret)} aria-hidden />
        </button>
      )}
    </div>
  );
}
