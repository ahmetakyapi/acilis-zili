import { halfArcPath } from "@/lib/half-arc";
import { SECTOR_ICONS } from "@/components/daily-chart/sector-icons";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react/dist/ssr";
import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { DataStamp, LogoTile, PanelLink, Skeleton } from "@/components/ui/primitives";
import { themeTitle } from "@/content/themes";
import { getStatus } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { SECTOR_ETFS, loadBoardQuotes } from "@/lib/market-boards";
import { quoteBasis } from "@/lib/market-hours";
import { breadthVerdict } from "@/lib/market-texture";
import { loadThemeBoard, type ThemeCard } from "@/lib/theme-board";
import { cn, directionOf, directionText, formatPercent, NO_VALUE } from "@/lib/utils";
import styles from "./MarketTexture.module.css";

/**
 * Sektörler ve Temalar — ana sayfanın iki kolonunun altındaki tam
 * genişlik bant (28 Eylül).
 *
 * NEDEN BU İKİSİ, NEDEN BİRLİKTE. Sahibi `/temalar`ın sıralamasını ana
 * sayfada da görmek istedi ve "başka gösterebileceğimiz şeyler" sordu.
 * Adaylar tartıldı (Piyasa Nabzı zaten Portföy yuvasında, emtia şeridi ve
 * temettü birer liste daha, haftalık bilanço duvarı sağ kolondaki "Haftaya
 * Bakış" ile aynı soruyu soruyor). Seçilen tek ek, `/piyasalar`ın Sektör
 * Performansı'nın 1G sütunu: ana sayfa endeksleri, dünyayı ve tek tek
 * hisseleri gösteriyordu ama ARADAKİ ölçeği, yani paranın hangi köşeye
 * aktığını hiçbir yerde göstermiyordu. Sektör ile tema aynı sorunun iki
 * çözünürlüğü (geniş, dar), o yüzden tek bantta ve tek başlık altında;
 * iki ayrı panel olsalar sayfaya iki blok eklenirdi.
 *
 * NEDEN TAM GENİŞLİK. İki kolon ölçülü bir denge içinde (1280'de 14,
 * 1440'ta 31, 1024'te 138 piksel fark; page.tsx). 350 piksellik bir panel
 * hangi kolona girse ötekinde aynı boyda bir boşluk açardı ve doldurucunun
 * (`FillColumn`) o kadar yedek satırı yok. Bant ızgaranın kendi satırında,
 * kolonların hiçbirine dokunmuyor.
 *
 * VERİ. Sektörler `/piyasalar`ın AYNI kotasyon anahtarından
 * (`loadBoardQuotes`: sektör + emtia + kripto fonları tek tur), temalar
 * `/temalar`ın AYNI hesabından (`loadThemeBoard`). Yeni bir anahtar yok; iki
 * ekran aynı yüzdeyi yazıyor. İkisi de kendi Suspense sınırında akıyor ve
 * yedekleri gerçek ızgarayla aynı şekli basıyor (CLS 0).
 *
 * 10 KASIM 2026 — BANT TEK DİLDE YENİDEN KURULDU (sahibinin sözü: "ana
 * sayfadaki seans zili ve sektörler temaları da iyileştirebilir misin";
 * aynı gün: "böyle nokta nokta ne anlatıyor anlamıyorum; yatayda uzun
 * KALIN çizgi seviyorum", "logolar az daha büyüyebilir", "AI slop gibi
 * durmasın"). Önce: üstte on bir DİKEY soluk sütun ve üstlerinde dev
 * yüzdeler (10 Ekim silueti), sağında kopuk bir "Son Kapanış" adası; altta
 * 5 piksellik ince çubuklu tema sıralaması ve iki uç kartında ÜYE
 * ÇENTİKLERİ (`SpreadStrip`) — üç ayrı çizim dili. Şimdi:
 *   · SEKTÖRLER ve TEMALAR yan yana iki sıralama, ikisi de `RankBars`: ad,
 *     ortak sıfır ekseninden uzanan 12 piksellik dolu çubuk, yüzde. İki
 *     liste aynı satır ızgarasında, uçlar (en güçlü / en zayıf) tonlu.
 *   · SON KAPANIŞTAKİ FON ayrı bir ada değil: sıralamanın dibinde, çubuğun
 *     yerinde sakin "Son Kapanış" künyesi, yüzdesi soluk.
 *   · İKİ UÇ TEMA sıralamaların altında yan yana iki kart: ad, display
 *     medyan, öne çıkan üyeler (36 piksellik logo + sembol + günlük
 *     yüzdesi, bindirmesiz) ve çentiklerin yerinde KALIN iki renkli şerit:
 *     kaç üye yükseliyor, kaç üye düşüyor.
 * Yerleşim ölçülerek seçildi; ölçüm MarketTexture.module.css → "ÖLÇÜM 10
 * KASIM". Silinen parçalar: `components/themes/ThemeRanking.tsx`,
 * `ThemeVisuals.tsx` → `SpreadStrip`, `Themes.module.css` → `.rank*`,
 * `.spread*`, `.tick*` (yalnız bu bant kullanıyordu; /temalar ekranları
 * `ThemeBoard` ve `ThemeStrip`e geçmişti).
 *
 * 1 OCAK 2027 — İKİ LİSTE, TEK DİL (sahibinin sözü: "gerçek bir designer gibi
 * düşün; Apple, Google nasıl yapardı"). Temalar iki gri uç kart + dört gri
 * karoydu: kart içinde kutu, aynı yönü hap, şerit ve sayım üç kez söylüyordu,
 * telefonda bant 953 pikseldi. Artık temalar da sektörler gibi sıralı liste:
 * solda dört üyenin logosundan klasör karosu, ad, kaç üyenin yükseldiği,
 * sağda medyan. Telefonda iki listede de iki uçtan ikişer satır açık.
 * Uç kartlar (`ExtremeCard`), üye yüzdeleri ve logo balonları (`CompanyCards`)
 * bu tarihte kalktı: üyelerin günü temanın kendi sayfasında.
 */

