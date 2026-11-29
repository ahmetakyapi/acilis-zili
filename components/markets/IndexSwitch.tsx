"use client";

import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { SELECTION_TRANSITION } from "@/lib/motion";
import styles from "./IndexCover.module.css";

/**
 * ENDEKS SEÇİCİ — kapağın TEK seçicisi (29 Kasım 2026; gerekçe
 * `IndexCard.tsx` → "TEK SEÇİCİ, SEKMELİ PANEL").
 *
 * Gerçek bağlantılar (`nav` + `aria-current="page"`): her endeks kendi
 * adresine gider, klavye ve ekran okuyucu için ayrı rol yazılmaz. Seçim
 * hapı eşit kolonlu rayda `translate` ile kayar (yalnız kompozitör; katalog
 * → "Seçim imi", süre ve eğri `SELECTION_TRANSITION`ten — hedefinde durur,
 * yaylanmaz). Sunucu hapı seçili endeksin yerinde basar; JS yoksa da doğru.
 *
 * HAP GEZİNMEYİ BEKLEMEZ. Basınca hap hemen hedefe kayar (iyimser seçim),
 * sayfa sonra gelir: "bastım mı?" sorusu yanıtsız kalmaz. Yeni sayfa
 * bileşeni baştan kurar (ayrı rota); hapın son yeri modül düzeyinde
 * hatırlanır, yeni ray oradan başlar — basışta kaymış hap ikinci kez
 * kaymaz, geri tuşunda eski yerinden yeni yerine kayar.
 */

/** İstemci gezinmeleri arasında hapın son yeri (modül ömrü = sekme ömrü). */
let remembered: string | null = null;

export type SwitchItem = {
  key: string;
  label: string;
  href: string;
  /** Sunucuda çizilmiş fiyat + değişim hapı; yüklenirken yok. */
  figure?: ReactNode;
};

export function IndexSwitch({ items, active, label }: { items: SwitchItem[]; active: string; label: string }) {
  const [shown, setShown] = useState(() =>
    remembered !== null && items.some((item) => item.key === remembered) ? remembered : active,
  );

  useEffect(() => {
    remembered = active;
    /* Bir kare sonra: yeni ray önce hatırlanan yerde boyanır, sonra kayar. */
    const frame = requestAnimationFrame(() => setShown(active));
    return () => cancelAnimationFrame(frame);
  }, [active]);

  const choose = (key: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    /* Yeni sekmede açma (⌘/Ctrl/orta tık) bu sayfanın seçimi değil. */
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    remembered = key;
    setShown(key);
  };

  const index = Math.max(0, items.findIndex((item) => item.key === shown));

  return (
    <nav
      className={styles.switch}
      aria-label={label}
      style={{
        "--count": items.length,
        "--at": index,
        "--move": `${SELECTION_TRANSITION.duration * 1000}ms`,
      } as CSSProperties}
    >
      <span className={styles.switchPill} aria-hidden />
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          scroll={false}
          aria-current={item.key === active ? "page" : undefined}
          data-shown={item.key === shown || undefined}
          onClick={choose(item.key)}
          className={styles.switchItem}
        >
          <span className={styles.switchName}>{item.label}</span>
          {item.figure ? <span className={styles.switchFigure}>{item.figure}</span> : <span className={styles.switchFigureEmpty} aria-hidden />}
        </Link>
      ))}
    </nav>
  );
}
