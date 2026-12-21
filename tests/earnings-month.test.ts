import test from "node:test";
import assert from "node:assert/strict";
import { buildMonthGrid, mondayOf, MONTH_TOP, shiftDate } from "../lib/earnings-month";

const row = (symbol: string, reportDate: string, marketCap: number | null = null) => ({ symbol, reportDate, marketCap });

test("tarih yardımcıları: pazartesi ve gün kaydırma ay/yıl sınırını aşar", () => {
  assert.equal(mondayOf("2026-12-21"), "2026-12-21");
  assert.equal(mondayOf("2026-12-27"), "2026-12-21");
  assert.equal(mondayOf("2027-01-01"), "2026-12-28");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDate("2027-03-01", -1), "2027-02-28");
});

test("ızgara: haftalar satır, Pzt–Cum beş sütun, aralığı kapsar", () => {
  const grid = buildMonthGrid({ rows: [], from: "2026-12-21", to: "2027-01-19", today: "2026-12-21" });
  assert.equal(grid.weeks.length, 5);
  for (const week of grid.weeks) assert.equal(week.length, 5);
  assert.equal(grid.weeks[0][0].date, "2026-12-21");
  assert.equal(grid.weeks[4][4].date, "2027-01-22");
  // Aralık sonrası iş günleri yer tutar ama "out".
  assert.equal(grid.weeks[4][1].kind, "open"); // 19 Ocak
  assert.equal(grid.weeks[4][2].kind, "out"); // 20 Ocak
});

test("aralık hafta sonu başlıyorsa tamamen dışarıda kalan hafta basılmaz", () => {
  const grid = buildMonthGrid({ rows: [], from: "2026-12-19", to: "2027-01-17", today: "2026-12-19" });
  assert.equal(grid.weeks[0][0].date, "2026-12-21");
});

test("sayı tekil sembol, en büyükler piyasa değerine göre, değersiz sona", () => {
  const grid = buildMonthGrid({
    rows: [
      row("SMALL", "2026-12-22", 1e9),
      row("NOCAP", "2026-12-22", null),
      row("BIG", "2026-12-22", 4e12),
      row("MID", "2026-12-22", 5e10),
      row("BIG", "2026-12-22", 4e12),
      row("ALONE", "2026-12-23", 2e9),
      row("WKND", "2026-12-26", 1e9),
      row("OUT", "2027-02-01", 1e12),
    ],
    from: "2026-12-21",
    to: "2027-01-19",
    today: "2026-12-23",
  });
  const tue = grid.weeks[0][1];
  assert.equal(tue.count, 4);
  assert.equal(tue.top.length, MONTH_TOP);
  assert.deepEqual(tue.top.map((entry) => entry.symbol), ["BIG", "MID", "SMALL"]);
  assert.equal(grid.max, 4);
  assert.equal(tue.heat, 1);
  assert.equal(grid.weeks[0][2].heat, 0.25);
  // Toplam hafta sonunu da sayar (liste ile aynı), aralık dışını saymaz.
  assert.equal(grid.total, 6);
});

test("bugün, geçmiş, tatil ve ay adı", () => {
  const grid = buildMonthGrid({
    rows: [row("AAA", "2026-12-25", 1e9)],
    from: "2026-12-21",
    to: "2027-01-19",
    today: "2026-12-23",
    holidays: [
      { date: "2026-12-25", earlyCloseEt: null },
      { date: "2026-12-24", earlyCloseEt: "13:00" },
    ],
  });
  const [mon, tue, wed, thu, fri] = grid.weeks[0];
  assert.equal(mon.past, true);
  assert.equal(tue.past, true);
  assert.equal(wed.today, true);
  assert.equal(wed.past, false);
  assert.equal(thu.kind, "open"); // yarım gün tatil değil
  assert.equal(fri.kind, "closed");
  // Ay adı: ızgaranın ilk hücresi ve yeni ayın ilk görünen iş günü.
  assert.equal(mon.showMonth, true);
  assert.equal(tue.showMonth, false);
  const jan1 = grid.weeks[1][4];
  assert.equal(jan1.date, "2027-01-01");
  assert.equal(jan1.showMonth, true);
  assert.equal(grid.weeks[2][0].showMonth, false);
});

test("hiç bilanço yoksa ton sıfır, bölme hatası yok", () => {
  const grid = buildMonthGrid({ rows: [], from: "2026-12-21", to: "2027-01-19", today: "2026-12-21" });
  assert.equal(grid.max, 0);
  assert.ok(grid.weeks.flat().every((cell) => cell.heat === 0));
});
