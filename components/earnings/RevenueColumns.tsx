import type { CSSProperties } from "react";
import { ChartFooter, type FooterStat } from "@/components/earnings/ChartFooter";
import { consecutiveQuarters, quarterGaps, yearAgoIndex } from "@/components/earnings/quarter-gaps";
import { cn, formatPercent } from "@/lib/utils";
import styles from "@/components/earnings/EarningsReport.module.css";

/**
 * Çeyreklik gelir sütun grafiği — sunucuda çizilir, istemci JS'i yok.
 *
 * Tek seri, tek soru: "gelir hangi hızla büyüyor?" Sütunlar soldan sağa
 * koyulaşıyor (`--share-4` → `--share-1`): renk basamağı zamanı taşıyor, en
 * yeni çeyrek en koyu. Öngörü sütunu KESİKLİ çerçeveli ve içi boş — henüz
 * gerçekleşmemiş bir sayının dolu bir sütunla aynı ağırlıkta durması, o
 * sayıyı ölçülmüş gibi gösteriyordu.
 *
 * BİRİM BAŞLIKTA, sütunlarda değil. Her sütunun üstünde "1,9 Mr $" yazınca
 * altı çeyrekte altı kez aynı iki kelime tekrar ediyor ve sayının kendisi
 * kayboluyordu; başlıkta bir kez söyleyip sütunlarda çıplak sayı bırakmak
 * hem daha sessiz hem daha okunur.
 *
 * `note` YALNIZCA öngörü sütununda basılır — orada tek bir sayı değil bir
 * aralık ("10,3–10,8") gösterilmesi gerekiyor. Gerçekleşen sütunlarda not
 * yok sayılır: birkaç kayıtta ajan oraya yıllık değişimi yazmıştı ("▲ %5")
 * ve grafik gelirin kendisini hiç göstermeden beş kez değişim oranı basıyordu.
 * Değişim oranının yeri kartın altındaki künye (`ChartFooter`).
 *
 * Sayılar mono DEĞİL, tabular Archivo (`.numeral`): mono `.figure` metrik
 * kartlarına ait — grafikteki etiketler orada bir tablo satırı gibi değil,
 * çizimin parçası gibi durmalı.
 *
 * Arkadaki yatay ızgara çizgileri sütun yüksekliklerini kıyaslanabilir
 * kılıyor: çizgisiz bir grupta "bu ötekinin iki katı mı" sorusu gözle
 * cevaplanmıyordu.
 *
 * Etiketler SVG dışında, HTML olarak basılıyor: SVG `<text>` font yüklenene
 * kadar ölçüsüz kalıyor ve sütunun üstünde kayıyor (skor halkasındaki
 * sayının HTML olmasıyla aynı gerekçe).
 */

type RevenueBar = {
  label: string;
  value: number;
  projected?: boolean | null;
  /** Öngörü sütununun üstünde yazan ARALIK metni ("10,3–10,8"); gerçekleşen
      sütunlarda yok sayılır, orada her zaman değerin kendisi yazılır. */
  note?: string | null;
};

/** Sütun renkleri, en eskiden en yeniye — beşten fazlası en koyuda kalır. */
const SHADES = [
  "var(--share-4)",
  "var(--share-4)",
  "var(--share-3)",
  "var(--share-2)",
  "var(--share-1)",
] as const;

/**
 * Çizim alanının EN AZ yüksekliği — sabit değil, taban.
 *
 * Sabitken bir kural çiğneniyordu: yan yana duran iki kart aynı hizada
 * bitmeli. Sütun grafiği sabit boyda olduğu için düzen kartları germekten
 * vazgeçmişti (`items-start`) ve komşusundan kısa kaldığında ikisi farklı
 * yerde bitiyordu. Germe bir kez denenmiş ve geri alınmıştı çünkü fazla
 * alan grafiğe değil, dönem etiketleriyle alt künye arasına ölü boşluk
 * olarak dağılıyordu — panelin ortasında sebepsiz bir delik.
 *
 * Artık çizim alanı esniyor: kart uzadıkça sütunlar da uzuyor, boşluk
 * kalmıyor ve iki kart aynı hizada bitiyor. Sütun yükseklikleri piksel
 * yerine YÜZDE veriliyor (aşağıdaki `calc`), yani oran her boyda korunuyor.
 */
