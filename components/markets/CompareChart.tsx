"use client";

import { useMemo, useRef, useState } from "react";
import { cn, formatPercent, NO_VALUE } from "@/lib/utils";
import {
  SERIES_COLORS,
  SERIES_DASH,
  seriesColorOf,
  seriesDashOf,
} from "@/lib/chart-series";
import type { CompareSeries } from "@/lib/compare";
import { barKeyIndex } from "@/components/stock/chart-reading";
import { duoTicks } from "@/lib/duo-chart";
import { compareTimeline, nearestBarIndex } from "./CompareTimeline";
import styles from "./CompareChart.module.css";

/**
 * Normalize edilmiş karşılaştırma grafiği.
 *
 * İki hissenin fiyatını aynı eksende çizmek anlamsızdır: 800 dolarlık bir
 * hisse 40 dolarlık bir hissenin yanında düz çizgi gibi görünür. Bu yüzden
 * her seri kendi BAŞLANGICINA göre yüzdeye çevriliyor — hepsi sıfırdan
 * başlıyor ve grafikte okunan tek şey "dönem boyunca kim ne kadar getirdi".
 *
 * Renkler token'lardan gelir, hardcoded hex yok.
 *
 * NEDEN ARTIK İSTEMCİ BİLEŞENİ
 * ----------------------------
 * Önceden sunucuda çizilen saf bir SVG'ydi ve bu bilinçli bir tercihti:
 * istemciye hiç JS inmiyordu. Grafiğin okunabilirliği ise tek bir soruda
 * tıkanıyordu — "peki MAYIS'ta kim öndeydi?". Statik çizgide bunun cevabı
 * yok; sadece dönem sonu farkı okunuyordu, arada ne olduğu değil.
 *
 * Artık imleç grafiğin üzerinde gezerken dikey bir kılavuz çiziliyor ve o
 * ANDAKİ yüzdeler bir kartta sıralanıyor. Bedeli birkaç yüz baytlık
 * etkileşim kodu; karşılığı grafiğin asıl sorusuna cevap verebilmesi.
 *
 * FARKLI UZUNLUKTAKİ SERİLER: ORTAK ZAMAN EKSENİ.
 *
 * Burada her seri kendi nokta sayısına göre TÜM genişliğe yayılıyordu ve
 * imleç de bu yüzden "oran" olarak yorumlanıyordu. İkisi kendi içinde
 * tutarlıydı ama çizilen şey yanlıştı: 5Y aralığında AAPL'ın 261 barı ile
 * SPCX'in 11 barı (8 Haziran 2026'da halka açıldı) aynı x aralığına
 * yayılıyordu. SPCX'in Haziran 2026 noktası, AAPL'ın Ağustos 2021
 * noktasıyla AYNI DİKEYDE duruyordu; imleç kartı grafiğin ortasında "Şubat
 * 2024" yazarken SPCX için gösterdiği değer Temmuz 2026'ya aitti.
 *
 * Artık x ekseni takvim: tüm serilerin en erken ve en geç barı ortak alanı
 * kuruyor, her nokta kendi TARİHİNE göre yerleşiyor. Sonradan listelenen
 * bir hisse çizgiye ortadan başlıyor — ekranda gördüğün şey de tam olarak
 * bu. İmleç bir orana değil bir ANA karşılık geliyor; o an serinin
 * kapsamı dışındaysa o seri için okuma "—" oluyor, uydurma bir değer değil.
 *
 * Eski çağrı biçiminde zamansız seri indise göre çiziliyordu.
 * CompareSeries sözleşmesinde tarihler zorunlu, artık tarihsiz bir dizi
 * de diğerlerinin günlerine yayılmıyor.
 */

/* Seri tipi `lib/compare.ts`te: aynı şekli sunucu sayfası, toplu bar ucu ve
   bu bileşen birlikte kullanıyor ve üçü ayrı tanım tutamaz. (Eski çağıranlar
   için buradan yapılan yeniden dışa aktarım, okuyanı kalmadığı için kalktı.) */

/* Seri renkleri ve desenleri `lib/chart-series.ts`te — sunucu bileşenleri
   de aynı sabitleri okuyor, gerekçesi orada. */

const WIDTH = 720;
const HEIGHT = 200;
const PAD_Y = 12;

