import { SquaresFour } from "@phosphor-icons/react/dist/ssr";
import { verdictTextClass, type VerdictChoice, type verdictFilterLabels } from "@/lib/analysis";
import { VerdictIcon } from "./VerdictPill";
import styles from "./VerdictFilter.module.css";

const OPTIONS = ["all", "buy", "hold", "sell"] as const;

/** Teknik planlarda seçimi CSS okur, bilanço listesinde aramayla birlikte
 * React yönetir. İki yüzeyde de dört seçenek sabit, boş görüş seçilemez. */
export function VerdictFilter({ area, controls, counts, labels, selection }: {
  area: "technical" | "analysis";
  controls?: string;
  counts: Record<VerdictChoice, number>;
  labels: ReturnType<typeof verdictFilterLabels>;
  selection?: { value: VerdictChoice; onChange: (key: VerdictChoice) => void };
}) {
  return (
    <fieldset className={styles.filter}>
      <legend>{labels.legend}</legend>
      {OPTIONS.map((key, index) => {
        const id = `${area}-filter-${key}`;
        const count = counts[key];
        return (
          <span key={key} className="contents">
            {/* Önceden teknik dağılım ile aynı radyoya iki etiket bağlıydı
                ve açık ad olmadan ekran okuyucu "SAT 2 SAT 2" diyordu.
                Artık bu radyolar yalnız kendi listesini süzüyor. */}
            <input
              type="radio"
              name={`${area}-stance`}
              id={id}
              value={key}
              data-i={index}
              aria-controls={controls}
              aria-label={`${labels[key]} ${count}`}
              disabled={!count}
              {...(selection
                ? { checked: selection.value === key, onChange: () => selection.onChange(key) }
                : { defaultChecked: key === "all" })}
            />
            <label htmlFor={id}>
              {key === "all" ? (
                <SquaresFour size="1.1em" className="shrink-0" weight="bold" aria-hidden />
              ) : (
                <VerdictIcon verdict={key} className={count ? verdictTextClass(key) : undefined} />
              )}
              {labels[key]}
              <b className="numeral">{count}</b>
            </label>
          </span>
        );
      })}
    </fieldset>
  );
}
