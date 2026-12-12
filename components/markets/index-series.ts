import type { Locale } from "@/lib/i18n/config";
import { formatPercent, formatPrice, NO_VALUE } from "@/lib/utils";
import type { IndexQuote } from "@/components/today/index-feed";

type Point = { time: number; value: number };
type Domain = readonly [number, number];

/**
 * Ana sayfa ve Piyasalar aynı son fiyatı çizer. Barların güncelleme anı
 * kotasyondan farklı olabilir. Kotasyonla aynı saniyedeki bar onunla yer
 * değiştirir, daha yeni bar sonraki paketi bekler. Seans dışına düşen
 * işlem çizgiyi yanlış güne bağlayamaz. Girdiler zaman sıralıdır.
 */
export function indexSessionPoints(
  bars: readonly Point[],
  price: number,
  tradedAt: Date | string | null,
  domain: Domain,
): Point[] {
  if (!tradedAt || !Number.isFinite(price) || price <= 0) return [];
  const time = Math.floor(new Date(tradedAt).getTime() / 1000);
  if (!Number.isFinite(time) || time < domain[0] || time > domain[1]) return [];
  const points = bars.filter((bar) =>
    bar.time >= domain[0] && bar.time < time && Number.isFinite(bar.value) && bar.value > 0,
  );
  points.push({ time, value: price });
  return points;
}

/** Alt şerit dönem künyesi taşımıyor. Eski bir yüzde orada bugünün
 * hareketi gibi okunur. Sıfır geçerli bir değişimdir. */
export function indexMove(quote: Pick<IndexQuote, "basis" | "changePct">, stale: boolean): number | null {
  return stale || quote.basis === "lastClose" || !Number.isFinite(quote.changePct)
    ? null
    : quote.changePct;
}

/**
 * Aynı işlem penceresindeki dört fonun fiyatı değil, önceki kapanışa
 * göre değişimi kıyaslanır. Biri dünkü kapanışta ya da hâlâ ön seanstaysa
 * sıralama geri çekilir. Kartların kendi künyeleri görünmeye devam eder.
 */
export function compareIndexMoves(
  symbols: readonly string[],
  quotes: Record<string, IndexQuote>,
  stale: boolean,
) {
  if (symbols.length < 2 || stale) return null;
  const rows = [];
  for (const symbol of symbols) {
    const quote = quotes[symbol];
    if (!quote || quote.basis !== quotes[symbols[0]]?.basis) return null;
    const change = indexMove(quote, stale);
    if (change === null) return null;
    rows.push({ symbol, price: quote.price, change });
  }
  return rows.sort((a, b) => b.change - a.change);
}

/** Paket bir sembolü kaybedince eski sunucu değeri görünmesin. Şerit
 * kartın yanında seans etiketi taşımadığı için bayat fiyatı da temizle. */
export function indexTickerItem(quote: IndexQuote | undefined, stale: boolean, locale: Locale) {
  if (stale || !quote || !Number.isFinite(quote.price) || quote.price <= 0) {
    return { value: NO_VALUE, change: "", changePct: null };
  }
  const changePct = indexMove(quote, stale);
  return {
    value: formatPrice(quote.price, locale),
    change: changePct === null ? "" : formatPercent(changePct, locale),
    changePct,
  };
}
