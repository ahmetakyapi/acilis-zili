import { CaretDown, CaretUp, CaretUpDown, ClockCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import { AnchorSettle } from "@/components/layout/AnchorSettle";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { sectorBreadthLine } from "@/components/markets/board-summary";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { DataStamp, EmptyState, Panel, PanelHeader } from "@/components/ui/primitives";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { Sparkline } from "@/components/ui/Sparkline";
import { getStatus } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { quoteBasis, type MarketStatus } from "@/lib/market-hours";
import {
  COMMODITY_ETFS,
  CRYPTO_ETFS,
  SECTOR_ETFS,
  loadBoardBars,
  loadBoardQuotes,
} from "@/lib/market-boards";
import { periodReturns, thinSeries, ytdSeries, type PeriodReturns } from "@/lib/period-returns";
import type { Quote } from "@/lib/providers/types";
import {
  cn,
  directionOf,
  directionText,
  formatEtDateCompact,
  formatEtDateMedium,
  formatPercent,
  formatPrice,
  NO_VALUE,
} from "@/lib/utils";
import { heatCeiling, heatShare, sectorLeaders } from "@/lib/macro-visual";
import type { CSSProperties } from "react";
import styles from "./MarketBoards.module.css";

/**
 * Fon panoları — Sektör Performansı ve Emtia (/piyasalar).
 *
 * İki panel aynı iskeleti paylaşıyor: sabit etiket sütunu, sağda yüzde
 * sütunları. Sektörde yüzde ısı karosunun içinde; emtiada 19 Aralık 2026'dan
 * beri çubuksuz sayı, satırın çizimi YBB seyri (gerekçe `ReturnCell`).
 * Lejant, ölçek satırları ve "Nasıl Okunur" aynı gün kalktı (gerekçe
 * sektör panosunda, "MATRİS KENDİ BAŞINA OKUNUR"). Sektörler sıralanabiliyor;
 * emtia iki gruplu ve sırası sabit (grup içinde sıralama anlam taşımıyor,
 * gruplar arası da karşılaştırma bir iddia olurdu).
 *
 * 1G SEANSI KANITLAMALI (CLAUDE.md "Veri dürüstlüğü" 4). Yüzde kotasyondan
 * geliyor ve hangi günü anlattığına sağlayıcı karar veriyor; `quoteBasis`
 * bu seansa ait işlem görmeyen satırı `lastClose` diye ayırıyor. O satırda
 * yüzde yön rengini bırakıyor ve "Son Kapanış" imini taşıyor (10 Kasım
 * 2026'ya dek yüzdenin altında ayrı satırdı; gerekçe `BasisMark`).
 *
 * Dönem sütunları kotasyondan DEĞİL günlük barlardan (lib/period-returns.ts)
 * ve künye son barın gününü yazıyor: iki kaynak iki ayrı an anlatıyor ve
 * bu ekranda hangisinin hangisi olduğu söyleniyor.
 */

const SECTOR_SORTS = ["g1", "h1", "a1", "a3", "ybb", "ad"] as const;
type SectorSort = (typeof SECTOR_SORTS)[number];
type SortDir = "asc" | "desc";

export function parseSectorSort(
  key: unknown,
  dir: unknown,
): { sort: SectorSort; dir: SortDir } {
  return {
    sort: SECTOR_SORTS.includes(key as SectorSort) ? (key as SectorSort) : "g1",
    dir: dir === "asc" ? "asc" : "desc",
  };
}

export type BoardRow = {
  symbol: string;
  name: string;
  quote: Quote | undefined;
  /** 1G bu seansa ait değilse true — yüzde son kapanışı anlatıyor. */
  lastClose: boolean;
  stale?: boolean;
  returns: PeriodReturns;
  /** YBB çizgisi — aynı günlük barlardan, yüzdeyle aynı taban (`ytdSeries`). */
  trend: ReturnType<typeof ytdSeries>;
};

export type BoardQuotes = Awaited<ReturnType<typeof loadBoardQuotes>>;

/** Telefonda açık duran satırlar; kalanı `FoldToggle`da. */
const PHONE_SECTORS = 6;
const PHONE_FUNDS = 4;

type ColumnKey = "g1" | "h1" | "a1" | "a3" | "ybb";

function valueOf(row: BoardRow, key: ColumnKey): number | null {
  switch (key) {
    case "g1":
      return row.quote?.changePct ?? null;
    case "h1":
      return row.returns.w1;
    case "a1":
      return row.returns.m1;
    case "a3":
      return row.returns.m3;
    default:
      return row.returns.ytd;
  }
}

/* Saat imli eski değişim satırda okunabilir. Farklı bir günün uç
   değeri güncel satırların rengini, ölçeğini ve sırasını etkilemez. */
function comparable(row: BoardRow, key: ColumnKey): number | null {
  return key === "g1" && (row.lastClose || row.stale) ? null : valueOf(row, key);
}

function basisKey(rows: BoardRow[], t: Dictionary) {
  return [
    rows.some((row) => row.lastClose) && t.market.lastClose,
    rows.some((row) => !row.lastClose && row.stale) && t.market.lastPrice,
  ].filter(Boolean).join(" · ");
}

async function loadRows(
  entries: readonly { symbol: string; nameTr: string; nameEn: string }[],
  locale: Locale,
  status: MarketStatus,
) {
  const [quotes, bars] = await Promise.all([loadBoardQuotes(status), loadBoardBars(status)]);
  const rows: BoardRow[] = entries.map((entry) => {
    const quote = quotes.ok ? quotes.data[entry.symbol] : undefined;
    return {
      symbol: entry.symbol,
      name: locale === "tr" ? entry.nameTr : entry.nameEn,
      quote,
      lastClose: quote ? quoteBasis(quote, status) === "lastClose" : false,
      stale: Boolean(quote && quotes.ok && quotes.stale),
      returns: periodReturns(bars[entry.symbol] ?? []),
      trend: ytdSeries(bars[entry.symbol] ?? []),
    };
  });
  /* Künyedeki "{tarih} kapanışına kadar" — satırların EN YENİ son barı.
     Satırlar farklı günde bitiyorsa (önbellekten gelen bir seri) o satırın
     tarihi hücrede değil burada eskir; en yeniyi yazmak, geride kalanı
     gizlemek değil, çünkü önbellek yolu beş günlük yaş tavanıyla sınırlı
     (`cachedBarsUsable`). */
  const lastDate = rows.reduce<string | null>(
    (latest, row) => (row.returns.lastDate && (!latest || row.returns.lastDate > latest) ? row.returns.lastDate : latest),
    null,
  );
  /* Gece, ara ve hafta sonu 1G sütununun günü son barın günüyle
     örtüşmeyebilir. İşlemle doğrulanmış bir satır varsa ayrı belirt. */
  const quoteDay = status.session === "closed" && rows.some((row) => row.quote && !row.lastClose)
    ? status.sessionDate
    : null;
  return { rows, quotes, lastDate, quoteDay };
}

/** Sütun başına ölçek: o sütunun en büyük mutlak değeri. */
function peaks(rows: BoardRow[], keys: readonly ColumnKey[]) {
  return Object.fromEntries(
    keys.map((key) => [
      key,
      Math.max(...rows.map((row) => Math.abs(comparable(row, key) ?? 0)), Number.EPSILON),
    ]),
  ) as Record<ColumnKey, number>;
}

/**
 * "SON KAPANIŞ" BİR İM, İKİNCİ SATIR DEĞİL (10 Kasım 2026). Künye yüzdenin
 * altına ayrı satır olarak basılıyordu ve yalnız o seansta işlem görmemiş
 * fonlarda çıkıyordu (açılış öncesinde ilk iki sektör): o iki satır
 * ötekilerden 18 piksel uzundu (1440, canlı: 62 / 50 → şimdi hepsi 46) ve
 * 1G karoları dolgusuz kalıp sütunu bozuyordu. Bilgi aynı, biçim değişti:
 * yüzdenin solunda küçük bir saat imi (ekran okuyucuya ve `title`a tam
 * adıyla), lejantta karşılığı. Karo ötekilerle aynı kutu, yalnız nötr tonda
 * (yön rengi bugünün hareketi gibi okunurdu — veri dürüstlüğü 4).
 */
function BasisMark({ label }: { label: string }) {
  return (
    <span className={styles.basisMark} title={label}>
      <ClockCounterClockwise size={12} weight="bold" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/* DÖNEM GETİRİSİ: SAYI, ÇUBUK YOK (19 Aralık 2026, mobil tur 3; sahibinin
   sözü: "Burası da aynı şekilde", Emtia). Her yüzdenin altında sıfırı
   ortada, sütunun kendi tavanına göre ölçeklenen bir çubuk vardı
   (`ZeroBar`, 14 Kasım "KALIN ÇUBUK, DAYANIKLI ÖLÇEK"); çubuğun ucunun ne
   demek olduğunu tablonun altındaki "Çubuğun Sonu 1G ±%2 · 1A ±%15 · YBB
   ±%50 · Ucu Kesik Çubuk…" satırı anlatıyordu. Okur önce satırı çözüp sonra
   çubuğa dönüyordu; 390'da 1G çubuklarının çoğu 3–8 piksellik kırıntıydı.
   Sekiz fonluk bir listede yön (renk + işaret) ve büyüklük (sayı) zaten
   doğrudan okunuyor; çubuk ve ölçek satırı kalktı. Masaüstünde satırın
   çizimi YBB seyri (`TrendLine`). */
function ReturnCell({
  value,
  locale,
  lastClose = false,
  lastCloseLabel,
  phoneHidden = false,
}: {
  value: number | null;
  locale: Locale;
  lastClose?: boolean;
  lastCloseLabel?: string;
  /** Telefonda (<640) basılı ama gizli sütun — gerekçe `PHONE_COLUMNS`. */
  phoneHidden?: boolean;
}) {
  const tone = directionOf(value);
  return (
    <td className={styles.valueCell} data-phone-hide={phoneHidden || undefined}>
      <span className={cn("numeral", styles.returnValue, lastClose ? "text-body" : directionText(tone))}>
        {lastClose && lastCloseLabel && <BasisMark label={lastCloseLabel} />}
        {formatPercent(value, locale)}
      </span>
    </td>
  );
}

/**
 * ISI HÜCRESİ (25 Ekim, sektör matrisi). Sektör panosu 5 dönem × 11 satır
 * sayıydı, her sayının altında ince bir ölçek çubuğu: elli beş ayrı küçük
 * çizgiden "hangi sektör hangi dönemde öne çıktı" okunmuyordu. Artık her
 * hücre bir karo: TON yön (yükseliş yeşil, düşüş kırmızı — hisse
 * fiyatlarının dili; makroda olduğu gibi yargı riski yok, fonun fiyatı),
 * KOYULUK büyüklük, o sütunun en büyük mutlak hareketinin yuvarlak
 * tavanına göre (`heatShare` + `heatCeiling`; sütun başına ölçek ve
 * tavanın lejantta YAZILMASI gerekçesi orada). Sayı karonun içinde
 * metin mürekkebiyle; işaret (+/−) renge ek ikinci kodlama, renk körü
 * okur yönü işaretten alır. Tablo YAPISI aynen duruyor: matris bir
 * `<table>`, satır başlığı, sıralanabilir sütunlar; ekran okuyucu ve
 * klavye için ayrı bir alternatif gerekmiyor, alternatifin kendisi bu.
 *
 * 1G bu seansa ait değilse (son kapanış) karo tonsuz: yön rengi bugünün
 * hareketi gibi okunurdu (veri dürüstlüğü 4).
 *
 * 10 Kasım: dolgu AYRI KATMAN (`.heatFill`). Karo görünüme girince dolgu
 * soldan bir kez açılıyor (`data-motion-draw="line"`, MotionExperience);
 * zemin karonun kendisindeyken ölçek sayıyı da ezerdi. Sayı yerinde durur.
 */
function HeatCell({
  value,
  peak,
  locale,
  lastClose = false,
  lastCloseLabel,
  phoneHidden = false,
}: {
  value: number | null;
  peak: number;
  locale: Locale;
  lastClose?: boolean;
  lastCloseLabel?: string;
  /** Telefonda (<640) basılı ama gizli sütun — gerekçe `SectorBoardView`. */
  phoneHidden?: boolean;
}) {
  const tone = lastClose ? "flat" : directionOf(value);
  return (
    <td className={styles.heatCell} data-phone-hide={phoneHidden || undefined}>
      <span className={styles.heat} data-tone={value === null ? undefined : tone} data-basis={lastClose ? "lastClose" : undefined} style={{ "--heat": lastClose ? 0 : heatShare(value, peak) } as CSSProperties}>
        {value !== null && <i className={styles.heatFill} data-motion-draw="line" aria-hidden />}
        {lastClose && lastCloseLabel && <BasisMark label={lastCloseLabel} />}
        <span className="numeral">{formatPercent(value, locale)}</span>
      </span>
    </td>
  );
}

/** YBB çizgisinin kutusu (viewBox birimi); seyreltme de buna göre. */
const TREND_WIDTH = 120;

/* YBB çizgisi seyreltilmiş noktalarla (gerekçe ve ölçüm `thinSeries`,
   lib/period-returns.ts). x ekseni noktanın ÖZGÜN SIRASI: `time` alanına
   sıra, `domain`a [0, n − 1] veriliyor, böylece kalan her nokta seyreltme
   öncesindeki yerinde çiziliyor (Sparkline sıra ekseninde de aynı formülü
   kullanıyor). */
function TrendLine({
  points,
  base,
  title,
  tone,
}: {
  points: readonly { value: number }[];
  base: number;
  title: string;
  tone: "up" | "down" | "flat";
}) {
  const thin = thinSeries(points, TREND_WIDTH);
  return (
    <Sparkline
      points={thin.points.map((point) => ({ value: point.value, time: point.index }))}
      domain={thin.domain}
      title={title}
      tone={tone}
      width={TREND_WIDTH}
      height={34}
      strokeWidth={1.6}
      baseline={base}
      showLastDot
      className={styles.trend}
    />
  );
}

function BoardStamp({
  quotes,
  lastDate,
  locale,
  t,
}: {
  quotes: BoardQuotes;
  lastDate: string | null;
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <div className={styles.stamp}>
      {/* Telefonda yalnız bayatken (1 Ocak 2027): güncelleme saati ve gecikme
          kapakta yazılı; aynı satır sayfada dört kez basılıyordu. */}
      {quotes.ok && (
        <div className={styles.stampSource} data-stale={quotes.stale || undefined}>
        <DataStamp
          labels={t.data}
          source={quotes.source}
          at={quotes.fetchedAt}
          stale={Boolean(quotes.stale)}
          locale={locale}
        />
        </div>
      )}
      {lastDate && (
        <p className={styles.stampLine}>
          {t.marketExtras.returnsThrough.replace("{date}", formatEtDateMedium(lastDate, locale))}
        </p>
      )}
    </div>
  );
}

/* ==========================================================================
   Sektör Performansı
   ========================================================================== */

const SECTOR_COLUMNS: readonly ColumnKey[] = ["g1", "h1", "a1", "a3", "ybb"];

export async function SectorPerformance({
  locale,
  t,
  sort,
  dir,
  hrefFor,
}: {
  locale: Locale;
  t: Dictionary;
  sort: SectorSort;
  dir: SortDir;
  /** Sayfanın öteki parametrelerini koruyan adres kurucu (endeks sekmesi, sıralama). */
  hrefFor: (params: { sektor: SectorSort; sektorYon: SortDir }) => string;
}) {
  const status = await getStatus();
  const board = await loadRows(SECTOR_ETFS, locale, status);
  return <SectorPerformanceView locale={locale} t={t} sort={sort} dir={dir} hrefFor={hrefFor} {...board} />;
}

/** Saf görünüm — yükleyiciden ayrı, sahte veriyle ölçülebilsin (`olcum`). */
export function SectorPerformanceView({
  locale,
  t,
  sort,
  dir,
  hrefFor,
  rows,
  quotes,
  lastDate,
  quoteDay,
}: {
  locale: Locale;
  t: Dictionary;
  sort: SectorSort;
  dir: SortDir;
  hrefFor: (params: { sektor: SectorSort; sektorYon: SortDir }) => string;
  rows: BoardRow[];
  quotes: BoardQuotes;
  lastDate: string | null;
  quoteDay?: string | null;
}) {
  const x = t.marketExtras;
  const hasData = rows.some((row) => row.quote || row.returns.lastDate);

  const labels: Record<ColumnKey, { short: string; long: string }> = {
    g1: { short: x.colDay, long: x.colDayLong },
    h1: { short: x.colWeek, long: x.colWeekLong },
    a1: { short: x.colMonth, long: x.colMonthLong },
    a3: { short: x.colQuarter, long: x.colQuarterLong },
    ybb: { short: x.colYtd, long: x.colYtdLong },
  };

  /* Boşlar iki yönde de sonda — bileşen tablosunun kuralı (bkz.
     /piyasalar `MembersTable`): eksik veri bir uç değer değil. */
  const ordered = [...rows].sort((a, b) => {
    if (sort === "ad") {
      const cmp = a.name.localeCompare(b.name, locale === "tr" ? "tr" : "en");
      return dir === "asc" ? cmp : -cmp;
    }
    const va = comparable(a, sort);
    const vb = comparable(b, sort);
    if (va === null) return vb === null ? 0 : 1;
    if (vb === null) return -1;
    return dir === "asc" ? va - vb : vb - va;
  });
  /* Tam ton sütunun yuvarlak tavanı. 19 Aralık 2026'ya dek lejant bu
     sayıyı yazıyordu ("En Koyu Renk 1G ±%3 · 1A ±%20"); karo kendi
     sayısını taşıdığı için koyuluk okumayı artık ölçek satırı olmadan
     destekliyor (gerekçe aşağıda, "MATRİS KENDİ BAŞINA OKUNUR"). */
  const raw = peaks(rows, SECTOR_COLUMNS);
  const peak = Object.fromEntries(SECTOR_COLUMNS.map((key) => [key, heatCeiling(raw[key])])) as Record<ColumnKey, number>;
  /* MATRİSİN CÜMLESİ: son bir ayda (1A sütunu) kaç sektör yükseldi; tek
     kısa satır (`sectorBreadthLine`, testli; sayım `sectorLeaders`). Dönem
     barlardan, künyesi panelin dibinde ("{tarih} kapanışına kadar"). */
  const leaders = sectorLeaders(rows.map((row) => ({ name: row.name, value: row.returns.m1 })));
  const breadth = sectorBreadthLine(leaders, { some: x.sectorsUp, all: x.sectorsUpAll, none: x.sectorsUpNone });
  const nextDir = (key: SectorSort): SortDir => (sort === key && dir === "desc" ? "asc" : "desc");

  /* TELEFONDA ÜÇ DÖNEM (10 Kasım gece, son tur; sahibinin sözü: "tablolar
     sağa sola kaymasın"). Beş dönem 360–390 piksele sığmıyor, matris yana
     kayıyordu (390'da içerik 461 > kap 352). Telefonda 1G, 1A ve YBB;
     okur 1H ya da 3A'ya göre sıraladıysa (adres paylaşılmış olabilir) 1A'nın
     yerinde o sütun durur — neye göre dizildiğini görür. Öteki iki sütun
     basılı ama `display:none`; 640+ beşi de yerinde. */
  const phoneCols: readonly ColumnKey[] = sort === "h1" || sort === "a3" ? ["g1", sort, "ybb"] : ["g1", "a1", "ybb"];
  const head = (key: SectorSort, label: string, long: string | null, className?: string) => (
    <th
      key={key}
      scope="col"
      aria-sort={sort === key ? (dir === "desc" ? "descending" : "ascending") : "none"}
      className={className}
      data-phone-hide={key !== "ad" && !(phoneCols as readonly string[]).includes(key) ? "" : undefined}
    >
      {/* scroll={false}: sıralama bir gezinme değil (bkz. SortHead yorumu). */}
      <Link
        href={hrefFor({ sektor: key, sektorYon: nextDir(key) })}
        scroll={false}
        className={styles.sortLink}
        data-active={sort === key || undefined}
      >
        {label}
        {long && <span className="sr-only"> {long}</span>}
        {/* Üçgen glifi yerine ikon — bileşen tablosuyla aynı üç hâl
            (10 Kasım; gerekçe MembersTable.tsx → SortHead). */}
        {sort === key
          ? dir === "desc" ? <CaretDown aria-hidden size={11} weight="fill" /> : <CaretUp aria-hidden size={11} weight="fill" />
          : <CaretUpDown aria-hidden size={11} weight="bold" className={styles.sortIdle} />}
      </Link>
    </th>
  );
  const basis = basisKey(rows, t);

  return (
    <Panel id="sektor-performansi" className={styles.board}>
      {/* Ana sayfanın sektör bağlantısı buraya iniyor; üstteki bölümler
          sonradan akıp kısaldığı için iniş sayfa oturana kadar tutuluyor
          (gerekçe ve ölçüm AnchorSettle'da). */}
      <AnchorSettle id="sektor-performansi" />
      <PanelHeader title={x.sectorsTitle} meta={quoteDay ? `${x.sectorsMeta} · ${x.colDay} ${formatEtDateCompact(quoteDay, locale)}` : x.sectorsMeta} />
      {!hasData ? (
        <EmptyState compact title={t.common.noData} hint={t.common.noDataHint} />
      ) : (
        <>
          {/* MATRİS KENDİ BAŞINA OKUNUR (19 Aralık 2026, mobil tur 3; sahibinin
              sözü: "karmaşık olmuş, uzun açıklamalar okumayı azaltıyor").
              Matrisin üstünde iki satırlık lider cümlesi, "Düşüş ■■□■■
              Yükseliş" lejantı ve "En Koyu Renk 1G ±%3 · …" ölçek satırı
              vardı (390'da ~150 piksel, matrisin ilk satırı ikinci ekrana
              iniyordu); altında dört paragraflık "Nasıl Okunur". Karo zaten
              işaretli sayıyı taşıyor (yeşil +, kırmızı −; renk körü okur
              işaretten alır), koyuluk yalnız göz için ikinci kodlama: lejant
              ve ölçek satırı kalktı. Yazıda kalan tek kısa cümle (kaç sektör
              yükseldi) ve son kapanış imi — imin anlamı başka hiçbir yerde
              yazmıyor (veri dürüstlüğü 4). Yöntem paragrafları ve fon vekili
              notu rehberde (`GuideHint` → "sektor-rotasyonu", "etf"). */}
          {(breadth || basis) && (
            <div className={styles.boardLead}>
              {breadth && <p className={styles.boardLeadLine}>{breadth}</p>}
              {basis && (
                <p className={styles.basisKey}>
                  <ClockCounterClockwise size={12} weight="bold" aria-hidden />
                  {basis}
                </p>
              )}
            </div>
          )}
          {/* Sabit etiket sütunu + kaydırma (CLAUDE.md "Kaydırma saklanmaz"):
              beş yüzde sütunu 390 pikselde sığmıyor. Tablo `table-fixed` ile
              kaba zorlanmıyor, tabana genişlik veriliyor ve kap kayıyor.
              TARİHÇE (10 Kasım gece, son tur): kaydırma kalktı — telefonda
              üç dönem (`phoneCols`, yukarıda), kap hiçbir genişlikte
              kaymıyor; `ScrollEdges` güvenlik ağı olarak duruyor. */}
          {/* TELEFONDA İLK ALTI (1 Ocak 2027): kaç sektörün yükseldiği
              cümlede, sıralama seçili döneme göre; geri kalanı katlı. */}
          <FoldToggle
            id="sector-fold"
            phone
            hiddenCount={ordered.length - PHONE_SECTORS}
            more={x.sectorsMore.replace("{n}", String(ordered.length - PHONE_SECTORS))}
            less={t.markets.constituentsLess}
          >
          <ScrollEdges
            fixedStart
            className="scroll-x-hint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--line-focus)"
            tabIndex={0}
            role="region"
            aria-label={x.sectorsTitle}
          >
            <table className={cn(styles.table, styles.heatTable)}>
              <caption className="sr-only">{x.sectorsTitle}</caption>
              <thead>
                <tr>
                  {head("ad", x.sectorColumn, null, styles.labelHead)}
                  {SECTOR_COLUMNS.map((key) => head(key, labels[key].short, labels[key].long, styles.valueHead))}
                </tr>
              </thead>
              <tbody data-motion-stagger>
                {ordered.map((row, index) => (
                  <tr key={row.symbol} data-fold={index >= PHONE_SECTORS || undefined}>
                    <th scope="row" className={styles.labelCell}>
                      <Link href={`/hisse/${row.symbol}`} prefetch={false} className={styles.labelLink}>
                        <span className={styles.labelName}>{row.name}</span>
                        <span className={cn("numeral", styles.labelSymbol)}>{row.symbol}</span>
                      </Link>
                    </th>
                    {SECTOR_COLUMNS.map((key) => (
                      <HeatCell
                        key={key}
                        value={valueOf(row, key)}
                        peak={peak[key]}
                        locale={locale}
                        lastClose={key === "g1" && (row.lastClose || row.stale)}
                        lastCloseLabel={row.lastClose ? t.market.lastClose : t.market.lastPrice}
                        phoneHidden={!phoneCols.includes(key)}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollEdges>
          </FoldToggle>
        </>
      )}
      <BoardStamp quotes={quotes} lastDate={lastDate} locale={locale} t={t} />
    </Panel>
  );
}

/* ==========================================================================
   Emtia — fon vekilleri, iki grup
   ========================================================================== */

const COMMODITY_COLUMNS: readonly ColumnKey[] = ["g1", "a1", "ybb"];
/* TELEFONDA FON · FİYAT · 1G · 1A (10 Kasım gece, son tur; sahibinin sözü:
   "tablolar sağa sola kaymasın"). Altı sütun 390'a sığmıyor, kap kayıyordu
   (içerik 548 > kap 352). YBB ve onun çizgisi telefonda düşer (basılı,
   `display:none`); 640+ hepsi yerinde. */
const PHONE_COMMODITY_COLUMNS: readonly ColumnKey[] = ["g1", "a1"];

export async function CommodityBoard({ locale, t }: { locale: Locale; t: Dictionary }) {
  const status = await getStatus();
  const [commodities, crypto] = await Promise.all([
    loadRows(COMMODITY_ETFS, locale, status),
    loadRows(CRYPTO_ETFS, locale, status),
  ]);
  return <CommodityBoardView locale={locale} t={t} commodities={commodities} crypto={crypto} />;
}

type BoardGroup = { rows: BoardRow[]; quotes: BoardQuotes; lastDate: string | null; quoteDay?: string | null };

/** Saf görünüm — yükleyiciden ayrı, sahte veriyle ölçülebilsin (`olcum`). */
export function CommodityBoardView({
  locale,
  t,
  commodities,
  crypto,
}: {
  locale: Locale;
  t: Dictionary;
  commodities: BoardGroup;
  crypto: BoardGroup;
}) {
  const x = t.marketExtras;
  const all = [...commodities.rows, ...crypto.rows];
  const quoteDay = commodities.quoteDay ?? crypto.quoteDay;
  const basis = basisKey(all, t);
  const hasData = all.some((row) => row.quote || row.returns.lastDate);
  const labels: Record<ColumnKey, { short: string; long: string }> = {
    g1: { short: x.colDay, long: x.colDayLong },
    h1: { short: x.colWeek, long: x.colWeekLong },
    a1: { short: x.colMonth, long: x.colMonthLong },
    a3: { short: x.colQuarter, long: x.colQuarterLong },
    ybb: { short: x.colYtd, long: x.colYtdLong },
  };

  /* `open`: telefonda açık duran satır (1 Ocak 2027): ilk dört fon; kalan
     ikisi ve kripto grubu katlama anahtarının arkasında. */
  const group = (title: string, rows: BoardRow[], open: number) => (
    <tbody key={title} data-fold={open === 0 || undefined}>
      <tr className={styles.groupRow}>
        <th scope="colgroup" colSpan={3 + COMMODITY_COLUMNS.length}>
          <span className={styles.groupLabel}>{title}</span>
        </th>
      </tr>
      {rows.map((row, index) => (
        <tr key={row.symbol} data-draw data-fold={index >= open || undefined}>
          <th scope="row" className={styles.labelCell}>
            <Link href={`/hisse/${row.symbol}`} prefetch={false} className={styles.labelLink}>
              {/* Satırın adı FONUN adı: "GLD · Altın ETF". Emtianın adı
                  tek başına yazılsaydı yanındaki fiyat emtianın fiyatı
                  gibi okunurdu (gerekçe lib/market-boards.ts). */}
              {/* 10 Kasım: ad üstte, sembol altta — sektör panosunun etiket
                  kalıbı (iki pano yan yana, iki ayrı etiket dili vardı).
                  Ad yine FONUN adı ("Altın ETF"); kural değişmedi. */}
              <span className={styles.labelName}>{x.etfLabel.replace("{name}", row.name)}</span>
              <span className={cn("numeral", styles.labelSymbol)}>{row.symbol}</span>
            </Link>
          </th>
          {/* Fiyat çubuksuz: farklı fonların fiyatları karşılaştırılabilir
              bir ölçü değil (CompareScale yorumu). */}
          <td className={styles.valueCell}>
            <span className={cn("numeral text-strong", styles.returnValue)}>
              {row.quote ? formatPrice(row.quote.price, locale) : NO_VALUE}
            </span>
          </td>
          {COMMODITY_COLUMNS.map((key) => (
            <ReturnCell
              key={key}
              value={valueOf(row, key)}
              locale={locale}
              lastClose={key === "g1" && (row.lastClose || row.stale)}
              lastCloseLabel={row.lastClose ? t.market.lastClose : t.market.lastPrice}
              phoneHidden={!PHONE_COMMODITY_COLUMNS.includes(key)}
            />
          ))}
          {/* YBB BİR DE ÇİZGİ (10 Kasım). Emtia panosu sektörlerin yanında
              ~200 piksel kısa kalıyor, fark tablonun altında boş duruyordu
              (1440, koyu tema, canlı). "Boşluk esnetilmez, doldurulur":
              satırlar zaten yüklenen günlük barlardan (`loadBoardBars`)
              yılbaşından bugüne kapanış çizgisini taşıyor; taban önceki
              yılın son kapanışı — YBB yüzdesiyle aynı iki uç (`ytdSeries`).
              Satır bu çizgiyle 49 → 62 piksel; iki panonun boyu ölçümle
              eşitlendi (MarketBoards.module.css → `.trendCell`). Ton YBB'nin
              işaretinden; taban yoksa çizgi de yok. */}
          <td className={styles.trendCell} data-phone-hide>
            {row.trend ? (
              <TrendLine
                points={row.trend.points}
                base={row.trend.base}
                title={`${row.symbol} · ${labels.ybb.long}`}
                tone={directionOf(row.returns.ytd) === "up" ? "up" : directionOf(row.returns.ytd) === "down" ? "down" : "flat"}
              />
            ) : null}
          </td>
        </tr>
      ))}
    </tbody>
  );

  return (
    <Panel id="emtia" className={styles.board}>
      <PanelHeader title={x.commoditiesTitle} meta={quoteDay ? `${x.commoditiesMeta} · ${x.colDay} ${formatEtDateCompact(quoteDay, locale)}` : x.commoditiesMeta} />
      {!hasData ? (
        <EmptyState compact title={t.common.noData} hint={t.common.noDataHint} />
      ) : (
        <div className={styles.fill}>
          <FoldToggle
            id="commodity-fold"
            phone
            hiddenCount={all.length - PHONE_FUNDS}
            more={x.fundsMore.replace("{n}", String(all.length - PHONE_FUNDS))}
            less={t.markets.constituentsLess}
          >
          <ScrollEdges
            fixedStart
            className={cn("scroll-x-hint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--line-focus)")}
            tabIndex={0}
            role="region"
            aria-label={x.commoditiesTitle}
          >
            <table className={cn(styles.table, styles.tableCompact)}>
              <caption className="sr-only">{x.commoditiesTitle}</caption>
              <thead>
                <tr>
                  <th scope="col" className={styles.labelHead}>{x.fundColumn}</th>
                  {/* Telefonda kısa ad ("Fiyat ($)"): "Fon Fiyatı ($)" 360'ta üç satıra
                      kırılıp başlık bandını 76 piksele çıkarıyordu (19 Aralık 2026). */}
                  <th scope="col" className={styles.valueHead}>
                    <span className={styles.wideOnly}>{x.priceColumn}</span>
                    <span className={styles.phoneOnly} aria-hidden>{t.companies.price} ($)</span>
                  </th>
                  {COMMODITY_COLUMNS.map((key) => (
                    <th key={key} scope="col" className={styles.valueHead} data-phone-hide={!PHONE_COMMODITY_COLUMNS.includes(key) || undefined}>
                      {labels[key].short}
                      <span className="sr-only"> {labels[key].long}</span>
                    </th>
                  ))}
                  <th scope="col" className={styles.trendHead} data-phone-hide>{x.trendColumn}</th>
                </tr>
              </thead>
              {group(x.commodityGroup, commodities.rows, PHONE_FUNDS)}
              {group(x.cryptoGroup, crypto.rows, 0)}
            </table>
          </ScrollEdges>
          </FoldToggle>
          {/* Görünür kalan yalnız son kapanış imi (varsa): imin anlamı başka
              yerde yazmıyor. Çubuk ölçeği satırı çubukla birlikte kalktı,
              yöntem paragrafları ("Nasıl Okunur") da — fonun ne olduğu
              satırın adında ("Altın ETF · GLD"), okuma rehberi `GuideHint`te
              (gerekçe `ReturnCell` ve sektör panosu, 19 Aralık 2026). */}
          {basis && (
            <div className={styles.scaleKey}>
              <p className={styles.basisKey}>
                <ClockCounterClockwise size={12} weight="bold" aria-hidden />
                {basis}
              </p>
            </div>
          )}
        </div>
      )}
      <BoardStamp
        quotes={commodities.quotes}
        lastDate={[commodities.lastDate, crypto.lastDate].filter((date): date is string => Boolean(date)).sort().at(-1) ?? null}
        locale={locale}
        t={t}
      />
    </Panel>
  );
}
