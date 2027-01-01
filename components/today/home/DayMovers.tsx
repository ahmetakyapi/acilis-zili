import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import {
  DataError,
  DataStamp,
  quietStamp,
  EmptyState,
  Panel,
  PanelHeader,
  PanelLink,
  LogoTile,
} from "@/components/ui/primitives";
import { getStatus, getSymbolNames } from "@/lib/data";
import { SESSION_BOUNDS, etParts, isSessionTrade } from "@/lib/market-hours";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { MOVERS_LANE_FLOOR, laneOverflows, sharedLaneScale } from "@/lib/home-figures";
import { TrendDown, TrendUp } from "@phosphor-icons/react/dist/ssr";
import { cn, directionOf, directionText, formatPercent } from "@/lib/utils";
import { FoldToggle } from "@/components/ui/FoldToggle";
import styles from "./HomeLanes.module.css";
import { indexSnapshot } from "@/components/today/home/index-snapshot";

/**
 * Günün hareketleri — endeks üyeleri arasında en çok yükselen ve düşen üç.
 *
 * PANEL ARTIK HER SEANSTA VAR. Ön seans ve akşam seansı için yazılmıştı
 * (`SessionMovers`) ve yalnızca o iki pencerede basılıyordu; seans açıkken
 * ana sayfada tek bir hissenin bugün ne yaptığını gösteren hiçbir şey
 * yoktu — kendi favorilerin dışında. Ölçüldü: sağ kolon panelleri toplamı
 * 1797 piksel, kolon ise 2379 piksele uzuyordu ve aradaki 580 piksel
 * `justify-between` tarafından panel aralarına dağıtılıyordu.
 *
 * YALNIZCA BU SEANSTA İŞLEM GÖRENLER — panelin en önemli kuralı.
 * Ön seansta bir hissenin çoğu hiç işlem görmüyor; o sembolün "son işlemi"
 * dünkü kapanış oluyor ve değişimi de DÜNÜN değişimi. Süzgeç olmasaydı liste,
 * bu sabah hiç kımıldamamış hisselerin dünkü hareketleriyle dolardı.
 *
 * SÜZGEÇ BİR DÖNEM YALNIZCA UZATILMIŞ SEANSTA ÇALIŞIYORDU ve buradaki
 * gerekçe şöyle yazılıydı: "Normal seansta ve kapalıyken böyle bir ayrım yok,
 * `changePct` zaten o günün kapanışına göre." Cümle sağlayıcı taze veri
 * döndürdüğü sürece doğru — ama `changePct`in hangi günün kapanışına göre
 * olduğuna sağlayıcı karar veriyor, biz değil. Alpaca düştüğünde (514
 * sembollük evrende Finnhub yedeği hiç denenmiyor, sınır sekiz sembol) Neon
 * önbelleğine düşülüyor ve o önbellek ÖNCEKİ seansın yüzdelerini taşıyor.
 * 17 Eylül 11:51'de, seans açıkken, panelde 16 Eylül kapanışının sıralaması
 * duruyordu: GNRC %+20,66 · SMCI %+10,35 · INTC %+9,73, künyesi de "seans
 * içi". Okuyucunun gördüğü şey dünkü hareketti.
 *
 * Kural artık her seansta aynı: sıralamaya giren her sayının işlem günü
 * `status.sessionDate` olmalı (gerekçesi o alanın üzerinde). Uzatılmış
 * seansta dakika tabanı da duruyor — orada soru yalnızca "bugün mü" değil,
 * "bu seansta mı".
 *
 * BAŞLIK VE KÜNYE SEANSI SÖYLÜYOR. Piyasa kapalıyken gösterilen şey
 * "günün" değil son kapanışın sıralaması; künye bunu yazmasa panel dünkü
 * sıralamayı bugünmüş gibi basardı.
 */
