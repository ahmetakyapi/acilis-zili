import assert from "node:assert/strict";
import test from "node:test";
import { weekOverview } from "../components/earnings/week/week-overview";
import { buildSchedule, pickNotable, type ScheduleRow } from "../lib/earnings-week";

const monday = "2026-12-14";
function company(symbol: string, reportDate: string, hour: string | null, cap = 0): ScheduleRow {
  return {
    symbol, reportDate, hour, marketCap: cap, indexMember: false, spotlight: false,
    name: null, logoUrl: null, epsActual: null, epsEstimate: null,
    revenueEstimate: null, revenueActual: null, currency: "USD",
  };
}

test("hafta görünümünde 14 şirketlik paylaşım seçkisi, 87 şirketlik tam haftayı daraltmaz", () => {
  const counts = [30, 15, 14, 24, 4];
  const companies = counts.flatMap((count, day) =>
    Array.from({ length: count }, (_, index) => company(
      "X" + day + "-" + index, "2026-12-" + (14 + day),
      ["bmo", "amc", null][index % 3], day === 0 && index < 14 ? 1e11 : 1e6,
    )),
  );
  assert.equal(pickNotable(companies).length, 14);
  const schedule = buildSchedule(monday, companies, [], "tr");
  assert.equal(schedule[0].listed.length, 12);
  const { days, filters } = weekOverview(schedule, "tr");
  assert.deepEqual(days.map((d) => d.all.count), counts);
  assert.equal(filters[0].count, 87);
  assert.equal(filters.slice(1).reduce((n, f) => n + f.count, 0), 87);
  for (const d of days) {
    assert.equal(d.bmo.count + d.amc.count + d.other.count, d.all.count);
    assert.equal(d.all.top.length, 3);
  }
  // Günün üçü piyasa değerine göre: pazartesi seçkinin büyükleri.
  assert.ok(days[0].all.top.every((row) => row.cap !== null && row.href.length > 0));
});

test("saati verilmeyenler ayrıdır; sıra piyasa değeri, logo sırayı değiştirmez", () => {
  const rows = [
    company("ZZ_TEST", monday, "bmo", 11e9), company("NVDA", monday, " BMO "),
    company("AAPL", monday, "amc"), company("MSFT", monday, "dmh"),
  ];
  const { days, filters } = weekOverview(buildSchedule(monday, rows, [], "en"), "en");
  assert.equal(days[0].label.weekday, "Monday");
  // Logosuz ama büyük ZZ_TEST, logolu ama değeri bilinmeyen NVDA'nın önünde.
  assert.deepEqual(days[0].bmo.top.map((row) => row.symbol), ["ZZ_TEST", "NVDA"]);
  assert.equal(days[0].bmo.top[1].src, "/logos/NVDA.webp");
  assert.equal(days[0].bmo.top[1].window, "bmo");
  assert.equal(days[0].amc.top[0].symbol, "AAPL");
  assert.equal(days[0].other.top[0].symbol, "MSFT");
  assert.equal(days[0].other.top[0].window, "dmh");
  assert.deepEqual(filters.map((f) => f.count), [4, 2, 1, 1]);
  assert.equal(days[1].all.top.length, 0);
});

test("tekrarlanan sembol haftada bir sayılır, boş haftada sıfır sayı ve boş listeler gelir", () => {
  const duplicated = [company("NVDA", monday, "bmo"), company("NVDA", "2026-12-15", "bmo")];
  const { filters } = weekOverview(buildSchedule(monday, duplicated, [], "tr"), "tr");
  assert.deepEqual(filters.map((s) => s.count), [1, 1, 0, 0]);
  const empty = weekOverview(buildSchedule(monday, [], [], "tr"), "tr");
  assert.ok(empty.filters.every((s) => s.count === 0));
  assert.ok(empty.days.every((d) => d.all.top.length === 0));
});
