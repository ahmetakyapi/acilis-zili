"use client";

import { barKeyIndex, canPlotVolume, chartReturnPct } from "./chart-reading";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import { SELECTION_TRANSITION } from "@/lib/motion";

import styles from "./PriceChart.module.css";
import { LoadingSurface } from "@/components/ui/LoadingState";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AreaSeries,
  HistogramSeries,
  LineType,
  BaselineSeries,
  CandlestickSeries,
  createChart,
  LastPriceAnimationMode,
  LineStyle,
  TickMarkType,
  type AutoscaleInfo,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { closeDay, windowBars } from "@/lib/chart-window";
import type { ChartResponse } from "@/app/api/chart/[symbol]/route";
import type { FxPathResponse } from "@/app/api/kur/yol/route";
import {
  etDateOf,
  formatIsoDate,
  formatLira,
  formatRate,
  fxAnchors,
  rateAt,
  type FxPath,
} from "@/lib/fx";
import type { Bar, ChartRange } from "@/lib/providers/types";
import { CHART_RANGES } from "@/lib/providers/types";
import { CaretDown, DotsThree } from "@phosphor-icons/react";

/** Telefonda (kompakt düzen) rayda kalan aralıklar; gerisi "Daha" menüsünde
    (29 Kasım 2026, Görsel Tur 9 — gerekçe denetim satırında). */
const PHONE_RANGES: readonly ChartRange[] = ["1D", "1W", "1M", "1Y", "5Y"];
import { cn, formatCompact, formatEtDateCompact, formatPercent, formatPrice } from "@/lib/utils";
import type { Locale } from "@/lib/i18n/config";
import type { ChartLabels } from "@/lib/chart-labels";
import { SESSION_BOUNDS, closeMinutesFor, etDateTimeToUtc, etParts, type MarketHoliday } from "@/lib/market-hours";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { useChartReading, usePublishLiveQuote } from "./ChartReadingContext";
import {
  clockOf,
  displayZone,
  sessionWindows,
  zoneOffsetSeconds,
  zoneTag,
} from "@/lib/session-clock";
import { EASE_BRAND } from "@/lib/motion";

/**
 * Fiyat grafiği — lightweight-charts v5.
 *
 * Midas tarzı okuma: imleç grafikte gezerken üstte sabit bir okuma satırı
 * tarih · fiyat · dönem başından değişimi gösterir; imleç yokken seçili
 * aralığın toplam getirisi ve en düşük/yüksek değerleri okunur. Alan rengi
 * günlük yöne değil, SEÇİLİ ARALIĞIN yönüne göre belirlenir.
 * Renkler DOM'daki CSS değişkenlerinden okunur; tema değişince yeniden boyanır.
 *
 * Dokunmatikte okuma tek DOKUNUŞLA açılır ve parmağı kaldırınca durur.
 * Kütüphanenin kendi davranışı "basılı tut + sürükle"ydi; parmak kalkınca
 * okuma kayboluyordu, yani telefonda bir saatin fiyatını görmek mümkün
 * değildi. İmleç konumu bu yüzden elle sürülüyor (`setCrosshairPosition`)
 * ve grafiğin dışına dokunulunca temizleniyor. Bunun bedeli: grafik artık
 * kaydırılmıyor/yakınlaştırılmıyor — sürükleme okuma demek. Aralık zaten
 * alttaki 1G/1H/1A düğmeleriyle seçiliyor, kaydırmaya ihtiyaç yok.
 */

/** Seans bölgesi künyesinin (10 px, büyük harf) karakter başına genişliği, cömert. */
const ZONE_LABEL_CHAR_PX = 8;

/** Gün içi seans bölgesi — gölge + etiket olarak çizilir. */
type SessionZone = {
  key: "pre" | "after";
  left: number;
  width: number;
  label: string;
};

type PriceChartProps = {
  compact?: boolean;
  symbol: string;
  initialRange?: ChartRange;
  locale: Locale;
  labels: ChartLabels;
  /**
   * Sayfa başlığındaki kotasyon — okuma satırı bunu yazar.
   *
   * Eğri barlardan çiziliyor ve barın son kapanışı ile anlık kotasyon
   * tanımı gereği farklı sayılar: biri son tamamlanmış dakikanın kapanışı,
   * diğeri son işlem. Ekranda yan yana duran iki fiyatın birbirini
   * tutmaması ise okuyucu için hata demek. Büyük punto ile yazılan fiyat bu
   * yüzden başlıktakiyle aynı kaynaktan geliyor.
   */
  quote?: {
    price: number | null;
    changePct: number | null;
    /** Son işlem anı (ISO) — son noktanın okumasını kotasyona bağlar. */
    tradedAt?: string | null;
  } | null;
  /**
   * Açılış aralığının barları — SUNUCUDAN.
   *
   * Bunlar olmadan zincir "HTML → JS indir → hidrasyon → fetch → çizim"
   * diye işliyordu: sayfanın en büyük görsel öğesi gereksiz bir gidiş-dönüş
   * kadar geç beliriyordu. Üstelik `/api/chart` yanıtları `no-store` ile
   * yayınlandığı için o istek hiçbir katmanda önbelleğe de girmiyor.
   * Aralık düğmeleri aynı şekilde çalışmaya devam ediyor — effect yalnızca
   * istenen aralık ilk aralıktan farklıysa ağa çıkıyor.
   */
  /**
   * O günün kapanış dakikası (ET gün içi dakika) — yarım günlerde 13:00.
   *
   * Grafiğin seans gölgeleri buna dayanıyor; sunucu `getMarketStatus`ten
   * zaten biliyor. Verilmezse normal kapanışa düşülür.
   */
  closeMinutes?: number;
  /** Borsa günü ve ertesi gün. Cuma ve tatil öncesi bir saatlik ara yoktur. */
  chartHolidays?: MarketHoliday[];
  /** null kapalı, undefined makale içindeki bağımsız çizim. */
  sessionDay?: string | null;
  /* `source` ve `stale` BİLEREK YOK. Sağlayıcı yanıtı ikisini de taşıyor ve
     bir dönem buraya kadar getiriliyordu — prop tipinde, `ChartResult`ta, ilk
     durumda ve fetch yanıtının setState'inde — ama çizimde hiçbirine
     dokunulmuyordu. Sunucu da her istekte iki alanı boşuna RSC yüküne
     yazıyordu. Damga eklemek de çözüm değil: aynı sembolün künyesi sayfa
     başlığında zaten var, grafiğin altına ikincisini koymak aynı sayıyı iki
     yerde göstermek olurdu. `/api/chart` yanıtı alanları taşımaya devam
     ediyor — orası bir uç nokta sözleşmesi. */
  initialBars?: {
    bars: Bar[];
    prevClose?: number | null;
  } | null;
  /**
   * Çizilen gün şu an işlem görüyor mu — seans (ön ve akşam dahil) açık ve
   * grafiğin günü seans günü. Sunucu `status`ten biliyor.
   */
  live?: boolean;
};

type ChartResult =
  | { key: string; phase: "error"; message: string; hint?: string }
  | {
      key: string;
      phase: "ready";
      bars: Bar[];
      prevClose: number | null;
      /** Serinin alındığı an — aralığa DÖNÜŞTE bayatlık ölçüsü (aşağıda
          canlı yoklama efekti). Kayıt yazan her yol damgayı tazeler. */
      fetchedAt: number;
    };

type HoverReading = {
  dateLabel: string;
  volume: number | null;
  price: number;
  /** Aralığın tabanına göre fark (1G'de önceki kapanış). */
  changePct: number | null;
  /** Yüzen etiketin kaptaki yeri (hisse sayfası) — noktadan hesaplanmış,
   *  kenara kıstırılmış. Nokta ekran dışındaysa null. */
  tip: { left: number; top: number } | null;
} | null;

/** Yüzen okuma etiketinin noktadan uzaklığı ve kenar payı (piksel). */
const TIP_OFFSET = 14;
const TIP_EDGE = 8;
/** Etiketin yaklaşık genişliği: bu kadar yer kalmayınca noktanın soluna geçer. */
const TIP_WIDTH = 198;
/** Eksen saatinin yarısı ("12:00", 12 punto). */
const AXIS_LABEL_HALF_PX = 18;
const TIP_HEIGHT = 58;

/** Bu sayının altındaki 1G serisi eğri birleştirilir (gerekçe seri kurulumunda). */
const SPARSE_DAY_BARS = 36;

/** Etiketin yeri: noktanın sağında, sağa sığmazsa solunda; dikeyde noktaya
 *  ortalı ve kabın içine kıstırılmış. */
