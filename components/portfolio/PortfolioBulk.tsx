"use client";

import { SELECTION_TRANSITION } from "@/lib/motion";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  CaretDown,
  CircleNotch,
  Equals,
  LockSimple,
  PencilSimple,
  Plus,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { bulkUpdatePositionsAction, type BulkResult } from "@/app/actions/portfolio";
import { DatePicker } from "@/components/ui/DatePicker";
import { buttonClass, LogoTile } from "@/components/ui/primitives";
import { formatIsoDate } from "@/lib/fx";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import {
  diffHoldings,
  parseBulkText,
  projectRow,
  readBulkNumber,
  targetFromNumbers,
  type BrokerOrder,
  type BulkAction,
  type BulkApplyItem,
  type BulkFormat,
  type BulkTarget,
  type DiffRow,
  type DiffStatus,
  type ExistingLot,
  type TargetError,
} from "@/lib/portfolio-bulk";
import { cn, formatPrice, isValidSymbol, plural } from "@/lib/utils";
import styles from "./Workbench.module.css";
import bulkStyles from "./PortfolioBulk.module.css";

/**
 * TOPLU GÜNCELLEME — yapıştır (ya da satır satır gir), farkı gör, onayla
 * (3 Aralık 2026). Kural ve hesap `lib/portfolio-bulk.ts`, yazma
 * `bulkUpdatePositionsAction` (tek işlem).
 *
 * KARARLAR (sahibi "kararları kendin ver" dedi; gerekçeler):
 * - Varsayılan biçim "Aracı Kurum Görünümü": sahibinin elindeki ekran bu
 *   (sembol, fiyat, değer, K/Z); adet ve maliyet hesaplanır.
 * - Gözden geçirme ZORUNLU ve ayrı adım: hiçbir sayı onaysız yazılmaz;
 *   ekstreden içe aktarmadaki onay adımıyla aynı ilke.
 * - Durum etiketi NÖTR + ikon. Artış/azalış portföyün kârı ya da zararı
 *   değil, adet değişimi; yeşil/kırmızı yön renkleri yanlış anlam taşırdı.
 *   "Yeni" de mavi değil: mavi etkileşimdir (arayüz kuralı "Renk anlam
 *   taşır").
 * - Tablo değil kompakt satır kartı: telefonda yatay kaymaz (arayüz
 *   kuralı "Tablo telefonda YATAY KAYMAZ"); önce → sonra tek satırda.
 * - "Aynı" satırlar katlı bir satırda toplanır: dokunulmayacak satırlar
 *   kararın arasına girmesin.
 * - "Kaldırılacak" varsayılan İŞARETSİZ: kurum listesi eksik kopyalanmış
 *   olabilir; silme okurun açık kararı.
 * - Tek "İşlem Günü": yeni partilerin alış ve satışların satış günü.
 *   Kurum ekranı tek bir anın fotoğrafı; satır başına gün sormak yükü
 *   artırır, varsayılan bugün.
 */

type Labels = Dictionary["portfolioBulk"];
type ManualRow = { key: number; symbol: string; a: string; b: string; c: string };

const QTY_DECIMALS = 8;
const COST_DECIMALS = 6;
/** Durumların ekrandaki sırası: karar isteyenler önce, dokunulmayan sonda. */
const STATUS_ORDER: DiffStatus[] = ["decrease", "increase", "adjust", "new", "remove", "same"];
const STATUS_ICON = {
  same: Equals,
  increase: ArrowUp,
  decrease: ArrowDown,
  new: Plus,
  remove: Trash,
  adjust: PencilSimple,
} as const;

const blankRow = (key: number): ManualRow => ({ key, symbol: "", a: "", b: "", c: "" });
const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

