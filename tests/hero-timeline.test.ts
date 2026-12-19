import assert from "node:assert/strict";
import { test } from "node:test";
import { NIGHT_SHARE, heroTimeline, railOnPhone, railPosition } from "../components/today/hero-timeline";
import { etDateTimeToUtc, getMarketStatus } from "../lib/market-hours";

/* Kahramanın tek zaman çizelgesi (components/today/hero-timeline.ts):
   şerit hep sayacın gittiği seansı gösterir, öncesindeki bekleme solda
   sabit enli "gece" kesiti. 13 Kasım 2026 Cuma, kış saati (ET = UTC−5). */

const at = (iso: string) => {
  const ms = Date.parse(iso);
  return { status: getMarketStatus(new Date(ms), []), ms };
};
const kinds = (iso: string) => {
  const { status, ms } = at(iso);
  return heroTimeline(status, ms).segments.map((s) => s.kind).join(",");
};

test("seans içi: bugünün üç bandı, hedef kapanış, gece yok", () => {
  const { status, ms } = at("2026-11-13T18:00:00Z");
  const t = heroTimeline(status, ms);
  assert.equal(kinds("2026-11-13T18:00:00Z"), "pre,regular,after");
  assert.equal(t.target, "close");
  assert.equal(t.nightShare, 0);
  assert.equal(t.day, "2026-11-13");
  assert.equal(t.closeAt, Date.parse("2026-11-13T21:00:00Z") / 1000);
});

test("açılış öncesi: hedef aynı günün açılışı", () => {
  const { status, ms } = at("2026-11-13T13:00:00Z");
  const t = heroTimeline(status, ms);
  assert.equal(kinds("2026-11-13T13:00:00Z"), "pre,regular,after");
  assert.equal(t.target, "open");
  assert.equal(t.openAt, Date.parse("2026-11-13T14:30:00Z") / 1000);
});

test("kapanış sonrası (cuma): bugünün akşamı + hafta sonu + pazartesi", () => {
  const { status, ms } = at("2026-11-13T22:30:00Z");
  const t = heroTimeline(status, ms);
  assert.equal(kinds("2026-11-13T22:30:00Z"), "after,night,pre,regular,after");
  assert.equal(t.nightKind, "weekend");
  assert.equal(t.day, "2026-11-16");
  assert.equal(t.target, "open");
  assert.equal(t.openAt, Date.parse("2026-11-16T14:30:00Z") / 1000);
  // Kesitler bitişik: gece bugünün akşam seansı bitince başlar.
  for (let i = 1; i < t.segments.length; i++) assert.equal(t.segments[i]!.from, t.segments[i - 1]!.to);
});

test("hafta sonu: gece kesiti cuma akşamı sonundan pazartesi ön seansına", () => {
  const { status, ms } = at("2026-11-14T15:00:00Z");
  const t = heroTimeline(status, ms);
  assert.equal(kinds("2026-11-14T15:00:00Z"), "night,pre,regular,after");
  assert.equal(t.nightKind, "weekend");
  const night = t.segments[0]!;
  assert.equal(night.from, Date.parse("2026-11-14T01:00:00Z") / 1000);
  assert.equal(night.to, Date.parse("2026-11-16T09:00:00Z") / 1000);
});

test("hafta içi gece: kesitin adı kapalı, sıradaki gün yarın", () => {
  const { status, ms } = at("2026-11-12T07:00:00Z"); // perşembe 02:00 ET
  const t = heroTimeline(status, ms);
  assert.equal(t.nightKind, "closed");
  assert.equal(t.day, "2026-11-12");
});

test("konum: gece sabit payda, seans ortak ölçekte, uçlara yapışır", () => {
  const { status, ms } = at("2026-11-14T15:00:00Z");
  const t = heroTimeline(status, ms);
  const pos = (s: number) => railPosition(t.segments, t.nightShare, s);
  assert.equal(pos(t.segments[0]!.from - 100), 0);
  assert.ok(Math.abs(pos(t.sessionStart) - NIGHT_SHARE) < 1e-9);
  assert.equal(pos(t.segments.at(-1)!.to + 100), 1);
  // Açılış ön seans başından 5,5 saat sonra, seans 16 saat: 0,2 + 0,8 × 5,5/16.
  assert.ok(Math.abs(pos(t.openAt) - (0.2 + 0.8 * (5.5 / 16))) < 1e-9);
  // "Şimdi" gecenin içinde, sırası korunur.
  const now = pos(ms / 1000);
  assert.ok(now > 0 && now < NIGHT_SHARE);
});

test("hafta sonu ve işlem gören gece ayrı, gece ve ön seans aynı eksende", () => {
  const monday = "2026-12-14";
  const build = (day: string, time: string) => {
    const instant = etDateTimeToUtc(day, time);
    return heroTimeline(getMarketStatus(instant), instant.getTime());
  };
  const weekend = build("2026-12-13", "20:59");
  assert.equal(weekend.nightKind, "weekend");
  const evening = build("2026-12-13", "21:00");
  assert.equal(weekend.segments[0].to, evening.segments[0].from);
  assert.deepEqual(evening.segments.map(s => s.kind), ["overnight", "pre", "regular", "after"]);
  assert.deepEqual(evening.segments, build(monday, "04:00").segments);
  assert.equal(evening.segments[0].to - evening.segments[0].from, 7 * 3600);
  assert.ok(Math.abs(railPosition(evening.segments, evening.nightShare, evening.sessionStart) - 7/23) < 1e-8);
  const pause = build(monday, "20:30");
  assert.equal(pause.nightKind, "pause");
  assert.equal(pause.nightShare, 1 / 24);
});

/* Telefonda şerit yalnız seans gününde (19 Aralık 2026, railOnPhone). */
test("telefon şeridi: hafta sonu ve tatilde yok, hafta içi gecede ve seansta var", () => {
  const of = (iso: string) => { const { status, ms } = at(iso); return railOnPhone(heroTimeline(status, ms)); };
  assert.equal(of("2026-11-14T15:00:00Z"), false); // cumartesi
  assert.equal(of("2026-11-13T18:00:00Z"), true); // seans içi
  assert.equal(of("2026-11-13T13:00:00Z"), true); // açılış öncesi
  assert.equal(of("2026-11-12T22:30:00Z"), true); // perşembe kapanış sonrası, sıradaki seans yarın
  assert.equal(railOnPhone({ nightKind: "holiday" }), false);
});
