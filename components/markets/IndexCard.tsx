import type { ReactNode } from "react";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ChangePill, EmptyState, Panel, Skeleton } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import { Sparkline, sparkFrame } from "@/components/ui/Sparkline";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Quote } from "@/lib/providers/types";
import { displayZone, formatInZone } from "@/lib/session-clock";
import { cn, directionOf, formatChange, formatPrice, NO_VALUE } from "@/lib/utils";
import { IndexSwitch, type SwitchItem } from "./IndexSwitch";
import { IndexProbe } from "./IndexProbe";
import styles from "./MarketExperience.module.css";
import c from "./IndexCover.module.css";

/**
 * Piyasalar kapağı (18 Ekim; önce `piyasalar/page.tsx` içinde satır içiydi).
 * Sayfanın kendi dosyasında 1700 satır vardı ve kart sayfanın en sık
 * değişen parçası; "büyük sayfalar panellere bölünür".
 *
 * OKUMA SIRASI: ad ve fon → fiyat → yüzde + puan → gün içi eğri → gün
 * aralığı. Yüzde ile mutlak değişim YAN YANA: kart önce yalnız yüzdeyi
 * yazıyordu ve "707,87'lik fon bugün kaç dolar kaybetti" sorusu kart
 * açılmadan cevapsızdı. İkisi de aynı kotasyondan (`quote.change`,
 * `quote.changePct`), yani aynı sayının iki biçimi (veri dürüstlüğü 3).
 *
 * EĞRİNİN TABANI ADLANDIRILDI. Kesik çizgi önceki kapanıştı ama bunu
 * yazan bir şey yoktu; okuyucu çizgiyi açılış ya da ortalama sanabiliyordu.
 * Künye çizginin hemen üstünde ya da altında, eğrinin bittiği tarafın
 * TERSİNDE (fiyat kapanışın altındaysa künye üstte): son nokta ile künye
 * çakışmıyor. Konum `sparkFrame`ten, eğrinin kendi ölçeğinden — tahmin yok.
 * Seansın açılış ve kapanış anı eğrinin arkasında ince birer dikey çizgi:
 * ön seans ile asıl seans, eğrinin yarı tonundan başka bir yerde de okunuyor.
 *
 * KAHRAMAN VE SESSİZLER (28 Kasım 2026, görsel tur 3; sahibinin sözü:
 * "sayfada tek kahraman büyür, tekrar eden şeylerden uzaklaşalım"). Dört eşit
 * kart aynı beş satırı dört kez yazıyordu; seçili endeks yalnız kenar
 * tonuyla ayrılıyordu. Seçili endeks KAHRAMAN oldu (display fiyat, büyük
 * eğri, taban künyesi, gün aralığı yalnız onda); öteki üçü sağda SESSİZ
 * kartlardı.
 *
 * Değişti (29 Kasım 2026) — TEK SEÇİCİ, SEKMELİ PANEL. Sahibinin sözü (canlı
 * 1440 görüntüsüyle): "neresi seçili şu an, ne gözüküyor, diğerlerine
 * tıklanabiliyor mu tam belli olmuyor… üst taraf biraz daha kompakt
 * olabilir". Üç sorun vardı: (1) seçim yalnız BOYLA okunuyordu (büyük kart
 * = seçili), işaret yoktu; (2) sağdaki üç sessiz kart aynı görünüp farklı
 * yerlere gidiyordu — S&P 500 ve Dow kendi endeks sayfasına (orada kahraman
 * olur), Russell 2000 fonun hisse sayfasına, kahramanın kendisi de fonun
 * sayfasına; (3) seçici iki yerdeydi: kartlar ve aşağıdaki genişlik
 * panelinin segmenti. Şimdi kapak TEK PANEL: tepesinde üç endeksin seçici
 * rayı (`IndexSwitch`; kayan hap, `aria-current="page"`, her sekmede fiyat
 * + yüzde), altında seçili endeksin okuması — ray panelin başlığı olduğu
 * için "ne gözüküyor" sorusunun yanıtı hapın hemen altında. Genişlik
 * panelinin segmenti kalktı (`IndexSelection.tsx`).
 * RUSSELL 2000 SEÇİCİDE DEĞİL: üye listesi sitede tutulmuyor (endeks
 * sayfası, genişlik, hareket edenler ve bileşen tablosu kurulamaz), yani
 * "seç" vaadini tutamaz. Rayın DIŞINDA, oklu bir fon bağlantısı: ok "başka
 * sayfaya gider" der, sekmelerde ok yok. Kahramanın kartı da artık bütünüyle
 * bağlantı değil; fonun sayfası başlıktaki oklu "Fon Sayfası" bağlantısında —
 * tıklayınca ne olacağı her öğede tek ve yazılı.
 * Ölçüm `IndexCover.module.css` → "ÖLÇÜM".
 *
 * 1 Aralık 2026 (sahibinin sözü: "burayı da çok daha görsel hale
 * getirelim, özellikle Nasdaq, S&P ve Dow Jones butonları tıklanabilir ve
 * geçiş yapılabilir olduğu belli olsun"): sekmeler aynı iskelette seçenek
 * kartları — im, ad + sembol, fiyat + hap, mini eğri (`IndexSwitch.tsx` →
 * "SEKME BİR SEÇENEK KARTI"); Russell 2000 aynı iskeletle rayın dışında;
 * kahraman eğrisinin altında günün üç seansı bir şerit ("SEANS EKSENİ",
 * `HeroReading`).
 *
 * 1 Ocak 2027 — KUTUSUZ KAPAK (sahibinin sözü, telefon görüntüsüyle: "çok
 * karışık duruyor… hiç premium bir hissiyat yok; google apple design
 * systemleri gibi"). Kapak çerçevesinin içinde kenarlıklı bir panel, onun
 * içinde kart kart seçici ve kenarlıklı bir Russell kartı vardı: üç kat kutu.
 * Şimdi tek yüzey. Telefonda seçici düz bir segment (ad + yüzde; mini eğri
 * ve hap zemini yok, aynı çizgi hemen altında büyük), ardından büyük fiyat
 * ve yüzde, kapağın iki kenarına uzanan eğri, gün aralığı; Russell 2000 ve
 * Piyasa Saatleri (`quiet`) saç çizgili sessiz satırlar. Fon bağlantısı
 * fiyatın künye satırında. Geniş ekranda seçenek kartları (1 Aralık kararı)
 * duruyor, yalnız dış kutu kalktı. Gün aralığında önceki kapanış çentiği ve
 * yarı saydam dolgu kalktı: dipten fiyata tek şerit (tablonun 10 Kasım
 * kararıyla aynı dil; önceki kapanış eğrinin kesikli çizgisi, sayısı geniş
 * ekranda çizginin üstünde).
 */

