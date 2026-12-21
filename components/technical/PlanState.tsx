import type { Dictionary, Locale } from "@/lib/i18n";
import {
  planBandLayout,
  planDistances,
  planSentence,
  planStatusTone,
  type BandMark,
  type PlanDistance,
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

/** Kartın plan bölümü: cümle, şerit, risk/getiri.
 *
 *  `variant="card"` (liste kartı, 21 Aralık 2026): cümle yalnız ekran
 *  okuyucuya kalır, görünen yerinde uzaklık karoları (`DistanceTiles`) ve
 *  risk/getiri karosu durur. Gerekçe `lib/technical-plan-status.ts` →
 *  "Uzaklık karoları". Hisse sayfasının kartı (`StockTechnicalCard`)
 *  varsayılanla, cümleli kalır: orada fiyat büyük yazılmıyor. */
export function PlanSituation({ facts, locale, t, className, variant = "full" }: {
  facts: PlanFacts;
  locale: Locale;
  t: Dictionary;
  className?: string;
  variant?: "full" | "card";
}) {
  const sentence = planSentence(facts, t.planStatus.sentence, planFormat(locale));
  const layout = planBandLayout(facts);
  const ratio = facts.ratio !== null
    ? t.technical.riskRewardValue.replace("{n}", new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(facts.ratio))
    : null;
  if (variant === "card") {
    const distances = planDistances(facts);
    return (
      <div className={cn(styles.situation, styles.situationCard, className)} data-kind={facts.kind}>
        <p className="sr-only">{sentence}</p>
        {layout && <PlanBand facts={facts} layout={layout} locale={locale} t={t} />}
        {(distances.length > 0 || ratio) && (
          <dl className={styles.tiles}>
            {distances.slice(0, ratio ? 2 : 3).map((item) => (
              <DistanceTile key={item.key} item={item} locale={locale} t={t} />
            ))}
            {ratio && (
              <div className={styles.tile} data-tone="ratio" title={t.technical.riskAnchorLabel}>
                <dt>{t.technical.riskReward}</dt>
                <dd className="numeral">{ratio}</dd>
              </div>
            )}
          </dl>
        )}
        {!layout && distances.length === 0 && !ratio && <p className={styles.sentence}>{sentence}</p>}
      </div>
    );
  }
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

/** Uzaklık karosu: etiket üstte, yüzde altında büyük; ton anlamdan. */
export function DistanceTile({ item, locale, t }: { item: PlanDistance; locale: Locale; t: Dictionary }) {
  return (
    <div className={styles.tile} data-tone={item.tone}>
      <dt>{t.planStatus.distance[item.key]}</dt>
      <dd className="numeral">{formatPercentPlain(item.pct, locale, 1)}</dd>
    </div>
  );
}

/**
 * Mini plan şeridi — açılış panosunun satırı (21 Aralık 2026). Etiketsiz:
 * kulvar, stoptan bölgeye risk payı, bölge, bölgeden hedefe getiri payı,
 * çentikler ve fiyat noktası. Sayılar satırın kendisinde yazılı; şerit
 * `aria-hidden`.
 */
export function PlanMiniBand({ facts, className }: { facts: PlanFacts; className?: string }) {
  const layout = planBandLayout(facts);
  if (!layout) return <span className={cn(styles.mini, className)} data-empty aria-hidden />;
  return (
    <span className={cn(styles.mini, className)} aria-hidden>
      <BandTrack layout={layout} />
    </span>
  );
}

const pct = (value: number) => `${(Math.min(Math.max(value, 0), 1) * 100).toFixed(2)}%`;

/** Şeridin çizimi (kulvar, paylar, bölge, çentikler, fiyat) — kart ve mini şerit ortak. */
function BandTrack({ layout }: { layout: NonNullable<ReturnType<typeof planBandLayout>> }) {
  const find = (kind: BandMark["kind"]) => layout.marks.find((mark) => mark.kind === kind);
  const zone = find("zone");
  const stop = find("stop");
  const target = find("target");
  const support = find("support");
  const resistance = find("resistance");
  const segment = (from: number, to: number) => ({ left: pct(Math.min(from, to)), width: pct(Math.abs(to - from)) });
  return (
    <>
      <span className={styles.lane} />
      {/* RİSK VE GETİRİ PAYI KULVARIN ÜSTÜNDE (21 Aralık 2026): stoptan
          bölgenin dibine düşüş tonunda, bölgenin tepesinden hedefe yükseliş
          tonunda. Planın geometrisi (ne kadar risk, ne kadar getiri) tek
          bakışta uzunluk olarak okunur; R/G sayısı karoda. */}
      {zone && stop && <span className={styles.risk} style={segment(stop.at, zone.from ?? zone.at)} />}
      {zone && target && <span className={styles.reward} style={segment(zone.to ?? zone.at, target.at)} />}
      {support && resistance && <span className={styles.range} style={segment(support.at, resistance.at)} />}
      {zone && (
        <span
          className={cn(styles.zone, "bar-fill")}
          style={{ left: pct(zone.from ?? zone.at), width: pct(Math.max((zone.to ?? zone.at) - (zone.from ?? zone.at), 0.015)) }}
        />
      )}
      {layout.marks.filter((mark) => mark.kind !== "zone").map((mark) => (
        <span key={mark.kind} className={styles.tick} data-kind={mark.kind} data-state={mark.side?.state} style={{ left: pct(mark.at) }} />
      ))}
      {layout.price !== null && <span className={cn(styles.price, "spark-dot")} style={{ left: pct(layout.price) }} />}
    </>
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
  const priceTag = layout.price === null ? null : Math.min(Math.max(layout.price, 0.07), 0.93);
  return (
    <div className={styles.band} aria-hidden>
      <div className={styles.axis}>
        <BandTrack layout={layout} />
        {priceTag !== null && (
          <span className={styles.priceTag} style={{ left: pct(priceTag) }}>{t.planStatus.band.price}</span>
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
