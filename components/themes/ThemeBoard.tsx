import type { CSSProperties } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile, Panel, PanelHeader, Skeleton } from "@/components/ui/primitives";
import { themeTitle } from "@/content/themes";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { ThemeBoard as ThemeBoardData, ThemeCard } from "@/lib/theme-board";
import { boardAxis, heatOf } from "@/lib/theme-view";
import { cn, directionOf, directionText, formatPercent, NO_VALUE } from "@/lib/utils";
import { RollingFigure } from "./RollingFigure";
import styles from "./ThemeBoard.module.css";

/**
 * Temalar panosu — `/temalar` dizininin gövdesi (10 Kasım 2026, yeniden tasarım).
 *
 * ÖNCE: kapakta on satırlık sıralama, altında on kartlık asimetrik galeri.
 * Aynı medyan İKİ KEZ yazılıyordu (sıralamada 14 punto, kartta 54 punto) ve
 * on dev renkli rakam on ayrı kutuda duruyordu: her kartın dağılım şeridi
 * kendi kutusunda, kendi "−%3 · 0 · +%3" etiketiyle (10 × 3 = 30 etiket) ve
 * kartlar editoryal sırada olduğu için "hangisi önde" sorusu ancak kapağa
 * geri dönülerek cevaplanıyordu. Dar kartın yanındaki geniş kartta 81
 * piksele varan ölü boşluk (1440, canlı), telefonda sayfa 5.787 piksel.
 *
 * ŞİMDİ: tek pano. Her tema bir SATIR, satırlar günün medyanına göre sıralı
 * ve bütün çubuklar AYNI eksende alt alta: sıfır çizgisi satırlardan
 * kesintisiz geçiyor. Kart sayısı ne olursa olsun pano dolu biter: ızgara
 * yok, yarım satır yok.
 *
 * GÖRSEL SIRALAMA (10 Kasım akşamı, ikinci tur; sahibinin sözü: "Temalar
 * ekranını daha görsel yapmak için…", "şirketlerin adı ve logolar az daha
 * büyüyebilir", "yatayda uzun KALIN çizgi seviyorum"). Sabahki pano
 * okunaklıydı ama KURUYDU: 68 piksellik tablo satırı, 16 punto ad, 22
 * piksellik logolar, 8 piksellik çubuk 391 piksellik sütunun yarısında
 * (en uzun çubuk 160 piksel), yanında ne olduğu künyeden öğrenilen ölçüt
 * çentiği ve 52 piksellik oran çizgisi. Şimdi satır üç şey GÖSTERİYOR:
 *   1. KİM: ad 22/700, altında üyelerin 32 piksellik logoları (ilk altı,
 *      fazlası "+N"; bindirme yok).
 *   2. NE KADAR: sıfırdan medyana 14 piksellik çubuk; medyanın sayısı
 *      çubuğun UCUNDA (ayrı sütunda değil: göz çubuğu izleyip sayıya
 *      varıyor). Eksen simetrik değil, günün aralığı kadar (`boardAxis`):
 *      −%0,35 … +%0,83'lük günde sıfır soldan üçte birde, en uzun çubuk
 *      sütunun ucuna dayanıyor (1440'ta 160 → ~330 piksel).
 *   3. İÇERİDE NE VAR: üye ISI ŞERİDİ. Her üye dolu bir karo, en zayıftan
 *      en güçlüye sıralı (eksenle aynı yön), rengi günlük değişim (ısı haritasının kademeleri,
 *      `heatOf`). Sıralı olduğu için şerit aynı anda yükselen/düşen oranı:
 *      kırmızı blok ile yeşil bloğun sınırı oranın kendisi. Sabahki 52
 *      piksellik iki renkli çizginin ve üye çentiklerinin yerini aldı
 *      (çentik DEĞİL dolu karo: sahibinin "nokta nokta" itirazı). Karonun
 *      üstüne gelince sembol ve yüzde. Yanında sayılar ve iki uç üye
 *      adıyla: "↑ 12 · LLY +%2,10", "↓ 8 · AMGN −%0,42".
 * Karolar PİYASA DEĞERİNE göre değil DEĞİŞİME göre sıralı (brifteki öneri
 * piyasa değeriydi): eş karoda büyüklük zaten okunmuyor, değere göre
 * dizilince renkler karışıp "kaçı yeşil" sorusu sayılmadan cevaplanmıyordu;
 * büyüklük detaydaki haritanın işi.
 *
 * ÖLÇÜT FONU ÇENTİĞİ panodan KALKTI (aynı tur): çubuğun üstünde tek başına
 * duran koyu çentik okurun çözmesi gereken ikinci bir imdi ve günün
 * aralığını aşınca (SMH −%1,47, eksen −%0,35'te bitiyor) uca yapışıp yanlış
 * yeri gösteriyordu. Kıyas detay kapağında, iki kalın çubukla
 * (`ThemeReading`).
 *
 * UÇ TEMALAR TONLA AYRIŞIR: günün en güçlü ve en zayıf temasının satırı
 * yönünün renginde çok hafif yıkanır (%5–6; çip yok, renk duvarı yok).
 * Sabahki "Günün En Güçlüsü" çipi satırda kalktı: aynı bilgi kapakta ve
 * sıranın kendisinde (01 ve son satır). Gece kapaktaki iki uç kutusu da
 * kalktı (app/(app)/temalar/page.tsx → HeroSummary): uçları artık YALNIZ bu ton
 * ve sıra söylüyor.
 * DEĞİŞTİ (28 Kasım, Görsel Tur 7): yıkama da KALKTI. 28 Kasım kuralı
 * "satır vurgu zemini yok; yön çubukta ve hapta" (arayuz.md → Yoğunluk ve
 * tekrar): 01'in yeşil ve son satırın pembe zemini uyarı gibi okunuyordu.
 * Uçları sıra (01, son satır) ve çubuğun yönü söylüyor.
 *
 * SIRA VERİYE BAĞLI AMA KUTU OYNAMIYOR. Eski galeri sırayı veriye
 * bağlamıyordu ("yedek ile canlı ızgara farklı olur, akışla gelen veri
 * kartları yerinden oynatırdı" — 28 Eylül). O kaygı eş boylu satırlarda
 * yok: yedek aynı sayıda satırı editoryal sırayla ve sayısız basıyor, veri
 * inince satırların İÇİ değişiyor, panonun boyu değil (ana sayfa bandının
 * sıralaması aynı kuralla çalışıyor: `RankBars`; sabah `ThemeRanking`di,
 * aynı gün silindi).
 *
 * Ortak kümenin DIŞINDA kalan tema (yüzdesi başka seansı anlatan) dipte,
 * sayısız ve çubuksuz: bir önceki günün medyanını bugünün ekseninde
 * göstermek onu bugünün en zayıfı gibi okuturdu (28 Eylül denetimi; ana
 * sayfa bandında aynı kural — MarketTexture.tsx → `themeRows`).
 *
 * HAREKET (≤ ~900 ms, opaklık 0'dan başlayan yok): çubuk sıfırdan uzar
 * (`bar-fill`, 700 ms; satır kademesi en çok 5 × `--step`), ısı karoları
 * soldan sağa tonlanır (`--mark`, kademe en çok 10 × `--step` = 400 ms),
 * uçtaki sayı yuvarlanır (`RollingFigure`). Satır `data-draw`: ekranın
 * altındaki satır son karede bekler, girince oynar.
 *
 * DEĞİŞTİ (29 Kasım, sahibinin isteği: "çok tek düze… genel kartlar falan
 * yapabiliriz, sağ-sol dengesi gibi, bazıları öne de çıkabilir… çok görsel
 * olsun"). On eş boylu satır (1440'ta 110 piksel, hepsi aynı kalıp: ad +
 * altı logo, çubuk + logolu ısı şeridi, iki uç üye) KALKTI; LOGOLAR SATIRDA
 * İKİ KEZ basılıyordu (logo dizisi ve ısı karoları) ve pano bir tablo gibi
 * okunuyordu. Şimdi iki katman:
 *   1. KAHRAMANLAR: ortak kümenin en güçlü ve en zayıf teması yan yana iki
 *      büyük kart (≥ 768; telefonda alt alta). Kartın tepesinde yönün 3
 *      piksellik şeridi (bilanço/teknik kartlarının dili), sıra rozeti,
 *      ad 28/700, temanın tek cümlesi, display medyan (48/700), ortak
 *      eksende 12 piksellik çubuk, LOGOLU ÜYE MOZAİĞİ (her üye kendi ısı
 *      tonunda bir karo, ortasında logosu; zayıftan güçlüye) ve öne çıkan
 *      üye (en güçlüde en güçlü üye, en zayıfta en zayıf üye).
 *   2. KALANLAR: iki kolonlu kart ızgarası (≥ 768; telefonda tek kolon).
 *      Kartta sıra rozeti, ad, medyan, AYNI eksende 8 piksellik çubuk, renk
 *      yalnız ısı şeridi (10 piksel, logosuz) ve TEK logo kümesi (ilk altı
 *      üye, fazlası "+N") ile yükselen/düşen sayısı. Uç üye adları kartlardan
 *      çıktı (yalnız kahramanda): yoğunluk ve tekrar kuralı.
 * Eski kararlardan kalanlar: sıra veriye bağlı ve görünür (rozet, 01…10),
 * bütün çubuklar tek eksende (`boardAxis`, `--zero` panonun kökünde; kart
 * kart karşılaştırılabilir), ısı tonları ve eşikleri, "satır vurgu zemini
 * yok" (kart zemini nötr, yön yalnız şeritte, çubukta ve rakamda), kalın
 * yatay çubuk. 10 Kasım "logolar büyüsün" ve 11 Kasım "yeşil kırmızı yerlere
 * logo" istekleri kahramanın mozaiğinde yaşıyor; küçük kartta ısı karosuna
 * logo konmadı: 1024'te kart içi ~420 piksel, 21 üyede karo 17 piksele
 * iniyor ve logo düşüyordu; logo dizisi her genişlikte okunur.
 * Kahraman yalnız ortak kümede en az iki tema varken; yoksa bütün temalar
 * ızgarada. Yedek (sayısız) ilk iki editoryal temayı kahraman kalıbında
 * basar: veri inince kutular aynı yerde kalır, içleri değişir. Izgaradaki
 * kart sayısı tekse son kart iki kolonu kaplar (kolon dipleri eşit biter).
 * Ölçüm ThemeBoard.module.css → "ÖLÇÜM 4".
 *
 * DEĞİŞTİ (1 Aralık 2026, sahibinin sözü: "alan varsa logolar böyle
 * kesilmesin ve bir tık daha büyük olsun logolar; sağda alan varsa alanı
 * güzel kullanalım"). Kartın logo kümesi sabit altıda kesiliyordu ("+11",
 * "+15") ve 1440'ta logolarla sayım arasında ~300 piksel boş duruyordu.
 * Şimdi sunucu bütün üyeleri basar, kapsayıcı sorgusu sığan kadarını açar
 * (karo 28 → 38; < 1024'te 24 → 34); "+N" her kademe için sunucuda basılı,
 * CSS yalnız geçerli kademeninkini gösterir, yani N gerçekten gizlenen
 * sayıdır (istemci ölçümü yok, ilk boyamada doğru). Kahraman mozaiği sabit
 * 40'lık karolu sıradan `auto-fill` ızgarasına geçti: ilk sıra kartın iki
 * kenarına dayanıyor, karo 40 → ~46, logo 24 → ~28. Sıra rozeti mono
 * künyeden ana fonta (700) döndü. Ölçüm
 * ThemeBoard.module.css → "ÖLÇÜM 5".
 *
 * ÖLÇÜM: ThemeBoard.module.css başında.
 */

