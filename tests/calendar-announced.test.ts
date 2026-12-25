import test from "node:test";
import assert from "node:assert/strict";
import { announcedEventSeeds, joblessClaimsEvents, manualCoverage, rollingEventSeeds } from "../db/seed/economic-events";
import { findFomcReleases, storedRange } from "../lib/fomc-statement";
import { targetFrom, withDecision } from "../lib/fed-target";
import { overPrecise } from "../lib/calendar-sync";
import { compareReleased } from "../lib/release-notes-core";
import { releaseDeviation } from "../lib/release-deviation";
import { formatEventValue } from "../lib/utils";

/** İlan edilmiş takvim, Fed hedef aralığı ve kıyas hanesi (25 Aralık 2026). */

const events = announcedEventSeeds();
const of = (prefix: string) => events.filter((e) => e.slug.startsWith(prefix)).map((e) => e.eventDate);

test("ocak 2027 dolu: istihdam, TÜFE, PCE, tutanak, faiz kararı", () => {
  assert.ok(of("nfp-").includes("2027-01-08"));
  assert.ok(of("cpi-").includes("2027-01-13"));
  assert.ok(of("core-pce-").includes("2027-01-28"));
  assert.ok(of("fomc-minutes-").includes("2026-12-30"));
  assert.ok(of("fomc-rate-").includes("2027-01-27"));
});

test("Fed'in 2027 değişikliği: ekimde ve aralıkta karar yok, son karar 17 Kasım", () => {
  const rates = of("fomc-rate-").filter((d) => d.startsWith("2027"));
  assert.equal(rates.length, 7);
  assert.equal(rates.at(-1), "2027-11-17");
  assert.ok(!rates.includes("2027-10-27"));
  assert.ok(of("fomc-sep-").includes("2027-11-17"));
});

test("listeler hafta içi, artan ve slug çakışmasız; ay başına tek yayın", () => {
  assert.equal(new Set(events.map((e) => e.slug)).size, events.length);
  for (const e of events) assert.ok(![0, 6].includes(new Date(`${e.eventDate}T12:00:00Z`).getUTCDay()), e.slug);
  for (const prefix of ["nfp-", "cpi-", "core-pce-"]) {
    const months = of(prefix).filter((d) => d.startsWith("2027")).map((d) => d.slice(0, 7));
    assert.equal(new Set(months).size, 12, prefix);
    assert.deepEqual(of(prefix), [...of(prefix)].sort());
  }
  assert.equal(manualCoverage("2026-12-25").find((c) => c.label.startsWith("FOMC"))?.lastDate, "2027-11-17");
});

test("tutanak karardan 21 gün sonra (Fed'in 2026 sayfasındaki günler)", () => {
  assert.ok(of("fomc-minutes-").includes("2026-10-07"));
  assert.ok(of("fomc-minutes-").includes("2026-11-18"));
});

test("başvurular: kararnameyle kapanan perşembe çarşambaya; onarım penceresi geriye üretir", () => {
  assert.deepEqual(joblessClaimsEvents("2026-12-20", 2).map((e) => e.eventDate), ["2026-12-23", "2026-12-31"]);
  const rows = rollingEventSeeds("2026-12-25", "2026-12-11");
  assert.ok(rows.some((r) => r.slug === "jobless-claims-2026-12-23"));
  assert.ok(!rows.some((r) => r.slug === "jobless-claims-2026-12-24"));
  assert.ok(rows.filter((r) => r.source !== "dol-rule").every((r) => r.eventDate >= "2026-12-25"));
});

test("hedef aralık: yürürlük günü ve önceki aralık", () => {
  const days = ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];
  const upper = days.map((date, i) => ({ date, value: i < 2 ? 4 : 4.25 }));
  const lower = days.map((date, i) => ({ date, value: i < 2 ? 3.75 : 4 }));
  const t = targetFrom(upper, lower)!;
  assert.deepEqual([t.lower, t.upper, t.since], [4, 4.25, "2026-12-10"]);
  assert.deepEqual(t.previous, { lower: 3.75, upper: 4 });
  /* Bir uç geride: iki kararın yarısından aralık kurulmaz. */
  assert.equal(targetFrom(upper, lower.slice(0, 3)), null);
  assert.equal(targetFrom([], []), null);
  assert.equal(targetFrom(upper.slice(2), lower.slice(2))!.previous, null);
});

test("saklanan aralık iki dilde biçimlenir, sapma çizgisi kurmaz", () => {
  const raw = storedRange({ lower: 4, upper: 4.25 });
  assert.equal(raw, "4.00-4.25");
  assert.equal(formatEventValue(raw, "%", "tr"), "%4,00–4,25");
  assert.equal(formatEventValue(raw, "%", "en"), "4.00–4.25%");
  assert.equal(releaseDeviation(raw, null, "3.75-4.00"), null);
});

test("kıyas beklentinin hanesinde: 3,73 ile 3,7 aynı, 3,2 ile 3 farklı", () => {
  assert.equal(compareReleased("3.73251", "3.7"), "inline");
  assert.equal(compareReleased("3.2", "3"), "above");
  assert.equal(compareReleased("3.46", "3.41"), "above");
  const d = releaseDeviation("3.73251", "3.7", "3.46")!;
  assert.deepEqual([d.direction, d.diff, d.actualAt, d.previousDirection], ["inline", 0, 0, "above"]);
});

test("tutanak: iskonto oranı toplantısının tutanağı FOMC sayılmaz", () => {
  const item = (title: string) => ({ title, link: "https://www.federalreserve.gov/newsevents/pressreleases/monetary20261118a.htm", publishedAt: "2026-11-18T19:00:00.000Z" });
  assert.ok(findFomcReleases([item("Minutes of the Federal Open Market Committee, October 27-28, 2026")], "2026-11-18").minutes);
  assert.equal(findFomcReleases([item("Minutes of the Board's discount rate meetings on October 19")], "2026-11-18").minutes, null);
});

test("karar günü: FRED geriden gelirken bültendeki aralık geçerli", () => {
  const target = targetFrom([{ date: "2027-01-26", value: 4.25 }], [{ date: "2027-01-26", value: 4 }])!;
  const cut = { date: "2027-01-27", effective: "2027-01-28", lower: 3.75, upper: 4 };
  const now = withDecision(target, cut);
  assert.deepEqual([now.lower, now.upper, now.since, now.previous], [3.75, 4, "2027-01-28", { lower: 4, upper: 4.25 }]);
  assert.equal(now.trail.length, 1);
  assert.equal(withDecision(target, { ...cut, lower: 4, upper: 4.25 }), target, "değişmeyen karar");
  assert.equal(withDecision(target, { ...cut, date: "2027-01-20" }), target, "eski karar");
  assert.equal(withDecision(target, null), target);
});

test("fazla haneli eski sonuç yeniden okunur, kurumun hanesi olmayan seri okunmaz", () => {
  assert.equal(overPrecise({ fredSeriesId: "CPIAUCSL", actual: "3.73251" }), true);
  assert.equal(overPrecise({ fredSeriesId: "CPIAUCSL", actual: "3.7" }), false);
  assert.equal(overPrecise({ fredSeriesId: "UNRATE", actual: "4" }), false);
  assert.equal(overPrecise({ fredSeriesId: "RSAFS", actual: "0.28665" }), false);
  assert.equal(overPrecise({ fredSeriesId: "DFEDTARU", actual: "4.00-4.25" }), false);
});