/** `live`: gün sürüyor mu — seans ekseninin "şimdi" vurgusu yalnız o zaman. */
type Rail = { domain: [number, number]; openAt: number; closeAt: number; live?: boolean };

/** Kapaktaki bir endeks — sekme ya da fon bağlantısı. */
export type CoverIndex = {
  key: string;
  label: string;
  proxy: string;
  /** Sekmede endeks sayfası; fon bağlantısında `/hisse/<fon>`. */
  href: string;
  quote: Quote | null;
  points: { time: number; value: number }[];
  /** Kotasyon bu seansa ait mi — değilse eğri ve gün aralığı HİÇ çizilmez. */
  sparkOk: boolean;
  /** Yüzdenin dönemi, piyasa rozetinden bağımsız olarak kotasyondan gelir. */
  priceNote?: string | null;
};

/** Kahramanın SVG ölçüsü — Sparkline'a ve `sparkFrame`e aynı sayılar gider. */
/* 14 Kasım 2026: 44 → 64; 28 Kasım: kahraman 180 (kap ~200 piksel).
   29 Kasım: 150 — kap 1440'ta 150 piksel (kapak kompakt; ölçüm CSS'te).
   Viewbox yüksekliği kabın boyuna yakın: `sparkFrame`in künye konumu oranla
   hesaplanıyor, çizgi kalınlığı `non-scaling-stroke`. */
/* 1 Aralık: genişlik de yazılı (Sparkline varsayılanı 200) — seans ekseni
   eğrinin iç payını bu genişliğe oranlayarak hizalanır. */
const HERO_SPARK = { width: 200, height: 150, strokeWidth: 2 } as const;

