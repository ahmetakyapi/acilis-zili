import assert from "node:assert/strict";
import test from "node:test";
import { shortWeekday } from "@/lib/short-weekday";

test("yedi günün kısa adı iki dilde de birbirinden farklı", () => {
  for (const [locale, expected] of [
    ["tr-TR", ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"]],
    ["en-GB", ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]],
  ] as const) {
    const names = Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 11, 21 + i, 12))));
    assert.deepEqual(names.map(shortWeekday), expected);
  }
});
