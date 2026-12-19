import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { LogoTile } from "@/components/ui/primitives";
import type { Dictionary } from "@/lib/i18n";
import { technicalHref } from "@/lib/technical";
import type { PlanStatusKind } from "@/lib/technical-plan-status";
import { PlanStatusPill } from "./PlanState";
import styles from "./PlanStatusList.module.css";

/** Telefonda açık satır sayısı; kalanı yerinde açılan anahtarın arkasında
 *  (arayuz.md → "Uzun liste ilk 5–10 satır"). Liste duruma göre sıralı,
 *  katlanan kuyruk çoğunlukla "Alım Yok". */
const PHONE_ROWS = 10;

export type PlanStatusItem = {
  symbol: string;
  name: string;
  logoUrl: string | null;
  kind: PlanStatusKind;
};

/**
 * AÇILIŞIN ASIL İÇERİĞİ — her hisse, logosu ve planının durumu (19 Aralık
 * 2026, Mobil Tur 3).
 *
 * Sahibinin sözü (telefon ekran görüntüsüyle): "Buranın da ilk açılırken ne
 * yaptığı anlaşılmıyor, şirketler gözükmüyor." 390'da ilk ekran başlık,
 * iki katlı künye ("Son Yayın", "Alım Bölgesine Uzaklık") ve dört sayılık
 * görüş dağılımıydı; ilk şirket y≈550'de, kartın içinde başlıyordu ve
 * "hangisi şimdi alım bölgesinde" sorusu ancak on beş kartı tek tek
 * okuyarak cevaplanıyordu. Şimdi kapağın görseli bu liste: logo + sembol +
 * durum etiketi, ŞİMDİ OKUNACAK OLAN ÖNCE (`sortByStatus`), satır analize
 * gider. Etiket kartın etiketiyle aynı fonksiyondan (`planFacts`).
 * Dağılım sayıları (AL/TUT/SAT) hemen alttaki süzgecin üstünde zaten
 * yazılı; kapakta ikinci kez durmuyor.
 */
export function PlanStatusList({ items, t }: { items: readonly PlanStatusItem[]; t: Dictionary }) {
  const hidden = Math.max(0, items.length - PHONE_ROWS);
  return (
    <section className={styles.host} aria-labelledby="plan-status-title">
      <h2 id="plan-status-title" className={styles.title}>{t.planStatus.listTitle}</h2>
      <FoldToggle
        id="plan-durumlari"
        phone
        hiddenCount={hidden}
        more={t.technical.foldMore.replace("{n}", String(hidden))}
        less={t.technical.foldLess}
      >
        <ul className={styles.list}>
          {items.map((item, index) => (
            <li key={item.symbol} data-fold={index >= PHONE_ROWS || undefined}>
              <Link href={technicalHref(item.symbol)} prefetch={false} className={styles.row}>
                <LogoTile symbol={item.symbol} logoUrl={item.logoUrl} size="sm" />
                <span className={styles.id}>
                  <b>{item.symbol}</b>
                  <span className={styles.name}>{item.name}</span>
                </span>
                <PlanStatusPill kind={item.kind} t={t} />
              </Link>
            </li>
          ))}
        </ul>
      </FoldToggle>
    </section>
  );
}
