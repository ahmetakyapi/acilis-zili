import { DataError, DataStamp, Panel, PanelHeader } from "@/components/ui/primitives";
import { getStatus } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { getDisplayBars, getDisplayQuote } from "@/lib/providers";
import { computeSnapshot, sessionQuote } from "@/lib/technical";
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
import styles from "./depth.module.css";

/** RSI cetvelindeki iki referans çizgisi — yorum değil, ölçeğin işaretleri. */
const RSI_MARKS = [30, 70] as const;
/** Ortalama penceresi — 50/100/200 Değerleme bölümündeki panelde. */
const SHORT_MA = 20;

/**
 * Teknik fotoğraf — teknik analiz listesinde OLMAYAN her hisse için.
 *
 * Göstergeler `/api/teknik/context`in kullandığı hesabın kendisi
 * (`computeSnapshot`, lib/technical.ts): ortalama, RSI, MACD, ATR, hacim ve
 * pivotlar son TAMAMLANMIŞ seanstan. Listedeki on beş hisse zaten günlük
 * yazılı analizini (`StockTechnicalCard`) taşıyor; burası YORUMSUZ: ne
 * "aşırı alım" ne "al" — yalnızca sayılar ve ölçeğin işaretleri. Barlar
 * Hareketli Ortalamalar paneliyle aynı istek (`getDisplayBars` "1Y"), yeni
 * sağlayıcı turu yok.
 *
 * BAYAT KOTASYON: fiyat yalnızca taze kotasyondan; önbellekten gelmişse
 * fiyata uzaklıklar yazılmıyor, göstergeler (kapanıştan) yine duruyor.
 */
