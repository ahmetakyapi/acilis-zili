import type { VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { TechnicalAnalysisRow } from "@/lib/schema";
import { formatPercent, formatPrice, SIGN_GAP } from "@/lib/utils";
import { compareLevels } from "./directory-data";
import styles from "./PlanComparison.module.css";

/** Ortadaki çentik kart fiyatı. Birim değişince ölçek ve bar boyu
 *  değişmez, dolar ve yüzde aynı mesafenin iki karşılığı. */
export function PlanComparison({ row, price, verdict, locale, t }: {
  row: TechnicalAnalysisRow;
  price: number | null;
  verdict: VerdictKey;
  locale: Locale;
  t: Dictionary;
}) {
  const levels = compareLevels(verdict, price, row);
  const canCompare = levels.some((level) => level.pct !== null);
  const money = (value: number) => formatPrice(value, locale, {
    currency: true,
    digits: value !== 0 && Math.abs(value) < 1 ? 4 : 2,
  });
  const dollars = (amount: number) => {
    const text = money(Math.abs(amount));
    if (!/[1-9]/.test(text)) return text;
    return `${amount < 0 ? "−" : "+"}${SIGN_GAP}${text}`;
  };
  if (!levels.length) return <p className={styles.empty}>{t.technicalVisuals.noLevels}</p>;
  const name = `technical-distance-${row.symbol}`;
  return (
    <div className={styles.comparison}>
      <div className={styles.title}>
        <span>{canCompare ? t.technicalVisuals.distanceFromPrice : t.technicalVisuals.levelsTitle}</span>
        {canCompare && (
          <fieldset className={styles.units}>
            <legend className="sr-only">{row.symbol} · {t.technicalVisuals.distanceFromPrice}</legend>
            <label>
              <input type="radio" name={name} value="percent" defaultChecked />
              <span>%</span>
            </label>
            <label>
              <input type="radio" name={name} value="usd" />
              <span>$</span>
            </label>
          </fieldset>
        )}
      </div>
      <dl className={styles.rows}>
        {levels.map((level, index) => {
          const { kind, value, high, fraction, pct } = level;
          const label = kind === "zone" ? t.technical.entryZone
            : kind === "stop" ? t.technical.stop
            : level.state ? t.technical.openPlan[level.state][kind]
            : t.technicalVisuals.axisTarget;
          const below = pct !== null && pct < 0;
          const width = (fraction ?? 0) * 50;
          return (
            <div key={kind} className={styles.row} data-kind={kind} data-state={level.state}>
              <dt>{label}</dt>
              <dd className={styles.values}>
                <span className={styles.amount}>
                  <b className="numeral">{money(value)}</b>
                  {high !== undefined && high !== value && <b className="numeral">– {money(high)}</b>}
                </span>
                {pct !== null && level.dollars !== null && (
                  <span className={styles.delta}>
                    <b className="numeral" data-unit="percent">{formatPercent(pct, locale)}</b>
                    <b className="numeral" data-unit="usd">{dollars(level.dollars)}</b>
                  </span>
                )}
              </dd>
              {fraction !== null && (
                <dd aria-hidden className={`value-lane ${styles.plot}`}>
                  {fraction > 0 && (
                    <i className="value-bar bar-fill" data-end={below ? "start" : "end"} style={{
                      left: `${below ? 50 - width : 50}%`,
                      width: `${width}%`,
                      animationDelay: `calc(${index} * var(--step))`,
                    }} />
                  )}
                  <i className={styles.zero} data-at-price={fraction === 0 || undefined} />
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </div>
  );
}
