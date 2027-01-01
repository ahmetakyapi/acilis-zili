import type { CSSProperties, ReactNode } from "react";
import { ChangePill, DataError, DataStamp, Panel, PanelHeader } from "@/components/ui/primitives";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { getStatus } from "@/lib/data";
import { halfArcPath, halfArcPoint, type HalfArc } from "@/lib/half-arc";
import type { Dictionary, Locale } from "@/lib/i18n";
import { getDisplayBars, getDisplayQuote } from "@/lib/providers";
import { computeSnapshot, indicatorSignals, rsiZone, sessionQuote } from "@/lib/technical";
import {
  centeredSpan,
  gapLimit,
  macdLimit,
  pivotScale,
  pricePlace,
  type PivotKey,
} from "@/lib/technical-snapshot-view";
import { RSI_ZONES, volumeScale } from "@/lib/technical-visuals";
import {
  cn,
  hareketliOrtalama,
  directionOf,
  directionText,
  formatEtDateMedium,
  formatPercent,
  formatPercentPlain,
  formatPrice,
  formatCompact,
} from "@/lib/utils";
import depth from "./depth.module.css";
import styles from "./technical-snapshot.module.css";

/** Ortalama penceresi — 50/100/200 Değerleme bölümündeki panelde. */
const SHORT_MA = 20;

/* RSI yarım ay ölçerinin geometrisi: merkez (50, 48), yarıçap 42; viewBox
   30/70 rakamlarına pay bırakıyor. */
const RSI_ARC: HalfArc = { cx: 50, cy: 48, r: 42 };

type Tone = "up" | "down" | "flat" | "primary";

type Tile = {
  key: "rsi" | "macd" | "ma20" | "volume";
  label: string;
  /** Karonun çizimi (yay ya da şerit); yoksa hücre boş, satır yine hizalı. */
  visual: ReactNode | null;
  value: string;
  /** Değer rengi: yalnız yön taşıyan sayıda (MACD histogramı, ortalamaya uzaklık). */
  valueTone: "up" | "down" | null;
  /** Değerin yanındaki tek kelimelik okuma ("Nötr Bölge", "Yoğun"). */
  word: string | null;
  tone: Tone;
  details: string[];
};

