import assert from "node:assert/strict";
import { test } from "node:test";
import { bellDaysAway, trLocative } from "../components/today/bell-line";

/* Zil cümlesi (components/today/BellLine.tsx): "Pazartesi 17:30'da Çalıyor".
   Türkçe ek saatin okunuşuna uyar; okunan son sözcük dakika (sıfır değilse)
   ya da saat. */

test("borsanın kendi saatleri: yaz ve kış, açılış ve kapanış", () => {
  assert.equal(trLocative("17:30"), "da"); // on yedi otuz
  assert.equal(trLocative("16:30"), "da"); // on altı otuz
  assert.equal(trLocative("00:00"), "da"); // sıfır
  assert.equal(trLocative("23:00"), "te"); // yirmi üç
  assert.equal(trLocative("21:00"), "de"); // yirmi bir (yarım gün, kış)
  assert.equal(trLocative("20:00"), "de"); // yirmi (yarım gün, yaz)
  assert.equal(trLocative("05:00"), "te"); // beş (gece seansı)
  assert.equal(trLocative("04:00"), "te"); // dört
});

test("dakikanın son sözcüğü: bir … dokuz ve onlar", () => {
  assert.equal(trLocative("12:01"), "de");
  assert.equal(trLocative("12:06"), "da");
  assert.equal(trLocative("12:09"), "da");
  assert.equal(trLocative("12:10"), "da");
  assert.equal(trLocative("12:40"), "ta");
  assert.equal(trLocative("12:50"), "de");
  assert.equal(trLocative("12:45"), "te");
  assert.equal(trLocative("10:00"), "da");
  assert.equal(trLocative("17:00"), "de");
  assert.equal(trLocative("13:00"), "te");
});

test("geçersiz girdi nötr eke düşer", () => {
  assert.equal(trLocative("--:--"), "da");
});

test("gün farkı okuyucunun takviminden: 16:00 ET kapanışı TR'de yarın", () => {
  const friday = Date.UTC(2026, 11, 18, 18, 0); // Cuma 21:00 TR
  const close = new Date(Date.UTC(2026, 11, 18, 21, 0)); // 16:00 ET = 00:00 TR Cmt
  assert.equal(bellDaysAway(close, friday, "Europe/Istanbul"), 1);
  assert.equal(bellDaysAway(close, friday, "America/New_York"), 0);
  const saturday = Date.UTC(2026, 11, 19, 14, 16);
  const mondayOpen = new Date(Date.UTC(2026, 11, 21, 14, 30));
  assert.equal(bellDaysAway(mondayOpen, saturday, "Europe/Istanbul"), 2);
});
