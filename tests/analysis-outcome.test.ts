import { test } from "node:test";
import assert from "node:assert/strict";
import { outcomeCounts, readOutcome } from "../lib/analysis-outcome";

const base = { eps: null, epsSurprisePct: null, revenue: null, revenueEstimate: null, revenueYoyPct: null };

test("HBK beklentiyi aştıysa sonuç aştı, beklenti kayıttan çözülür", () => {
  const read = readOutcome({ ...base, eps: 2.37, epsSurprisePct: 12.857 });
  assert.equal(read.outcome, "beat");
  assert.equal(read.basis, "eps");
  assert.ok(read.eps.estimate !== null && Math.abs(read.eps.estimate - 2.1) < 0.001);
});

test("HBK beklentinin altındaysa kaçırdı", () => {
  assert.equal(readOutcome({ ...base, eps: 1.8, epsSurprisePct: -10 }).outcome, "miss");
});

test("yarım sentlik fark eşit sayılır (epsSurprise bandı)", () => {
  assert.equal(readOutcome({ ...base, eps: 1.002, epsSurprisePct: 0.2 }).outcome, "inline");
});

test("zarar eden şirkette beklenti çözülemez, sapmanın işareti kullanılır", () => {
  const read = readOutcome({ ...base, eps: -0.5, epsSurprisePct: 30 });
  assert.equal(read.eps.estimate, null);
  assert.equal(read.outcome, "beat");
});

test("HBK yoksa gelir beklentisi sonucu verir", () => {
  const read = readOutcome({ ...base, revenue: 10.5e9, revenueEstimate: 10e9, revenueYoyPct: 8 });
  assert.equal(read.outcome, "beat");
  assert.equal(read.basis, "revenue");
});

test("para birimi şüpheli gelir beklentisi sonuç üretmez", () => {
  const read = readOutcome({ ...base, revenue: 33e9, revenueEstimate: 1.05e12, revenueYoyPct: 30 });
  assert.equal(read.outcome, null);
  assert.equal(read.revenue.basis, "yoy");
});

test("hiç veri yoksa rozet yok", () => {
  assert.equal(readOutcome(base).outcome, null);
});

test("sayım bilinmeyeni dışarıda bırakır", () => {
  assert.deepEqual(outcomeCounts(["beat", "beat", "miss", null, "inline"]), {
    beat: 2,
    inline: 1,
    miss: 1,
    known: 4,
  });
});