const MIN_CHART_HEIGHT = 248;

/**
 * Sütunun üstündeki değer etiketinin kapladığı şerit: 18px kutu + 6px boşluk.
 * Yüzde hesabı bu şeridi düşerek yapılıyor ki en uzun sütun tam tepeye
 * değsin, etiketi de üstünde kalsın.
 */
const LABEL_BAND = 24;
/** Izgara çizgisi oranları; taban çizgisini alttaki hairline zaten veriyor. */
const GRID = [1, 0.75, 0.5, 0.25];
/**
 * Sütun genişliğinin ÜST sınırı.
 *
 * Sütunlar hücrenin tamamını kaplıyordu: 600 piksellik bir kartta altı
 * çeyrek demek 90 piksel eninde, 150 piksel boyunda sütunlar demek — grafik
 * tombul duruyor ve yükseklik farkları eziliyordu. Sınır konunca sütun dar
 * kalıyor, artan yer boşluğa gidiyor ve oran karnedekine dönüyor. Dar
 * ekranda hücre bu sınırın altına düştüğünde sınır kendiliğinden devre
 * dışı kalır (`max-width`), sütun hücreyi doldurur.
 */
const MAX_BAR_WIDTH = 78;

/**
 * Sütun ızgarasının biçimi — İKİ ızgarada da birebir aynı olmak zorunda.
 *
 * Sütunlar ve altlarındaki dönem etiketleri ayrı iki `<ul>`: aradaki yatay
 * kural kesintisiz bir çizgi olmalı, sütun sütun bölünmüş parçalar değil.
 * Ama ayrı olmaları hizayı elle tutmayı gerektiriyordu ve tutulmamıştı —
 * sütun şeridinde sağ dolgu ve öngörü nefesi vardı, etiket şeridinde yoktu.
 * Tek sabit ikisini birden besliyor; biri değişirse öteki kendiliğinden
 * değişir.
 */
const GRID_SHAPE = "gap-1.5 pr-2 sm:gap-2 sm:pr-3";

/** Öngörü sütununun komşusundan aldığı nefes — margin değil dolgu, gerekçe altta.
    TELEFONDA YOK (19 Aralık 2026, Mobil Tur): 390'da hücre ~45 piksel ve 6
    piksellik nefes "1Ç27Ö" etiketini 39 piksele sıkıştırıyordu (etiket 40);
    öngörü sütununu türü olarak kesikli çerçeve ve mavi zaten ayırıyor. */
const PROJECTED_INSET = "sm:pl-3";

/** Eksik çeyrek kırılmasının sütun genişliği. */
const GAP_TRACK = "12px";

/** Büyüme çipinin yüzdesi — bir ondalık. */
const GROWTH_DIGITS = 1;

/** Metinler okuyucunun dilinde gelir. */
type RevenueColumnLabels = {
  /** "Çeyreklik" — okuma satırındaki çeyrekten çeyreğe değişim. */
  qoq: string;
  /** "Yıllık" — bir yıl önceki aynı çeyreğe göre. */
  yoy: string;
  /** "Eksik Çeyrek" — kırılmanın ekran okuyucu adı. */
  missing: string;
};