/** Sekme kartının mini eğrisi — viewBox; CSS kabın boyuna gerer
    (`preserveAspectRatio="none"`, çizgi `non-scaling-stroke`). */
const MINI_SPARK = { width: 120, height: 36, strokeWidth: 2 } as const;

/**
 * SEKME KARTININ MİNİ EĞRİSİ (1 Aralık 2026; gerekçe `IndexSwitch.tsx` →
 * "SEKME BİR SEÇENEK KARTI"). Kahramanın kuralının aynısı: zaman ekseni
 * (`rail.domain`, dört kart aynı günü aynı ölçekte), önceki kapanış tabanı,
 * açılıştan önceki kısım yarı tonda; kotasyon bu seansa ait değilse
 * (`sparkOk` yanlış) ya da tek nokta varsa HİÇ çizilmez ve yer ayrılmaz —
 * uydurma eğri yok. Dolgu yok: 30 piksellik kapta alan rengi çizgiyi
 * boğuyordu; yalnız çizgi ve son nokta.
 */
function miniSpark(entry: CoverIndex, rail: Rail, locale: Locale, loading = false): ReactNode {
  const { quote, points, sparkOk, label, proxy } = entry;
  if (loading && sparkOk) return <Skeleton className="h-full w-full rounded-md" />;
  if (!quote || !sparkOk || points.length < 2) return undefined;
  return (
    <Sparkline
      points={points}
      title={`${label} (${proxy}) · ${locale === "tr" ? "1G" : "1D"}`}
      tone={directionOf(quote.changePct)}
      width={MINI_SPARK.width}
      height={MINI_SPARK.height}
      strokeWidth={MINI_SPARK.strokeWidth}
      showArea={false}
      showLastDot
      baseline={quote.prevClose}
      domain={rail.domain}
      split={rail.openAt}
      className={c.miniSpark}
    />
  );
}

/** Sekmenin künyesi: fiyat + değişim hapı (sunucuda çizilir, rayda taşınır). */
function switchFigure({ quote, sparkOk }: CoverIndex, locale: Locale): ReactNode {
  if (!quote) return <span className="text-muted">{NO_VALUE}</span>;
  return (
    <>
      <span className={cn("numeral", c.switchPrice)}>{formatPrice(quote.price, locale)}</span>
      {sparkOk ? <ChangePill changePct={quote.changePct} locale={locale} /> : <span className="text-muted">{NO_VALUE}</span>}
    </>
  );
}

export function IndexCover({
  tabs,
  activeKey,
  extra,
  rail,
  unavailable = false,
  loadingCharts = false,
  quiet,
  locale,
  t,
}: {
  tabs: CoverIndex[];
  activeKey: string;
  /** Seçici olmayan fon bağlantısı (Russell 2000) — gerekçe dosya başında. */
  extra: CoverIndex | null;
  rail: Rail;
  /** Kotasyon paketi hiç gelmedi: ray yine çalışır, gövde boş durum. */
  unavailable?: boolean;
  loadingCharts?: boolean;
  /** Kapağın dibindeki sessiz satır (kök sayfada Piyasa Saatleri, telefon). */
  quiet?: ReactNode;
  locale: Locale;
  t: Dictionary;
}) {
  const hero = tabs.find((tab) => tab.key === activeKey) ?? tabs[0];
  const items: SwitchItem[] = tabs.map((tab) => ({
    key: tab.key,
    label: tab.label,
    href: tab.href,
    proxy: tab.proxy,
    figure: unavailable ? undefined : switchFigure(tab, locale),
    spark: unavailable ? undefined : miniSpark(tab, rail, locale, loadingCharts),
  }));
  return (
    <Panel className={c.cover}>
      <div className={c.coverRail}>
        <IndexSwitch items={items} active={activeKey} label={t.markets.indexSelect} />
      </div>
      {extra && !unavailable && <FundLink entry={extra} rail={rail} locale={locale} t={t} loading={loadingCharts} />}
      <div className={c.coverBody}>
        {unavailable ? (
          <EmptyState title={t.common.noData} hint={t.common.noDataHint} scene="chart" />
        ) : (
          <HeroReading entry={hero} rail={rail} locale={locale} t={t} loading={loadingCharts && hero.sparkOk} />
        )}
      </div>
      {quiet}
    </Panel>
  );
}

