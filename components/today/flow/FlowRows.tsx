import { ArrowRight, Buildings, CaretDown, ChartLineUp } from "@phosphor-icons/react";
import { LogoTile } from "@/components/ui/primitives";
import { displayFlowStatus, type DayFlowSnapshot } from "@/lib/day-flow";
import type { Dictionary, Locale } from "@/lib/i18n";
import { flowRowTime } from "./row-time";
import styles from "./FlowRows.module.css";

/** Seyrek günün satırı kendi saatini, şirketini ve varsa ilk gerçek ölçüyü
 *  taşır. Önizlemeye dokununca o gün ve o kayıt birlikte açılır. */
export function FlowRows({ day, labels, locale, nowMs, onPick, openId, detailId }: {
  day: DayFlowSnapshot;
  labels: Dictionary["dayFlow"];
  locale: Locale;
  nowMs: number;
  onPick: (id: string) => void;
  openId?: string | null;
  detailId?: (id: string) => string;
}) {
  const preview = !detailId;
  return (
    <ul className={styles.rows} data-flow-rows="">
      {day.events.map((event) => {
        const members = event.members ?? [];
        const single = members.length === 1 ? members[0] : null;
        const time = flowRowTime(event, day, locale);
        const kind = event.detail ?? (event.kind === "earnings" ? labels.earnings : labels.economic);
        const value = single?.eps ?? single?.epsEstimate ?? event.actual ?? event.forecast;
        const metric = single?.eps ? labels.eps : single?.epsEstimate ? labels.epsEstimate : event.actual ? labels.actual : labels.forecast;
        const status = displayFlowStatus(event, nowMs);
        const open = openId === event.id;
        return (
          <li key={event.id} data-event-id={event.id}>
            <button type="button" className={styles.row} onClick={() => onPick(event.id)}
              aria-expanded={preview ? undefined : open}
              aria-controls={open ? detailId?.(event.id) : undefined}>
              <span className={styles.mark} aria-hidden>
                {members.length ? members.slice(0, 3).map((m) => (
                  <LogoTile key={m.symbol} size="md" symbol={m.symbol} logoUrl={m.logoUrl} />
                )) : event.kind === "event" ? <ChartLineUp size={22} weight="duotone" /> : <Buildings size={22} />}
              </span>
              <span className={styles.identity}>
                <strong>{single?.name ?? event.title}</strong>
                <span>{single?.name && single.symbol !== single.name ? `${single.symbol} · ` : ""}{kind}</span>
              </span>
              {value && <span className={styles.metric}>{metric}<b className="numeral">{value}</b></span>}
              <span className={styles.time}>
                {time ? <>
                  <b className="numeral">{time.primary}</b>
                  <span className="numeral">{time.secondary}</span>
                </> : <span>{labels.timeUnknown}</span>}
                {status !== "scheduled" && <span>{labels[status]}</span>}
              </span>
              {preview ? <ArrowRight size={16} weight="bold" aria-hidden /> : <CaretDown size={16} weight="bold" aria-hidden />}
              <span className="sr-only">{preview ? labels.axis.openDay : labels.selectEvent}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
