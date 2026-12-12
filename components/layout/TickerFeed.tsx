import { optionalDisplayPart } from "@/lib/providers/timeout";
import {
  MarketTicker,
  type TickerGroup,
  type TickerItem,
  type TickerSession,
} from "./MarketTicker";
import { phaseCaption } from "@/components/today/phase-caption";
import { quoteBasis } from "@/lib/market-hours";
import { indexMove } from "@/components/markets/index-series";
import { getStatus } from "@/lib/data";
import { getDisplayQuotes } from "@/lib/providers";
import { getDailyMarketSeries as getSeries } from "@/lib/providers/daily-markets";
import { getUsdTry } from "@/lib/providers/tcmb";
import { INDEX_STRIP } from "@/db/seed/symbols";
import { getI18n } from "@/lib/i18n";
import {
  formatEtDateCompact,
  formatPercent,
  formatPercentPlain,
  formatPrice,
  staleMark,
} from "@/lib/utils";

/**
 * Şeridin verisini toplar. Kabuğun içinde <Suspense> ile sarılıdır — bu
 * istekler sayfanın ilk boyanmasını bekletmez, şerit hazır olunca gelir.
 *
 * İçerik: dört endeks + üç tahvil vadesi. Kotasyonlar zaten önbellekli
 * (`getDisplayQuotes`), FRED serileri günlük — şerit ek yük getirmiyor.
 */

const TICKER_YIELDS = [
  { seriesId: "DGS2", slug: "yield-2y", units: "lin" },
  { seriesId: "DGS10", slug: "yield-10y", units: "lin" },
  { seriesId: "DGS30", slug: "yield-30y", units: "lin" },
] as const;

/* Etiket vekil fonun sembolünü de taşıyor: şeritteki sayı endeksin
   seviyesi değil o fonun fiyatı (gerekçenin tamamı ana sayfadaki
   `INDEX_LABEL` yorumunda). Şerit yalnızca 1024px üstünde görünüyor, yer
   var. */
const INDEX_LABEL: Record<string, string> = {
  SPY: "S&P 500 · SPY",
  QQQ: "Nasdaq 100 · QQQ",
  DIA: "Dow Jones · DIA",
  IWM: "Russell 2000 · IWM",
};

const YIELD_LABEL: Record<string, string> = {
  "yield-2y": "2Y",
  "yield-10y": "10Y",
  "yield-30y": "30Y",
};

