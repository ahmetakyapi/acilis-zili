import Image from "next/image";
import type { ReactNode } from "react";
import { sectionImage, type Section } from "./section-art";
import styles from "./SectionArt.module.css";

/** Minyatürde veri ve metin yok. Gerçek oranı sunucu verir, başlık ve
 * Paylaş butonu görselin yüklenmesini beklemeden yerleşir. */
export function SectionArt({ section }: { section: Section }) {
  return <Image {...sectionImage(section)} alt="" unoptimized draggable={false}
    className={styles.art} fetchPriority="low" />;
}

export function SectionTitle({ section, children }: { section?: Section; children: ReactNode }) {
  if (!section) return children;
  return (
    <div className={styles.identity}>
      <SectionArt section={section} />
      {children}
    </div>
  );
}
