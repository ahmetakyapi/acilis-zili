import Image from "next/image";
import type { ReactNode } from "react";
import { FoldToggle } from "@/components/ui/FoldToggle";
import styles from "./SessionBellFold.module.css";

/**
 * SEANS ZİLİ TELEFONDA KATLI (29 Kasım 2026, Görsel Tur 9; sahibinin sözü,
 * telefondan: "her ekran mobilde çok iyi durmalı… kolay okunabilir, kolay
 * anlaşılabilir").
 *
 * Panel ana sayfanın dibinde ~600 piksel tutuyordu (390, canlı: durum hapı,
 * 32 puntoluk saat, kadran çizimi, sıradaki işlem günü ve üç seansın saat
 * sütunları) ve ilk iki şeyi — sıradaki zile kalan ve seans saatleri —
 * sayfanın kahramanı zaten 92 puntoyla ve günün şeridiyle anlatıyor. Panel
 * bir açıklayıcı, günün verisi değil (page.tsx "SEANS ZİLİ" notu).
 *
 * Telefonda (< 640) panel başlık + tek cümle + "Kadranı Aç": figürün tamamı
 * yerinde, bastığın yerde açılıyor (`FoldToggle`, JS'siz onay kutusu;
 * `ExpandInPlace` kaydırmayı tutuyor). ≥ 640'ta hiçbir şey değişmiyor,
 * anahtar ve cümle görünmüyor. Figür sunucuda yine çiziliyor: katlıyken
 * `display: none`, açınca ilk karede son hâlinde.
 *
 * Ölçüm (390, açık/koyu, sahte veri): panel ~600 (canlı dilim) → 141
 * piksel; 640'ta değişmedi (686, anahtar yok).
 */
export function SessionBellFold({
  hint,
  open,
  close,
  children,
}: {
  hint: string;
  open: string;
  close: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.fold}>
      <FoldToggle id="seans-zili-kadran" hiddenCount={1} more={open} less={close} phone>
        <div>
          <label className={styles.hint} htmlFor="seans-zili-kadran">
            <Image src="/art/seans-zili.webp" width={96} height={80} alt="" unoptimized loading="lazy" />
            <span>{hint}</span>
          </label>
          <div data-fold>{children}</div>
        </div>
      </FoldToggle>
    </div>
  );
}
