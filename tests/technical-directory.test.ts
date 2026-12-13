import assert from "node:assert/strict";
import test from "node:test";
import { compareLevels, sharedPriceBasis, stanceSlices, technicalCompanyName } from "../components/technical/directory-data";

test("teknik listede profil eksikse şirket adı korunur, sembol iki kez yazılmaz", () => {
  assert.equal(technicalCompanyName("SOFI", null), "SoFi Technologies");
  assert.equal(technicalCompanyName("ANT", null), "Anthropic");
  assert.equal(technicalCompanyName("DELL", "DELL"), "Dell Technologies");
  assert.equal(technicalCompanyName("LLY", "Lilly (Eli)"), "Eli Lilly");
  assert.equal(technicalCompanyName("NVDA", "NVIDIA Corporation"), "NVIDIA Corporation");
  assert.equal(technicalCompanyName("MU", "MU"), "");
});

const levels = {
  entryLow: 95, entryHigh: 98, stop: 85,
  targets: [110, 115], supports: [105, 96, 92], resistances: [99, 112],
};
const empty = {
  entryLow: null, entryHigh: null, stop: null,
  targets: [], supports: [], resistances: [],
};

test("dağılım sıfır AL, 13 TUT ve 3 SAT için sayıyı eksiltmez ve sahte dilim çizmez", () => {
  const slices = stanceSlices({ buy: 0, hold: 13, sell: 3, pending: 0 });
  assert.deepEqual(slices.map((row) => row.share), [0, 0.8125, 0.1875, 0]);
  assert.deepEqual(slices.map((row) => Boolean(row.arc)), [false, true, true, false]);
  assert.equal(slices.reduce((sum, row) => sum + row.share, 0), 1);
});

test("bekleyen hisse paydada bulunur, hiçbir görüşe eklenmez", () => {
  const slices = stanceSlices({ buy: 1, hold: 1, sell: 0, pending: 2 });
  assert.deepEqual(slices.map((row) => row.share), [0.25, 0.25, 0, 0.5]);
  const pending = slices.find((row) => row.key === "pending");
  assert.equal(pending?.count, 2);
});

test("tek görüş tam halka, boş takip listesi sıfır dilim", () => {
  const all = stanceSlices({ buy: 0, hold: 16, sell: 0, pending: 0 })[1];
  assert.equal(all.share, 1);
  assert.equal(all.arc?.match(/ A /g)?.length, 2);
  assert.ok(all.arc?.includes("60.00000 109.00000"));
  assert.ok(stanceSlices({ buy: 0, hold: 0, sell: 0, pending: 0 }).every((s) => s.arc === null && s.share === 0));
});

test("kartta her seviye aynı fiyattan, aynı ölçekte ve işaretli", () => {
  const rows = compareLevels("buy", 100, levels);
  assert.deepEqual(rows.map((r) => [r.kind, r.value, r.pct, r.dollars]), [
    ["target", 110, 10, 10], ["zone", 95, -2, -2], ["stop", 85, -15, -15],
  ]);
  assert.deepEqual(rows.map((r) => r.fraction), [10 / 15, 2 / 15, 1]);
  assert.equal(rows[1].high, 98);
  const at50 = compareLevels("hold", 50, levels);
  assert.equal(at50[1].dollars, 45);
  assert.equal(at50[1].pct, 90);
});

test("alım bölgesi içinde ve uçlarında uzaklık tam sıfır, eksik fiyatta boş", () => {
  for (const price of [95, 96, 98]) {
    const zone = compareLevels("hold", price, levels)[1];
    assert.deepEqual([zone.pct, zone.dollars, zone.fraction], [0, 0, 0]);
  }
  for (const price of [null, 0, -1, NaN, Infinity]) {
    assert.ok(compareLevels("buy", price, levels).every((s) => s.pct === null && s.dollars === null && s.fraction === null));
  }
});

test("bölgesiz TUT'ta geçilen destek ve direnci atlayıp sıradakini gösterir", () => {
  const rows = compareLevels("hold", 100, { ...empty, supports: levels.supports, resistances: levels.resistances });
  assert.deepEqual(rows.map((r) => [r.kind, r.value, r.state]), [["resistance", 112, "toward"], ["support", 96, "toward"]]);
});

test("SAT hedefi tepki seviyesidir, geçmiş seviyenin yönü çevrilmez", () => {
  const rows = compareLevels("sell", 125, { ...empty, targets: levels.targets, supports: [122] });
  assert.deepEqual(rows.map((r) => [r.kind, r.value, r.pct, r.state]), [["sellLevel", 115, -8, "beyond"], ["support", 122, -2.4, "toward"]]);
  assert.deepEqual(compareLevels("sell", 125, empty), []);
});

test("bozuk seviye çizime girmez, tek seviye tam fiyattaysa oran NaN olmaz", () => {
  assert.deepEqual(compareLevels("buy", 75, { ...empty, entryLow: 85, entryHigh: 80, stop: -2, targets: [NaN] }), []);
  const at = compareLevels("hold", 75, { ...empty, supports: [75] })[0];
  assert.equal(at.fraction, 0);
  assert.equal(at.state, "at");
});

test("alım planının ilk hedefi geçilince uzaklık aşağıyı gösterir", () => {
  const target = compareLevels("buy", 125, levels)[0];
  assert.equal(target.state, "beyond");
  assert.equal(target.value, 110);
  assert.equal(target.pct, -12);
  assert.equal(compareLevels("buy", 110, levels)[0].state, "at");
});

test("görüş dağılımı ortak fiyat zamanını yalnız aynı dayanağa ait değişimlerde gösterir", () => {
  const quote = { price: { changePct: 1.2, basis: "Son Fiyat · 11 Ara" } };
  const earlier = { price: { changePct: 0, basis: "Son Fiyat · 10 Ara" } };
  const pending = { price: { changePct: null, basis: "Analiz Anında" } };
  const all = Array(16).fill(quote);
  assert.equal(sharedPriceBasis(all), quote.price.basis);
  assert.equal(sharedPriceBasis([...all, pending]), quote.price.basis);
  assert.equal(sharedPriceBasis([pending, {}]), null);
  assert.equal(sharedPriceBasis([quote, earlier]), null);
  assert.equal(sharedPriceBasis([quote, { price: { changePct: 0 } }]), null);
  assert.equal(sharedPriceBasis([{ price: { changePct: 0 } }, quote]), null);
});
