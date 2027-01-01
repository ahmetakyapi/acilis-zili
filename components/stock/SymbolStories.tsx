import { storySinceEvent } from "@/lib/story-market";
import { SymbolStoryCard, symbolStoryCardSkeletonClass } from "@/components/stock/SymbolStoryCard";
import type { CastMember } from "@/components/stories/StoryVisual";
import { PanelLink, Skeleton } from "@/components/ui/primitives";
import {
  countStoriesForSymbol,
  getStatus,
  getSymbolNames,
  type StoryIndexRow,
} from "@/lib/data";
import { getChartBarsMulti } from "@/lib/providers";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, plural } from "@/lib/utils";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import styles from "./SymbolStoryCard.module.css";

/**
 * Bu şirket hakkında yazılmış mercek yazıları.
 *
 * NEDEN BURADA: mercek yazıları bir olayı anlatıyor ve o olayın öznesi
 * çoğunlukla tek bir şirket — ama okuyucu o yazıya ancak Mercek arşivine
 * gidip aramayı akıl ederse ulaşabiliyordu. Hisse sayfası ise okuyucunun
 * "bu şirkete ne oldu" diye baktığı yer; yazının tam olarak cevapladığı soru
 * bu. Bağlantı tersine zaten vardı (yazıdan hisseye), bu yönü eksikti.
 *
 * ARŞİVİN KARTI BURADA DA KULLANILIYOR. Blok üç düz metin satırıydı: kalın
 * başlık, iki satır giriş, soluk bir künye — 1400 piksel genişliğe yayılmış,
 * içinde tek bir görsel öğe olmayan gri bir metin adası. Aynı yazılar için
 * arşivde kurulmuş bir görsel dil zaten vardı (kadro şeridi + künye +
 * degrade başlık) ve o kart artık ortak bir bileşen (`StoryCard`), yani
 * ikinci bir kopya yazılmadı.
 *
 * DEĞİŞTİ (29 Kasım 2026, sahibinin isteği: "burası da mobilde daha iyi
 * olmalı", canlı ANT telefon görüntüsü): kart artık bu sayfaya özgü kompakt
 * `SymbolStoryCard` — semboller iki kez (logo şeridi + metin satırı) ve gri
 * kutu içinde kutu duruyordu; gerekçe ve ölçüm o dosyanın başında. Arşivin
 * kartı Mercek ekranında aynen duruyor.
 *
 * PANEL KUTUSU YOK — çünkü kartın kendisi bir panel. Kutunun içine kutu
 * koymak aynı hairline'ı ve aynı 16 piksellik yarıçapı iki kez çizmek
 * demekti; projenin kural dili bunu "kart içinde ikinci kutu yok" diye
 * yazıyor. (İç içe yüzeylerin KONTRASTINDA bir sorun yok, o basamak
 * ölçülerek kuruldu — mesele geometrinin tekrarı.) Blok bunun yerine ana
 * sayfadaki haber bandının desenini izliyor: kutusuz başlık + ızgara (alt
 * kural çizgisi 1 Ocak 2027'de kalktı: kartların üstünde başıboş duruyordu).
 */
