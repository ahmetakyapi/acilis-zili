import type { CSSProperties } from "react";
import { ChangePill } from "@/components/ui/primitives";
import type { Block } from "@/components/article/parse-blocks";
import { SIGNATURE_MAX_ITEMS, type SignatureBlock } from "@/lib/story-signature";
import { cn, directionOf, directionText, titleCaseLabel } from "@/lib/utils";
import styles from "./StorySignature.module.css";

/* ==========================================================================
   Arşiv kartının imza minyatürü (24 Ekim)

   Hangi bloğun seçildiği ve neden: `lib/story-signature.ts`. Burası yalnız
   çizim: SUNUCU BİLEŞENİ, istemci JS'i yok, görsel düz HTML + bir avuç
   satır içi genişlik. Liste 24-600 kart basıyor; her karta bir grafik
   kütüphanesi ya da hidratasyon bağlamak taramayı yavaşlatırdı.

   Yükseklik SABİT (`.sig`, 96 piksel): ızgara satırındaki kartların
   başlıkları aynı hatta başlasın. Akış dört, çubuk üç, rakam iki öğeye
   kadar; fazlası yazının içinde.

   Dil sitenin grafik diliyle aynı: ince kulvar (`--line-soft`) üstünde
   5 piksellik şerit, renk yalnız işaretten (yükseliş/düşüş), mavi yalnız
   akışın sıra işaretinde. Degrade yok — veri şeridi değil (CLAUDE.md).

   ÜÇ ÖLÇEK, TEK ÇİZİM (10 Kasım 2026, Mercek yeniden tasarımı). Aynı blok
   üç yerde çiziliyor: arşiv kartında (96 piksellik sabit kutu), satır boyu
   yatay kartta (kutu kartın boyunda, çizim büyür) ve kapakta (manşetin
   "Sayılarla" karoları; dört öğeye kadar). Ölçüler CSS değişkeni
   (`--sig-*`, StorySignature.module.css): yatay kartın kim olduğunu CSS
   biliyor (ayın son tek kartı `nth-child` ile seçiliyor), o yüzden ölçeği
   çizen değil KAP veriyor. Kapak ayrı: karo düzeni işaretlemeyi de
   değiştirdiği için `scale="cover"` ile söyleniyor.

   1 Aralık 2026: kapak KAROSUZ. Çizim manşetin gömük veri sütununun
   tepesinde (MercekIndex.tsx → LeadStory); her tür künye satırı (+ değişim
   hapı) ve hairline'la ayrılmış satırlar/defter olarak çiziliyor.
   Öncesi-sonrası iki orantılı şerit oldu (Shift); çubuklar ortak değer
   çubuğuna (`value-lane`/`value-bar`) geçti. Kart ölçeği aynı dilde
   küçültülmüş hâli: arşiv kartının "Sayılarla" kutusunda rakamlar aynı
   dikey hairline ile ayrılıyor.

   HAREKET: çubuk `bar-fill`, çizgi `spark-line` (globals.css sınıfları,
   TSX'te veriliyor; modül CSS'i globals keyframes adına ulaşamıyor —
   `.claude/rules/hareket.md` → Tuzaklar). Kap `data-draw` taşıyor: ekranın
   altındaki kart son karede bekler, görününce bir kez çizer (DrawGate).
   Sunucu son kareyi basıyor; JS yoksa ve hareket azaltılmışsa çizim bitmiş.
   ========================================================================== */

/** Kapakta çizilen en fazla öğe: manşetin veri sütunu dört satır taşıyor. */
const COVER_MAX = { flow: 4, bars: 4, stats: 4 } as const;

/**
 * Künyenin sağındaki değişim hapı — öncesi-sonrası ve grafik imzasında.
 *
 * KÜNYE + HAP TEK SATIR (1 Aralık 2026, sahibinin sözü: "sayı kısmı çok
 * saçma ve tuhaf durmuş, mesela ihracat kısmı"). Hap değerlerin arasında,
 * satırın sonunda yüzüyordu; artık çizimin başlığında, ne ölçüldüğünü
 * söyleyen künyenin hemen sağında: önce "ne", yanında "ne kadar değişti",
 * altında iki değerin çizimi. Yüzde ancak hesaplanabiliyorsa (öncesi-
 * sonrasında aynı birim; grafikte serinin ilk ve son kapanışı) basılır —
 * eldeki veriden, uydurma yok. Ortak hap (`ChangePill`).
 */
function headPill(block: SignatureBlock, series: readonly number[] | null | undefined): number | null {
  if (block.kind === "shift") return block.deltaPct;
  if (block.kind === "chart" && series && series.length > 1 && series[0] !== 0) {
    return ((series[series.length - 1] - series[0]) / Math.abs(series[0])) * 100;
  }
  return null;
}

