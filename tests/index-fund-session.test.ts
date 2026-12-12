import test from "node:test";
import assert from "node:assert/strict";
import { fundSessionLabels } from "../components/markets/fund-session";
import { indexMovers } from "../components/markets/index-movers";
import { getMarketStatus, marketPhase } from "../lib/market-hours";
import tr from "../lib/i18n/dictionaries/tr";
import en from "../lib/i18n/dictionaries/en";

const at = (iso: string) => getMarketStatus(new Date(iso));
const sundayNight = at("2026-12-07T02:30:00Z");
const mondayPause = at("2026-12-08T01:30:00Z");

test("Pazar gecesi fon fiyatı ve akşam işlemi Cuma gününü, yeni işlem günü Pazartesiyi gösterir", () => {
  assert.equal(marketPhase(sundayNight).kind, "overnight");
  assert.equal(marketPhase(sundayNight).day, "2026-12-07");
  for (const status of [sundayNight, at("2026-12-07T08:59:00Z")]) {
    const labels = fundSessionLabels(status, "tr", tr);
    assert.equal(labels.session, `4 Ara ·\u00a0${tr.companyCard.sessionClose}`);
    assert.equal(labels["after-hours"], `4 Ara ·\u00a0${tr.market.afterHours}`);
    assert.equal(labels.lastPrice, `4 Ara ·\u00a0${tr.market.lastPrice}`);
    assert.equal(labels.lastClose, tr.market.lastClose);
  }
});

test("Ara ve gece aynı fiyat gününe aittir, ön seans başladığında gün etiketi kalkar", () => {
  assert.equal(marketPhase(mondayPause).kind, "pause");
  const pause = fundSessionLabels(mondayPause, "en", en);
  assert.equal(pause["after-hours"], `Dec 7 ·\u00a0${en.market.afterHours}`);
  assert.deepEqual(pause, fundSessionLabels(at("2026-12-08T06:00:00Z"), "en", en));
  const morning = fundSessionLabels(at("2026-12-08T09:00:00Z"), "en", en);
  assert.equal(morning["pre-market"], en.market.preMarket);
  assert.equal(fundSessionLabels(at("2026-12-08T15:00:00Z"), "en", en).session, null);
});

const friday = "2026-12-04T20:00:00Z";
const thursday = "2026-12-03T20:00:00Z";
const quote = (changePct: number | null, time: string | null = friday) => ({
  quote: { changePct, tradedAt: time ? new Date(time) : null },
});

test("Gece endeks sıralaması bir işlem günüyle sınırlı kalır, sıfır ve eksik bilgi ayrılır", () => {
  const rows = [quote(-1), quote(0), quote(3), quote(2), quote(50, thursday), quote(-90, null), quote(null)];
  const result = indexMovers(rows, sundayNight);
  assert.equal(result.day, "2026-12-04");
  assert.deepEqual(result.sameDay, [true, true, true, true, false, false, true]);
  assert.deepEqual(result.gainers, [rows[2], rows[3]]);
  assert.deepEqual(result.losers, [rows[0]]);
  assert.equal(result.flat, 1);
  assert.equal(result.withChange.length, 4);
});

test("Ön seansın ilk dakikalarında önceki kapanışlar aynı günden seçilir", () => {
  const pre = at("2026-12-07T09:05:00Z");
  const old = [quote(0), quote(2), quote(3), quote(-100, thursday), quote(-50, null)];
  const result = indexMovers(old, pre);
  assert.equal(result.day, "2026-12-04");
  assert.equal(result.moves?.basis, "lastClose");
  assert.deepEqual(result.losers, []);
  const mixed = indexMovers([...old, quote(1, "2026-12-07T09:02:00Z")], pre);
  assert.equal(mixed.moves, null);
  assert.deepEqual(mixed.withChange, []);
  assert.deepEqual(mixed.sameDay, [false, false, false, false, false, true]);
});
