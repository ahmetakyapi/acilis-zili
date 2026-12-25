import test from "node:test";
import assert from "node:assert/strict";
import { etParts } from "../lib/market-hours";

/* `etParts` kaymayı dilim başına önbellekliyor; sonuç `Intl` ile bire bir
   aynı kalmalı, yaz saati geçişlerinin iki yanında da. */
const reference = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});
const same = (at: number) => {
  const p = etParts(new Date(at));
  const two = (n: number) => String(n).padStart(2, "0");
  assert.equal(`${p.dateStr}, ${two(p.hour)}:${two(p.minute)}:${two(p.second)}`, reference.format(new Date(at)), new Date(at).toISOString());
};

test("etParts yaz ve kış saati geçişlerinde Intl ile aynı", () => {
  for (const shift of ["2026-03-08T07:00:00Z", "2026-11-01T06:00:00Z", "2027-03-14T07:00:00Z"]) {
    const base = Date.parse(shift);
    for (let minute = -180; minute <= 180; minute += 1) same(base + minute * 60_000 + 17_000);
    same(base - 1);
    same(base);
  }
});

test("etParts bir yıl boyunca Intl ile aynı; hafta günü doğru, geçersiz tarih hata", () => {
  for (let day = 0; day < 370; day++) same(Date.parse("2026-01-01T04:59:59Z") + day * 86_400_000 + day * 3_917_000);
  assert.equal(etParts(new Date("2026-12-25T03:00:00Z")).weekday, 4);
  assert.throws(() => etParts(new Date(NaN)));
});