/** Seçici olmayan endeks: fonun sayfasına giden oklu bağlantı. */
/* 1 Aralık 2026: sekme kartlarıyla AYNI iskelet (ad + sembol, fiyat + hap,
   mini eğri) — dördüncü endeks aynı dille okunur; ayrımı seçim imi yerine
   oklu başlık ve rayın dışındaki kenarlıklı yüzey yapar ("başka sayfaya
   gider"). */
function FundLink({ entry, rail, locale, t, loading }: { entry: CoverIndex; rail: Rail; locale: Locale; t: Dictionary; loading: boolean }) {
  const spark = miniSpark(entry, rail, locale, loading);
  return (
    <Link
      href={entry.href}
      prefetch={false}
      className={c.fund}
      data-spark={spark ? true : undefined}
      aria-label={t.markets.fundOf.replace("{name}", entry.label).replace("{proxy}", entry.proxy)}
    >
      <span className={c.fundHead}>
        <span className={c.fundName}>{entry.label}</span>
        <span className={c.fundProxy}>{entry.proxy}</span>
        <ArrowUpRight size={14} weight="bold" className={c.arrow} aria-hidden />
      </span>
      <span className={c.fundFigure}>{switchFigure(entry, locale)}</span>
      {spark && <span className={c.fundSpark} aria-hidden>{spark}</span>}
    </Link>
  );
}

