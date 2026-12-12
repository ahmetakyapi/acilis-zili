import styles from "./Embed.module.css";

export function SessionLine({ times, labels, zone }: {
  times: { open: string; close: string };
  labels: { openAt: string; closeAt: string; nextDay: string };
  zone: string;
}) {
  return (
    <p className={`${styles.meta} ${styles.session} numeral`}>
      <span>{labels.openAt} <strong>{times.open}</strong></span>
      <span className={styles.rail} aria-hidden />
      <span>{labels.closeAt} <strong>{times.close}</strong>
        {times.close < times.open && <sup aria-label={labels.nextDay} title={labels.nextDay}>+1</sup>}
      </span>
      <span>{zone}</span>
    </p>
  );
}