export function PortfolioBulk({
  labels: L,
  locale,
  today,
  minDate,
  maxPositions,
  existing,
  onCancel,
  onApplied,
}: {
  labels: Labels;
  locale: Locale;
  today: string;
  minDate: string;
  maxPositions: number;
  existing: ExistingLot[];
  onCancel: () => void;
  onApplied: (ids: string[], symbols: number, salesKept: boolean) => void;
}) {
  const [format, setFormat] = useState<BulkFormat>("broker");
  const [entry, setEntry] = useState<"paste" | "rows">("paste");
  const [text, setText] = useState("");
  const [order, setOrder] = useState<BrokerOrder>("auto");
  const [manual, setManual] = useState<ManualRow[]>([blankRow(0), blankRow(1), blankRow(2)]);
  const [phase, setPhase] = useState<"input" | "review">("input");
  const [decisions, setDecisions] = useState<Record<string, BulkAction>>({});
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [sellPrices, setSellPrices] = useState<Record<string, string>>({});
  const [date, setDate] = useState(today);
  const [dateValid, setDateValid] = useState(true);
  const [showSame, setShowSame] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const decimal = locale === "tr" ? "," : ".";
  const money = (value: number) => formatPrice(value, locale, { currency: true, digits: 2 });
  const qtyText = (value: number) =>
    new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 4 }).format(value);

  /* ---- Okuma: yapıştırılan metin ya da satır satır giriş ---- */
  const parsed = useMemo(() => {
    if (entry === "paste") {
      const outcome = parseBulkText(text, { format, order, locale });
      return {
        rows: outcome.rows.map((row) => ({ key: `l${row.line}-${row.symbol}`, line: row.line, symbol: row.symbol, result: row.result })),
        order: outcome.order,
        decimal: outcome.decimal,
      };
    }
    const seen = new Set<string>();
    const rows = manual
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.symbol.trim() || row.a.trim() || row.b.trim() || row.c.trim())
      .map(({ row, index }) => {
        const symbol = row.symbol.trim().toUpperCase();
        const fields = format === "lots" ? [row.a, row.b] : [row.a, row.b, row.c];
        const numbers = fields.map((field) => readBulkNumber(field, decimal));
        const duplicate = seen.has(symbol);
        seen.add(symbol);
        const result =
          duplicate || !isValidSymbol(symbol)
            ? ({ ok: false, error: "symbol" } as const)
            : numbers.some((n) => n === null)
              ? ({ ok: false, error: "numbers" } as const)
              : targetFromNumbers(format, symbol, numbers as NonNullable<(typeof numbers)[number]>[], "priceFirst");
        return { key: `m${row.key}`, line: index + 1, symbol, result };
      });
    return { rows, order: "priceFirst" as const, decimal };
  }, [entry, text, format, order, locale, manual, decimal]);

  const targets = useMemo(
    () => parsed.rows.flatMap((row) => (row.result.ok ? [row.result.target] : [])),
    [parsed.rows],
  );
  const failures = parsed.rows.filter((row) => !row.result.ok) as { key: string; line: number; symbol: string; result: { ok: false; error: TargetError } }[];

  /* ---- Fark ---- */
  const diff = useMemo(
    () => diffHoldings(existing, targets).sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)),
    [existing, targets],
  );
  const actionable = diff.filter((row) => row.status !== "same");
  const same = diff.filter((row) => row.status === "same");

  function startReview() {
    const nextDecisions: Record<string, BulkAction> = {};
    const nextSelected: Record<string, boolean> = {};
    const nextPrices: Record<string, string> = {};
    for (const row of diff) {
      if (row.actions.length === 0) continue;
      nextDecisions[row.symbol] = row.actions[0];
      nextSelected[row.symbol] = row.status !== "remove";
      if (row.target?.priceUsd) nextPrices[row.symbol] = String(row.target.priceUsd).replace(".", decimal);
    }
    setDecisions(nextDecisions);
    setSelected(nextSelected);
    setSellPrices(nextPrices);
    setSaveError(null);
    setPhase("review");
  }

  const actionOf = (row: DiffRow): BulkAction | null => (selected[row.symbol] ? (decisions[row.symbol] ?? null) : null);
  const salePrice = (row: DiffRow): number | null => {
    const raw = sellPrices[row.symbol];
    const value = raw ? readBulkNumber(raw, decimal)?.value ?? null : null;
    return value !== null && value > 0 ? value : null;
  };

  const chosen = actionable.filter((row) => actionOf(row) !== null);
  const missingPrice = chosen.some((row) => actionOf(row) === "sell" && salePrice(row) === null);
  const totalBefore = existing.reduce((sum, lot) => sum + lot.quantity * lot.costUsd, 0);
  const totalAfter = diff.reduce((sum, row) => {
    const after = projectRow(row, actionOf(row), existing);
    return sum + (after?.totalCostUsd ?? 0);
  }, 0);

  async function apply() {
    if (chosen.length === 0 || missingPrice || !dateValid) return;
    const items: BulkApplyItem[] = chosen.map((row) => {
      const action = actionOf(row)!;
      const quantity = row.target?.quantity ?? row.before?.quantity ?? 0;
      const avg = row.target?.avgCostUsd ?? row.before?.avgCostUsd ?? 0;
      return {
        symbol: row.symbol,
        action,
        quantity: round(quantity, QTY_DECIMALS),
        avgCostUsd: round(avg, COST_DECIMALS),
        priceUsd: action === "sell" ? salePrice(row) : null,
        seen: row.before ? { quantity: row.before.quantity, totalCostUsd: row.before.totalCostUsd } : null,
      };
    });
    setSaving(true);
    setSaveError(null);
    let result: BulkResult;
    try {
      result = await bulkUpdatePositionsAction({ items, boughtAt: date, soldAt: date });
    } catch {
      /* Ağ ya da dağıtım sonrası eski sekme: düğme "Uygulanıyor"da kalmasın
         (kalıp PortfolioWorkbench → `settle`). */
      result = { status: "error", error: "failed" };
    }
    setSaving(false);
    if (result.status === "saved") {
      onApplied(result.ids, items.length, result.salesKept === true);
      return;
    }
    const E = L.errors;
    const symbol = result.symbol ?? "";
    setSaveError(
      result.error === "invalid"
        ? symbol
          ? E.invalid.replace("{symbol}", symbol)
          : E.invalidAny
        : result.error === "saleTooMany"
          ? E.saleTooMany.replace("{symbol}", symbol)
          : result.error === "limit"
            ? E.limit.replace("{max}", String(maxPositions))
            : E[result.error],
    );
  }

  /* ======================================================================
     Giriş
     ====================================================================== */
  if (phase === "input") {
    const orderName = parsed.order === "priceFirst" ? L.orderPriceFirst : L.orderValueFirst;
    const columns = format === "lots" ? [L.colQuantity, L.colAvgCost] : [L.colPrice, L.colValue, L.colPnl];
    return (
      <div className={styles.importer}>
        <p className={bulkStyles.intro}>{L.intro}</p>

        <div className={bulkStyles.controls}>
          <Segment
            label={L.formatLabel}
            value={format}
            options={[
              ["broker", L.formatBroker],
              ["lots", L.formatLots],
            ]}
            onChange={(next) => setFormat(next as BulkFormat)}
            id="bulk-format"
          />
          <Segment
            label={L.entryLabel}
            value={entry}
            options={[
              ["paste", L.entryPaste],
              ["rows", L.entryRows],
            ]}
            onChange={(next) => setEntry(next as "paste" | "rows")}
            id="bulk-entry"
          />
        </div>
        <p className={styles.importHint}>{format === "lots" ? L.formatLotsHint : L.formatBrokerHint}</p>

        {entry === "paste" ? (
          <div className={styles.fieldBlock}>
            <label className={styles.label} htmlFor="bulk-paste">
              {L.pasteLabel}
            </label>
            <textarea
              id="bulk-paste"
              className={cn(styles.input, bulkStyles.paste)}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={format === "lots" ? L.pastePlaceholderLots : L.pastePlaceholderBroker}
              spellCheck={false}
              autoComplete="off"
              rows={6}
            />
            {format === "broker" && (
              <div className={bulkStyles.orderRow}>
                <Segment
                  label={L.orderLabel}
                  value={order}
                  options={[
                    ["auto", L.orderAuto],
                    ["priceFirst", L.orderPriceFirst],
                    ["valueFirst", L.orderValueFirst],
                  ]}
                  onChange={(next) => setOrder(next as BrokerOrder)}
                  id="bulk-order"
                  small
                />
                {order === "auto" && targets.length > 0 && (
                  <span className={styles.fieldHint}>{L.orderDetected.replace("{order}", orderName)}</span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className={bulkStyles.manual} role="group" aria-label={L.entryRows}>
            <div className={bulkStyles.manualHead} aria-hidden data-cols={columns.length}>
              <span>{L.colSymbol}</span>
              {columns.map((column) => (
                <span key={column}>{column}</span>
              ))}
            </div>
            {manual.map((row, index) => (
              <div key={row.key} className={bulkStyles.manualRow} data-cols={columns.length}>
                <input
                  className={cn(styles.input, bulkStyles.manualSymbol)}
                  value={row.symbol}
                  aria-label={`${L.colSymbol} ${index + 1}`}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={index === 0 ? "MU" : ""}
                  onChange={(event) => {
                    const value = event.target.value.toUpperCase();
                    setManual((prev) => prev.map((r) => (r.key === row.key ? { ...r, symbol: value } : r)));
                  }}
                />
                {(["a", "b", "c"] as const).slice(0, columns.length).map((field, i) => (
                  <input
                    key={field}
                    className={cn(styles.input, bulkStyles.manualNumber)}
                    value={row[field]}
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={`${columns[i]} ${index + 1}`}
                    onChange={(event) => {
                      const value = event.target.value;
                      setManual((prev) => prev.map((r) => (r.key === row.key ? { ...r, [field]: value } : r)));
                    }}
                  />
                ))}
                <button
                  type="button"
                  className={bulkStyles.removeRow}
                  aria-label={L.removeRow.replace("{n}", String(index + 1))}
                  onClick={() => setManual((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== row.key) : [blankRow(row.key + 1)]))}
                >
                  <X size={14} weight="bold" aria-hidden />
                </button>
              </div>
            ))}
            <button
              type="button"
              className={cn(styles.linkButton, bulkStyles.addRow)}
              onClick={() => setManual((prev) => [...prev, blankRow(Math.max(0, ...prev.map((r) => r.key)) + 1)])}
            >
              <Plus size={15} weight="bold" aria-hidden />
              {L.addRow}
            </button>
          </div>
        )}

        {/* ---- Okunanlar ---- */}
        <section className={styles.reviewSection} aria-live="polite">
          {parsed.rows.length === 0 ? (
            <p className={styles.importHint}>{L.emptyInput}</p>
          ) : (
            <>
              <p className={bulkStyles.readTitle}>
                <span className="numeral">{plural(targets.length, L.readCountOne, L.readCount).replace("{n}", String(targets.length))}</span>
                {entry === "paste" && <span className={styles.fieldHint}>{L.decimalDetected.replace("{sep}", parsed.decimal === "," ? "," : ".")}</span>}
              </p>
              <ul className={bulkStyles.readList}>
                {parsed.rows.map((row) =>
                  row.result.ok ? (
                    <li key={row.key} className={bulkStyles.readItem}>
                      <span className={bulkStyles.symbol}>{row.symbol}</span>
                      <span className="numeral text-small text-muted">
                        {qtyText(row.result.target.quantity)} · {L.avg.replace("{price}", money(row.result.target.avgCostUsd))}
                      </span>
                    </li>
                  ) : null,
                )}
              </ul>
              {failures.length > 0 && (
                <ul className={bulkStyles.failList}>
                  {failures.map((row) => (
                    <li key={row.key}>
                      <WarningCircle size={15} weight="duotone" aria-hidden />
                      <span>
                        <strong>{L.rowLine.replace("{n}", String(row.line))}</strong>
                        {row.symbol ? ` · ${row.symbol}` : ""} — {L.rowErrors[row.result.error]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        <p className={styles.privacyInline}>
          <LockSimple size={14} weight="duotone" aria-hidden />
          {L.privacy}
        </p>

        <div className={styles.composerActions}>
          <button type="button" className={buttonClass({ variant: "quiet", size: "lg" })} onClick={onCancel}>
            {L.cancel}
          </button>
          <button
            type="button"
            className={buttonClass({ size: "lg", className: styles.submit })}
            disabled={targets.length === 0}
            onClick={startReview}
          >
            {L.review}
          </button>
        </div>
      </div>
    );
  }

  /* ======================================================================
     Gözden geçir
     ====================================================================== */
  const needsDate = chosen.some((row) => {
    const action = actionOf(row);
    return action === "addLot" || action === "sell" || action === "new";
  });

  return (
    <div className={styles.importer}>
      {/* ---- Toplam: önce → sonra ---- */}
      <div className={bulkStyles.totals}>
        <div>
          <span className={bulkStyles.totalLabel}>{L.totalBefore}</span>
          <span className={cn("numeral", bulkStyles.totalValue)}>{money(totalBefore)}</span>
        </div>
        <span className={bulkStyles.totalArrow} aria-hidden>→</span>
        <div>
          <span className={bulkStyles.totalLabel}>{L.totalAfter}</span>
          <span className={cn("numeral", bulkStyles.totalValue)}>{money(totalAfter)}</span>
        </div>
      </div>

      <section aria-labelledby="bulk-review" className={styles.reviewSection}>
        <h3 id="bulk-review" className={styles.reviewTitle}>{L.reviewTitle}</h3>
        <ul className={styles.planList}>
          {actionable.map((row) => (
            <DiffItem
              key={row.symbol}
              row={row}
              L={L}
              locale={locale}
              existing={existing}
              action={decisions[row.symbol] ?? null}
              included={Boolean(selected[row.symbol])}
              sellPrice={sellPrices[row.symbol] ?? ""}
              salePriceValue={salePrice(row)}
              onInclude={(on) => setSelected((prev) => ({ ...prev, [row.symbol]: on }))}
              onAction={(next) => setDecisions((prev) => ({ ...prev, [row.symbol]: next }))}
              onSellPrice={(value) => setSellPrices((prev) => ({ ...prev, [row.symbol]: value }))}
              money={money}
              qtyText={qtyText}
            />
          ))}
        </ul>

        {same.length > 0 && (
          <div className={bulkStyles.same}>
            <button type="button" className={bulkStyles.sameToggle} aria-expanded={showSame} onClick={() => setShowSame((v) => !v)}>
              <Equals size={15} weight="bold" aria-hidden />
              <span>{L.unchangedCount.replace("{n}", String(same.length))}</span>
              <CaretDown size={14} weight="bold" aria-hidden className={bulkStyles.caret} data-open={showSame || undefined} />
            </button>
            {showSame && (
              <ul className={bulkStyles.sameList}>
                {same.map((row) => (
                  <li key={row.symbol}>
                    <span className={bulkStyles.symbol}>{row.symbol}</span>
                    <span className="numeral text-small text-muted">
                      {qtyText(row.before?.quantity ?? 0)} · {L.avg.replace("{price}", money(row.before?.avgCostUsd ?? 0))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {needsDate && (
        <div className={styles.fieldBlock}>
          <label className={styles.label} htmlFor="bulk-date">
            {L.dateLabel}
          </label>
          <DatePicker
            id="bulk-date"
            name="bulkDate"
            required
            locale={locale}
            value={date}
            min={minDate}
            max={today}
            today={today}
            onValidityChange={setDateValid}
            onChange={setDate}
          />
          <span className={styles.fieldHint}>{L.dateHint}</span>
        </div>
      )}

      <div className={styles.method}>
        <p className={styles.methodTitle}>{L.methodTitle}</p>
        <p>{L.method}</p>
      </div>

      {saveError && (
        <p className={styles.formError} role="alert">
          {saveError}
        </p>
      )}

      <div className={styles.composerActions}>
        <button type="button" className={buttonClass({ variant: "quiet", size: "lg" })} onClick={() => setPhase("input")}>
          {L.back}
        </button>
        <button
          type="button"
          className={buttonClass({ size: "lg", className: styles.submit })}
          disabled={saving || chosen.length === 0 || missingPrice || !dateValid}
          onClick={() => void apply()}
        >
          {saving && <CircleNotch size={16} weight="bold" className={styles.spin} aria-hidden />}
          {saving
            ? L.applying
            : chosen.length === 0
              ? L.applyNone
              : plural(chosen.length, L.applyOne, L.apply).replace("{n}", String(chosen.length))}
        </button>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Fark satırı
   -------------------------------------------------------------------------- */

function DiffItem({
  row,
  L,
  locale,
  existing,
  action,
  included,
  sellPrice,
  salePriceValue,
  onInclude,
  onAction,
  onSellPrice,
  money,
  qtyText,
}: {
  row: DiffRow;
  L: Labels;
  locale: Locale;
  existing: ExistingLot[];
  action: BulkAction | null;
  included: boolean;
  sellPrice: string;
  salePriceValue: number | null;
  onInclude: (on: boolean) => void;
  onAction: (action: BulkAction) => void;
  onSellPrice: (value: string) => void;
  money: (value: number) => string;
  qtyText: (value: number) => string;
}) {
  const Icon = STATUS_ICON[row.status];
  const after = projectRow(row, included ? action : null, existing);
  const afterShown = included ? after : row.target ? targetHolding(row.target) : null;
  const holdingText = (h: { quantity: number; avgCostUsd: number } | null) =>
    h ? `${qtyText(h.quantity)} · ${L.avg.replace("{price}", money(h.avgCostUsd))}` : "–";
  const note = noteFor(row, action, L, locale, money, qtyText, after, salePriceValue);
  const checkId = `bulk-include-${row.symbol}`;

  return (
    /* Satır kayarak GİRMEZ (hareket kuralı "Metin kaymaz"): liste satırı
       çizim değil. Hareket yalnız seçim iminde. */
    <li className={cn(styles.plan, bulkStyles.item)} data-dim={!included || undefined}>
      <div className={bulkStyles.itemHead}>
        <label className={bulkStyles.checkHit} htmlFor={checkId}>
          <input
            id={checkId}
            type="checkbox"
            className={styles.check}
            checked={included}
            onChange={(event) => onInclude(event.target.checked)}
            aria-label={L.includeRow.replace("{symbol}", row.symbol)}
          />
        </label>
        <LogoTile symbol={row.symbol} size="sm" />
        <span className={bulkStyles.symbol}>{row.symbol}</span>
        <span className={bulkStyles.status} data-status={row.status}>
          <Icon size={13} weight="bold" aria-hidden />
          {L.status[row.status]}
        </span>
      </div>

      {/* İşaretsiz "Kaldırılacak" satırı değişmez: önce → sonra yerine
          yalnız bugünkü hâl ("70 → 70" okura bir değişiklik vaat ediyordu). */}
      {row.status === "remove" && !included ? (
        <div className={bulkStyles.change}>
          <span className={cn("numeral", bulkStyles.before)}>
            {holdingText(row.before)} · {row.before ? money(row.before.totalCostUsd) : "–"}
          </span>
        </div>
      ) : (
        <>
          <div className={bulkStyles.change}>
            <span className={cn("numeral", bulkStyles.before)}>{holdingText(row.before)}</span>
            <span className={bulkStyles.arrow} aria-hidden>→</span>
            <span className={cn("numeral", bulkStyles.after)}>{holdingText(afterShown)}</span>
          </div>
          <div className={cn("numeral", bulkStyles.totalLine)}>
            <span>{row.before ? money(row.before.totalCostUsd) : "–"}</span>
            <span aria-hidden>→</span>
            <span>{after ? money(after.totalCostUsd) : row.status === "remove" ? money(0) : afterShown ? money(afterShown.totalCostUsd) : "–"}</span>
          </div>
        </>
      )}

      {included && row.actions.length > 1 && (
        <div className={bulkStyles.actions} role="radiogroup" aria-label={L.actionLabel.replace("{symbol}", row.symbol)}>
          {row.actions.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={action === option}
              className={bulkStyles.actionItem}
              onClick={() => onAction(option)}
            >
              {L.actions[option]}
            </button>
          ))}
        </div>
      )}

      {included && action === "sell" && (
        <label className={bulkStyles.priceField}>
          <span className={styles.label}>{L.notes.sellPrice}</span>
          <input
            className={styles.input}
            value={sellPrice}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={salePriceValue === null || undefined}
            onChange={(event) => onSellPrice(event.target.value)}
          />
        </label>
      )}

      {note && <p className={styles.planNote}>{note}</p>}
    </li>
  );
}

function targetHolding(target: BulkTarget) {
  return { quantity: target.quantity, avgCostUsd: target.avgCostUsd, totalCostUsd: target.totalCostUsd };
}

function noteFor(
  row: DiffRow,
  action: BulkAction | null,
  L: Labels,
  locale: Locale,
  money: (value: number) => string,
  qtyText: (value: number) => string,
  after: { avgCostUsd: number } | null,
  salePrice: number | null,
): string | null {
  const N = L.notes;
  if (row.status === "remove") return N.remove;
  if (row.status === "adjust") return N.adjust;
  if (row.status === "increase" && !row.addLot) return N.addLotInvalid;
  switch (action) {
    case "addLot":
      return row.addLot ? N.addLot.replace("{qty}", qtyText(row.addLot.quantity)).replace("{price}", money(row.addLot.costUsd)) : null;
    case "rewrite":
      return row.before?.earliest ? N.rewrite.replace("{date}", formatIsoDate(row.before.earliest, locale)) : N.rewriteNew;
    case "new":
      return N.rewriteNew;
    case "sell": {
      if (salePrice === null) return N.sellPriceMissing;
      const base = N.sell.replace("{qty}", qtyText(row.sellQuantity ?? 0)).replace("{price}", money(salePrice));
      if (row.target && after && Math.abs(after.avgCostUsd - row.target.avgCostUsd) > row.target.avgTolerance) {
        return `${base} ${N.sellAvg.replace("{fifo}", money(after.avgCostUsd)).replace("{broker}", money(row.target.avgCostUsd))}`;
      }
      return base;
    }
    default:
      return null;
  }
}

/* --------------------------------------------------------------------------
   Bölümlü seçici — Workbench'in `segment` dili, kendi kimliğiyle
   -------------------------------------------------------------------------- */

function Segment({
  label,
  value,
  options,
  onChange,
  id,
  small,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
  id: string;
  small?: boolean;
}) {
  return (
    <div className={bulkStyles.segmentBlock}>
      <span className={styles.label} id={`${id}-label`}>
        {label}
      </span>
      <div className={cn(styles.segment, bulkStyles.segment, small && bulkStyles.segmentSmall)} role="radiogroup" aria-labelledby={`${id}-label`}>
        {options.map(([option, text]) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            className={cn(styles.segmentItem, bulkStyles.segmentItem)}
            onClick={() => onChange(option)}
          >
            {value === option && <motion.span layoutId={`${id}-thumb`} className={styles.segmentThumb} transition={SELECTION_TRANSITION} />}
            <span className={styles.segmentText}>{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
