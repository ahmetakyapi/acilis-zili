"use client";

import { useEffect, useRef } from "react";
import { CaretDown, Check } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import styles from "./CompanyPhone.module.css";

export type SectorMenuItem = { key: string; label: string; count: string; href: string; active: boolean };

/**
 * Telefonda sektör seçici (19 Aralık 2026, mobil tur 3; sahibinin sözü:
 * "ilk karşılama ekranı çok kötü olmuş").
 *
 * NEDEN: telefonda sektör çipleri saran üç satır + katlama anahtarıydı
 * (390'da ~150 piksel) ve liste ilk ekrana ancak 735. pikselde giriyordu.
 * Arama alanının yanında tek buton: seçili sektörün adı görünür, liste
 * açılınca sektörler sayılarıyla alt alta (adlar kesilmez, sarar). 640+
 * aynı bağlantılar kapaktaki çip şeridinde; bu bileşen orada basılmaz
 * (`display:none`, yardımcı teknolojiye de yok).
 *
 * NASIL: `<details>` (BoardSortMenu ile aynı desen): JS gelmeden açılır,
 * seçenekler gerçek bağlantı (`scroll={false}`). İstemci yalnız dışarı
 * basınca, Esc'te ve seçimde kapatır.
 */
export function SectorMenu({ items, label, menuLabel }: { items: SectorMenuItem[]; label: string; menuLabel: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const active = items.find((item) => item.active) ?? items[0];

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const outside = (event: PointerEvent) => {
      if (box.open && event.target instanceof Node && !box.contains(event.target)) box.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && box.open) {
        box.open = false;
        box.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  if (!active) return null;
  return (
    <details ref={ref} className={styles.sectorMenu}>
      {/* Butonda hep "Sektör" yazar; seçili sektör varsa buton mavi tonda
          (`data-active`) ve adı açılış cümlesinde ("Yarı İletken sektöründe
          24 şirket…"). Önce adın kendisi yazıyordu: "Tüm Sektörler" ve
          "Semiconductors" dar butona sığmayıp kesiliyor, buton genişleyince
          de aramanın yer tutucusu kesiliyordu (390 ölçüldü). */}
      <summary className={styles.sectorSummary} aria-label={`${label}: ${active.label}`}
        data-active={active !== items[0] || undefined}>
        <span className={styles.sectorValue}>{label}</span>
        <CaretDown aria-hidden size={13} weight="bold" className={styles.sectorCaret} />
      </summary>
      <ul className={styles.sectorList} aria-label={menuLabel}>
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              scroll={false}
              className={styles.sectorItem}
              data-active={item.active || undefined}
              aria-current={item.active ? "true" : undefined}
              onClick={() => {
                if (ref.current) ref.current.open = false;
              }}
            >
              <span className={styles.sectorItemLabel}>{item.label}</span>
              <span className={styles.sectorItemCount}>
                {item.active && <Check aria-hidden size={14} weight="bold" />}
                {item.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
