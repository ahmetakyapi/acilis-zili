import { PriceChartLazy } from "@/components/stock/PriceChartLazy";
import { chartLabels } from "@/lib/chart-labels";
import { getStatus, getHolidays } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getDisplayBars, getDisplayQuote } from "@/lib/providers";
import { chartReference } from "@/components/stock/quote-session";
import { addEtDays, closeMinutesFor, etParts, isSessionTrade } from "@/lib/market-hours";

/* ==========================================================================
   Grafik — yön rengi günün değişiminden gelir
   ========================================================================== */

export async function ChartSection({
  symbol,
  locale,
  t,
  compact = false,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
  compact?: boolean;
}) {
  /* Grafiğin okuma satırı ile sayfa başlığındaki fiyat AYNI kaynaktan gelmeli.
     Eskiden başlık anlık kotasyonu (son işlem), grafik ise son DAKİKA BARININ
     kapanışını yazıyordu; ikisi tanımı gereği farklı sayılar ve ekranda yan
     yana duran iki fiyat birbirini tutmuyordu ($897,75 ile $897,06 gibi).
     Kotasyon buradan geçiriliyor: eğri barlardan çizilmeye devam ediyor, ama
     büyük punto ile yazılan fiyat başlıktakiyle aynı. İkinci çağrı sağlayıcıya
     gitmiyor — aynı önbellek. */
  const status = await getStatus();
  /* Barlar da BURADA çekiliyor. Grafik onları istemciden `/api/chart` ile
     ikinci kez istiyordu: "HTML → JS indir → hidrasyon → fetch → çizim".
     Veri sunucuda zaten erişilebilir ve `/api/chart` yanıtları `no-store`
     olduğu için o istek hiçbir katmanda önbelleğe de girmiyordu. */
  const [result, bars, holidays] = await Promise.all([
    getDisplayQuote(symbol, status),
    getDisplayBars(symbol, "1D", status),
    getHolidays(),
  ]);

  /* KAPANIŞ, ÇİZİLEN GÜNÜN KAPANIŞI — "bugünün" değil.
     Buraya `status.closeMinutes` veriliyordu, yani BUGÜNÜN kapanışı; 1G
     grafiği ise son İŞLEM gününü çiziyor ve ikisi ayrışabiliyor. 28 Kasım
     2026 cumartesi bir hisse sayfası açıldığında `getMarketStatus`
     cumartesi için tatil kaydı bulamıyor ve 16:00 dönüyor, grafik ise 27
     Kasım cumayı (13:00 erken kapanış) çiziyor: gölgeler piyasanın kapalı
     olduğu üç saati ana seans gibi boyuyordu.
     Barlar zaten burada, dolayısıyla çizilecek gün de biliniyor. */
  const grafikGunu = bars.ok && bars.data.length > 0
    ? etParts(new Date(bars.data[0].time * 1000)).dateStr
    : status.sessionDate;
  // Açılışta 1G hâlâ önceki günün son barını taşıyabilir. İlk yeni
  // barda yarım gün ve ertesi gece denetimini de yeni güne geçir.
  const days = new Set([grafikGunu, addEtDays(grafikGunu, 1), status.sessionDate, addEtDays(status.sessionDate, 1)]);
  const sameSession = result.ok && isSessionTrade(result.data.tradedAt, status);

  return (
    <PriceChartLazy
      symbol={symbol}
      compact={compact}
      locale={locale}
      labels={chartLabels(t)}
      closeMinutes={closeMinutesFor(grafikGunu, holidays)}
      sessionDay={status.session === "closed" ? null : status.sessionDate}
      chartHolidays={holidays.filter(({ date }) => days.has(date))}
      /* Uç ancak çizilen gün BUGÜNÜN seansıysa ve seans açıksa atıyor
         (gerekçe PriceChart → "SERİNİN UCU ATIYOR"). */
      live={status.session !== "closed" && grafikGunu === status.sessionDate && sameSession && result.ok && !result.stale && bars.ok && !bars.stale}
      quote={
        result.ok
          ? {
              price: result.data.price,
              changePct: sameSession ? result.data.changePct : null,
              /* İŞLEM ANI DA GİDİYOR. Okuma satırı 1G'nin SON noktasında
                 başlıktaki fiyatı yazıyor (gerekçesi `PriceChart` içinde) ama
                 bunu ancak kotasyon son bardan yeniyse yapmalı; ölçü bu
                 damga. */
              tradedAt: result.data.tradedAt?.toISOString() ?? null,
            }
          : null
      }
      initialBars={
        bars.ok
          ? {
              bars: bars.data,
              prevClose: chartReference(result.ok ? result.data : null, grafikGunu, status),
            }
          : null
      }
    />
  );
}
