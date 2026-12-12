import type { Quote } from "../lib/providers/types";
import { getMarketStatus } from "../lib/market-hours";
import assert from "node:assert/strict";
import test from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  capFromUsdInputs, currentProfileDate, directoryValuations, matchesProfileTicker, ordinarySharesPerAds,
  profileUnits, sessionPrice, usdMarketCapInputs,
} from "../lib/market-cap";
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
  const tw = usdMarketCapInputs(tsm);
  const kr = usdMarketCapInputs(skhy);
  assert.equal(tw.shareOutstanding, 1_000);
  assert.equal(kr.shareOutstanding, 50_000);
  assert.equal(capFromUsdInputs(tw, 20), 20_000);
  assert.equal(capFromUsdInputs(kr, 20), 1_000_000);
  assert.equal(capFromUsdInputs(tw, null), null);
  assert.equal(capFromUsdInputs(kr, 0), null);
});

test("eski tohumun USD varsayımı, yanlış ülke ve bilinmeyen ADS oranı kaynak değildir", () => {
  for (const profile of [
    { ...tsm, currency: "USD" }, { ...skhy, country: null, currency: "USD" },
    { ...tsm, country: "US" }, { ...skhy, country: "US", currency: "USD" },
    { ...tsm, shareOutstanding: null }, { ...us, country: null },
    { ...us, country: "GB" }, { ...us, name: "Example ADR" }, { ...us, name: "Example (ADS)" },
    { ...us, currency: null }, { ...us, currency: "JPY" }, { ...tsm, symbol: "UNKNOWN" },
  ]) {
    const inputs = usdMarketCapInputs(profile);
    assert.equal(inputs.marketCap, null);
    assert.equal(inputs.shareOutstanding, null);
    assert.equal(capFromUsdInputs(inputs, 20), null);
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
  assert.equal(matchesProfileTicker("TSM", "2330.TW"), false);
  assert.equal(matchesProfileTicker("SKHY", "000660.KS"), false);
  assert.equal(matchesProfileTicker("BRK.B", "BRK.A"), false);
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

test("sıralama sorgusu da yerel tutarları ve bilinen ADS kodlarını dışarıda tutar", () => {
  const { sql, params } = new PgDialect().sqlToQuery(storedUsdCap);
  assert.match(sql, /currency.*USD/);
  assert.match(sql, /country.*US/);
  assert.ok(params.includes("TSM"));
  assert.ok(params.includes("SKHY"));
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
