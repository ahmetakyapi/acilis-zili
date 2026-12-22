import test from "node:test";
import assert from "node:assert/strict";
import { flowRowTime, nextFlowPreview, previewIsTomorrow, previewLayout } from "../components/today/flow/row-time";
import { displayOffsets, zoneTag } from "../lib/session-clock";
import type { DayFlowSnapshot, FlowEvent } from "../lib/day-flow";

function day(dateEt: string, locale: "tr" | "en" = "tr"): DayFlowSnapshot {
  return {
    dateEt, today: "2026-12-13", asOf: "2026-12-13T20:30:00Z", events: [], initialNowMinutes: 930,
    tradingDay: true, closeMinutes: 960, offsets: displayOffsets(dateEt, locale), tags: zoneTag(locale),
    pollAfterMs: 30_000, sourceDelayed: false, hiddenEarnings: 0, prevDate: null, nextDate: "2026-12-14",
  };
}

test("önizleme yaklaşık saati ve ertesi gün tarihini korur, EN'de New York saati önde", () => {
  const release = { timeEt: "16:00", approx: true };
  assert.deepEqual(flowRowTime(release, day("2026-12-14"), "tr"), {
    primary: "15 Ara · ~00:00 TR", secondary: "~16:00 NY",
  });
  assert.deepEqual(flowRowTime(release, day("2026-12-31", "en"), "en"), {
    primary: "~16:00 NY", secondary: "Jan 1 · ~00:00 TR",
  });
});

test("yaz kapanışında tarih aynı, saati bilinmeyen olayda saat üretilmez", () => {
  const july = day("2026-07-06");
  assert.deepEqual(flowRowTime({ timeEt: "16:00" }, july, "tr"), {
    primary: "23:00 TR", secondary: "16:00 NY",
  });
  assert.equal(flowRowTime({ timeEt: null }, july, "tr"), null);
});

test("yalnız boş günün sıradaki dolu işlem günü önizlenebilir", () => {
  const event: FlowEvent = {
    id: "e", timeEt: "08:30", scheduledAt: null, title: "Release", kind: "event", importance: "high",
    status: "scheduled", href: "/takvim", source: "FRED", updatedAt: "2026-12-13T20:30:00Z",
  };
  const sunday = day("2026-12-13");
  const monday = { ...day("2026-12-14"), events: [event] };
  assert.equal(nextFlowPreview(sunday, monday), monday);
  assert.equal(nextFlowPreview({ ...sunday, hiddenEarnings: 1 }, monday), monday);
  assert.equal(nextFlowPreview({ ...sunday, events: [event] }, monday), null);
  assert.equal(nextFlowPreview(sunday, day("2026-12-14")), null);
  assert.equal(nextFlowPreview(sunday, { ...monday, dateEt: "2026-12-15" }), null);
  assert.equal(nextFlowPreview(day("2026-12-14"), monday), null);
});

test("önizleme yalnız takvimde ertesi günse Yarın olur", () => {
  assert.equal(previewIsTomorrow("2026-12-22", "2026-12-23"), true);
  // Cuma → pazartesi ve yıl dönümü tatili araya girerse "Sıradaki İşlem Günü".
  assert.equal(previewIsTomorrow("2026-12-18", "2026-12-21"), false);
  assert.equal(previewIsTomorrow("2026-12-31", "2027-01-01"), true);
  assert.equal(previewIsTomorrow("2026-12-31", "2027-01-04"), false);
});

test("seyrek önizleme bugünle yan yana, kalabalık gün eksenle alt alta", () => {
  assert.equal(previewLayout(1, 3), "split");
  assert.equal(previewLayout(3, 3), "split");
  assert.equal(previewLayout(4, 3), "stacked");
  assert.equal(previewLayout(12, 3), "stacked");
});
