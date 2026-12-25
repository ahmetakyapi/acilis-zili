import { test } from "node:test";
import assert from "node:assert/strict";
import { dayName, parseTaxHandoff } from "@/lib/portfolio";
import { planFifoSale, sameLot, skippedBySales } from "@/lib/portfolio-sales";
import { monthTicks } from "@/lib/return-timeline";

/* 24 Aralık 2026 denetimi: aynı hesabın iki ekranda ayrı kurulduğu yerler. */

test("dayName: seans bugün değilse günün adı yazılır", () => {
  assert.equal(dayName("2026-11-13", true, "tr", "Bugün"), "Bugün");
  assert.equal(dayName("2026-11-13", false, "tr", "Bugün"), "Cuma");
  assert.equal(dayName("2026-11-13", false, "en", "Today"), "Friday");
});

test("aynı gün iki parti: satış, kayıt sırasındaki ilk partiden düşer", () => {
  const lots = [
    { id: "a", quantity: 40, costUsd: 17, boughtAt: "2026-06-01", note: null },
    { id: "b", quantity: 100, costUsd: 20, boughtAt: "2026-06-01", note: null },
  ];
  const plan = planFifoSale(lots, 40, "2026-06-10");
  assert.ok(plan.ok);
  assert.deepEqual(plan.steps.map((s) => [s.lot.id, s.take]), [["a", 40]]);
});

test("sameLot: yalnız not değişince aynı, adet ya da maliyet değişince farklı", () => {
  const lot = { symbol: "KO", quantity: 10, costUsd: 60.123456, boughtAt: "2026-01-05" };
  assert.ok(sameLot(lot, { ...lot }));
  assert.ok(sameLot({ ...lot, quantity: 0.1 + 0.2 }, { ...lot, quantity: 0.3 }));
  assert.ok(!sameLot(lot, { ...lot, quantity: 9 }));
  assert.ok(!sameLot(lot, { ...lot, costUsd: 60.12 }));
  assert.ok(!sameLot({ ...lot, quantity: Number.NaN }, lot));
});

test("skippedBySales: yalnız satışın daha yeni partiyi tükettiği eski alışta", () => {
  const parts = [{ symbol: "TSN", boughtAt: "2026-06-10", soldAt: "2026-07-15" }];
  assert.ok(skippedBySales({ symbol: "TSN", boughtAt: "2026-01-15" }, parts));
  assert.ok(!skippedBySales({ symbol: "TSN", boughtAt: "2026-06-12" }, parts));
  assert.ok(!skippedBySales({ symbol: "TSN", boughtAt: "2026-08-01" }, parts));
  assert.ok(!skippedBySales({ symbol: "KO", boughtAt: "2026-01-15" }, parts));
});

test("vergi aktarımı iki yüzden fazla satırda satış düşürmez", () => {
  const open = Array.from({ length: 200 }, () => ({ symbol: "KO", quantity: 1, costUsd: 60, boughtAt: "2026-01-05" }));
  const sold = Array.from({ length: 60 }, () => ({ ...open[0], soldAt: "2026-02-05", priceUsd: 70 }));
  const read = parseTaxHandoff(JSON.stringify([...sold, ...open]));
  assert.equal(read.length, 260);
  assert.equal(read.filter((p) => p.soldAt).length, 60);
});

test("monthTicks: uç etiketler komşusundan genişliğin en az %20'si kadar uzakta", () => {
  for (let offset = 0; offset < 31; offset += 1) {
    const days = Array.from({ length: 250 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + offset + i)).toISOString().slice(0, 10));
    const ticks = monthTicks(days);
    assert.ok(ticks[1] - ticks[0] >= 50, `baş ${offset}`);
    assert.ok(ticks.at(-1)! - ticks.at(-2)! >= 50, `son ${offset}`);
  }
});
