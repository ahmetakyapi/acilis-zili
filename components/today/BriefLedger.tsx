import type { CSSProperties } from "react";
import { ArrowRight, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { posterName } from "@/components/day-poster/story";
import { MiniLane } from "@/components/day-poster/PosterLanes";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { Sparkline } from "@/components/ui/Sparkline";
import {
  INDEX_ALIASES,
  LEDGER_ANCHOR,
  METRIC_ALIASES,
  ledgerScale,
  ledgerStory,
  ledgerStoryText,
  type LedgerMetric,
  type LedgerMove,
  type LedgerRef,
} from "@/lib/brief-ledger";
import type { BriefLedgerData } from "@/lib/brief-ledger-data";
import { DeviationLine } from "@/components/calendar/DeviationLine";
import { deviationVerdict, releaseDeviation, type Deviation } from "@/lib/release-deviation";
import type { EconomicEventRow } from "@/lib/schema";
import type { Dictionary, Locale } from "@/lib/i18n";
import { INTL_LOCALE } from "@/lib/i18n/config";
import {
  cn,
  directionOf,
  directionText,
  directionWash,
  formatChange,
  formatEtDateCompact,
  formatEtDateLong,
  formatPercent,
  formatEventValue,
  formatPercentPlain,
} from "@/lib/utils";
import styles from "./BriefLedger.module.css";

/**
 * KAYIT DEFTERİ — bülten sayısının görsel özeti (25 Ekim görsel zirve).
 *
 * İki boy, aynı veri (`getBriefLedger`, aynı yüzde her yerde):
 *   `page` — bülten sayfasında başlığın altında kompakt bant (25 Ekim):
 *     başlık, seans ve günün cümlesi tek satır; altında tek sıra kart —
 *     S&P 500'ün ölçekli rakamı, dört endeks ortak sıfır çizgili
 *     kulvarlarda (haftalıkta beş günlük kesintisiz şerit), üç ölçü tek
 *     satırlık önce → sonra karosunda; bültende adı geçen hisseler logolu
 *     çip satırında, künye tek satır + katlı ayrıntı.
 *   `card` — ana sayfanın bülten kartında dört endeks ve (6 Kasım'dan
 *     beri) "Günün Verileri": bültenin anlattığı açıklamalar ve bandın
 *     ölçüleri, 2 Ocak 2027'den beri günlükte adı geçen hisseler;
 *     künyenin tamamı bülten sayfasında.
 *
 * Kurallar ve gerekçeler `lib/brief-ledger.ts`te. Görsel dil sitenin grafik
 * dili: `--line-soft` kulvar, `--line-strong` sıfır çizgisi, renk yalnız
 * işaretten (CLAUDE.md "Grafik dili ince"). Şeritler posterin `MiniLane`i —
 * aynı ölçek mantığı, aynı büyüme hareketi.
 *
 * Bağ: her öğe `data-ledger-key` ve `data-ledger-summary` taşıyor; metindeki
 * geçişler (`BriefBody` → `refs`) üstüne gelince ya da dokununca bu özeti
 * gösteriyor (`LedgerLinker`).
 */

/** Yüzde basamağı — posterin ve endeks kartlarının basamağı. */
const PERCENT_DIGITS = 2;
/** Eksen künyesi tek ondalık: "±%1,2". */
const SCALE_DIGITS = 1;
/** Dolar/TL TCMB bülteninin hassasiyeti. */
const FX_DIGITS = 4;
/** Faiz ve VIX iki ondalık. */
const LEVEL_DIGITS = 2;
/** Faiz farkı baz puan (yüzde puan × 100), tam sayı. */
const BP_PER_POINT = 100;

type Labels = Dictionary["briefLedger"];

export function ledgerRefs(data: BriefLedgerData): LedgerRef[] {
  return [
    ...data.indices.map((move) => ({ key: move.symbol, aliases: INDEX_ALIASES[move.symbol] ?? [move.symbol] })),
    ...data.metrics.map((metric) => ({ key: metric.key, aliases: METRIC_ALIASES[metric.key] })),
    ...data.stocks.map((stock) => ({
      key: stock.symbol,
      aliases: [...new Set([stock.alias, ...(stock.symbol.length >= 3 ? [stock.symbol] : [])])],
    })),
  ];
}

function levelFormat(locale: Locale, digits: number) {
  return new Intl.NumberFormat(INTL_LOCALE[locale], { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function metricText(metric: LedgerMetric, locale: Locale, L: Labels) {
  const diff = metric.value - metric.prev;
  if (metric.key === "us10y") {
    const bp = Math.round(diff * BP_PER_POINT);
    return {
      value: formatPercentPlain(metric.value, locale, LEVEL_DIGITS),
      prev: formatPercentPlain(metric.prev, locale, LEVEL_DIGITS),
      delta: L.bp.replace("{value}", `${bp > 0 ? "+" : bp < 0 ? "−" : ""}${Math.abs(bp)}`),
      dir: directionOf(bp),
    };
  }
  if (metric.key === "vix") {
    const level = levelFormat(locale, LEVEL_DIGITS);
    return {
      value: level.format(metric.value),
      prev: level.format(metric.prev),
      delta: L.points.replace("{value}", formatChange(diff, locale)),
      dir: directionOf(Math.round(diff * BP_PER_POINT)),
    };
  }
  const level = levelFormat(locale, FX_DIGITS);
  const pct = metric.prev > 0 ? (metric.value / metric.prev - 1) * 100 : 0;
  return {
    value: level.format(metric.value),
    prev: level.format(metric.prev),
    delta: formatPercent(pct, locale, PERCENT_DIGITS),
    dir: directionOf(pct),
  };
}

/** Kartın ölçü sırasında en çok kaç karo — endeks sırasıyla aynı sütun sayısı. */
const CARD_FIGURES_MAX = 4;
/** Mini eğri bu kadar gözlemden azsa basılmaz (dolar/TL'nin iki noktası
    eğri değil, önce → sonra satırıdır). */
const TRAIL_MIN = 5;
/** Izgara en az üç sütun: tek ölçünün eğrisi kuyunun tamamına yayılıp
    yassı bir çizgiye dönüyordu (bakıldı 1440, bant düşünce tek ölçü). */
const FIGS_MIN_COLUMNS = 3;

type CardFigure = {
  key: string;
  label: string;
  value: string;
  /** Şeridin satırındaki künye: ölçüde "Önceki …", çizgisiz açıklamada
      tabanı ("Beklenti 55 Bin"). Çizgili açıklamada boş (çizgi orada). */
  shift?: string;
  /** Çizgili açıklamanın tabanı, künye satırında: "Beklenti 55 Bin". */
  base?: string;
  verdict?: string;
  verdictDir: "up" | "down" | "flat";
  /** Açıklamanın sapması; `line` ise çizgiyle çizilir. */
  deviation?: Deviation;
  line?: boolean;
  /** Metindeki geçişe bağ (yalnız ölçüler; açıklamaların takma adı yok). */
  ledgerKey?: string;
  /** Ölçünün son gözlemleri (mini eğri) — yalnız ölçülerde, ≥ `TRAIL_MIN`. */
  trail?: number[];
  /** Ölçünün önceki değeri — eğrisi yoksa önce → sonra satırında. */
  prev?: string;
};

/**
 * Kartın "Günün Verileri": önce bültenin anlattığı açıklamalar (takvimden,
 * Bugünün Akışı ile aynı satır — aynı sayı iki yerde aynı kaynaktan), sonra
 * bandın ölçüleri (10 yıllık, VIX, dolar/TL — bülten sayfasıyla aynı
 * `getBriefLedger`). Açıklamanın çizgisi beklentiyi sıfır alıyor
 * (`releaseDeviation`, takvimdeki sapma çizgisinin kuralı).
 *
 * KÜNYE TEK KAYNAKTAN (6 Kasım, inceleme). Sapma künyesi burada elle
 * kuruluyordu ve sözcükleri `homeDesk`teki birebir kopyadan okuyordu;
 * şimdi takvimin ve Bugünün Akışı'nın fonksiyonu (`deviationVerdict`) ve
 * sözcükleri (`calendarVisuals.released`). Aynı veri üç ekranda aynı cümle.
 *
 * ÇİZGİ YALNIZ ÖLÇEK ANLAMLIYSA (6 Kasım, inceleme). Ölçek gerçekleşen ve
 * önceki farkın büyüğü; kart önceki çentiğini çizmiyordu ve önceki yoksa
 * ölçek tek değerden kuruluyordu — nokta HER ZAMAN rayın ucundaydı
 * (±`DEVIATION_REACH`), büyüklük okunmuyordu. Çizgi artık takvimin
 * bileşeni (`DeviationLine`, küçük hâl) ve önceki çentiğiyle; önceki
 * çizgide yer almıyorsa (`previousAt === null`: beklenti yok ya da önceki
 * bilinmiyor) çizgi basılmaz, yön oku + künye kalır.
 */
function cardFigures(
  metrics: readonly LedgerMetric[],
  releases: readonly EconomicEventRow[],
  locale: Locale,
  L: Labels,
  D: Dictionary["homeDesk"],
  V: Dictionary["calendarVisuals"]["released"],
): CardFigure[] {
  const out: CardFigure[] = [];
  for (const row of releases) {
    const value = formatEventValue(row.actual, row.unit, locale);
    if (!value) continue;
    const deviation = releaseDeviation(row.actual, row.forecast, row.previous);
    const baseRaw = deviation?.base === "previous" ? row.previous : (row.forecast ?? row.previous);
    const baseValue = formatEventValue(baseRaw, row.unit, locale);
    const onForecast = deviation ? deviation.base === "forecast" : !!row.forecast;
    const base = baseValue ? (onForecast ? D.forecast : D.previous).replace("{value}", baseValue) : undefined;
    const line = !!deviation && deviation.previousAt !== null;
    out.push({
      key: row.id,
      label: locale === "tr" ? row.titleTr : row.titleEn,
      value,
      shift: line ? undefined : base,
      base: line ? base : undefined,
      verdict: deviation ? deviationVerdict(deviation, row.unit, locale, V, "base") : undefined,
      verdictDir: deviation?.direction === "above" ? "up" : deviation?.direction === "below" ? "down" : "flat",
      deviation: deviation ?? undefined,
      line,
    });
  }
  for (const metric of metrics) {
    const text = metricText(metric, locale, L);
    out.push({
      key: metric.key,
      label: L.metrics[metric.key],
      value: text.value,
      shift: D.previous.replace("{value}", text.prev),
      verdict: text.delta,
      verdictDir: text.dir,
      ledgerKey: metric.key,
      trail: metric.trail.length >= TRAIL_MIN ? metric.trail : undefined,
      prev: text.prev,
    });
  }
  return out.slice(0, CARD_FIGURES_MAX);
}

export function BriefLedger({
  data,
  locale,
  t,
  variant = "page",
  releases = [],
}: {
  data: BriefLedgerData;
  locale: Locale;
  t: Dictionary;
  variant?: "page" | "card";
  /** Kartın "Günün Verileri" sırası — bültenin anlattığı açıklamalar
      (`briefReleases`, lib/home-figures.ts). Yalnız `card`. */
  releases?: readonly EconomicEventRow[];
}) {
  const L = t.briefLedger;
  const weekly = data.window.period === "weekly";
  const name = (symbol: string) => posterName(symbol, locale);
  const pct = (value: number) => formatPercent(value, locale, PERCENT_DIGITS);
  const scale = ledgerScale(data.indices, weekly);
  const scaleText = formatPercentPlain(scale, locale, SCALE_DIGITS);
  const sessionLine = weekly
    ? L.weekLine
        .replace("{start}", formatEtDateCompact(data.window.from, locale))
        .replace("{end}", formatEtDateCompact(data.window.to, locale))
    : L.sessionLine.replace("{date}", formatEtDateLong(data.window.session, locale));
  const shortSession = weekly
    ? L.weekShort
        .replace("{start}", formatEtDateCompact(data.window.from, locale))
        .replace("{end}", formatEtDateCompact(data.window.to, locale))
    : L.sessionShort.replace("{date}", formatEtDateCompact(data.window.session, locale));
  const story = ledgerStory(data.indices, data.window.period);
  const list = new Intl.ListFormat(INTL_LOCALE[locale], { style: "long", type: "conjunction" });
  const storyText = story
    ? ledgerStoryText(story, L.story, {
        name,
        signed: pct,
        plain: (value) => formatPercentPlain(value, locale, PERCENT_DIGITS),
        list: (items) => list.format(items),
        dayName: (index) => L.weekdaysLong[index] ?? "",
      })
    : null;
  const summary = (label: string, value: string) => `${label} ${value} · ${shortSession}`;

  /* ENDEKSİN ADI VE FONU BİRLİKTE (6 Kasım). Şerit SPY/QQQ/DIA/IWM'in gün
     barından; metin ise endeksin kendisini ya da yazıldığı anın kotasyonunu
     anabiliyor (metinde "S&P 500 %4,36", şeritte −%4,41). Metindeki geçişin
     ayrıntısı ve karo sembolü söylüyor: bu sayı SPY'ın. */
  const indexLabel = (symbol: string) => `${name(symbol)} · ${symbol}`;

  if (variant === "card") {
    const D = t.homeDesk;
    const V = t.calendarVisuals.released;
    const figures = cardFigures(data.metrics, releases, locale, L, D, V);
    /* GÜNLÜKTE ENDEKS ŞERİDİ YOK (1 Ocak 2027; sahibinin sözü: "çok karışık
       duruyor"). Dört endeks sayfanın kahramanında canlı duruyor; kart aynı
       dördünü önceki seansın kapanışıyla ikinci kez çiziyordu (390'da 186
       piksel) ve iki ayrı yüzde yan yana okunuyordu. Endeksler burada yalnız
       GÖRÜNMEZ ANAHTAR: metindeki "SPY"a dokununca açılan özet
       (`LedgerLinker`) metnini bu öğelerden okur. Şeritle birlikte gün
       aralığı, ölçek künyesi ve fon dipnotu da kalktı (gün aralığının hesabı
       da silindi; başka yerde çizilmiyordu). Haftalıkta şerit duruyor: beş günlük seyir kahramanda yok. */
    if (!weekly) {
      return (
        <>
          <ul hidden>
            {data.indices.map((move) => (
              <li
                key={move.symbol}
                data-ledger-key={move.symbol}
                data-ledger-summary={summary(indexLabel(move.symbol), pct(move.change))}
              />
            ))}
          </ul>
          {figures.length > 0 && (
            <div className={styles.mini}>
              <FigureList figures={figures} summary={summary} session={shortSession} D={D} V={V} alone />
            </div>
          )}
          {/* ŞİRKETLER KARTTA (2 Ocak 2027, "eksik hissettiriyor"): özet kimi
              anlatıyorsa logosu ve günü burada; kart yalnız yazıydı. */}
          {data.stocks.length > 0 && (
            <div className={styles.cardStocks}>
              {/* Ölçü yoksa kartta seans yazmıyor: yüzde günsüz kalmasın. */}
              <StockStrip
                stocks={data.stocks}
                session={data.metrics.length === 0 ? shortSession : undefined}
                L={L}
                pct={pct}
                summary={summary}
              />
            </div>
          )}
        </>
      );
    }
    return (
      /* KARTIN ÖLÇÜ KATI (6 Kasım görsel tur; gri kuyu zemini 1 Ocak 2027'de
         kalktı: kart içinde kutu yok, ayrım tek saç çizgisi). Üstte haftanın
         künyesi ve günün cümlesi, dört endeksin beş günlük seyri ortak
         ölçekte, altında "Öne Çıkan Veriler" (`FigureList`). Karolar
         `subgrid`: ad, rakam ve şerit dört karoda aynı hatta.
         Ölçümler BriefLedger.module.css → "Ana sayfa kartı". */
      <div className={styles.mini}>
        <p className={styles.miniSession}>{sessionLine}</p>
        {storyText && <p className={styles.miniStory}>{storyText}</p>}
        <ol className={styles.miniGrid} aria-label={L.indicesLabel}>
          {data.indices.map((move, index) => (
            <li
              key={move.symbol}
              className={styles.miniItem}
              data-ledger-key={move.symbol}
              data-ledger-summary={summary(indexLabel(move.symbol), pct(move.change))}
              style={{ "--i": index } as CSSProperties}
            >
              <span className={styles.miniName}>
                <span className={styles.miniNameText}>{name(move.symbol)}</span>
                <span className={styles.miniSymbol}>{move.symbol}</span>
              </span>
              <span className={cn(styles.miniValue, directionText(directionOf(move.change)))}>{pct(move.change)}</span>
              <WeekCells move={move} scale={scale} L={L} pct={pct} compact />
            </li>
          ))}
        </ol>
        {figures.length > 0 && <FigureList figures={figures} summary={summary} D={D} V={V} />}
      </div>
    );
  }

  const anchor = data.indices.find((move) => move.symbol === LEDGER_ANCHOR) ?? data.indices[0];
  const anchorDir = directionOf(anchor.change);
  const foldCount = data.metrics.length + data.stocks.length;
  const foldMore =
    data.metrics.length > 0 && data.stocks.length > 0
      ? L.foldBoth
      : data.metrics.length > 0
        ? L.foldMetrics
        : L.foldStocks;

  /* KOMPAKT BANT (25 Ekim, sahibinin sözü: "Burayı da daha kompakt
     yapabiliriz bence"). Önceki düzen 1440'ta 613 piksel ölçüldü (haftalıkta
     675): başlık, künye ve cümle üç satır; üç kolonun en uzunu yüksek ölçü
     kartları; hisse ızgarası ve iki satırlık künye ayrı katlar. Bülten metni
     900'lük ekranın 910. pikselinde, yani ilk ekranın dışındaydı.
     Bugün: baş tek bant, altında TEK SIRA kart (manşet | dört endeks | üç
     ölçü), hisseler tek satır çip, künye tek satır + katlı ayrıntı. Veri
     aynı (aynı `getBriefLedger`, aynı yüzde); değişen yalnız yerleşim.
     Ölçümler BriefLedger.module.css başında. */
  return (
    <section className={cn("panel", styles.band)} aria-labelledby="ledger-title" data-weekly={weekly ? "" : undefined}>
      <header className={styles.head}>
        <h2 id="ledger-title" className={cn("display-ink display-ink-tight", styles.title)}>
          {weekly ? L.weeklyTitle : L.dailyTitle}
        </h2>
        <p className={styles.session}>{sessionLine}</p>
        {storyText && <p className={styles.story}>{storyText}</p>}
      </header>

      {/* TELEFONDA KATLANAN AYRINTI (25 Ekim son düzeltme, kompakt bantta
          da korunuyor): 640 altında ölçüler, hisseler ve künye JS'siz
          katlamanın arkasında; bandın özü (cümle ve dört endeks karosu)
          açık. 640 ve üstünde katlama yok. Katlanan öğeler düz `div`
          sarmalayıcıda: FoldToggle geniş ekranda `display: revert` diyor,
          ızgara/esnek kutunun kendisine konsa düzeni tarayıcı varsayılanına
          döndürürdü. */}
      <FoldToggle id="ledger-detail" hiddenCount={foldCount} more={foldMore} less={L.foldLess} phone>
        <div className={styles.body}>
          <div className={styles.grid}>
            {/* MANŞET SAYISI — S&P 500'ün dönemi. Aynı sayı endeks kartındaki
                satırda da duruyor: ikisi aynı kaynaktan (aynı `move`). */}
            <div
              className={cn(styles.card, styles.hero)}
              data-ledger-key={anchor.symbol}
              data-ledger-summary={summary(indexLabel(anchor.symbol), pct(anchor.change))}
            >
              <span className={styles.cardLabel}>{weekly ? L.heroCaptionWeekly : L.heroCaption}</span>
              <RollingFigure value={pct(anchor.change)} className={cn(styles.heroFigure, directionText(anchorDir))} />
              <MiniLane change={anchor.change} scale={scale} className={styles.heroLane} />
            </div>

            {/* ENDEKSLER — ortak sıfır çizgisi, tek ölçek. Eksen künyesi ayrı
                satır değil, etiketin sağında ("±%1,2"): bir satır kazandırıyor. */}
            <div className={cn(styles.card, styles.indices)}>
              <p className={styles.cardHead}>
                <span className={styles.cardLabel}>{L.indicesLabel}</span>
                {!weekly && <span className={styles.scale}>{L.scale.replace("{value}", scaleText)}</span>}
              </p>
              {weekly && (
                <div className={styles.weekHead} aria-hidden>
                  <span />
                  <span className={styles.weekDays}>
                    {data.window.days.map((day, index) => (
                      <span key={day.date} className={styles.weekDay}>
                        {L.weekdays[index]}
                      </span>
                    ))}
                  </span>
                  <span className={cn(styles.weekDay, styles.weekTotal)}>{L.weekTotal}</span>
                </div>
              )}
              <ol className={cn(styles.lanes, weekly && styles.weekLanes)}>
                {data.indices.map((move, index) => (
                  <IndexRow
                    key={move.symbol}
                    move={move}
                    index={index}
                    weekly={weekly}
                    scale={scale}
                    name={name(move.symbol)}
                    pct={pct}
                    L={L}
                    summary={summary(indexLabel(move.symbol), pct(move.change))}
                  />
                ))}
              </ol>
            </div>

            {/* ÖLÇÜLER — üç küçük karo, her biri tek satır: ad, önce → sonra,
                rozet. Ayrı başlık yok; liste adı ekran okuyucuya. */}
            {data.metrics.length > 0 && (
              <div className={styles.metricsWrap} data-fold>
                <ul className={styles.metrics} aria-label={L.metricsLabel}>
                  {data.metrics.map((metric) => {
                    const text = metricText(metric, locale, L);
                    return (
                      <li
                        key={metric.key}
                        className={cn(styles.card, styles.metric)}
                        data-ledger-key={metric.key}
                        data-ledger-summary={summary(L.metrics[metric.key], `${text.value} (${text.delta})`)}
                      >
                        <span className={styles.metricName}>
                          {L.metrics[metric.key]}
                          {/* Gün yalnız bandın gününden farklıysa (haftalıkta son
                              gözlem cumadan önceyse) — aynıysa künyede yazıyor. */}
                          {metric.date !== data.window.session && (
                            <span className={styles.metricDate}>{formatEtDateCompact(metric.date, locale)}</span>
                          )}
                        </span>
                        <span className={styles.metricShift}>
                          <span className={styles.metricPrev}>{text.prev}</span>
                          <ArrowRight size={11} weight="bold" aria-hidden className={styles.metricArrow} />
                          <span className={styles.metricValue}>{text.value}</span>
                        </span>
                        <span className={cn(styles.metricDelta, directionWash(text.dir))}>{text.delta}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* HİSSELER — tek satır çip: logo, sembol, yüzde. Şirket adı çipin
              `title`ında ve ekran okuyucu adında; sekiz hisse 1440'ta tek
              satıra sığıyor, sığmayan genişlikte şerit kayıyor (ScrollEdges
              "devamı var" der). */}
          {data.stocks.length > 0 && (
            <div data-fold>
              <StockStrip stocks={data.stocks} L={L} pct={pct} summary={summary} />
            </div>
          )}

          {/* KÜNYE — panelin içinde, hairline'la; tek satır kaynak listesi,
              yöntemin tamamı yerli `<details>`te (JS'siz açılıyor; açılış
              geçişi ve kaydırma çapası globals.css + ExpandInPlace'te). */}
          <div data-fold>
            <details className={styles.note}>
              <summary className={styles.noteSummary}>
                <span className={styles.noteShort}>{L.dataNoteShort}</span>
                <span className={styles.noteToggle}>
                  {L.dataNoteMore}
                  <CaretDown size={12} weight="bold" aria-hidden className={styles.noteIcon} />
                </span>
              </summary>
              <p className={styles.noteBody}>{L.dataNote}</p>
            </details>
          </div>
        </div>
      </FoldToggle>
    </section>
  );
}

/** Bültende adı geçen hisseler: logo, sembol, yüzde. Bülten sayfası ve
    (2 Ocak 2027'den beri) ana sayfa kartı aynı şeridi basar. */
function StockStrip({
  stocks,
  session,
  L,
  pct,
  summary,
}: {
  stocks: BriefLedgerData["stocks"];
  session?: string;
  L: Labels;
  pct: (value: number) => string;
  summary: (label: string, value: string) => string;
}) {
  return (
    <div className={styles.stocks}>
      <p className={styles.stocksLabel}>{session ? `${L.stocksLabel} · ${session}` : L.stocksLabel}</p>
      <ScrollEdges as="ul" className={cn("no-scrollbar", styles.stockList)}>
        {stocks.map((stock, index) => {
          const value = pct(stock.change);
          return (
            <li key={stock.symbol} style={{ "--i": index } as CSSProperties}>
              <Link
                href={`/hisse/${stock.symbol}`}
                prefetch={false}
                className={styles.stock}
                title={stock.name}
                data-ledger-key={stock.symbol}
                data-ledger-summary={summary(stock.name, value)}
                aria-label={L.stockAria.replace("{name}", stock.name).replace("{symbol}", stock.symbol).replace("{value}", value)}
              >
                <LogoTile symbol={stock.symbol} logoUrl={stock.logoUrl} size="xs" />
                <span className={styles.stockSymbol}>{stock.symbol}</span>
                <span className={cn(styles.stockValue, directionText(directionOf(stock.change)))}>{value}</span>
              </Link>
            </li>
          );
        })}
      </ScrollEdges>
    </div>
  );
}

/** "Günün Verileri" karoları — kartın kuyusunda endekslerin altında ya da
    (bant düştüyse) tek başına. */
function FigureList({
  figures,
  summary,
  session,
  D,
  V,
  alone = false,
}: {
  figures: CardFigure[];
  summary?: (label: string, value: string) => string;
  /** Ölçülerin seansı ("30 Ara Seans Kapanışı") — açıklama da varsa kapsamıyla. */
  session?: string;
  D: Dictionary["homeDesk"];
  V: Dictionary["calendarVisuals"]["released"];
  alone?: boolean;
}) {
  /* ÖLÇÜ KAROSU GÖRSEL OKUMA (1 Aralık 2026; sahibinin sözü: "burası da
     çok daha iyi çok daha görsel olmalı"). Önceki hâl düz metin üç satırdı
     (değer / "Önceki …" / renkli değişim) ve dört sütunluk ızgarada üç
     ölçüyle dördüncü sütun boş duruyordu. Şimdi:
     · değişim değerin YANINDA yön hapında (▲/▼ + renk, `ChangePill`in
       kalıbı; birim ölçünün kendisi: baz puan, puan, yüzde);
     · 10 yıllık faiz ve VIX'te son 20 işlem gününün mini eğrisi (veri
       zaten elde, `METRIC_TRAIL`), bugünün değeri ayın neresinde; renk
       nötr (`flat`): makro ölçüde yükselmek iyi/kötü demek değil, yön
       hapta. Son nokta imi YOK: `preserveAspectRatio="none"` daireyi
       karonun oranında elipse çekiyordu (bakıldı 1440);
     · eğrisi olmayan ölçüde (dolar/TL, TCMB'nin iki bülteni) aynı satırda
       önce → sonra; "Önceki" künyesi yalnız eğrili karoda (orada önceki
       değer çizgide yazılı değil);
     · sütun sayısı karo sayısı (`--figs`): üç ölçü üç eşit sütun.
     1 OCAK 2027: değişim hapı düz renkli yazıya döndü (ekranda tek hap
     çeşidi, yön sayının kendisinde işaretli); telefonda ölçü satırı
     (2 Ocak: ad + önceki, eğri, değer + değişim). Başlığın sağında eğrinin penceresi değil ölçülerin SEANSI
     yazar: endeks künyesi kalkınca değerlerin günü başka yerde yoktu.
     Takvim açıklaması karışıksa künye kapsamını da söyler ("Piyasa
     Ölçüleri · 30 Ara …"): açıklamanın günü seansın günü değil, ölçüler ise
     tarihsiz kalmamalı. */
  const metricCount = figures.filter((figure) => figure.ledgerKey).length;
  const sessionNote =
    !session || metricCount === 0 ? null : metricCount === figures.length ? session : `${D.metricsScope} · ${session}`;
  return (
    <div className={styles.figs} data-alone={alone || undefined}>
      <p className={styles.figsHead}>
        <span>{D.figuresLabel}</span>
        {sessionNote && <span>{sessionNote}</span>}
      </p>
      <ul
        className={styles.figGrid}
        aria-label={D.figuresLabel}
        style={{ "--figs": Math.max(figures.length, FIGS_MIN_COLUMNS) } as CSSProperties}
      >
        {figures.map((figure) => (
          <li
            key={figure.key}
            className={styles.fig}
            data-kind={figure.ledgerKey ? "metric" : "release"}
            data-ledger-key={figure.ledgerKey}
            data-ledger-summary={figure.ledgerKey && summary ? summary(figure.label, figure.value) : undefined}
          >
            <span className={styles.figLabel}>{figure.label}</span>
            <span className={styles.figValueRow}>
              <span className={styles.figValue}>{figure.value}</span>
              {figure.ledgerKey && figure.verdict && (
                <span className={cn("numeral", styles.figDelta, directionText(figure.verdictDir))}>{figure.verdict}</span>
              )}
            </span>
            {figure.trail ? (
              <span className={styles.figSpark} data-draw>
                <Sparkline
                  points={figure.trail.map((value) => ({ value }))}
                  width={160}
                  height={30}
                  tone="flat"
                  title={D.trailAria.replace("{label}", figure.label).replace("{n}", String(figure.trail.length))}
                  className={styles.figSparkSvg}
                />
              </span>
            ) : figure.ledgerKey && figure.prev ? (
              <span className={styles.figShift}>
                <span>{figure.prev}</span>
                <ArrowRight size={11} weight="bold" aria-hidden className={styles.metricArrow} />
                <span className={styles.figShiftNow}>{figure.value}</span>
              </span>
            ) : figure.deviation && figure.line ? (
              /* Takvimin çizgisi, küçük hâli: orta taban, nokta
                 gerçekleşen, gri çentik önceki (6 Kasım, inceleme). */
              <DeviationLine
                deviation={figure.deviation}
                below={V.sideBelow}
                above={V.sideAbove}
                baseLabel={figure.base ?? ""}
                motion={false}
                compact
                className={styles.dev}
              />
            ) : (
              /* Ölçüde şeridin yerinde önceki değer: "önce" bu satır,
                 "sonra" üstteki büyük rakam (aynı sayıyı iki kez
                 yazmamak için ok ve ikinci değer yok). Çizgisiz
                 açıklamada aynı satır tabanı söylüyor. */
              <span className={styles.figShift}>{figure.shift}</span>
            )}
            <span className={styles.figFoot}>
              {figure.base && <span>{figure.base}</span>}
              {!figure.ledgerKey && !figure.base && figure.shift && <span className={styles.figPrevPhone}>{figure.shift}</span>}
              {/* Ölçüde değişim hapta; künye satırı eğrili karoda önceki
                  değer, eğrisizde (önce → sonra satırı) boş. */}
              {figure.ledgerKey && <span className={figure.trail ? undefined : styles.figPrevPhone}>{figure.shift}</span>}
              {!figure.ledgerKey && figure.verdict && (
                <span className={cn(styles.figVerdict, directionText(figure.verdictDir))}>
                  {/* Yön oku (takvim künyesinin glifi): renk tek taşıyıcı
                      değil; çizgisiz açıklamada yönün tek çizimi. */}
                  {figure.deviation && figure.deviation.direction !== "inline" && (
                    <span aria-hidden className={styles.figGlyph}>
                      {figure.deviation.direction === "above" ? "▲" : "▼"}
                    </span>
                  )}
                  {figure.verdict}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * BANT DÜŞÜNCE AÇIKLAMALAR KALIYOR (6 Kasım, inceleme). Takvim satırları
 * bandın sağlayıcısından (Alpaca) bağımsız; bant okunamadığında kart
 * bültenin açıkladığı verileri yine de basıyor — aynı kuyu, endekssiz.
 * Ölçüler (10 yıllık, VIX, dolar/TL) bandın parçası, onlar da yok.
 */
export function BriefFigures({
  releases,
  locale,
  t,
}: {
  releases: readonly EconomicEventRow[];
  locale: Locale;
  t: Dictionary;
}) {
  const D = t.homeDesk;
  const V = t.calendarVisuals.released;
  const figures = cardFigures([], releases, locale, t.briefLedger, D, V);
  if (figures.length === 0) return null;
  return (
    <div className={styles.mini}>
      <FigureList figures={figures} D={D} V={V} alone />
    </div>
  );
}

function IndexRow({
  move,
  index,
  weekly,
  scale,
  name,
  pct,
  L,
  summary,
}: {
  move: LedgerMove;
  index: number;
  weekly: boolean;
  scale: number;
  name: string;
  pct: (value: number) => string;
  L: Labels;
  summary: string;
}) {
  const dir = directionOf(move.change);
  return (
    <li
      className={styles.row}
      data-ledger-key={move.symbol}
      data-ledger-summary={summary}
      style={{ "--i": index } as CSSProperties}
    >
      <span className={styles.rowName}>
        {name}
        <span className={styles.rowSymbol}>{move.symbol}</span>
      </span>
      {weekly ? (
        <WeekCells move={move} scale={scale} L={L} pct={pct} />
      ) : (
        <MiniLane change={move.change} scale={scale} className={styles.rowLane} />
      )}
      <span className={cn(styles.rowValue, directionText(dir))}>{pct(move.change)}</span>
    </li>
  );
}

/**
 * HAFTANIN ŞERİDİ — beş gün yan yana, aralıksız. Her hücrede ortadaki sıfır
 * çizgisinden yukarı (artı) ya da aşağı (eksi) tek bir çubuk; boy bütün
 * endekslerin bütün günlerinde TEK ölçekte. Tatil hücresi boş değil,
 * adıyla duruyor — boş bir hücre "yatay" diye okunurdu.
 */
function WeekCells({
  move,
  scale,
  L,
  pct,
  compact = false,
}: {
  move: LedgerMove;
  scale: number;
  L: Labels;
  pct: (value: number) => string;
  compact?: boolean;
}) {
  return (
    <span className={cn(styles.week, compact && styles.weekCompact)}>
      {move.steps.map((step, index) => {
        const day = L.weekdaysLong[index] ?? "";
        if (step.change === null) {
          return (
            <span key={step.date} className={cn(styles.cell, styles.cellHoliday)}>
              <span className="sr-only">{L.holidayAria.replace("{day}", day)}</span>
              {!compact && (
                <span aria-hidden className={styles.cellHolidayText}>
                  {L.holiday}
                </span>
              )}
            </span>
          );
        }
        const dir = directionOf(step.change);
        const length = (Math.min(Math.abs(step.change), scale) / scale) * 50;
        return (
          <span
            key={step.date}
            className={styles.cell}
            title={L.dayAria.replace("{day}", day).replace("{value}", pct(step.change))}
            style={{ "--len": `${length}%`, "--d": index } as CSSProperties}
          >
            <span className="sr-only">{L.dayAria.replace("{day}", day).replace("{value}", pct(step.change))}</span>
            {dir !== "flat" && <span className={cn(styles.cellBar, dir === "up" ? styles.cellUp : styles.cellDown)} />}
          </span>
        );
      })}
    </span>
  );
}
