import assert from "node:assert/strict";
import test from "node:test";
import { countdownParts, nextBell, skyOf } from "@/lib/bell-countdown";
import { getMarketStatus } from "@/lib/market-hours";

test("sıradaki zil: seans içinde kapanış, hafta sonu pazartesi açılışı", () => {
  // Salı 12:00 ET (kış, UTC−5)
  const open = nextBell(getMarketStatus(new Date("2026-12-22T17:00:00Z")));
  assert.deepEqual(open, { kind: "close", at: Date.parse("2026-12-22T21:00:00Z") });
  const weekend = nextBell(getMarketStatus(new Date("2026-12-26T17:00:00Z")));
  assert.deepEqual(weekend, { kind: "open", at: Date.parse("2026-12-28T14:30:00Z") });
});

test("geri sayım gün, saat, dakika ve saniyeye bölünür; zil çalınca biter", () => {
  const at = Date.parse("2026-12-28T14:30:00Z");
  assert.deepEqual(countdownParts(at, at - ((2 * 86_400 + 3 * 3600 + 4 * 60 + 5) * 1000)), { days: 2, hours: 3, minutes: 4, seconds: 5 });
  assert.deepEqual(countdownParts(at, at - 400), { days: 0, hours: 0, minutes: 0, seconds: 1 });
  assert.equal(countdownParts(at, at), null);
});

test("gökyüzü seansı izler", () => {
  assert.equal(skyOf("regular"), "day");
  assert.equal(skyOf("pre-market"), "dawn");
  assert.equal(skyOf("closed"), "night");
});