/* ==========================================================================
   Sektörler
   ========================================================================== */

/**
 * ÖLÇEĞİN TABANI (yüzde puan, 10 Ekim). Çubuklar günün en büyük
 * hareketine göre ölçekleniyor; taban olmasa ±%0,2'lik sakin bir günün
 * en uzun çubuğu %3'lük bir günün çubuğuyla aynı boyda dururdu. Bir
 * puanın altındaki günlerde çubuklar kulvarın tamamına uzanmıyor ve şekil
 * günün sakinliğini kendisi söylüyor.
 */
const SECTOR_SCALE_FLOOR = 1;

/* TELEFONDA ALTI SEKTÖR + KATLAMA (14 Ekim → 28 Kasım) ve `SectorFill`
   (tema kolonunun boyuna satır açan istemci) 1 Aralık'ta KALKTI: karo
   ızgarası on bir sektörün hepsini her genişlikte gösteriyor ve kolon
   boyunu satır açarak değil karoyu gererek dolduruyor (`SectorTiles`). */

/**
 * On bir sektör fonu, günün hareketine göre SIRALI (10 Ekim, sahibinin
 * isteği). Ekran kuralı — karşılaştırılan her büyüklük bir de ÇİZGİ olarak
 * okunur — burada kalın yatay çubukla (10 Kasım; önce dikey siluet,
 * gerekçe dosyanın başında; 1 Aralık'tan beri karo ızgarası, `SectorTiles`).
 *
 * Bu seansta işlem görmeyen fonun yüzdesi son kapanışı anlatıyor: satır
 * sıralamanın dışında, sonda, çubuksuz ve künyeli (Veri dürüstlüğü 4,
 * `quoteBasis`). Hepsi son kapanıştaysa künye bunu başlıkta söylüyor ve
 * çubuklar çiziliyor (hepsi aynı günü anlatıyor).
 */
export async function SectorRibbon({ locale, t }: { locale: Locale; t: Dictionary }) {
  const status = await getStatus();
  const quotes = await loadBoardQuotes(status);
  const x = t.marketExtras;

  if (!quotes.ok) {
    return (
      <SectorFrame t={t} meta={x.sectorsMeta}>
        <p className={styles.ribbonError}>{t.data.failed}</p>
      </SectorFrame>
    );
  }

  const entries = SECTOR_ETFS.map((entry) => {
    const quote = quotes.data[entry.symbol];
    const change = quote?.changePct ?? null;
    return {
      symbol: entry.symbol,
      name: locale === "tr" ? entry.nameTr : entry.nameEn,
      change,
      lastClose: quote ? quoteBasis(quote, status) === "lastClose" : false,
    };
  });

  return <SectorRibbonView entries={entries} locale={locale} t={t} />;
}

export type SectorEntry = { symbol: string; name: string; change: number | null; lastClose: boolean };

