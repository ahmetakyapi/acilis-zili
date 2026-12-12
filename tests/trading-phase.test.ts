import { test } from "node:test";
import assert from "node:assert/strict";
import { etDateTimeToUtc, getMarketStatus, isSessionTrade, marketPhase, quoteBasis, type MarketHoliday } from "../lib/market-hours";
import { sessionWindows } from "../lib/session-clock";

const holidays: MarketHoliday[] = [
  { date: "2026-12-24", earlyCloseEt: "13:00", nameTr: "", nameEn: "" },
  { date: "2026-12-25", earlyCloseEt: null, nameTr: "", nameEn: "" },
  { date: "2027-01-18", earlyCloseEt: null, nameTr: "", nameEn: "" },
];
const at = (day: string, time: string) => getMarketStatus(etDateTimeToUtc(day, time), holidays);
const monday = "2026-12-14";

test("23/5 haftası pazar akşamı sonraki işlem gününü başlatır, gece yarısı yalnız takvim tazelenir", () => {
  const status = at("2026-12-13", "23:00");
  assert.equal(status.sessionDate, "2026-12-11");
  assert.deepEqual(status.nextTransition, etDateTimeToUtc(monday, "00:00"));
  const phase = { kind: "overnight", next: "pre-market", day: monday, at: etDateTimeToUtc(monday, "04:00") };
  assert.deepEqual(marketPhase(status), phase);
  assert.deepEqual(marketPhase(at(monday, "00:00")), phase);
});

test("her evre tam sınırında başlar, bir saatlik ara yalnız ardışık işlem günlerinde", () => {
  for (const [time, kind, next, target] of [
    ["03:59","overnight","pre-market","04:00"],
    ["04:00","pre-market","regular","09:30"],
    ["09:30","regular","after-hours","16:00"],
    ["16:00","after-hours","pause","20:00"],
    ["20:00","pause","overnight","21:00"],
    ["20:59","pause","overnight","21:00"],
  ]) {
    assert.deepEqual(marketPhase(at(monday, time)), { kind, next, at: etDateTimeToUtc(monday, target), day: monday });
  }
  assert.equal(marketPhase(at(monday, "21:00")).day, "2026-12-15");
  for (const day of ["2026-12-11", "2026-12-24"]) {
    assert.equal(marketPhase(at(day, "20:30")).kind, "closed");
    assert.ok(!sessionWindows(day, "tr", day.endsWith("24") ? 780 : 960, holidays).some(w => w.key === "pause"));
  }
});

test("yarım gün, tam tatil ve pazartesi tatili bir sonraki gerçek işlem akşamına bağlanır", () => {
  assert.equal(marketPhase(at("2026-12-24", "13:00")).next, "closed");
  assert.deepEqual(marketPhase(at("2026-12-24", "17:00")).at, etDateTimeToUtc("2026-12-27", "21:00"));
  const holiday = marketPhase(at("2027-01-17", "21:00"));
  assert.equal(holiday.kind, "closed");
  assert.deepEqual(holiday.at, etDateTimeToUtc("2027-01-18", "21:00"));
  assert.equal(marketPhase(at("2027-01-18", "21:00")).day, "2027-01-19");
  assert.ok(!sessionWindows("2026-12-24", "tr", 960, holidays).some(w => w.key === "pause"));
});

test("yaz saati değişim haftalarında gece tam yedi saat ve ilk zil doğru UTC anında", () => {
  for (const [day, startUtc] of [["2027-03-15", "01"], ["2027-11-08", "02"]]) {
    const opened = new Date(day + "T" + startUtc + ":00:00Z");
    const phase = marketPhase(getMarketStatus(opened, []));
    assert.equal(phase.day, day);
    assert.equal(phase.kind, "overnight");
    assert.equal(phase.at.getTime() - opened.getTime(), 7 * 3600_000);
    assert.equal(marketPhase(getMarketStatus(new Date(+opened - 1), [])).kind, "closed");
  }
});

test("fiyat ekseni gece ve ara işlemlerini almaz, yarım günün kapanışı hafta sonunda kaymaz", () => {
  const status = at(monday, "21:30");
  for (const time of ["03:59", "20:00", "21:01"]) assert.equal(isSessionTrade(etDateTimeToUtc(monday, time), status), false);
  for (const time of ["04:00", "19:59"]) assert.equal(isSessionTrade(etDateTimeToUtc(monday, time), status), true);
  const closed = at("2026-12-26", "12:30");
  assert.equal(quoteBasis({tradedAt: etDateTimeToUtc("2026-12-24","13:01")}, closed), "after-hours");
  assert.equal(isSessionTrade(etDateTimeToUtc("2026-12-24","17:00"), closed), false);
  assert.equal(isSessionTrade(new Date(NaN), closed), false);
});
