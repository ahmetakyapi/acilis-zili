import type { Dictionary, Locale } from "@/lib/i18n";
import {
  planBandLayout,
  planSentence,
  planStatusTone,
  type BandMark,
  type PlanFacts,
  type PlanFormat,
  type PlanStatusKind,
} from "@/lib/technical-plan-status";
import { cn, formatPercentPlain, formatPrice } from "@/lib/utils";
import { openSideLabel } from "./open-plan";
import styles from "./PlanState.module.css";

/* ==========================================================================
   PLANIN DURUMU — etiket, cümle, fiyat şeridi (19 Aralık 2026, Mobil Tur 3).

   Sahibinin sözü: "Biraz daha detay vermeliyiz, durumunu hiç anlatmıyor
   mesela, böyle bir deneyim kabul edilemez." Kartta fiyat, bir rozet ve
   merkezden iki yana açılan üç uzaklık çubuğu vardı (`PlanComparison`):
   her çubuk kendi satırında, ortak bir ölçeği yoktu; okur stopun bölgeye,
   hedefin fiyata göre nerede olduğunu kafasında kuruyordu. Şimdi:

   - cümle durumu söyler (kod kurar, `planSentence`),
   - şerit aynı dört şeyi TEK ölçekte, bir taban çizgisine oturmuş gösterir:
     stop (kırmızı çentik), alım bölgesi (yeşil dilim), fiyat (mavi nokta),
     hedef (yeşil çentik); etiketler doğrudan altlarında, lejant yok,
   - risk/getiri tek satır.

   Hisse sayfasının kartı (`StockTechnicalCard`) ile liste kartı
   (`TechnicalCard`) aynı bileşeni kullanır: iki ekranda aynı plan aynı
   cümleyle okunur.
   ========================================================================== */

export function planFormat(locale: Locale): PlanFormat {
  return {
    money: (value) => formatPrice(value, locale, { currency: true }),
    pct: (value) => formatPercentPlain(value, locale, 1),
    range: (low, high) => `${formatPrice(low, locale)}–${formatPrice(high, locale, { currency: true })}`,
  };
}

/** Durum etiketi — açılış listesinde ve kartta aynı hap. */
export function PlanStatusPill({ kind, t, className }: { kind: PlanStatusKind; t: Dictionary; className?: string }) {
  return (
    <span className={cn(styles.pill, className)} data-tone={planStatusTone(kind)}>
      {t.planStatus.label[kind]}
    </span>
  );
}

/** Kartın plan bölümü: cümle, şerit, risk/getiri. */
export function PlanSituation({ facts, locale, t, className }: {
  facts: PlanFacts;
  locale: Locale;
  t: Dictionary;
  className?: string;
}) {
  const sentence = planSentence(facts, t.planStatus.sentence, planFormat(locale));
  const layout = planBandLayout(facts);
  const ratio = facts.ratio !== null
    ? t.technical.riskRewardValue.replace("{n}", new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(facts.ratio))
    : null;
  return (
    <div className={cn(styles.situation, className)} data-kind={facts.kind}>
      <p className={styles.sentence}>{sentence}</p>
      {layout && <PlanBand facts={facts} layout={layout} locale={locale} t={t} />}
      {ratio && (
        <p className={styles.ratio}>
          <span>{t.technical.riskReward}</span>
          <b className="numeral">{ratio}</b>
          <span className={styles.ratioAnchor}>{t.technical.riskAnchorLabel}</span>
        </p>
      )}
    </div>
  );
}

function markName(mark: BandMark, facts: PlanFacts, t: Dictionary): string {
  if (mark.side && facts.open) return openSideLabel(mark.side, facts.open.verdict, t);
  switch (mark.kind) {
    case "zone":
      return t.planStatus.band.zone;
    case "stop":
      return t.planStatus.band.stop;
    default:
      return t.planStatus.band.target;
  }
}

/**
 * Fiyat şeridi. Ölçek doğrusal, uçlarda %8 pay; etiket kutularının yeri
 * `placeLabels`ten (çakışan itilir). Şerit `aria-hidden`: aynı sayılar
 * hemen üstündeki cümlede yazılı.
 */
function PlanBand({ facts, layout, locale, t }: {
  facts: PlanFacts;
  layout: NonNullable<ReturnType<typeof planBandLayout>>;
  locale: Locale;
  t: Dictionary;
}) {
  const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
  const priceTag = layout.price === null ? null : Math.min(Math.max(layout.price, 0.07), 0.93);
  return (
    <div className={styles.band} aria-hidden>
      <div className={styles.axis}>
        <span className={styles.lane} />
        {layout.marks.map((mark) =>
          mark.kind === "zone" ? (
            <span
              key={mark.kind}
              className={cn(styles.zone, "bar-fill")}
              style={{ left: pct(mark.from ?? mark.at), width: pct(Math.max((mark.to ?? mark.at) - (mark.from ?? mark.at), 0.012)) }}
            />
          ) : (
            <span key={mark.kind} className={styles.tick} data-kind={mark.kind} data-state={mark.side?.state} style={{ left: pct(mark.at) }} />
          ),
        )}
        {layout.price !== null && priceTag !== null && (
          <>
            <span className={styles.priceTag} style={{ left: pct(priceTag) }}>{t.planStatus.band.price}</span>
            <span className={cn(styles.price, "spark-dot")} style={{ left: pct(layout.price) }} />
          </>
        )}
      </div>
      <div className={styles.labels}>
        {layout.marks.map((mark) => (
          <span
            key={mark.kind}
            className={styles.label}
            data-kind={mark.kind}
            style={{ marginInlineStart: pct(mark.left), width: pct(mark.width) }}
          >
            <span className={styles.labelName}>{markName(mark, facts, t)}</span>
            <span className={cn(styles.labelValue, "numeral")}>
              {mark.kind === "zone" && mark.high !== undefined && mark.high !== mark.value ? (
                <>
                  {formatPrice(mark.value, locale)}–<wbr />
                  {formatPrice(mark.high, locale, { currency: true })}
                </>
              ) : (
                formatPrice(mark.value, locale, { currency: true })
              )}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