/** Sıralamanın saf görünümü — veri `SectorRibbon`da (`olcum` skill'i: yükleyici ile çizim ayrı). */
export function SectorRibbonView({ entries, locale, t }: { entries: readonly SectorEntry[]; locale: Locale; t: Dictionary }) {
  const x = t.marketExtras;
  const sorted = [...entries].sort((a, b) => {
    if (a.change === null || b.change === null) return a.change === null ? 1 : -1;
    /* Son kapanıştaki fon sıralamanın DIŞINDA, sonda (28 Eylül denetimi).
       Sıra bu seansın en güçlüden en zayıfa dizilişi; dünün yüzdesiyle
       araya girmesi, iki ayrı günü tek sıraya koymaktı. Tema sıralaması
       aynı kuralı izliyor. */
    if (a.lastClose !== b.lastClose) return a.lastClose ? 1 : -1;
    return b.change - a.change;
  });
  const allLastClose = sorted.every((row) => row.change === null || row.lastClose);
  /* Ölçek ve sayım aynı kümeden: karışık günde yalnızca bu seansın
     fonları, hepsi son kapanıştaysa hepsi (künye o zaman bunu söylüyor). */
  /* İKİ GRUP, TEK CETVEL DEĞİL (31 Ekim → 10 Kasım). 31 Ekim'de ölçek son
     kapanış grubunu da kapsıyordu; canlıda (10 Kasım, açılış öncesi) bu
     seansın dokuz fonu ±%0,7 içindeyken son kapanıştaki iki fon +%2,45 /
     +%1,45'ti ve ortak ölçekte seansın sütunları çizgiye iniyordu. Önce
     iki ayrı ölçekle (iki sıfır çizgisi, kesik ayraç) çözülmüştü; yatay
     sıralamada aynı kulvarda iki ölçek yalan söylerdi. Son kapanıştaki fon
     artık çubuksuz: başka bir günün hareketi bugünün cetveline konmuyor
     (ekran kuralı), yüzdesi soluk ve yanında künyesi var. */
  const tiles: SectorTile[] = sorted.map((row) => {
    const stale = row.lastClose && !allLastClose;
    return {
      symbol: row.symbol,
      name: row.name,
      value: row.change,
      /* RENK SON KAPANIŞTA DA İŞARETTEN (15 Ekim, sahibinin isteği:
         "eksiyse kırmızı artıysa yeşil olmalı"). Dönemi künye söylüyor
         ("Son Kapanış" başlıkta, karışık günde karoda); renk yalnız yönü
         taşıyor — tazelik iddiası yok. Ama çubuk ve ısı tonu yalnız bu
         seansın ortak cetvelinde (`bar`). */
      bar: row.change !== null && !stale,
      note: stale ? t.market.lastClose : undefined,
    };
  });
  const counted = tiles.filter((tile) => tile.bar);
  const risers = counted.filter((tile) => tile.value! > 0).length;
  const fallers = counted.filter((tile) => tile.value! < 0).length;
  /* SEKTÖR MEDYANI ÖLÇERİN YANINDA (28 Kasım, Tur 6; sahibinin isteği: "bir
     tık daha görselleri büyütüp iyileştirebilir miyiz, daha premium").
     Ölçerin yanındaki "11 Yükselen · 0 Düşen" sözü ölçerin ortasındaki
     "11/11"i yineliyordu. Yerine bandın asıl sayısı: on bir fonun ortadaki
     değişimi (aynı `counted` kümesi, yeni veri yok); genişlik sözü altında
     künye. */
  /* TEK SATIR HÜKÜM (19 Aralık 2026; sahibinin sözü: "daha görsel ve daha
     anlaşılabilir olmalı"). Ölçer "10/11" diyordu ama okur bunun ne demek
     olduğunu kendisi çıkarıyordu. Ölçerin yanındaki ilk satır artık günün
     sözü: "Geniş Tabanlı Yükseliş", "Karışık Seyir"… (eşikler
     lib/market-texture.ts → breadthVerdict). Medyan ve sayım altında. */
  const verdict = breadthVerdict(risers, fallers, counted.length);
  const values = counted.map((tile) => tile.value!).sort((a, b) => a - b);
  const median =
    values.length === 0
      ? null
      : values.length % 2
        ? values[(values.length - 1) / 2]
        : (values[values.length / 2 - 1] + values[values.length / 2]) / 2;

  return (
    <SectorFrame
      t={t}
      meta={allLastClose ? x.sectorsMeta : `${x.sectorsMeta} · ${t.today.sectorsWeight}`}
      state={allLastClose ? t.market.lastClose : undefined}
    >
      {/* KARO IZGARASI (1 Aralık 2026, sahibinin sözü: "burayı daha iyi
          yapalım … sektörler kısmı da çok daha görsel olsun"). Ölçer
          ızgaranın İLK karosu, ardından on bir sektör sıralı karo: gerekçe
          ve ölçü `SectorTiles`ta. */}
      <SectorTiles
        tiles={tiles}
        gauge={
          counted.length > 0 ? (
            <SectorGauge
              up={risers}
              down={fallers}
              total={counted.length}
              label={t.today.sectorsBreadthLabel.replace("{up}", String(risers)).replace("{down}", String(fallers))}
            >
              <span className={styles.gaugeVerdict} data-tone={verdict.tone}>
                {verdict.tone === "up" ? (
                  <ArrowUp weight="bold" size={13} aria-hidden />
                ) : verdict.tone === "down" ? (
                  <ArrowDown weight="bold" size={13} aria-hidden />
                ) : null}
                {t.today.sectorsVerdict[verdict.verdict]}
              </span>
              {median !== null && (
                <span className={styles.gaugeMedian}>
                  <span className={styles.gaugeMedianLabel}>{t.today.sectorsMedian}</span>
                  <b className={cn("numeral", directionText(directionOf(median)))}>{formatPercent(median, locale)}</b>
                </span>
              )}
              {/* "1 Yükselen · 10 Düşen" sözü kalktı (1 Ocak 2027): ölçerin
                  içindeki "1/11" ve yayın rengi aynı sayıyı söylüyor; ekran
                  okuyucu tam cümleyi `label`dan okur. */}
            </SectorGauge>
          ) : null
        }
        locale={locale}
        t={t}
      />
    </SectorFrame>
  );
}

