import type { ChartRange } from "./providers/types";
import type { Dictionary } from "./i18n";

/**
 * Grafik etiketleri — sözlükten bileşene köprü.
 *
 * NEDEN AYRI BİR DOSYA: bu eşleme bir süre `components/stock/PriceChart.tsx`
 * içinde duruyordu ve o dosya `"use client"` ile başlıyor. Bir istemci
 * modülünden dışa aktarılan fonksiyon sunucuda ÇAĞRILAMAZ — yalnızca bileşen
 * olarak render edilebilir ya da props olarak geçirilebilir. Sunucu bileşeni
 * olan hisse sayfası ve `::: grafik` bloğu onu çağırdığı anda React
 * fırlatıyordu:
 *
 *   Attempted to call chartLabels() from the server but chartLabels is on
 *   the client.
 *
 * Hata Suspense sınırının içinde oluştuğu için yukarı, sayfa seviyesindeki
 * hata sınırına kadar çıkıyor ve BÜTÜN şirket detay sayfası "Bir şeyler ters
 * gitti" ekranına dönüşüyordu. Ekranda sağlayıcı hatası gibi göründüğü için
 * de yanıltıcıydı.
 *
 * Eşleme tek yerde durmalı (grafiği iki yer kuruyor: hisse detay sayfası ve
 * yazıların içine gömülen blok) ama o yer istemci modülü OLMAMALI. Burası
 * saf TypeScript: her iki taraftan da güvenle çağrılır.
 */

export type ChartLabels = {
  loading: string;
  ranges: Record<ChartRange, string>;
  rangeLabels: Record<ChartRange, string>;
  area: string;
  candles: string;
  /** Aralık ve mod düğmelerinin grup adları — ekran okuyucu için. */
  rangeGroup: string;
  modeGroup: string;
  /** Telefonda gizlenen aralıklar ve seçeneklerin düğmesi (29 Kasım 2026). */
  moreOptions: string;
  moreRanges: string;
  volume: string;
  periodReturn: string;
  periodHigh: string;
  periodLow: string;
  noData: string;
  failed: string;
  /** "Veri alınamadı" başlığının altındaki açıklama satırı. */
  failedHint: string;
  sessionHours: string;
  sessionPre: string;
  sessionRegular: string;
  sessionAfter: string;
  sessionOvernight: string;
  sessionOvernightNote: string;
  sessionOvernightLive: string;
  sessionOvernightLiveNote: string;
  sessionPause: string;
  /** 1G'deki önceki kapanış çizgisinin eksen etiketi. */
  prevCloseShort: string;
  /* TL görünümü — gerekçe PriceChart → `tlActive`. */
  currencyGroup: string;
  usd: string;
  tl: string;
  usdLong: string;
  tlLong: string;
  fxNote: string;
  fxMonthly: string;
  fxLinear: string;
  fxFailed: string;
};

export function chartLabels(t: Dictionary): ChartLabels {
  return {
    loading: t.common.loading,
    ranges: t.chart.ranges,
    rangeLabels: t.chart.rangeLabels,
    area: t.chart.area,
    rangeGroup: t.chart.rangeGroup,
    modeGroup: t.chart.modeGroup,
    moreOptions: t.chart.moreOptions,
    moreRanges: t.chart.moreRanges,
    candles: t.chart.candles,
    volume: t.market.volume,
    periodReturn: t.chart.periodReturn,
    periodHigh: t.chart.periodHigh,
    periodLow: t.chart.periodLow,
    noData: t.chart.noChartData,
    failed: t.data.failed,
    failedHint: t.data.failedHint,
    sessionHours: t.chart.sessionHours,
    sessionPre: t.chart.sessionPre,
    sessionRegular: t.chart.sessionRegular,
    sessionAfter: t.chart.sessionAfter,
    sessionOvernight: t.chart.sessionOvernight,
    sessionOvernightNote: t.chart.sessionOvernightNote,
    sessionOvernightLive: t.chart.sessionOvernightLive,
    sessionOvernightLiveNote: t.chart.sessionOvernightLiveNote,
    sessionPause: t.chart.sessionPause,
    prevCloseShort: t.chart.prevCloseShort,
    currencyGroup: t.lira.chart.currencyGroup,
    usd: t.lira.chart.usd,
    tl: t.lira.chart.tl,
    usdLong: t.lira.chart.usdLong,
    tlLong: t.lira.chart.tlLong,
    fxNote: t.lira.chart.fxNote,
    fxMonthly: t.lira.chart.fxMonthly,
    fxLinear: t.lira.chart.fxLinear,
    fxFailed: t.lira.chart.fxFailed,
  };
}
