import type { Quote } from "../lib/providers/types";
import { getMarketStatus } from "../lib/market-hours";
import assert from "node:assert/strict";
import test from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  capFromUsdInputs, currentProfileDate, directoryValuations, matchesProfileTicker, proveUnits,
  profileUnits, sessionPrice, usdMarketCapInputs,
} from "../lib/market-cap";
import { ordinarySharesPerAds } from "../lib/listing";
import { storedUsdCap } from "../lib/market-cap-sql";

// Adet ve fiyatlar hesabın yönünü sınayan küçük, yapay değerlerdir.
const local = { name: "Company", marketCap: 900_000, shareOutstanding: 5_000 };
const tsm = { ...local, symbol: "TSM", country: "TW", currency: "TWD" };
const skhy = { ...local, symbol: "SKHY", country: "KR", currency: "KRW" };
const us = { ...local, symbol: "TEST", country: "US", currency: "USD" };

test("TSM ve SKHY aynı adetteki adi payı ters yönde ADS adedine çevirir", () => {
  assert.equal(ordinarySharesPerAds("tsm"), 5);
  assert.equal(ordinarySharesPerAds("SKHY"), 0.1);
  assert.equal(ordinarySharesPerAds("TEST"), null);
  // Saklı değer artık dolar (24 Aralık 2026); burada yalnız adet sınanıyor.
  const tw = usdMarketCapInputs({ ...tsm, marketCap: null });
  const kr = usdMarketCapInputs({ ...skhy, marketCap: null });
  assert.equal(tw.shareOutstanding, 1_000);
  assert.equal(kr.shareOutstanding, 50_000);
  assert.equal(capFromUsdInputs(tw, 20), 20_000);
  assert.equal(capFromUsdInputs(kr, 20), 1_000_000);
  assert.equal(capFromUsdInputs(tw, null), null)
  assert.equal(capFromUsdInputs(usdMarketCapInputs(tsm), null), tsm.marketCap);
  assert.equal(capFromUsdInputs(kr, 0), null);
});

test("eski tohumun USD varsayımı, yanlış ülke ve bilinmeyen ADS oranı kaynak değildir", () => {
  for (const profile of [
    { ...tsm, currency: "USD" }, { ...skhy, country: null, currency: "USD" },
    { ...tsm, country: "US" }, { ...skhy, country: "US", currency: "USD" },
    { ...us, country: null },
    { ...us, name: "Example ADR" }, { ...us, name: "Example (ADS)" },
    { ...us, currency: null }, { ...us, currency: "JPY" },
  ]) {
    const inputs = usdMarketCapInputs(profile);
    assert.equal(inputs.marketCap, null);
    assert.equal(inputs.shareOutstanding, null);
    assert.equal(capFromUsdInputs(inputs, 20), null);
  }
});

test("birimi belgesiz yabancı şirkette adet ancak saklı dolar değeriyle uyuşursa kullanılır", () => {
  // Linde: 459,08 milyon adi pay ABD'de doğrudan işlem görüyor.
  const lin = usdMarketCapInputs({ symbol: "LIN", name: "Linde PLC", country: "GB", currency: "USD", marketCap: 230.7e9, shareOutstanding: 459.08e6 });
  assert.equal(capFromUsdInputs(lin, 500), 459.08e6 * 500);
  // UP Fintech: bir ADS on beş adi pay; adet fiyatla çarpılınca on beş kat şişer.
  const tigr = usdMarketCapInputs({ symbol: "TIGR", name: "UP Fintech", country: "SG", currency: "USD", marketCap: 806.9e6, shareOutstanding: 2683.89e6 });
  assert.equal(capFromUsdInputs(tigr, 4.5), 806.9e6);
  assert.equal(proveUnits(tigr, 4.5).shareOutstanding, null);
  assert.equal(proveUnits(tigr, null).shareOutstanding, null);
});

test("belgeli eşleme piyasa değerini bağımsız kaynağın yüzde yedisi içinde bulur (24 Aralık 2026)", () => {
  const now = Date.parse("2026-12-24T18:00:00Z");
  const cases: [string, string, string, number, number, number][] = [
    ["TSM", "TW", "TWD", 25932.36e6, 348.11, 1.805e12], ["ASML", "NL", "EUR", 388.15e6, 1344.54, 518e9],
    ["SHEL", "GB", "USD", 5630.93e6, 98.05, 275e9], ["NVO", "DK", "DKK", 3390.13e6, 39.61, 174e9],
    ["SAP", "DE", "EUR", 1228.5e6, 205.03, 237e9], ["BABA", "HK", "CNY", 19063.63e6, 85.29, 212e9],
    ["TM", "JP", "JPY", 14594.99e6, 221.43, 260e9], ["BIDU", "CN", "CNY", 2210.78e6, 63.41, 21.5e9],
    ["SE", "SG", "USD", 566.96e6, 76.81, 47e9], ["BRK.B", "US", "USD", 1.42e6, 587.84, 1.249e12],
    ["GOOG", "US", "USD", 12294e6, 289.2, 3.555e12], ["HSBC", "GB", "USD", 17102.48e6, 78.41, 268e9],
  ];
  for (const [symbol, country, currency, shareOutstanding, price, expected] of cases) {
    const cap = capFromUsdInputs(usdMarketCapInputs({ symbol, name: symbol, country, currency, shareOutstanding, marketCap: null }, now), price)!;
    assert.ok(Math.abs(cap / expected - 1) < 0.07, `${symbol}: ${cap}`);
  }
});

