import test from "node:test";
import assert from "node:assert/strict";
import { releaseHref } from "../components/calendar/lookahead";
import { reportWindow } from "../components/earnings/company/report-window";
import { activeSession, holidayReturn, sessionRows, transitionClocks } from "../components/calendar/session-band";
import { laneOf } from "../lib/earnings-week";
import { dayTop, reportWindow as horizonWindow } from "../components/earnings/horizon/selection";
import { etDateTimeToUtc, getMarketStatus, marketPhase } from "../lib/market-hours";
import { MARKET_HOLIDAYS } from "../db/seed/holidays";

const cpi = { id: "cpi", eventDate: "2026-11-10", slug: "cpi-2026-11-10", fredSeriesId: null };

test("veri bağlantısı yalnız ekranda bulunan olay için gün çapasını kullanır", () => {
  const to = (visible: string[]) => releaseHref(cpi, new Set(visible), "2026-11-01", "2026-11-30");
  assert.equal(to(["cpi"]), "#gun-2026-11-10");
  assert.equal(to(["same-day"]), "/takvim?g=month#gun-2026-11-10");
  assert.equal(releaseHref(cpi, new Set(), "2026-11-10", "2026-12-09"), "/takvim?g=month#gun-2026-11-10");
  assert.equal(releaseHref(cpi, new Set(), "2026-10-12", "2026-11-10"), "/takvim?g=month#gun-2026-11-10");
});

test("ekranın ay penceresinin dışındaki veri varsa kendi sayfasına bağlanır", () => {
  const empty = new Set<string>();
  assert.equal(releaseHref(cpi, empty, "2026-11-11", "2026-12-10"), "/takvim/tufe");
  assert.equal(releaseHref(cpi, empty, "2026-10-11", "2026-11-09"), "/takvim/tufe");
  assert.equal(releaseHref({ ...cpi, slug: "other" }, empty, "2026-11-11", "2026-12-10"), null);
});

function session(date: string, time: string) {
  return activeSession(marketPhase(getMarketStatus(etDateTimeToUtc(date, time), MARKET_HOLIDAYS)));
}

test("gece seansında işlem tarihi New York'ta ertesi güne işaret edebilir", () => {
  assert.equal(session("2026-12-13", "20:59"), null);
  assert.deepEqual(session("2026-12-13", "21:00"), { key: "overnight", date: "2026-12-14" });
  assert.deepEqual(session("2026-12-14", "03:59"), { key: "overnight", date: "2026-12-14" });
  assert.deepEqual(session("2026-12-14", "04:00"), { key: "pre", date: "2026-12-14" });
  assert.deepEqual(session("2026-12-14", "09:30"), { key: "regular", date: "2026-12-14" });
});

test("Türkiye'de gece yarısı geçen akşam seansı kendi işlem gününde kalır", () => {
  assert.deepEqual(session("2026-12-14", "16:00"), { key: "after", date: "2026-12-14" });
  assert.deepEqual(session("2026-12-14", "20:01"), { key: "pause", date: "2026-12-14" });
  assert.equal(session("2026-12-24", "21:00"), null);
});

test("rapor gününde gelen sıfır EPS ve yalnız gelir de açıklanmış sonuçtur", () => {
  const date = "2026-12-14";
  const pending = { reportDate: date, epsActual: null, revenueActual: null };
  const future = { ...pending, reportDate: "2027-03-14" };
  const past = { ...pending, reportDate: "2026-09-14", epsActual: 1.5 };
  const window = (entry: { reportDate: string; epsActual: number | null; revenueActual: number | null }) =>
    reportWindow([future, entry, past], date);
  assert.deepEqual(window(pending), { next: pending, previous: past, overdue: null });
  for (const entry of [{ ...pending, epsActual: 0 }, { ...pending, revenueActual: 10 }]) {
    assert.deepEqual(window(entry), { next: future, previous: entry, overdue: null });
  }
  /* PAYX: takvimin 17 Aralık'ı geçti, sonuç yok. "Son Rapor" hâlâ Eylül. */
  const missed = { ...pending, reportDate: "2026-12-10" };
  assert.deepEqual(window(missed), { next: future, previous: past, overdue: missed });
});

