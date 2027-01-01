import { getMetricUnit, getRawMetrics } from "@/lib/stock-metrics";
import { DataStamp, Panel, PanelHeader } from "@/components/ui/primitives";
import { indexMemberOf } from "@/db/seed/indices";
import { getStatus } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { boundedTtl, candleTtlSeconds, etParts } from "@/lib/market-hours";
import { getDisplayQuotes } from "@/lib/providers";
import { getPeriodChanges } from "@/lib/providers/alpaca";
import {
  MOMENTUM_SESSIONS,
  SCORECARD_MIN_PEERS,
  axisDistribution,
  medianOf,
  scoreCard,
  storedMetricsFrom,
  trAblative,
  type ScoreSubject,
} from "@/lib/scorecard";
import { getSectorMetrics, rememberOwnMetrics } from "@/lib/symbol-metrics";
import { sectorLabel } from "@/lib/sectors";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { cn, formatEtDateMedium, formatPercentPlain } from "@/lib/utils";
import styles from "./depth.module.css";

/**
 * Momentumun barları en az bir saat önbellekte. Altı aylık getiri seans
 * içinde anlamlı ölçüde oynamıyor ve istek sektörün tamamını (~70 sembol,
 * ~9.000 bar) taşıyor; grafiklerin 15 dakikalık ömrü burada israf olurdu.
 * Seans sınırına yine kırpılıyor (`boundedTtl`).
 */
const MOMENTUM_MIN_TTL_S = 60 * 60;

/**
 * Hisse skor kartı — beş eksenin sektör yüzdeliği. Yöntem ve seçilen
 * ölçüler lib/scorecard.ts; tablo ve tazeleme lib/symbol-metrics.ts.
 *
 * YALNIZCA ENDEKS ÜYELERİNDE (GICS sektörü bilinen). Tablo yoksa panel hiç
 * basılmıyor; tablo var ama sektör henüz yeterince dolmadıysa "Hazırlanıyor"
 * diyor ve kaç şirket gerektiğini söylüyor. Sayfa bu şirketin metriğini
 * zaten çekiyor; satırını buradan yazıyor (ek istek yok).
 */
export async function ScorecardPanel({ symbol, locale, t }: { symbol: string; locale: Locale; t: Dictionary }) {
  const d = t.stockDepth;
  const sector = indexMemberOf(symbol)?.sector;
  if (!sector) return null;

  const [rows, raw, unit, status] = await Promise.all([
    getSectorMetrics(sector),
    getRawMetrics(symbol),
    getMetricUnit(symbol),
    getStatus(),
  ]);
  if (rows === null) return null;

  const currency = unit.currency;
  const own = rows.find((row) => row.symbol === symbol);
  if (raw.ok) await rememberOwnMetrics(symbol, raw.data, currency, own);
  const ownMetrics = raw.ok ? storedMetricsFrom(raw.data) : own?.metrics ?? null;

  const peerRows = rows.filter((row) => row.symbol !== symbol);
  /* HAZIRLANIYORKEN PANEL YOK (28 Eylül). Boş bir "Hazırlanıyor" paneli
     derinlik ızgarasında analist tablosunun yanında 220 piksellik bir kutu
     olarak duruyor ve satırın geri kalanını boş bırakıyordu (NVDA, ölçüldü).
     Ölçüler toplanınca panel kendiliğinden geliyor; o zamana kadar ızgara
     kalan panellerle kuruluyor. */
  const preparing = null;
  if (!ownMetrics || peerRows.length < SCORECARD_MIN_PEERS) return preparing;

  const universe = [symbol, ...peerRows.map((row) => row.symbol)];
  const [quotes, momentum] = await Promise.all([
    getDisplayQuotes(universe, status),
    getPeriodChanges(
      universe,
      MOMENTUM_SESSIONS,
      boundedTtl(Math.max(candleTtlSeconds("6M", status), MOMENTUM_MIN_TTL_S), status),
    ),
  ]);
  /* Bayat kotasyon değerlemeye girmez — fiyat "canlı" diye kurulan bir oranın
     paydası; önbellekten gelen dünkü fiyat sıralamayı sessizce kaydırırdı. */
  const priceOf = (s: string) => (quotes.ok && !quotes.stale ? (quotes.data[s]?.price ?? null) : null);
  const momentumOf = (s: string) => (momentum.ok ? (momentum.data[s] ?? null) : null);

  const subject: ScoreSubject = {
    symbol,
    currency,
    metrics: ownMetrics,
    price: priceOf(symbol),
    momentum: momentumOf(symbol),
  };
  const peers: ScoreSubject[] = peerRows.map((row) => ({
    symbol: row.symbol,
    currency: row.currency,
    metrics: row.metrics,
    price: priceOf(row.symbol),
    momentum: momentumOf(row.symbol),
  }));
  const card = scoreCard(subject, peers);
  if (card.length === 0) return preparing;
  const spread = axisDistribution(subject, peers);

  const oldest = peerRows.reduce((min, row) => (row.updatedAt < min ? row.updatedAt : min), peerRows[0]!.updatedAt);
  const oldestDay = etParts(oldest).dateStr;
  const companies = Math.max(...card.map((axis) => axis.peers)) + 1;

  return (
    <Panel className={cn(styles.panel, styles.scorePanel)}>
      <PanelHeader
        title={d.scTitle}
        meta={`${sectorLabel(sector, locale) ?? sector} · ${d.scPeers.replace("{n}", String(companies))}`}
      />
      <div className={styles.body}>
        {/* SIKI SATIR (28 Eylül, sahibinin isteği: "çok büyük"). Her eksen
            üç satır ve 72 piksel taşıyordu (ad, cümle, ölçü künyesi; 390'da
            91) ve panel 1280'de 529, 390'da 637 pikseldi. Artık ad, şerit
            ve yüzde TEK hatta; cümle ile ölçü adları altında tek künye. */}
        {/* ÖLÇEK BAŞLIĞI (11 Ekim). Şeridin iki ucunun ve ortasının ne olduğu
            yalnız dipteki künyedeydi; okuyucu şeridi okumadan geçiyordu.
            Satırlarla aynı ızgarada, şerit sütununun üstünde. */}
        <div className={styles.axisScale} aria-hidden>
          {(["low", "mid", "high"] as const).map((key) => (
            <span key={key}><b>{d.scScale[key]}</b><i>{d.scScaleShort[key]}</i></span>
          ))}
        </div>
        {/* İKİNCİ KATMAN TEK ANAHTARDA (1 Ocak 2027): telefonda eksen adı,
            şerit ve yüzde kalır; cümle, ölçü adları ve okuma notu açılır. */}
        <FoldToggle id={`skor-${symbol}`} phone hiddenCount={card.length} more={d.detailsMore} less={d.detailsLess}>
        <ul className={styles.axisList} data-motion-stagger>
          {card.map((axis) => {
            const values = spread[axis.axis] ?? [];
            const median = medianOf(values);
            const pct = formatPercentPlain(axis.percentile, locale, 0);
            return (
              <li key={axis.axis} className={styles.axisRow}>
                <span className={styles.axisName}>{d.scAxes[axis.axis]}</span>
                <ScoreStrip
                  percentile={axis.percentile}
                  median={median}
                  label={d.scStrip
                    .replace("{n}", String(values.length))
                    .replace("{m}", median === null ? "–" : formatPercentPlain(median, locale, 0))
                    .replace("{p}", pct)}
                />
                <span className={cn("numeral", styles.axisPct)}>{pct}</span>
                <span className={styles.axisMeta} data-fold="">
                  <span className={styles.axisSentence}>
                    {d.scSentence[axis.axis]
                      .replace("{p}", String(axis.percentile))
                      .replace("{ek}", locale === "tr" ? trAblative(axis.percentile) : "")}
                  </span>
                  {" · "}
                  {axis.metrics.map((key) => d.scMetrics[key]).join(", ")}
                </span>
              </li>
            );
          })}
        </ul>
        <p className={styles.note}>
          {d.scNote} <span data-fold="">{d.scHow}</span>
        </p>
        </FoldToggle>
        <DataStamp
          labels={t.data}
          source="finnhub"
          locale={locale}
          note={d.scOldest.replace("{date}", formatEtDateMedium(oldestDay, locale))}
          className={styles.stamp}
        />
      </div>
    </Panel>
  );
}