test("ABD adi payında canlı hesap, doğrulanmış dolar yedeği ve sınıf denetimi korunur", () => {
  const inputs = usdMarketCapInputs(us);
  assert.equal(capFromUsdInputs(inputs, 160), 800_000);
  assert.equal(capFromUsdInputs(inputs, null), us.marketCap);
  assert.equal(capFromUsdInputs(inputs, 1), us.marketCap);
  assert.equal(capFromUsdInputs({ marketCap: NaN, shareOutstanding: -5 }, 1), null);
  assert.equal(profileUnits(2.5), 2_500_000);
  for (const bad of [0, -1, "1", NaN, Infinity, Number.MAX_VALUE, undefined]) assert.equal(profileUnits(bad), null);
});

test("profil yalnız istenen kod veya bilinen pay sınıfı ile eşleşir", () => {
  assert.ok(matchesProfileTicker("BRK-B", "BRK.B"));
  assert.ok(matchesProfileTicker("SKHY", "SKHY"));
  // 24 Aralık 2026: ana kotasyon ve öteki sınıf belgeli eşlemeyle kabul edilir;
  // eskiden reddedildikleri için TSM, GOOG ve BRK.B'nin profili donmuştu.
  assert.ok(matchesProfileTicker("TSM", "2330.TW"));
  assert.ok(matchesProfileTicker("BRK.B", "BRK.A"));
  assert.ok(matchesProfileTicker("NVO", "NOVO B.CO"));
  assert.equal(matchesProfileTicker("TSM", "000660.KS"), false);
  assert.equal(matchesProfileTicker("AAPL", "BRK.A"), false);
  assert.equal(matchesProfileTicker("TSM", undefined), false);
});

test("geçersiz, gelecek ve iki turu aşmış profil zamanı reddedilir", () => {
  const now = Date.parse("2026-12-10T15:00:00Z");
  assert.ok(currentProfileDate(new Date(now), now));
  assert.ok(currentProfileDate("2026-11-12T15:00:00Z", now));
  assert.equal(currentProfileDate("2026-10-01T15:00:00Z", now), false);
  assert.equal(currentProfileDate("2026-12-11T15:00:00Z", now), false);
  assert.equal(currentProfileDate("invalid", now), false);
});

test("sıralama sorgusu yabancı satırı ancak dolar çevirisinden sonra yazıldıysa alır", () => {
  const { sql, params } = new PgDialect().sqlToQuery(storedUsdCap);
  assert.match(sql, /currency.*USD/);
  assert.match(sql, /country.*US/);
  assert.ok(params.includes("2026-12-13T00:00:00Z"));
});

test("Seans fiyatı için paket, işlem günü ve pozitif değer birlikte geçerli olmalı", () => {
  const status = getMarketStatus(new Date("2024-10-01T17:00:00Z"));
  const q: Quote = { symbol: "TEST", price: 102, tradedAt: new Date("2024-10-01T16:45:00Z"), prevClose: 100, change: 2, changePct: 2, open: 101, high: 103, low: 100, volume: 12345 };
  assert.equal(sessionPrice(q, status), 102);
  assert.equal(sessionPrice(q, status, true), null);
  assert.equal(sessionPrice({ ...q, tradedAt: new Date("2024-09-30T19:59:00Z") }, status), null);
  assert.equal(sessionPrice({ ...q, tradedAt: null }, status), null);
  assert.equal(sessionPrice({ ...q, price: -5 }, status), null);
  assert.equal(sessionPrice({ ...q, price: Infinity }, status), null);
});

test("dizin için tek seans değeri sıralamayı değiştirir, taban kaydı ve kaynağı belirsiz satır korunur", () => {
  const status = getMarketStatus(new Date("2024-10-01T17:00:00Z"));
  const q: Quote = { symbol: "TSM", price: 20, tradedAt: new Date("2024-10-01T16:45:00Z"), prevClose: 18, change: 2, changePct: 11.11, open: 19, high: 21, low: 18, volume: 12345 };
  const rows = [
    { ...usdMarketCapInputs(tsm), symbol: "TSM", marketCap: 50_000, storedMarketCap: null },
    { ...usdMarketCapInputs(us), symbol: "TEST", marketCap: 30_000, storedMarketCap: 30_000 },
  ];
  const current = directoryValuations(rows, { TSM: q }, status, false);
  assert.deepEqual(current.map(r => r.marketCap), [20_000, 30_000]);
  assert.equal(rows[0].marketCap, 50_000);
  assert.deepEqual(directoryValuations(rows, { TSM: q }, status, true), rows);
  assert.deepEqual(directoryValuations(rows, { TEST: q }, status, false), rows);
  assert.deepEqual(directoryValuations(rows, { TSM: { ...q, tradedAt: null } }, status, false), rows);
});
