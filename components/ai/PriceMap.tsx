import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import type { CSSProperties } from "react";
import type { SavedAnalysis } from "@/lib/ai-analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatPercent, formatPrice } from "@/lib/utils";
import { InView } from "./InView";
import fold from "@/components/ui/FoldToggle.module.css";
import styles from "./Analysis.module.css";

type Level = { key: string; label: string; value: number; tone: "up" | "down" | "plain" };

/** Çizim alanı (viewBox); metin HTML katmanında, SVG gerilse de punto bozulmaz. */
const VIEW_W = 600;
const VIEW_H = 240;
/** Dikey ölçeğin iki ucundaki pay. */
const Y_PAD = 0.06;
/** Etiketler arasında en az bu kadar yükseklik (yüzde): 240 px'te ~17 px. */
const LABEL_GAP = 7;
/** Ortalama, grafiğin fiyat bandından bu kadar uzaksa çizilmez; ölçeği ezerdi. */
const FAR_LEVEL = 0.12;
/** Alan dolgusu Sparkline ile aynı: düz, %8,5 (veri panelinde degrade yok). */
const AREA_OPACITY = 0.085;
/** Telefonda merdivende açık kalan satır: Şu An, iki tetik ve fiyata en yakın komşular. */
const KEY_ROWS = 5;

/**
 * Raporun ANA GÖRSELİ: son 3 ayın kapanışı ve raporun dayandığı seviyeler.
 *
 * Seviyeler yalnız uygulamanın hesapladığı sayılar (pivotlar, ortalamalar,
 * 3 aylık bant); modelin söylediği tetik seviyesi de ancak bunlardan biriyse
 * gelir (`snapLevel`). Renk yalnız tetikte: olumlu senaryonun tetiği `--up`,
 * olumsuzunki `--down`; ötekiler kesik `--line-strong`. Çizgi 3 aylık yönün
 * rengini taşır (Sparkline'daki kural).
 */
