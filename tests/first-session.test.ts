import test from "node:test";
import assert from "node:assert/strict";
import { completedCloses, storyReaction } from "../lib/earnings-story";
import { getMarketStatus } from "../lib/market-hours";

const closes = [
  { date: "2026-12-16", close: 100 },
  { date: "2026-12-17", close: 110 },
  { date: "2026-12-18", close: 99 },
];
const at = (iso: string) => completedCloses(closes, getMarketStatus(new Date(iso), []));

test("ilk seans: açılış öncesi raporda o gün, kapanış sonrasında ertesi gün", () => {
  const done = at("2026-12-18T22:00:00Z");
  assert.equal(storyReaction({ date: "2026-12-17", timing: "bmo" }, [], done)?.movePct.toFixed(2), "10.00");
  assert.equal(storyReaction({ date: "2026-12-17", timing: "amc" }, [], done)?.movePct.toFixed(2), "-10.00");
});

test("seans ortasında çekilmiş paketin son barı kapanış sayılmaz", () => {
  const midSession = at("2026-12-18T17:00:00Z");
  assert.equal(storyReaction({ date: "2026-12-17", timing: "amc" }, [], midSession), null);
});
