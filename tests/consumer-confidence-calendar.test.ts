import test from "node:test";
import assert from "node:assert/strict";
import {
  consumerConfidenceDate,
  consumerConfidenceEvents,
  consumerSentimentEvents,
  rollingEventSeeds,
} from "../db/seed/economic-events";

test("Conference Board: ayın son salısı", () => {
  assert.equal(consumerConfidenceDate(2027, 1), "2027-01-26");
  assert.equal(consumerConfidenceDate(2027, 3), "2027-03-30");
  assert.equal(consumerConfidenceDate(2027, 11), "2027-11-30");
});

test("Conference Board: aralıkta sondan bir önceki salı", () => {
  assert.equal(consumerConfidenceDate(2025, 12), "2025-12-23");
  assert.equal(consumerConfidenceDate(2026, 12), "2026-12-22");
});

test("Conference Board: geçmiş gün üretilmez, 10:00 ET", () => {
  const events = consumerConfidenceEvents("2026-12-24", 12);
  assert.equal(events[0].eventDate, "2027-01-26");
  assert.ok(events.every((e) => e.eventTimeEt === "10:00" && e.source === "cb-rule"));
  assert.equal(new Set(events.map((e) => e.slug)).size, events.length);
});

test("Michigan: ilan edilmiş liste, öncü ve kesin", () => {
  const events = consumerSentimentEvents("2026-12-24");
  assert.equal(events.length, 24);
  assert.equal(events[0].eventDate, "2027-01-08");
  assert.match(events[0].titleTr, /Öncü/);
  assert.match(events[1].titleTr, /Kesin/);
  assert.equal(consumerSentimentEvents("2027-12-18").length, 0);
});

test("kurallı seriler tek listede, slug çakışmasız", () => {
  const rows = rollingEventSeeds("2026-12-24");
  assert.equal(new Set(rows.map((r) => r.slug)).size, rows.length);
  assert.ok(rows.some((r) => r.source === "dol-rule"));
});