export function StorySignature({
  block,
  locale,
  series,
  scale = "card",
}: {
  block: SignatureBlock;
  locale: string;
  /** `grafik` imzası için kapanış serisi; yoksa minyatür çizilmez. */
  series?: readonly number[] | null;
  /** `cover`: manşetin kahraman çizimi. Kart ve yatay kart ölçüyü CSS'ten alır. */
  scale?: "card" | "cover";
}) {
  const max = scale === "cover" ? COVER_MAX : SIGNATURE_MAX_ITEMS;
  const body = (() => {
    switch (block.kind) {
      case "flow":
        return <Flow block={block} max={max.flow} notes={scale === "cover"} />;
      case "shift":
        return <Shift block={block} />;
      case "bars":
        return <Bars block={block} max={max.bars} />;
      case "stats":
        return <Stats block={block} locale={locale} max={max.stats} />;
      case "chart":
        return series && series.length > 1 ? <Line series={series} /> : null;
    }
  })();
  if (!body) return null;
  const caption = block.kind === "chart" ? block.caption ?? block.symbol : block.label;
  const pill = headPill(block, series);

  return (
    /* `figure` + `figcaption`: kart bir bağlantı ve ekran okuyucu onu tek
       parça okuyor; minyatür künyesiyle birlikte o okumaya katılıyor. */
    <figure className={styles.sig} data-kind={block.kind} data-scale={scale} data-draw="">
      {(caption || pill !== null) && (
        <figcaption className={styles.caption}>
          {caption && <span className={styles.captionText}>{caption}</span>}
          {pill !== null && (
            <ChangePill
              changePct={pill}
              locale={locale === "en" ? "en" : "tr"}
              size="sm"
              className={styles.capPill}
            />
          )}
        </figcaption>
      )}
      {body}
    </figure>
  );
}

/* Akış — halkalar soldan sağa, aralarında ince kulvar. Numara mavi: sıra
   bilgisi etkileşim değil ama okuma yönü; yazıdaki akış bloğu da halkayı
   aynı mavi numarayla açıyor.

   KAPAKTA ADIMIN NOTU DA (29 Kasım 2026). Akış imzası ancak adımları notlu
   olunca seçiliyor (`flowCarriesData`); kapak notu adın altına basıyor —
   "Raf · 18 sunucu · 1,1 PB" — çünkü zincirin bilgisi adlarda değil
   değerlerde. Arşiv kartının 96 piksellik kutusunda not yok (yer yok,
   kırpılırdı); kart yalnız sırayı gösterir, değerler yazının içinde. */
function Flow({ block, max, notes = false }: { block: Extract<Block, { kind: "flow" }>; max: number; notes?: boolean }) {
  const items = block.items.slice(0, max);
  return (
    <ol className={styles.flow}>
      {items.map((item, index) => (
        <li key={index} className={styles.flowStep}>
          <span aria-hidden className={styles.flowRail}>
            <span className={cn("numeral", styles.flowNum)}>{index + 1}</span>
            {index < items.length - 1 && (
              <span className={styles.flowLane}>
                <span className={cn("bar-fill", styles.flowFill)} style={{ "--i": index } as CSSProperties} />
              </span>
            )}
          </span>
          <span className={styles.flowName}>{item.name}</span>
          {notes && item.note && <span className={cn("numeral", styles.flowNote)}>{item.note}</span>}
        </li>
      ))}
    </ol>
  );
}

/* Öncesi–sonrası — iki değer, İKİ ORANTILI ŞERİT (1 Aralık 2026).

   Önce tek satırdı: "17,26 Mr $ → 62,98 Mr $ +%264,9" ve altında dönem
   künyeleri; büyüklüğün kendisi okunmuyordu, okur iki rakamı kafasında
   kıyaslıyordu. Artık her dönem bir satır — künye solda, değer sağda,
   altında sıfırdan değere uzanan kalın şerit (`value-lane`/`value-bar`,
   `.claude/rules/arayuz.md` → "Büyüklük kalın yatay şeritle okunur"). Önce
   nötr (`--line-strong`), sonra yönünün renginde; ölçek ikisinin büyüğü.
   Şerit ancak iki değer AYNI BİRİMDE sayıya çevrilebiliyorsa (ayrıştırıcı
   o zaman `deltaPct` hesaplıyor): "52,5 Mr $" ile "19 Mn $" aynı ölçeğe
   konmaz, satırlar şeritsiz kalır. Değişim hapı künyede (`headPill`). */