export function PriceMap({ result, t, locale }: { result: SavedAnalysis; t: Dictionary["aiAnalysis"]; locale: Locale }) {
  const path = result.pricePath;
  const s = result.snapshot;
  const price = result.quotePrice ?? s.price;
  if (!path || path.chart.length < 2 || price === null) return null;
  const closes = path.chart.map(p => p.close);
  const lo = Math.min(...closes, price);
  const hi = Math.max(...closes, price);
  const near = (v: number | null | undefined): v is number => typeof v === "number" && v >= lo * (1 - FAR_LEVEL) && v <= hi * (1 + FAR_LEVEL);
  const { bullLevel, bearLevel } = result.output;
  const tone = (v: number): Level["tone"] => v === bullLevel ? "up" : v === bearLevel ? "down" : "plain";
  const raw: [string, number | null | undefined][] = [
    ["r2", s.pivots?.r2], ["r1", s.pivots?.r1], ["s1", s.pivots?.s1], ["s2", s.pivots?.s2],
    ["sma50", s.sma50], ["sma200", s.sma200], ["high3m", path.range3m.high], ["low3m", path.range3m.low],
  ];
  const levels: Level[] = raw.filter((e): e is [string, number] => near(e[1]))
    .map(([key, value]) => ({ key, value, label: t.levels[key as keyof typeof t.levels], tone: tone(value) }));
  // Tetik listedeki bir seviye değilse (tepe/dip) yine çizilir: senaryo onu anlatıyor.
  for (const [value, key] of [[bullLevel, "bull"], [bearLevel, "bear"]] as const) {
    if (typeof value === "number" && near(value) && !levels.some(l => l.value === value)) {
      levels.push({ key, value, label: `${t.trigger} · ${key === "bull" ? t.bull : t.bear}`, tone: key === "bull" ? "up" : "down" });
    }
  }
  const values = [...closes, price, ...levels.map(l => l.value)];
  const min = Math.min(...values);
  const span = (Math.max(...values) - min) || min * 0.01 || 1;
  const yPct = (v: number) => (1 - Y_PAD - ((v - min) / span) * (1 - Y_PAD * 2)) * 100;
  const x = (i: number) => (i / (closes.length - 1)) * VIEW_W;
  const line = closes.map((c, i) => `${x(i).toFixed(1)},${(yPct(c) / 100 * VIEW_H).toFixed(1)}`).join(" ");
  const up = closes.at(-1)! >= closes[0];
  const stroke = up ? "var(--up)" : "var(--down)";

  // Etiket çarpışması: yukarıdan aşağı sırala, en az LABEL_GAP aralık bırak.
  const labelled = [...levels, { key: "now", label: t.now, value: price, tone: "plain" as const }]
    .sort((a, b) => b.value - a.value)
    .map(level => ({ ...level, y: yPct(level.value) }));
  for (let i = 1; i < labelled.length; i++) labelled[i].y = Math.max(labelled[i].y, labelled[i - 1].y + LABEL_GAP);
  const overflow = labelled.at(-1)!.y - 100;
  if (overflow > 0) for (let i = labelled.length - 1; i >= 0; i--) labelled[i].y = Math.max(0, labelled[i].y - overflow);

  /* TELEFONDA MERDİVEN KATLI (29 Kasım, Görsel Tur 9; sahibinin sözü: "burası
     bana çok karmaşık geliyor… mobilde çok iyi durmalı"). Canlı NVDA raporunda
     merdiven on bir satırdı (390'da 440 px) ve aynı fiyatlar hemen üstte
     grafiğin sağ ekseninde de yazılıydı. Telefonda açık kalan: Şu An, iki
     tetik ve fiyatın hemen üstündeki/altındaki en yakın seviyeler (en çok
     beş); gerisi yerinde açılan anahtarda. 640 ve üstünde liste tam (masaüstünde
     merdiven grafiğin yanında, boyu grafiği dengeliyor). Sıra hep fiyata göre:
     katlı satırlar kendi yerinde açılır, ayrı liste olmaz.
     FoldToggle'ın görünümü (etiket, ok) aynen kullanılır ama gizleme kuralı
     modülde: onun `display:revert`ü satırın `display:grid`ini liste öğesine
     çeviriyordu (geniş ekranda). */
  const key = new Set(labelled.filter(l => l.key === "now" || l.tone !== "plain").map(l => l.key));
  const nowAt = labelled.findIndex(l => l.key === "now");
  for (let step = 1; key.size < KEY_ROWS && step < labelled.length; step++) {
    for (const at of [nowAt - step, nowAt + step]) if (key.size < KEY_ROWS && labelled[at]) key.add(labelled[at].key);
  }
  const extra = labelled.length - key.size;
  /* TELEFONDA EKSENDE YALNIZ AÇIK SATIRLAR (19 Aralık 2026, Mobil Tur 2).
     220 piksellik grafiğin sağ ekseninde sekiz-dokuz fiyat 15 piksel
     aralıkla üst üste diziliyordu (sahte NVDA: dokuz etiket, "Şu An"ın noktası
     komşu etikete değiyordu); aynı fiyatlar hemen altta merdivende de var.
     Telefonda eksende merdivenin açık satırları kalıyor (en çok beş) ve
     çarpışma payı yalnız onlar arasında yeniden kuruluyor (`--key-top`);
     katlı satırların fiyatı merdivende. 640 ve üstü değişmedi. */
  const keyed = labelled.filter(l => key.has(l.key)).map(l => ({ key: l.key, y: yPct(l.value) }));
  for (let i = 1; i < keyed.length; i++) keyed[i].y = Math.max(keyed[i].y, keyed[i - 1].y + LABEL_GAP * 1.4);
  const keyOver = (keyed.at(-1)?.y ?? 0) - 100;
  if (keyOver > 0) for (let i = keyed.length - 1; i >= 0; i--) keyed[i].y = Math.max(0, keyed[i].y - keyOver);
  const keyTop = new Map(keyed.map(l => [l.key, l.y]));
  const foldId = `ai-levels-${result.generatedAt.replace(/\D/g, "")}`;

  return <div className={styles.mapGrid}>
    <InView as="figure" className={styles.mapFigure}>
      <div className={styles.chart} role="img" aria-label={`${t.priceMap}: ${t.now} ${formatPrice(price, locale, { currency: true })}`}>
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="none" className={styles.chartSvg} aria-hidden>
          {levels.map((level, i) => <line key={level.key} x1={0} x2={VIEW_W} y1={yPct(level.value) / 100 * VIEW_H} y2={yPct(level.value) / 100 * VIEW_H}
            className={styles.levelLine} data-tone={level.tone} style={{ animationDelay: `${500 + i * 70}ms` }} vectorEffect="non-scaling-stroke" />)}
          <polygon points={`0,${VIEW_H} ${line} ${VIEW_W},${VIEW_H}`} className={styles.chartArea} style={{ fill: stroke }} fillOpacity={AREA_OPACITY} />
          <polyline points={line} className={styles.chartLine} style={{ stroke }} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className={styles.nowDot} style={{ top: `${yPct(price)}%`, background: stroke, color: stroke }} aria-hidden />
        <div className={styles.chartLabels} aria-hidden>
          {labelled.map((level, i) => <span key={level.key} className={styles.chartLabel} data-tone={level.key === "now" ? "now" : level.tone} data-extra={key.has(level.key) ? undefined : ""} style={{ top: `${level.y}%`, "--key-top": `${keyTop.get(level.key) ?? level.y}%`, animationDelay: `${600 + i * 50}ms` } as CSSProperties}>
            {formatPrice(level.value, locale, { currency: true })}
          </span>)}
        </div>
      </div>
    </InView>
    <div className={styles.ladderWrap}>
      {extra > 0 && <input type="checkbox" id={foldId} className={`sr-only ${fold.foldInput} ${styles.ladderToggle}`} />}
      <InView as="ol" className={styles.ladder} aria-label={t.levelsTitle}>
      {labelled.map((level, i) => <li key={level.key} data-tone={level.key === "now" ? "now" : level.tone} data-extra={key.has(level.key) ? undefined : ""} style={{ animationDelay: `${150 + i * 55}ms` }}>
        <span className={styles.ladderName}>{level.label}</span>
        <span className={`figure ${styles.ladderValue}`}>{formatPrice(level.value, locale, { currency: true })}</span>
        <span className={`figure ${styles.ladderDistance}`}>{level.key === "now" ? "" : formatPercent((level.value / price - 1) * 100, locale, 1)}</span>
      </li>)}
      </InView>
      {extra > 0 && <label htmlFor={foldId} className={`${fold.foldButton} ${styles.ladderMore}`}>
        <span className={fold.foldMore}>{t.moreLevels.replace("{n}", String(extra))}</span>
        <span className={fold.foldLess}>{t.fewerLevels}</span>
        <CaretDown className={fold.foldIcon} size={14} weight="bold" aria-hidden />
      </label>}
    </div>
  </div>;
}
