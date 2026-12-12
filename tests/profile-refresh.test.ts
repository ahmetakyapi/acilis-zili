import test from "node:test";
import assert from "node:assert/strict";
import { profileQueue, refreshProfiles, usableProfile } from "../lib/profile-refresh";
import { fail, ok, type CompanyProfile } from "../lib/providers/types";
import { noteProviderResponse, resetProviderUsageForTests } from "../lib/providers/usage";

const now = Date.parse("2026-12-12T20:00:00Z");
const day = 86_400_000;
const stamp = { fetchedAt: new Date(now) };
const profile = (symbol: string): CompanyProfile => ({
  symbol, name: symbol, currency: "USD", country: "US", marketCap: 7, shareOutstanding: 3,
  industry: null, logoUrl: null, weburl: null, exchange: null, ipoDate: null,
});
const row = (symbol: string, days: number) => ({ ...profile(symbol), updatedAt: new Date(now - days * day) });

test("eksik ADS ve endeks profili önce gelir, geçerli kayıtların sırası en eskiden başlar", () => {
  assert.deepEqual(profileQueue([
    row("ZZOTHER", 95), row("AAPL", 2), row("ZZOLDER", 110),
    { ...row("MSFT", 6), country: null }, row("TSM", 10), row("NVDA", 80),
  ], 6, now), ["TSM", "NVDA", "MSFT", "ZZOLDER", "ZZOTHER", "AAPL"]);
  assert.equal(usableProfile(profile("SKHY")), false);
  assert.equal(usableProfile({ ...profile("SKHY"), currency: "KRW", country: "KR" }), true);
  assert.equal(usableProfile({ ...profile("MSFT"), currency: null }), false);
});

test("kalıcı hata bekler, süresi dolan tekrarlar diğer adayları engellemez", () => {
  const rows = Array.from({ length: 12 }, (_, i) => row("B" + i, 40 - i));
  const retries = new Map(rows.slice(0, 8).map((r) => [r.symbol, now + day]));
  assert.deepEqual(profileQueue(rows, 4, now, retries), ["B8", "B9", "B10", "B11"]);
  assert.deepEqual(profileQueue(rows, 4, now + day, retries), ["B8", "B9", "B10", "B0"]);
});

test("yedek, eksik ve başarısız profiller yazılmış sayılmaz, ilk kota hatası döngüyü keser", async () => {
  const retries = new Map<string, number>();
  const calls: string[] = [];
  const result = await refreshProfiles(["A", "B", "C", "D", "D", "E", "F"], now + 35_000, async (symbol) => {
    calls.push(symbol);
    if (symbol === "A") return fail("finnhub", "not-found", "");
    if (symbol === "B") return ok(profile(symbol), "cache", { ...stamp, stale: true });
    if (symbol === "C") return ok({ ...profile(symbol), country: null }, "finnhub", stamp);
    if (symbol === "E") return fail("finnhub", "rate-limited", "");
    return ok(profile(symbol), "finnhub", stamp);
  }, { now: () => now, retries });
  assert.deepEqual(result, { written: 1, attempted: 5, skipped: 1 });
  assert.deepEqual(calls, ["A", "B", "C", "D", "E"]);
  assert.deepEqual([...retries.keys()], ["A", "B", "C"]);
  assert.ok(retries.get("A")! > retries.get("B")!);
});

test("koşu süresi ve düşük kota yeni isteği durdurur", async () => {
  let clock = now;
  const result = await refreshProfiles(["A", "B"], now + 10_000, async (symbol) => {
    clock += 2_500;
    return ok(profile(symbol), "finnhub", stamp);
  }, { now: () => clock });
  assert.deepEqual(result, { written: 1, attempted: 1, skipped: 1 });
  try {
    noteProviderResponse("finnhub", new Response(null, { headers: { "x-ratelimit-remaining": "3" } }));
    const guarded = await refreshProfiles(["A"], Date.now() + 35_000, async () => assert.fail("kota korunmalı"));
    assert.equal(guarded.attempted, 0);
  } finally {
    resetProviderUsageForTests();
  }
});
