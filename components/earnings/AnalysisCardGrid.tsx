import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { MetricStrip } from "@/components/earnings/MetricStrip";
import { OutcomeBadge } from "@/components/earnings/OutcomeBadge";
import type { AnalysisRowView, FigureView } from "@/lib/analysis";
import { cn } from "@/lib/utils";
import styles from "./AnalysisCardGrid.module.css";

type AnalysisCardLabels = {
  epsShort: string;
  revenueShort: string;
};

/**
 * ANALİZ KARTLARI — `/bilancolar/analizler` ve takip sekmesinin kart
 * görünümü.
 *
 * YENİDEN KURGU (21 Aralık 2026; sahibinin sözü: "çok karışık ve hiç görsel
 * durmuyor… gereksiz detaylar var"). Okurun bu listeye sorduğu tek soru
 * "hangi şirketin bilançosu nasıl geldi, beklentiyi aştı mı?". Kart artık
 * o sırayla okunuyor:
 *
 *   1. Kimlik: logo, sembol, ad ve dönem; sağda SONUÇ ROZETİ (Aştı /
 *      Kaçırdı / Beklentide — kural `lib/analysis-outcome.ts`).
 *   2. İki ölçü, gerçekleşen ve beklenti birlikte: "HBK 2,37 $ · Beklenti
 *      2,10 $ · +%12,9"; altında sapmanın sıfırı ortada şeridi (listenin
 *      ortak ölçeğinde, yani kartlar arası da karşılaştırılıyor).
 *   3. Dip: analizin görüşü (AL/TUT/SAT hapı, süzgeç bunu süzüyor), rapor
 *      günü ve bilinen penceresi, varsa kapanış sonrası ilk tepki.
 *
 * Kalkanlar ve nedenleri: çeyreğin cümlesi (hikâye analizin kendisinde;
 * kart "aştı mı"yı sayıyla söylüyor), "Genel Görüş" künyesi ve 44 piksellik
 * skor halkası (hap aynı bilgiyi skoruyla taşıyor), ölçülerin gri iç kutusu
 * (kart içinde kart; ayrım artık ince çizgide), ortak ölçek künyesi
 * (lejantsız anlaşılmalı). Gelir şeridi yıllık büyümeyi değil BEKLENTİYE
 * göre sapmayı çiziyor; beklenti yoksa şerit yok, notta yıllık büyüme.
 *
 * Kartın tamamı tıklanır (bağlantı sembolde, `::after` yüzeyi kaplıyor) —
 * tablo satırıyla aynı erişilebilir ad.
 */
export function AnalysisCardGrid({
  rows,
  labels,
  revenueScale,
  epsScale,
  filtered,
}: {
  rows: AnalysisRowView[];
  labels: AnalysisCardLabels;
  /** Gelir ve HBK sapmasının ortak ölçekleri, yüzde. */
  revenueScale: number;
  epsScale: number;
  /** Okuyucu süzgeci kullandı mı — kalan kartlar bir kez oturur. */
  filtered: boolean;
}) {
  return (
    <ol className={styles.grid}>
      {rows.map((row, index) => {
        const figures = [
          row.epsFigure ? { key: "eps", label: labels.epsShort, figure: row.epsFigure, scale: epsScale } : null,
          row.revenueFigure ? { key: "revenue", label: labels.revenueShort, figure: row.revenueFigure, scale: revenueScale } : null,
        ].filter((item) => item !== null);
        return (
          <li
            key={row.key}
            className={cn(styles.card, filtered && "filter-settle")}
            style={{ "--i": Math.min(index, 12) } as CSSProperties}
            data-outcome={row.outcome ?? undefined}
          >
            <div className={styles.head}>
              <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="md" />
              <div className={styles.identity}>
                <h3 className={styles.symbol} data-ink="plain">
                  <Link
                    href={row.href}
                    prefetch={false}
                    aria-label={row.linkLabel}
                    className={styles.link}
                    data-cc={row.symbol}
                  >
                    {row.symbol}
                  </Link>
                </h3>
                <span className={styles.company}>
                  <span className={styles.name}>{row.company}</span>
                  <span aria-hidden>&nbsp;·&nbsp;</span>
                  <span className={styles.period}>{row.periodLabel}</span>
                </span>
              </div>
              {/* Sapma zaten renkli sayı ve şeritle yazılıysa rozet basılmaz
                  (1 Ocak 2027): kartta tek hap çeşidi, görüş hapı.
                  "Beklentide" kalır: yarım sentlik farkın büyük yüzdesi yön gibi okunmasın. */}
              {row.outcome && row.outcomeText && (row.epsFigure?.pct != null && row.outcome !== "inline" ? (
                <span className="sr-only">{row.outcomeText}</span>
              ) : (
                <OutcomeBadge outcome={row.outcome} label={row.outcomeText} />
              ))}
            </div>

            {figures.length > 0 && (
              <dl className={styles.figures}>
                {figures.map(({ key, label, figure, scale }) => (
                  <Figure key={key} label={label} figure={figure} scale={scale} neutral={row.outcome === "inline" && (key === "eps" || !row.epsFigure)} />
                ))}
              </dl>
            )}

            <div className={styles.foot}>
              <VerdictPill verdict={row.verdict} label={row.verdictText} score={row.score} size="xs" />
              <span className={styles.date}>
                {row.dateText}
                {row.timingText && (
                  <>
                    <span aria-hidden className={styles.timing}> · </span>
                    <span className={styles.timing}>{row.timingText}</span>
                  </>
                )}
              </span>
              {row.reactionPct !== null && (
                <span className={styles.reaction}>
                  <span>{row.reactionLabel}</span>
                  <b className={cn("numeral", row.reactionTone === "up" ? "text-up" : row.reactionTone === "down" ? "text-down" : "text-body")}>
                    {row.reaction}
                  </b>
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Figure({ label, figure, scale, neutral }: { label: string; figure: FigureView; scale: number; neutral: boolean }) {
  const tone = neutral || figure.pct === null ? null : figure.pct > 0 ? "up" : figure.pct < 0 ? "down" : null;
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd className={styles.actual}>{figure.actual}</dd>
      {figure.pctText && (
        <dd className={cn("numeral", styles.pct, tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-body")}>
          {figure.pctText}
        </dd>
      )}
      {figure.note && <dd className={styles.note}>{figure.note}</dd>}
      {figure.pct !== null && (
        <dd className={styles.lane}>
          <MetricStrip value={figure.pct} scale={scale} neutral={neutral} />
        </dd>
      )}
    </div>
  );
}