/** İki gelir arasındaki yüzde değişim; önceki sıfır ya da eksiyse yok. */
function growth(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}
export function RevenueColumns({
  bars,
  title,
  legendActual,
  legendProjected,
  format,
  formatMoney,
  labels,
  footer = [],
  locale,
  className,
}: {
  bars: RevenueBar[];
  /** Birimi de taşır: "Çeyreklik Gelir (milyar $)". */
  title: string;
  legendActual: string;
  legendProjected: string;
  /** Sütun üstündeki ÇIPLAK sayı — birim başlıkta, burada değil. */
  format: (value: number) => string;
  /** Okuma satırındaki BİRİMLİ tutar ("6,76 Mr $"): satır tek başına okunuyor. */
  formatMoney: (value: number) => string;
  labels: RevenueColumnLabels;
  footer?: FooterStat[];
  /** ChartFooter'a geçer — not satırının Title Case'i dile bağlı. */
  locale: string;
  className?: string;
}) {
  if (bars.length === 0) return null;

  const max = Math.max(...bars.map((bar) => bar.value));
  if (!Number.isFinite(max) || max <= 0) return null;

  const actualCount = bars.filter((bar) => !bar.projected).length;

  /* ---- Eksik çeyrek ve büyüme (24 Eylül) ----
     Sıfır tabanlı sütunlar dürüst ama büyümeyi OKUTMUYOR: ADBE'nin 5,99 ile
     6,76 arasındaki beş çeyreği 560 ile 633 piksel arasında — "hangi hızla
     büyüyor" sorusu gözle cevaplanmıyordu. Taban değişmiyor; altına her
     sütunun bir önceki çeyreğe göre değişimi yazılıyor. Oran YALNIZCA
     ardışık iki çeyrek arasında: boşluğun üstünden hesaplanan bir oran
     "çeyreklik" değil. Öngörü sütununun çipi şirketin orta noktasını son
     gerçekleşenle kıyaslıyor ve öngörü dilinde (mavi, kesikli). */
  const labelsOf = bars.map((bar) => bar.label);
  /* Okuma satırlarının kimliği etiketlerden: bileşen sunucuda çiziliyor
     (kanca yok) ve sayfada tek gelir grafiği var. */
  const uid = `revenue-${labelsOf.join("-").replace(/[^a-z0-9-]/gi, "")}`;
  const gaps = quarterGaps(labelsOf);
  const tracks = bars
    .flatMap((_, index) => (gaps[index] ? [GAP_TRACK, "minmax(0, 1fr)"] : ["minmax(0, 1fr)"]))
    .join(" ");
  const changes = bars.map((bar, index) =>
    index > 0 && consecutiveQuarters(bars[index - 1].label, bar.label)
      ? growth(bar.value, bars[index - 1].value)
      : null,
  );
  const yearly = bars.map((bar, index) => {
    const ago = yearAgoIndex(labelsOf, index);
    return ago >= 0 && !bars[ago].projected ? growth(bar.value, bars[ago].value) : null;
  });
  const latestActual = bars.reduce((found, bar, index) => (bar.projected ? found : index), -1);
  const readoutOf = (bar: RevenueBar, index: number) =>
    [
      bar.label,
      bar.projected ? (bar.note ?? formatMoney(bar.value)) : formatMoney(bar.value),
      changes[index] !== null && `${labels.qoq} ${formatPercent(changes[index], locale, GROWTH_DIGITS)}`,
      yearly[index] !== null && `${labels.yoy} ${formatPercent(yearly[index], locale, GROWTH_DIGITS)}`,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface-solid p-4 sm:p-5",
        styles.chartPanel,
        className,
      )}
    >
      <div className={cn(styles.chartHead, "flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5")}>
        <h2 className="text-read font-semibold text-strong">{title}</h2>
        <div className="flex items-center gap-3 text-tiny text-muted">
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 rounded-[2px]"
              style={{ background: "var(--share-1)" }}
            />
            {legendActual}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 rounded-[2px] border border-dashed border-primary"
            />
            {legendProjected}
          </span>
        </div>
      </div>

      {/* OKUMA SATIRI için ayrılmış yer — satırlar sütunların içinde
          (odak ve imleç onlara ait), buraya mutlak konumla iniyor. Yer
          baştan ayrılı: satır görünüp kaybolurken hiçbir şey kaymıyor. */}
      <div aria-hidden className={styles.readout} />

      {/* `flex-1` + taban yükseklik: kart komşusu yüzünden uzadığında fazla
          alanın tamamı buraya, yani grafiğe gidiyor. */}
      <div
        className={cn(styles.revenuePlot, "relative flex-1")}
        style={{ minHeight: MIN_CHART_HEIGHT + LABEL_BAND }}
      >
        {/* Izgara çizgileri de etiket şeridinin ALTINDAN başlıyor: çizim
            alanı neyse ızgara o. */}
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0"
          style={{ top: LABEL_BAND }}
        >
          {GRID.map((ratio) => (
            <span
              key={ratio}
              className="absolute inset-x-0 border-t border-line-soft"
              style={{ bottom: `${ratio * 100}%` }}
            />
          ))}
        </div>

        {/* Sütunlar CSS ızgarasıyla: SVG'de sabit genişlik varsayımı yapmadan
            her sütun eşit pay alıyor ve dar ekranda kendiliğinden daralıyor.
            Dar boşluk = kalın sütun; karnedeki oran. */}
        {/* Sağda iç dolgu: son sütun ÖNGÖRÜ sütunu ve etiketi sütundan geniş
            olduğu için ortalandığında sağa taşıyor. Dolgu o taşmayı yutuyor.
            Izgara çizgileri `inset-x-0` ile tam genişlikte kalıyor —
            onların kenara kadar gitmesi doğru. */}
        {/* `items-end` KALKTI: hücreler tam boy olmalı ki sütun yüzdesi
            (calc) doğru bir yüksekliğe göre çözülsün. Sütun zaten kendi
            içinde `justify-end` ile tabana yaslanıyor. */}
        <ul
          className={cn(styles.revenueBars, "relative grid h-full", GRID_SHAPE)}
          style={{ gridTemplateColumns: tracks }}
        >
          {bars.flatMap((bar, index) => {
            const ratio = Math.max(0.02, bar.value / max);
            const shade =
              SHADES[
                Math.min(SHADES.length - 1, SHADES.length - actualCount + index)
              ] ?? SHADES[SHADES.length - 1];
            const readoutId = `${uid}-readout-${index}`;
            const column = (
              <li
                key={`${bar.label}-${index}`}
                data-bar
                data-default={index === latestActual || undefined}
                /* Odaklanabilir: klavyeyle Tab her sütunu geziyor ve okuma
                   satırı o sütuna geçiyor; dokunmatikte dokunuş odak
                   veriyor, dışarı dokunmak bırakıyor. */
                tabIndex={0}
                aria-describedby={readoutId}
                className={cn(
                  "flex h-full flex-col justify-end",
                  /* Öngörü sütunu gerçekleşenlerden bir nefes uzakta durur:
                     kesikli çerçeve onu tür olarak ayırıyor ama komşusuna
                     bitişikken aynı serinin devamı gibi okunuyordu.

                     Nefes MARGIN değil DOLGU: margin `mx-auto`nun sol yarısını
                     eziyor ve sütunu hücrede ortalanmaktan çıkarıyordu.
                     Dolgu, hücrenin içini daraltıyor; içerideki kutu yine
                     ortalanıyor ve alttaki dönem etiketi aynı dolguyu alarak
                     birebir aynı yere düşüyor. */
                  bar.projected && PROJECTED_INSET,
                )}
              >
                {/* Sütunun kendi kutusu. Alttaki dönem etiketi de AYNI
                    ölçülerde bir kutuya giriyor (`mx-auto` + aynı üst sınır),
                    böylece hizalama iki ızgarada da yapısal olarak garanti —
                    elle verilen bir kaydırmaya bağlı değil. */}
                <div
                  className={cn("relative mx-auto flex h-full w-full flex-col justify-end gap-1.5", styles.revenueCell)}
                  style={{ maxWidth: MAX_BAR_WIDTH, "--label-band": `${LABEL_BAND}px` } as CSSProperties}
                >
                  {/* Etiket sütundan GENİŞ olabiliyor: öngörü sütununda tek
                      sayı değil bir aralık yazıyor ("18,0–18,2") ve sütun
                      390px'te ~50px kalıyor.

                      Bir dönem bu yüzden ilk sütun sola, son sütun sağa
                      ÇAPALANIYORDU; son sütunda üstüne elle bir kaydırma da
                      ekleniyordu. Sonuç, tam olarak kaçınılmak istenen şeydi:
                      öngörü etiketi kendi sütununun ortasında durmuyordu.

                      Artık istisnasız hepsi ortalı. Taşma iki yana simetrik
                      dağılıyor ve komşu sütunun ÜSTÜNDEKİ boş alana giriyor;
                      son sütunda şeridin sağ dolgusu, ilk sütunda panelin
                      kendi dolgusu onu yutuyor. */}
                  <div className="relative h-[18px] w-full">
                    <p
                      className={cn(
                        /* Mutlak konum: kutu akışta kaldığı sürece sütun
                           genişliğine sıkışıyor ve nowrap metin taşıp
                           ızgarayı bozuyordu. Sabit yükseklik sütun
                           hizasını koruyor. */
                        /* TEK VURGU (19 Aralık 2026, Mobil Tur): altı sütunun
                           altısı da 14/700 basılıyordu, bir sırada altı kalın
                           sayı. Son gerçekleşen çeyrek 600 ve mürekkepte;
                           ötekiler 500 gövde tonunda, öngörü mavide. */
                        "numeral absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap text-center text-small sm:text-base",
                        bar.projected
                          ? "font-medium text-primary"
                          : index === latestActual
                            ? "font-semibold text-strong"
                            : "font-medium text-body",
                      )}
                    >
                      {bar.projected
                        ? (bar.note ?? format(bar.value))
                        : format(bar.value)}
                    </p>
                  </div>
                  <div
                    data-motion-draw="bar"
                    /* İnce sütun (17 Ekim, CLAUDE.md "grafik dili ince"): hücre
                       genişliğinde dolu blok "tablo programı" gibi duruyordu;
                       18 piksele inip hücrenin ortasında duruyor.

                       ALANI DOLDUR (6 Kasım, sahibinin sözü: "çizgi grafikleri
                       alanı iyi kaplasın, minnacık kalmasınlar"). 1440'ta 600
                       piksellik kartta altı sütun 18 piksel kalınca hücrenin
                       %80'i boştu; grafik kartın ortasında birkaç kıl gibi
                       duruyordu. Sütun hücrenin %46'sı, en çok 36 piksel —
                       tombul blok (62) ile kıl (18) arasında; arkasında tam
                       boy KULVAR (`.revenueTrack`, `--line-soft`) yüksekliği
                       ölçekle okutuyor, sitenin "kulvar üstünde şerit" dili. */
                    className={cn(
                      "relative mx-auto w-[46%] min-w-[14px] max-w-[36px] rounded-t-[6px]",
                      styles.revenueBar,
                      bar.projected &&
                        "border border-dashed border-primary bg-primary-tint",
                    )}
                    style={{
                      /* Piksel değil YÜZDE: kart uzadıkça sütun da uzuyor ve
                         oranlar korunuyor. Etiket şeridi düşülüyor ki en uzun
                         sütun tam tepeye değsin. */
                      height: `calc((100% - ${LABEL_BAND}px) * ${ratio})`,
                      ...(bar.projected ? {} : { background: shade }),
                    }}
                  />
                </div>
                <p id={readoutId} className={cn(styles.readoutLine, "text-tiny font-medium text-body")}>
                  {readoutOf(bar, index)}
                </p>
              </li>
            );
            return gaps[index]
              ? [
                  <li key={`gap-${index}`} className={styles.revenueGap}>
                    <span className="sr-only">{labels.missing}</span>
                  </li>,
                  column,
                ]
              : [column];
          })}
        </ul>
      </div>

      {/* Dönem etiketleri sütunlarla AYNI ızgara geometrisini taşır: aynı
          sütun sayısı, aynı boşluk, aynı sağ dolgu, öngörü sütununda aynı
          iç dolgu ve içeride aynı üst sınırlı kutu. Bir dönem bu ızgarada
          sağ dolgu ve öngörü nefesi yoktu; alttaki "1Ç FY27Ö" ile üstündeki
          sütun birbirinden kayıyordu. İkisi tek bir sabitten besleniyor
          (GRID_SHAPE) ki biri değişip öteki unutulmasın. */}
      <ul
        className={cn("grid border-t border-line pt-2", GRID_SHAPE)}
        style={{ gridTemplateColumns: tracks }}
      >
        {bars.flatMap((bar, index) => [
          ...(gaps[index] ? [<li key={`gap-label-${index}`} aria-hidden />] : []),
          <li
            key={`${bar.label}-label-${index}`}
            className={cn(bar.projected && PROJECTED_INSET)}
          >
            {/* KESİLMİYOR, SARIYOR. Telefonda hücre ~41px kalıyor ve
                "1Ç FY27Ö" 11,5 puntoda ~52px: `truncate` onu "1Ç FY…"
                yapıyordu, yani grafiğin okunması için gereken tek bilgiyi —
                hangi çeyrek — siliyordu. Etiketler boşluktan doğal olarak
                iki satıra iniyor ("1Ç" / "FY27Ö") ve altı sütunda da aynı
                davrandığı için şerit hizalı kalıyor.

                Sütun kutusunun üst sınırı buraya UYGULANMIYOR: hizayı
                değiştirmiyor (ikisi de aynı hücrede ortalı) ama etiketi
                gereksiz yere daha da daraltırdı. */}
            <span
              className={cn(
                "block whitespace-nowrap text-center text-small font-medium leading-[1.25] tracking-[var(--track-title)]",
                bar.projected ? "text-primary" : "text-muted",
              )}
            >
              {bar.label}
            </span>
          </li>,
        ])}
      </ul>

      {/* BÜYÜME ŞERİDİ — çipler okuma satırının tekrarı olduğu için ekran
          okuyucudan gizli; aynı sayılar her sütunun kendi metninde. */}
      <ul
        aria-hidden
        className={cn("-mt-2 grid h-6 items-center", GRID_SHAPE)}
        style={{ gridTemplateColumns: tracks }}
      >
        {bars.flatMap((bar, index) => {
          const change = changes[index];
          const chip = (
            <li
              key={`${bar.label}-growth-${index}`}
              className={cn("flex justify-center", bar.projected && PROJECTED_INSET, bar.projected && "max-sm:pl-0")}
            >
              {change !== null && (
                <span
                  className={cn(
                    /* Telefonda dolgu 0 ve sıkı
                       aralık (28 Kasım, Tur 3): 360'ta "+ %13,5" çipi
                       sütununu 4,7, kesik kenarlı öngörü çipi 5,3 piksel
                       aşıyordu (ölçüldü, olc.mjs taşan↔ 390'da 2 → 0,
                       360'ta 5 → 0). Öngörü çipinin hücresi telefonda soldan dolgusuz
                       (`max-sm:pl-0`). Punto 12'nin altına inmez.
                       Canlı ölçüm (28 Kasım): Dell'de "+ %23,7" 360'ta 1,3
                       piksel taşıyordu (çip 44, sütun 41,5); harf aralığı
                       yetmedi. ≤ 379'da ONDALIKSIZ yazılır ("+%24"); tam
                       değer ekran okuyucuda ve geniş ekranda. */
                    /* TELEFONDA HAP DEĞİL, RENKLİ RAKAM (19 Aralık 2026,
                       Mobil Tur): altı dolgulu hap 390'da birbirine 4,6
                       piksel kalıyor ("+%7,2+%14,9+%33,3" tek şerit gibi
                       okunuyordu), 360'ta ondalıksız sürüm devreye
                       giriyordu. Telefonda dolgu ve çerçeve yok, ondalık
                       yok ("+%33"): sütun başına ~30 piksel, aralar ≥ 12.
                       Tam değer okuma satırında ve ekran okuyucuda. Geniş
                       ekranda hap yerinde. */
                    "numeral whitespace-nowrap rounded-xs text-nano font-medium leading-[18px] sm:px-1",
                    bar.projected
                      ? "text-primary sm:border sm:border-dashed sm:border-primary"
                      : change >= 0
                        ? "text-up sm:bg-up-wash"
                        : "text-down sm:bg-down-wash",
                  )}
                >
                  <span className="max-sm:hidden">{formatPercent(change, locale, GROWTH_DIGITS)}</span>
                  <span className="sm:hidden" aria-hidden>{formatPercent(change, locale, Math.abs(change) < 1 ? 1 : 0)}</span>
                </span>
              )}
            </li>
          );
          return gaps[index] ? [<li key={`gap-growth-${index}`} />, chip] : [chip];
        })}
      </ul>

      <ChartFooter stats={footer} locale={locale} />
    </section>
  );
}