/**
 * Teknik fotoğraf — teknik analiz listesinde OLMAYAN her hisse için.
 *
 * Göstergeler `/api/teknik/context`in kullandığı hesabın kendisi
 * (`computeSnapshot`, lib/technical.ts): ortalama, RSI, MACD, ATR, hacim ve
 * pivotlar son TAMAMLANMIŞ seanstan. Listedeki on beş hisse zaten günlük
 * yazılı analizini (`StockTechnicalCard`) taşıyor. Barlar Hareketli
 * Ortalamalar paneliyle aynı istek (`getDisplayBars` "1Y"), fiyat aynı istek
 * içi önbellekli kotasyon (`getDisplayQuote`); yeni sağlayıcı turu yok.
 *
 * DEĞİŞTİ: LİSTE → KARO + SEVİYE ŞERİDİ (21 Aralık 2026; sahibinin sözü:
 * "çok kötü ve anlaşılabilir durmuyorlar, gereksiz boşluklar gereksiz
 * detaylar var, alanları daha iyi kullansın ve çok daha görsel olsun").
 * Panel iki sütunlu bir etiket–sayı listesiydi: geniş sütunda sayı sağa
 * itiliyor, ortada kocaman boşluk kalıyordu; MACD üç ayrı satır, hacim iki
 * satır, pivotlar fiyatsız beş sayıydı — okur "fiyat nerede" sorusunu
 * kafasında kuruyordu. Şimdi:
 *   · DÖRT KARO (RSI, MACD, 20 günlük ortalamaya uzaklık, hacim), her biri
 *     etiket → çizim → değer + tek kelime → künye; satırları `subgrid` ile
 *     aynı hatta (SignalStrip'in kararıyla aynı neden: künyesi sarınca
 *     komşunun ölçüsü kaymasın). Karo zemini ve ton şeridi 1 Ocak 2027'de
 *     kalktı (aşağıda, "ÖZET ÖNCE").
 *     RSI yarım ay ölçer (0–100, 30 altı ve 70 üstü bölgeler soluk yön
 *     tonunda); MACD sıfırı ortada bir eksende SİNYALDEN MACD'YE kalın şerit
 *     (boyu histogramın kendisi, rengi yönü); ortalamaya uzaklık aynı
 *     merkezli eksende sıfırdan farka; hacim 0'dan orana şerit, ortalama
 *     (1×) çentik.
 *   · TEK SEVİYE ŞERİDİ: beş pivot ve GÜNCEL FİYAT aynı doğrusal eksende;
 *     S2 → P destek kuşağı yükseliş, P → R2 direnç kuşağı düşüş tonunda
 *     soluk; fiyatın ± ATR bandı gri gölge (ATR'nin fiyata oranı satırda).
 *     Fiyat pivot aralığının dışındaysa eksen fiyata kadar uzar.
 *   · 50/200 kesişmesi ikonlu tek satır.
 * Geometri saf ve testli: `lib/technical-snapshot-view.ts`.
 *
 * YORUM SINIRI (aynı gün güncellendi). Burası "yorumsuz" yazıyordu: ne
 * "aşırı alım" ne "al". Bölge adları (Aşırı Alım / Nötr Bölge / Aşırı
 * Satım, Yoğun / Olağan / Zayıf hacim) ölçeğin kendi işaretleri ve
 * kapaktaki gösterge şeridi (`SignalStrip`) aynı kelimeleri aynı kuralla
 * (`rsiZone`, `indicatorSignals`) zaten basıyor; karo onları kelimeyle
 * söylüyor ki çizim tek bakışta okunsun. AL/TUT/SAT, hedef ya da öneri
 * YOK — "Nasıl Okunur" notu bunu açıkça yazıyor.
 *
 * BAYAT KOTASYON: fiyat yalnızca taze kotasyondan; önbellekten gelmişse
 * fiyata uzaklıklar ve şeritteki fiyat imi basılmıyor, göstergeler
 * (kapanıştan) yine duruyor.
 */