export async function TickerFeed() {
  const { locale, t } = await getI18n();
  const status = await getStatus();

  const [quotes, usdTry, ...yields] = await Promise.all([
    // Şerit her sayfada var. Bir vadenin takılması bütün rotanın son
    // HTML parçasını ve sağlıklı grupları sekiz saniye bekletmesin.
    optionalDisplayPart(getDisplayQuotes([...INDEX_STRIP], status), 2100),
    optionalDisplayPart(getUsdTry(), 2100),
    ...TICKER_YIELDS.map((series) => optionalDisplayPart(getSeries(series, 2, { screen: true }), 2100)),
  ]);

  const indexItems: TickerItem[] = [];
  if (quotes?.ok) {
    for (const symbol of INDEX_STRIP) {
      const quote = quotes.data[symbol];
      if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) continue;
      // Paketin en yeni işlemi tek başına her fonun seansını kanıtlamaz.
      // Kartın son fiyatı korunur, eski yüzde alttaki şeritte yön çizmez.
      const basis = quoteBasis(quote, status);
      if (status.session === "closed" && basis === "lastClose") continue;
      const changePct = indexMove({
        basis,
        changePct: quote.changePct,
      }, Boolean(quotes.stale));
      indexItems.push({
        id: symbol,
        label: INDEX_LABEL[symbol] ?? symbol,
        value: formatPrice(quote.price, locale),
        changePct,
        change: changePct === null ? null : formatPercent(changePct, locale),
      });
    }
  }

  const yieldItems: TickerItem[] = [];
  const yieldDates = new Set<string>();
  TICKER_YIELDS.forEach((series, index) => {
    const result = yields[index];
    if (!result?.ok || result.data.latestValue === null) return;
    const last = result.data.observations.at(-1);
    if (!last || !Number.isFinite(result.data.latestValue)) return;
    yieldDates.add(formatEtDateCompact(last.date, locale));
    const latest = result.data.latestValue;
    const prev = result.data.prevValue;
    const delta = prev !== null && Number.isFinite(prev) ? latest - prev : null;
    yieldItems.push({
      label: YIELD_LABEL[series.slug] ?? series.slug,
      /* Tahvil getirisi bir YÜZDE: işaretin yeri dile bağlı ve
         biçimlendiriciden geliyor ("%4,25" / "4.25%"). */
      value: formatPercentPlain(latest, locale, 2),
      changePct: delta,
      change:
        delta === null || delta === 0
          ? null
          : `${delta > 0 ? "▲" : "▼"} ${formatPrice(Math.abs(delta), locale, { digits: 2 })}`,
    });
  });

  /* "2Y" tek başına ne olduğunu söylemiyordu; künye grubun önüne yazılıyor,
     böylece hem etiketler kısa kalıyor hem tahvil oldukları belli oluyor.
     Üç vade tek sayfada duruyor — dar ekranda da bölünmüyorlar. */
  const groups: TickerGroup[] = [];
  if (indexItems.length > 0) {
    groups.push({
      key: "indices",
      /* ENDEKS GRUBUNUN KÜNYESİ YALNIZCA VERİ ESKİYSE VAR.
         Şerit sitedeki en görünür canlı iddia: her sayfanın başında, 1024
         pikselin üstünde her zaman açık. Sağlayıcı düşüp paket Neon
         önbelleğinden geldiğinde şerit ÖNCEKİ seansın yüzdelerini hiçbir
         işaret olmadan basıyordu — üstelik sayfanın geri kalanındaki
         paneller damgalarında "önbellek" yazarken.

         Çözüm aynı şeritte zaten vardı: TCMB kuru kendi künyesinde
         bültenin tarihini taşıyor ve o satırın karar kaydı gerekçeyi
         tam olarak böyle yazıyor ("pazartesi sabahı cuma bültenini anlık kur
         gibi göstermek"). Aynı kalıp endekslere de uygulandı. Veri taze
         olduğunda ayrıca ad basılmıyor. Gece işlem görürken son
         doğrulanmış paketin günü görünür, yüzde yeni geceye bağlanmaz. */
      caption:
        quotes?.ok && quotes.stale
          ? staleMark(t.data.mayBeStale, quotes.fetchedAt, locale)
          : status.session === "closed" ? formatEtDateCompact(status.sessionDate, locale) : undefined,
      items: indexItems,
      narrowSize: 2,
      wideSize: 4,
    });
  }
  if (yieldItems.length > 0) {
    groups.push({
      key: "yields",
      caption: [locale === "tr" ? "ABD Tahvili" : "US Treasuries", ...yieldDates].join(" · "),
      items: yieldItems,
      narrowSize: yieldItems.length,
      wideSize: yieldItems.length,
      hideChangeNarrow: true,
      sharePage: "rates",
    });
  }

  /* Kur şeridin son grubu. Sitedeki her fiyat dolar; Türkiye'den yatırım
     yapan biri için lira karşılığı getirinin yarısı burada oluşuyor.

     Değişim sütunu YOK ve bu bilinçli: TCMB günde tek bülten yayımlıyor,
     "önceki bültene göre fark" günlük bir hareket değil ve endekslerin
     yanında yüzde olarak durunca öyleymiş gibi okunuyor. Künyede bültenin
     tarihi var — kaynak ne diyorsa o. */
  if (usdTry?.ok) {
    groups.push({
      key: "fx",
      /* TARİH KÜNYEDE, çünkü bu canlı bir kur değil. Sağlayıcının kendi
         karar kaydı (lib/providers/tcmb.ts başı) bunu şöyle yazıyor: TCMB
         gün içinde TEK bülten yayımlar, hafta sonu ve tatilde son iş gününün
         bülteni durur, "bu yüzden dönen veri bültenin tarihini taşır ve
         ekranda o tarih yazılır — 'anlık kur' iddiası taşımıyoruz". Tarih
         ekranda YAZMIYORDU: sağlayıcı `bulletinDate`i döndürüyor, şerit onu
         atıyordu. Pazartesi sabahı cuma bültenini anlık kur gibi gösteren
         bir satır, sitenin veri dürüstlüğü kuralının tam karşısında. */
      caption:
        locale === "tr"
          ? `TCMB Kuru · ${formatEtDateCompact(usdTry.data.bulletinDate, locale)}`
          : `TCMB Rate · ${formatEtDateCompact(usdTry.data.bulletinDate, locale)}`,
      items: [
        {
          label: "USD/TRY",
          value: formatPrice(usdTry.data.selling, locale),
          changePct: null,
          change: null,
        },
      ],
      narrowSize: 1,
      wideSize: 1,
      sharePage: "rates",
    });
  }

  /* SEANS İMİ (1 Aralık 2026, sahibinin sözü: "header'ı ve footer'ı çok
     daha görsel yapalım, deneyimi arttıralım"). Seansın durumu kabukta hiçbir
     yerde yazmıyordu: logonun altındaki seans satırı 29 Eylül'de sahibinin
     isteğiyle BAŞLIKTAN kalktı (app/(app)/layout.tsx) ve o yorum durumu
     "ana sayfanın geri sayımında ve piyasa şeridinde" yaşatıyordu, ama şerit
     onu basmıyordu. İm şeridin başında, döngüye girmeden sabit duruyor;
     başlığa geri DÖNMÜYOR (sahibinin kararı). Kaynak sitenin her yerindeki
     aynı `getStatus` (`cache()`, istek içinde tek okuma), yeni sağlayıcı
     çağrısı yok. Hedef an ve geçerlilik sınırı istemciye ISO olarak gidiyor;
     `nextTransition` geçince im kendini siler (bayat anlatı yazılmaz,
     veri-ve-onbellek.md). Ön ve ana seansta zile kalan süre, diğer
     saatlerde gerçek bir sonraki geçiş ve okuyucunun saat dilimi. */
  const phase = phaseCaption(status, t, locale);
  const session: TickerSession = {
    kind: phase.kind === "regular" ? "open"
      : phase.kind === "pre-market" ? "pre"
      : phase.kind === "after-hours" ? "after"
      : phase.kind !== "closed" ? phase.kind
      : status.holiday && !status.tradingToday ? "holiday"
      : status.isWeekend ? "weekend" : "closed",
    nextText: phase.kind === "regular" || phase.kind === "pre-market" ? undefined : phase.detail,
    target: (status.isRegularOpen ? status.nextClose : status.nextOpen).toISOString(),
    toClose: status.isRegularOpen,
    validUntil: status.nextTransition.toISOString(),
  };

  return (
    <MarketTicker
      session={session}
      sessionLabels={{
        open: t.market.open,
        pre: t.market.preMarket,
        after: t.market.afterHours,
        overnight: t.market.overnight,
        pause: t.market.pause,
        holiday: t.market.holiday,
        weekend: t.market.weekend,
        closed: t.market.closed,
        toOpen: t.today.tabToOpen,
        toClose: t.today.tabToClose,
        units: { day: t.today.unitD, hour: t.today.unitH, minute: t.today.unitM },
      }}
      groups={groups}
      skipGroups={["indices"]}
      labels={{ next: t.nav.tickerNext, pause: t.nav.tickerPause, resume: t.nav.tickerResume, region: t.nav.tickerRegion }}
    />
  );
}
