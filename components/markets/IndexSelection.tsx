import { halfArcPath } from "@/lib/half-arc";
import { Panel, Skeleton } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { ThemePhase } from "@/lib/theme-stats";
import { cn, directionOf, directionText, formatPercent, formatPercentPlain } from "@/lib/utils";
import { INDEX_TABS, type TabKey } from "./index-shared";
import styles from "./MarketsOverview.module.css";

/* ---- Endeks seçici + piyasa genişliği: TEK PANEL, TEK ÖLÇER ----

   28 Kasım 2026 (görsel tur 3; sahibinin sözü: "bazı ekranlarda çok bilgi
   yoğunluğu var… sadece sayılardansa görsel geçişlere odaklanalım, tekrar
   eden şeylerden uzaklaşalım"). Önce: sayfa genişliğinde üç bölmeli şerit —
   çipler + medyan (display sayı) · günlük değişim DAĞILIMI (on dört kutu,
   her kutunun üstünde sayı, eksen etiketleri) · yükselenlerin payı (display
   sayı, üç renkli ray, üç sayaç). Aynı soruya ("bugün endeksin içi nasıl?")
   üç ayrı çizimle üç okuma; 1440'ta 1320 × 202 piksel ve sekiz ayrı sayı.
   Sonra: dar bir panel, tek yarım daire ölçer. Yayın üç dilimi artıda /
   yatay / ekside olanların payı (aynı sayılar, aynı küme), ortasında tek
   display sayı (yükselenlerin payı), altında üç sayaç ve medyan satırı.
   Dağılım çizimi kalktı: ayrıntısı hemen alttaki ısı haritasında ve
   bileşen tablosunda. Seçici panelin başlığında segment (29 Kasım'da
   kalktı; tek seçici kapakta — aşağıda, başlık yorumu).

   Eski kararlar yerinde: medyan yalnız aynı seansı anlatan yüzdelerden
   (`sameSessionMoves`, MarketsScreen → "MEDYAN HİSSE"), künyesi pencereye
   göre (`themePhase`); sayaçlar yalnız değişimi bilinen satırlardan
   (MarketsScreen → "GENİŞLİK YALNIZCA DEĞİŞİMİ BİLİNEN…"); pay sekme
   değişince yuvarlanır (`RollingFigure`, 10 Kasım). Seçici çipler endeksin
   KENDİ adresine gider (14 Kasım; eski `?endeks=` 308). */

/** Yay geometrisi — viewBox 220 × 120, merkez tabanın ortası. */
/* Halka 6 piksel (arayuz.md → Ortak ölçüler; 28 Kasım incelemesi): viewBox
   220 en çok 296 piksele çiziliyor, 4,5 birim ≈ 6 piksel. 16 birimde ~21
   piksellik kalın yay öteki halkalardan ayrı bir dil konuşuyordu. */
const ARC = { cx: 110, cy: 110, r: 92, stroke: 4.5 } as const;
/** Dilimler arası boşluk, yayın kesri olarak (≈ 3 piksel). */
const ARC_GAP = 0.012;

const arcPath = (from: number, to: number) => halfArcPath(ARC, from, to);

export type Breadth = { advancing: number; flat: number; declining: number };

