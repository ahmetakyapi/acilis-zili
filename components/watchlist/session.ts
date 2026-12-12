import { etDateOf } from "@/lib/fx";
import { isSessionTrade, type MarketStatus } from "@/lib/market-hours";
import type { Bar, Quote } from "@/lib/providers/types";
import { listPulse } from "@/lib/watchlist-visuals";

/** Paketin en yeni işlemi bütün listenin seansını kanıtlamaz. Ön seans
 * açıldığında bir hissenin fiyatı ve yüzdesi hâlâ dünden kalabilir. */
export function watchReading(
  quote: Pick<Quote, "changePct" | "tradedAt" | "prevClose">,
  bars: readonly Pick<Bar, "time" | "close">[],
  status: MarketStatus,
  stale: boolean,
) {
  const traded = quote.tradedAt?.getTime();
  const date = traded && Number.isFinite(traded) ? etDateOf(traded / 1000) : null;
  const session = date !== null && isSessionTrade(quote.tradedAt, status);
  const changePct = date && (session || date < status.sessionDate) && Number.isFinite(quote.changePct)
    ? quote.changePct
    : null;
  const spark = session && !stale
    ? bars
        .filter((bar) => Number.isFinite(bar.time) && Number.isFinite(bar.close) && bar.close > 0 && isSessionTrade(new Date(bar.time * 1000), status))
        .map((bar) => bar.close)
    : [];
  const baseline = quote.prevClose && quote.prevClose > 0 ? quote.prevClose : null;
  return { changePct, session, date, baseline, spark: spark.length > 1 ? spark : null };
}

type Reading = Pick<ReturnType<typeof watchReading>, "changePct" | "date" | "session">;

/** En yeni ortak tarih. Eksik kotasyonları yükselen/düşen/yatay
 * toplamına katma, aynı gün işlem görmemiş iki sembolü kıyaslama. */
export function watchDistribution(symbols: string[], quotes: Record<string, Reading>) {
  let day: string | null = null;
  for (const symbol of symbols) {
    const quote = quotes[symbol];
    if (quote?.date && quote.changePct !== null && (!day || day < quote.date)) day = quote.date;
  }
  const pulse = listPulse(symbols, Object.fromEntries(
    symbols.map((symbol) => [symbol, quotes[symbol]?.date === day ? quotes[symbol] : undefined]),
  ));
  return { ...pulse, day, flat: pulse.counted - pulse.up - pulse.down };
}