export type SectorTile = { symbol: string; name: string; value: number | null; bar: boolean; note?: string };

/**
 * SEKTÖR KAROLARI (1 Aralık 2026; sahibinin sözü: "burayı daha iyi
 * yapalım … sektörler kısmı da çok daha görsel olsun"). Önce: ölçer +
 * on bir satırlık `RankBars` sıralaması (ad, ortak sıfırdan 12 piksellik
 * çubuk, yüzde; iki uçtan üçer satır, ortası katlı ya da `SectorFill`le
 * açılan). Satırlar soluk gri simge karoları ve ince kulvarla "tablo
 * programı" gibi duruyordu; yanındaki temaların logolu kartlarıyla aynı
 * görsel ağırlığı taşımıyordu.
 *
 * Şimdi on iki hücrelik ızgara: ilk hücre yarım ay ölçer (genişlik +
 * medyan), ardından en güçlüden en zayıfa on bir sektör karosu. Karo:
 *   · tepede 3 piksellik yön şeridi — sitenin kart dili (bilanço, teknik,
 *     uç tema kartları);
 *   · zemin çukur ton, üstüne hareketin büyüklüğüyle artan HAFİF bir yön
 *     yıkaması (%5 → %16; dolu yeşil/kırmızı blok değil: 10 Ekim ve 28
 *     Kasım itirazları "dolu ağır bloklar", "her yerde yeşil dolu öğe");
 *   · simge karosu yön renginde, sembol ana fontta (mono kalktı: sahibinin
 *     sözü "şirketlerin isminin yazdığı fontu hiç beğenmedim");
 *   · en iri öğe yüzde (sonuç); altında kalın şerit — yükselen soldan,
 *     düşen sağdan büyür, uzunluk ortak cetvelde (`floor` tabanlı en büyük
 *     hareket). Kalın yatay şerit kuralı yerinde (arayuz.md).
 * Izgara satırları `1fr`: kolon tema kolonunun boyuna gerilir, boşluk
 * esnemez, karo büyür (kural "boşluk esnetilmez, doldurulur"; `SectorFill`
 * gereksiz kaldı). Telefonda üç sütun, katlama yok: on bir sektörün hepsi
 * dört satırda.
 *
 * Son kapanıştaki fon (`bar: false`, `note`): çubuksuz, yıkamasız, yüzdesi
 * soluk ve künyeli — başka günün hareketi bugünün cetveline konmaz.
 *
 * DEĞİŞTİ (19 Aralık 2026; sahibinin sözü: "daha görsel ve daha
 * anlaşılabilir olmalı"): karo artık SATIR — simge, ad, yüzde; yön şeridi
 * ve karodaki çubuk kalktı, büyüklüğü on bir hücrelik ısı şeridi okutuyor
 * (aşağıda, `stripCell`). Telefonda ad üstte, yüzde altında. Ölçü CSS →
 * "TEK BAKIŞTA OKUNAN BANT". Şerit verisi (`tileLane`) DOM'da duruyor,
 * CSS gizliyor: geri dönüş tek kural.
 */
/* TELEFONDA İKİ UÇ (15 Aralık, sahibinin isteği: "sektörler ve temalar
   ayrı sekme olmasın, alt alta görünsün ama çok daha kompakt olsun;
   sektörlerde en çok düşen 2 ve en çok çıkan 2 yazsın"). On bir karo
   telefonda 4 satır × 3 sütun tutuyordu ve temalar ayrı bir sekmedeydi.
   Sunucu yine on bir karoyu basar (640+ ızgara değişmedi); telefonda
   yalnız iki uç görünür: solda en çok yükselen iki, sağda en çok düşen
   iki (en kötüsü üstte). Seçim yalnız bu seansın cetvelindeki fonlardan
   (`bar`); son kapanıştaki fon uca girmez. Uçta yön tersse söz
   "En Güçlü / En Zayıf"a döner: hepsi ekside bir günde "En Çok Yükselen"
   altında kırmızı bir yüzde yalan olurdu. Tam liste "Sektör Tablosu"nda. */
