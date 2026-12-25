import assert from "node:assert/strict";
import test from "node:test";
import { getMarketStatus, quoteBasis } from "../lib/market-hours";
import { lastTradeOf } from "../lib/last-trade";
import { sessionReadings } from "../lib/price-alerts";
import { getSnapshots } from "../lib/providers/alpaca";
import type { Quote } from "../lib/providers/types";

/* 24 Aralık 2026 (yarım gün, 13:00 ET), Alpaca'dan ölçülen NVDA. */
const HALF_DAY = [{ date: "2026-12-24", nameTr: "", nameEn: "", earlyCloseEt: "13:00" }];
const snap = (trade: number, t: string, c?: string[]) => ({
  latestTrade: { p: trade, t, c },
  dailyBar: { o: 141, h: 142.2, l: 140.5, c: 141.83, v: 1000, t: "2026-12-24T05:00:00Z" },
  prevDailyBar: { o: 140, h: 141.5, l: 139, c: 140.81, v: 1000, t: "2026-12-23T05:00:00Z" },
});

async function read(trade: number, t: string, nowIso: string, c?: string[]): Promise<Quote> {
  const realFetch = globalThis.fetch;
  const realNow = Date.now;
  process.env.ALPACA_API_KEY_ID ||= "x";
  process.env.ALPACA_API_SECRET_KEY ||= "x";
  globalThis.fetch = (async () => Response.json({ NVDA: snap(trade, t, c) })) as typeof fetch;
  Date.now = () => Date.parse(nowIso);
  try {
    const result = await getSnapshots(["NVDA"], 0, { fresh: true, status: getMarketStatus(new Date(nowIso), HALF_DAY) });
    assert.ok(result.ok);
    return result.data.NVDA;
  } finally {
    globalThis.fetch = realFetch;
    Date.now = realNow;
  }
}

test("kapanış sonrası işlem günün sonucunu değiştirmez", async () => {
  const now = "2026-12-24T20:30:00Z"; // 15:30 ET, yarım günde kapanış sonrası
  const quote = await read(140.86, "2026-12-24T20:10:00Z", now);
  assert.equal(quote.price, 141.83);
  assert.equal(quote.changePct!.toFixed(2), "0.72");
  assert.equal(quote.after!.price, 140.86);
  assert.equal(quote.after!.changePct.toFixed(2), "-0.68");
  assert.equal(quoteBasis(quote, getMarketStatus(new Date(now), HALF_DAY)), "session");
});

test("seans içinde ayrı alan yok, fiyat son işlem", async () => {
  const quote = await read(141.2, "2026-12-24T16:00:00Z", "2026-12-24T16:15:00Z");
  assert.equal(quote.price, 141.2);
  assert.equal(quote.after, undefined);
});

test("alarm kapanış sonrası toplam harekete bakar", async () => {
  const now = "2026-12-24T20:30:00Z";
  const quote = await read(130, "2026-12-24T20:10:00Z", now);
  const { prices, changes } = sessionReadings({ NVDA: quote }, getMarketStatus(new Date(now), HALF_DAY));
  assert.equal(prices.NVDA, 130);
  assert.equal(changes.NVDA!.toFixed(2), "-7.68");
  assert.equal(lastTradeOf(quote).after, undefined);
});

test("resmî kapanış bildirimi kapanış sonrası işlem sayılmaz (SPY, M kodu)", async () => {
  const quote = await read(141.83, "2026-12-24T22:00:00.203Z", "2026-12-24T22:20:00Z", [" ", "M"]);
  assert.equal(quote.price, 141.83);
  assert.equal(quote.after, undefined);
});

test("yarım günün akşam işlemi pazartesi ön seansında da kapanışı ezmez", async () => {
  const quote = await read(140.86, "2026-12-24T19:00:00Z", "2026-12-28T10:00:00Z");
  assert.equal(quote.price, 141.83);
  assert.equal(quote.after!.price, 140.86);
});
