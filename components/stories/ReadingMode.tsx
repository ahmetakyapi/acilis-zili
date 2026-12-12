import { Rows } from "@phosphor-icons/react/dist/ssr";
import styles from "./ReadingMode.module.css";

/**
 * Haber ve Mercek arşivinde göz gezdirme. Sunucunun bastığı liste yerinde
 * kalır, seçim yalnızca görünümü değiştirir. Yerli onay kutusu klavyeden
 * ve JavaScript gelmeden çalışır, açık katlamaları da sıfırlamaz.
 */
export function ReadingMode({ label }: { label: string }) {
  return (
    <label className={styles.mode}>
      <input type="checkbox" className="sr-only" data-reading-compact />
      <Rows size={18} weight="bold" aria-hidden />
      <span>{label}</span>
      <i aria-hidden />
    </label>
  );
}