function sectorPicks(tiles: readonly SectorTile[]) {
  const ranked = tiles.map((tile, index) => ({ tile, index })).filter(({ tile }) => tile.bar && tile.value !== null);
  const pool = ranked.length > 0 ? ranked : tiles.map((tile, index) => ({ tile, index }));
  const up = pool.slice(0, 2);
  const down = pool.slice(Math.max(up.length, pool.length - 2)).reverse();
  return new Set([...up, ...down].map(({ index }) => index));
}

/* Uçların başlığı ("En Çok Yükselen", "En Az Düşen"…) listede yok: satırlar
   sıralı, yönü işaretli yüzde ve çubuk söylüyor (21 Aralık 2026). */

function SectorTiles({ tiles, gauge, locale, t }: { tiles: readonly SectorTile[]; gauge: React.ReactNode; locale: Locale; t: Dictionary }) {
  const values = tiles.filter((tile) => tile.bar && tile.value !== null).map((tile) => Math.abs(tile.value!));
  const span = Math.max(SECTOR_SCALE_FLOOR, ...values);
  const picks = sectorPicks(tiles);
  /* AYRIŞAN ÇUBUK LİSTESİ (21 Aralık 2026; sahibinin sözü, ekran
     görüntüsüyle: "Sektörler kısmı da daha anlaşılabilir yapılır bence").
     Önceki düzen bir ölçer, on bir simgelik adsız bir ısı şeridi ve iki uç
     karoydu: hangi simgenin hangi sektör olduğu okunmuyordu, ortadaki yedi
     fon "Tümünü Göster"in arkasındaydı. Şimdi on bir fonun hepsi kendi
     satırında, en güçlüden en zayıfa: simge, ad, ORTADA SIFIR ÇİZGİSİ olan
     kulvar (artı sağa, eksi sola büyür) ve yüzde. Gün kaç fonun yükseldiğini
     çubukların sıfırın hangi yanında durduğu söylüyor; ölçek ortak
     (`span`, tabanı SECTOR_SCALE_FLOOR). Son kapanıştaki fon çubuksuz ve
     künyeli kalır (başka günün hareketi bugünün cetveline konmaz).
     Telefonda yalnız iki uç açık (en çok yükselen iki, en çok düşen iki;
     15 Aralık isteği), ortadakiler `phone` katlamada. */
  const folded = tiles.filter((_, index) => !picks.has(index)).length;
  const stripLabel = tiles.some((tile) => tile.value !== null)
    ? t.today.sectorsStripLabel.replace(
        "{list}",
        tiles.map((tile) => `${tile.name} ${tile.value === null ? NO_VALUE : formatPercent(tile.value, locale)}`).join(", "),
      )
    : undefined;
  return (
    <div className={styles.sectorBody}>
      {gauge ? <div className={styles.gaugeLine}>{gauge}</div> : null}
      <FoldToggle id="sektor-satirlari" hiddenCount={folded} more={t.compact.showAll} less={t.compact.showLess} phone>
        <ol className={styles.bars} data-draw aria-label={stripLabel}>
          {tiles.map((tile, index) => {
            const ranked = tile.bar && tile.value !== null;
            const tone = tile.value === null ? "flat" : directionOf(tile.value);
            const Icon = SECTOR_ICONS[tile.symbol];
            const half = ranked && tile.value !== 0 ? Math.max(2, (Math.abs(tile.value!) / span) * 50) : 0;
            const crossing =
              index > 0 && ranked && tone === "down" && tiles[index - 1].bar && (tiles[index - 1].value ?? 0) >= 0;
            return (
              <li
                key={tile.symbol}
                data-fold={picks.has(index) ? undefined : ""}
                data-cross={crossing ? "" : undefined}
              >
                <Link
                  href={`/hisse/${tile.symbol}`}
                  prefetch={false}
                  className={styles.barRow}
                  data-tone={ranked || tile.note ? tone : "flat"}
                  data-quiet={tile.note ? "" : undefined}
                >
                  <span className={styles.barIcon} aria-hidden>
                    {Icon ? <Icon weight="duotone" size={16} /> : null}
                  </span>
                  <span className={styles.barName}>
                    {tile.name}
                    {tile.note ? <small>{tile.note}</small> : null}
                  </span>
                  <span className={cn("value-lane", styles.barLane)} aria-hidden>
                    {half > 0 && (
                      <i
                        className="value-bar bar-fill"
                        data-tone={tone}
                        data-end={tone === "down" ? "start" : "end"}
                        style={{
                          ...(tone === "down" ? { right: "50%" } : { left: "50%" }),
                          width: `${half}%`,
                          ...({ "--i": index } as CSSProperties),
                        }}
                      />
                    )}
                    <i className="value-notch" data-quiet style={{ left: "50%" }} />
                  </span>
                  <b className={cn("numeral", styles.barPct)}>
                    {tile.value === null ? NO_VALUE : formatPercent(tile.value, locale)}
                  </b>
                </Link>
              </li>
            );
          })}
        </ol>
      </FoldToggle>
    </div>
  );
}

