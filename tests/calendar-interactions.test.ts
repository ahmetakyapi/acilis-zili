import test from "node:test";
import assert from "node:assert/strict";
import { releaseHref } from "../components/calendar/lookahead";
import { reportWindow } from "../components/earnings/company/report-window";
import { activeSession, holidayReturn, sessionRows, transitionClocks } from "../components/calendar/session-band";
import { laneOf } from "../lib/earnings-week";
import { dayLeaders, openingDay, selectedTile, windowPreview } from "../components/earnings/horizon/selection";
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

const monday = {
  date: "2026-12-14", closed: false, count: 4,
  lanes: { bmo: [{ symbol: "A", scale: 0.3 }], amc: [{ symbol: "B", scale: 0.8 }], other: [] },
};
const tuesday = { date: "2026-12-15", closed: false, count: 3, lanes: { bmo: [], amc: [], other: [] } };
const wednesday = { ...monday, date: "2026-12-16", lanes: { bmo: [{ symbol: "C", scale: 1 }], amc: [], other: [] } };

test("karosu olmayan gün önceki günün şirketini göstermez", () => {
  assert.equal(selectedTile(monday)?.symbol, "B");
  assert.equal(selectedTile(monday, "A")?.symbol, "A");
  assert.equal(selectedTile(tuesday, "A"), null);
  assert.equal(selectedTile(wednesday, "A")?.symbol, "C");
  assert.equal(selectedTile({ ...monday, closed: true }), null);
});

test("ufuk görünür en yakın güne açılır, geçmişte görünür zirve önceliklidir", () => {
  const days = [monday, tuesday, wednesday];
  assert.equal(openingDay(days, tuesday.date)?.date, wednesday.date);
  assert.equal(openingDay(days, "2026-12-17", wednesday.date)?.date, wednesday.date);
  assert.equal(openingDay(days, "2026-12-17", tuesday.date)?.date, monday.date);
  assert.equal(openingDay([tuesday], monday.date)?.date, tuesday.date);
  assert.equal(openingDay([], monday.date), null);
});

test("rapor gününde gelen sıfır EPS ve yalnız gelir de açıklanmış sonuçtur", () => {
  const date = "2026-12-14";
  const pending = { reportDate: date, epsActual: null, revenueActual: null };
  const future = { ...pending, reportDate: "2027-03-14" };
  const past = { ...pending, reportDate: "2026-09-14", epsActual: 1.5 };
  const window = (entry: { reportDate: string; epsActual: number | null; revenueActual: number | null }) =>
    reportWindow([future, entry, past], date);
  assert.deepEqual(window(pending), { next: pending, previous: past });
  for (const entry of [{ ...pending, epsActual: 0 }, { ...pending, revenueActual: 10 }]) {
    assert.deepEqual(window(entry), { next: future, previous: entry });
  }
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

test("haftalık önizleme seans içini ayırır, görünen sembolleri yeniden saymaz", () => {
  const rows = [
    { symbol: "A", marketCap: 5, hour: " AMC " },
    { symbol: "B", marketCap: null, hour: "amc" },
    { symbol: "C", marketCap: 2, hour: "amc" },
    { symbol: "D", marketCap: 3, hour: "amc" },
    { symbol: "E", marketCap: 4, hour: " DMH " },
    { symbol: "F", marketCap: 1, hour: null },
  ];
  assert.equal(laneOf(rows[0].hour), "amc");
  assert.deepEqual(windowPreview(rows, "amc", [rows[0]]), { count: 4, names: ["D", "C"], more: 1 });
  assert.deepEqual(windowPreview(rows, "dmh", []), { count: 1, names: ["E"], more: 0 });
  assert.deepEqual(windowPreview(rows, "other", []), { count: 1, names: ["F"], more: 0 });
});

test("gün sütunu önce logolu şirketlerle, yetmezse logosuz en büyükle dolar", () => {
  const row = (symbol: string, marketCap: number | null) => ({ symbol, marketCap });
  const logos = new Set(["L1", "L2", "L3"]);
  const hasLogo = (item: { symbol: string }) => logos.has(item.symbol);
  // Haftalık seçimde logolu iki şirket varsa ikisi, büyükten küçüğe.
  assert.deepEqual(dayLeaders([row("L2", 5), row("L1", 9), row("X", 99)], [], hasLogo).map((r) => r.symbol), ["L1", "L2"]);
  // Logolu yoksa günün tüm takviminden logolu en büyük, kalan yuva logosuzla.
  assert.deepEqual(dayLeaders([row("X", 3)], [row("X", 3), row("L3", 1), row("Y", 7)], hasLogo).map((r) => r.symbol), ["Y", "L3"]);
  // Hiç logo yoksa logosuzların en büyükleri; değeri bilinmeyen sona.
  assert.deepEqual(dayLeaders([], [row("A", null), row("B", 2), row("C", 4)], hasLogo).map((r) => r.symbol), ["C", "B"]);
  assert.deepEqual(dayLeaders([], [], hasLogo), []);
});
