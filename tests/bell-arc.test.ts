import assert from "node:assert/strict";
import { test } from "node:test";
import { arcShare, bellSpan } from "../components/today/bell-arc";
import { getMarketStatus, type MarketHoliday } from "../lib/market-hours";

/* Zil yayının uçları (components/today/bell-arc.ts). Kasım: ET = UTC−5. */
const span = (iso: string, holidays: MarketHoliday[] = []) => bellSpan(getMarketStatus(new Date(iso), holidays), holidays);
const sec = (iso: string) => Date.parse(iso) / 1000;

test("seans içi: bugünün açılışından kapanışına", () => {
  assert.deepEqual(span("2026-11-13T18:00:00Z"), { from: sec("2026-11-13T14:30:00Z"), to: sec("2026-11-13T21:00:00Z") });
});
test("ön seans: dünün kapanışından bugünün açılışına", () => {
  assert.deepEqual(span("2026-11-13T13:00:00Z"), { from: sec("2026-11-12T21:00:00Z"), to: sec("2026-11-13T14:30:00Z") });
});
test("kapanış sonrası, gece ve hafta sonu aynı iki zil arasında", () => {
  const want = { from: sec("2026-11-13T21:00:00Z"), to: sec("2026-11-16T14:30:00Z") };
  for (const iso of ["2026-11-13T22:30:00Z", "2026-11-14T03:00:00Z", "2026-11-15T12:00:00Z", "2026-11-16T08:00:00Z"]) assert.deepEqual(span(iso), want, iso);
});
test("yarım günün kapanışı kendi saatinden", () => {
  const half = [{ date: "2026-11-27", nameTr: "", nameEn: "", earlyCloseEt: "13:00" }];
  assert.equal(span("2026-11-28T12:00:00Z", half).from, sec("2026-11-27T18:00:00Z"));
  assert.equal(span("2026-11-30T13:00:00Z", half).from, sec("2026-11-27T18:00:00Z"));
});
test("pay 0–1 arasında kalır", () => {
  assert.equal(arcShare(0, 100, 25), 0.25);
  assert.equal(arcShare(0, 100, -5), 0);
  assert.equal(arcShare(0, 100, 500), 1);
  assert.equal(arcShare(5, 5, 5), 1);
});
test("yarım günün akşamı ve tam tatil", () => {
  const half = [{ date: "2026-11-27", nameTr: "", nameEn: "", earlyCloseEt: "13:00" }];
  assert.equal(span("2026-11-27T19:00:00Z", half).from, sec("2026-11-27T18:00:00Z"));
  const off = [{ date: "2026-11-26", nameTr: "", nameEn: "", earlyCloseEt: null }];
  assert.deepEqual(span("2026-11-26T16:00:00Z", off), { from: sec("2026-11-25T21:00:00Z"), to: sec("2026-11-27T14:30:00Z") });
});
