import type { CSSProperties } from "react";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile, Panel, PanelHeader, Skeleton } from "@/components/ui/primitives";
import { themeTitle } from "@/content/themes";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { ThemeBoard as ThemeBoardData, ThemeCard } from "@/lib/theme-board";
import { balancedColumns, boardAxis, MEMBER_PREVIEW, memberTally, memberTiles, type MemberTally, type MemberTile } from "@/lib/theme-view";
import { cn, directionOf, directionText, formatPercent, NO_VALUE } from "@/lib/utils";
import { MemberExpand } from "./MemberExpand";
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
 * DEĞİŞTİ (22 Aralık 2026, sahibinin sözü: "Yuzde degeri yazmiyor
 * anlasilmiyor degerleri iyi durmuyor daha iyi hale getirelim"). Canlı
 * ekranda kahraman mozaiği yalnız logo + renkli kutuydu (üyenin yüzdesi ve
 * sembolü yazmıyordu); küçük kartın ısı şeridindeki renkli parçaların hangi
 * şirkete ait olduğu ve ne anlattığı belli değildi; büyük sayının üye
 * medyanı olduğunu yalnız başlığın sağ ucundaki "Üye Medyanı" künyesi
 * söylüyordu. Şimdi:
 *   1. Her üye bir KARO: logo + sembol + günlük yüzde, zemini yönün
 *      yıkaması, yüzde yön renginde (yüzdesi yoksa nötr ve "–"). Kahramanda
 *      BÜTÜN üyeler ızgarada (logo solda); küçük kartta sığan kadar karo
 *      (logo üstte) + "+N".
 *   2. Sıra temanın yönünde (`memberTiles`, lib/theme-view.ts): artı temada
 *      en güçlü üye, eksi temada en zayıf üye ilk karo. Yazısız ısı şeridi
 *      ve ısı künyesi KALKTI; yükselen/düşen oranı ↑/↓ sayımında.
 *   3. Büyük sayının yanında küçük künye "Üye Medyanı" (`MedianTag`);
 *      başlığın sağındaki tekil künye kalktı.
 *   4. Kahramanın "En Güçlü / En Zayıf Üye" dip satırı kalktı: aynı üye ilk
 *      karoda yazıyor (yoğunluk ve tekrar kuralı).
 * Eksen çubuğu, sıra rozetleri, kahraman + ızgara düzeni, karo kademeleri
 * ve hareket (çubuk `bar-fill`, karolar `cellIn` kademesi) aynı.
 *
 * DEĞİŞTİ (22 Aralık 2026, ikinci tur; sahibinin sözleri: "Temalarda sag sol
 * dengesi cok olmus 9 taneden sonra devamini gor falan ciksin", "12 1 falan
 * da okunakli olmamis daha iyi yapalim buralari da"):
 *   1. İLK 9 ÜYE + "DEVAMINI GÖR". Kahraman bütün üyelerini basıyordu: 9
 *      üyeli ve 21 üyeli tema yan yana iki ayrı boydaydı. Küçük kart tek
 *      sıralık karo şeridi + kademeli "+N" hapıydı (24 kademe, ~50 satırlık
 *      üretilmiş kapsayıcı kuralı). Şimdi iki kart türü de ilk
 *      `MEMBER_PREVIEW` (9) üyeyi dengeli bir ızgarada gösterir, kalanı
 *      "Devamını Gör · N Şirket Daha" düğmesiyle açılır (`MemberExpand`,
 *      aria-expanded). Karoların hepsi sunucuda basılı; düğme yalnız
 *      `data-open`ı çeviriyor. Kapalıyken iki kahraman aynı boyda (3 × 3).
 *   2. KART BAĞLANTISI BAŞLIKTA. Bütün kart `<Link>`ti; içine düğme konamaz
 *      (iç içe etkileşim). Bağlantı artık başlıkta ve `::after` ile kartı
 *      kaplıyor (kartın her yeri yine tıklanır); düğme o katmanın üstünde.
 *   3. SAYIM YAZIYLA VE ŞERİTLE. "↑ 12 ↓ 1" okunmuyordu ve üye sayısını
 *      tutmuyordu (20 üyeli temada 12 + 1). Şimdi "12 Yükselen · 1 Düşen ·
 *      7 Veri Yok" ve altında ince bir oran şeridi (yeşil / gri yatay /
 *      kırmızı / boş = verisi olmayan), toplam üye sayısı üzerinden
 *      (`memberTally`, lib/theme-view.ts; her üye tek kovada). Medyan
 *      bütün üyeler üzerinden değilse künye "13 Şirketin Medyanı" der.
 *
 * ÖLÇÜM: ThemeBoard.module.css başında.
 */

/** Üyesi henüz inmemiş kartta iskelet karo sayısı. */
const GHOST_TILES = 6;
/** Üye karolarının kademe tavanı: 10 × `--step` (40 ms) = 400 ms. */
const HEAT_STAGGER = 10;
/* Panonun ekseni (`boardAxis`, taban aralık `BOARD_MIN_SPAN`) 10 Kasım
   gecesi lib/theme-view.ts'e taşındı; testi tests/theme-view.test.ts. */
/** Küçük kartın kapsayıcı sorgusu kademeleri: en çok m sütun (karo ≥ 58,
    aralık 6 → eşik 64m − 6). ThemeBoard.module.css → "KÜÇÜK KART IZGARASI"
    aynı aralık. */
const CARD_COLUMNS = [3, 4, 5, 6, 7, 8, 9] as const;
/** Kahramanın sütun kademeleri (yatay karo ≥ 116). Dar kahramanda (< 360)
    karo dikeye döner ve 3 sütun kalır. */
const HERO_COLUMNS = [3, 4, 5] as const;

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
        /* Başlığın sağındaki "Üye Medyanı" künyesi KALKTI (22 Aralık 2026):
           okur onu sayıyla eşleştiremiyordu; künye artık her sayının yanında
           (`MedianTag`). */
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
      {/* Künye panelin İÇİNDE, hairline ile (ekran düzeni 6). 22 Aralık 2026:
          ısı ölçeği künyeden çıktı (karolar yüzdesini kendisi yazıyor); kalan
          tek çizim ortak eksendeki çubuk. Bölüm künyesiz de okunur. */}
      {comparable > 0 && <p className={styles.legend}>
        <span><i className={styles.keyBar} aria-hidden />{t.themes.benchMedian}</span>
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

/** Kartın ortak okuması: canlı mı, medyan, üye hareketleri, çubuk boyu. */
function readCard(card: ThemeCard, { axis, inScale, locale }: CardCtx) {
  const live = inScale(card) && axis !== null;
  const median = live ? card.median! : null;
  /* Sırayı `memberTiles` verir (temanın yönünde, 22 Aralık 2026). */
  const points: Point[] = live ? card.points : [];
  const length = median === null || median === 0 ? 0 : Math.abs(median) * axis!.unit;
  const pct = (value: number) => formatPercent(value, locale);
  /* Karolar temanın yönünde (`memberTiles`); sayım her üyeyi tek kovaya
     koyar (`memberTally`, 22 Aralık 2026): yükselen + düşen + yatay +
     verisi olmayan = üye sayısı. */
  const tiles = memberTiles(card.members, points, median);
  const tally = memberTally(card.members, points);
  return { live, median, points, length, pct, tiles, tally };
}


function spreadLabel(tally: MemberTally, live: boolean, t: Dictionary) {
  return !live || tally.measured === 0
    ? t.themes.spreadMissing
    : t.themes.spreadLabel
        .replace("{count}", String(tally.measured))
        .replace("{up}", String(tally.up))
        .replace("{down}", String(tally.down));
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

/* YÜKSELEN / DÜŞEN SAYIMI (22 Aralık 2026, sahibinin sözü: "12 1 falan da
   okunakli olmamis"). "↑ 12 ↓ 1" yerine yazıyla "12 Yükselen · 1 Düşen" ve
   altında ince oran şeridi: yeşil yükselen, kırmızı düşen, gri yatay, boş
   (çerçeveli) verisi olmayan; parçalar TOPLAM üye sayısı üzerinden, yani
   şeridin boş ucu "bu kadar şirketin verisi yok" demek. Yatay ve "Veri
   Yok" yalnız sıfırdan büyükse yazılır. Sayım `memberTally`. */
function Tally({ tally, t, className }: { tally: MemberTally; t: Dictionary; className?: string }) {
  const parts = [
    { tone: "up", count: tally.up, label: t.themes.tallyUp, show: true },
    { tone: "down", count: tally.down, label: t.themes.tallyDown, show: true },
    { tone: "flat", count: tally.flat, label: t.themes.tallyFlat, show: tally.flat > 0 },
    { tone: "missing", count: tally.missing, label: t.themes.tallyMissing, show: tally.missing > 0 },
  ].filter((part) => part.show);
  return (
    <span className={cn(styles.tally, className)}>
      <span className={styles.tallyText}>
        {parts.map((part) => (
          <span key={part.tone} data-tone={part.tone}>
            <b className="numeral">{part.count}</b> {part.label}
          </span>
        ))}
      </span>
      {tally.total > 0 && (
        <span className={styles.ratio} aria-hidden>
          {parts.filter((part) => part.count > 0).map((part) => (
            <i key={part.tone} data-tone={part.tone} style={{ flexGrow: part.count }} />
          ))}
        </span>
      )}
    </span>
  );
}

/** Büyük sayının ne olduğu, sayının hemen yanında (22 Aralık 2026). Medyan
    bütün üyeler üzerinden değilse kaç şirket üzerinden olduğunu söyler. */
function MedianTag({ t, tally, className }: { t: Dictionary; tally: MemberTally; className?: string }) {
  const partial = tally.missing > 0 && tally.measured > 0;
  return (
    <span className={cn(styles.medianTag, className)}>
      {partial ? t.themes.medianOf.replace("{count}", String(tally.measured)) : t.themes.rankMeta}
    </span>
  );
}

/* Üye karosu: logo, sembol ve günlük yüzde (22 Aralık 2026, sahibinin sözü:
   "Yuzde degeri yazmiyor anlasilmiyor"). Zemin yönün yıkaması
   (`--up-wash` / `--down-wash`, ChangePill'in ölçülmüş çifti), yüzde yön
   renginde; yüzdesi olmayan üye nötr zeminde "–". Kahramanda yatay
   (logo solda; dar kahramanda dikey), küçük kartta dikey (logo üstte).
   İlk `MEMBER_PREVIEW`ten sonrakiler `data-extra`: "Devamını Gör" kapalıyken
   gizli. Sıra `memberTiles`. */
function MemberChip({ tile, k, total, pct, live, className }: {
  tile: MemberTile;
  k: number;
  total: number;
  pct: (v: number) => string;
  live: boolean;
  className?: string;
}) {
  const tone = tile.change === null ? "none" : directionOf(tile.change);
  return (
    <span
      role="listitem"
      className={cn(styles.chip, className)}
      data-tone={tone}
      data-extra={k >= MEMBER_PREVIEW || undefined}
      style={{ "--k": Math.round((Math.min(k, MEMBER_PREVIEW - 1) / Math.max(Math.min(total, MEMBER_PREVIEW) - 1, 1)) * HEAT_STAGGER) } as CSSProperties}
    >
      <LogoTile symbol={tile.symbol} logoUrl={tile.logoUrl} size="md" className={styles.chipLogo} card />
      <span className={styles.chipText}>
        <span className={styles.chipSymbol}>{tile.symbol}</span>
        <span className={cn("numeral", styles.chipPct)} data-hidden={!live || undefined}>
          {tile.change === null ? NO_VALUE : pct(tile.change)}
        </span>
      </span>
    </span>
  );
}

/** Üye ızgarası ve "Devamını Gör"ün ortak gövdesi. Sütun değişkenleri
    (`--c3`… / `--m3`…) İLK GÖRÜNEN karo sayısına göre dengeli
    (`balancedColumns`): açılınca kalan üyeler aynı sütunlarda sürer. */
function Members({ tiles, tally, live, pct, t, hero }: {
  tiles: MemberTile[];
  tally: MemberTally;
  live: boolean;
  pct: (v: number) => string;
  t: Dictionary;
  hero?: boolean;
}) {
  const ghost = tiles.length === 0;
  const visible = ghost ? (hero ? MEMBER_PREVIEW : GHOST_TILES) : Math.min(tiles.length, MEMBER_PREVIEW);
  const hidden = Math.max(0, tiles.length - MEMBER_PREVIEW);
  /* Kahramanda her sütun kademesinin satır sayısı da (`--r3…--r5`): az
     üyeli kahramanın satırları yandaki kahramanın boyuna gerilirken
     üst sınırı bu sayıyla hesaplanıyor (ThemeBoard.module.css → "AZ ÜYELİ
     KAHRAMAN"). */
  const vars = Object.fromEntries(
    (hero ? HERO_COLUMNS : CARD_COLUMNS).flatMap((m) => {
      const cols = balancedColumns(visible, m);
      const entry: [string, number] = [`--${hero ? "c" : "m"}${m}`, cols];
      return hero ? [entry, [`--r${m}`, Math.ceil(visible / cols)] as [string, number]] : [entry];
    }),
  ) as CSSProperties;
  return (
    <MemberExpand
      hidden={hidden}
      label={spreadLabel(tally, live, t)}
      className={hero ? styles.chips : styles.tiles}
      style={vars}
      showMore={t.themes.showMore}
      showLess={t.themes.showLess}
      moreCount={t.themes.moreCount.replace("{count}", String(hidden))}
    >
      {ghost
        ? Array.from({ length: visible }, (_, i) => (
            <Skeleton key={i} className={cn(styles.chipGhost, !hero && styles.tileGhost)} />
          ))
        : tiles.map((tile, k) => (
            <MemberChip
              key={tile.symbol}
              tile={tile}
              k={k}
              total={tiles.length}
              pct={pct}
              live={live}
              className={hero ? undefined : styles.tile}
            />
          ))}
    </MemberExpand>
  );
}

function HeroCard({ ctx, entry, role }: { ctx: CardCtx; entry: Entry; role: "lead" | "lag" }) {
  const { card, rank } = entry;
  const { locale, t } = ctx;
  const { live, median, length, pct, tiles, tally } = readCard(card, ctx);

  /* Kartın bağlantısı başlıkta, `::after` ile bütün kartı kaplar
     (`.stretch`); "Devamını Gör" düğmesi o katmanın üstünde. */
  return (
    <article
      className={styles.hero}
      data-draw
      data-tone={median === null ? "flat" : directionOf(median)}
      data-role={role}
    >
      <span className={styles.heroTop}>
        <span className={cn("numeral", styles.rank)}>{String(rank).padStart(2, "0")}</span>
        <span className={styles.kicker}>{role === "lead" ? t.themes.heroLead : t.themes.heroLag}</span>
        <span className={styles.coverage}>{t.themes.companies.replace("{count}", String(card.members.length))}</span>
        <ArrowUpRight weight="bold" size={18} className={styles.arrow} aria-hidden />
      </span>
      <Link href={`/temalar/${card.theme.slug}`} prefetch={false} className={cn(styles.heroName, styles.stretch)}>
        {themeTitle(card.theme, locale)}
      </Link>
      <span className={styles.heroFigureRow}>
        <span className={styles.figureWithTag}>
          <Figure median={median} pct={pct} className={styles.heroFigure} />
          {median !== null && <MedianTag t={t} tally={tally} />}
        </span>
        {live && <Tally tally={tally} t={t} />}
      </span>
      <AxisBar median={median} length={length} hero />
      <Members tiles={tiles} tally={tally} live={live} pct={pct} t={t} hero />
    </article>
  );
}

function GridCard({ ctx, entry, index, wide }: { ctx: CardCtx; entry: Entry; index: number; wide: boolean }) {
  const { card, rank } = entry;
  const { locale, t } = ctx;
  const { live, median, length, pct, tiles, tally } = readCard(card, ctx);

  return (
    <li className={styles.cell} data-wide={wide || undefined}>
      <article className={styles.card} data-draw style={{ "--i": index } as CSSProperties}>
        {/* Baş (22 Aralık 2026, ikinci tur): üstte sıra · ad · medyan;
            altında solda yazılı sayım ve oran şeridi, sağda (sayının
            altında) sayının künyesi. Ad kartın bağlantısı (`.stretch`). */}
        <span className={styles.cardHead} data-ranked={rank > 0 || undefined}>
          {rank > 0 && <span className={cn("numeral", styles.rank)}>{String(rank).padStart(2, "0")}</span>}
          <Link href={`/temalar/${card.theme.slug}`} prefetch={false} className={cn(styles.cardName, styles.stretch)}>
            {themeTitle(card.theme, locale)}
          </Link>
          {live ? <Figure median={median} pct={pct} className={styles.cardFigure} />
            : <ArrowUpRight size={17} weight="bold" className={styles.arrow} aria-hidden />}
          {live && (
            <span className={styles.cardSub}>
              <Tally tally={tally} t={t} />
              <MedianTag t={t} tally={tally} />
            </span>
          )}
          {!live && card.count !== null && (
            <span className={styles.cardSub}>
              <span className={styles.coverage}>{t.themes.companies.replace("{count}", String(card.count))}</span>
            </span>
          )}
        </span>
        {/* Sıralı görünümde ortak ekseni iki uç kart zaten çiziyor; uç
            kartları olmayan eşitlikte eksen burada korunur. */}
        {live && rank === 0 && <AxisBar median={median} length={length} />}
        <Members tiles={tiles} tally={tally} live={live} pct={pct} t={t} />
      </article>
    </li>
  );
}
