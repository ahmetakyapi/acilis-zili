import type { CSSProperties } from "react";
import { ChartPieSlice } from "@phosphor-icons/react/dist/ssr";
import { Reveal } from "@/components/motion/PremiumMotion";
import { Panel } from "@/components/ui/primitives";
import type { AnalysisExtras } from "@/lib/earnings-extras";
import {
  kpiValueText,
  segmentShares,
  segmentTotalDiffers,
  yoyText,
} from "@/lib/earnings-report";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  cn,
  formatMoneyCompact,
  formatPercentPlain,
  tieFigures,
  titleCaseLabel,
} from "@/lib/utils";
import { PanelHead } from "./PanelHead";
import styles from "./ReportExtras.module.css";

/**
 * Segment ve KPI Verisi — çeyreğin şirkete özgü rakamları.
 *
 * Panel ekran düzeninin kendi içindeki sırasını izliyor: önce görsel
 * (segment payları), sonra ölçü ızgarası (KPI'lar), en altta hairline ile
 * ayrılmış künyeler. İkisinden biri yoksa panel yalnızca olanı taşır ve
 * başlığı da ona göre değişir; ikisi de yoksa panel hiç basılmaz.
 *
 * SAYILAR HAM GELİR, SUNUM BURADA. Kayıt dilden bağımsız ham dolar
 * tutuyor; "$4,2 Mr" ile "$4.2B" arasındaki fark biçimlendiricinin işi
 * (`kpiValueText`, `formatMoneyCompact`). Her KPI kaynağını kendi kartında
 * yazıyor — sözlükten, kayıttaki serbest metinden değil.
 */
