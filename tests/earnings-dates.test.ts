import test from "node:test";
import assert from "node:assert/strict";
import { applyManualDates, dropDoubtfulWindows, fillResults, pendingResultDays, timingHabits } from "../lib/earnings-dates";
import { earningsWindow } from "../app/(app)/hisse/[symbol]/_panels/earnings-time";
import { getDictionary } from "../lib/i18n";

const row = (patch: object = {}) => ({
  symbol: "NVDA", reportDate: "2027-02-23", hour: "bmo" as string | null,
  epsEstimate: 1.5 as number | null, epsActual: null as number | null,
  revenueEstimate: 90 as number | null, revenueActual: null as number | null, ...patch,
});
const manual = (patch: object = {}) => ({ symbol: "NVDA", reportDate: "2027-02-24", timing: "amc", status: "active", closedReason: null as string | null, ...patch });
const synth = (entry: { symbol: string; reportDate: string; timing: string }) =>
  row({ symbol: entry.symbol, reportDate: entry.reportDate, hour: entry.timing, epsEstimate: null, revenueEstimate: null });

test("elle kayıt günü ve pencereyi değiştirir, beklenti sağlayıcının satırından kalır", () => {
  const other = row({ symbol: "AMD" });
  const rows = applyManualDates([row(), other], [manual()], synth);
  assert.deepEqual(rows, [other, row({ reportDate: "2027-02-24", hour: "amc", confirmed: true })]);
});

test("sağlayıcıda satır yoksa beklentisiz satır; sonucu gelmiş rapora dokunulmaz", () => {
  assert.equal(applyManualDates([], [manual()], synth)[0]?.epsEstimate, null);
  const done = row({ reportDate: "2027-02-22", epsActual: 1.6 });
  assert.deepEqual(applyManualDates([done], [manual()], synth), [done]);
  const sameDay = row({ reportDate: "2027-02-24", epsActual: 1.6 });
  assert.deepEqual(applyManualDates([sameDay], [manual()], synth), [{ ...sameDay, hour: "amc", confirmed: true }]);
});

test("sağlayıcıyla uyuştuğu için kapanan kayıt tarihi doğrular, başka nedenle kapanan doğrulamaz", () => {
  const same = { reportDate: "2027-02-23", timing: "bmo", status: "closed" };
  assert.equal(applyManualDates([row()], [manual({ ...same, closedReason: "provider-match" })], synth)[0]?.confirmed, true);
  assert.equal(applyManualDates([row()], [manual({ ...same, closedReason: "replaced" })], synth)[0]?.confirmed, undefined);
  // Sağlayıcı sonradan günü değiştirdiyse eski doğrulama yeni güne geçmez.
  assert.equal(applyManualDates([row({ reportDate: "2027-02-25" })], [manual({ ...same, closedReason: "provider-match" })], synth)[0]?.confirmed, undefined);
});

test("geçmişle çelişen ya da uzak ve dayanaksız pencere yazılmaz; sonuç gelince de geri dönmez, doğrulanmış kalır", () => {
  const habits = timingHabits([
    { symbol: "NVDA", timing: "amc" }, { symbol: "NVDA", timing: "AMC" },
    { symbol: "KO", timing: "bmo" }, { symbol: "KO", timing: "amc" },
  ]);
  assert.deepEqual(habits, { NVDA: "amc" });
  const rows = [row(), row({ confirmed: true }), row({ epsActual: 1 }), row({ hour: "amc" }), row({ symbol: "KO" })];
  const hours = (today: string) => dropDoubtfulWindows(rows, habits, today).map((item) => item.hour);
  // Alışkanlığı bilinmeyen şirketin penceresi yalnız son bir haftada yazılır.
  assert.deepEqual(hours("2026-12-25"), [null, "bmo", null, "amc", null]);
  assert.deepEqual(hours("2027-02-16"), [null, "bmo", null, "amc", "bmo"]);
});

test("canlı sonuç yalnız bugün ve son işlem günü, yalnız sonuçsuz satır varsa sorulur", () => {
  const clock = { today: "2026-12-22", etMinutes: 600, previous: "2026-12-21" };
  const rows = [row({ reportDate: "2026-12-21" }), row({ reportDate: "2026-12-22" }), row({ reportDate: "2026-12-10" })];
  assert.deepEqual(pendingResultDays(rows, clock), ["2026-12-21", "2026-12-22"]);
  assert.deepEqual(pendingResultDays(rows, { ...clock, etMinutes: 120 }), ["2026-12-21"]);
  assert.deepEqual(pendingResultDays([row({ reportDate: "2026-12-22", epsActual: 0 })], clock), []);
});

test("canlı sonuç satırı doldurur, boş canlı alan tablodakini silmez", () => {
  const live = row({ epsActual: 0, revenueActual: 95, epsEstimate: null, hour: null });
  assert.deepEqual(fillResults([row()], [live]), [row({ epsActual: 0, revenueActual: 95 })]);
  assert.deepEqual(fillResults([row()], [row()]), [row()]);
  // Elle doğrulanmış pencereyi sağlayıcının saati ezmez.
  assert.equal(fillResults([row({ hour: "amc", confirmed: true })], [row({ epsActual: 1 })])[0]?.hour, "amc");
});

test("kapanış sonrası pencere kışın ertesi günü yazar, yazın yazmaz", () => {
  const t = getDictionary("tr");
  assert.equal(earningsWindow("2027-01-26", "amc", [], "tr", t).clock, "27 Ocak ~00:00 TR");
  assert.equal(earningsWindow("2026-08-26", "amc", [], "tr", t).clock, "~23:00 TR");
  assert.equal(earningsWindow("2027-01-26", "amc", [], "en", getDictionary("en")).clock, "~16:00 NY");
});