/** Küçük kartta "+N" kademelerinin tavanı: kapsayıcı sorgusunun en geniş
    kademesi (ThemeBoard.module.css → "LOGO KADEMELERİ", aynı sayı). */
const LOGO_TIERS = 30;
/** Üyesi henüz inmemiş kartta iskelet karo sayısı. */
const GHOST_LOGOS = 6;
/** Isı karolarının kademe tavanı: 10 × `--step` (40 ms) = 400 ms. */
const HEAT_STAGGER = 10;
/* Panonun ekseni (`boardAxis`, taban aralık `BOARD_MIN_SPAN`) 10 Kasım
   gecesi lib/theme-view.ts'e taşındı; testi tests/theme-view.test.ts. */

type Axis = ReturnType<typeof boardAxis>;
type Point = { symbol: string; change: number };
type Entry = { card: ThemeCard; rank: number };

export function ThemeBoard({
  board,
  basis,
  locale,
  t,
}: {
  board: ThemeBoardData;
  /** Ortak ölçeğin seansı; yedekte yok. */
  basis: "session" | "lastClose" | null;
  locale: Locale;
  t: Dictionary;
}) {
  const inScale = (card: ThemeCard) => basis !== null && card.basis === basis && card.median !== null && Number.isFinite(card.median);
  const sorted = basis
    ? [...board.cards].sort((a, b) => {
        if (inScale(a) !== inScale(b)) return inScale(a) ? -1 : 1;
        return inScale(a) ? b.median! - a.median! : 0;
      })
    : board.cards;
  /* Eksen ortak seans kümesi varken (yedekte `basis` yok: sayısız pano). */
  const axis = basis === null ? null : boardAxis(board.cards.filter(inScale).map((card) => card.median!));
  const pre = board.phase === "pre-market";
  const closed = board.phase === "lastClose";
  const comparable = sorted.filter(inScale).length;

  /* Sıra numarası sıralı listedeki yer; kahramanlar ızgaradan çıkınca da
     01 ve son sıra numarasını taşır. */
  /* Seans dışı üye veya yedek veri sıralamaya girmez. Aynı medyan
     aynı sırayı alır. İki uç eşitse güçlü ve zayıf ayrımı da yok. */
  const ordered = comparable >= 2 && sorted[0].median !== sorted[comparable - 1].median;
  const ranked: Entry[] = sorted.map((card) => ({
    card,
    rank: ordered && inScale(card) ? sorted.findIndex((other) => other.median === card.median) + 1 : 0,
  }));
  const heroIdx = ordered ? [0, comparable - 1] : [];
  const rest = ranked.filter((_, i) => !heroIdx.includes(i));
  const ctx: CardCtx = { axis, inScale, locale, t };

  return (
    <Panel className={styles.panel}>
      <PanelHeader
        title={!ordered ? t.themes.eyebrow : pre ? t.themes.rankTitlePre : closed ? t.themes.rankTitleClose : t.themes.rankTitle}
        meta={comparable > 0 ? t.themes.rankMeta : undefined}
      />
      <div
        className={styles.board}
        style={{ "--zero": axis ? `${axis.zero.toFixed(2)}%` : "50%" } as CSSProperties}
      >
        {heroIdx.length === 2 && (
          <div className={styles.heroes}>
            <HeroCard ctx={ctx} entry={ranked[heroIdx[0]]} role="lead" />
            <HeroCard ctx={ctx} entry={ranked[heroIdx[1]]} role="lag" />
          </div>
        )}
        <ol className={styles.grid}>
          {rest.map((entry, k) => (
            <GridCard
              key={entry.card.theme.slug}
              ctx={ctx}
              entry={entry}
              index={k}
              wide={rest.length % 2 === 1 && k === rest.length - 1}
            />
          ))}
        </ol>
      </div>
      {/* Künye panelin İÇİNDE, hairline ile (ekran düzeni 6): iki çizimin okuması. */}
      {comparable > 0 && <p className={styles.legend}>
        <span><i className={styles.keyBar} aria-hidden />{t.themes.benchMedian}</span>
        <span>
          <i className={styles.keyHeat} aria-hidden>
            {[-4, -3, -2, -1, 1, 2, 3, 4].map(level => (
              <i key={level} data-tone={level > 0 ? "up" : "down"} data-level={Math.abs(level)} />
            ))}
          </i>
          {t.themes.boardKeyHeat}
        </span>
        <span className={styles.legendNote}>{t.themes.boardNote}</span>
      </p>}
    </Panel>
  );
}