export function BreadthPanel({
  tab,
  breadth,
  median,
  phase,
  sessionNote,
  memberCount,
  loading = false,
  locale,
  t,
}: {
  tab: TabKey;
  /** Değişimi bilinen satırların sayaçları; hiç yoksa `null`. */
  breadth: Breadth | null;
  /** Üyelerin medyan değişimi (aynı seans kümesi) — yoksa `null`. */
  median: number | null;
  phase: ThemePhase | null;
  sessionNote?: string;
  /** Medyanın kurulduğu küme büyüklüğü (künye cümlesi). */
  memberCount: number;
  loading?: boolean;
  locale: Locale;
  t: Dictionary;
}) {
  const active = INDEX_TABS.find((entry) => entry.key === tab) ?? INDEX_TABS[0];
  const total = breadth ? breadth.advancing + breadth.flat + breadth.declining : 0;
  const share = breadth && total > 0 ? (breadth.advancing / total) * 100 : null;
  /* Dilimler soldan sağa: artıda (yeşil) · yatay (nötr) · ekside (kırmızı).
     Sıfır olan dilim çizilmez, boşluğu da yok. */
  const parts = breadth && total > 0
    ? ([
        { key: "up", value: breadth.advancing, stroke: "var(--up)" },
        { key: "flat", value: breadth.flat, stroke: "var(--line-strong)" },
        { key: "down", value: breadth.declining, stroke: "var(--down)" },
      /* Boşluktan kısa dilim çizilmez (ters yönde küçük bir yay
         basıyordu); sayısı aşağıdaki sayaçlarda yine yazılı. */
      ] as const).filter((part) => part.value / total > ARC_GAP * 2)
    : [];
  let cursor = 0;
  const arcs = parts.map((part, index) => {
    const from = cursor;
    const to = cursor + part.value / total;
    cursor = to;
    return {
      key: part.key,
      stroke: part.stroke,
      d: arcPath(from + (index === 0 ? 0 : ARC_GAP / 2), to - (index === parts.length - 1 ? 0 : ARC_GAP / 2)),
    };
  });
  const medianLabel =
    phase === "pre-market" ? t.markets.medianPreMarket : phase === "lastClose" ? t.markets.medianLastClose : t.markets.medianStock;
  const counts = breadth
    ? [
        { key: "up", value: breadth.advancing, label: t.markets.advancing },
        { key: "flat", value: breadth.flat, label: t.markets.unchanged },
        { key: "down", value: breadth.declining, label: t.markets.declining },
      ]
    : [];

  return (
    <Panel className={styles.breadthPanel} aria-label={t.markets.breadth}>
      <div className={styles.breadthHead}>
        <h2 className="text-lead font-bold">{t.markets.breadth}</h2>
        {/* SEÇİCİ BAŞLIKTA, SEGMENT (28 Kasım) → KALKTI (29 Kasım 2026).
            Sahibinin sözü: "neresi seçili şu an… tam belli olmuyor". Seçici
            iki yerdeydi (kapak kartları + bu segment) ve ikisi aynı işi iki
            ayrı dille yapıyordu. Kapağın tepesinde TEK seçici kaldı
            (`IndexSwitch`); burada seçimin ADI künye olarak durur — panel
            hangi endeksi okuduğunu söyler, seçim sorusu sormaz. */}
        <p className={styles.breadthScope}>
          {[t.markets.breadthScope.replace("{name}", active.label).replace("{n}", String(total || active.members.length)), sessionNote].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className={styles.gaugeWrap}>
        {loading ? (
          <Skeleton className={cn(styles.gauge, styles.gaugeSkeleton)} />
        ) : share === null ? (
          <p className={styles.gaugeEmpty}>{t.common.noData}</p>
        ) : (
          <figure
            className={styles.gauge}
            role="img"
            aria-label={`${t.markets.advancingShare}: ${formatPercentPlain(share, locale, 0)} · ${breadth!.advancing} ${t.markets.advancing} · ${breadth!.flat} ${t.markets.unchanged} · ${breadth!.declining} ${t.markets.declining}`}
          >
            <svg viewBox="0 0 220 120" aria-hidden>
              <path d={arcPath(0, 1)} fill="none" strokeWidth={ARC.stroke} strokeLinecap="round" className={styles.gaugeTrack} />
              {arcs.map((arc) => (
                <path
                  key={arc.key}
                  d={arc.d}
                  fill="none"
                  strokeWidth={ARC.stroke}
                  /* Düz uç (28 Kasım): yuvarlak uç dilim sonunu yarım kalınlık
                     aşıp komşuyu örtüyor, aradaki boşluk hiç görünmüyordu. */
                  strokeLinecap="butt"
                  /* Yay görünüme girince uçtan uca çizilir (MotionExperience
                     `arc`, SentimentPulse ile aynı yol); JS yoksa tam çizili. */
                  pathLength={1}
                  data-motion-draw="arc"
                  style={{ stroke: arc.stroke, strokeDasharray: 1 }}
                />
              ))}
            </svg>
            <figcaption className={styles.gaugeRead}>
              <strong className="numeral"><RollingFigure value={formatPercentPlain(share, locale, 0)} /></strong>
              <span>{t.markets.advancingShare}</span>
            </figcaption>
          </figure>
        )}
      </div>

      {/* 1200 px üstü CSS hesabı: sayaçlar ve medyan açıklaması yokken
          sol 260, sağ 322 px. Aynı ölçer + sayaç satırı + iki açıklama
          satırıyla sol 334, sağ 336 px. */}
      {loading ? (
        <div className={styles.gaugeCounts} aria-hidden>
          <Skeleton className="h-5 w-1/4" />
          <Skeleton className="h-5 w-1/4" />
          <Skeleton className="h-5 w-1/4" />
        </div>
      ) : counts.length > 0 && (
        <dl className={styles.gaugeCounts}>
          {counts.map((count) => (
            <div key={count.key} data-tone={count.key}>
              <dd className="numeral">{count.value}</dd>
              <dt>{count.label}</dt>
            </div>
          ))}
        </dl>
      )}

      {/* MEDYAN SATIRI (18 Ekim'den beri şeridin okuması; 28 Kasım'da
          ölçerin altına indi). Endeksin kendi yüzdesi kahraman kartta; bu
          satır kartta OLMAYAN okumayı taşır: tipik hisse ne yaptı. */}
      <div className={styles.medianRow}>
        {loading ? (
          <>
            <Skeleton className="my-2 h-3.5 w-full" />
            <Skeleton className="my-1 h-2.5 w-full" />
            <Skeleton className="my-1 h-2.5 w-4/5" />
          </>
        ) : median !== null ? (
          <>
            <p className={styles.medianLine}>
              <span>{medianLabel}</span>
              <strong className={cn("numeral", directionText(directionOf(median)))}>{formatPercent(median, locale)}</strong>
            </p>
            <p className={styles.medianNote}>
              {t.markets.medianOf.replace("{n}", String(memberCount))} {t.markets.medianHint}
            </p>
          </>
        ) : (
          <p className={styles.medianNote}>{t.markets.medianMissing}</p>
        )}
      </div>
    </Panel>
  );
}