/**
 * Yarım ay ölçer: yükselen fonların payı soldan yeşil, düşenlerinki sağdan
 * kırmızı, yatay kalanlar arada çizgi tonunda. Halka ortak ölçüde (6
 * piksel); ortada "yükselen / toplam". Yay görününce bir kez çizilir
 * (`MotionExperience` → `data-motion-draw="arc"`, Piyasa Nabzı'nın yayıyla
 * aynı yol); JS yoksa ve hareket azaltılmışsa tam çizili.
 */
function SectorGauge({
  up,
  down,
  total,
  label,
  children,
}: {
  up: number;
  down: number;
  total: number;
  label: string;
  children: React.ReactNode;
}) {
  const r = 46;
  const cx = 56;
  const cy = 54;
  const arc = (from: number, to: number) => halfArcPath({ cx, cy, r }, from, to);
  const upShare = up / total;
  const downShare = down / total;
  return (
    <div className={styles.gaugeRow} role="img" aria-label={label}>
      <span className={styles.gauge} aria-hidden="true">
        <svg viewBox="0 0 112 60">
          <path d={arc(0, 1)} className={styles.gaugeLane} pathLength={1} />
          {upShare > 0 && (
            <path d={arc(0, upShare)} className={styles.gaugeUp} pathLength={1} data-motion-draw="arc" style={{ strokeDasharray: 1 } as CSSProperties} />
          )}
          {downShare > 0 && (
            <path d={arc(1 - downShare, 1)} className={styles.gaugeDown} pathLength={1} data-motion-draw="arc" style={{ strokeDasharray: 1 } as CSSProperties} />
          )}
        </svg>
        <b className="numeral">
          {up}
          <small>/{total}</small>
        </b>
      </span>
      <span className={styles.gaugeCopy} aria-hidden="true">{children}</span>
    </div>
  );
}

/* BÖLÜM BAŞI İKİ SATIR (10 Kasım). Tek satırdı: ad, künye, genişlik ve
   bağlantı yan yana; iki sıralama yan yana gelince 1024'te 451 piksellik
   kolonda dört öğe üç satıra kırılıyordu (ölçüldü). Üstte ad ve bağlantı,
   altında künye ile genişlik: iki kolonda aynı iki hat. */
function PartHead({
  title,
  meta,
  state,
  link,
}: {
  title: string;
  /** Yöntem künyesi ("Üye Medyanı") — telefonda gizli. */
  meta: string;
  /** Yüzdenin seansı ("Son Kapanış") — her genişlikte yazar. */
  state?: string;
  link: React.ReactNode;
}) {
  /* TELEFONDA YALNIZ SEANS (22 Aralık 2026, sahibinin sözü: "daha az
     açıklama olmalı bence mobilde"): fonun adı ve ağırlık yöntemi < 640'ta
     düşer, hangi seansın sayısı olduğu kalır. */
  return (
    <div className={styles.partHead}>
      <h3 data-rise>{title}</h3>
      {link}
      <p className={cn(styles.partMeta, !state && "max-sm:hidden")}>
        <span>
          <span className="max-sm:hidden">{meta}{state && " \u00b7\u00a0"}</span>
          {state}
        </span>
      </p>
    </div>
  );
}

function SectorFrame({
  t,
  meta,
  state,
  children,
}: {
  t: Dictionary;
  meta: string;
  state?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(styles.part, styles.partSectors)} data-band-part="sectors">
      <PartHead
        title={t.today.sectorsHeading}
        meta={meta}
        state={state}
        link={
          <PanelLink href="/piyasalar#sektor-performansi" className={styles.partLink}>
            {t.today.sectorsLink}
          </PanelLink>
        }
      />
      {children}
    </div>
  );
}

/** Sıralamanın yedeği: aynı başlık, aynı on bir satır (adlar durağan), sayısız. */
export function SectorRibbonSkeleton({ locale, t }: { locale: Locale; t: Dictionary }) {
  return (
    <SectorFrame t={t} meta={t.marketExtras.sectorsMeta}>
      <SectorTiles
        tiles={SECTOR_ETFS.map((entry) => ({
          symbol: entry.symbol,
          name: locale === "tr" ? entry.nameTr : entry.nameEn,
          value: null,
          bar: false,
        }))}
        gauge={null}
        locale={locale}
        t={t}
      />
    </SectorFrame>
  );
}

/* ==========================================================================
   Temalar
   ========================================================================== */

