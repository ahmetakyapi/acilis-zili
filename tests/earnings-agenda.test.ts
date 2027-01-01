import test from "node:test";
import assert from "node:assert/strict";
import {
  agendaLead,
  agendaWindow,
  busiestDay,
  FEATURED_PER_WINDOW,
  initialAgendaDay,
  planAgendaDay,
  stripSplit,
} from "../lib/earnings-agenda";

type R = { symbol: string; hour: string | null; marketCap: number | null; spotlight: boolean };
const row = (symbol: string, hour: string | null, marketCap: number | null, spotlight = false): R => ({ symbol, hour, marketCap, spotlight });
const logos = new Set(["NVDA", "DIS", "WSM", "CRWV", "TDG", "AAPL"]);
const hasLogo = (symbol: string) => logos.has(symbol);

test("pencere: bmo/amc/dmh tanınır, gerisi saati belirsiz", () => {
  assert.equal(agendaWindow("bmo"), "bmo");
  assert.equal(agendaWindow(" AMC "), "amc");
  assert.equal(agendaWindow("dmh"), "dmh");
  assert.equal(agendaWindow(null), "other");
  assert.equal(agendaWindow(""), "other");
});

test("gün planı: logosuz büyük şirket de satırda, az şirketli pencere katlanmaz", () => {
  const plan = planAgendaDay(
    [row("NVDA", "amc", 4e12), row("TINY", "amc", 3e8), row("NOLOGO", "amc", 9e10), row("DIS", "bmo", 2e11), row("WSM", "bmo", 1e9)],
    new Set(),
    hasLogo,
  );
  assert.equal(plan.total, 5);
  assert.deepEqual(plan.counts, { bmo: 2, dmh: 0, amc: 3, other: 0 });
  assert.deepEqual(plan.groups.map((group) => group.window), ["bmo", "amc"]);
  const amc = plan.groups.find((group) => group.window === "amc")!;
  assert.deepEqual(amc.featured.map((item) => item.symbol), ["NVDA", "NOLOGO", "TINY"], "üç satırlık taban dolar");
  assert.deepEqual(amc.compact, []);
  const bmo = plan.groups.find((group) => group.window === "bmo")!;
  assert.deepEqual(bmo.featured.map((item) => item.symbol), ["DIS", "WSM"]);
});

test("satır tabanı: küçükler arasında önce logolular, fon şirketten sonra, kalan katlı", () => {
  const named = (symbol: string, cap: number | null, name?: string) => ({ ...row(symbol, null, cap), name });
  const plan = planAgendaDay(
    [named("EVT", 3e9, "Eaton Vance Tax-Advantaged Dividend Income Fund"), named("AAA", 9e8), named("BBB", 8e8), named("CCC", 7e8), named("WSM", 1e8)],
    new Set(),
    hasLogo,
  );
  const [group] = plan.groups;
  assert.deepEqual(group.featured.map((item) => item.symbol), ["AAA", "BBB", "WSM"]);
  assert.deepEqual(group.compact.map((item) => item.symbol), ["CCC", "EVT"], "2 Mr $ üstü fon şirketin önüne geçmez");
});

test("takip edilen şirket her zaman satırda, başta ve tavana sayılmaz", () => {
  const many = Array.from({ length: FEATURED_PER_WINDOW + 2 }, (_, index) => row(`L${index}`, "amc", 1e11 - index));
  const withLogo = (symbol: string) => symbol.startsWith("L") || symbol === "TINY";
  const plan = planAgendaDay([...many, row("TINY", "amc", 1e8)], new Set(["TINY"]), withLogo);
  const amc = plan.groups[0];
  assert.equal(amc.featured[0].symbol, "TINY");
  assert.equal(amc.featured.length, FEATURED_PER_WINDOW + 1);
  assert.equal(amc.compact.length, 2);
  assert.equal(plan.watched, 1);
});

test("aynı sembol iki kez gelmez", () => {
  const plan = planAgendaDay([row("NVDA", "amc", 4e12), row("NVDA", "amc", 4e12)], new Set(), hasLogo);
  assert.equal(plan.total, 1);
});

test("şerit ayrımı: açılış öncesi + kapanış sonrası; ikisi yoksa seans içi, o da yoksa belirsiz", () => {
  assert.deepEqual(stripSplit({ bmo: 5, dmh: 1, amc: 2, other: 16 }), [{ window: "bmo", count: 5 }, { window: "amc", count: 2 }]);
  assert.deepEqual(stripSplit({ bmo: 0, dmh: 0, amc: 3, other: 1 }), [{ window: "amc", count: 3 }]);
  assert.deepEqual(stripSplit({ bmo: 0, dmh: 2, amc: 0, other: 9 }), [{ window: "dmh", count: 2 }]);
  assert.deepEqual(stripSplit({ bmo: 0, dmh: 0, amc: 0, other: 21 }), [{ window: "other", count: 21 }]);
  assert.deepEqual(stripSplit({ bmo: 0, dmh: 0, amc: 0, other: 0 }), []);
});

const week = [
  { date: "2026-12-21", closed: false, total: 23 },
  { date: "2026-12-22", closed: false, total: 6 },
  { date: "2026-12-23", closed: false, total: 0 },
  { date: "2026-12-24", closed: false, total: 23 },
  { date: "2026-12-25", closed: true, total: 0 },
];

test("açılış günü: bugün ya da sonraki ilk bilançolu açık gün", () => {
  assert.equal(initialAgendaDay(week, "2026-12-19"), "2026-12-21", "hafta sonu → pazartesi");
  assert.equal(initialAgendaDay(week, "2026-12-22"), "2026-12-22", "bugün");
  assert.equal(initialAgendaDay(week, "2026-12-23"), "2026-12-24", "boş günü atlar");
  assert.equal(initialAgendaDay(week, "2026-12-25"), "2026-12-24", "haftanın sonu tatil → en yakın dolu gün");
  assert.equal(initialAgendaDay(week, "2027-01-08"), "2026-12-21", "geçmiş hafta → baştan");
  assert.equal(initialAgendaDay(week.map((day) => ({ ...day, total: 0 })), "2026-12-22"), "2026-12-21");
});

test("en yoğun gün: tatil sayılmaz, eşitlikte önce gelen", () => {
  assert.equal(busiestDay(week)?.date, "2026-12-21");
  assert.equal(busiestDay(week.map((day) => ({ ...day, total: 0 }))), null);
});

test("tepe cümlesi: takip edilen şirket en yoğun günden önce gelir; boş hafta kendi cümlesi", () => {
  const words = { head: "Gelecek hafta {count} bilanço var", busiest: "; en yoğun gün {day}", watched: "; takip ettiğin {count} şirket de aralarında", empty: "Bu haftanın takviminde henüz bilanço yok." };
  const formatCount = (value: number) => value.toLocaleString("tr-TR");
  assert.equal(agendaLead({ total: 33, busiest: "Pazartesi", watched: 0, words, formatCount }), "Gelecek hafta 33 bilanço var; en yoğun gün Pazartesi.");
  assert.equal(agendaLead({ total: 33, busiest: "Pazartesi", watched: 2, words, formatCount }), "Gelecek hafta 33 bilanço var; takip ettiğin 2 şirket de aralarında.");
  assert.equal(agendaLead({ total: 1200, busiest: null, watched: 0, words, formatCount }), "Gelecek hafta 1.200 bilanço var.");
  assert.equal(agendaLead({ total: 0, busiest: null, watched: 0, words, formatCount }), words.empty);
});