function Shift({ block }: { block: Extract<Block, { kind: "shift" }> }) {
  const tone = directionOf(block.deltaPct);
  const from = block.from.value;
  const to = block.to.value;
  const comparable = block.deltaPct !== null && from !== null && to !== null;
  const peak = comparable ? Math.max(Math.abs(from), Math.abs(to)) || 1 : 1;
  const rows = [
    { key: "from", magnitude: block.from, value: from },
    { key: "to", magnitude: block.to, value: to },
  ] as const;
  return (
    <ul className={styles.shift} data-bars={comparable ? "" : undefined}>
      {rows.map((row, index) => (
        <li key={row.key} className={styles.shiftRow} data-role={row.key}>
          <span className={styles.shiftLabel}>{row.magnitude.label}</span>
          <span className={cn("numeral", styles.shiftValue, row.key === "to" && directionText(tone))}>
            {row.magnitude.display}
          </span>
          {comparable && row.value !== null && (
            <span aria-hidden className={cn("value-lane", styles.shiftLane)}>
              <i
                className={cn("value-bar bar-fill", styles.shiftBar)}
                data-tone={row.key === "to" ? tone : undefined}
                style={{ left: 0, width: `${(Math.abs(row.value) / peak) * 100}%`, "--i": index } as CSSProperties}
              />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/* Çubuk — ad ve değer üstte, 5 piksellik şerit kulvarda. Ölçek grubun en
   büyüğü; yalnız GÖSTERİLEN satırlardan, yazıdakiyle aynı kural. Nötr
   kipte (`::: bar notr`) renk yön söylemez, yazıdaki gibi. */
function Bars({ block, max }: { block: Extract<Block, { kind: "bars" }>; max: number }) {
  const items = block.items.slice(0, max);
  const peak = Math.max(...items.map((item) => Math.abs(item.value)), 0.01);
  return (
    <ul className={styles.bars}>
      {items.map((item, index) => (
        <li key={index} className={styles.barRow}>
          <span className={styles.barName}>{item.name}</span>
          <span className={cn("numeral", styles.barValue, block.neutral ? "text-strong" : directionText(directionOf(item.value)))}>
            {item.display}
          </span>
          {/* Ortak değer çubuğu (1 Aralık 2026; önce modülde 5 piksellik
              kopya dolgu): kulvar 5, çubuk 8. Dolgu `scaleX` ile dolar
              (`bar-fill`); sıra kademesi `--i`. */}
          <span aria-hidden className={cn("value-lane", styles.barLane)}>
            <i
              className={cn("value-bar bar-fill", styles.barFill)}
              data-tone={block.neutral ? "flat" : directionOf(item.value)}
              style={{ left: 0, width: `${(Math.abs(item.value) / peak) * 100}%`, "--i": index } as CSSProperties}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/* Rakam şeridi — iki rakam ve künyeleri; rakam kartın en iri metni değil
   (başlık o), bir kademe altında. Kapakta dört rakama kadar, 2 × 2 defter
   (1 Aralık 2026; önce dört ayrı karo). */
function Stats({ block, locale, max }: { block: Extract<Block, { kind: "stats" }>; locale: string; max: number }) {
  const items = block.items.slice(0, max);
  return (
    <dl className={styles.stats} data-count={items.length}>
      {/* Künye `dt`, rakam `dd`: ekran okuyucu "Toplam Tutar, 4,2 Mr $"
          diye okuyor; gözde rakam üstte (`column-reverse`). */}
      {items.map((item, index) => (
        <div key={index} className={styles.stat}>
          <dt className={styles.statNote}>{titleCaseLabel(item.note, locale)}</dt>
          <dd className={cn("numeral", styles.statValue)}>{titleCaseLabel(item.value, locale)}</dd>
        </div>
      ))}
    </dl>
  );
}

/* Grafik — kapanış serisi tek ince çizgi; renk dönemin işaretinden. */
function Line({ series }: { series: readonly number[] }) {
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const width = 100;
  const height = 40;
  const points = series
    .map((value, index) => {
      const x = (index / (series.length - 1)) * width;
      const y = height - ((value - min) / span) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const tone = directionOf(series[series.length - 1] - series[0]);
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={styles.line}
      data-tone={tone}
    >
      {/* Taban: dönemin ilk kapanışı; çizginin nereden yola çıktığı. */}
      <line
        x1="0"
        x2={width}
        y1={(height - ((series[0] - min) / span) * height).toFixed(2)}
        y2={(height - ((series[0] - min) / span) * height).toFixed(2)}
        vectorEffect="non-scaling-stroke"
        className={styles.lineBase}
      />
      <polyline className="spark-line" points={points} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