/** Tema satırı: sıra, medyan, yükselen/düşen üye ve klasör karosunun logoları. */
type RankRow = {
  key: string;
  href: string;
  name: string;
  value: number | null;
  /** Ortak seansın dışında kalan, yüzdesi son kapanışı anlatan tema. */
  lastClose: boolean;
  up: number | null;
  down: number | null;
  total: number;
  logos: { symbol: string; logoUrl: string | null }[];
};

/** Klasör karosundaki logo. */
const FOLDER_LOGOS = 4;

/* KLASÖR KAROSU (1 Ocak 2027). Temanın kendi logosu yok; satırın solunda
   tek bir üyenin logosu durunca tema o şirket sanılıyor. Dört üye 2 × 2
   ızgarada bir klasör simgesi gibi okunuyor ("birden çok şirket"). Üyeler
   editoryal sırayla (`content/themes.ts`): karo temanın kimliği, günden güne
   değişmez. Logosu olmayan üye girmez — 17 piksellik karoda iki harf
   okunmaz. */
function folderLogos(card: ThemeCard): RankRow["logos"] {
  return card.members.filter((member) => member.logoUrl).slice(0, FOLDER_LOGOS);
}

/**
 * Temaların sırası — medyana göre, `/temalar`ın AYNI hesabından. Ortak
 * kümenin DIŞINDA kalan tema (bu seansta hiç işlem görmemiş, yüzdesi son
 * kapanışı anlatan) listenin dibinde SAYISIZ duruyor: bir önceki günün
 * medyanını bugünün sıralamasının dibine künyesiz koymak, onu bugünün en
 * zayıfı gibi okutuyordu (28 Eylül denetimi).
 */
function themeRows(cards: readonly ThemeCard[], basis: "session" | "lastClose" | null, locale: Locale): RankRow[] {
  const inScale = (card: ThemeCard) => basis !== null && card.basis === basis && card.median !== null;
  const sorted = basis
    ? [...cards].sort((a, b) => {
        if (inScale(a) !== inScale(b)) return inScale(a) ? -1 : 1;
        return (b.median ?? 0) - (a.median ?? 0);
      })
    : cards;
  return sorted.map((card) => ({
    key: card.theme.slug,
    href: `/temalar/${card.theme.slug}`,
    name: themeTitle(card.theme, locale),
    value: inScale(card) ? card.median : null,
    lastClose: !inScale(card) && card.basis === "lastClose",
    up: inScale(card) ? card.up : null,
    down: inScale(card) ? card.down : null,
    total: card.points.length,
    logos: folderLogos(card),
  }));
}

/**
 * Temaların günü: medyana göre tek sıralı liste (1 Ocak 2027'ye dek iki uç
 * kart + karo ızgarası; gerekçe dosyanın başında).
 *
 * Yüzdenin hangi seansı anlattığı bölüm künyesinde bir kez: son kapanışta ve
 * açılış öncesinde künyenin sonuna eklenir (28 Kasım, veri dürüstlüğü 4).
 */
