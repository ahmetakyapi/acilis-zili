"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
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
 *
 * Değişti (1 Aralık 2026) — SEKME BİR SEÇENEK KARTI. Sahibinin sözü:
 * "Nasdaq, S&P ve Dow Jones butonları tıklanabilir ve geçiş yapılabilir
 * olduğu belli olsun ki kullanıcı onlar arasında geçiş yapabilsin". Canlı
 * 1440'ta seçili olmayan sekmeler "S&P 500 736,99 ▲+%0,56" diye düz bir
 * metin satırı gibi duruyordu, seçili olanın fiyatı da yoktu. Şimdi üç
 * sekme AYNI iskelette birer kart: seçim imi (halka; seçili olanda dolu
 * mavi — radyo dili, "birini seç" der), endeks adı + fon sembolü, fiyat +
 * değişim hapı ve endeksin gün içi mini eğrisi (`spark`; kapağın aynı
 * barlarından, sunucuda). Aynı iskelet "bunlar birbirinin seçeneği" der;
 * seçili kart rayın içindeki kabarık hapla (`--shadow-raised`) yükselir.
 *
 * Değişti (1 Aralık 2026, ikinci tur) — SEÇİLMEYEN KART DA BASILABİLİR.
 * Sahibinin sözü: "3'lü arasında geçiş yapılan tıklama kısmını daha
 * belirgin, daha anlaşılır yapalım; diğerlerine de tıklanabilir olduğu
 * anlaşılsın". Seçili olmayan kartlar raya gömülü yarı saydam zeminde ve
 * soluk adla devre dışı gibi duruyordu (kart/ray kontrastı 1,03, ad 5,2).
 * Şimdi üçü de opak, kenarlı birer kart (ad tam kontrast, boş radyo
 * halkası belirgin); seçili kartı mavi halkalı, mavi tonlu hap ve dolu im
 * ayırır. Yapı, rol ve klavye aynı; yalnız stil (`IndexCover.module.css`
 * → "SEÇİLMEYEN KART DA BASILABİLİR").
 *
 * ROL: bağlantı + `aria-current`, `tablist` DEĞİL. Her sekme ayrı bir
 * sayfaya gider (`/piyasalar/sp-500`…); `tab` rolü sayfa içinde panel
 * değiştirme vaat eder, ekran okuyucuya yanlış söz verirdi. Klavye yine
 * sekme gibi: ray tek durak (seçili kart `tabIndex=0`, ötekiler −1),
 * ← → Home End odağı kartlar arasında gezdirir, Enter seçer. Odak seçimi
 * tetiklemez (elle etkinleştirme): her seçim bir sayfa gezinmesi.
 */

/** İstemci gezinmeleri arasında hapın son yeri (modül ömrü = sekme ömrü). */
let remembered: string | null = null;

export type SwitchItem = {
  key: string;
  label: string;
  href: string;
  /** Fon sembolü (QQQ, SPY, DIA) — adın yanındaki künye. */
  proxy?: string;
  /** Sunucuda çizilmiş fiyat + değişim hapı; yüklenirken yok. */
  figure?: ReactNode;
  /** Gün içi mini eğri; veri bu seansa ait değilse yok (yeri de ayrılmaz). */
  spark?: ReactNode;
};

const NAV_KEYS = ["ArrowLeft", "ArrowRight", "Home", "End"];

export function IndexSwitch({ items, active, label }: { items: SwitchItem[]; active: string; label: string }) {
  const [shown, setShown] = useState(() =>
    remembered !== null && items.some((item) => item.key === remembered) ? remembered : active,
  );
  const nav = useRef<HTMLElement>(null);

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

  /* ← → Home End: odak kartlar arasında gezer, uçta öbür uca döner. */
  const move = (event: KeyboardEvent<HTMLElement>) => {
    if (!NAV_KEYS.includes(event.key)) return;
    const links = [...(nav.current?.querySelectorAll<HTMLAnchorElement>("a[data-switch]") ?? [])];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (at < 0) return;
    event.preventDefault();
    const next =
      event.key === "Home" ? 0
      : event.key === "End" ? links.length - 1
      : (at + (event.key === "ArrowRight" ? 1 : -1) + links.length) % links.length;
    links[next]?.focus();
  };

  const index = Math.max(0, items.findIndex((item) => item.key === shown));

  return (
    <nav
      ref={nav}
      onKeyDown={move}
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
          tabIndex={item.key === active ? 0 : -1}
          data-switch
          data-shown={item.key === shown || undefined}
          data-spark={item.spark ? true : undefined}
          onClick={choose(item.key)}
          className={styles.switchItem}
        >
          <span className={styles.switchHead}>
            <i className={styles.switchMark} aria-hidden />
            <span className={styles.switchName}>{item.label}</span>
            {item.proxy && <span className={styles.switchProxy}>{item.proxy}</span>}
          </span>
          {item.figure ? <span className={styles.switchFigure}>{item.figure}</span> : <span className={styles.switchFigureEmpty} aria-hidden />}
          {item.spark && <span className={styles.switchSpark} aria-hidden>{item.spark}</span>}
        </Link>
      ))}
    </nav>
  );
}
