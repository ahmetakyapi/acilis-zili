import { test } from "node:test";
import assert from "node:assert/strict";
import { compareIndexMoves, indexMove, indexSessionPoints, indexTickerItem } from "../components/markets/index-series";
import type { IndexQuote } from "../components/today/index-feed";

const domain = [100, 200] as const;
const bars = [95, 100, 130, 145, 180].map((time) => ({ time, value: time + 1 }));

test("Endeks kartları aynı saniyedeki barın yerine kotasyonu koyar, daha ilerisini çizmez", () => {
  const trade = new Date(145_890);
  const expected = [bars[1], bars[2], { time: 145, value: 149 }];
  assert.deepEqual(indexSessionPoints(bars, 149, trade, domain), expected);
  assert.deepEqual(indexSessionPoints(bars, 149, trade.toISOString(), domain), expected);
  assert.equal(bars[3].value, 146);
  assert.deepEqual(indexSessionPoints([], 149, trade, domain), [{ time: 145, value: 149 }]);
});

test("Seans dışındaki ya da bilinmeyen işlem eğri üretmez", () => {
  for (const trade of [null, "hata", new Date(99_999), new Date(201_000)]) {
    assert.deepEqual(indexSessionPoints(bars, 149, trade, domain), []);
  }
});

const quote: IndexQuote = {
  price: 100, changePct: 0, prevClose: 100, basis: "session", tradedAt: new Date(180_000).toISOString(),
};

test("Alt şerit ve karşılaştırma bayat değişimi saklar, gerçek sıfırı korur", () => {
  const symbols = ["SPY", "QQQ"];
  const quotes = { SPY: quote, QQQ: { ...quote, price: 101, changePct: 1 } };
  assert.equal(indexMove(quote, false), 0);
  assert.equal(indexMove(quote, true), null);
  assert.equal(indexMove({ ...quote, basis: "lastClose" }, false), null);
  assert.deepEqual(compareIndexMoves(symbols, quotes, false)?.map((row) => row.symbol), ["QQQ", "SPY"]);
  assert.equal(compareIndexMoves(symbols, quotes, true), null);
  assert.equal(compareIndexMoves(symbols, { SPY: quote }, false), null);
  assert.equal(compareIndexMoves(symbols, { SPY: quote, QQQ: { ...quote, changePct: null } }, false), null);
  assert.equal(compareIndexMoves(symbols, { SPY: quote, QQQ: { ...quote, basis: "pre-market" } }, false), null);
});

test("yeni pakette kaybolan fonun fiyat ve yüzde alanları birlikte temizlenir", () => {
  const missing = indexTickerItem(undefined, false, "tr");
  assert.equal(missing.changePct, null);
  assert.equal(missing.change, "");
  assert.deepEqual(indexTickerItem(quote, true, "tr"), missing);
  assert.deepEqual(indexTickerItem({ ...quote, price: NaN }, false, "tr"), missing);
  assert.equal(indexTickerItem(quote, false, "en").change, "0.00%");
});
