import { etParts, quoteBasis, type MarketStatus } from "@/lib/market-hours";
import { sameSessionMoves } from "@/lib/theme-stats";

/** Genişlik, medyan, ısı haritası ve iki sıralama aynı günün aynı
 * hisselerini anlatmalı. Önceki kapanış grubunda dahi işlem tarihi
 * eksik bir üyenin yüzdesi bu gruba katılamaz. */
export function indexMovers<T extends { quote?: { tradedAt: Date | null; changePct: number | null } }>(
  rows: readonly T[],
  status: MarketStatus,
) {
  const readings = rows.map(({ quote }) => ({
    tradedDay: quote?.tradedAt ? etParts(quote.tradedAt).dateStr : null,
    basis: quote?.tradedAt ? quoteBasis(quote, status) : null,
    changePct: quote?.changePct ?? null,
  }));
  const moves = sameSessionMoves(readings);
  const day = moves ? readings[moves.included.indexOf(true)].tradedDay : null;
  const withChange = rows.filter((_, i) => moves?.included[i]);
  const ordered = [...withChange].sort((a, b) => b.quote!.changePct! - a.quote!.changePct!);
  const up = ordered.filter((row) => row.quote!.changePct! > 0);
  const down = ordered.filter((row) => row.quote!.changePct! < 0);
  return {
    day,
    moves,
    withChange,
    advancing: up.length,
    declining: down.length,
    flat: withChange.length - up.length - down.length,
    gainers: up.slice(0, 5),
    losers: down.reverse().slice(0, 5),
    /* Karışık ilk dakikalarda sıralama kurulamaz. Tekil güncel
       kotasyonlar tabloda yine gösterilebilir. */
    sameDay: readings.map((row) => row.tradedDay === (day ?? status.sessionDate)),
  };
}