function HeroReading({ entry, rail, locale, t, loading }: { entry: CoverIndex; rail: Rail; locale: Locale; t: Dictionary; loading: boolean }) {
  const { quote, points, sparkOk, label, proxy } = entry;
  const spark = HERO_SPARK;
  const tone = directionOf(quote?.changePct);
  const toneText = tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-muted";
  const frame = quote && sparkOk && points.length > 1
    ? sparkFrame({ points, width: spark.width, height: spark.height, strokeWidth: spark.strokeWidth, baseline: quote.prevClose, domain: rail.domain })
    : null;
  const drawSpark = frame !== null;
  const baseShare = frame?.anchored && quote?.prevClose != null ? frame.yShare(quote.prevClose) : null;
  /* Künye çizginin hangi yanında: fiyat kapanışın altındaysa üstte. Çizgi
     kutunun üst ya da alt ucuna yakınsa künye içeride kalsın diye ters
     yana geçer (künyenin kendi boyu ~16 piksel; kap 132–150). */
  const below = quote !== null && quote.prevClose !== null && quote.price >= quote.prevClose;
  const baseSide = baseShare === null ? null : baseShare < 0.18 ? "below" : baseShare > 0.82 ? "above" : below ? "below" : "above";
  const ticks = frame ? [frame.xShare(rail.openAt), frame.xShare(rail.closeAt)].filter((x): x is number => x !== null) : [];
  /* GÜN HENÜZ BİTMEDİYSE KART BOŞ DURMAZ (10 Kasım 2026). Eksen bütün
     seans (04:00 → uzatılmış seansın sonu) ve açılış öncesinde eldeki veri
     onun ilk %5–15'i: kartın solunda küçük bir kıpırtı, gerisi boş bir
     kesik çizgi — "grafik yüklenmemiş" gibi okunuyordu (canlı, 12:43 TR).
     Eksen DARALMIYOR (14 Ekim kararı: bar sırası günü yarım gösterir);
     boş kalan kısım adlandırılıyor, hepsi eldeki veriden:
     - SON FİYAT ÇİZGİSİ: eğrinin son noktasından sağ kenara noktalı ince
       çizgi, yön tonunda. Fiyatın şu anki seviyesi; önceki kapanışın kesik
       çizgisiyle arasındaki açıklık günün farkının kendisi. Tahmin değil:
       yatay ve noktalı, veri çizgisinin (dolu) devamı gibi çizilmiyor.
     - ÖN SEANS KUŞAĞI: açılış çizgisinin solu çukur tonda (`.preZone`);
       eldeki verinin eksenin hangi diliminde durduğu bir bakışta okunuyor.
     - AÇILIŞ İMİ ADIYLA: zilin dikey çizgisi "Açılış 17:30" künyesini
       taşıyor (saat okurun diliminde, `lib/session-clock.ts`); çizgi
       açılışın gerisindeyse boşluğun NEDEN boş olduğu yazıyor.
     Eğri eksenin %88'ini geçtiyse (seansın sonu) çizgi basılmaz.
     1 Aralık 2026: ön seans kuşağı artık her zaman (akşam seansının kuşağı
     da eklendi) ve "Açılış" künyesi tam seans eksenine katıldı — aşağıda
     "SEANS EKSENİ". */
  const last = frame?.shown.at(-1);
  const lastX = frame && last?.time !== undefined ? frame.xShare(last.time) : null;
  const nowLine = frame && last && lastX !== null && lastX < 0.88 ? { x: lastX, y: frame.yShare(last.value) } : null;
  const openX = frame ? frame.xShare(rail.openAt) : null;
  const closeX = frame ? frame.xShare(rail.closeAt) : null;
  /* SEANS EKSENİ (1 Aralık 2026). Sahibinin sözü: "çok daha görsel ele
     alalım". Canlı 1440'ta seans sürerken eğrinin sağ yarısı boş bir
     kesik çizgiydi (doğru veri: gelecek saatler henüz yok) ve ölü
     duruyordu; eksende yalnız açılış öncesinde bir "Açılış 17:30" künyesi
     vardı. Şimdi grafiğin altında günün üç seansı bir ŞERİT olarak okunur:
     Ön Seans · Asıl Seans · Akşam Seansı, sınırlarında okurun dilimindeki
     saat (TR önce, `lib/session-clock.ts`; yaz saati kaymasını eksen
     kendisi taşır, sabit saat yazılmaz). Şeridin dolu kısmı eldeki son
     barın anına kadar — "veri buraya kadar" der, tahmin değil; içinde
     bulunulan seansın adı koyu (yalnız gün sürerken, `rail.live`). Grafikte de iki seans dışı kuşak çukur
     tonda (`.preZone`, `.afterZone`): boş sağ yarı artık "akşam seansı
     henüz gelmedi" diye okunur. Konumlar eğrinin kendi ölçeğinden
     (`sparkFrame` iç payı dahil): şerit eğriyle piksel piksel aynı hatta.
     Eski "Açılış" künyesi (`chartAxis`) bu şeridin içine katıldı. */
  const zone = displayZone(locale);
  const clock = (unix: number) => formatInZone(new Date(unix * 1000), zone);
  const span = rail.domain[1] - rail.domain[0];
  const plotX = (unix: number) =>
    frame ? (frame.inset + ((unix - rail.domain[0]) / span) * frame.innerW) / spark.width : 0;
  const lastTime = last?.time ?? null;
  const segments = frame
    ? ([
        { key: "pre", from: rail.domain[0], to: rail.openAt, name: t.sessionBell.sessions.pre },
        { key: "regular", from: rail.openAt, to: rail.closeAt, name: t.sessionBell.sessions.regular },
        { key: "after", from: rail.closeAt, to: rail.domain[1], name: t.sessionBell.sessions.after },
      ] as const)
        .filter((segment) => segment.to > segment.from)
        .map((segment) => ({
          ...segment,
          left: plotX(segment.from),
          width: plotX(segment.to) - plotX(segment.from),
          done: lastTime === null ? 0 : Math.min(1, Math.max(0, (lastTime - segment.from) / (segment.to - segment.from))),
          now: Boolean(rail.live) && lastTime !== null && lastTime >= segment.from && lastTime < segment.to,
        }))
    : [];

  /* Ön seansta sağlayıcının gün aralığı hâlâ önceki seanstır. Ayrıca
     gecikmeli aralığın dışında kalan anlık fiyatı uçlara sıkıştırmak,
     yeni zirveyi veya yeni dibi başka bir fiyatla işaretliyordu. */
  const range =
    drawSpark && lastTime !== null && lastTime >= rail.openAt &&
    quote!.low !== null && quote!.high !== null && quote!.high > quote!.low &&
    quote!.low <= quote!.price && quote!.price <= quote!.high
      ? { low: quote!.low, high: quote!.high }
      : null;
  const at = (value: number) =>
    range ? Math.min(100, Math.max(0, ((value - range.low) / (range.high - range.low)) * 100)) : 0;
  const pricePos = range ? at(quote!.price) : 0;

  return (
    <div className={c.hero} data-chart={loading || drawSpark || undefined} data-pending={loading || undefined}>
      <div className={c.reading}>
        {!quote ? (
          <p className="text-xs text-muted">{NO_VALUE}</p>
        ) : (
          <>
            {/* YÜZDE FİYATIN YANINDA (29 Aralık 2026, sahibinin sözü:
                "yüzdesel değişim falan alt satıra kayıyor mesela yer varsa
                başlığın yanında yazabilir"). Fiyat ile değişim tek satır;
                yalnız sığmayınca alta iner (`.quoteLine` → `flex-wrap`). */}
            <div className={c.quoteLine}>
              <p className={cn("numeral", c.price)} data-quiet={!sparkOk || undefined}>
                {sparkOk && !loading ? <RollingFigure value={formatPrice(quote.price, locale)} /> : formatPrice(quote.price, locale)}
              </p>
              {sparkOk && <p className={cn("numeral", c.change, toneText)}>
                <ChangePill changePct={quote.changePct} locale={locale} size="lg" className={c.pill} />
                {quote.change !== null && <span>{formatChange(quote.change, locale)}</span>}
              </p>}
            </div>
          </>
        )}
        {/* FON SAYFASI ADIYLA (29 Kasım): kahraman bütünüyle bağlantıydı ve
            yalnız küçük bir okla fonun sayfasına gittiğini söylüyordu; seçici
            rayın hemen altında "kart da bir seçici mi?" sorusunu doğuruyordu.
            1 Ocak 2027: fiyatın künyesiyle aynı satırda — yüzdenin seansı
            solda, fiyatın hangi fona ait olduğu sağında. */}
        <p className={c.noteLine}>
          {entry.priceNote && <span>{entry.priceNote}</span>}
          <Link href={`/hisse/${proxy}`} prefetch={false} className={c.fundPage}>
            <span className="numeral">{proxy}</span> {t.markets.fundPage}
            <ArrowUpRight size={13} weight="bold" className={c.arrow} aria-hidden />
          </Link>
        </p>
        {/* GÜN ARALIĞI (17 Ekim): kıvılcım şekli söylüyor, aralık
            ölçüyü — günün dibi ve tepesi arasında fiyat nerede.
            Kıvılcımla aynı kural: sayı bu seansa ait değilse yok.
            29 Kasım: geniş ekranda okuma kolonunun dibinde, eğrinin
            tabanıyla aynı hatta. */}
        {range && (
          <div
            className={cn(styles.dayRange, c.range)}
            aria-label={`${t.markets.dayRange}: ${formatPrice(range.low, locale)} – ${formatPrice(range.high, locale)}`}
          >
            <span className={c.rangeLabel}>{t.markets.dayRange}</span>
            <span className="numeral">{formatPrice(range.low, locale)}</span>
            <i className={styles.rangeLane} aria-hidden>
              <span className={cn("bar-fill", c.rangeBar)} data-draw style={{ width: `${pricePos}%` }} />
              <span className={styles.rangeDot} data-tone="flat" style={{ left: `${pricePos}%` }} />
            </i>
            <span className="numeral">{formatPrice(range.high, locale)}</span>
          </div>
        )}
      </div>

      {loading && <div className={cn(c.chartCol, "skeleton")} aria-hidden />}
      {drawSpark && (
        <div className={c.chartCol}>
          <div className={cn(styles.chart, c.chart)}>
            {ticks.map((x) => (
              <i key={x} className={cn(styles.sessionTick, c.tick)} style={{ left: `${(x * 100).toFixed(2)}%` }} aria-hidden />
            ))}
            {openX !== null && (
              <i className={cn(styles.preZone, c.preZone)} style={{ width: `${(openX * 100).toFixed(2)}%` }} aria-hidden />
            )}
            {closeX !== null && (
              <i className={c.afterZone} style={{ left: `${(closeX * 100).toFixed(2)}%` }} aria-hidden />
            )}
            {nowLine && (
              <i
                className={styles.nowLine}
                data-tone={tone}
                style={{ left: `${(nowLine.x * 100).toFixed(2)}%`, top: `${(nowLine.y * 100).toFixed(2)}%` }}
                aria-hidden
              />
            )}
            <Sparkline
              points={points}
              title={`${label} · ${locale === "tr" ? "1G" : "1D"}`}
              tone={tone}
              width={spark.width}
              height={spark.height}
              strokeWidth={spark.strokeWidth}
              baseline={quote!.prevClose}
              domain={rail.domain}
              split={rail.openAt}
              className={styles.spark}
            />
            {/* preserveAspectRatio="none" enine uzayan SVG'de son noktayı
                elipse çevirir. Ana sayfa gibi aynı ölçekte HTML im kullan. */}
            {frame && last && (
              <>
                <i
                  className={cn(c.lastDot, toneText, "spark-dot")}
                  aria-hidden
                  style={{
                    left: `${(frame.xOf(last, frame.shown.length - 1) / spark.width) * 100}%`,
                    top: `${frame.yShare(last.value) * 100}%`,
                  }}
                />
                <IndexProbe
                  key={`${proxy}-${rail.domain[0]}`}
                  points={points.map((point, i) => ({
                    ...point,
                    x: Number(((frame.xOf(point, i) / spark.width) * 100).toFixed(3)),
                    y: Number((frame.yShare(point.value) * 100).toFixed(3)),
                  }))}
                  label={`${label} (${proxy})`}
                  hint={t.today.indexChart}
                  locale={locale}
                />
              </>
            )}
            {baseShare !== null && quote!.prevClose !== null && (
              <span
                className={cn(styles.baseLabel, c.base)}
                data-side={baseSide}
                style={{ top: `${(baseShare * 100).toFixed(2)}%` }}
              >
                {t.markets.prevClose} <b className="numeral">{formatPrice(quote!.prevClose, locale)}</b>
              </span>
            )}
          </div>
          {segments.length > 0 && (
            <ol className={c.sessionAxis} aria-label={t.dayRail.title}>
              {segments.map((segment, index) => (
                <li
                  key={segment.key}
                  className={c.sessionSeg}
                  data-now={segment.now || undefined}
                  data-key={segment.key}
                  style={{ left: `${(segment.left * 100).toFixed(2)}%`, width: `${(segment.width * 100).toFixed(2)}%` }}
                >
                  <i className={c.sessionLane} aria-hidden>
                    {segment.done > 0 && (
                      <i className={cn(c.sessionDone, "bar-fill")} data-draw style={{ width: `${(segment.done * 100).toFixed(2)}%` }} />
                    )}
                  </i>
                  <span className={c.sessionLabel}>
                    <b className="numeral">{clock(segment.from)}</b>
                    <span className={c.sessionName}>{segment.name}</span>
                  </span>
                  {index === segments.length - 1 && (
                    <b className={cn("numeral", c.sessionEnd)}>{clock(segment.to)}</b>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Kapağın yer tutucusu — YAPIYLA eşleşir: ray gerçek bağlantılarla (seçim
 * yüklenirken de çalışır, hap yerinde), gövde ölçülmüş boyda plaka.
 */
export function IndexCoverSkeleton({
  tabs,
  activeKey,
  hours = false,
  t,
}: {
  tabs: { key: string; label: string; proxy?: string; href: string }[];
  activeKey: string;
  /** Kök sayfa: dipteki Piyasa Saatleri satırının yeri (telefon). */
  hours?: boolean;
  t: Dictionary;
}) {
  return (
    <div className={c.coverWrap}>
      <Panel className={c.cover}>
        <div className={c.coverRail}>
          {/* Mini eğrinin yeri de ayrılır (1 Aralık): kart gerçek boyunda. */}
          <IndexSwitch items={tabs.map((tab) => ({ ...tab, spark: <Skeleton className="h-full w-full rounded-md" /> }))} active={activeKey} label={t.markets.indexSelect} />
        </div>
        <div className={c.fundSkeleton}><Skeleton className="h-full w-full" /></div>
        <div className={c.coverBody}>
          <Skeleton className={c.bodySkeleton} />
        </div>
        {hours && <div className={c.hoursRow} aria-hidden />}
      </Panel>
      <div className={c.stampSkeleton}><Skeleton className="h-3 w-64 max-w-full" /></div>
    </div>
  );
}