export function CompareChart({
  series,
  order,
  className,
  title,
  locale,
  readingLabel,
}: {
  series: CompareSeries[];
  /**
   * Sembollerin ADRESTEKİ sırası — renk buradan eşleniyor.
   *
   * BİR HATA DÜZELTMESİ: renkler `normalized` dizisinin indisinden
   * alınıyordu ve o dizi barı gelmeyen sembolü ELİYOR. Üç sembolden
   * ortadakinin barı gelmediğinde üçüncü sembol ikinci rengi çiziyor,
   * şeritteki anahtar ise (`seriesColorOf`, sembolden eşliyor) üçüncü
   * rengi gösteriyordu: grafikteki çizgiyle yanındaki renk anahtarı
   * birbirini tutmuyordu. Eşleme artık iki yerde de sembolün kendisinden.
   */
  order?: readonly string[];
  className?: string;
  title: string;
  locale: string;
  /** İmleç yokken kartın yerinde duran ipucu. */
  readingLabel?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  /* İmleç kısıtlaması: bekleyen kare ve o kareye yazılacak son konum. */
  const rafRef = useRef<number | null>(null);
  const pendingX = useRef<number | null>(null);

  const { days, lines } = useMemo(() => compareTimeline(series), [series]);
  const date = useMemo(() => new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }), [locale]);

  /* Renk sembolden; `order` verilmemişse eski indis davranışına düşülüyor. */
  const colorOf = (symbol: string, index: number) =>
    order
      ? seriesColorOf(order, symbol)
      : SERIES_COLORS[index % SERIES_COLORS.length];
  const dashOf = (symbol: string, index: number) =>
    order ? seriesDashOf(order, symbol) : SERIES_DASH[index % SERIES_DASH.length];

  /* Ortak zaman alanı, bütün serilerin kapsadığı en geniş aralık.
     Bir noktanın yatay yeri takvime göre, indise göre değil. */
  const first = days[0];
  const span = days[days.length - 1] - first;

  const geometry = useMemo(() => {
    /* TEK GEÇİŞ, YAYMA YOK. Burada `Math.min(...all, 0)` vardı ve `all`
       serilerin tüm noktalarının düzleştirilmiş hâli: 5Y aralığında dört
       sembol ≈ 5.000 nokta demek, yani her çizimde 5.000 argümanlı iki
       fonksiyon çağrısı. Çağrı yığınının argüman sınırına da yaklaşıyordu. */
    let min = 0;
    let max = 0;
    for (const { values } of lines) {
      for (const value of values.values()) {
        if (value < min) min = value;
        if (value > max) max = value;
      }
    }
    if (max === min) return { min: -1, span: 2, ticks: [0] };
    // Fiyat değişimleri çok küçükse aynı etiketi iki kez basma.
    const ticks = max - min < 0.04 ? [0] : duoTicks({ min, max });
    return { min, span: max - min, ticks };
  }, [lines]);

  /* YOL DİZELERİ ÖNBELLEKLİ. Her `pointermove` bir setState tetikliyor ve
     her çizimde seri yolları sıfırdan kuruluyordu — oysa geometri imlecin
     yerine hiç bağlı değil, yalnızca kılavuz çizgisi, noktalar ve okuma
     kartı değişiyor. 5Y'de dört sembol ≈ 5.000 nokta: parmak grafiğin
     üstünde gezerken saniyede yüzlerce kez 5.000 elemanlık dize birleştirme
     yapılıyordu. `yOf` aşağıda da duruyor (nokta ve kılavuz onu kullanıyor)
     ama yol dizeleri artık yalnızca veri ya da ölçek değişince kuruluyor. */
  const paths = useMemo(() => {
    const yAt = (value: number) =>
      PAD_Y + (1 - (value - geometry.min) / geometry.span) * (HEIGHT - PAD_Y * 2);
    return lines.map(({ values }) => {
      let open = false;
      let path = "";
      for (const day of days) {
        const value = values.get(day);
        if (value === undefined) {
          // Diğer serinin barı varken bu seri eksikse arayı çizgiyle doldurma.
          open = false;
          continue;
        }
        const x = ((day - first) / span) * WIDTH;
        path += `${open ? "L" : "M"}${x.toFixed(2)},${yAt(value).toFixed(2)}`;
        open = true;
      }
      return path;
    });
  }, [lines, days, first, span, geometry]);

  if (days.length < 2) return null;

  const yOf = (value: number) =>
    PAD_Y + (1 - (value - geometry.min) / geometry.span) * (HEIGHT - PAD_Y * 2);

  /* Tarih ORTAK EKSENDEN okunuyor. Eskiden en çok noktası olan serinin
     tarihini almak kısa serilerle uyuşmuyordu. Sonra her seri için kendi
     en yakın barı seçildi. Bu da eksik günde komşu seansın yüzdesini
     veriyordu. Artık imleç tek bir gerçek güne oturuyor. Seri o gün henüz
     yoksa veya seans eksikse değeri ve noktası yok. */
  const day = active !== null ? days[active] : undefined;
  const fraction = day === undefined ? null : (day - first) / span;
  /* UTC'DE OKUNUR (20 Ekim). Günlük barın damgası ET gece yarısı
     (04:00/05:00Z); okuyucunun diliminde UTC−5…−8'de bir ÖNCEKİ
     güne kayıyor ve kart, hemen altındaki kapsam künyesinden
     (`coverageNote`, lib/compare.ts — aynı ders) bir gün geri
     yazıyordu. Karşılaştırma aralıklarının hepsi günlük ya da
     haftalık bar. */
  const reading = day === undefined ? null : {
    date: date.format(day * 86400000),
    values: lines.map(({ symbol, values }, index) => ({
      symbol,
      color: colorOf(symbol, index),
      value: values.get(day) ?? null,
    })),
  };

  /* KARE BAŞINA EN FAZLA BİR GÜNCELLEME. `pointermove` kısıtlanmamıştı ve
     120 Hz ekranlarda saniyede o kadar setState çağrılıyordu; ekran zaten
     kareden hızlı boyanamıyor, fazlası boşa iş. Bekleyen kare varken yeni
     konum yalnızca ref'e yazılıyor. */
  function updateFromClientX(clientX: number) {
    pendingX.current = clientX;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const x = pendingX.current;
      const rect = frameRef.current?.getBoundingClientRect();
      if (x === null || !rect || rect.width === 0) return;
      const f = (x - rect.left) / rect.width;
      setActive(nearestBarIndex(days, first + f * span));
    });
  }

  function clearReading() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingX.current = null;
    setActive(null);
  }

  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      {/* Eski 520 piksel tabanlı grafikte 390 ekrandaki 328 piksellik
          kabın dışında dönemin %38’i kalıyordu. Görünür kaydırma çubuğu
          ile klavye odağı (WCAG 2.1.1) kaydırmayı mümkün kılmıştı. Artık
          tam dönem kaba yayılıyor ve yatay sürükleme gerçek barları okuyor.
          Dikey kaydırma sayfada kalır, klavye de aynı okuma kartını açar. */}
      <div className={styles.body}>
        <div
          ref={frameRef}
          className={styles.plot}
          tabIndex={0}
          role="group"
          aria-label={title}
          onPointerMove={(event) => updateFromClientX(event.clientX)}
          onPointerDown={(event) => updateFromClientX(event.clientX)}
          onPointerLeave={(event) => { if (event.pointerType !== "touch") clearReading(); }}
          onPointerCancel={clearReading}
          onBlur={clearReading}
          onKeyDown={(event) => {
            if (event.altKey || event.metaKey || event.ctrlKey) return;
            const next = barKeyIndex(event.key, active, days.length, event.shiftKey);
            if (next === undefined) return;
            event.preventDefault();
            clearReading();
            setActive(next);
          }}
        >
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            width="100%"
            height={HEIGHT}
            preserveAspectRatio="none"
            aria-hidden
            className="block w-full"
          >
            {/* Sıfır çizgisi bütün serilerin ortak başlangıcı. */}
            {geometry.ticks.map((tick) => (
              <line
                key={tick}
                x1={0}
                x2={WIDTH}
                y1={yOf(tick)}
                y2={yOf(tick)}
                stroke={tick === 0 ? "var(--line-strong)" : "var(--line-soft)"}
                strokeDasharray={tick === 0 ? "3 3" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {fraction !== null && (
              <line
                x1={fraction * WIDTH}
                x2={fraction * WIDTH}
                y1={0}
                y2={HEIGHT}
                stroke="var(--line-strong)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            )}

            {lines.map((entry, index) => {
              const color = colorOf(entry.symbol, index);
              return (
                <path
                  key={entry.symbol}
                  /* Çizgi soldan ÇİZİLİYOR — mini grafiklerin dili
                     (globals.css → .spark-line). Aralık değişince grafik
                     yeniden kuruluyor (CompareLive, `key`), yeni eklenen
                     sembolün çizgisi de kendi başına çiziliyor. */
                  className={cn("spark-line", styles.line)}
                  opacity={!focus || focus === entry.symbol ? 1 : 0.18}
                  d={paths[index]}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray={dashOf(entry.symbol, index)}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>

          {/* Kılavuzun her seriyi kestiği nokta. SVG'nin yatay esnemesi
              daireyi elipse çevirdiğinden nokta HTML; kapsam dışında yok. */}
          {reading && fraction !== null && reading.values.map((row) => row.value === null ? null : (
            <span
              aria-hidden
              key={row.symbol}
              className={styles.dot}
              style={{ left: `${fraction * 100}%`, top: `${(yOf(row.value) / HEIGHT) * 100}%`, borderColor: row.color }}
            />
          ))}

          {/* Okuma kartı dar grafikte taşmasın diye karşı köşeye yaslanır. */}
          {reading && (
            <div
              /* KART SAYDAM DEĞİL. `bg-surface-elevated` bir yüzey tonu,
                 örtü değil: arkasındaki grafik çizgileri kartın içinden
                 geçiyor ve sayılar okunmuyordu. Gölge de `shadow-lg` ile
                 Tailwind varsayılanındaydı (siyah %10) — projenin tek gölge
                 token'ını baypas ediyor ve koyu temada hiç görünmüyordu.
                 Kardeş örtüler (AddToCalendar, SearchCommand, AccountMenu)
                 zaten bu ikiliyi kullanıyor. */
              className="pointer-events-none absolute top-2 z-10 rounded-(--radius-md) border border-line bg-overlay-surface px-3 py-2 shadow-(--shadow-floating)"
              aria-hidden
              style={fraction !== null && fraction > 0.5 ? { left: 0 } : { right: 0 }}
            >
              {reading.date && (
                <p className="numeral mb-1.5 text-nano text-muted">
                  {reading.date}
                </p>
              )}
              <div className="flex flex-col gap-1">
                {reading.values.map((row) => (
                  <div
                    key={row.symbol}
                    className="flex items-center gap-2 whitespace-nowrap text-tiny"
                  >
                    <span
                      aria-hidden
                      className="block size-2 shrink-0 rounded-full"
                      style={{ background: row.color }}
                    />
                    <span className="numeral font-bold text-strong">
                      {row.symbol}
                    </span>
                    <span
                      className={cn(
                        "numeral ml-auto font-semibold",
                        row.value === null
                          ? "text-muted"
                          : row.value > 0
                            ? "text-up"
                            : row.value < 0
                              ? "text-down"
                              : "text-muted",
                      )}
                    >
                      {/* İŞARET ELLE BASILMIYOR: `formatPercent` artı/eksiyi
                          kendisi yazıyor ve buradaki `+` ile birleşince
                          "++%23,6" çıkıyordu. */}
                      {/* `toFixed(1)}%` iki şeyi birden bozuyordu: ondalık
                          ayracı Türkçede virgül olmalıyken nokta çıkıyor ve
                          yüzde işareti sayıdan SONRA yazılıyordu — Türkçede
                          önce gelir. Bileşen `locale`ı zaten alıyor ve
                          tarihi onunla biçimlendiriyordu. */}
                      {/* Kapsam dışında tire: o an seri henüz işlem
                          görmüyordu ve ona bir yüzde atfetmek uydurma
                          olurdu. */}
                      {row.value === null
                        ? NO_VALUE
                        : formatPercent(row.value, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div aria-hidden className={cn("numeral", styles.scale)}>
          {geometry.ticks.map((tick) => (
            <span key={tick} className={styles.tick} style={{ top: `${(yOf(tick) / HEIGHT) * 100}%` }}>
              {tick === 0 ? "0" : formatPercent(tick, locale, Number.isInteger(tick) ? 0 : geometry.span < 1 ? 2 : 1)}
            </span>
          ))}
        </div>
        <div className={cn("numeral", styles.axis)}>
          <span>{date.format(first * 86400000)}</span>
          <span>{date.format(days[days.length - 1] * 86400000)}</span>
        </div>
      </div>
      <p role="status" className="sr-only">
        {reading && [reading.date, ...reading.values.map((row) => `${row.symbol} ${formatPercent(row.value, locale)}`)].join(", ")}
      </p>

      {/* Künye dönem SONU farkını gösterir; imleç kartı ara anları.
          İkisi birbirinin yerine geçmiyor, biri özet biri detay. */}
      <figcaption className={cn("text-small", styles.key)}>
        {lines.map((entry, index) => {
          const last = entry.last;
          return (
            <button
              key={entry.symbol}
              type="button"
              disabled={lines.length === 1}
              aria-pressed={focus === entry.symbol}
              className={styles.symbol}
              onClick={() => setFocus(focus === entry.symbol ? null : entry.symbol)}
            >
              {/* Anahtar bir NOKTA değil çizgi örneği: kesikli seriler
                  ancak böyle ayırt ediliyor. */}
              <svg aria-hidden width="16" height="6" className="block shrink-0">
                <line
                  x1="0"
                  y1="3"
                  x2="16"
                  y2="3"
                  stroke={colorOf(entry.symbol, index)}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={dashOf(entry.symbol, index)}
                />
              </svg>
              <span className="numeral font-bold text-strong">
                {entry.symbol}
              </span>
              <span
                className={cn(
                  "numeral font-semibold",
                  last > 0 ? "text-up" : last < 0 ? "text-down" : "text-muted",
                )}
              >
                {/* İşaret `formatPercent` içinde; elle `+` eklemek
                    "++%181,9" üretiyordu. */}
                {formatPercent(last, locale, 1)}
              </span>
            </button>
          );
        })}
        {readingLabel && (
          <span data-hint className="ml-auto text-tiny text-muted">{readingLabel}</span>
        )}
      </figcaption>
    </figure>
  );
}