function tipPlacement(
  x: number | null,
  y: number | null,
  width: number,
  height: number,
  hasVolume: boolean,
): { left: number; top: number } | null {
  if (x === null || y === null) return null;
  const left =
    x + TIP_OFFSET + TIP_WIDTH > width - TIP_EDGE
      ? Math.max(TIP_EDGE, x - TIP_OFFSET - TIP_WIDTH)
      : x + TIP_OFFSET;
  const tipHeight = TIP_HEIGHT + (hasVolume ? 20 : 0);
  const top = Math.min(
    Math.max(TIP_EDGE, y - tipHeight / 2),
    Math.max(TIP_EDGE, height - tipHeight - TIP_EDGE),
  );
  return { left, top };
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function PriceChart({
  symbol,
  initialRange = "1D",
  locale,
  labels,
  quote: quoteProp,
  closeMinutes: initialClose = SESSION_BOUNDS.regularClose,
  chartHolidays,
  sessionDay,
  initialBars,
  compact = false,
  live = false,
}: PriceChartProps) {
  /* Canlı yoklama kotasyonu da tazeliyor; gelene kadar sunucunun verdiği. */
  const [liveQuote, setLiveQuote] = useState<PriceChartProps["quote"]>(null);
  const usdQuote = liveQuote ?? quoteProp;
  const publishLiveQuote = usePublishLiveQuote();
  /* Seçim göstergelerinin `layoutId`si örneğe özgü: kabuktaki `LayoutGroup`
     sitenin tamamını sarıyor ve bir yazıda iki grafik aynı adı paylaşırsa
     gösterge bir grafikten ötekine uçardı. */
  const thumbId = useId();
  const reduced = useMotionPreference();
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  /* Son çizim hangi veri ve görünüm için oynadı — bkz. `revealPlot`. */
  const drawnRef = useRef<{ state: unknown; mode: unknown } | null>(null);
  /* Sıradaki çizim canlı yoklamadan mı geliyor — öyleyse çizim animasyonu
     oynamıyor. */
  const silentRef = useRef(false);
  const [range, setRange] = useState<ChartRange>(initialRange);
  const [mode, setMode] = useState<"area" | "candles">("area");
  /* Telefonda "Daha" menüsü (29 Kasım 2026, Görsel Tur 9; gerekçe denetim
     satırındaki "TEK SATIR" notunda). Yalnız kompakt düzende kullanılıyor. */
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  /* Seçim imi (`layoutId`) tek öğede yaşamalı: telefonda gizli aralık
     seçiliyse im "Daha" düğmesine geçiyor; gizli düğmede kalsa sıfır
     kutudan uçarak gelirdi. Sunucu ve ilk çizim geniş varsayar. */
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    if (!compact) return;
    const query = window.matchMedia("(max-width: 639px)");
    const sync = () => setPhone(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [compact]);
  const extraSelected = compact && phone && !PHONE_RANGES.includes(range);
  useEffect(() => {
    if (!moreOpen) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !moreRef.current?.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [moreOpen]);
  /* ARALIK ÖNBELLEĞİ (14 Ekim). Sonuç TEK nesneydi: 1G→1A→1G gezintisinde
     1G barları ELDEYKEN bile yeniden isteniyor ve her geçişte yükleme
     sahnesi (mürekkep zili + shimmer) çakıyordu. Sonuçlar artık
     `sembol:aralık` anahtarıyla duruyor: eldeki aralığa dönüş ağa
     çıkmadan, sahnesiz gelir. Bellek maliyeti 8 aralık × bar dizisi —
     önemsiz. Canlı yoklama aktif aralığın kaydını güncelliyor, bayat
     önbellek kalmıyor; hatalı aralık yine kaydediliyor ki bugünkü davranış
     (hata ekranı, kendiliğinden yeniden denemez) değişmesin. */
  const [results, setResults] = useState<Record<string, ChartResult>>(() =>
    initialBars && initialBars.bars.length > 0
      ? {
          [`${symbol}:${initialRange}`]: {
            key: `${symbol}:${initialRange}`,
            phase: "ready",
            bars: initialBars.bars,
            prevClose: initialBars.prevClose ?? null,
            fetchedAt: Date.now(),
          },
        }
      : {},
  );
  /* Canlı yoklama efektinin kurulumda okuduğu ayna — `results` efektin
     bağımlılığı yapılsaydı her yoklama yazımı interval'i söküp yeniden
     kurardı. Ayna efekt yoklama efektinden ÖNCE tanımlı: aynı render'da
     önce o koşar, ref taze olur. */
  const resultsRef = useRef<Record<string, ChartResult>>(results);
  useEffect(() => {
    resultsRef.current = results;
  }, [results]);
  const [hover, setHover] = useState<HoverReading>(null);
  /* HİSSE SAYFASINDA OKUMA GRAFİĞİN İÇİNDE, NOKTANIN YANINDA (24 Eylül).
     Okuma bir dönem başlığın fiyatına yazılıyordu: imleç gezerken 48
     puntoluk başlık fiyatı barın kapanışına dönüşüyordu ve "şu an kaç"
     sorusunun cevabı imleç grafikten çıkana kadar ekrandan siliniyordu —
     aynı yerde iki anlamlı sayı dönüşümlü duruyordu (sahibinin geri
     bildirimi). Başlık artık HEP canlı fiyatı yazıyor; okuma noktanın
     yanında küçük bir etiket. Grafiğin üstüne ikinci bir büyük fiyat
     satırı da açılmıyor (başlığa taşınma gerekçesi buydu).
     Bağlam yoksa (yazı içi grafik) okuma eskisi gibi kendi satırında. */
  /* Bağlam artık düz bir boolean (`createContext(false)`); `!== null`
     karşılaştırması her yerde true dönüyor ve yazı içi grafik de okumayı
     noktanın yanında basıyordu. */
  const floatingReading = useChartReading();
  const [themeTick, setThemeTick] = useState(0);
  const [zones, setZones] = useState<SessionZone[]>([]);
  const [axisHeight, setAxisHeight] = useState(0);

  const requestKey = `${symbol}:${range}`;
  const result = results[requestKey] ?? null;
  const usdState = useMemo(
    () => result ?? ({ phase: "loading" } as const),
    [result],
  );

  /* ---- TL GÖRÜNÜMÜ ----
     Grafik ve dönem getirisi liraya çevrilebiliyor: barların her biri kendi
     işlem gününün kuruyla (gerekçe ve kur yolu `lib/fx.ts` başında). Uçlar
     TCMB'nin günlük döviz alış kuru; aradaki aylar FRED ortalaması.

     1G'DE YOK. Kur günde bir bülten; gün içi grafikte lira eğrisi dolar
     eğrisinin sabit bir katı olurdu ve önceki kapanışa göre yüzde de
     dünkü kurun değişimini gizlerdi. Seçim hatırlanıyor, 1G'de dolar
     gösteriliyor ve denetim o aralıkta hiç basılmıyor. */
  const [currency, setCurrency] = useState<"usd" | "tl">("usd");
  const tlActive = currency === "tl" && range !== "1D";
  const [fxStore, setFxStore] = useState<Record<string, FxPath | "failed">>({});
  const fxSpan = useMemo(
    () =>
      usdState.phase === "ready" && usdState.bars.length > 0
        ? {
            start: closeDay(usdState.bars[0].time, range),
            end: closeDay(usdState.bars[usdState.bars.length - 1].time, range),
          }
        : null,
    [usdState, range],
  );
  const fxKey = fxSpan ? `${fxSpan.start}:${fxSpan.end}` : null;
  const fxEntry = fxKey ? fxStore[fxKey] : undefined;
  useEffect(() => {
    if (!tlActive || !fxSpan || !fxKey || fxEntry) return;
    let cancelled = false;
    fetch(`/api/kur/yol?baslangic=${fxSpan.start}&bitis=${fxSpan.end}`)
      .then((res) => res.json() as Promise<FxPathResponse>)
      .then((data) => {
        if (cancelled) return;
        setFxStore((prev) => ({ ...prev, [fxKey]: data.ok ? data.path : "failed" }));
      })
      .catch(() => {
        if (!cancelled) setFxStore((prev) => ({ ...prev, [fxKey]: "failed" }));
      });
    return () => {
      cancelled = true;
    };
  }, [tlActive, fxSpan, fxKey, fxEntry]);
  const fxPath = fxEntry && fxEntry !== "failed" ? fxEntry : null;
  const fxFailed = tlActive && fxEntry === "failed";
  const fxAnchorList = useMemo(() => (fxPath ? fxAnchors(fxPath) : null), [fxPath]);
  const inLira = tlActive && fxAnchorList !== null;

  /* Çizim, dönem özeti ve okuma satırı `state`i okuyor; çeviri burada,
     tek yerde. Kur beklenirken yükleme gösteriliyor — dolar eğrisini lira
     etiketiyle bir an bile çizmemek için. */
  const state = useMemo(() => {
    if (!tlActive || usdState.phase !== "ready" || fxFailed) return usdState;
    if (!fxAnchorList) return { phase: "loading" } as const;
    const bars = usdState.bars.map((bar) => {
      const rate = rateAt(fxAnchorList, closeDay(bar.time, range)) ?? 0;
      return {
        ...bar,
        open: bar.open * rate,
        high: bar.high * rate,
        low: bar.low * rate,
        close: bar.close * rate,
      };
    });
    return { ...usdState, bars, prevClose: null };
  }, [tlActive, usdState, fxFailed, fxAnchorList, range]);

  /* DOKUNULAN OKUMA ARALIKLA BİRLİKTE TEMİZLENİYOR.
     Dokunmatikte okuma tek dokunuşla açılıyor ve grafiğin dışına
     dokunulana kadar EKRANDA KALIYOR (gerekçesi bileşen başında). Ama
     aralık düğmeleri grafiğin dışında değil: okuyucu bir noktaya dokunup
     sonra 1G'den 1A'ya geçtiğinde okuma satırı hâlâ o eski noktayı
     gösteriyor, yani yeni aralığın getirisi ekranda hiç görünmüyordu —
     üstelik gösterilen sayı artık var olmayan bir barın okumasıydı.
     Aralık değişimi okumayı bitirir; grafiğin kendisi zaten yeniden
     kuruluyor ve imleç orada temizleniyor. */
  /* Gösterim türü veya kur değiştiğinde de eski balonu sil.
     Dolar okuması TL simgesiyle bir kare bile görünmemeli. */
  const readingKey = `${symbol}:${range}:${mode}:${inLira}`;
  const [hoverKey, setHoverKey] = useState(readingKey);
  if (hoverKey !== readingKey) {
    setHoverKey(readingKey);
    if (hover !== null) setHover(null);
  }

  /* Başlıktaki kotasyon da aynı kurla: son noktanın okuması ve dönem
     getirisinin ucu kotasyondan geliyor (gerekçe `quote` prop'unda). */
  const quote = useMemo(() => {
    if (!inLira || !usdQuote || typeof usdQuote.price !== "number" || !fxPath) return usdQuote;
    return { ...usdQuote, price: usdQuote.price * fxPath.end.rate };
  }, [inLira, usdQuote, fxPath]);
  const money = (value: number) =>
    inLira ? formatLira(value, locale) : formatPrice(value, locale, { currency: true });
  /* Dönem bandı dolarda simgesiz (sayfanın her yerinde dolar varsayılan);
     lirada simgeli — yoksa "En Düşük 9.946,42" hangi para birimi olduğunu
     söylemiyordu (ölçüldü: NVDA 1A, TL görünümü). */
  const bandPrice = (value: number) =>
    inLira ? formatLira(value, locale) : formatPrice(value, locale);

  // Dönem istatistikleri — başlık satırı ve renk kararı bunlardan gelir.
  // 1G'de baz, TradingView/Midas konvansiyonuyla ÖNCEKİ SEANSIN KAPANIŞIDIR:
  // açılış boşluğu (gap) yüzdeye dahildir. Diğer aralıklarda baz dönem başıdır.
  const period = useMemo(() => {
    if (state.phase !== "ready" || state.bars.length === 0) return null;
    const bars = state.bars;
    const first = bars[0];
    const last = bars[bars.length - 1];
    /* Seri tabandan başlıyor (`windowBars`): ilk nokta dönem başındaki son
       kapanış. Dönemden kısa seride tarih aralığı yazılır, aralığın adı değil. */
    const { full } = windowBars(bars, range);
    const baseline = range === "1D" ? state.prevClose : first.close;
    const changePct = chartReturnPct(last.close, baseline);
    let high = -Infinity;
    let low = Infinity;
    /* Taban barının tepesi ve dibi dönemden önceki seansın; banda girmez. */
    for (const bar of range !== "1D" && full && bars.length > 1 ? bars.slice(1) : bars) {
      if (bar.high > high) high = bar.high;
      if (bar.low < low) low = bar.low;
    }
    return { first, last, full, baseline, changePct, high, low, hasVolume: canPlotVolume(range, bars) };
  }, [state, range]);

  const periodTone: "up" | "down" | "flat" = period?.changePct == null
    ? "flat"
    : period.changePct > 0
      ? "up"
      : period.changePct < 0
        ? "down"
        : "flat";

  // Tema değişimini izle → grafiği yeniden boya
  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((t) => t + 1));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  // Veri çek — setState yalnızca ağ callback'lerinde çağrılır.
  useEffect(() => {
    let cancelled = false;
    const key = `${symbol}:${range}`;

    /* ELDEKİ ARALIK İÇİN AĞA ÇIKILMIYOR. Açılış aralığının barları
       sunucudan geliyor (`initialBars`) ve önbellek onlarla başlıyor;
       koşulsuz bir fetch aynı veriyi ikinci kez istemek olurdu. Daha önce
       gezilen HER aralık da burada tutuluyor (yukarıdaki "ARALIK
       ÖNBELLEĞİ" kararı): 1A'dan 1G'ye dönüş ağa çıkmaz.

       `result` bağımlılık listesinde ve bu bir döngü kurmuyor: fetch bittiğinde
       setResults aynı anahtarı yazıyor, effect bir kez daha koşup buradan
       dönüyor. Yeni bir aralığa geçildiğinde kayıt yok ve istek gidiyor. */
    if (result) return;

    const commit = (value: ChartResult) =>
      setResults((current) => ({ ...current, [key]: value }));
    fetch(`/api/chart/${symbol}?range=${range}`)
      .then((res) => res.json() as Promise<ChartResponse>)
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) {
          commit({ key, phase: "error", message: labels.failed, hint: labels.failedHint });
          return;
        }
        if (data.bars.length === 0) {
          commit({ key, phase: "error", message: labels.noData });
          return;
        }
        commit({
          key,
          phase: "ready",
          bars: data.bars,
          prevClose: data.prevClose ?? null,
          fetchedAt: Date.now(),
        });
      })
      .catch(() => {
        if (!cancelled) commit({ key, phase: "error", message: labels.failed, hint: labels.failedHint });
      });

    return () => {
      cancelled = true;
    };
  }, [symbol, range, result, labels.failed, labels.failedHint, labels.noData]);

  /* CANLI YOKLAMA (3 Ekim). Grafik sayfa açıldığı andaki seriyi çizip
     orada kalıyordu; seans içinde açık bırakılan bir sekmede eğri ve başlık
     fiyatı dakikalarca eskiyordu. Çizilen gün bugünün seansıysa (`live`) ve
     aralık gün içiyse dakikada bir aynı aralık yeniden isteniyor; sunucu
     tazelik kontrolünü ve gerçek zamanlı kuyruğu kendisi uyguluyor
     (`getChartBars`). Sekme arka plandayken istek gitmiyor, öne gelince
     hemen bir tane. */
  useEffect(() => {
    // İlk yeni barın gelmediği 04.00 ET'de eski eğriye canlı imini koyma.
    // Yine de açık seansın ilk barını aynı yoklama döngüsünden bekle.
    if ((!live && !sessionDay) || (range !== "1D" && range !== "1W")) return;
    const key = `${symbol}:${range}`;
    let cancelled = false;
    let stopped = false;
    let last = Date.now();
    const pull = () => {
      if (stopped) return;
      last = Date.now();
      fetch(`/api/chart/${symbol}?range=${range}`, { cache: "no-store" })
        .then((res) => res.json() as Promise<ChartResponse>)
        .then((data) => {
          if (cancelled || !data.ok || data.bars.length === 0) return;
          const day = etDateOf(data.bars[data.bars.length - 1].time);
          if (sessionDay && day !== sessionDay) return;
          /* Seans kapandıysa bu son yoklama: veriyi alıp duruyor. */
          if (data.live === false) {
            stopped = true;
            window.clearInterval(timer);
          }
          silentRef.current = true;
          setResults((current) => {
            const existing = current[key];
            if (!existing) return current;
            const sameDay = existing.phase === "ready" && existing.bars.length > 0 &&
              etDateOf(existing.bars[existing.bars.length - 1].time) === day;
            // Bir önceki günün tabanı yeni güne sızmasın. Yanıtta fiyat var
            // fakat referans yoksa başlık da grafik de yüzdeyi boş bırakır.
            const prevClose = data.prevClose ?? (!data.quote && sameDay ? existing.prevClose : null);
            return {
              ...current,
              [key]: { key, phase: "ready", bars: data.bars, prevClose, fetchedAt: Date.now() },
            };
          });
          if (data.quote && data.live !== false) {
            setLiveQuote(data.quote);
            /* Başlık da aynı yanıttan tazeleniyor (ChartReadingContext). */
            publishLiveQuote({ ...data.quote, prevClose: data.prevClose ?? null });
          }
        })
        .catch(() => {});
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") pull();
    }, LIVE_POLL_MS);
    /* ARALIĞA DÖNÜŞTE BAYAT SERİ BEKLETİLMEZ (15 Ekim taraması). Önbellek
       kaydı varken veri efekti hiç fetch atmıyor ve ilk yoklama bir sonraki
       tikte: 1G → 1Y → beş dakika → 1G dönüşünde beş dakikalık barlar 60
       saniyeye kadar ekranda kalıyordu. Kayıt yoklama aralığından eskiyse
       bir kez hemen çekilir; İLK montajda kayıt az önce damgalandığı için
       (`fetchedAt`) bu yol koşmaz — sunucudan gelen seri çiftlenmez. */
    if (resultsRef.current?.[key]?.phase === "ready") {
      const at = (resultsRef.current[key] as { fetchedAt?: number }).fetchedAt ?? 0;
      if (Date.now() - at > LIVE_POLL_MS && document.visibilityState === "visible") pull();
    }
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - last > LIVE_POLL_MS) pull();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [live, range, symbol, sessionDay, publishLiveQuote]);

  const chartDay = range === "1D" && period ? etDateOf(period.last.time) : null;
  const closeMinutes = chartDay && chartHolidays ? closeMinutesFor(chartDay, chartHolidays) : initialClose;

  const intraday = range === "1D" || range === "1W";

  // Grafiği kur / güncelle
  useEffect(() => {
    const container = containerRef.current;
    if (!container || state.phase !== "ready" || !period) return;

    const zone = displayZone(locale);
    const bars = shiftBarsToZone(state.bars, zone);
    const baseline = period.baseline;

    const up = cssVar("--up");
    const down = cssVar("--down");
    // Fiyat serisi yön rengini taşır; dönem getirisi tam %0 ise gri kalır —
    // yeşil/kırmızı burada yalnızca gerçekten yön varken konuşur.
    const flat = cssVar("--flat");
    const line =
      periodTone === "up" ? up : periodTone === "down" ? down : flat;
    const text = cssVar("--text-muted");
    const grid = cssVar("--chart-grid");
    // Saydam yüzey tonundan çizgi görünür. İmleç halkası iki temada da
    // opak panel zeminiyle çizgiyi keser.
    const markerBorder = cssVar("--premium-surface");

    const intlLocale = locale === "tr" ? "tr-TR" : "en-US";
    /* Eksen biçimlendiricileri — barlar gösterim dilimine kaydırıldığı için
       ikisi de UTC okur. */
    const eksenSaati = new Intl.DateTimeFormat(intlLocale, {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const eksenGunu = new Intl.DateTimeFormat(intlLocale, {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    });
    const dateFormatter = new Intl.DateTimeFormat(intlLocale, {
      timeZone: "UTC", // barlar zaten gösterim dilimine kaydırıldı
      day: "numeric",
      month: intraday ? "long" : "short",
      year: intraday ? undefined : "numeric",
      hour: intraday ? "2-digit" : undefined,
      minute: intraday ? "2-digit" : undefined,
      hour12: false,
    });

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: text,
        /* EKSEN SAYFANIN YAZISIYLA. "IBM Plex Mono" yazıyordu ama o aile
           hiçbir yerde yüklenmiyor (globals.css: "Mono kalktı") ve eksen
           tarayıcının varsayılan eş aralıklı yazısına düşüyordu — sitede
           başka hiçbir sayının yazısı değil. Aile gövdeden okunuyor:
           next/font'un ürettiği adı elle yazmak bir sonraki sürümde
           kırılırdı. */
        fontFamily: getComputedStyle(document.body).fontFamily,
        fontSize: 12,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: "transparent" },
        /* AZ VE SESSİZ IZGARA (1 Ocak 2027, sahibinin sözü: "çok karışık
           duruyor"). Çizgi aralığı açıldı (`tickMarkDensity`) ve çizgiler
           noktalı: göz eğriyi izliyor, tabloyu değil. */
        horzLines: { color: grid, style: LineStyle.Dotted },
      },
      /* KÖŞE ETİKETİ YALNIZCA TAMAMI SIĞARSA (30 Eylül, sahibinin ekran
         görüntüsü). Yuvarlak bir tik çizim alanının alt kenarına denk
         geldiğinde ("1.064,00") etiketin yarısı zaman ekseninin altında
         kalıyor, kesik bir sayı gibi okunuyordu. Kütüphanenin kendi ayarı:
         üst ve alt köşedeki etiket ancak bütünüyle görünüyorsa basılıyor;
         ızgara çizgisi yerinde. */
      rightPriceScale: {
        borderVisible: false,
        entireTextOnly: true,
        tickMarkDensity: 4,
        // Hacim ayrı eksende, en yüksek sütun alt %14. Fiyatla kesişmez.
        ...(period.hasVolume ? { scaleMargins: { top: 0.12, bottom: 0.19 } } : {}),
      },
      timeScale: {
        // Preserve the selected time window on responsive layout changes.
        // At 1440 → 390px the latest session bars previously left the viewport.
        lockVisibleTimeRangeOnResize: true,
        // A full extended session can contain ~960 minute bars. The default
        // 0.5px floor needs 480px and clips the session on a 254px mobile plot.
        minBarSpacing: 0.1,
        borderVisible: false,
        timeVisible: intraday,
        secondsVisible: false,
        /* KENARLAR VERİYE SABİT. Kütüphane varsayılanında serinin iki ucunda
           boşluk bırakıyor ve eksen ilk tick'i o boşluktan sonra atıyordu:
           gün içi veri 11:00'de başlayıp 02:55'te bittiği hâlde eksen
           "12:00 … 02:00" okunuyordu. Altındaki seans cetveli ise günü
           "11:00–03:00" diye tarif ediyor — aynı ekranda iki farklı pencere.
           Uçlar sabitlenince seri kabın iki kenarına dayanıyor ve eksen
           gerçek pencereyi gösteriyor. */
        fixLeftEdge: intraday,
        fixRightEdge: intraday,
        /* GÜN SINIRI ETİKETİ. Kütüphanenin varsayılanı, bir işaret yeni bir
           güne geçtiğinde çıplak ayın gününü basıyor: eksende "21:00" ile
           "02:00" arasında tek başına bir "22" duruyordu ve o sayı ne saat
           ne yüzde ne fiyat — hiçbir komşusuyla aynı dilde değil.
           Gün sınırı gerçek ve gösterilmeli: TR'de gün içi grafik 11:00'de
           açılıp ertesi sabah 03:00'te bitiyor, yani eksenin ortasında
           takvim günü değişiyor. Ama sayının kendisi değil, TARİH yazılmalı.
           Saat işaretleri de aynı elden geçiyor ki iki biçim aynı yerelden
           gelsin.
           `null` dönmek kütüphanenin kendi biçimlendiricisine düşmek demek —
           gün üstü aralıklarda (1A, 3A, 1Y…) varsayılan davranış korunuyor. */
        tickMarkFormatter: (time: Time, tickMarkType: TickMarkType) => {
          if (!intraday || typeof time !== "number") return null;
          const at = new Date(time * 1000);
          /* KENARDA KESİK SAAT YOK (1 Ocak 2027). Telefonda ilk saat çizimin
             sol kenarına 10 piksel kala düşüyor ve "12:00" yerine "2:00"
             okunuyordu. Etiketin yarısı (18) sığmıyorsa o saat yazılmaz. */
          const x = chart.timeScale().timeToCoordinate(time);
          if (x !== null && (x < AXIS_LABEL_HALF_PX || x > chart.timeScale().width() - AXIS_LABEL_HALF_PX)) return "";
          return tickMarkType === TickMarkType.Time ||
            tickMarkType === TickMarkType.TimeWithSeconds
            ? eksenSaati.format(at)
            : eksenGunu.format(at);
        },
      },
      /* İmleç arayüz kromudur, yön göstergesi değil: çizgi ve tarih etiketi
         accent maviyle çizilir. Eskiden etiket serinin yön rengini (yeşil/
         kırmızı) alıyordu ve grafiğin üstünde bağımsız bir "yeşil kutu" gibi
         duruyordu — sitenin geri kalanında o renk yalnızca yön söylüyor. */
      crosshair: {
        vertLine: {
          color: cssVar("--primary-faint"),
          width: 1,
          style: 0,
          labelBackgroundColor: cssVar("--primary"),
        },
        horzLine: { visible: false, labelVisible: false },
      },
      localization: {
        locale: intlLocale,
        priceFormatter: (price: number) =>
          new Intl.NumberFormat(intlLocale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(price),
      },
      // Sürükleme okuma yapıyor: kaydırma ve yakınlaştırma tümüyle kapalı.
      handleScroll: {
        mouseWheel: false,
        pressedMouseMove: false,
        horzTouchDrag: false,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: false,
        mouseWheel: false,
        pinch: false,
        axisDoubleClickReset: false,
      },
    });
    chartRef.current = chart;

    /* `lastValueVisible: false` — EKSENDEKİ ROZET DE KAPALI, çizgi kadar.
       Yukarıdaki `quote` künyesi "ekranda yan yana duran iki fiyatın
       birbirini tutmaması okuyucu için hata demek" diyor ve büyük punto
       düzeltilmişti (`shownPrice` kotasyondan geliyor). Ama kütüphanenin
       fiyat eksenine bastığı SON DEĞER ROZETİ ayrı bir ayar ve varsayılanı
       açık: o rozet seri verisinden, yani son BARIN KAPANIŞINDAN besleniyor.
       Sonuç ekranda görüldü — başlık 324,79 yazarken rozet 325,12 diyordu,
       aralarında birkaç santim var. `priceLineVisible` yalnızca yatay
       kesikli çizgiyi kapatıyor, rozeti değil; ikisi ayrı ayrı verilmeli.

       Mum dalında İKİSİ DE eksikti, yani orada hem çizgi hem rozet
       çıkıyordu. Aynı sayı zaten sayfa başlığında ve grafiğin üstünde
       yazılı; eksene üçüncü bir kopyasını basmanın okuyucuya kattığı şey
       yok, tutarsızlık riski ise net.

       "AMA ROZETTEKİ DAHA GÜNCEL DEĞİL Mİ, ONU ÜSTE YAZSAK?" — hayır, tam
       tersi. Ölçüldü:
         · Üstteki fiyat `latestTrade.p`, yani SON İŞLEM
           (`lib/providers/alpaca.ts` — snapshot okuması).
         · Rozet son TAMAMLANMIŞ dakika barının kapanışı; bar kapanmadan
           değer üretmediği için tanımı gereği geriden gelir.
         · Önbellek de aynı yöne çalışıyor: seans içinde kotasyon 15 sn,
           1G barları 300 sn (`lib/market-hours.ts` · quoteTtlSeconds /
           candleTtlSeconds). İkisi de aynı Alpaca beslemesinden ve aynı
           SIP gecikmesiyle geliyor; birbirlerine göre üstteki önde.
       Belirtisi de buydu: rozet iki ayrı çekimde bir kez üstte bir kez
       altta çıkıyordu. Sistematik olarak ileri olsa hep aynı yöne saparadı;
       iki yöne birden sapmak geriden gelen bir okumanın imzası.
       Rozeti üste yazmak, ESKİ veriyi en büyük puntoya koymak olurdu —
       CLAUDE.md "Veri dürüstlüğü" § 2 tam olarak bunu yasaklıyor.

       1G DIŞINDAKİ ARALIKLARDA DAHA DA KÖTÜ: orada bar günlük, yani rozet
       günlük kapanış gösterir ve canlı fiyattan iyice uzaklaşır. Üstelik
       aralık düğmesi `/api/chart`ten yeni bar çekerken kotasyonu
       tazelemiyor, yani o dar durumda iki sayının kaynağı da zaman damgası
       da ayrışıyor. Rozetin gitmesi orada en çok işe yarıyor. */
    let series: ISeriesApi<SeriesType>;
    /* 1G ÖNCEKİ KAPANIŞIN ETRAFINDA ÇİZİLİYOR (24 Eylül). Alan tek renkti ve
       rengini günün NET yönünden alıyordu: gün içinde önceki kapanışın
       üstüne çıkıp altına inen bir hisse baştan sona kırmızı ya da yeşil
       boyanıyordu, oysa başlıktaki rozet her an kapanışa göre yön söylüyor.
       Taban çizgili seri aynı soruyu her noktada soruyor: üstü yeşil, altı
       kırmızı. Kesikli çizgi o tabanın kendisi, ekseninde de sayısı yazılı
       — başlıktaki "Önceki Kapanış" ile aynı kotasyondan (`prevClose`).
       Ölçek her zaman o çizgiyi kapsıyor: açılış öncesinde fiyat kapanışın
       çok üstünde dursa bile karşılaştırılan sayı ekranda.
       Öteki aralıklarda taban dönem başı ve sabit bir çizgi anlam
       taşımıyor; orada alan serisi kalıyor. */
    const prevClose = range === "1D" ? state.prevClose : null;
    /* SERİNİN UCU ATIYOR — YALNIZCA CANLIYKEN (26 Eylül). Kütüphanenin son
       fiyat animasyonu serinin son noktasında nabız gibi atan bir halka
       çiziyor: "fiyat şu an burada ve hâlâ oynuyor". Bu bir iddia, o yüzden
       ancak doğruysa açılıyor: seans açık, çizilen gün seans günü ve
       aralık 1G. Kapalı piyasada ya da dönemsel aralıkta atan bir nokta
       olmayan bir canlılığı gösterirdi (Veri dürüstlüğü). Hareketi
       azaltan okuyucuya hiç açılmıyor. Sayı basmıyor; eksen rozeti ve
       fiyat çizgisi kapalı kalıyor (aşağıdaki not). */
    const pulse =
      live && range === "1D" && !reduced
        ? LastPriceAnimationMode.Continuous
        : LastPriceAnimationMode.Disabled;
    if (mode === "area" && prevClose !== null && prevClose > 0) {
      series = chart.addSeries(BaselineSeries, {
        baseValue: { type: "price", price: prevClose },
        topLineColor: up,
        topFillColor1: lineToRgba(up, 0.2),
        topFillColor2: lineToRgba(up, 0),
        bottomLineColor: down,
        bottomFillColor1: lineToRgba(down, 0),
        bottomFillColor2: lineToRgba(down, 0.2),
        lineWidth: 2,
        /* AZ NOKTALI GÜN YUMUŞAK ÇİZİLİR (10 Kasım 2026). Açılış öncesinde
           1G serisi 8–10 beş dakikalık bardan oluşuyor; düz parçalarla
           birleştirilince çizgi köşeli, "kırık cetvel" gibi duruyordu
           (canlı NVDA, 12:40 TR, dokuz on nokta). Seyrek seride eğri birleştirme:
           çizgi yine her barın kapanışından GEÇİYOR, yalnız aradaki yol
           yuvarlanıyor. Seans dolunca (bar sayısı eşiği aşınca) düz
           birleştirmeye döner — sık seride eğri fark edilmez, maliyeti olur. */
        lineType: bars.length <= SPARSE_DAY_BARS ? LineType.Curved : LineType.Simple,
        priceLineVisible: false,
        lastValueVisible: false,
        lastPriceAnimation: pulse,
        crosshairMarkerRadius: 5,
        crosshairMarkerBorderColor: markerBorder,
        autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => {
          const info = original();
          if (!info?.priceRange) return info;
          return {
            ...info,
            priceRange: {
              minValue: Math.min(info.priceRange.minValue, prevClose),
              maxValue: Math.max(info.priceRange.maxValue, prevClose),
            },
          };
        },
      });
      /* ÖNCEKİ KAPANIŞ ÇİZGİSİ YOK (26 Eylül, sahibinin kararı). Çizgi,
         eksen etiketi ve okuma satırındaki künye önce koyu kutu, sonra
         soluk hap olarak denendi; ikisi de eksendeki fiyatların üstüne
         biniyor ve grafiği kalabalıklaştırıyordu. Önceki kapanış yine
         çizimin İÇİNDE: taban çizgili seri onun üstünü yeşil, altını
         kırmızı boyuyor — sayı başlıktaki değişimde zaten yazılı. */
      series.setData(
        bars.map((bar) => ({
          time: bar.time as UTCTimestamp,
          value: bar.close,
        })),
      );
    } else if (mode === "area") {
      series = chart.addSeries(AreaSeries, {
        lineColor: line,
        lineWidth: 2,
        topColor: lineToRgba(line, 0.2),
        bottomColor: lineToRgba(line, 0),
        priceLineVisible: false,
        lastValueVisible: false,
        lastPriceAnimation: pulse,
        crosshairMarkerRadius: 5,
        crosshairMarkerBorderColor: markerBorder,
        crosshairMarkerBackgroundColor: line,
      });
      series.setData(
        bars.map((bar) => ({
          time: bar.time as UTCTimestamp,
          value: bar.close,
        })),
      );
    } else {
      series = chart.addSeries(CandlestickSeries, {
        upColor: up,
        downColor: down,
        wickUpColor: up,
        wickDownColor: down,
        borderVisible: false,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      series.setData(
        bars.map((bar) => ({
          time: bar.time as UTCTimestamp,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
        })),
      );
    }

    /* Fiyatı destekleyen hacim, yeni istek veya ikinci çizim olmadan
       aynı zaman ölçeğinde. Hacmin kendisi yön taşımaz. 1G ve 1H istisnası
       chart-reading.ts içinde, IEX ile konsolide hacim karşılaştırılamaz. */
    if (period.hasVolume) {
      const volumes = chart.addSeries(HistogramSeries, {
        priceScaleId: "volume",
        color: lineToRgba(text, 0.46),
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat: { type: "volume" },
      });
      volumes.priceScale().applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } });
      volumes.setData(bars.map((bar) => ({ time: bar.time as UTCTimestamp, value: bar.volume })));
    }

    // İmleç okuması — Midas tarzı: tarih · fiyat · dönem başından değişim.
    const byTime = new Map(bars.map((bar, index) => [bar.time, index]));

    /* SON NOKTANIN OKUMASI BAŞLIKTAKİ FİYATTIR.
       Okuma satırının BÜYÜK fiyatı imleç gezmezken zaten kotasyondan geliyor
       (gerekçesi `quote` prop'unun üzerinde: "ekranda yan yana duran iki
       fiyatın birbirini tutmaması okuyucu için hata demek"). İmleç son
       noktaya gelince o kural düşüyordu: orada bar kapanışı yazılıyor ve
       başlıktaki fiyatın yüz piksel altında, aynı puntoda, BAŞKA bir sayı
       duruyordu. Bildirilen hâlinde fark yüzde 1,3 idi — SNDK'da başlık
       1.689,93 $, son noktanın okuması 1.711,24 $.

       Kural yalnızca 1G'nin SON noktasında geçerli: orası "şu an" demek ve
       şu anın sayfada tek bir sayısı var. Geçmiş noktalarda barın kendi
       kapanışı okunuyor, çünkü orada soru "o an ne idi".

       KOTASYON BARDAN ESKİYSE KURAL UYGULANMIYOR. Kotasyonun kendi işlem anı
       son barın zamanından geride kalabiliyor (sağlayıcı yanıtı önbellekten
       geldiğinde); o hâlde en güncel veri barın kendisidir ve onu başlıktaki
       eski sayıyla değiştirmek bilgiyi geri götürmek olurdu. Sağlayıcı
       katmanı bu durumu ayrıca yakalıyor (`packCurrent`), burası son çare.
       Karşılaştırma HAM zaman damgalarıyla: `bars` gösterim dilimine
       kaydırılmış, `state.bars` kaydırılmamış — ikisi aynı sırada. */
    const sonBarZamani = bars.length > 0 ? bars[bars.length - 1].time : null;
    const sonBarHamZamani =
      state.bars.length > 0 ? state.bars[state.bars.length - 1].time : null;
    const kotasyonAni = quote?.tradedAt
      ? Math.floor(new Date(quote.tradedAt).getTime() / 1000)
      : null;
    const kotasyonSonNoktada =
      range === "1D" &&
      typeof quote?.price === "number" &&
      kotasyonAni !== null &&
      Number.isFinite(kotasyonAni) &&
      sonBarHamZamani !== null &&
      kotasyonAni >= sonBarHamZamani &&
      // İlk seans barı gelmeden bugünkü kotasyonu dünkü grafiğe bağlama.
      etDateOf(kotasyonAni) === etDateOf(sonBarHamZamani);

    const okuma = (bar: Bar): HoverReading => {
      const price =
        kotasyonSonNoktada && bar.time === sonBarZamani
          ? (quote!.price as number)
          : bar.close;
      return {
        dateLabel: dateFormatter.format(new Date(bar.time * 1000)),
        volume: period.hasVolume ? bar.volume : null,
        price,
        changePct: chartReturnPct(price, baseline),
        tip: tipPlacement(
          chart.timeScale().timeToCoordinate(bar.time as UTCTimestamp),
          series.priceToCoordinate(price),
          container.clientWidth,
          container.clientHeight,
          period.hasVolume,
        ),
      };
    };
    // `param.point` kontrol EDİLMİYOR: imleç elle sürüldüğünde (dokunmatik
    // okuma) o alan gelmeyebiliyor, oysa okunacak bar `time` ile belli.
    let keyboardIndex: number | null = null;
    const onCrosshair = (param: MouseEventParams) => {
      /* Dokunuş henüz niyetini belli etmediyse ya da bir kaydırmaya
         dönüştüyse kütüphanenin kendi imleci okuma AÇMIYOR (gerekçe
         aşağıda, `touchIntent`). */
      if (touchIntent === "pending" || touchIntent === "scroll") return;
      const index = param.time == null ? undefined : byTime.get(param.time as number);
      keyboardIndex = index ?? null;
      setHover(index === undefined ? null : okuma(bars[index]));
    };
    chart.subscribeCrosshairMove(onCrosshair);

    /* Dokunuşla okuma — imleci x koordinatına en yakın bara oturtur.
       Okumayı `onCrosshair` üstleniyor: `setCrosshairPosition` da aynı
       aboneliği tetikliyor, ikinci bir durum yolu açmaya gerek yok. */
    const readAtClientX = (clientX: number) => {
      if (bars.length === 0) return;
      const rect = container.getBoundingClientRect();
      const logical = chart
        .timeScale()
        .coordinateToLogical(clientX - rect.left);
      if (logical === null) return;
      const index = Math.min(
        bars.length - 1,
        Math.max(0, Math.round(logical)),
      );
      readIndex(index);
    };

    const readIndex = (index: number) => {
      keyboardIndex = index;
      const bar = bars[index];

      /* Okuma DOĞRUDAN yazılıyor, imleç aboneliğinin dönmesi beklenmiyor.
         Telefonda parmağın altındaki fiyat bazen geç yansıyordu: değeri
         yalnızca `subscribeCrosshairMove` besliyordu ve o geri çağrı,
         kütüphane imleci kendi içinde işledikten SONRA — bazen bir sonraki
         karede — geliyordu. Okunacak bar burada zaten belli; state'i beklemek
         için bir sebep yok. Abonelik yine duruyor (fare, klavye, temizleme). */
      setHover(okuma(bar));
      chart.setCrosshairPosition(bar.close, bar.time as UTCTimestamp, series);
    };

    let pressed = false;
    let readRaf = 0;
    /* DOKUNUŞ NİYETİNİ BELLİ EDENE KADAR OKUMA YOK (30 Eylül).
       Okuma her `pointerdown`da açılıyordu; telefonda sayfayı kaydıran
       parmak grafiğin üstünden geçerken de önce ona değiyor. Tarayıcı
       kaydırmayı devralıp `pointercancel` gönderdiğinde okuma açık
       kalıyor ve sayfanın geri kalanında balon grafiğin ortasında asılı
       duruyordu (sahibinin bildirimi, ekran görüntüsüyle).
       Dokunmatikte artık üç yol var:
         - tek dokunuş (eşiğin içinde kalkan parmak) → okuma açılıyor,
         - yatay sürükleme → okuma parmağı izliyor (eski davranış),
         - dikey hareket ya da `pointercancel` → kaydırma: okuma açılmıyor,
           açıksa kapanıyor.
       Fare değişmedi: üzerine gelme ve basılı sürükleme aynen okuyor. */
    let touchIntent: "pending" | "scrub" | "scroll" | null = null;
    let touchStart = { x: 0, y: 0 };
    const INTENT_SLOP = 8;
    const clearReading = () => {
      keyboardIndex = null;
      cancelAnimationFrame(readRaf);
      chart.clearCrosshairPosition();
      setHover(null);
    };

    /* TUZAK: `setCrosshairPosition` çağrısı, grafiğin AYNI olayı kendi
       içinde işlemesinden önce koşuyor. Kütüphane pointerdown'ı işlerken
       imleci kendi hesabına göre yeniden kuruyor ve elle koyduğumuz konumu
       siliyordu — sonuç: tek dokunuşta alttaki tarih beliriyor ama grafik
       üstündeki fiyat işareti yerinde kalıyor, ancak basılı tutup
       kıpırdatınca (yeni pointermove olayları) düzeliyordu.

       Çözüm, okumayı bir sonraki kareye ERTELEYİP tekrar uygulamak: ilk
       çağrı anında tepki verir, rAF'taki ikinci çağrı kütüphanenin kendi
       işlemesinden sonra son sözü söyler. Basılı tutma davranışı
       değişmiyor, pointermove yolu aynen duruyor. */
    const readSticky = (clientX: number) => {
      readAtClientX(clientX);
      cancelAnimationFrame(readRaf);
      readRaf = requestAnimationFrame(() => readAtClientX(clientX));
    };

    const onPointerDown = (event: PointerEvent) => {
      pressed = true;
      if (event.pointerType === "mouse") {
        touchIntent = null;
        readSticky(event.clientX);
        return;
      }
      touchIntent = "pending";
      touchStart = { x: event.clientX, y: event.clientY };
    };
    const onPointerMove = (event: PointerEvent) => {
      // Fare geldiyse yarım kalmış bir dokunuş niyeti üzerine gelmeyi kilitlemesin.
      if (event.pointerType === "mouse" && touchIntent !== null) touchIntent = null;
      if (!pressed) return;
      if (event.pointerType === "mouse" || touchIntent === "scrub") {
        readAtClientX(event.clientX);
        return;
      }
      if (touchIntent !== "pending") return;
      const dx = Math.abs(event.clientX - touchStart.x);
      const dy = Math.abs(event.clientY - touchStart.y);
      if (dy > INTENT_SLOP && dy >= dx) {
        touchIntent = "scroll";
        clearReading();
      } else if (dx > INTENT_SLOP) {
        touchIntent = "scrub";
        readSticky(event.clientX);
      }
    };
    const onPointerRelease = (event: PointerEvent) => {
      pressed = false;
      /* Tarayıcı hareketi kaydırma olarak devraldı: okuma kapanıyor.
         Kütüphane imleci aynı olayda yeniden kurabildiği için temizlik bir
         sonraki karede de tekrarlanıyor (`readSticky` ile aynı tuzak). */
      if (event.type === "pointercancel" && touchIntent !== "scrub" && event.pointerType !== "mouse") {
        clearReading();
        requestAnimationFrame(clearReading);
      }
      /* TEK DOKUNUŞ BURADA TANINIYOR, `click`te değil: kütüphane
         `touchend`de `preventDefault` çağırıyor ve dokunmatikte `click` hiç
         gelmiyor (ölçüldü: yalnızca pointerdown + pointerup). Parmak eşiğin
         içinde kalıp kalktıysa bu bir dokunuş — okuma açılıyor. */
      if (event.type === "pointerup" && touchIntent === "pending") {
        touchIntent = null;
        readSticky(event.clientX);
        return;
      }
      touchIntent = null;
    };
    /* Fare tarafında bazı tarayıcılar pointerdown'ı grafiğin kendi tıklama
       işleyicisinden SONRA teslim ediyor; click tek dokunuşu ikinci kez
       sabitliyor. Aynı bara ikinci kez yazmak zararsız. */
    const onClick = (event: MouseEvent) => {
      touchIntent = null;
      readSticky(event.clientX);
    };
    // Grafiğin dışına dokunulunca okuma kapanır, dönem özetine dönülür.
    const onOutsidePointerDown = (event: PointerEvent) => {
      if (container.contains(event.target as Node)) return;
      clearReading();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const next = barKeyIndex(event.key, keyboardIndex, bars.length, event.shiftKey);
      if (next === undefined) return;
      event.preventDefault();
      if (next === null) clearReading();
      else readIndex(next);
    };

    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("blur", clearReading);
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("click", onClick);
    window.addEventListener("pointerup", onPointerRelease);
    window.addEventListener("pointercancel", onPointerRelease);
    document.addEventListener("pointerdown", onOutsidePointerDown);

    chart.timeScale().fitContent();

    /* SERİ ÇİZİLEREK GELİYOR — yalnızca YENİ VERİDE. Efekt canlı kotasyon,
       tema ve dil değişiminde de yeniden koşuyor; çizim her fiyat tikinde
       baştan oynasaydı grafik saniyede bir silinip yeniden çiziliyor gibi
       dururdu. Anahtar verinin kendisi (`state`) ve görünüm tipi. */
    /* Canlı yoklamadan gelen veri SESSİZ: aynı aralığın yeni barları geldi,
       eğri baştan çizilmiyor (bkz. canlı yoklama effect'i). */
    const fresh =
      (!drawnRef.current || drawnRef.current.state !== state || drawnRef.current.mode !== mode) &&
      !silentRef.current;
    silentRef.current = false;
    drawnRef.current = { state, mode };
    const reveal = fresh ? revealPlot(container, chart) : null;

    /* Seans bölgeleri — yalnızca 1G görünümünde. 04:00-09:30 ön seans,
       16:00-20:00 akşam seansı gölgelenir (ET). Gece seansı (20:00-04:00)
       konsolide tape'te akmaz, lejantta not düşülür.

       Sınırlar ET TAKVİMİNDEN hesaplanır, barların gününü ikiye bölerek
       değil: gösterim dilimi İstanbul olduğunda ABD'nin akşam seansı ertesi
       güne (03:00) taşıyor ve düz bir UTC bölmesi yanlış güne düşüyordu. */
    const etDay = etParts(new Date(state.bars[0].time * 1000)).dateStr;
    const displayTimeOf = (timeEt: string): number => {
      const utcSeconds = Math.floor(
        etDateTimeToUtc(etDay, timeEt).getTime() / 1000,
      );
      return utcSeconds + zoneOffsetSeconds(utcSeconds, zone);
    };

    const updateZones = () => {
      if (range !== "1D" || bars.length === 0) {
        setZones([]);
        return;
      }
      /* SINIRLAR SABİT DİZE DEĞİL, `SESSION_BOUNDS`TAN. Dört saat elle
         yazılıydı ve YARIM GÜNLERDE yanlış yere düşüyordu: Şükran Günü
         ertesi ve 24 Aralık'ta borsa 13:00 ET'de kapanıyor, uzatılmış seans
         da erken bitiyor — grafik ise o günlerde 13:00-16:00 arasını ana
         seans, 16:00-20:00 arasını akşam seansı diye gölgeliyordu, yani
         piyasanın KAPALI olduğu üç saati açık gibi çiziyordu. Kapanış
         sunucudan geliyor (`getMarketStatus` onu zaten hesaplıyor); akşam
         bandı da kapanıştan dört saat sonra bitiyor — `afterHoursClose`
         ile normal kapanış arasındaki farkın aynısı. */
      const closeEt = clockOf(closeMinutes);
      const afterEndMinutes =
        closeMinutes +
        (SESSION_BOUNDS.afterHoursClose - SESSION_BOUNDS.regularClose);
      const bounds = {
        preOpen: displayTimeOf(clockOf(SESSION_BOUNDS.preMarketOpen)),
        bell: displayTimeOf(clockOf(SESSION_BOUNDS.regularOpen)),
        close: displayTimeOf(closeEt),
        afterEnd: displayTimeOf(clockOf(afterEndMinutes)),
      };
      const paneWidth =
        container.clientWidth - chart.priceScale("right").width();
      const coordFor = (t: number): number => {
        const coord = chart
          .timeScale()
          .timeToCoordinate(t as UTCTimestamp);
        if (coord !== null) return Math.max(0, Math.min(coord, paneWidth));
        // Görünür aralığın dışında — yakın kenara yapıştır.
        const visible = chart.timeScale().getVisibleRange();
        if (!visible) return 0;
        return t <= (visible.from as number) ? 0 : paneWidth;
      };
      const next: SessionZone[] = [];
      const pushZone = (
        key: SessionZone["key"],
        from: number,
        to: number,
        label: string,
      ) => {
        const left = coordFor(from);
        const width = coordFor(to) - left;
        if (width > 2) next.push({ key, left, width, label });
      };
      pushZone("pre", bounds.preOpen, bounds.bell, labels.sessionPre);
      pushZone("after", bounds.close, bounds.afterEnd, labels.sessionAfter);
      setZones(next);
      setAxisHeight(chart.timeScale().height());
    };

    const raf = requestAnimationFrame(updateZones);
    chart.timeScale().subscribeVisibleTimeRangeChange(updateZones);
    /* KAP SONRADAN BOYLANIRSA DA (1 Ocak 2027): ilk ölçüm kap daha 0 iken
       yapılınca hiçbir bölge 2 pikseli geçmiyor, görünür aralık da
       değişmediği için gölgeler o yüklemede hiç gelmiyordu. */
    /* Bir kare SONRA: bildirim çubuk aralığı yeni genişliğe oturmadan geliyor;
       hemen okununca ekran dönünce gölgeler eski piksellerinde kalıyordu. */
    let sizeRaf = 0;
    const onSize = () => {
      cancelAnimationFrame(sizeRaf);
      sizeRaf = requestAnimationFrame(updateZones);
    };
    chart.timeScale().subscribeSizeChange(onSize);
    /* KENAR ETİKETİ YENİDEN TARTILIR (1 Ocak 2027). Kütüphane biçimlenmiş saati
       zaman başına saklıyor (`FormattedLabelsCache`): dar ekranda kenarda
       sığmayıp "" yazılan saat, ekran dönünce yer açılsa da boş kalıyordu.
       Boş `applyOptions` o belleği siler; yalnız genişlik değişince. */
    let labelWidth = chart.timeScale().width();
    const refreshEdgeLabels = (width: number) => {
      if (width === labelWidth) return;
      labelWidth = width;
      chart.timeScale().applyOptions({});
    };
    chart.timeScale().subscribeSizeChange(refreshEdgeLabels);

    return () => {
      reveal?.cancel();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(readRaf);
      container.removeEventListener("keydown", onKeyDown);
      container.removeEventListener("blur", clearReading);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("click", onClick);
      window.removeEventListener("pointerup", onPointerRelease);
      window.removeEventListener("pointercancel", onPointerRelease);
      document.removeEventListener("pointerdown", onOutsidePointerDown);
      chart.timeScale().unsubscribeVisibleTimeRangeChange(updateZones);
      cancelAnimationFrame(sizeRaf);
      chart.timeScale().unsubscribeSizeChange(onSize);
      chart.timeScale().unsubscribeSizeChange(refreshEdgeLabels);
      chart.unsubscribeCrosshairMove(onCrosshair);
      chart.remove();
      chartRef.current = null;
    };
  }, [
    state,
    mode,
    reduced,
    live,
    locale,
    closeMinutes,
    intraday,
    themeTick,
    period,
    periodTone,
    range,
    labels.sessionPre,
    labels.sessionAfter,
    /* Okuma satırının son noktası kotasyona bağlı; fiyat değişince
       aboneliğin kapanışı da yenilenmeli. Nesnenin KENDİSİ veriliyor:
       kimliği sunucu yükünden geliyor ve istemci durumu değişince
       değişmiyor, yani effect boşuna yeniden kurulmuyor. */
    quote,
  ]);

  /* Seans lejantı — okuyucunun saatiyle yazılır, diğer saat alt satırda tek
     bir zincir hâlinde durur. Saatler sabit değil: barın kendi gününden
     hesaplanır, çünkü ABD yaz saati Türkiye'ye göre kayıyor (açılış yazın
     16:30, kışın 17:30). */
  const windows = useMemo(() => {
    if (state.phase !== "ready" || state.bars.length === 0) return null;
    const dayEt = etParts(new Date(state.bars[0].time * 1000)).dateStr;
    /* GÜNÜN KENDİ KAPANIŞI VERİLİYOR. Üçüncü argüman atlanıyordu ve lejant
       yarım günlerde varsayılan 16:00 kapanışını yazıyordu — oysa grafiğin
       hemen üstündeki gölgeler aynı bileşende doğru kapanışı kullanıyor.
       Ekranın iki yarısı aynı gün için iki farklı seans saati söylüyordu. */
    return sessionWindows(dayEt, locale, closeMinutes, chartHolidays);
  }, [state, locale, closeMinutes, chartHolidays]);

  const sessionName: Record<string, string> = {
    pre: labels.sessionPre,
    regular: labels.sessionRegular,
    after: labels.sessionAfter,
    overnight: labels.sessionOvernight,
    pause: labels.sessionPause,
  };

  const periodLabel = !period
    ? labels.rangeLabels[range]
    : range === "1D"
      ? dayRangeLabel(period.last.time, labels.rangeLabels[range], locale, sessionDay)
      : period.full
        ? labels.rangeLabels[range]
        : spanLabel(period.first.time, period.last.time, locale);

  /* Okunan fiyat: kotasyon varsa o, yoksa son barın kapanışı. Yüzde ise
     1G'de doğrudan kotasyonun günlük değişimi — böylece başlıktaki rozetle
     birebir aynı sayı çıkıyor. Diğer aralıklarda dönem getirisi, ama son
     nokta yine kotasyon: eğri barlardan, sayı canlı fiyattan. */
  const shownPrice = quote?.price ?? period?.last.close ?? null;
  const shownChangePct =
    range === "1D" && quote?.changePct !== null && quote?.changePct !== undefined
      ? quote.changePct
      : period && shownPrice !== null
        ? chartReturnPct(shownPrice, period.baseline)
        : (period?.changePct ?? null);

  const shownTone: "up" | "down" | "flat" =
    shownChangePct === null || shownChangePct === 0
      ? "flat"
      : shownChangePct > 0
        ? "up"
        : "down";

  const toneText =
    shownTone === "up" ? "text-up" : shownTone === "down" ? "text-down" : "text-soft";
  const hoverTone =
    hover?.changePct != null && hover.changePct > 0
      ? "text-up"
      : hover?.changePct != null && hover.changePct < 0
        ? "text-down"
        : "text-soft";

  return (
    <div className={styles.root} data-compact={compact}>
      {/* Okuma satırı — imleç gezerken nokta okuması, değilse dönem özeti */}
      <div className={cn(styles.reading, "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-2")}>
        {hover && !floatingReading ? (
          <>
            <div className={styles.hoverValues}>
              <span className={cn(styles.hoverPrice, "tote")}>
                {money(hover.price)}
              </span>
              <span className={cn(styles.hoverChange, "numeral", hoverTone)}>
                {formatPercent(hover.changePct, locale)}
              </span>
            </div>
            <span className="numeral text-xs text-muted">
              {hover.dateLabel}
              {hover.volume !== null && ` · ${labels.volume} ${formatCompact(hover.volume, locale)}`}
            </span>
          </>
        ) : period ? (
          <>
            {/* 1G'DE ETİKET VE BAND AYNI GRUPTA. Yüzde 1G'de kalkınca
                "Bugün" satırın solunda tek başına kalıyor ve alt-üst band
                karşı uca yaslanıyordu — iki kopuk parça gibi okunuyordu.
                Yüzde varken (öteki aralıklar) o boşluğu yüzde dolduruyor,
                orada ayrılık doğru. */}
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              {/* 1G'DE SATIR BOŞ (1 Ocak 2027, hisse sayfasında): gün adı
                  fiyatın künyesinde, en düşük ve en yüksek grafiğin altındaki
                  Gün Aralığı'nda. Satırın boyu duruyor ki aralık değişince
                  çizim kaymasın. */}
              {(range !== "1D" || !floatingReading) && (
                <span className="text-sm text-soft">
                  {periodLabel}
                </span>
              )}
              {/* FİYAT BURADA YOK, HİÇBİR GENİŞLİKTE. Bir dönem yalnızca dar
                  ekranda gizliydi ve gerekçesi şuydu: "geniş ekranda başlıktaki
                  fiyat sağ uçta, ekranın öbür yanında — orada tekrar okunmuyor".
                  O dayanak DÜŞTÜ: kimlik başlığı artık bu panelin içinde, aynı
                  kutuda ve yaklaşık yüz piksel yukarıda. Aynı sayıyı iki kez
                  basmanın hiçbir genişlikte gerekçesi kalmadı.
                  YÜZDE KALIYOR ve burası onun asıl yeri: başlıktaki rozet GÜNLÜK
                  değişimi söylüyor, bu ise SEÇİLİ ARALIĞIN getirisi ve aralık
                  düğmeleriyle birlikte değişiyor. */}
              {/* 1G'DE YÜZDE YOK — başlık rozeti aynı sayıyı zaten söylüyor.
                  Bu satır SEÇİLİ ARALIĞIN getirisini yazıyor; 1G'de o getiri
                  tanımı gereği GÜNLÜK değişimin ta kendisi, yani kimlik
                  bloğundaki rozetle birebir aynı sayı. Ölçüldü: üst blokta
                  "+%0,45" iki kez geçiyordu, aralarında yüz piksel.
                  Kimlik grafiğin içine girmeden önce rozet sayfanın en üstünde
                  ayrı bir satırdaydı; şimdi aynı panelde. Öteki aralıklarda
                  (1H, 1Y, 5Y…) iki sayı FARKLI ve yüzde burada kalıyor. */}
              {range !== "1D" && (
                <span className={cn("numeral text-lg font-semibold", styles.periodPct, toneText)}>
                  {formatPercent(shownChangePct, locale)}
                </span>
              )}
              {range === "1D" && !floatingReading && (
                <span className="numeral text-xs text-muted">
                  {labels.periodLow}{" "}
                  <span className="text-soft">{bandPrice(period.low)}</span>
                  {"  ·  "}
                  {labels.periodHigh}{" "}
                  <span className="text-soft">{bandPrice(period.high)}</span>

                </span>
              )}
            </div>
            {/* ÖTEKİ ARALIKLARDA BAND KARŞI UÇTA. Orada solda etiket ve
                yüzde var, yani sol taraf zaten dolu; band sağa yaslanınca
                satır iki uçtan dengeleniyor. 1G'de yüzde olmadığı için band
                yukarıda, etiketin yanına alındı. */}
            {range !== "1D" && (
              <span className="numeral text-xs text-muted">
                {labels.periodLow}{" "}
                <span className="text-soft">
                  {bandPrice(period.low)}
                </span>
                {"  ·  "}
                {labels.periodHigh}{" "}
                <span className="text-soft">
                  {bandPrice(period.high)}
                </span>
              </span>
            )}
          </>
        ) : state.phase === "loading" ? (
          <span className="skeleton h-7 w-40" />
        ) : (
          /* HATADA İSKELET YOK (28 Kasım 2026, görsel tur 3). Bar gelmeyince
             (sahte BE, "Veri alınamadı") okuma satırının iskeleti yerinde
             kalıyor, gri bir hap boş grafiğin üstünde "hâlâ yükleniyor"
             diyordu. Satırın yüksekliği (h-7) korunuyor, görünür bir şey
             yok: aralık değişip veri gelince satır zıplamaz. */
          <span aria-hidden className="h-7" />
        )}
      </div>

      {/* Grafik alanı — yükseklik kasten cömert: yanındaki künye kartı daha
          uzun olduğu için grafik kartının altında ölü boşluk kalıyordu ve
          gün içi hareket 288px'e sıkışınca düzleşiyordu. */}
      <div className={cn(styles.plot, "relative w-full")} aria-busy={state.phase === "loading"}>
        {state.phase === "loading" && (
          <LoadingSurface label={labels.loading} />
        )}
        {state.phase === "error" && (
          /* BOŞ GRAFİK DE BİR CÜMLE KURAR. Tek satır "Veri alınamadı"
             yazıyordu ve grafik yüksekliği kadar boşluğun ortasında tek
             başına duruyordu; oysa hemen altındaki profil kartı aynı
             durumda ne olduğunu da söylüyor ("Sağlayıcıya ulaşılamıyor…").
             Aynı sözlük anahtarı burada da kullanılıyor, yani iki kart
             aynı cümleyi kuruyor. "Bu aralık için grafik verisi yok"
             dalı ipucu ALMIYOR: o zaten tam bir cümle ve sebebi başka —
             sağlayıcı ulaşılabilir, o aralıkta bar yok.
             `role="status"`: hata sessizce geliyordu, klavyeyle gezen
             okuyucu grafiğin neden boş olduğunu hiç öğrenmiyordu. */
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center"
            role="status"
          >
            <p className="text-sm text-muted">{state.message}</p>
            {state.hint && <p className="max-w-[42ch] text-tiny text-muted">{state.hint}</p>}
          </div>
        )}
        <div
          ref={containerRef}
          role="group"
          aria-label={`${symbol} · ${periodLabel}${period?.hasVolume ? ` · ${labels.volume}` : ""}`}
          aria-keyshortcuts="ArrowLeft ArrowRight Home End Escape"
          tabIndex={state.phase === "ready" ? 0 : undefined}
          className={cn(styles.chart, "h-full w-full", state.phase !== "ready" ? "invisible" : "chart-in")}
        />
        {/* YÜZEN OKUMA — gerekçe `floatingReading` üzerinde. Noktanın sağında;
            sağ kenara TIP_WIDTH'ten az yer kalınca solunda. Dikeyde noktaya
            ortalı, kabın içine kıstırılmış. İmleci engellemiyor
            (`pointer-events-none`); ekran okuyucuya `aria-live` ile
            fiyat ve an birlikte okunuyor. */}
        {floatingReading && hover?.tip && (
          <div
            className={styles.tip}
            style={{ left: hover.tip.left, top: hover.tip.top, width: TIP_WIDTH }}
            aria-hidden
          >
            <span className={cn(styles.tipPrice, "numeral")}>
              {money(hover.price)}
            </span>
            <span className={cn("numeral", styles.tipChange, hoverTone)}>
              {formatPercent(hover.changePct, locale)}
            </span>
            <span className={cn("numeral", styles.tipDate)}>{hover.dateLabel}</span>
            {hover.volume !== null && (
              <span className={cn("numeral", styles.tipVolume)}>
                {labels.volume}<b>{formatCompact(hover.volume, locale)}</b>
              </span>
            )}
          </div>
        )}
        {/* Boşken de bağlı kalır. Balon ve yazı içi görünüm tek okuma. */}
        <span className="sr-only" role="status">
          {hover && [hover.dateLabel, money(hover.price), formatPercent(hover.changePct, locale),
            hover.volume === null ? null : `${labels.volume} ${formatCompact(hover.volume, locale)}`].filter(Boolean).join(", ")}
        </span>
        {/* Seans gölgeleri — 1G görünümünde ön/akşam seansları ayrışır */}
        {state.phase === "ready" &&
          zones.map((zone) => (
            <div
              key={zone.key}
              aria-hidden
              className="chart-in pointer-events-none absolute top-0 border-line-soft"
              style={{
                /* Gölge ZAMAN EKSENİNİ örtmez (1 Ocak 2027): kabın dibine
                   inince eksendeki saatler yarı soluk okunuyordu. */
                bottom: axisHeight,
                left: zone.left,
                width: zone.width,
                background: "var(--surface-sunken)",
                opacity: 0.38,
                borderLeftWidth: zone.key === "after" ? 1 : 0,
                borderRightWidth: zone.key === "pre" ? 1 : 0,
              }}
            />
          ))}
        {state.phase === "ready" &&
          zones
            /* ETİKET BÖLGEYE SIĞMIYORSA BASILMAZ. Eşik sabit 56 pikseldi ve
               8 piksellik künyeye göre yazılmıştı; künye 10 piksele çıkınca
               (`--text-micro` metin için kullanılmaz, globals.css) ölçüldü:
               "Ön Seans" 60, "Akşam Seansı" 91, "Pre-Market" 78, "After
               Hours" 82 piksel. 57-96 piksellik bir bölgede etiket kendi
               bölgesinden taşıp sağdaki fiyat ekseninin üstüne biniyordu.
               Eşik artık etiketin kendisinden: büyük harf, 0,1em aralıkla
               karakter başına 8 piksel (ölçülenin üstünde) + 6 piksellik
               sol pay + 6 piksel nefes. */
            .filter((zone) => zone.width > zone.label.length * ZONE_LABEL_CHAR_PX + 12)
            .map((zone) => (
              <span
                key={`${zone.key}-label`}
                aria-hidden
                /* MOBİLDE GİZLİ. Etiket bölgenin sol kenarına konuyor ve
                   390 pikselde akşam seansı bölgesi sağa yakın düşüyor:
                   "AKŞAM SEANSI" grafiğin sağ fiyat ekseninin üstüne biniyor,
                   iki metin üst üste okunuyordu. Bölgelerin kendisi gölgeyle
                   zaten görünür ve hemen altındaki seans cetveli dördünü de
                   aynı gölge kareleriyle adlandırıyor — telefonda etiket
                   bilgi eklemiyor, çakışma ekliyordu. */
                className="chart-in plate pointer-events-none absolute top-1.5 hidden text-nano sm:block"
                style={{ left: zone.left + 6 }}
              >
                {zone.label}
              </span>
            ))}
      </div>

      {/* Seans lejantı — gün içi görünümde günün saat haritası */}
      {/* ---- Seans haritası ----
           ESKİ HÂLİ İKİ SATIRLIK BİR BULMACAYDI. Üstte "Ön Seans 11:00-16:30 ·
           Seans 16:30-23:00 · …" diye dört seans nokta ayraçlarıyla diziliyor,
           altında "ABD saatiyle: 04:00-09:30 · 09:30-16:00 · …" diye dört
           saat aralığı ADSIZ olarak sıralanıyordu. Okuyucu New York saatini
           bulmak için iki satır arasında SIRA SAYARAK eşleştirmek zorundaydı;
           "gece seansı konsolide tape'te akmaz" notu da satırın ucunda beşinci
           bir seans gibi duruyordu.

           Şimdi her seans kendi sütununda ve kendi iki saatini birlikte
           taşıyor: eşleştirme görsel, sayılacak bir şey yok. Soldaki kare
           grafikteki gölgeyle AYNI: ön ve akşam seansı çökük zeminle
           gölgeleniyor, asıl seans açık zeminde ve accent noktayla, gece ise
           kesikli boş kare — çünkü o pencerede veri yok, notu da altında. */}
      {range === "1D" && state.phase === "ready" && windows && (
        /* DAR EKRANDA DÖRT SATIR, DÖRT SÜTUN DEĞİL.
           2×2 ızgarada her hücre üç satır yazı taşıyordu (ad, TR saati, NY
           saati) ve gecenin notu dördüncü satırı ekliyordu: harita 390
           pikselde tek başına 400 piksel, yani grafiğin kendisi kadar yer
           kaplıyordu — oysa burası bir LEJANT, okunacak bir bölüm değil.
           Telefonda her seans tek satıra iniyor: ad solda, TR saati onun
           yanında, NY saati satırın sağ ucunda. Üçü aynı hizada okunuyor ve
           harita 400 pikselden ~110 piksele düşüyor. Geniş ekranda yer var,
           orada eski dört sütunlu düzen duruyor. */
        <details className={styles.sessions} open={!compact}>
          <summary className={styles.sessionSummary}>{labels.sessionHours}<CaretDown size={14} weight="bold" aria-hidden /></summary>
        {/* 23x5 (7 Aralık 2026'dan): beş pencere — gece seansı işlem görüyor
            ve adı "Gece Seansı"; borsa arası işlem görmeyen tek dilim. Gece
            fiyatları bu aşamada grafikte yok, notu bunu söylüyor
            (lib/market-hours.ts → OVERNIGHT_FIRST_SESSION). */}
        <div className={cn("mt-3 flex flex-col gap-1 border-t border-line-soft pt-3 sm:grid sm:gap-x-4 sm:gap-y-3", windows.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-4")}>
          {windows.map((window) => {
            const liveNight = window.key === "overnight" && window.traded;
            const shaded = window.key === "pre" || window.key === "after" || liveNight;
            const dark = !window.traded;
            const note = window.key === "overnight" ? (liveNight ? labels.sessionOvernightLiveNote : labels.sessionOvernightNote) : null;
            return (
              <div
                key={window.key}
                className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:flex-col sm:items-stretch sm:gap-1"
              >
                {/* Ad SABİT GENİŞLİKTE (dar ekranda): adlar iki ile on iki
                    karakter arasında değişiyor ve yanlarındaki TR saatleri
                    her satırda başka bir yerden başlıyordu — dört satır bir
                    tablo değil, ayrı ayrı cümleler gibi okunuyordu. Ölçü en
                    uzun ada göre ("Akşam Seansı"). Geniş ekranda ad kendi
                    satırında, orada rezervasyon gereksiz. */}
                <span className="flex w-[108px] shrink-0 items-center gap-1.5 text-tiny font-semibold text-body sm:w-auto">
                  <span
                    aria-hidden
                    className={cn(
                      "size-2.5 shrink-0 rounded-[3px] border",
                      window.key === "regular" &&
                        "border-transparent bg-primary",
                      shaded && "border-line bg-surface-sunken",
                      dark && "border-dashed border-line-strong",
                    )}
                  />
                  <span className="truncate">{liveNight ? labels.sessionOvernightLive : sessionName[window.key]}</span>
                </span>
                <span className="numeral text-tiny leading-tight text-strong">
                  {window.primary}
                </span>
                {/* `text-micro` (8px) METİN İÇİN KULLANILMAZ: burada saat
                    aralığı yazıyor, künye değil. `text-nano` (10px) ölçeğin
                    metin tabanı. */}
                <span className="numeral ml-auto text-nano leading-tight text-muted sm:ml-0">
                  {window.secondary} {zoneTag(locale).secondary}
                </span>
                {note && (
                  /* Not KENDİ SATIRINDA: tek satıra sıkıştırılınca saatleri
                     ikinci satıra itiyordu. */
                  <span className="basis-full text-nano leading-[14px] text-muted sm:basis-auto">
                    {note}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        </details>
      )}

      {/* Aralık ve mod seçici — grafiğin altında, Midas düzeni */}
      <div ref={moreRef} className={cn(styles.controls, "mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3")}>
        {/* SEKME DEĞİL, AÇMA-KAPAMA GRUBU. `role="tablist"` + `role="tab"`
            yazılıydı ama ne `aria-controls` ne de bir `tabpanel` vardı; grafik
            kabı sade bir `div`. Ekran okuyucu "sekme, seçili" diyor, kullanıcı
            ok tuşlarıyla gezmeyi bekliyor ve öyle bir yönetim yok — ARIA sözü
            tutulmuyordu. Aralık seçimi zaten bir sekme değil: aynı grafiğin
            penceresini değiştiriyor. */}
        {/* KAYDIRILABİLİRLİK GÖRÜNÜR OLDU; SATIRI İKİYE BÖLMEK GÜVENLİ DEĞİL.
            Kap `.scroll-x` idi ve o çubuğu SAKLIYOR: 390px telefonda sekiz
            aralık düğmesinin 72 pikseli sağda kalıyordu (ölçüldü, 320'de
            142) ve ekranda "devamı var" diyen hiçbir işaret yoktu — okuyucu
            1Y ile 5Y'nin var olduğunu göremiyordu. `.scroll-x-hint` ince ama
            görünür bir çubuk bırakıyor; aynı düzeltme karşılaştırma
            grafiğinde ve bilanço tablosunda zaten yapılmıştı, hisse sayfası
            atlanmıştı.

            DAHA İYİSİ DENENDİ VE BIRAKILDI. Ölçüm şunu söylüyordu: aralıklar
            291 piksel istiyor, satır 324 — sıkıştıran şey aynı satırdaki 95
            piksellik mod grubu (Çizgi/Mum). Mod grubunu alta indirince
            sekizi de boşlukla sığıyordu. Ama bu grafik hisse sayfasında
            `compact` modunda çiziliyor ve orada `flex-wrap:nowrap` BİLEREK
            var: yukarıdaki CLS notu (0,244'ten düşürüldü) sabit yükseklik
            ölçüleriyle duruyor ve denetim iskeleti mobilde 84 piksel yer
            ayırıyor. Satırı ikiye çıkarmak gerçek yüksekliği iskeletin
            ayırdığından büyütür, yani kaydırmayı görünür kılarken düzen
            kaymasını geri getirirdik. Bir kusuru ötekiyle değişmek değil.

            `tabIndex` EKLENMEDİ: düğmeler zaten klavyeyle geziliyor ve
            tarayıcı odaklananı görünüre kaydırıyor — fazladan tab durağı
            kazanç değil, gürültü olurdu. */}
        <ScrollEdges
          className={cn("scroll-x-hint -mb-1 flex gap-1 pb-1", styles.segment)}
          role="group"
          aria-label={labels.rangeGroup}
        >
          {CHART_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cn(
                /* Telefonda en az 44 × 44 (28 Kasım, Tur 7: yazı içindeki kompakt
                   grafikte "1G" 33 piksel genişlikteydi; ray zaten kayabiliyor). */
                "numeral relative isolate min-h-11 max-sm:min-w-11 shrink-0 rounded-(--radius-sm) px-2.5 sm:min-h-[36px] text-xs font-semibold transition-colors duration-[280ms]",
                styles.segmentButton,
                compact && !PHONE_RANGES.includes(r) && styles.rangeExtra,
                range === r
                  ? "text-on-primary"
                  : "text-muted hover:bg-primary-wash hover:text-primary-ink",
              )}
            >
              {/* SEÇİM KAYARAK GEÇİYOR (28 Eylül). Dolgu her düğmenin kendi
                  zemini olduğu için seçim pat diye yer değiştiriyordu; artık
                  tek bir gösterge var ve Motion onu eski düğmeden yenisine
                  taşıyor (sekme alt çizgisiyle aynı yay: 500 / 40). Hareketi
                  azaltan okuyucuda `MotionConfig reducedMotion="user"`
                  (kabuk) geçişi anında bitiriyor.
                  RENK GÖSTERGEYLE BİRLİKTE (14 Ekim): etiket varsayılan
                  ~150 ms'de beyaza dönüyor, gösterge 280 ms'de varıyordu —
                  arada yazı çökük zeminde beyaz, neredeyse okunmaz kalıyordu.
                  Üç segmentte de renk süresi SELECTION_TRANSITION ile aynı
                  (`duration-[280ms]`), eğri varsayılandan (--ease-brand).
                  ÖLÇÜM YALNIZ SEÇİM DEĞİŞİNCE (20 Ekim): grafiğin üstünde
                  gezinmek her işaretçi hareketinde bileşeni yeniden çiziyor
                  (`setHover`) ve `layoutDependency` verilmemiş `layoutId`
                  öğesi HER çizimde düzen fotoğrafı alıyor
                  (`getBoundingClientRect`, zorunlu yeniden akış; kabuktaki
                  `LayoutGroup` yüzünden gruptaki bütün düğümler için). Bağımlılık
                  seçimin kendisi: gösterge tam o değiştiğinde yer
                  değiştiriyor, kayma aynı kalıyor — giden gösterge sökülürken
                  kendi fotoğrafını alıyor, yenisi oradan devralıyor. Üç
                  segmentte de aynı. */}
              {range === r && !extraSelected && (
                <motion.span
                  aria-hidden
                  layoutId={`${thumbId}-range`}
                  layoutDependency={range}
                  className={cn("absolute inset-0 -z-10 rounded-(--radius-sm) bg-primary", styles.segmentThumb)}
                  transition={SELECTION_TRANSITION}
                />
              )}
              {labels.ranges[r]}
            </button>
          ))}
          {/* TELEFONDA TEK SATIR, "DAHA" DÜĞMESİYLE (29 Kasım 2026, Görsel
              Tur 9; sahibinin telefon görüntüsü: sekiz aralık 4 × 2 ızgara,
              altında ayrı satırda Çizgi/Mum — denetim bloğu ~150 piksel).
              Aşağıdaki 14 Kasım notu "44'e ancak bir aralığı atarak çıkılır"
              diyor ve doğru: 360'ta rayda en çok altı 44'lük düğme sığıyor.
              Hiçbir aralık atılmadı: en çok bakılan beşi (1G 1H 1A 1Y 5Y)
              rayda, altıncı düğme "Daha" — 3A, 6A, YBB ile çizim türü ve para
              birimi onun açtığı küçük menüde. Gizli bir aralık seçiliyse
              düğme onun adını ve seçim imini taşıyor (seçim hiçbir zaman
              görünmez olmuyor); çizim türü ya da TL açıksa düğmede bir nokta.
              Geniş ekranda düğme yok, düzen aynı. Ölçüm PriceChart.module.css
              → "TEK SATIR". */}
          {compact && (
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-haspopup="true"
              aria-label={extraSelected ? `${labels.rangeLabels[range]} · ${labels.moreOptions}` : labels.moreOptions}
              onClick={() => setMoreOpen((open) => !open)}
              className={cn(
                "numeral relative isolate min-h-11 rounded-(--radius-sm) text-xs font-semibold transition-colors duration-[280ms]",
                styles.segmentButton,
                styles.rangeMore,
                extraSelected ? "text-on-primary" : "text-muted",
              )}
            >
              {extraSelected && (
                <motion.span
                  aria-hidden
                  layoutId={`${thumbId}-range`}
                  layoutDependency={range}
                  className={cn("absolute inset-0 -z-10 rounded-(--radius-sm) bg-primary", styles.segmentThumb)}
                  transition={SELECTION_TRANSITION}
                />
              )}
              {extraSelected ? labels.ranges[range] : <DotsThree aria-hidden size={18} weight="bold" />}
              {(mode === "candles" || (currency === "tl" && range !== "1D")) && <i aria-hidden className={styles.rangeMoreDot} />}
            </button>
          )}
        </ScrollEdges>
        {compact && moreOpen && (
          <div className={styles.moreMenu}>
            <div className={styles.moreGroup} role="group" aria-label={labels.moreRanges}>
              <span className={styles.moreLabel}>{labels.moreRanges}</span>
              <div className={styles.moreRow}>
                {CHART_RANGES.filter((r) => !PHONE_RANGES.includes(r)).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={range === r}
                    onClick={() => { setRange(r); setMoreOpen(false); }}
                    className={cn("numeral", styles.moreOption)}
                  >
                    {labels.ranges[r]}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.moreGroup} role="group" aria-label={labels.modeGroup}>
              <span className={styles.moreLabel}>{labels.modeGroup}</span>
              <div className={styles.moreRow}>
                {(["area", "candles"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setMoreOpen(false); }} className={styles.moreOption}>
                    {m === "area" ? labels.area : labels.candles}
                  </button>
                ))}
              </div>
            </div>
            {range !== "1D" && (
              <div className={styles.moreGroup} role="group" aria-label={labels.currencyGroup}>
                <span className={styles.moreLabel}>{labels.currencyGroup}</span>
                <div className={styles.moreRow}>
                  {(["usd", "tl"] as const).map((c) => (
                    <button key={c} type="button" aria-pressed={currency === c} title={c === "usd" ? labels.usdLong : labels.tlLong} onClick={() => { setCurrency(c); setMoreOpen(false); }} className={cn("numeral", styles.moreOption)}>
                      {c === "usd" ? labels.usd : labels.tl}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {/* PARA BİRİMİ MOD GRUBUNUN YANINDA. Telefonda ikisi aralıkların
            altındaki ikinci satırda duruyor (bkz. PriceChart.module.css,
            "TELEFONDA ARALIKLAR KENDİ SATIRINDA"); o satırda mod grubundan
            sonra ~200 piksel boş yer vardı, yükseklik değişmiyor ve
            iskeletin ayırdığı alan (`--price-chart-controls`) aynı kalıyor.
            1G'de basılmıyor — gerekçe `tlActive` üzerinde. */}
        <div className={cn("flex items-center gap-2", compact && styles.phoneOptions)}>
          {range !== "1D" && (
            <div
              className={cn("flex gap-1 border-r border-line-soft pr-2", styles.segment, styles.segmentCurrency)}
              role="group"
              aria-label={labels.currencyGroup}
            >
              {(["usd", "tl"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={currency === c}
                  /* Görünen ad erişilebilir adın içinde (WCAG 2.5.3):
                     uzun ad yalnızca ipucu. */
                  title={c === "usd" ? labels.usdLong : labels.tlLong}
                  onClick={() => setCurrency(c)}
                  className={cn(
                    "numeral relative isolate min-h-11 rounded-(--radius-sm) px-2.5 text-xs font-semibold sm:min-h-[36px] transition-colors duration-[280ms]",
                    styles.segmentButton,
                    currency === c
                      ? "text-primary-ink"
                      : "text-muted hover:bg-surface-elevated hover:text-soft",
                  )}
                >
                  {currency === c && (
                    <motion.span
                      aria-hidden
                      layoutId={`${thumbId}-currency`}
                      layoutDependency={currency}
                      className={cn("absolute inset-0 -z-10 rounded-(--radius-sm) bg-primary-wash", styles.segmentThumbSoft)}
                      transition={SELECTION_TRANSITION}
                    />
                  )}
                  {c === "usd" ? labels.usd : labels.tl}
                </button>
              ))}
            </div>
          )}
          <div className={cn("flex gap-1", styles.segment)} role="group" aria-label={labels.modeGroup}>
            {(["area", "candles"] as const).map((m) => (
              <button
                key={m}
                type="button"
                /* Mod düğmelerinde hiç durum yoktu: hangi çizim türünün açık
                   olduğu yalnızca renkle anlatılıyordu. */
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "relative isolate min-h-11 rounded-(--radius-sm) px-2.5 text-xs font-medium sm:min-h-[36px] transition-colors duration-[280ms]",
                  styles.segmentButton,
                  mode === m
                    ? "text-primary-ink"
                    : "text-muted hover:bg-surface-elevated hover:text-soft",
                )}
              >
                {mode === m && (
                  <motion.span
                    aria-hidden
                    layoutId={`${thumbId}-mode`}
                    layoutDependency={mode}
                    className={cn("absolute inset-0 -z-10 rounded-(--radius-sm) bg-primary-wash", styles.segmentThumbSoft)}
                    transition={SELECTION_TRANSITION}
                  />
                )}
                {m === "area" ? labels.area : labels.candles}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* KUR KÜNYESİ — yalnızca TL görünümündeyken, denetimin altında.
          Hangi iki günün hangi kuru ve eğrinin ortasının nasıl kurulduğu
          (uydurma kesinlik yok). Okuyucunun eylemiyle beliriyor; ilk
          yüklemede basılmadığı için düzen kayması sayılmıyor. */}
      {tlActive && fxPath && state.phase === "ready" && (
        <p className={cn(styles.fxNote, "numeral mt-2 text-nano leading-relaxed text-muted")}>
          {labels.fxNote
            .replace("{from}", formatIsoDate(fxPath.start.date, locale))
            .replace("{fromRate}", formatRate(fxPath.start.rate, locale))
            .replace("{to}", formatIsoDate(fxPath.end.date, locale))
            .replace("{toRate}", formatRate(fxPath.end.rate, locale))}{" "}
          {/* Ara ay çapası yoksa (kısa aralık) "FRED ortalaması" demek
              yanlış olurdu: yol o zaman iki uç arasında düz bir çizgi. */}
          {fxAnchorList && fxAnchorList.length > 2 ? labels.fxMonthly : labels.fxLinear}
        </p>
      )}
      {fxFailed && (
        <p className={cn(styles.fxNote, "mt-2 text-nano leading-relaxed text-muted")} role="status">
          {labels.fxFailed}
        </p>
      )}
    </div>
  );
}

/** "#2f6b41" → "rgba(47,107,65,a)" — alan dolgusu için. */
function lineToRgba(hex: string, alpha: number): string {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  // Renk bir gün rgb() gibi başka biçimde tanımlanırsa alan aynı tonda kalır.
  if (!match) return hex ? `color-mix(in srgb, ${hex} ${alpha * 100}%, transparent)` : "transparent";
  const [, r, g, b] = match;
  return `rgba(${parseInt(r, 16)},${parseInt(g, 16)},${parseInt(b, 16)},${alpha})`;
}

/* --------------------------------------------------------------------------
   Eksen saatleri OKUYUCUNUN saatini göstermeli.

   lightweight-charts zaman değerlerini UTC olarak basar; bu yüzden her bara
   günün ofseti eklenir (DST sınırı grafik içinde değişse bile doğru). Ofset
   gün bazında önbelleklenir.

   Hangi dilim: Türkçe okuyanda İstanbul, İngilizcede New York. Sayının
   kendisi değişmiyor, yalnızca eksende hangi duvar saatiyle okunduğu
   değişiyor — "16:30 açılış" Türkiye'de gerçekten 16:30'dur.
   -------------------------------------------------------------------------- */

/** "12 Haz 2026 – 24 Ara 2026": seçilen dönemden kısa serinin gerçek aralığı. */
function spanLabel(from: number, to: number, locale: string): string {
  const day = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
  return `${day.format(new Date(from * 1000))} \u2013 ${day.format(new Date(to * 1000))}`;
}

function shiftBarsToZone(bars: Bar[], zone: string): Bar[] {
  let cachedDay = "";
  let cachedOffset = 0;
  return bars.map((bar) => {
    const day = new Date(bar.time * 1000).toISOString().slice(0, 10);
    if (day !== cachedDay) {
      cachedDay = day;
      cachedOffset = zoneOffsetSeconds(bar.time, zone);
    }
    return { ...bar, time: bar.time + cachedOffset };
  });
}

/** Çizim süresi — mini grafiklerin çizilişiyle AYNI: 1000 ms, marka eğrisi
 *  (MotionExperience → `.spark-line`). 700 ms denendi: eğri önden yüklü
 *  olduğu için çizginin %90'ı 133. ms'de açılmıştı ve çizim "çiziliyor"
 *  gibi değil "belirdi" gibi okunuyordu (ölçüldü, NVDA 1A). */
/** Canlı yoklama aralığı — sunucudaki gün içi bar önbelleğiyle (60 sn) aynı. */
const LIVE_POLL_MS = 60_000;
const PLOT_REVEAL_MS = 1000;

/**
 * Aralık ya da görünüm değişince seri soldan sağa ÇİZİLİYOR.
 *
 * Sitenin mini grafikleri (`.spark-line`) görünüme girince kendini çiziyor;
 * büyük grafik ise her aralıkta tek karede yerine geçip yalnızca
 * soluklaşarak geliyordu (`chart-in`, 0,32 sn). Aynı dil burada da:
 * okuyucu yeni dönemin şeklini zaman yönünde okuyor.
 *
 * MASKE DEĞİL, KIRPMA. Üstünden kayan zemin renginde bir perde seçilmedi:
 * grafiğin zemini saydam ve panel yüzeyi koyu temada yarı saydam, yani
 * perdenin rengi zemini birebir tutmazdı ve kayan bir dikdörtgen görünürdü. Kırpma
 * L biçiminde: çizim alanı soldan açılıyor, fiyat ekseni (sağ) ve zaman
 * ekseni (alt) baştan görünür. Böylece okuyucu ölçeği çizgiden ÖNCE
 * görüyor. Eksen ölçüleri ilk çizimden önce 0 dönebildiği için bir sonraki
 * karede gerçek ölçülerle yeniden kuruluyor; zamanlama korunuyor.
 *
 * `fill: "backwards"`: bitince geride kırpma kalmıyor. Hareketi azaltan
 * okuyucuda hiç oynamıyor; soluklaşma (`chart-in`) yine var.
 */
function revealPlot(container: HTMLElement, chart: IChartApi): Animation | null {
  if (typeof container.animate !== "function") return null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;

  const frames = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const axisW = chart.priceScale("right").width();
    const axisH = chart.timeScale().height();
    const plotW = Math.max(0, w - axisW);
    const plotH = Math.max(0, h - axisH);
    const shape = (r: number) =>
      `polygon(0px 0px, ${r}px 0px, ${r}px ${plotH}px, ${plotW}px ${plotH}px, ${plotW}px 0px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px)`;
    return [{ clipPath: shape(0) }, { clipPath: shape(plotW) }];
  };

  const animation = container.animate(frames(), {
    duration: PLOT_REVEAL_MS,
    easing: EASE_BRAND,
    fill: "backwards",
  });
  requestAnimationFrame(() => {
    if (animation.playState === "running" && animation.effect instanceof KeyframeEffect) {
      animation.effect.setKeyframes(frames());
    }
  });
  return animation;
}

/**
 * 1G etiketinin GÜNÜ (31 Ekim): seri bugünün değilse "Bugün" yazmıyor.
 * Cumartesi 1G cumanın seansını çiziyor ve başlığı "Bugün"dü; okur cumanın
 * aralığını bugünün sanıyordu. Bugün değilse hafta günü ("Cuma Seansı").
 */
function dayRangeLabel(lastBarSec: number, todayLabel: string, locale: string, sessionDay?: string | null): string {
  // Gece açıldıktan sonra ET günü henüz değişmemiş olabilir. "Bugün" yerine
  // verinin günü, 04.00 sonrası ilk yeni barı beklerken de aynı kural.
  if (sessionDay !== undefined) {
    const day = etDateOf(lastBarSec);
    return day === sessionDay ? todayLabel : formatEtDateCompact(day, locale);
  }
  const et = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const barDate = new Date(lastBarSec * 1000);
  if (et(barDate) === et(new Date())) return todayLabel;
  const day = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { weekday: "long", timeZone: "America/New_York" }).format(barDate);
  return locale === "tr" ? `${day} Seansı` : `${day}'s Session`;
}
