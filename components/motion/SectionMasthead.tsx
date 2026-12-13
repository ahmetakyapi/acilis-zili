import { SectionTitle } from "@/components/brand/SectionArt";
import type { Section } from "@/components/brand/section-art";
import type { ReactNode } from "react";
import { HeroAccent } from "./HeroAccent";
import styles from "./EditorialExperience.module.css";

/** Compact editorial opening: the page's live data or story stays above the fold.
 *
 * `aside` KAPAĞIN SAĞ YARISINI DOLDURUR. Kapak bir sütun akışıydı ve geniş
 * ekranda sağ yarısı (ölçüldü: /mercek 1440px'te 1320 piksellik kutunun 690
 * pikseli) tümüyle boştu; ekranın kendi denetimi hemen ALTINDA, ayrı bir
 * şeritte duruyordu. Denetim yukarı alınınca hem o boşluk iş görüyor hem de
 * ilk ekrana bir şerit kadar daha içerik giriyor. Dar ekranda ızgara tek
 * kolona iner ve denetim yine başlığın altına geçer.
 */
export function SectionMasthead({ section, title, description, aside, share, embedded = false }: {
  /* `description` düğüm de olabilir (14 Kasım): endeks sayfasının ilk
     cümlesi kotasyonları bekleyen, kendi Suspense sınırındaki özet. */
  section?: Section;
  title: string; description: ReactNode; aside?: ReactNode; share?: ReactNode; embedded?: boolean;
}) {
  return <header className={`${styles.masthead} page-masthead`} data-embedded={embedded} data-has-aside={!!aside}>
    {/* Sağ yarıda veri varken yay YOK (10 Ekim): /tema'da sıralamanın
        rakam sütununun arkasından geçiyordu (tasarım denetimi). */}
    {!embedded && !aside && <HeroAccent />}
    <div className="page-heading-copy page-title-row">
      <SectionTitle section={section}><h1>{title}</h1></SectionTitle>
      {share && <div className="page-title-actions">{share}</div>}
    </div>
    <p className={styles.mastheadDescription}>{description}</p>
    {aside && <div data-masthead-aside className={styles.mastheadAside}>{aside}</div>}
  </header>;
}