export async function TechnicalSnapshotPanel({ symbol, locale, t }: { symbol: string; locale: Locale; t: Dictionary }) {
  const d = t.stockDepth;
  const tt = t.technical;
  const status = await getStatus();
  const [bars, quote] = await Promise.all([getDisplayBars(symbol, "1Y", status), getDisplayQuote(symbol, status)]);
  if (!bars.ok || bars.data.length === 0) {
    return (
      <Panel className={styles.panel}>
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
  const gap = (level: number | null) =>
    level !== null && price !== null && level > 0 ? ((price - level) / level) * 100 : null;
  const volumeRatio =
    snap.lastVolume !== null && snap.avgVolume20 !== null && snap.avgVolume20 > 0
      ? snap.lastVolume / snap.avgVolume20
      : null;
  const ratioFormat = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  /* DEĞERİ OLMAYAN SATIR BASILMAZ (29 Kasım 2026, Görsel Tur 9; sahibinin
     telefon görüntüsü, canlı ANT: yeni halka arz). Dokuz satırın sekizi "–"
     idi: panelin en uzun bloğu boş değer duvarıydı ve okura tek bir şey
     söylüyordu — geçmiş yetmiyor. Artık yalnız değeri olan satır basılıyor;
     eksikler satır satır değil, seans sayısıyla TEK cümlede (`tsSparse`).
     Dolu hissede (NVDA, MU) hiçbir şey değişmiyor: bütün satırlar dolu ve
     cümle basılmıyor. Ölçüm (sahte ANT, 390, butonsuz misafir): panel 534 → 371 piksel. */
  const row = (label: string, value: React.ReactNode | null, sub?: React.ReactNode) =>
    value === null ? null : (
      <div className={styles.techRow}>
        <dt>{label}</dt>
        <dd className="numeral">
          {value}
          {sub && <span className={styles.techSub}>{sub}</span>}
        </dd>
      </div>
    );
  const ma20Gap = gap(ma20);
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
  const hasRows = missing.length < 5 || snap.lastVolume !== null;

  return (
    <Panel className={styles.panel}>
      {/* Yazılı teknik analizi olmayan hissede Claude'un teknik analizi tek yorum
          kaynağı: yeni analiz eylemi başlığın sağında (11 Ekim).
          TELEFONDA ÜÇ HAT (29 Kasım 2026, Görsel Tur 9): başlık, altında künye
          sola yaslı, en altta tam genişlik buton. Künye ile buton aynı sağa
          yaslı grupta alt satıra iniyordu; künye butonun solunda boşlukta
          asılı, buton yarım genişlikte duruyordu (canlı ANT, 390). Kural
          depth.module.css → "TEKNİK BAŞLIK TELEFONDA".
          DEĞİŞTİ (29 Kasım 2026, sahibinin onayı: "kalksın ve sadeleşsin").
          Bu panel YALNIZ teknik kapsam dışındaki hissede basılıyor, yani
          kapakta her zaman Şirket Analizi kartı (ClaudeCompanyCard) da var:
          hakkı olan okura burada ikinci bir düz mavi "Claude ile Analiz Et"
          butonu çıkıyordu (kartınkiyle aynı odak, aynı adres). Sayfada tek
          birincil Claude girişi kalsın diye eylem kalktı; başlık yalnız künye
          taşıyor (telefon kuralı "buton yoksa yalnız künye satırı" zaten
          yazılı). Sayım: kapsam dışında kapak çipi (yalnız telefonda,
          ikincil) + kart (birincil) = 1 birincil; teknik kartlı hissede
          çip (yalnız rapor) + teknik kartın butonu (birincil) + bant (ghost). */}
      <PanelHeader
        className={styles.techHead}
        title={d.tsTitle}
        meta={snap.lastSession ? d.tsAsOf.replace("{date}", formatEtDateMedium(snap.lastSession, locale)) : undefined}
      />
      <div className={styles.body}>
        {hasRows && (
        <dl className={styles.techGrid}>
          {row(
            d.tsMa20,
            ma20 !== null ? formatPrice(ma20, locale, { currency: true }) : null,
            ma20Gap !== null ? (
              <span className={directionText(directionOf(ma20Gap))}>{formatPercent(ma20Gap, locale)}</span>
            ) : undefined,
          )}
          {snap.rsi14 !== null && (
          <div className={styles.techRow}>
            <dt>{tt.rsi}</dt>
            <dd className="numeral">{snap.rsi14.toLocaleString(locale === "tr" ? "tr-TR" : "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</dd>
            {/* 0–100 cetveli; 30 ve 70 yalnızca ölçeğin işaretleri. */}
            <dd aria-hidden className={styles.rsiRail}>
              {RSI_MARKS.map((mark) => (
                <span key={mark} style={{ left: `${mark}%` }} />
              ))}
              {/* `spark-dot`: işaret noktası yerine oturarak girer —
                  sparkline'ın son noktasıyla aynı dil (14 Ekim). */}
              <i className="spark-dot" style={{ left: `${Math.max(0, Math.min(100, snap.rsi14))}%` }} />
            </dd>
          </div>
          )}
          {row(tt.macdLine, snap.macd ? formatSigned(snap.macd.macd, locale) : null)}
          {row(tt.macdSignal, snap.macd ? formatSigned(snap.macd.signal, locale) : null)}
          {row(
            tt.macdHistogram,
            snap.macd ? (
              <span className={directionText(directionOf(snap.macd.histogram))}>{formatSigned(snap.macd.histogram, locale)}</span>
            ) : null,
            snap.macd && snap.macd.crossSessions !== null
              ? snap.macd.crossSessions === 0
                ? tt.crossedLastSession
                : snap.macd.crossSessions === 1
                  ? tt.crossedSessionsAgoOne
                  : tt.crossedSessionsAgo.replace("{n}", String(snap.macd.crossSessions))
              : undefined,
          )}
          {row(
            tt.atr,
            snap.atr14 !== null ? formatPrice(snap.atr14, locale, { currency: true }) : null,
            snap.atr14 !== null && price !== null && price > 0
              ? `${tt.atrShare} ${formatPercentPlain((snap.atr14 / price) * 100, locale, 1)}`
              : undefined,
          )}
          {row(
            `${tt.volume} · ${tt.volumeLast}`,
            /* Kompakt hacim (29 Kasım 2026): Temel Göstergeler ile aynı yazım ("228 Mn"). */
            snap.lastVolume !== null ? formatCompact(snap.lastVolume, locale) : null,
            volumeRatio !== null ? `${tt.volumeRatio} ${ratioFormat.format(volumeRatio)}x` : undefined,
          )}
          {row(`${tt.volume} · ${tt.volumeAverage}`, snap.avgVolume20 !== null ? formatCompact(snap.avgVolume20, locale) : null)}
        </dl>
        )}
        {missingNote && <p className={styles.techMissing}>{missingNote}</p>}

        {snap.cross && (
          <p className="mt-1 border-t border-line-soft pt-2.5 text-small text-body">
            <span className="font-semibold text-strong">
              {snap.cross.kind === "golden" ? d.tsCrossGolden : d.tsCrossDeath}
            </span>
            {" · "}
            <span className="numeral text-muted">
              {snap.cross.sessions === 0
                ? tt.lastSession
                : snap.cross.sessions === 1
                  ? tt.sessionsAgoOne
                  : tt.sessionsAgo.replace("{n}", String(snap.cross.sessions))}
            </span>
          </p>
        )}

        {snap.pivots && (
          <>
            <p className={styles.pivotLabel}>{tt.pivots}</p>
            <dl className={styles.pivots}>
              {(
                [
                  [tt.pivotS2, snap.pivots.s2],
                  [tt.pivotS1, snap.pivots.s1],
                  [tt.pivotP, snap.pivots.p],
                  [tt.pivotR1, snap.pivots.r1],
                  [tt.pivotR2, snap.pivots.r2],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="numeral">{formatPrice(value, locale)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {/* Yöntem notu katlamada (30 Eylül, "daha kompakt"): İçeriden
            İşlemler ile aynı öğe; telefonda üç satır tutuyordu. */}
        <details className={styles.how}>
          <summary>{d.howRead}</summary>
          <p>{d.tsNote}</p>
        </details>
        <DataStamp
          labels={t.data}
          source={bars.source}
          at={bars.fetchedAt}
          stale={bars.stale}
          locale={locale}
          className={cn(styles.stamp)}
        />
      </div>
    </Panel>
  );
}

/** İşaretli küçük sayı — MACD: "+1,234" / "−0,512". */
function formatSigned(value: number, locale: Locale): string {
  const text = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${text}`;
}
