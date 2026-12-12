import { seriesPath } from "@/components/stock/average-paths";
import type { VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Bar } from "@/lib/providers/types";
import { distancePct, ladderOf } from "@/lib/technical";
import { cn, formatEtDateMedium, formatPercent, formatPrice } from "@/lib/utils";
import { PriceChartScrub } from "./PriceChartScrub";
import { buildPriceChart, CHART_SESSIONS, priceTicks, type ChartLevel } from "./price-chart";
import styles from "./PriceChart.module.css";

/* Eski yerleşimin ölçüm kaydı. Mercekte iki satır arası en az pay, merceğin yüksekliğinin oranı. Satır
   22 piksel + 4–6 hava (fiyat çipi 26) = 26–28 piksel. Mercek masaüstünde
   çizimle aynı boy (340, CSS `--plot-h`; 12 satıra kadar adım ≥ 28).
   Telefonda en az 232 piksel ve satır sayısıyla UZAR (`--lens-h`): sahte
   AMD'de on seviye + fiyat 232'ye 21 piksel adımla sıkışıp üst üste
   biniyordu (ölçüldü, 390). */
/* Büyütme bu kattan azsa ne yazılır ne çizilir (bant tonu, kama yüzeyi):
   seviyeler grafiğin zaten büyük kısmını kaplıyorsa (sahte AMD/MU: 1,0–1,6
   kat) ton bütün çizimi griye boyuyor ve "büyütme" bir şey anlatmıyordu.
   Mercek ve bağ çizgileri yine durur. */

