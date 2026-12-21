import type { CSSProperties } from "react";
import { LogoTile, Panel, PanelHeader } from "@/components/ui/primitives";
import { buildMonthGrid, type MonthCell } from "@/lib/earnings-month";
import type { SymbolMeta } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { listLogoSrc } from "@/lib/logos";
import { formatMoneyCompact } from "@/lib/utils";
import type { MarketHoliday } from "@/lib/market-hours";
import type { EarningsRow } from "@/lib/schema";
import styles from "./EarningsMonth.module.css";

/**
 * AYIN BİLANÇO TAKVİMİ — Takvim sekmesinde "Ay" seçiliyken ufkun yerinde
 * (21 Aralık 2026, sahibinin sözü: "Buralar falan da cok kotu aylik da
 * haftalik da falan hepsi tekrar kurgulanmali"). Eski Takvim Yoğunluğu
 * (hafta toplamı çubukları, `EarningsActivity`) kalktı: dört çubuk hangi
 * GÜNÜN kalabalık olduğunu ve o gün kimin açıkladığını söylemiyordu.
 *
 * Gerçek bir ay ızgarası, lejantsız:
 *   - Satırlar haftalar, sütunlar Pzt–Cum (hafta sonu yok).
 *   - Hücre: gün numarası (ayın ilk görünen gününde ay adı), "N Bilanço",
 *     piyasa değerine göre en büyük üç şirketin logosu ve en büyüğün
 *     sembolü. Okur önemli raporu logodan tanır.
 *   - Yoğunluk sayının kendisi ve ÇOK hafif bir `--primary` tonu
 *     (`count / ayın en yoğun günü`); metin her tonda okunur kalır.
 *   - Bugün çerçeveli, geçmiş gün soluk, tam gün tatil taralı "Tatil",
 *     aralık dışı gün yalnız soluk numara.
 *   - Hücre gün listesindeki bölüme (`#earnings-day-…`) iner.
 * Mantık saf ve testli: `lib/earnings-month.ts`.
 */
export function EarningsMonth({
  rows,
  meta,
  holidays,
  from,
  to,
  readerToday,
  locale,
  t,
}: {
  rows: readonly EarningsRow[];
  meta: Record<string, SymbolMeta>;
  holidays: readonly MarketHoliday[];
  from: string;
  to: string;
  /** Okurun günü: çerçeve ve geçmiş günlerin solukluğu bununla. */
  readerToday: string;
  locale: Locale;
  t: Dictionary;
}) {
  const m = t.earningsMonth;
  const grid = buildMonthGrid({
    rows: rows.map((row) => ({ symbol: row.symbol, reportDate: row.reportDate, marketCap: meta[row.symbol]?.marketCap ?? null })),
    from,
    to,
    holidays,
    today: readerToday,
  });
  if (grid.weeks.length === 0) return null;

  const intlLocale = locale === "tr" ? "tr-TR" : "en-US";
  const monthName = new Intl.DateTimeFormat(intlLocale, { month: "short", timeZone: "UTC" });
  const weekdayName = new Intl.DateTimeFormat(intlLocale, { weekday: "short", timeZone: "UTC" });
  const longDate = new Intl.DateTimeFormat(intlLocale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const at = (date: string) => new Date(`${date}T12:00:00Z`);
  const countText = (count: number) =>
    (count === 1 ? m.countOne : m.countMany).replace("{count}", count.toLocaleString(locale));
  // Liste yalnız bilançosu olan günlere bölüm açıyor; bağlantı ancak oraya.
  const listed = new Set(rows.map((row) => row.reportDate));

  const weekdays = grid.weeks[0].map((cell) => weekdayName.format(at(cell.date)));

  const cellLabel = (cell: MonthCell) => {
    const date = longDate.format(at(cell.date));
    if (cell.kind === "closed") return m.cellHoliday.replace("{date}", date);
    if (cell.count === 0) return m.cellEmpty.replace("{date}", date);
    return m.cellLabel
      .replace("{date}", date)
      .replace("{count}", cell.count.toLocaleString(locale))
      .replace("{symbols}", cell.top.map((entry) => entry.symbol).join(", "));
  };

  return (
    <Panel className={styles.panel} data-motion-reveal>
      <PanelHeader title={m.title} meta={countText(grid.total)} />
      <div className={styles.frame}>
        <div className={styles.weekdays} aria-hidden>
          {weekdays.map((name) => <span key={name}>{name}</span>)}
        </div>
        <ol className={styles.grid} aria-label={m.gridLabel}>
          {grid.weeks.flat().map((cell) => {
            const head = (
              <span className={styles.date} aria-hidden>
                <span className={styles.day}>{cell.day}</span>
                {cell.showMonth && <span className={styles.month}>{monthName.format(at(cell.date))}</span>}
              </span>
            );
            if (cell.kind === "out") {
              return <li key={cell.date} className={styles.cell} data-kind="out" aria-hidden>{head}</li>;
            }
            const body = (
              <>
                {head}
                {cell.kind === "closed" ? (
                  <span className={styles.holiday} aria-hidden>{m.holiday}</span>
                ) : cell.count > 0 ? (
                  <>
                    <span className={styles.count} aria-hidden>
                      <b>{cell.count.toLocaleString(locale)}</b>
                      <span className={styles.word}>{cell.count === 1 ? m.wordOne : m.wordMany}</span>
                    </span>
                    <span className={styles.leaders} aria-hidden>
                      {/* YALNIZ GERÇEK LOGO (21 Aralık 2026, canlı inceleme):
                          logosu olmayanın harf karosu hücrede "HT PD DP"
                          gibi çip kalabalığı yapıyordu. Logosu olan en
                          büyükler üst üste; günün en büyüğü sembol ve
                          piyasa değeriyle yazılı. */}
                      {cell.top.some((entry) => listLogoSrc(entry.symbol)) && (
                        <span className={styles.logos}>
                          {cell.top
                            .filter((entry) => listLogoSrc(entry.symbol))
                            .map((entry) => (
                              <LogoTile key={entry.symbol} symbol={entry.symbol} logoUrl={listLogoSrc(entry.symbol)} size="sm" className={styles.logo} />
                            ))}
                        </span>
                      )}
                      <span className={styles.symbol}>
                        {cell.top[0]?.symbol}
                        {cell.top[0]?.marketCap ? (
                          <span className={styles.cap}>{formatMoneyCompact(cell.top[0].marketCap, locale)}</span>
                        ) : null}
                      </span>
                    </span>
                  </>
                ) : null}
                <span className="sr-only">{cellLabel(cell)}{cell.today ? ` · ${m.today}` : ""}</span>
              </>
            );
            const style = { "--heat": cell.heat.toFixed(3) } as CSSProperties;
            const common = {
              className: styles.cellBody,
              "data-today": cell.today || undefined,
              "aria-current": cell.today ? ("date" as const) : undefined,
            };
            return (
              <li
                key={cell.date}
                className={styles.cell}
                data-kind={cell.kind}
                data-past={cell.past || undefined}
                data-busy={cell.count > 0 || undefined}
                style={style}
              >
                {cell.kind === "open" && cell.count > 0 && listed.has(cell.date) ? (
                  <a href={`#earnings-day-${cell.date}`} {...common}>{body}</a>
                ) : (
                  <div {...common}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </Panel>
  );
}
