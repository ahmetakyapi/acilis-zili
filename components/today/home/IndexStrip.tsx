import styles from "@/components/today/TodayExperience.module.css";
import { IndexLive } from "@/components/today/IndexLive";
import { fundSessionLabels } from "@/components/markets/fund-session";
import { loadIndexFeed, sessionDomain } from "@/components/today/index-feed";
import { DataError, Panel, Skeleton } from "@/components/ui/primitives";
import { getStatus } from "@/lib/data";
import { INDEX_STRIP } from "@/db/seed/symbols";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getDisplayBarsMulti } from "@/lib/providers";
import { weekLine, type WeekLine } from "@/lib/index-week";

/* SAYI ENDEKSİN SEVİYESİ DEĞİL, FONUN FİYATI. Nasdaq 100 endeksi 25 binli
   seviyelerde; karttaki 716 dolar QQQ'nun hisse fiyatı. Ücretsiz
   sağlayıcılarda endeksin kendisi yok, o yüzden vekil fon izleniyor —
   yüzdesi endeksle neredeyse aynı, seviyesi hiç değil.

   Dünya piyasaları kartında bu sorun "fonun fiyatını hiç yazma" diye
   çözülmüştü (db/seed/symbols.ts → WORLD_MARKETS); burada fiyat yazılıyor
   çünkü QQQ/SPY kendi başına da alınıp satılan, tanınan bir enstrüman. O
   zaman da hangi enstrüman olduğu HER genişlikte görünmeli: sembol bir süre
   `hidden sm:inline` idi ve telefonda kart "Nasdaq 100 · 716,49" diye,
   endeksin seviyesiymiş gibi okunuyordu. Ad tablosu kartla birlikte
   `components/today/IndexLive.tsx` içinde. */

/**
 * Endeks kartları — geri sayımın sağında, mobilde altında 2×2 ızgara.
 * Dar kolonda dört sütun okunmuyordu; ikişerli dizilim aynı bilgiyi
 * sıkışmadan taşıyor.
 *
 * KARTLAR ARTIK CANLI BİR YAPRAK (`IndexLive`): sunucu ilk paketi ve
 * barları veriyor, seans içinde istemci `/api/endeks`ten tazeliyor.
 * Paket `loadIndexFeed` — alt şeridin de okuduğu aynı `getQuotes` anahtarı.
 */
export async function IndexStrip({ locale, t, heading, headingNote }: { locale: Locale; t: Dictionary; heading?: React.ReactNode; headingNote?: string }) {
  const status = await getStatus();
  /* Barlar TEK istekte: sembol başına ayrı çağrı hem dört Alpaca isteği
     hem dört `candles_cache` yazması demekti. */
  const [feed, bars] = await Promise.all([
    loadIndexFeed(status),
    getDisplayBarsMulti([...INDEX_STRIP], "1D", status),
  ]);

  if (!feed.ok) {
    return (
      <>
        {heading && <div className={styles.indexHeading}><div>{heading}<span className="max-lg:hidden">{headingNote}</span></div></div>}
        <Panel>
          <DataError message={t.data.failed} hint={t.data.failedHint} />
        </Panel>
      </>
    );
  }

  /* KIVILCIM ÇİZGİSİ SAYIYLA AYNI SEANSI ANLATMALI.
     Kartta iki şey yan yana duruyor ve ikisi AYRI kaynaktan geliyor: yüzde
     kotasyondan, çizgi 1G barlarından. Barlar artık seansa bağlı
     (`cachedBarsUsable`) ama kotasyon sağlayıcı düştüğünde önbelleğe
     düşüyor ve önceki seansın yüzdesini taşıyor. O hâlde kartta bir
     önceki seansın yüzdesinin ALTINDA bu seansın şekli çiziliyor —
     damga "güncel olmayabilir" dese de çizgi sessizce başka bir gün
     anlatıyor. Şekil de bir iddia; sayı o seansa ait değilse çizilmiyor
     (paket bayatsa ya da kotasyonun `basis`i "lastClose" ise — kural
     `IndexLive` içinde). Aynı kural favoriler özetinde de var.

     EKSEN SEANSIN KENDİSİ (23 Eylül). Barlar zamanlarıyla 04:00–20:00 ET
     eksenine, önceki kapanış kesik bir taban çizgisi olarak çiziliyor;
     gerekçe ve ölçüm `components/ui/Sparkline.tsx` başında. Yalnızca
     zaman ve kapanış istemciye iniyor, barın öteki dört alanı değil. */
  const { domain, openAt, closeAt } = sessionDomain(status);
  const points: Record<string, { time: number; value: number }[]> = {};
  for (const symbol of INDEX_STRIP) {
    points[symbol] = (bars[symbol] ?? []).map((bar) => ({ time: bar.time, value: bar.close }));
  }

  /* YEDEK ÇİZGİ: BEŞ SEANS (31 Ekim). Gün içi çizgi çizilemeyecekse (paket
     bayat ya da bir kotasyonun dayanağı "Son Kapanış" — kural `IndexLive`)
     kart grafiksiz kalıyordu. O hâlde günlük barlardan son beş seansın
     kapanışları gidiyor; aynı-seans denetimi `lib/index-week.ts`te. İstek
     YALNIZ o hâlde atılıyor: seans içinde ve kapanıştan sonra gün içi
     çizgi zaten var, fazladan bir sağlayıcı çağrısı gerekmiyor. Hata
     yedeği düşürür, kartı değil. */
  const needsWeek = feed.stale || INDEX_STRIP.some((symbol) => feed.quotes[symbol]?.basis === "lastClose");
  const weeks: Record<string, WeekLine> = {};
  if (needsWeek) {
    const daily = await getDisplayBarsMulti([...INDEX_STRIP], "1M", status).catch(() => null);
    for (const symbol of INDEX_STRIP) {
      const line = weekLine(
        (daily?.[symbol] ?? []).map((bar) => ({ time: bar.time, value: bar.close })),
        feed.quotes[symbol]?.tradedAt ?? null,
      );
      if (line) weeks[symbol] = line;
    }
  }

  return (
    <IndexLive
      key={domain[0]}
      heading={heading}
      headingNote={headingNote}
      symbols={INDEX_STRIP}
      initial={feed}
      bars={points}
      weeks={weeks}
      domain={domain}
      openAt={openAt}
      closeAt={closeAt}
      session={status.session}
      locale={locale}
      labels={{
        cards: t.today.indexCards,
        compare: t.today.indexCompare,
        noData: t.common.noData,
        basis: fundSessionLabels(status, locale, t),
        week: t.today.indexWeek,
        data: t.data,
      }}
    />
  );
}

export function IndexSkeleton() {
  // Telefonda kart 127 piksel (390, 29 Aralık 2026) ve iskelet ona eşit;
  // genişte ızgara komşu sütunun boyuna geriliyor. Use the final card's
  // minimum size and shared 2×2 grid while the right-hand panel streams in.
  return (
    <div className="flex flex-col gap-2.5">
      <div data-motion-stagger className={styles.indexGrid}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className={styles.indexSkeleton} />
        ))}
      </div>
      <Skeleton className="h-3 w-64 max-w-full" />
    </div>
  );
}