export function ReportSegments({
  extras,
  revenue,
  lang,
  locale,
  t,
}: {
  extras: AnalysisExtras;
  /** Analizin konsolide geliri — segment toplamıyla karşılaştırmak için. */
  revenue: number | null;
  lang: string;
  locale: Locale;
  t: Dictionary;
}) {
  const segments = extras.segments ?? [];
  const kpis = extras.kpis ?? [];
  if (segments.length === 0 && kpis.length === 0) return null;

  const x = t.earningsExtra;
  const title =
    segments.length > 0 && kpis.length > 0
      ? x.dataTitle
      : segments.length > 0
        ? x.segmentsTitle
        : x.kpisTitle;
  const { rows, total } = segmentShares(segments);
  /* TEK KAYNAK BİR KEZ (28 Kasım, Tur 3): beş kartın beşi de dibinde
     "Basın Bülteni" yazıyordu; aynı künye beş kez. Bütün ölçüler aynı
     belgedense kaynak panelin künye satırına iner, kartta yalnız değişim
     kalır. Kaynaklar farklıysa her kart kendi belgesini söylemeye devam
     eder (`kpiNote`: "her birinin yanında hangi belge olduğu yazılı"). */
  const kpiSource = kpis.length > 0 && kpis.every((kpi) => kpi.source === kpis[0].source) ? kpis[0].source : null;
  const differs = segmentTotalDiffers(total, revenue);

  return (
    <Reveal>
      <Panel className={styles.panel} aria-labelledby="report-segments">
        <PanelHead icon={ChartPieSlice} title={title} id="report-segments" />

        {rows.length > 0 && (
          <div className={styles.block}>
            {/* İki blok varsa her birinin kendi etiketi var; tek blokta
                panel başlığı zaten aynı şeyi söylüyor. */}
            {kpis.length > 0 && (
              <h3 className={cn("plate text-read text-body", styles.blockTitle)}>{x.segmentsHeading}</h3>
            )}
            <ul className={styles.segments} lang={lang}>
              {rows.map((segment) => (
                <li key={segment.name} className={styles.segment}>
                  {/* ÜÇ KAT, HER GENİŞLİKTE AYNI (19 Aralık 2026, Mobil Tur):
                      ad + tutar · pay çubuğu · pay ve değişim. Tutar, pay ve
                      değişim adın altında tek satıra diziliyordu ("26,5 Mr $
                      Pay %74,9 ▲ %140,0 Yıllık"): üç sayı yan yana, ilki
                      kalın, aralar sıkışık. Tutar artık adın hizasında
                      sağda (tek vurgu, 600); pay ve değişim çubuğun altında
                      künye tonunda. Uzun ad sarar, tutar sağda kalır. */}
                  <div className={styles.segmentHead}>
                    <span className={styles.segmentName}>
                      {titleCaseLabel(segment.name, lang)}
                    </span>
                    <span className={cn("figure", styles.segmentMoney)} lang={locale}>
                      {formatMoneyCompact(segment.revenue, locale)}
                    </span>
                  </div>
                  {/* Çubuk sayının kopyası: pay yanında metin olarak yazılı. */}
                  {/* GÖZLENEN KUTU KULVAR (`data-motion-track`), dolgu değil:
                      %0,4 paylı segmentin dolgusu giriş pozunda (scaleX .04)
                      0,2 piksele iniyor ve kesişme gözlemcisi onu hiç
                      görmüyordu — kaydırıldıktan sonra da sönük kaldı
                      (1280'de getAnimations ile ölçüldü: 5 dolgudan biri
                      "paused"). */}
                  <div className={styles.segmentTrack} aria-hidden data-motion-track>
                    {/* Dolgu girişte kendi sıfırından (sol uç) açılıyor —
                        MotionExperience `line`; hareketi azaltanda tam
                        çizili durur, JS yoksa da. */}
                    <span
                      className={styles.segmentFill}
                      data-motion-draw="line"
                      style={{ width: `${segment.share * 100}%` }}
                    />
                  </div>
                  <p className={styles.segmentFigures} lang={locale}>
                    <span className="figure">
                      {x.share} {formatPercentPlain(segment.share * 100, locale, 1)}
                    </span>
                    {segment.yoyPct !== null && segment.yoyPct !== undefined && (
                      <span
                        className={cn(
                          "figure font-medium",
                          segment.yoyPct >= 0 ? "text-up" : "text-down",
                        )}
                      >
                        {yoyText(segment.yoyPct, locale)} {x.yearly}
                      </span>
                    )}
                  </p>
                  {segment.note && <p className={styles.segmentNote}>{segment.note}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {kpis.length > 0 && (
          <div className={styles.block}>
            {rows.length > 0 && (
              <h3 className={cn("plate text-read text-body", styles.blockTitle)}>{x.kpisHeading}</h3>
            )}
            {/* Sütun sayısı kart sayısından (31 Ekim, görsel denetim): auto-fill
                altı kartı 5+1 diziyor, altıncı tek başına kalıyordu. Geniş
                ekranda satırlar eşit dolar: 6 → 3+3, 8 → 4+4. 5 → 3+2 boş
                hücre bırakıyordu; 28 Kasım'dan (Tur 4) beri beşte 2+3 altı
                birimlik ızgarada (`data-count`, ReportExtras.module.css). */}
            <ul
              className={styles.kpis}
              data-count={kpis.length}
              data-motion-stagger
              style={{ "--kpi-cols": kpis.length <= 4 ? kpis.length : kpis.length % 4 === 0 ? 4 : 3 } as CSSProperties}
            >
              {kpis.map((kpi) => (
                <li key={kpi.name} className={styles.kpi}>
                  <p className={styles.kpiLabel} lang={lang}>
                    {tieFigures(titleCaseLabel(kpi.name, lang))}
                  </p>
                  <p className={cn("figure", styles.kpiValue)}>{kpiValueText(kpi, locale)}</p>
                  <p className={styles.kpiMeta}>
                    {kpi.yoyPct !== null && kpi.yoyPct !== undefined && (
                      <span className={cn("figure", kpi.yoyPct >= 0 ? "text-up" : "text-down")}>
                        {yoyText(kpi.yoyPct, locale)} {x.yearly}
                      </span>
                    )}
                    {!kpiSource && (
                      <span className={styles.kpiSource}>
                        {x.sources[kpi.source as keyof typeof x.sources]}
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className={styles.notes}>
          {rows.length > 0 && (
            <p>
              {x.segmentBasis.replace("{total}", formatMoneyCompact(total, locale))}
              {differs && revenue !== null && (
                <> {x.segmentGap.replace("{revenue}", formatMoneyCompact(revenue, locale))}</>
              )}
              {extras.segmentsSource && (
                <>
                  {" "}
                  {x.sourceLabel}: {x.sources[extras.segmentsSource]}.
                </>
              )}
            </p>
          )}
          {kpis.length > 0 && !(kpiSource && rows.length > 0 && extras.segmentsSource === kpiSource) && (
            <p>
              {kpiSource
                ? `${x.sourceLabel}: ${x.sources[kpiSource as keyof typeof x.sources]}.`
                : x.kpiNote}
            </p>
          )}
        </div>
      </Panel>
    </Reveal>
  );
}