type CardCtx = {
  axis: Axis | null;
  inScale: (card: ThemeCard) => boolean;
  locale: Locale;
  t: Dictionary;
};

/** Kartın ortak okuması: canlı mı, medyan, sıralı üyeler, çubuk boyu. */
function readCard(card: ThemeCard, { axis, inScale, locale }: CardCtx) {
  const live = inScale(card) && axis !== null;
  const median = live ? card.median! : null;
  /* Üyeler en zayıftan en güçlüye (eksenle aynı yön: sol düşüş, sağ
     yükseliş); seansı tutmayan üye sonda, nötr. */
  const points: Point[] = live ? [...card.points].sort((a, b) => a.change - b.change) : [];
  const missing = live ? card.members.length - points.length : 0;
  const length = median === null || median === 0 ? 0 : Math.abs(median) * axis!.unit;
  const logoOf = (symbol: string) => card.members.find((member) => member.symbol === symbol)?.logoUrl ?? null;
  const pct = (value: number) => formatPercent(value, locale);
  return { live, median, points, missing, length, logoOf, pct };
}

function spreadLabel(card: ThemeCard, live: boolean, t: Dictionary) {
  return card.up === null || !live
    ? t.themes.spreadMissing
    : t.themes.spreadLabel
        .replace("{count}", String(card.points.length))
        .replace("{up}", String(card.up))
        .replace("{down}", String(card.down));
}

