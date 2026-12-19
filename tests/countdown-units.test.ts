import assert from "node:assert/strict";
import { test } from "node:test";
import { countdownUnits, splitRemaining } from "../components/today/countdown-units";

/* Kahramanın sayacı (components/today/Countdown.tsx, `secondsWithin`):
   saniye yalnız son saatte; gün varken Gün · Saat · Dakika. Gömülü sayaç
   `secondsWithin` vermez, eski dört/üç birim aynen kalır. */

const H = 3600;
const D = 86400;

test("hafta sonu, iki gün kala: Gün · Saat · Dakika, saniye yok", () => {
  const remaining = 2 * D + 13 * 60 + 58;
  assert.deepEqual(countdownUnits(remaining, H), ["d", "h", "m"]);
  assert.deepEqual(splitRemaining(remaining), { d: 2, h: 0, m: 13, s: 58 });
});

test("gün yok, saat var: Saat · Dakika", () => {
  assert.deepEqual(countdownUnits(5 * H + 13 * 60 + 2, H), ["h", "m"]);
  // Tam bir saat: saniye henüz yok, "01 Saat 00 Dakika".
  assert.deepEqual(countdownUnits(H, H), ["h", "m"]);
});

test("son saat: Dakika · Saniye, sıfır saat basılmaz", () => {
  assert.deepEqual(countdownUnits(H - 1, H), ["m", "s"]);
  assert.deepEqual(countdownUnits(9, H), ["m", "s"]);
  // Sıfır anı (zil): saniye görünür kalır, son on saniyenin atışı ona bağlı.
  assert.deepEqual(countdownUnits(0, H), ["m", "s"]);
});

test("pencere verilmezse eski davranış: saniye her zaman", () => {
  assert.deepEqual(countdownUnits(2 * D + 5, undefined), ["d", "h", "m", "s"]);
  assert.deepEqual(countdownUnits(5 * H, undefined), ["h", "m", "s"]);
  assert.deepEqual(countdownUnits(30, undefined), ["h", "m", "s"]);
});