export async function ThemeSpotlight({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [{ board, scaleBasis, quotesResult }, sectorQuotes] = await Promise.all([
    loadThemeBoard(),
    getStatus().then(loadBoardQuotes),
  ]);
  /* BANDIN TEK DAMGASI. Sektörler ve temalar ayrı iki kotasyon turundan
     geliyor ama ikisi de aynı sağlayıcıdan; iki özdeş damga alt alta
     duruyordu. Damga ESKİ olanın anını ve iki turdan birinin bayatlığını
     yazıyor: tazeyi yazmak geride kalanı gizlemek olurdu. Sektörlerin
     kotasyonu burada yeniden istenmiyor, `getQuotes` istek içinde aynı
     anahtarla önbellekli. */
  const stamps = [quotesResult, sectorQuotes].filter((result) => result.ok);
  const oldest = stamps.reduce<(typeof stamps)[number] | null>(
    (older, result) =>
      !older || new Date(result.fetchedAt ?? 0).getTime() < new Date(older.fetchedAt ?? 0).getTime()
        ? result
        : older,
    null,
  );
  return (
    <ThemeFrame
      meta={t.today.themeExtremesMeta}
      state={
        scaleBasis !== "session" || board.phase === "lastClose"
          ? t.market.lastClose
          : board.phase === "pre-market"
            ? t.market.preMarket
            : undefined
      }
      stamp={
        oldest ? (
          <DataStamp quiet
            labels={t.data}
            source={oldest.source}
            at={oldest.fetchedAt}
            stale={stamps.some((result) => result.stale)}
            locale={locale}
            className={styles.stamp}
          />
        ) : (
          <p className={styles.stampNote}>{t.themes.quotesUnavailable}</p>
        )
      }
      t={t}
    >
      <ThemeList rows={themeRows(board.cards, scaleBasis, locale)} locale={locale} t={t} />
    </ThemeFrame>
  );
}

function ThemeFrame({
  meta,
  state,
  stamp,
  children,
  t,
}: {
  meta: string;
  state?: string;
  stamp: React.ReactNode;
  children: React.ReactNode;
  t: Dictionary;
}) {
  /* `display: contents` (CSS): tema kolonu sektörlerin YANINA, damga iki
     kolonun altına tam genişlikte iner. Temalar tek Suspense sınırı (tek
     `loadThemeBoard`), bant ızgarası iki öğe görür.
     TEMA SIRALAMASI GERİ GELDİ (1 Ocak 2027). 28 Kasım'da "ad + çubuk +
     yüzde" kalıbı yirmi bir kez yinelendiği için kalkmıştı; liste bu kez
     çubuksuz ve logolu, telefonda dört satır. */
  return (
    <div className={styles.themesPart}>
      <div className={cn(styles.part, styles.partThemes)} data-band-part="themes">
        <PartHead
          title={t.today.themesHeading}
          meta={meta}
          state={state}
          link={
            <PanelLink href="/temalar" className={styles.partLink}>
              {t.today.themesLink}
            </PanelLink>
          }
        />
        {children}
      </div>
      <div className={styles.stampRow}>{stamp}</div>
    </div>
  );
}

/** Telefonda açık kalan satır: iki en güçlü + iki en zayıf (sektörlerle aynı). */
const THEME_ENDS = 2;

function ThemeList({ rows, locale, t }: { rows: readonly RankRow[]; locale: Locale; t: Dictionary }) {
  /* Uçlar yalnız sayısı olan temalardan; hiçbiri yoksa ilk dördü. */
  const ranked = rows.filter((row) => row.value !== null);
  const pool = ranked.length > 0 ? ranked : rows;
  const open = new Set(
    [...pool.slice(0, THEME_ENDS), ...pool.slice(Math.max(THEME_ENDS, pool.length - THEME_ENDS))].map((row) => row.key),
  );
  return (
    <FoldToggle id="tema-satirlari" hiddenCount={rows.filter((row) => !open.has(row.key)).length} more={t.compact.showAll} less={t.compact.showLess} phone>
      <ol className={styles.themes}>
        {rows.map((row) => {
          const up = row.up ?? 0;
          const down = row.down ?? 0;
          const flat = Math.max(0, row.total - up - down);
          const split = row.value !== null && row.up !== null && row.total > 0;
          return (
            <li key={row.key} data-fold={open.has(row.key) ? undefined : ""}>
              <Link href={row.href} prefetch={false} className={styles.themeRow}>
                <span className={styles.folder} aria-hidden>
                  {row.logos.map((logo) => (
                    <LogoTile key={logo.symbol} symbol={logo.symbol} logoUrl={logo.logoUrl} size="xs" />
                  ))}
                </span>
                <span className={styles.themeWho}>
                  <span className={styles.themeName}>{row.name}</span>
                  {split ? (
                    <span className={styles.themeSub}>
                      {t.today.sectorsBreadth.replace("{up}", String(up)).replace("{down}", String(down))}
                    </span>
                  ) : row.lastClose ? (
                    <span className={styles.themeSub}>{t.market.lastClose}</span>
                  ) : null}
                </span>
                {/* Üyelerin dağılımı ÇİZGİYLE yalnız geniş ekranda: telefonda
                    aynı sayı adın altında yazılı, yer adın. */}
                <span className={styles.themeSplit} data-draw aria-hidden>
                  {split && (
                    <>
                      {up > 0 && <i className="bar-fill" data-part="up" style={{ flexGrow: up }} />}
                      {flat > 0 && <i data-part="flat" style={{ flexGrow: flat }} />}
                      {down > 0 && <i className="bar-fill" data-part="down" style={{ flexGrow: down }} />}
                    </>
                  )}
                </span>
                <b className={cn("numeral", styles.themePct, row.value === null ? "text-muted" : directionText(directionOf(row.value)))}>
                  {row.value === null ? NO_VALUE : formatPercent(row.value, locale)}
                </b>
              </Link>
            </li>
          );
        })}
      </ol>
    </FoldToggle>
  );
}

/**
 * Temaların yedeği: başlık ve listenin satırları, gerçek satırın boyunda
 * (`locale` imzada kalıyor: sayfa iki yedeği aynı biçimde çağırıyor).
 */
export function ThemeSpotlightSkeleton({ t }: { locale: Locale; t: Dictionary }) {
  return (
    <ThemeFrame meta={t.today.themeExtremesMeta} stamp={<Skeleton className={styles.stampSkeleton} />} t={t}>
      <div className={styles.themes} aria-hidden>
        {Array.from({ length: SKELETON_THEMES }, (_, index) => (
          <Skeleton key={index} className={styles.themeSkeleton} />
        ))}
      </div>
    </ThemeFrame>
  );
}

/** `content/themes.ts`teki tema sayısı; telefonda ilk dördü görünür (CSS). */
const SKELETON_THEMES = 10;