/**
 * KAPAĞIN KAHRAMANI: FİYAT GRAFİĞİ VE SEVİYELER AYNI EKSENDE (14 Kasım 2026,
 * görsel tur; sahibinin isteği: "gerçek bir tasarımcı gözünden").
 *
 * NEDEN. Teknik analiz sayfasında fiyatın geçmişi yoktu: destek, direnç,
 * bölge ve stop yalnız yatay bir ölçekte (`LevelScale`) ve dikey bir
 * merdivende (`PriceLadder`) duruyordu. Okur "160,71 desteği" sayısını
 * görüyor ama fiyatın oraya NEREDEN geldiğini, o seviyenin geçmişte kaç kez
 * tuttuğunu, ortalamaların üstünde mi altında mı kaldığını göremiyordu.
 * Artık son altı ayın günlük kapanış çizgisi, 20/50/200 günlük ortalamalar
 * ve yayındaki bütün seviyeler tek fiyat ekseninde. Bu grafik geldiği için
 * kapaktaki "Fiyat Ölçeği" şeridi ve sayfadaki "Fiyat Haritası" merdiveni
 * (aynı beş sayının iki ayrı çizimi) kalktı; sayılar `LevelList`te.
 *
 * VERİ. Hisse sayfasının "Hareketli Ortalamalar" panelinin çağırdığı
 * `getChartBars(symbol, "1Y", status)` (aynı istek, yeni sağlayıcı çağrısı
 * yok). Bar yoksa ya da seri bayatsa (`stale`) sayfa bu bileşeni HİÇ basmaz
 * ve eski ölçek kalır (`TechnicalCover`). Son nokta kotasyon: başlıktaki
 * fiyat ile çizginin ucu aynı sayı.
 *
 * DİL. İnce grafik: fiyat en koyu mürekkep 2 piksel, ortalamalar nötr ve
 * çizgi biçimiyle ayrışır (düz, kesik, noktalı; hisse sayfasındaki
 * `AveragesChart` ile aynı kural, renk yön taşıdığı için ortalamaya renk
 * verilmez). Seviyeler yatay kıl çizgi: destek/direnç nötr kesik, hedef
 * yükseliş, SAT'ın satış seviyesi ve stop düşüş renginde, alım bölgesi mavi
 * bant, stopun altı soluk düşüş yıkaması ("plan geçersiz" alanı). Sayısal
 * dikey eksen yok: eksenin kendisi seviyeler.
 *
 * SEVİYE MERCEĞİ (26 Kasım 2026; sahibinin sözü: "grafiğin sağ tarafı küçük
 * kalmış, saçma duruyor"). 14 Kasım'da seviyelerin adı ve fiyatı grafiğin
 * KENDİ ölçeğindeki yerlerine, 132 piksellik bir sütuna yazılıyordu. Fiyat
 * altı ayın tepesinden uzaksa bütün plan grafiğin dar bir bandına düşüyor:
 * canlıda MU (SAT, 615,28) altı seviye + fiyat 591–691 arasındaydı, bant
 * 340 piksellik çizimin alttaki ~50 pikseliydi; yedi 16 piksellik etiket
 * o bandın etrafına itilip yelpaze gibi eğik bağlarla asılıyordu ve planın
 * asıl bilgisi okunmuyordu. Artık sağ sütun KENDİ ölçeği olan bir mercek
 * (`buildPriceLens`): alanını yalnız seviyeler ve son fiyat kurar, grafikteki
 * bant (hafif ton) ile mercek arasındaki kama bandın büyütüldüğünü çizer;
 * merceğin içinde her seviye gerçek oranında, adı, fiyata uzaklığı
 * (`LevelList` ile aynı hesap, `distancePct`) ve fiyatıyla. Grafiğin ölçeği
 * DEĞİŞMEDİ: altı ayı kırpıp seviyeleri büyütmek geçmişi saklardı (tepeden
 * düşüş SAT'ın gerekçesi), iki ölçek iki ayrı soruya cevap veriyor.
 * Değerlendirilen öteki yol (y ölçeğini seviyelere odaklayıp tepeyi kesmek)
 * bu yüzden seçilmedi. Kama ve satırlardaki eğik bağlar artık büyütmenin
 * kendisi: dar banttan geniş merceğe açılıyorlar, birkaç piksellik itme
 * dışında satırlar gerçek yerinde. Telefonda kama yok: mercek grafiğin
 * ALTINDA tam genişlikte, bant grafikte aynı tonla işaretli.
 * Ölçüm `PriceChart.module.css` başında.
 *
 * HAREKET. Fiyat çizgisi `spark-line`, uç nokta `spark-dot`: sayfa
 * `MotionExperience` içinde ve onun kuralı geçerli (ilk ekrandaki çizim
 * sabit, ekranın altındaki görünüme girince bir kez soldan çizilir).
 * Grafik kapakta, yani çoğu açılışta ilk ekranda ve SON KAREDE durur
 * (ölçüldü, 1440×900: `getAnimations()` çizgide 0); dar ve kısa ekranda
 * katın altına düşerse girişte bir kez oynar. Sunucu son kareyi basar;
 * hareketi azaltanda hiç oynamaz. Ortalamalar, seviyeler ve mercek
 * hareketsiz (mercek bir ölçek, çizim değil).
 *
 * OKUMA. Üzerine gelince/dokununca o günün tarihi ve kapanışı
 * (`PriceChartScrub`, tek istemci adası); JS yoksa grafik eksiksiz.
 */