/**
 * Dağılım şeridi — konunun sektördeki yeri (28 Eylül; 11 Ekim'de sadeleşti).
 *
 * ÇENTİKLER KALKTI (11 Ekim, sahibinin itirazı: "çizgiler anlam ifade
 * etmiyor"). Her şirket için bir çentik vardı; 70 şirketlik sektörde şerit
 * bir barkoda dönüyordu ve okuyucu ne gösterdiğini çözemiyordu. Kalan: 5
 * piksellik dolu şerit (konunun yüzdeliği), konunun noktası ve medyan
 * çizgisi (nokta 10 Kasım'da kalktı, aşağıda); ölçeğin uçları ve ortası listenin üstünde yazılı. Sektördeki
 * şirket sayısı başlığın künyesinde ve ekran okuyucu etiketinde duruyor.
 *
 * Eski çubuk yalnızca yüzdeyi uzunluk olarak tekrar ediyordu; yanında
 * yazan sayıdan başka bir şey söylemiyordu. Şerit o sayıya sektörün
 * ortasının nerede olduğunu ekliyor (uzun çizgi, medyan; `axisDistribution`
 * — aynı yöntem, kendisi hariç herkese karşı). Dolu ray konunun yüzdeliği.
 *
 * TEK TON, YARGI YOK. Yüksek yüzdelik "iyi" demek değil (lib/scorecard.ts
 * başlığı), o yüzden yön rengi yok: şerit sitenin büyüklük tonunda, medyan
 * koyu ince çentik.
 *
 * NOKTA KALKTI, ŞERİT KALINLAŞTI (10 Kasım 2026, sahibinin sözü: "böyle
 * nokta nokta ne anlatıyor anlamıyorum; yatayda uzun kalın çizgi
 * seviyorum"). Şeridin ucunda 13 piksellik yuvarlak bir işaret vardı ve
 * medyandan kendi yerine kayıyordu: dolu şeridin ucu zaten aynı yeri
 * söylüyor, nokta ikinci bir im olarak okurun "hangisine bakacağım"
 * sorusunu açıyordu. Şimdi tek şey: sıfırdan yüzdeliğe uzanan 8 piksellik
 * dolu şerit (kulvar 5); medyan onun üstünde tek kıyas imi. Sayı satırın
 * sağında güçlü puntoyla yazılı.
 */
function ScoreStrip({
  percentile,
  median,
  label,
}: {
  percentile: number;
  median: number | null;
  label: string;
}) {
  return (
    <span className={styles.strip} role="img" aria-label={label}>
      {/* Ortak değer çubuğu (10 Kasım gece; globals.css → "DEĞER ÇUBUĞU"):
          kulvar 5, dolgu 8, medyan çubuğun üstünde 2 piksellik çentik.
          Buradaki kopya kurallar (depth.module.css) silindi; ölçü aynı. */}
      <span className="value-lane" aria-hidden>
        <i className="value-bar" data-motion-draw="line" style={{ left: 0, width: `${percentile}%` }} />
        {median !== null && <i className="value-notch" style={{ left: `${median}%` }} />}
      </span>
    </span>
  );
}
