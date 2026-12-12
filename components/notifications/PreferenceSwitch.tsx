import { useId } from "react";
import styles from "./PreferenceSwitch.module.css";

/** Hesap genelindeki üç tercih grubunun ortak anahtarı. Gerçek onay
 *  kutusunu korur. Başlık kısa erişilebilir ad, ipucu ise açıklamadır. */
export function PreferenceSwitch({
  title, hint, checked, disabled, onChange, divided = false,
}: {
  title: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
  divided?: boolean;
}) {
  const id = useId();
  return (
    <label className={styles.row} data-divided={divided || undefined}>
      <span className={styles.copy}>
        <span id={id} className="text-sm font-semibold text-strong">{title}</span>
        <span id={`${id}-hint`} className="text-small leading-relaxed text-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className={styles.control}
      />
    </label>
  );
}