/* Ortak eksende sıfırdan medyana uzanan çubuk; kulvar tam genişlik, sıfır
   çentiği her kartta aynı x'te (`--zero` panonun kökünde). Çizim globals'ın
   DEĞER ÇUBUĞU sınıflarıyla, boy `--bar-h` (kart 8, kahraman 12). */
function AxisBar({ median, length, hero }: { median: number | null; length: number; hero?: boolean }) {
  return (
    <span className={cn("value-lane", styles.lane)} data-hero={hero || undefined} aria-hidden>
      {median !== null && (
        <>
          <i
            className={cn("value-bar bar-fill", styles.bar)}
            data-tone={directionOf(median)}
            data-end={median >= 0 ? "end" : "start"}
            style={
              median >= 0
                ? { left: "var(--zero)", width: `${length.toFixed(2)}%` }
                : { right: "calc(100% - var(--zero))", width: `${length.toFixed(2)}%` }
            }
          />
          <i className="value-notch" data-quiet style={{ left: "var(--zero)" }} />
        </>
      )}
    </span>
  );
}

function Figure({ median, pct, className }: { median: number | null; pct: (v: number) => string; className?: string }) {
  return (
    <span className={cn("numeral", className, median === null ? "text-muted" : directionText(directionOf(median)))}>
      {median === null ? NO_VALUE : <RollingFigure value={pct(median)} />}
    </span>
  );
}