export async function DayMovers({ locale, t }: { locale: Locale; t: Dictionary }) {
  const status = await getStatus();
  const { symbols, result } = await indexSnapshot(status);

  const extended =
    status.session === "pre-market" || status.session === "after-hours";
  /* Piyasa kapalıyken (gece, hafta sonu, tatil) liste son seansın
     kapanışı; "Günün" pazar günü var olmayan bir seansı söylüyordu. */
  const title = !extended
    ? status.session === "closed"
      ? t.today.dayMoversClosed
      : t.today.dayMovers
    : status.session === "pre-market"
      ? t.today.preMarketMovers
      : t.today.afterHoursMovers;

  if (!result.ok) {
    return (
      <Panel>
        <PanelHeader title={title} tone="title" />
        <DataError message={t.data.failed} hint={t.data.failedHint} />
      </Panel>
    );
  }

  const sinceMinutes =
    status.session === "pre-market"
      ? SESSION_BOUNDS.preMarketOpen
      : status.closeMinutes;

  const usable = symbols
    .map((symbol) => {
      const quote = result.data[symbol];
      /* Kapanış sonrasında liste O PENCERENİN hareketi: yüzde günün
         kapanışına göre (lib/last-trade.ts). */
      return { symbol, quote: status.session === "after-hours" && quote?.after ? { ...quote, ...quote.after } : quote };
    })
    .filter((row) => {
      const quote = row.quote;
      /* Değişimi BİLİNMEYEN sembol eleniyor, sıfır sayılmıyor: sıfır
         "bugün değişmedi" diye bir iddia, bilinmiyor iddiasızlık. */
      if (!quote || quote.changePct === null || quote.changePct === undefined) {
        return false;
      }
      /* İşlem günü seansın günü olmalı — her seansta. */
      const tradedAt = quote.tradedAt;
      if (!tradedAt || !isSessionTrade(tradedAt, status)) return false;
      if (!extended) return true;
      /* Uzatılmış seansta gün yetmiyor: işlem o PENCEREDE olmalı. */
      return etParts(tradedAt).minutes >= sinceMinutes;
    })
    .map((row) => ({ symbol: row.symbol, quote: row.quote! }));

  const ranked = [...usable].sort(
    (a, b) => (b.quote.changePct ?? 0) - (a.quote.changePct ?? 0),
  );
  /* ÜÇ SATIR TABAN, BEŞE KADAR YEDEK — sağ kolonun doldurma kapasitesi
     (24 Eylül). Giriş yapmamış okuyucunun favori paneli tek satıra inince
     (227 → 72 piksel) sağ kolonun açabileceği tek liste haftaya bakış
     kaldı ve takvimin boş olduğu bir günde 1024'te sağ kolon 129 piksel
     kısa bitiyordu (ölçüldü). Sıralama zaten elde: dördüncü ve beşinci
     isim sunucuda basılıyor, `FillColumn` ancak yer varsa açıyor. */
  const gainers = ranked.filter((row) => (row.quote.changePct ?? 0) > 0).slice(0, MOVERS_MAX);
  const losers = ranked
    .filter((row) => (row.quote.changePct ?? 0) < 0)
    .slice(-MOVERS_MAX)
    .reverse();

  /* KÜNYE SEANSI SÖYLÜYOR — üç ayrı cümle, üç ayrı hâl.
     Uzatılmış seansta liste yalnızca O SEANSTA işlem görenlerden kuruluyor.
     Seans açıkken sıralama gün içinde ve canlı. Piyasa KAPALIYKEN ise
     gösterilen şey "bugünün" değil son kapanışın sıralaması; tek bir künye
     kullanılsaydı panel cumartesi günü cuma kapanışını "seans içi" diye
     basardı. */
  const note = (
    extended
      ? t.today.moversNote
      : status.session === "closed"
        ? t.today.dayMoversClosedNote
        : t.today.dayMoversNote
  ).replace("{n}", String(symbols.length));

  /* BOŞ LİSTENİN İKİ AYRI SEBEBİ VAR ve ikisi aynı cümleyle anlatılamaz:
     ya gerçekten sıralanacak hareket yok, ya elimizdeki paket bu seansa ait
     değil. İkincisinde "bugün hareket yok" demek olmayan bir şeyi iddia
     etmek olurdu; doğru cümle "bu seansın verisi alınamadı" — kart boş, ama
     boşluğun sebebi piyasa değil biz. */
  if (gainers.length === 0 && losers.length === 0) {
    return (
      <Panel>
        <PanelHeader title={title} tone="title" />
        {result.stale ? (
          <DataError message={t.data.failed} hint={t.data.failedHint} />
        ) : (
          <EmptyState
            compact
            title={extended ? t.today.moversEmpty : t.today.dayMoversEmpty}
            hint={note}
          />
        )}
      </Panel>
    );
  }

  const meta = await getSymbolNames([
    ...gainers.map((row) => row.symbol),
    ...losers.map((row) => row.symbol),
  ]);

  const asRow = (row: (typeof gainers)[number]): MoverRow => ({
    symbol: row.symbol,
    changePct: row.quote.changePct ?? 0,
    name: meta[row.symbol]?.name ?? "",
    logoUrl: meta[row.symbol]?.logoUrl ?? null,
  });

  return (
    <DayMoversView
      locale={locale}
      t={t}
      title={title}
      note={note}
      gainers={gainers.map(asRow)}
      losers={losers.map(asRow)}
      gainersTotal={ranked.filter((row) => (row.quote.changePct ?? 0) > 0).length}
      losersTotal={ranked.filter((row) => (row.quote.changePct ?? 0) < 0).length}
      source={result.source}
      fetchedAt={result.fetchedAt}
      stale={result.stale}
    />
  );
}