export function PriceChart({
  bars,
  price,
  entryLow,
  entryHigh,
  stop,
  targets,
  supports,
  resistances,
  verdict,
  priceLabel,
  locale,
  t,
}: {
  bars: readonly Bar[];
  price: number | null;
  entryLow: number | null;
  entryHigh: number | null;
  stop: number | null;
  targets: readonly number[];
  supports: readonly number[];
  resistances: readonly number[];
  verdict: VerdictKey;
  priceLabel: string;
  locale: Locale;
  t: Dictionary;
}) {
  const sellSide = verdict === "sell";
  const model = buildPriceChart(bars, price, ladderOf({ entryLow, entryHigh, stop, targets, supports, resistances }), sellSide);
  if (!model) return null;
  const v = t.technicalVisuals;
  const nameOf = (level: ChartLevel) => {
    switch (level.tone) {
      case "target":
        return t.technical.target.replace("{n}", String(level.order ?? 1));
      case "sellLevel":
        return v.chartSell.replace("{n}", String(level.order ?? 1));
      case "resistance":
        return t.technical.resistance;
      case "entry":
        return v.chartZone;
      case "support":
        return t.technical.support;
      case "stop":
        return t.technical.stop;
    }
  };
  const valueOf = (level: ChartLevel) =>
    level.high === undefined || level.high === level.price
      ? formatPrice(level.price, locale)
      : `${formatPrice(level.price, locale)}–${formatPrice(level.high, locale)}`;
  /* Uzaklık `LevelList` ile aynı hesap: bölgede en yakın kenara, içindeyse
     "Bölgede". Fiyat yoksa sütun boş kalır (tire duvarı yok). */
  const distanceOf = (level: ChartLevel) => {
    if (price === null || model.priceY === null) return "";
    const reference =
      level.high !== undefined ? (price > level.high ? level.high : price < level.price ? level.price : price) : level.price;
    const pct = distancePct(reference, price);
    if (pct === null) return "";
    return level.kind === "entry" && pct === 0 ? v.inZone : formatPercent(pct, locale, 1);
  };

  /* MU'da on seviyeyi tek tek sağa uzatan bağlantılar okumayı
     güçleştiriyordu. Aynı fiyat ekseni sabit kalır, yalnız seçilen
     seviye çizilir. Liste sırası fiyat sırasıdır (ladderOf). */
  const rows = model.levels.map((level, index) => ({
    key: `${level.kind}-${level.price}-${index}`,
    tone: level.tone,
    name: nameOf(level),
    distance: distanceOf(level),
    value: valueOf(level),
    y: level.y,
    top: level.yTop,
    bottom: level.yBottom,
  }));
  const pct = (fraction: number) => `${(fraction * 100).toFixed(4)}%`;
  const first = model.dates[0]!;
  const last = model.dates[model.dates.length - 1]!;
  const month = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", { month: "short", timeZone: "UTC" });
  const ticks = priceTicks(model.domain).map(({ value, y, digits }) => ({
    y, text: formatPrice(value, locale, { digits }),
  }));
  const note = model.closes.length === CHART_SESSIONS
    ? v.chartNote
    : `${formatEtDateMedium(first, locale)} – ${formatEtDateMedium(last, locale)} · ${v.chartDaily}`;

  return (
    <figure
      className={styles.chart}
      data-draw
      aria-label={v.chartLabel.replace("{from}", formatEtDateMedium(first, locale)).replace("{to}", formatEtDateMedium(last, locale))}
    >
      <PriceChartScrub
        key={`${first}:${last}:${locale}`}
        dates={model.dates}
        closes={model.closes}
        averages={model.averages.map(({ window, values }) => ({
          window, name: t.stock.movingAverageShort.replace("{n}", String(window)), values,
        }))}
        levels={rows}
        label={v.legendPrice}
        priceLabel={model.priceY !== null ? priceLabel : null}
        headings={{
          levels: v.levelsTitle, distance: t.technical.levelsNote, action: v.chartLevelAction,
          averages: t.technical.movingAverages,
        }}
        min={model.domain.min}
        max={model.domain.max}
        locale={locale}
        months={(
          <div className={styles.months} aria-hidden>
            {model.months.filter((tick) => tick.x > 0.04 && tick.x < 0.96).map((tick) => (
              <span key={tick.date} style={{ left: pct(tick.x) }}>
                {month.format(new Date(`${tick.date}T12:00:00Z`))}
              </span>
            ))}
          </div>
        )}
      >
        {ticks.map(({ y, text }) => (
          <span key={text} aria-hidden className={styles.tick} style={{ top: pct(y) }}>
            <span className="numeral">{text}</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.svg} aria-hidden focusable="false">
          {model.averages.map((average) => (
            <path key={average.window} data-window={average.window} d={seriesPath(average.values, model.domain)} />
          ))}
          <path className="spark-line" data-price="" d={seriesPath(model.closes, model.domain)} />
        </svg>
        {model.priceY !== null && <i className={cn("spark-dot", styles.dot)} style={{ top: pct(model.priceY) }} />}
      </PriceChartScrub>
      <figcaption className={styles.caption}>
        {note}
        {model.offScale > 0 && ` · ${v.chartOffScale.replace("{n}", String(model.offScale))}`}
      </figcaption>
    </figure>
  );
}
