import assert from "node:assert/strict";
import test from "node:test";
import { WEEK_PREVIEW_SHOWN, weekAheadDays } from "../components/today/home/week-ahead";

const event = {
  id: "claims", eventDate: "2026-12-17", eventTimeEt: "08:30",
  titleTr: "İşsizlik Başvuruları", titleEn: "Jobless Claims", importance: "medium",
};
const reports = [
  { symbol: "GOOGL", reportDate: "2026-12-17" },
  { symbol: "GOOG", reportDate: "2026-12-17" },
  { symbol: "GOOGL", reportDate: "2026-12-17" },
  { symbol: "NVDA", reportDate: "2026-12-14" },
];

test("tek ekonomik veri haftasında bilanço günleri görünür, aynı güne ait iki kaynak birleşir", () => {
  const result = weekAheadDays({ ok: true, rows: [event] }, { ok: true, rows: reports }, "tr");
  assert.deepEqual(result.days.map((d) => d.date), ["2026-12-14", "2026-12-17"]);
  assert.equal(result.days[0].preview[0].logo, "/logos/NVDA.webp");
  assert.equal(result.days[1].events[0].id, event.id);
  assert.equal(result.days[1].reports, 1);
  assert.equal(result.days[1].preview[0].symbol, "GOOGL");
});

test("gece açıklaması Türkiye'de sonraki güne geçer, saati bilinmeyen olay ve bilanço günü sabit kalır", () => {
  const data = {
    ok: true as const,
    rows: [
      { ...event, id: "night", eventTimeEt: "20:00" },
      { ...event, id: "unknown", eventTimeEt: null },
    ],
  };
  const companies = { ok: true as const, rows: reports.slice(0, 1) };
  const tr = weekAheadDays(data, companies, "tr");
  assert.deepEqual(tr.days.map((d) => [d.date, d.events[0].id, d.reports]),
    [["2026-12-17", "unknown", 1], ["2026-12-18", "night", 0]]);
  const en = weekAheadDays(data, companies, "en");
  assert.equal(en.days.length, 1);
  assert.equal(en.days[0].events.length, 2);
});

test("kısmi kesinti diğer takvimi korur, düşük etkili veri ve boş hafta ayrı ele alınır", () => {
  const calendar = { ok: true as const, rows: [event] };
  const missing = { ok: false as const };
  const eventsOnly = weekAheadDays(calendar, missing, "en");
  assert.equal(eventsOnly.missingReports, true);
  assert.equal(eventsOnly.days[0].events[0].id, "claims");
  const earningsOnly = weekAheadDays(missing, { ok: true, rows: reports }, "tr");
  assert.equal(earningsOnly.missingEvents, true);
  assert.equal(earningsOnly.days.length, 2);
  assert.deepEqual(weekAheadDays({ ok: true, rows: [{ ...event, importance: "low" }] }, { ok: true, rows: [] }, "tr"),
    { days: [], missingEvents: false, missingReports: false });
  assert.deepEqual(weekAheadDays(missing, missing, "en"), { days: [], missingEvents: true, missingReports: true });
});

test("logo vitrini altı şirketle sınırlı (üçü açık, üçü yedek), şirket sayısı tüm günü içerir", () => {
  const rows = ["UNKNOWN", "NVDA", "MSFT", "AAPL", "TSLA"].map((symbol) => ({ symbol, reportDate: "2026-12-16" }));
  const { days: [day] } = weekAheadDays({ ok: true, rows: [] }, { ok: true, rows }, "en");
  assert.equal(day.reports, 5);
  assert.equal(day.preview.length, 5);
  assert.ok(day.preview.slice(0, WEEK_PREVIEW_SHOWN).every((item) => item.logo?.startsWith("/logos/")));
  assert.equal(day.preview.at(-1)?.symbol, "UNKNOWN");
  const many = ["A", "B", "C", "D", "E", "F", "G", "H"].map((symbol) => ({ symbol, reportDate: "2026-12-16" }));
  assert.equal(weekAheadDays({ ok: true, rows: [] }, { ok: true, rows: many }, "en").days[0].preview.length, 6);
});

test("günün büyük şirketi alfabetik sıralama yüzünden kaybolmaz, toplam aynıdır", () => {
  const rows = ["ACN", "CTAS", "FDS", "MU"].map((symbol) => ({ symbol, reportDate: "2026-12-17" }));
  const { days: [day] } = weekAheadDays({ ok: true, rows: [] }, { ok: true, rows }, "tr", {
    MU: { name: "Micron Technology, Inc.", marketCap: 500 },
    ACN: { name: "Accenture plc", marketCap: 100 },
    FDS: { name: "FactSet", marketCap: 20 },
    CTAS: { name: "Cintas Corporation", marketCap: 90 },
  });
  assert.equal(day.reports, 4);
  assert.deepEqual(day.preview.map(({ name, symbol }) => [symbol, name]), [
    ["MU", "Micron Technology"], ["ACN", "Accenture"], ["CTAS", "Cintas"], ["FDS", "FactSet"],
  ]);
});

test("profil yoksa yerel ad kullanılır, adı bilinmeyen sembol yinelenmez", () => {
  const rows = ["ORCL", "UNKNOWN"].map((symbol) => ({ symbol, reportDate: "2026-12-14" }));
  const { days: [day] } = weekAheadDays({ ok: true, rows: [] }, { ok: true, rows }, "en", {
    ORCL: { name: "ORCL", marketCap: null },
    UNKNOWN: { name: "UNKNOWN", marketCap: null },
  });
  assert.deepEqual(day.preview.map((row) => row.name), ["Oracle", undefined]);
});

test("önizlemede fon, piyasa değeri büyük olsa da şirketten sonra gelir; sayıya dahildir", () => {
  const day = "2026-12-15";
  const result = weekAheadDays(
    { ok: true, rows: [] },
    { ok: true, rows: [{ symbol: "ZZFA", reportDate: day }, { symbol: "ZZCO", reportDate: day }] },
    "tr",
    { ZZFA: { name: "Nuveen Municipal Value Fund", marketCap: 5e9 }, ZZCO: { name: "Zz Co", marketCap: 1e9 } },
  );
  assert.deepEqual(result.days[0].preview.map((p) => p.symbol), ["ZZCO", "ZZFA"]);
  assert.equal(result.days[0].reports, 2);
});