type MoverRow = { symbol: string; changePct: number; name: string; logoUrl: string | null };

/**
 * Panelin çizimi — veriden ayrı (önizleme ve sunucu aynı ağacı basıyor).
 *
 * YÜZDE BİR DE ÇİZGİ (6 Kasım görsel tur). Liste logo, sembol, ad ve
 * yüzdeydi; GNRC'nin +%20'si ile üçüncü sıradaki +%4 aynı ağırlıkta
 * duruyordu. Her satırın altında artık ortak sıfırlı kulvar: yükselenler
 * sıfırdan sağa, düşenler sola — iki blok alt alta tek bir ayrışan grafik
 * gibi okunuyor. Ölçek iki blokta ve yedek satırlarda (`data-fill`) TEK
 * (`sharedLaneScale`, taban ±%3). Şerit ad sütunundan başlıyor, logo
 * sütunu boş: ad, künye ve şerit tek sol hatta (HomeLanes.module.css).
 *
 * İKİNCİ TUR (8 Kasım, sahibinin isteği — Dünya Piyasaları ile aynı dil):
 * - Ölçek künyesi ("Ortak Ölçek ±%17,2", ilk alt başlığın sağında) iki
 *   bloğun ÜSTÜNDE tek eksen oldu (`LaneAxis`): −%17,2 · 0 · +%17,2,
 *   şeritlerle aynı hatta. İki blok tek grafiğin iki yarısı; eksen bunu
 *   bir kez söylüyor.
 * - Satır üç kattan ikiye: sembol ve ad tek satırda (ad kesilebilir, tam
 *   adı `aria-label`da), altında şerit. Logo 26 → 32 (Dünya'nın bayrak
 *   karosuyla aynı sütun genişliği; iki panel alt alta aynı sol hatta).
 * - Grup başlığı yön ikonlu ve SAYILI: "Yükselenler · 312 Hisse" — liste
 *   ilk üç–beşi gösteriyor, sayaç o yöne gidenlerin tamamını (yalnız bu
 *   seansta işlem görenler, sıralamanın süzgeciyle aynı küme).
 * - Yüzde hap (up/down wash), şeridin ucunda değer noktası (`HomeLane`).
 *
 * ÜÇÜNCÜ TUR (10 Kasım gece, ana oturumun kararı): bandın dili — 10
 * piksellik dolu çubuk, nokta yok; yüzde hapsız, yön renginde 17/700;
 * sembol 15/700, ad 13 gövde mürekkebi (gerekçe HomeLane.tsx,
 * HomeLanes.module.css).
 *
 * DÖRDÜNCÜ TUR (1 Ocak 2027): SİTENİN ORTAK LİSTE SATIRI. 390'da ad sembolün
 * yanında 60 piksele kırpılıyordu ("Generac Ho…") ve satırın altı tam
 * genişlik bir kulvardı; yedi kulvar + eksen listeyi grafiğe çeviriyordu.
 * Satır artık [logo 36 | sembol / ad | yüzde / kısa ölçer]: ad kendi
 * satırında, ölçer yüzdenin altında 72 piksel. Yönü grup başlığı ve sayının
 * rengi söylediği için ölçer TEK YÖNLÜ (sıfırı kenarda); ölçek iki grupta
 * yine tek (`sharedLaneScale`), aşan değer yine kesik taşır. Eksen
 * (`LaneAxis`) kalktı: her çubuğun yanında kendi sayısı duruyor. Telefonda
 * grup başına iki satır açık, üçüncüler katlamada.
 */
