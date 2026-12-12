import assert from "node:assert/strict";
import test from "node:test";
import { commonTimes } from "../app/gomulu/session-times";

const half = "2026-11-27";
const closed = "2026-11-26";
const holidays = [
  { date: half, earlyCloseEt: "13:00", nameTr: "", nameEn: "" },
  { date: closed, earlyCloseEt: null, nameTr: "", nameEn: "" },
];
test("bilanço aracında ortak saat yalnız gösterilen tarihler üzerinden hesaplanır", () => {
  assert.deepEqual(commonTimes([half, half], holidays, "tr"), { open: "17:30", close: "21:00" });
  assert.deepEqual(commonTimes([half], holidays, "en"), { open: "09:30", close: "13:00" });
  assert.deepEqual(commonTimes(["2026-11-23", "2026-11-24"], holidays, "tr"), { open: "17:30", close: "00:00" });
});
test("karışık seans, tam tatil veya boş listede ortak saat yok", () => {
  for (const days of [[], [closed], ["2026-11-23", half], ["2026-11-28"]]) {
    assert.equal(commonTimes(days, holidays, "tr"), null);
  }
});
