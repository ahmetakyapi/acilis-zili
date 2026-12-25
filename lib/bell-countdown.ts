import type { MarketStatus } from "@/lib/market-hours";

/**
 * GİRİŞ SAHNESİNİN GERİ SAYIMI (25 Aralık 2026). Sıradaki zil hangisiyse ona
 * sayılır: seans içinde kapanış, gerisinde (tatil ve hafta sonu dahil) bir
 * sonraki açılış. Anlar `getMarketStatus`tan gelir; burada saat hesabı yok.
 */
export type NextBell = { kind: "open" | "close"; at: number };

export function nextBell(status: Pick<MarketStatus, "session" | "nextOpen" | "nextClose">): NextBell {
  return status.session === "regular"
    ? { kind: "close", at: status.nextClose.getTime() }
    : { kind: "open", at: status.nextOpen.getTime() };
}

/** Sahnenin göğü: seans içinde gündüz, uzatılmış seanslarda şafak, gerisinde gece. */
export function skyOf(session: MarketStatus["session"]): "day" | "dawn" | "night" {
  if (session === "regular") return "day";
  return session === "pre-market" || session === "after-hours" ? "dawn" : "night";
}

export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number };

/** Kalan süre; zil çaldıysa `null`. Yukarı yuvarlar: 0 yalnız zil çalınca görünür. */
export function countdownParts(at: number, now: number): CountdownParts | null {
  const total = Math.ceil((at - now) / 1000);
  if (total <= 0) return null;
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}