export async function TechnicalSnapshotPanel({ symbol, locale, t }: { symbol: string; locale: Locale; t: Dictionary }) {
  const d = t.stockDepth;
  const tt = t.technical;
  const status = await getStatus();
  const [bars, quote] = await Promise.all([getDisplayBars(symbol, "1Y", status), getDisplayQuote(symbol, status)]);
  if (!bars.ok || bars.data.length === 0) {
    return (
      <Panel className={depth.panel}>
        <PanelHeader title={d.tsTitle} />
        <DataError message={t.data.failed} />
      </Panel>
    );
  }
  const live = quote.ok && !quote.stale ? sessionQuote(quote.data, status) : null;
  const snap = computeSnapshot(bars.data, live, status);
  const price = snap.price;
  const closes = bars.data.map((bar) => bar.close);
  /* 20 günlük ortalama fotoğrafta var; fark canlı fiyata göre. */
  const ma20 = snap.sma20 ?? hareketliOrtalama(closes, SHORT_MA);
  const ma20Gap = ma20 !== null && price !== null && ma20 > 0 ? ((price - ma20) / ma20) * 100 : null;
  const { volume } = indicatorSignals(snap, price);
  const fixed = (digits: number) =>
    new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  /* ---- Karolar: değeri olmayan karo hiç basılmıyor (yeni halka arz). ---- */
  const tiles: Tile[] = [];

  if (snap.rsi14 !== null) {
    const zone = rsiZone(snap.rsi14);
    /* Aşırı alım uyarı (düşüş rengi), aşırı satım fırsat işareti (yükseliş
       rengi) — kapaktaki SignalStrip ile aynı renklendirme; arası nötr. */
    const tone: Tone = zone === "overbought" ? "down" : zone === "oversold" ? "up" : "flat";
    tiles.push({
      key: "rsi",
      label: tt.rsi,
      visual: <RsiArc rsi={snap.rsi14} tone={tone} />,
      value: fixed(1).format(snap.rsi14),
      valueTone: null,
      word: zone === "overbought" ? tt.rsiOverbought : zone === "oversold" ? tt.rsiOversold : tt.rsiNeutral,
      tone,
      details: [],
    });
  }

  if (snap.macd) {
    const { macd, signal, histogram, crossSessions } = snap.macd;
    const span = centeredSpan(signal, macd, macdLimit(macd, signal));
    const dir = directionOf(histogram);
    const cross =
      crossSessions === null
        ? null
        : crossSessions === 0
          ? tt.crossedLastSession
          : crossSessions === 1
            ? tt.crossedSessionsAgoOne
            : tt.crossedSessionsAgo.replace("{n}", String(crossSessions));
    tiles.push({
      key: "macd",
      label: tt.macd,
      visual: span && (
        /* Yuvarlak uç MACD'nin ucunda: çizginin ŞU AN durduğu yer. */
        <CenteredMeter left={span.left} width={span.width} tone={dir} end={macd >= signal ? "end" : "start"} />
      ),
      value: formatSigned(histogram, locale),
      valueTone: dir === "flat" ? null : dir,
      word: histogram >= 0 ? tt.macdAbove : tt.macdBelow,
      tone: dir,
      details: [
        d.tsMacdDetail.replace("{macd}", formatSigned(macd, locale)).replace("{signal}", formatSigned(signal, locale)),
        ...(cross ? [cross] : []),
      ],
    });
  }

  if (ma20 !== null) {
    const span = ma20Gap !== null ? centeredSpan(0, ma20Gap, gapLimit(ma20Gap)) : null;
    const dir = directionOf(ma20Gap);
    tiles.push({
      key: "ma20",
      label: d.tsMa20,
      visual: span && <CenteredMeter left={span.left} width={span.width} tone={dir} end={dir === "down" ? "start" : "end"} />,
      /* Bayat kotasyonda fark yok: ortalamanın kendisi değer olur. */
      value: ma20Gap !== null ? formatPercent(ma20Gap, locale) : formatPrice(ma20, locale, { currency: true }),
      valueTone: dir === "flat" ? null : dir,
      /* Ad satırda yazılı; okuma yalnız yönü söyler (1 Ocak 2027). */
      word: ma20Gap === null ? null : ma20Gap >= 0 ? t.stockHero.maAbove : t.stockHero.maBelow,
      tone: ma20Gap === null ? "flat" : dir,
      details: ma20Gap !== null ? [d.tsMaRef.replace("{value}", formatPrice(ma20, locale, { currency: true }))] : [],
    });
  }

  if (snap.lastVolume !== null) {
    /* Hacim yön söylemez: yoğun hacim düşüşte de yükselişte de olur; yoğunsa
       birincil ton (SignalStrip ile aynı). Ortalama yoksa yalnız son seans. */
    const scale = volume ? volumeScale(volume.ratio) : null;
    const heavy = volume?.tone === "heavy";
    tiles.push({
      key: "volume",
      label: tt.volume,
      visual: scale && (
        <div className={styles.meter} aria-hidden>
          <span className="value-lane" data-draw>
            <i
              className="value-bar bar-fill"
              data-end="end"
              style={{ left: 0, width: pct(scale.fill), ...(heavy ? { "--bar-tone": "var(--primary)" } : {}) } as CSSProperties}
            />
            <i className="value-notch" style={{ left: pct(scale.average) }} />
          </span>
          <small className={styles.meterTick} style={{ left: pct(scale.average) }}>
            {t.technical.gauges.average}
          </small>
        </div>
      ),
      value: volume ? `${fixed(2).format(volume.ratio)}×` : formatCompact(snap.lastVolume, locale),
      valueTone: null,
      word: volume ? (heavy ? tt.volumeHeavy : volume.tone === "light" ? tt.volumeLight : tt.volumeNormal) : null,
      tone: heavy ? "primary" : "flat",
      details:
        snap.avgVolume20 !== null
          ? [
              d.tsVolumeDetail
                .replace("{last}", formatCompact(snap.lastVolume, locale))
                .replace("{avg}", formatCompact(snap.avgVolume20, locale)),
            ]
          : [],
    });
  }

  /* DEĞERİ OLMAYAN GÖSTERGE BASILMAZ (29 Kasım 2026, Görsel Tur 9; canlı ANT,
     yeni halka arz): eksikler karo karo değil, seans sayısıyla TEK cümlede
     (`tsSparse`). Dolu hissede cümle basılmıyor. */
  const missing = [
    ma20 === null && d.tsSparseList.ma20,
    snap.rsi14 === null && d.tsSparseList.rsi,
    !snap.macd && d.tsSparseList.macd,
    snap.atr14 === null && d.tsSparseList.atr,
    snap.avgVolume20 === null && d.tsSparseList.avgVolume,
  ].filter((item): item is string => typeof item === "string");
  const missingNote =
    missing.length > 0
      ? d.tsSparse
          .replace("{n}", String(bars.data.length))
          .replace("{list}", new Intl.ListFormat(locale === "tr" ? "tr-TR" : "en-US", { type: "conjunction" }).format(missing))
      : null;

  /* ---- Seviye şeridi ---- */
  const scale = snap.pivots ? pivotScale(snap.pivots, price, snap.atr14) : null;
  const place = snap.pivots ? pricePlace(snap.pivots, price) : null;
  const pivotName: Record<PivotKey, string> = {
    s2: tt.pivotS2,
    s1: tt.pivotS1,
    p: tt.pivotP,
    r1: tt.pivotR1,
    r2: tt.pivotR2,
  };
  const placeText = place
    ? place.kind === "between"
      ? d.tsPlace.between.replace("{low}", pivotName[place.low]).replace("{high}", pivotName[place.high])
      : place.kind === "at"
        ? d.tsPlace.at.replace("{level}", pivotName[place.key])
        : d.tsPlace[place.kind].replace("{level}", d.tsPlaceOf[place.key])
    : null;
  const atrShare = snap.atr14 !== null && price !== null && price > 0 ? (snap.atr14 / price) * 100 : null;

  return (
    <Panel className={depth.panel}>
      {/* Başlık yalnız künye taşıyor (29 Kasım 2026, sahibinin onayı:
          "kalksın ve sadeleşsin" — sayfada tek birincil Claude girişi kalsın
          diye eylem kalktı; telefon kuralı depth.module.css → "TEKNİK BAŞLIK
          TELEFONDA"). */}
      <PanelHeader
        className={depth.techHead}
        title={d.tsTitle}
        meta={snap.lastSession ? d.tsAsOf.replace("{date}", formatEtDateMedium(snap.lastSession, locale)) : undefined}
      />
      <div className={depth.body}>
        {/* ÖZET ÖNCE (1 Ocak 2027, sahibinin sözü: "çok karışık duruyor, hiç
            premium hissiyat yok"). Gri karolar (kutu içinde kutu, tepede renkli
            şerit) kalktı: telefonda ve dar panelde her gösterge tek satır (ad +
            okuma, küçük çizim, değer), geniş panelde kıl çizgili dört sütun.
            MACD/sinyal, ortalama değeri, hacim sayıları, ATR, pivot anahtarı ve
            yöntem notu TEK anahtarda; eskiden panel telefonda 980 pikseldi. */}
        <FoldToggle id={`teknik-${symbol}`} narrow={false} hiddenCount={1} more={d.detailsMore} less={d.detailsLess}>
        <div>
        {tiles.length > 0 && (
          <div className={styles.tilesWrap}>
            <dl className={styles.tiles} aria-label={d.tsGauges} data-count={tiles.length} data-motion-stagger>
              {tiles.map((tile) => (
                <div key={tile.key} className={styles.tile}>
                  <dt>{tile.label}</dt>
                  <dd className={styles.tileVisual}>{tile.visual}</dd>
                  <dd className={styles.tileValue}>
                    <strong className={cn("numeral", tile.valueTone && directionText(tile.valueTone))}>{tile.value}</strong>
                  </dd>
                  <dd className={styles.tileWord}>{tile.word}</dd>
                  <dd className={cn(styles.tileDetail, "numeral")} data-fold="">
                    {tile.details.map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {missingNote && <p className={depth.techMissing}>{missingNote}</p>}

        {snap.cross && (
          <p className={styles.cross} data-kind={snap.cross.kind}>
            <svg viewBox="0 0 16 16" aria-hidden className={styles.crossIcon}>
              <path d={snap.cross.kind === "golden" ? "M3 10.5 L8 5 L13 10.5" : "M3 5.5 L8 11 L13 5.5"} />
            </svg>
            <span className={styles.crossText}>{snap.cross.kind === "golden" ? d.tsCrossGolden : d.tsCrossDeath}</span>
            <span className={cn(styles.crossWhen, "numeral")}>
              {snap.cross.sessions === 0
                ? tt.lastSession
                : snap.cross.sessions === 1
                  ? tt.sessionsAgoOne
                  : tt.sessionsAgo.replace("{n}", String(snap.cross.sessions))}
            </span>
          </p>
        )}

        {scale && (
          <section className={cn(styles.levels, styles.phoneFold)} aria-label={tt.pivots}>
            <div className={styles.levelsHead}>
              <h3>{tt.pivots}</h3>
              {placeText && <p className={styles.place}>{placeText}</p>}
            </div>
            <div className={styles.scaleWrap}>
              <div className={styles.scale} aria-hidden>
                {scale.price && (
                  <div className={styles.priceRow}>
                    <span
                      className={styles.priceTag}
                      /* Künye fiyat iminin üstünde; kenara yakınsa o kenara yaslanır
                         (geniş künye kutudan taşmasın), im yine tam yerinde. */
                      data-align={scale.price.at < 0.3 ? "start" : scale.price.at > 0.7 ? "end" : undefined}
                      style={{ left: pct(scale.price.at) }}
                    >
                      <small>{d.tsPrice}</small>
                      <b className="numeral">{formatPrice(scale.price.value, locale, { currency: true })}</b>
                      {snap.changePct !== null && <ChangePill changePct={snap.changePct} locale={locale} size="sm" />}
                    </span>
                  </div>
                )}
                <div className={styles.track} data-draw>
                  {scale.band && (
                    <span className={styles.band} data-fold="" style={{ left: pct(scale.band.from), width: pct(scale.band.to - scale.band.from) }} />
                  )}
                  <span className={cn("value-lane", styles.lane)}>
                    <i
                      className={styles.zone}
                      data-zone="support"
                      style={{ left: pct(scale.supportZone.from), width: pct(scale.supportZone.to - scale.supportZone.from) }}
                    />
                    <i
                      className={styles.zone}
                      data-zone="resistance"
                      style={{ left: pct(scale.resistanceZone.from), width: pct(scale.resistanceZone.to - scale.resistanceZone.from) }}
                    />
                    {scale.levels.map((level) => (
                      <i key={level.key} className="value-notch" data-quiet={level.key === "p" ? undefined : ""} style={{ left: pct(level.at) }} />
                    ))}
                  </span>
                  {scale.price && <span className={styles.priceMark} style={{ left: pct(scale.price.at) }} />}
                </div>
                <div className={styles.labels}>
                  {scale.levels.map((level) => (
                    <span
                      key={level.key}
                      className={styles.label}
                      data-side={level.key === "p" ? "pivot" : level.key.startsWith("s") ? "support" : "resistance"}
                      style={{ left: pct(level.labelAt) }}
                    >
                      <small>
                        <span className={styles.longName}>{pivotName[level.key]}</span>
                        <span className={styles.shortName}>{d.tsPivotShort[level.key]}</span>
                      </small>
                      <b className="numeral">{formatPrice(level.value, locale)}</b>
                    </span>
                  ))}
                </div>
              </div>
              {/* Çizim aria-hidden; sayılar ekran okuyucuya metin olarak. */}
              <ul className="sr-only">
                {scale.price && (
                  <li>
                    {d.tsPrice}: {formatPrice(scale.price.value, locale, { currency: true })}
                  </li>
                )}
                {scale.levels.map((level) => (
                  <li key={level.key}>
                    {pivotName[level.key]}: {formatPrice(level.value, locale, { currency: true })}
                  </li>
                ))}
              </ul>
              <p className={styles.key} data-fold="">{d.tsPivotKey}</p>
            </div>
            {snap.atr14 !== null && (
              <div className={styles.atr} data-band={scale.band ? "" : undefined} data-fold="">
                {scale.band && <span className={styles.atrSwatch} aria-hidden />}
                <span className={styles.atrLabel}>{tt.atr}</span>
                <span className={cn(styles.atrValue, "numeral")}>
                  <b>{formatPrice(snap.atr14, locale, { currency: true })}</b>
                  {atrShare !== null && (
                    <span>
                      {tt.atrShare} {formatPercentPlain(atrShare, locale, 1)}
                    </span>
                  )}
                </span>
                {scale.band && <span className={styles.atrHint}>{d.tsAtrHint}</span>}
              </div>
            )}
          </section>
        )}

        <p className={depth.note} data-fold="">{d.tsNote}</p>
        </div>
        </FoldToggle>
        <DataStamp
          labels={t.data}
          source={bars.source}
          at={bars.fetchedAt}
          stale={bars.stale}
          locale={locale}
          className={depth.stamp}
        />
      </div>
    </Panel>
  );
}

const pct = (fraction: number) => `${(fraction * 100).toFixed(2)}%`;

/** RSI yarım ay ölçeri: 0–100, 30 altı ve 70 üstü göstergenin kendi bölgeleri. */
function RsiArc({ rsi, tone }: { rsi: number; tone: Tone }) {
  const value = Math.min(1, Math.max(0, rsi / 100));
  const low = RSI_ZONES.oversold / 100;
  const high = RSI_ZONES.overbought / 100;
  const dot = halfArcPoint(RSI_ARC, value);
  const mark = (share: number, label: string) => {
    const at = halfArcPoint({ ...RSI_ARC, r: RSI_ARC.r + 11 }, share);
    return (
      <text className={styles.arcMark} x={at.x.toFixed(2)} y={at.y.toFixed(2)} textAnchor="middle" dominantBaseline="middle">
        {label}
      </text>
    );
  };
  return (
    <svg className={styles.arc} viewBox="-10 -10 120 62" aria-hidden>
      <path className={styles.arcLane} d={halfArcPath(RSI_ARC, 0, 1)} />
      <path className={styles.arcZone} data-zone="oversold" d={halfArcPath(RSI_ARC, 0, low)} />
      <path className={styles.arcZone} data-zone="overbought" d={halfArcPath(RSI_ARC, high, 1)} />
      {value > 0.005 && <path className={styles.arcValue} data-tone={tone} d={halfArcPath(RSI_ARC, 0, value)} pathLength={1} />}
      <circle className={styles.arcDot} cx={dot.x.toFixed(2)} cy={dot.y.toFixed(2)} r={5} />
      {mark(low, "30")}
      {mark(high, "70")}
    </svg>
  );
}

/** Sıfırı ortada eksen: kulvar, sıfır çentiği ve kalın şerit. */
function CenteredMeter({ left, width, tone, end }: { left: number; width: number; tone: "up" | "down" | "flat"; end: "start" | "end" }) {
  return (
    <div className={styles.meter} aria-hidden>
      <span className="value-lane" data-draw>
        <i
          className="value-bar bar-fill"
          data-tone={tone}
          data-end={end}
          /* En az 4 piksel: sıfıra çok yakın fark da görünür kalsın. */
          style={{ left: pct(left), width: `max(4px, ${pct(width)})` }}
        />
        <i className="value-notch" data-quiet="" style={{ left: "50%" }} />
      </span>
      <small className={styles.meterTick} style={{ left: "50%" }}>
        0
      </small>
    </div>
  );
}

/** İşaretli küçük sayı — MACD: "+1,23" / "−0,51". */
function formatSigned(value: number, locale: Locale): string {
  const text = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${text}`;
}