function DayMoversView({
  locale,
  t,
  title,
  note,
  gainers,
  losers,
  gainersTotal,
  losersTotal,
  source,
  fetchedAt,
  stale,
}: {
  locale: Locale;
  t: Dictionary;
  title: string;
  note: string;
  gainers: MoverRow[];
  losers: MoverRow[];
  /** O yöne giden sıralanabilir sembollerin tamamı (listede ilk beşi var). */
  gainersTotal?: number;
  losersTotal?: number;
  source: string;
  fetchedAt?: Date | string | null;
  stale?: boolean;
}) {
  const scale = sharedLaneScale(
    [...gainers, ...losers].map((row) => row.changePct),
    MOVERS_LANE_FLOOR,
  );

  /* DİKEY YIĞIN, İKİ SÜTUN DEĞİL. `SessionMovers` ana kolonda `sm:grid-cols-2`
     ile iki sütun çiziyordu; yan kolon 376 piksel ve sütun 167 pikselden
     düşüyor — satır 26 piksellik logo, sembol, ad ve yüzde istiyor, sığmıyor.
     Ayrım sütunla değil ALT BAŞLIKLA kuruluyor ve bu aynı zamanda doğrusu:
     düşüşle geçen bir günde "yükselenler" listesinin üçü de eksi olabiliyor,
     tek liste + renk o gün "kim yükseldi" sorusunu cevapsız bırakırdı. */
  /* ÖLÇEK PANEL BAŞLIĞINDA DEĞİL: "Son Kapanışın Hareketleri" + künye +
     "Tümünü Gör" 350 piksellik kolonda iki satıra bölünüyordu (başlık
     satırı 77 piksel, ölçüldü). 8 Kasım'da iki bloğun üstünde eksen oldu,
     1 Ocak 2027'de kalktı (yukarıda, dördüncü tur). */
  const countText = (n: number) =>
    (n === 1 ? t.homeDesk.moversCountOne : t.homeDesk.moversCount).replace(
      "{n}",
      /* Evren 514 sembol: binlik ayırıcı hiç gerekmiyor. */
      String(n),
    );
  const block = (
    heading: string,
    rows: MoverRow[],
    dir: "up" | "down",
    total: number | undefined,
    offset: number,
  ) => (
    <div className={styles.group}>
      {/* GRUP BAŞLIĞI: yön ikonu, ad, sağda sayaç (yüzdelerin sağ
          hattında). İkon karesi yok (AI-slop yasakları); yön ikonu yönün
          rengi — renk anlam taşıyor. */}
      <p className={styles.groupHead}>
        <span aria-hidden className={cn(styles.groupIcon, directionText(dir))}>
          {dir === "up" ? <TrendUp weight="bold" /> : <TrendDown weight="bold" />}
        </span>
        <span className={styles.groupLabel}>{heading}</span>
        {total !== undefined && total > 0 && (
          <span className={cn(styles.groupCount, "numeral")}>{countText(total)}</span>
        )}
      </p>
      <ul>
        {rows.length === 0 ? (
          <li className="pb-3.5 text-small text-muted">{t.common.noData}</li>
        ) : (
          rows.map((row, index) => {
            const value = formatPercent(row.changePct, locale);
            return (
              <li
                key={row.symbol}
                data-fill={index >= MOVERS_BASE ? "" : undefined}
                hidden={index >= MOVERS_BASE}
                data-fold={index >= MOVERS_PHONE ? "" : undefined}
                suppressHydrationWarning
              >
                <Link
                  href={`/hisse/${row.symbol}`}
                  prefetch={false}
                  aria-label={t.homeDesk.rowAria
                    .replace("{name}", row.name || row.symbol)
                    .replace("{symbol}", row.symbol)
                    .replace("{value}", value)}
                  className={styles.row}
                >
                  <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="md" className={styles.logo} />
                  <span className={styles.who}>
                    <span className={cn("numeral", styles.ticker)}>{row.symbol}</span>
                    {row.name && <span className={styles.company}>{row.name}</span>}
                  </span>
                  {/* Yüzde hapsız, yön renginde (10 Kasım gece kararı). */}
                  <span aria-hidden className={cn("numeral", styles.pct, directionText(directionOf(row.changePct)))}>
                    {value}
                  </span>
                  <span aria-hidden className={styles.meter}>
                    <i
                      className={cn("bar-fill", styles.fill)}
                      data-dir={directionOf(row.changePct)}
                      data-over={laneOverflows(row.changePct, scale) ? "" : undefined}
                      style={{
                        width: `${((Math.min(Math.abs(row.changePct), scale) / scale) * 100).toFixed(1)}%`,
                        "--i": offset + index,
                      } as CSSProperties}
                    />
                  </span>
                </Link>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );

  return (
    <Panel>
      <PanelHeader
        title={title}
        tone="title"
        action={<PanelLink href="/piyasalar">{t.common.showAll}</PanelLink>}
      />
      <div className={styles.desk} data-draw>
        <FoldToggle
          id="hareket-satirlari"
          hiddenCount={[gainers, losers].filter((rows) => rows.length > MOVERS_PHONE).length}
          more={t.compact.showAll}
          less={t.compact.showLess}
          phone
        >
          <div>
            {block(t.today.moversUp, gainers, "up", gainersTotal, 0)}
            {block(t.today.moversDown, losers, "down", losersTotal, gainers.length)}
          </div>
        </FoldToggle>
      </div>
      {/* KÜNYE VE DAMGA BİRLİKTE. Panel uzun süre yalnızca "514 endeks üyesi
          tarandı · seans içi" yazıyordu: kaç sembolün tarandığını söylüyor,
          sayıların NE ZAMAN alındığını söylemiyordu. Yan kolondaki
          komşularının (endeksler, favoriler) hepsinde damga vardı; en hızlı
          bayatlayan sayıları basan panelde yoktu. */}
      {/* TELEFONDA KÜNYE SUSAR (22 Aralık 2026, sahibinin sözü: "daha az
          açıklama olmalı bence mobilde"): hangi seansın hareketi olduğunu
          panelin başlığı söylüyor; satır yalnız damganın söyleyecek sözü
          varsa (bayat veri, IEX atfı) kalır — `quietStamp`. */}
      <div className={cn("flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line-soft px-4 py-2 sm:px-5", quietStamp({ source, stale }) && "max-sm:hidden")}>
        <p className="text-tiny text-muted max-sm:hidden">{note}</p>
        <DataStamp quiet
          labels={t.data}
          source={source}
          at={fetchedAt}
          stale={stale}
          locale={locale}
        />
      </div>
    </Panel>
  );
}

/* Günün hareketlerinin taban ve yedekli tavan satır sayısı (blok başına). */
const MOVERS_BASE = 3;
const MOVERS_MAX = 5;
/** Telefonda katlanmadan görünen satır (blok başına). */
const MOVERS_PHONE = 2;
