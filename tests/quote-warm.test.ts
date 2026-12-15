import assert from "node:assert/strict";
import test from "node:test";
import {
  CANDLE_RETENTION_DAYS,
  WARM_CLOSED_GAP_MS,
  WARM_EXTENDED_GAP_MS,
  WARM_REGULAR_GAP_MS,
  candleCutoff,
  dbQuotePack,
  pickWarmSymbols,
  warmDue,
  type CachedQuoteRow,
} from "../lib/quote-warm";
import { SymbolMemo } from "../lib/providers/symbol-memo";

/* Fiyat ısıtma ve veritabanı katmanı (lib/quote-warm.ts). */

const NOW = Date.UTC(2026, 11, 15, 16, 0, 0);

test("ısıtma sıklığı seansa göre: normal 15 sn, uzatılmış dakika, kapalı 15 dk", () => {
  assert.equal(warmDue("regular", null, NOW), true);
  assert.equal(warmDue("regular", NOW - WARM_REGULAR_GAP_MS + 1, NOW), false);
  assert.equal(warmDue("regular", NOW - 14_000, NOW), true);
  assert.equal(warmDue("pre-market", NOW - 14_000, NOW), false);
  assert.equal(warmDue("after-hours", NOW - WARM_EXTENDED_GAP_MS, NOW), true);
  assert.equal(warmDue("closed", NOW - 60_000, NOW), false);
  assert.equal(warmDue("closed", NOW - WARM_CLOSED_GAP_MS, NOW), true);
  // Saat geri giderse (gelecekteki damga) beklemeye takılmaz.
  assert.equal(warmDue("closed", NOW + 5_000, NOW), true);
  // Kotasyon ömrünün altında: iş ömür dolmadan yeniler.
  assert.ok(WARM_REGULAR_GAP_MS < 15_000 && WARM_EXTENDED_GAP_MS < 60_000 && WARM_CLOSED_GAP_MS < 900_000);
});

function row(symbol: string, over: Partial<CachedQuoteRow> = {}): CachedQuoteRow {
  return {
    symbol, price: 100, change: 1, changePct: 1, open: 99, high: 101, low: 98, prevClose: 99, volume: 1000,
    tradedAt: new Date(NOW - 20_000), source: "alpaca", updatedAt: new Date(NOW - 5_000), ...over,
  };
}

test("veritabanı paketi: hepsi taze ise döner, damga en eski yazım", () => {
  const pack = dbQuotePack([row("NVDA"), row("MU", { updatedAt: new Date(NOW - 9_000) })], ["NVDA", "MU"], NOW, 15_000);
  assert.ok(pack);
  assert.equal(Object.keys(pack.quotes).length, 2);
  assert.equal(pack.oldest.getTime(), NOW - 9_000);
  assert.equal(pack.live, 0);
});

test("veritabanı paketi: tek eksik, bayat ya da bozuk satır bütün paketi düşürür", () => {
  assert.equal(dbQuotePack([row("NVDA")], ["NVDA", "MU"], NOW, 15_000), null);
  assert.equal(dbQuotePack([row("NVDA"), row("MU", { updatedAt: new Date(NOW - 16_000) })], ["NVDA", "MU"], NOW, 15_000), null);
  assert.equal(dbQuotePack([row("NVDA", { price: 0 })], ["NVDA"], NOW, 15_000), null);
  assert.equal(dbQuotePack([row("NVDA", { tradedAt: null })], ["NVDA"], NOW, 15_000), null);
  assert.equal(dbQuotePack([row("NVDA", { tradedAt: new Date(NOW + 60_000) })], ["NVDA"], NOW, 15_000), null);
  assert.equal(dbQuotePack([row("NVDA", { updatedAt: new Date(NOW + 60_000) })], ["NVDA"], NOW, 15_000), null);
  assert.equal(dbQuotePack([], [], NOW, 15_000), null);
});

test("veritabanı paketi: gerçek zamanlı satır IEX işaretini geri alır", () => {
  const pack = dbQuotePack([row("NVDA", { source: "alpaca-live" }), row("MU")], ["NVDA", "MU"], NOW, 15_000);
  assert.ok(pack);
  assert.equal(pack.quotes.NVDA.realtime, true);
  assert.equal(pack.quotes.MU.realtime, undefined);
  assert.equal(pack.live, 1);
});

test("grafik barı saklama sınırı 30 gün", () => {
  assert.equal(CANDLE_RETENTION_DAYS, 30);
  assert.equal(candleCutoff(new Date(NOW)).getTime(), NOW - 30 * 86_400_000);
});

test("bellek kapsama sorusu istek atmaz, taze ve uçuştakini sayar", async () => {
  const clock = 1_000_000;
  const memo = new SymbolMemo<number, string>();
  let calls = 0;
  assert.equal(memo.covers(["A"], 15_000, clock), false);
  await memo.get(["A", "B"], 15_000, async (missing) => {
    calls += 1;
    return { ok: true, data: Object.fromEntries(missing.map((s) => [s, 1])), at: clock };
  }, { now: () => clock });
  assert.equal(memo.covers(["A", "B"], 15_000, clock + 14_000), true);
  assert.equal(memo.covers(["A", "C"], 15_000, clock + 1_000), false);
  assert.equal(memo.covers(["A"], 15_000, clock + 15_000), false);
  assert.equal(calls, 1);
});

test("çekirdek evren: önce endeks fonları, sonra dolar hacmi; sınırı aşmaz", () => {
  const rows = [
    { symbol: "TINY", isIndexProxy: false, volume: 1_000, cachedPrice: 2 },
    { symbol: "NVDA", isIndexProxy: false, volume: 200_000_000, cachedPrice: 180 },
    { symbol: "SPY", isIndexProxy: true, volume: 1, cachedPrice: 1 },
    { symbol: "NOQ", isIndexProxy: null, volume: null, cachedPrice: null },
    { symbol: "MU", isIndexProxy: false, volume: 30_000_000, cachedPrice: 250 },
  ];
  assert.deepEqual(pickWarmSymbols(rows, 3), ["SPY", "NVDA", "MU"]);
  assert.deepEqual(pickWarmSymbols(rows).at(-1), "NOQ");
  assert.equal(pickWarmSymbols(Array.from({ length: 2100 }, (_, i) => ({ symbol: `S${i}`, isIndexProxy: false, volume: i, cachedPrice: 1 }))).length, 800);
});
