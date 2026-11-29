import { rollingAverage, seriesDomain, seriesPath, seriesY } from "@/components/stock/average-paths";
import type { Dictionary, Locale } from "@/lib/i18n";
import { barDate } from "@/lib/period-returns";
import type { Bar } from "@/lib/providers/types";
import { formatEtDateMedium, formatPrice } from "@/lib/utils";
import craft from "./craft.module.css";

/**
 * Fiyat ve ortalamaların bir yıllık yolu — Hareketli Ortalamalar kartının
 * çizimi (10 Kasım 2026, görsel kalite turu).
 *
 * NEDEN VAR. Kart üç ortalamanın yalnız BUGÜNKÜ değerini yazıyordu: fiyatın
 * 200 günlüğün altına yeni mi indiği, aylardır mı orada olduğu okunmuyordu.
 * Kart ayrıca kolonun kısa parçasıydı ve dibinde 83 piksel (canlıda
 * 80–150) boş zemin kalıyordu. Çizim aynı barlardan kuruluyor (kartın zaten
 * çektiği `getChartBars(symbol, "1Y")`, yeni istek yok) ve artan yeri O
 * alıyor: `flex:1`, yani boşluk esnetilmiyor, çizimle doluyor.
 *
 * DİL. İnce grafik: fiyat en koyu mürekkep, ortalamalar nötr ve çizgi
 * biçimiyle ayrışıyor (düz, kesik, noktalı) — renk yön taşıdığı için
 * ortalamaya renk verilmiyor (yönü cetveldeki çentik ve listedeki yüzde
 * söylüyor). Eksen yok: kesin sayılar altındaki listede; burada yalnız
 * dönemin iki ucu yazılı. Çizim `aria-hidden`.
 *
 * HAREKET. Yollar `spark-line`: görünüme girince soldan bir kez çizilir
 * (`MotionExperience` SVG'yi izler). Sunucu son kareyi basar.
 *
 * `preserveAspectRatio="none"` + `non-scaling-stroke`: kutu hangi boya
 * gerilirse gerilsin çizgi kalınlığı sabit kalır.
 *
 * DEĞER ÇİZGİNİN UCUNDA (29 Kasım 2026, Görsel Tur 7; sahibinin sözü:
 * "her şey daha görsel ve daha görünebilir olsun, tekrarları da azaltalım").
 * Kartta aynı dört sayı üç kez duruyordu: üstteki çentik cetveli (200G /
 * 100G / 50G / fiyat), çizimin lejantı ve alttaki tablo. Cetvel ve tablo
 * kalktı; ortalamaların değeri artık çizginin bittiği yerde, sağdaki
 * etiket sütununda ("50G 343,48 $"), etiketin önündeki kısa çizgi lejantın
 * işini görüyor (düz, kesik, noktalı). Yakın ortalamaların etiketleri
 * üst üste binmesin diye aralarında en az `LABEL_GAP` yüzde (plot ~100
 * piksel tabanında ~14 piksel) bırakılıyor; etiket kendi çizgisinden
 * birkaç piksel kayabilir ama sırası (yukarıdaki yukarıda) korunuyor.
 */
const WINDOWS = [50, 100, 200] as const;
/** İki etiket arası en az bu kadar (çizim yüksekliğinin yüzdesi). */
const LABEL_GAP = 16;

/** Etiketleri sıralı tutarak araya en az `gap` koy; 0–100'ün dışına taşırma. */
function spreadLabels(ys: number[], gap: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const placed = order.map((o) => o.y);
  for (let k = 1; k < placed.length; k++) placed[k] = Math.max(placed[k]!, placed[k - 1]! + gap);
  const overflow = placed.length > 0 ? placed[placed.length - 1]! - 100 : 0;
  if (overflow > 0) for (let k = placed.length - 1; k >= 0; k--) {
    placed[k] = k === placed.length - 1 ? 100 : Math.min(placed[k]!, placed[k + 1]! - gap);
  }
  const out = new Array<number>(ys.length);
  order.forEach((o, k) => { out[o.i] = Math.max(0, placed[k]!); });
  return out;
}

export function AveragesChart({ bars, price, locale, t }: { bars: Bar[]; price: number | null; locale: Locale; t: Dictionary }) {
  const closes = bars.map((bar) => bar.close);
  /* Son nokta KOTASYON (kartın "Son Fiyat" satırı ve cetvelle aynı sayı):
     son barın kapanışı ile son işlem tanımı gereği farklı. */
  const priceSeries: number[] = price !== null && closes.length > 0 ? [...closes.slice(0, -1), price] : closes;
  const averages = WINDOWS.map((window) => ({ window, values: rollingAverage(closes, window) }));
  const drawn = averages.filter((a) => a.values.some((v) => v !== null));
  const domain = seriesDomain([priceSeries, ...drawn.map((a) => a.values)]);
  if (!domain || priceSeries.length < 20) return null;
  const last = priceSeries[priceSeries.length - 1]!;
  const ends = drawn
    .map((a) => ({ window: a.window, value: a.values[a.values.length - 1] ?? null }))
    .filter((e): e is { window: (typeof WINDOWS)[number]; value: number } => e.value !== null);
  const labelYs = spreadLabels(ends.map((e) => seriesY(e.value, domain)), LABEL_GAP);
  return (
    <figure className={craft.maChart} aria-hidden>
      <div className={craft.maStage}>
      <div className={craft.maPlot}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={craft.maSvg}>
          {drawn.map((a) => (
            <path key={a.window} className="spark-line" data-window={a.window} d={seriesPath(a.values, domain)} />
          ))}
          <path className="spark-line" data-price="" d={seriesPath(priceSeries, domain)} />
        </svg>
        <i className={`spark-dot ${craft.maDot}`} style={{ top: `${seriesY(last, domain)}%` }} />
      </div>
      <ul className={craft.maEnds}>
        {ends.map((e, i) => (
          <li key={e.window} data-window={e.window} style={{ top: `${labelYs[i]}%` }}>
            <b>{t.stock.movingAverageShort.replace("{n}", String(e.window))}</b>
            <span className="numeral">{formatPrice(e.value, locale, { currency: true })}</span>
          </li>
        ))}
      </ul>
      </div>
      {/* Lejant kalktı: fiyat en koyu çizgi (ucunda nokta), ortalamaların adı
          ve biçimi sağdaki etikette. Altta yalnız dönemin iki ucu. */}
      <figcaption className={craft.maCaption}>
        <span className="numeral">{formatEtDateMedium(barDate(bars[0]!), locale)}</span>
        <span className="numeral">{formatEtDateMedium(barDate(bars[bars.length - 1]!), locale)}</span>
      </figcaption>
    </figure>
  );
}