function Counts({ card, live, t }: { card: ThemeCard; live: boolean; t: Dictionary }) {
  return (
    <span className={styles.tally}>
      <span data-tone="up">
        <ArrowUp weight="bold" size={12} aria-hidden />
        <b className={cn("numeral", !live && "text-muted")}>{live && card.up !== null ? card.up : NO_VALUE}</b>
        <span className="sr-only"> {t.themes.up}</span>
      </span>
      <span data-tone="down">
        <ArrowDown weight="bold" size={12} aria-hidden />
        <b className={cn("numeral", !live && "text-muted")}>{live && card.down !== null ? card.down : NO_VALUE}</b>
        <span className="sr-only"> {t.themes.down}</span>
      </span>
    </span>
  );
}

/** Üye sırası fiyat değişimine göre. Son sırayı doldurmak için logo
 * taşımak sıralamayı bozardı. Gerekli satır sayısını koruyup kalanları
 * ilk satırlara birer tane dağıt. Örneğin 21 üye 11+10, 14 üye 7+7. */
function rowSize(total: number, index: number, capacity: number) {
  const rows = Math.ceil(total / capacity);
  const base = Math.floor(total / rows);
  return index < (total % rows) * (base + 1) ? base + 1 : base;
}

function HeroCard({ ctx, entry, role }: { ctx: CardCtx; entry: Entry; role: "lead" | "lag" }) {
  const { card, rank } = entry;
  const { locale, t } = ctx;
  const { live, median, points, length, logoOf, pct } = readCard(card, ctx);
  const featured = role === "lead" ? points[points.length - 1] ?? null : points[0] ?? null;
  /* Mozaik: canlıda ısı tonlu karolar (zayıftan güçlüye), seansı tutmayan
     üye sonda nötr; yedekte ve ölçek dışında üyelerin logoları nötr karoda. */
  const tiles: { symbol: string; logoUrl: string | null; change: number | null }[] = [
    ...points.map((point) => ({ symbol: point.symbol, logoUrl: logoOf(point.symbol), change: point.change })),
    ...card.members
      .filter((member) => !points.some((point) => point.symbol === member.symbol))
      .map((member) => ({ symbol: member.symbol, logoUrl: member.logoUrl, change: null })),
  ];
  /* Az üyeli (≤ 8) temada karolar sırayı doldurur, kartın kalan boyuna
     uzar ve üyenin yüzdesini de taşır: 5 üyeli kahramanın tek sıralık
     mozaiği komşusunun iki-üç sırası yanında boş kalıyordu (1024'te ~110
     piksel, ilk tur görüntüsü). */
  const size = tiles.length > 0 && tiles.length <= 8 ? "l" : "m";

  return (
    <Link
      href={`/temalar/${card.theme.slug}`}
      prefetch={false}
      className={styles.hero}
      data-draw
      data-tone={median === null ? "flat" : directionOf(median)}
      data-role={role}
    >
      <span className={styles.heroTop}>
        <span className={cn("numeral", styles.rank)}>{String(rank).padStart(2, "0")}</span>
        <span className={styles.kicker}>{role === "lead" ? t.themes.heroLead : t.themes.heroLag}</span>
        <span className={styles.coverage}>
          {points.length < card.members.length
            ? t.themes.coverage.replace("{count}", String(points.length)).replace("{total}", String(card.members.length))
            : t.themes.companies.replace("{count}", String(card.members.length))}
        </span>
        <ArrowUpRight weight="bold" size={18} className={styles.arrow} aria-hidden />
      </span>
      <b className={styles.heroName}>{themeTitle(card.theme, locale)}</b>
      <span className={styles.heroFigureRow}>
        <Figure median={median} pct={pct} className={styles.heroFigure} />
        <Counts card={card} live={live} t={t} />
      </span>
      <AxisBar median={median} length={length} hero />
      <span className={styles.mosaic} data-size={size} data-balanced={tiles.length > 0 || undefined} role="img" aria-label={spreadLabel(card, live, t)}>
        {tiles.length === 0
          ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className={styles.tileGhost} />)
          : tiles.map((tile, k) => {
              const heat = tile.change === null ? null : heatOf(tile.change);
              return (
                <i
                  key={tile.symbol}
                  className={styles.tile}
                  data-tone={heat?.tone ?? "none"}
                  data-level={heat?.level}
                  data-tip={tile.change === null ? tile.symbol : `${tile.symbol} ${pct(tile.change)}`}
                  style={{
                    "--k": Math.round((k / Math.max(tiles.length - 1, 1)) * HEAT_STAGGER),
                    "--n4": rowSize(tiles.length, k, 4),
                    "--n5": rowSize(tiles.length, k, 5),
                    "--n6": rowSize(tiles.length, k, 6),
                    "--n7": rowSize(tiles.length, k, 7),
                    "--n9": rowSize(tiles.length, k, 9),
                    "--n11": rowSize(tiles.length, k, 11),
                  } as CSSProperties}
                >
                  <LogoTile symbol={tile.symbol} logoUrl={tile.logoUrl} size="md" className={styles.tileLogo} />
                  {size === "l" && tile.change !== null && <span className={cn("numeral", styles.tilePct)}>{pct(tile.change)}</span>}
                </i>
              );
            })}
      </span>
      {featured && (
        <span className={styles.heroFoot}>
          <span className={styles.label}>{role === "lead" ? t.themes.best : t.themes.worst}</span>
          <span className={styles.featured}>
            <LogoTile symbol={featured.symbol} logoUrl={logoOf(featured.symbol)} size="md" card />
            <span className={cn("numeral", styles.featuredSymbol)}>{featured.symbol}</span>
            <b className={cn("numeral", styles.featuredPct, directionText(directionOf(featured.change)))}>{pct(featured.change)}</b>
          </span>
        </span>
      )}
    </Link>
  );
}