test("saatler tablosu 23 saat işlem ve günlük arayı tek ölçeğe koyar", () => {
  const rows = sessionRows("2026-12-14", MARKET_HOLIDAYS);
  assert.deepEqual(rows.map((row) => [row.key, row.minutes]), [
    ["overnight", 420], ["pre", 330], ["regular", 390], ["after", 240], ["pause", 60],
  ]);
  assert.equal(rows[0].nyStart, "2026-12-13");
  assert.equal(rows[0].trStart, "2026-12-14");
  assert.equal(rows[2].trEnd, "2026-12-15");
  assert.equal(rows[3].trStart, "2026-12-15");
  assert.equal(rows[4].tr, "04:00–05:00");
  assert.equal(sessionRows("2026-12-18", MARKET_HOLIDAYS).some((row) => row.key === "pause"), false);
});

test("yarım gün ve tatil öncesinde günlük ara yerine gerçek dönüş gününü kullanır", () => {
  const rows = sessionRows("2026-12-24", MARKET_HOLIDAYS);
  assert.deepEqual(rows.map((row) => row.key), ["overnight", "pre", "regular", "after"]);
  assert.equal(rows[2].tr, "17:30–21:00");
  assert.equal(rows[3].tr, "21:00–01:00");
  assert.equal(rows[3].trEnd, "2026-12-25");
  const back = holidayReturn("2026-12-25", MARKET_HOLIDAYS)!;
  assert.equal(back.key, "overnight");
  assert.deepEqual(transitionClocks(back.at), {
    tr: { date: "2026-12-28", time: "05:00" },
    ny: { date: "2026-12-27", time: "21:00" },
  });
  assert.equal(holidayReturn("2026-12-25", []), null);
});

test("geçiş tarihi yaz saatinde ve New York gece yarısında doğru kalır", () => {
  const rows = sessionRows("2027-03-15", MARKET_HOLIDAYS);
  assert.equal(rows[0].tr, "04:00–11:00");
  assert.equal(rows[3].tr, "23:00–03:00");
  assert.equal(rows[3].trStart, "2027-03-15");
  assert.equal(rows[3].trEnd, "2027-03-16");
  const phase = marketPhase(getMarketStatus(etDateTimeToUtc("2027-03-14", "23:59"), MARKET_HOLIDAYS));
  assert.equal(phase.next, "pre-market");
  assert.deepEqual(transitionClocks(phase.at).tr, { date: "2027-03-15", time: "11:00" });
});

test("ufkun penceresi seans içini ayırır, bilinmeyen saati belirsiz sayar", () => {
  assert.equal(laneOf(" AMC "), "amc");
  assert.equal(horizonWindow(" AMC "), "amc");
  assert.equal(horizonWindow(" DMH "), "dmh");
  assert.equal(laneOf(" DMH "), "other");
  assert.equal(horizonWindow(null), "other");
  assert.equal(horizonWindow("time-not-supplied"), "other");
});

test("gün sütunu günün tüm açıklayanlarından piyasa değeri en büyük üçü alır", () => {
  const row = (symbol: string, marketCap: number | null) => ({ symbol, marketCap });
  // Logolu küçük fonlar (EBF, ARKR) büyük şirketlerin önüne geçmez.
  const day = [row("EBF", 0.5e9), row("ARKR", 0.2e9), row("AAPL", 4e12), row("MSFT", 3.9e12), row("NOW", 2e11), row("X", null)];
  assert.deepEqual(dayTop(day).map((r) => r.symbol), ["AAPL", "MSFT", "NOW"]);
  // Değeri bilinmeyen sona; eşitlikte sembol sırası; aynı sembol bir kez.
  assert.deepEqual(dayTop([row("B", null), row("A", null), row("C", 5), row("C", 5)]).map((r) => r.symbol), ["C", "A", "B"]);
  assert.deepEqual(dayTop([row("A", 1), row("B", 2)], 1).map((r) => r.symbol), ["B"]);
  assert.deepEqual(dayTop([]), []);
  // Yoğun gün (60+): yine üç satır.
  assert.equal(dayTop(Array.from({ length: 64 }, (_, i) => row(`S${i}`, i * 1e9))).length, 3);
});