export async function SymbolStories({
  rows,
  symbol,
  locale,
  t,
}: {
  /** Sayfa tarafından ÖNCEDEN çekilmiş satırlar — gerekçesi aşağıda. */
  rows: StoryIndexRow[];
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  if (rows.length === 0) return null;

  const status = await getStatus();
  const kadroSembolleri = [...new Set(rows.flatMap((row) => row.symbols ?? []))];

  /* Bar YALNIZCA sayfanın sembolü için çekiliyor. Şeridin sağındaki rakam
     `cast[0]`ın getirisi ve aşağıda kadronun başına hep bu sembol konuyor,
     yani başka bir şirketin barını çekmek boşuna istek olurdu. Sağlayıcı
     Alpaca — hisse sayfasının asıl darboğazı olan Finnhub kotasına
     dokunmuyor. */
  const [meta, bars, toplam] = await Promise.all([
    getSymbolNames(kadroSembolleri),
    getChartBarsMulti([symbol], "1Y", status),
    countStoriesForSymbol(symbol),
  ]);

  /* KADRONUN BAŞINDA SAYFANIN ŞİRKETİ — arşivden ayrılan tek nokta ve
     bilinçli. Arşivde şerit yazının kendi sıralamasını izliyor; burada
     okuyucunun sorduğu soru "bu olaydan beri BU hisse ne yaptı" ve şeridin
     sağındaki rakam kadronun ilk sembolüne ait. Şeridin ilk logosu bir
     "yazının öznesi budur" iddiası taşımıyor: rakamın altında hangi sembole
     ait olduğu adıyla yazılı, başlık ve giriş de gerçeği söylemeye devam
     ediyor. */
  const kadroOf = (story: StoryIndexRow): CastMember[] =>
    [symbol, ...(story.symbols ?? []).filter((item) => item !== symbol)]
      /* Beş: tam beş şirketli yazıda şerit "+1" yerine beşinci logoyu
         çiziyor (StoryBrands); daha uzun kadroda şerit yine dördü basar. */
      .slice(0, 5)
      .map((item) => ({
        symbol: item,
        name: meta[item]?.name ?? null,
        logoUrl: meta[item]?.logoUrl ?? null,
        ...(item === symbol
          ? (({ pct, close }) => ({ sinceEvent: pct, lastClose: close }))(
              storySinceEvent(bars[symbol], story.eventDate, status),
            )
          : { sinceEvent: null, lastClose: null }),
      }));

  return (
    <section className="min-w-0">
      <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1", styles.head)}>
        <h2 className="display-ink display-ink-tight w-fit text-lead font-semibold tracking-[var(--track-title)]">
          {t.stories.symbolPanelTitle}
        </h2>
        {/* SAYAÇ VE BAĞLANTI YALNIZCA GÖSTERİLENDEN FAZLASI VARSA. Yazısı
            olan 68 sembolün 42'sinde tek yazı var, 54'ünde üç ya da daha az:
            koşulsuz bir "Tüm Yazılar" bağlantısı okuyucuyu aynı üç karta
            geri götürüyordu. Bağlantı arşivi bu sembole SÜZÜYOR (filtre
            arşivde zaten var ve URL'de yaşıyor); filtresiz `/mercek`e
            gidiyordu ve NVDA sayfasından çıkan okuyucu kırk altı yazılık
            listeye düşüp aradığını yeniden aramak zorunda kalıyordu. */}
        {toplam > rows.length && (
          <span className="flex shrink-0 items-center gap-3">
            <span className="plate hidden whitespace-nowrap text-nano sm:inline">
              {plural(
                toplam,
                t.stories.symbolPanelCountOne,
                t.stories.symbolPanelCountMany,
              ).replace("{count}", String(toplam))}
            </span>
            <PanelLink
              href={`/mercek?sembol=${symbol}`}
              className="whitespace-nowrap"
            >
              {t.stories.symbolPanelAll}
            </PanelLink>
          </span>
        )}
      </div>
      <ScrollEdges as="ul" className={cn("mt-3 grid gap-4", izgaraSinifi(rows.length))}>
        {rows.map((story) => (
          /* `grid`: hücre satır boyuna geriliyor ama içindeki bağlantı ancak
             kap da bir ızgara ise o boya uzuyor — kartların alt kenarı böyle
             hizalı kalıyor. */
          <li key={story.slug} className="grid min-w-0 snap-start">
            <SymbolStoryCard
              story={story}
              cast={kadroOf(story)}
              locale={locale}
              t={t}
            />
          </li>
        ))}
      </ScrollEdges>
    </section>
  );
}

/**
 * Izgara davranışı KART SAYISINA bağlı — bilanço takvimindeki mini kart
 * ızgarasıyla aynı kural ve aynı gerekçe.
 *
 * Üç kart varsa sütunlar artan yeri paylaşır ve bant dolar. Bir ya da iki
 * kart varsa `1fr` felaket olur: kart 1400 pikselin tamamına yayılıp "kart"
 * olmaktan çıkar. Bu, seyrek görülen bir uç durum değil — yazısı olan 68
 * sembolün 42'sinde tek yazı var.
 */
function izgaraSinifi(count: number) {
  /* TELEFONDA YANA KAYAN RAY (24 Eylül). 768'in altında üç kart alt alta
     ~840 piksel tutuyordu; ray tek kart yüksekliğinde. Kart genişliği
     %86: bir sonrakinin kenarı görünüyor, kaydırma ayrıca `scroll-x-hint`
     ve kenar solmasıyla (ScrollEdges) söyleniyor — "Kaydırma saklanmaz".
     Tek kart rayda değil, tam genişlikte. */
  const ray =
    count > 1
      ? "scroll-x-hint max-md:grid-flow-col max-md:auto-cols-[86%] max-md:snap-x max-md:snap-mandatory max-md:pb-2"
      : "";
  return cn(
    ray,
    count >= 3
      ? "md:grid-cols-2 xl:grid-cols-3"
      : "md:grid-cols-[repeat(auto-fit,minmax(18rem,26rem))] md:justify-start",
  );
}

/**
 * Yer tutucu — YÜKSEKLİKLE DEĞİL YAPIYLA eşleşiyor.
 *
 * Blok `fallback={null}` ile akıyordu ve doğru gerekçesi vardı: 806 sembolün
 * yalnızca 68'inde yazı var, hiç gelmeyecek bir blok için yer ayırmak yanlış
 * olurdu. Ama kartlara geçince bloğun boyu mobilde ~840 piksele çıktı ve o
 * boy geç gelip altındaki her şeyi ittiği için hisse sayfasının mobil CLS'i
 * ölçüldü: NVDA 0,266 · SNDK 0,139 · MU 0,120.
 *
 * Çözüm ikisini birden koruyor: "yazı var mı" sorusu sayfada, akıştan ÖNCE
 * yanıtlanıyor (yerel bir veritabanı okuması) ve yalnızca yazı VARSA bu
 * iskelet basılıyor. Yazısı olmayan sembolde hâlâ hiçbir şey yok.
 */
export function SymbolStoriesSkeleton({ count }: { count: number }) {
  return (
    <section className="min-w-0">
      <div className={cn("flex items-center justify-between", styles.head)}>
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-2.5 w-20" />
      </div>
      <div className={cn("mt-3 grid gap-4", izgaraSinifi(count))}>
        {Array.from({ length: count }).map((_, i) => (
          <Skeleton key={i} className={cn("w-full rounded-(--radius-xl)", symbolStoryCardSkeletonClass)} />
        ))}
      </div>
    </section>
  );
}