function GridCard({ ctx, entry, index, wide }: { ctx: CardCtx; entry: Entry; index: number; wide: boolean }) {
  const { card, rank } = entry;
  const { locale, t } = ctx;
  const { live, median, points, missing, length, pct } = readCard(card, ctx);
  /* Logo dizisi ısı satırındaki şirketlerle aynı sırada. Seansı
     doğrulanamayanlar sonda, karşılaştırma yoksa editoryal sıra kalır. */
  const order = new Map(points.map((point, i) => [point.symbol, i]));
  const members = live ? [...card.members].sort((a, b) =>
    (order.get(a.symbol) ?? points.length) - (order.get(b.symbol) ?? points.length),
  ) : card.members;

  return (
    <li className={styles.cell} data-wide={wide || undefined}>
      <Link
        href={`/temalar/${card.theme.slug}`}
        prefetch={false}
        className={styles.card}
        data-draw
        style={{ "--i": index } as CSSProperties}
      >
        <span className={styles.cardHead} data-ranked={rank > 0 || undefined}>
          {rank > 0 && <span className={cn("numeral", styles.rank)}>{String(rank).padStart(2, "0")}</span>}
          <b className={styles.cardName}>{themeTitle(card.theme, locale)}</b>
          {live ? <Figure median={median} pct={pct} className={styles.cardFigure} />
            : <ArrowUpRight size={17} weight="bold" className={styles.arrow} aria-hidden />}
        </span>
        {/* Sıralı görünümde ortak ekseni iki uç kart zaten çiziyor.
            Küçük kartta medyan sayısı ve sıra durur. Hemen altındaki
            tek şerit, üzerine gelince üyenin değerini gösteren harita.
            Uç kartları olmayan eşitlikte eksen burada korunur. */}
        {live && rank === 0 && <AxisBar median={median} length={length} />}
        {live && <span className={styles.heat} role="img" aria-label={spreadLabel(card, live, t)}>
          {points.length === 0 ? (
            <i className={styles.heatLane} />
          ) : (
            <>
              {points.map((point, k) => {
                const heat = heatOf(point.change);
                return (
                  <i
                    key={point.symbol}
                    className={styles.heatCell}
                    data-tone={heat.tone}
                    data-level={heat.level}
                    data-tip={`${point.symbol} ${pct(point.change)}`}
                    style={{ "--k": Math.round((k / Math.max(points.length - 1, 1)) * HEAT_STAGGER) } as CSSProperties}
                  />
                );
              })}
              {Array.from({ length: missing }, (_, k) => (
                <i key={`m${k}`} className={styles.heatCell} data-tone="none" style={{ "--k": HEAT_STAGGER } as CSSProperties} />
              ))}
            </>
          )}
        </span>}
        <span className={styles.cardFoot}>
          {/* SIĞAN KADAR LOGO (1 Aralık 2026, sahibinin sözü: "alan varsa
              logolar böyle kesilmesin ve bir tık daha büyük olsun"). Sunucu
              BÜTÜN üyeleri basar; kaçının sığdığına kapsayıcı sorgusu karar
              verir (kademe k = sığan karo sayısı). Her kademenin "+N"i de
              sunucuda basılı (`data-t`), CSS yalnız o kademeninkini açar:
              N her genişlikte gerçekten gizlenen üye sayısı, JS yok, ilk
              boyamada doğru. Son logo (`logoLast`) hiçbir kademede hapa yer
              açmak için gizlenmez: k üyeli temaya k karo sığıyorsa hepsi
              görünür, hap basılmaz. Ölçüm ThemeBoard.module.css → "ÖLÇÜM 5". */}
          <span className={styles.logos} aria-hidden>
            <span className={styles.logoRow}>
              {card.members.length === 0
                ? Array.from({ length: GHOST_LOGOS }, (_, i) => (
                    <Skeleton key={i} className={cn(styles.logo, i === GHOST_LOGOS - 1 && styles.logoLast)} />
                  ))
                : members.map((member, i) => (
                    <LogoTile
                      key={member.symbol}
                      symbol={member.symbol}
                      logoUrl={member.logoUrl}
                      size="lg"
                      className={cn(styles.logo, i === card.members.length - 1 && styles.logoLast)}
                      card
                    />
                  ))}
              {Array.from({ length: Math.min(card.members.length - 1, LOGO_TIERS) }, (_, i) => i + 1).map((tier) => (
                <span key={`t${tier}`} className={cn("numeral", styles.more)} data-t={tier}>
                  +{card.members.length - (tier - 1)}
                </span>
              ))}
            </span>
          </span>
          {live ? <Counts card={card} live t={t} /> : card.count !== null && (
            <span className={styles.coverage}>{t.themes.companies.replace("{count}", String(card.count))}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
