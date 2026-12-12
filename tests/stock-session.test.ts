import assert from "node:assert/strict";
import test from "node:test";
import tr from "../lib/i18n/dictionaries/tr";
import en from "../lib/i18n/dictionaries/en";
import { getMarketStatus } from "../lib/market-hours";
import { chartReference, datedPrice, feedNotice } from "../components/stock/quote-session";
import { chartReturnPct } from "../components/stock/chart-reading";
import { watchReading } from "../components/watchlist/session";

const at = (iso: string) => getMarketStatus(new Date(iso));
const friday = { tradedAt: new Date("2026-12-11T20:59:00Z"), prevClose: 100, changePct: 2 };

test("Pazar gecesi fiyat tarihi cuma, yeni bir gece getirisi veya çizgisi yok", () => {
  const status = at("2026-12-14T02:15:00Z");
  assert.equal(status.overnightOpen, true);
  assert.equal(feedNotice(status, "tr", tr), tr.market.overnightNoFeed);
  assert.equal(feedNotice(status, "en", en), en.market.overnightNoFeed);
  assert.match(datedPrice(friday, status, "tr", tr.market.lastPrice), /11/);
  assert.equal(chartReference(friday, "2026-12-11", status), 100);
  assert.equal(chartReference(friday, "2026-12-14", status), null);
  const raw = { ...friday, tradedAt: new Date("2026-12-14T02:10:00Z") };
  assert.equal(watchReading(raw, [], status, false).changePct, null);
});

test("normal pazartesi akşamı bir saatlik ara belirtilir, cuma gecesi ara yoktur", () => {
  assert.equal(feedNotice(at("2026-12-12T01:30:00Z"), "tr", tr), null);
  const pause = at("2026-12-15T01:30:00Z");
  assert.match(feedNotice(pause, "tr", tr)!, /05:00/);
  assert.match(feedNotice(pause, "en", en)!, /21:00/);
  const night = at("2026-12-15T02:30:00Z");
  const outside = { ...friday, tradedAt: new Date("2026-12-15T02:20:00Z") };
  assert.equal(chartReference(outside, night.sessionDate, night), null);
  assert.equal(watchReading(outside, [], night, false).changePct, null);
});

test("04.00 ET'den sonra önceki güne ait işlem yeni grafiğe taban olamaz", () => {
  const status = at("2026-12-14T09:15:00Z");
  const monday = { ...friday, tradedAt: new Date("2026-12-14T09:05:00Z") };
  assert.equal(feedNotice(status, "tr", tr), null);
  assert.match(datedPrice(friday, status, "en", en.market.lastPrice), /11/);
  assert.equal(datedPrice(monday, status, "tr", tr.market.lastPrice), tr.market.lastPrice);
  assert.equal(chartReference(friday, status.sessionDate, status), null);
  assert.equal(chartReference(monday, status.sessionDate, status), 100);
  assert.equal(chartReference({ ...monday, tradedAt: null }, status.sessionDate, status), null);
});


test("önceki kapanış eksikse gece boşluğu için getiri üretilmez", () => {
  assert.equal(chartReturnPct(105, null), null);
  assert.equal(chartReturnPct(105, 0), null);
  assert.equal(chartReturnPct(105, 100), 5);
  assert.equal(chartReturnPct(100, 100), 0);
});
