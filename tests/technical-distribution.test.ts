import assert from "node:assert/strict";
import test from "node:test";
import { distributionRange, distributionSelection } from "../components/technical/DistributionFilter";

const rows = [
  { key: "buy", symbol: "A" },
  { key: "sell", symbol: "B" },
  { key: "pending", symbol: "C" },
  { key: "hold", symbol: "D" },
  { key: "buy", symbol: "E" },
  { key: "pending", symbol: "F" },
] as const;

test("Dağılımda her seçim yalnız kendi şirketlerini yayın sırasıyla döndürür", () => {
  const source = [...rows];
  for (const [key, expected] of [
    ["buy", ["A", "E"]],
    ["hold", ["D"]],
    ["sell", ["B"]],
    ["pending", ["C", "F"]],
    ["all", ["A", "B", "C", "D", "E", "F"]],
  ] as const) {
    const { active, visible } = distributionSelection(source, key);
    assert.equal(active, key);
    assert.deepEqual(visible.map(row => row.symbol), expected);
  }
  assert.deepEqual(source, rows);
});

test("Yenilemede son bekleyen de yayın alırsa süzgeç tüm listeye döner", () => {
  const published = rows.filter(row => row.key !== "pending");
  assert.deepEqual(distributionSelection(published, "pending"), { active: "all", visible: published });
  assert.deepEqual(distributionSelection([], "buy"), { active: "all", visible: [] });
});

test("52 haftalık bant yalnız tam geçmiş ve bant içinde doğrulanmış bir fiyatla çizilir", () => {
  const snapshot = { sessions: 252, low52: 100, high52: 200 };
  assert.equal(distributionRange(100, snapshot)?.percent, 0);
  assert.equal(distributionRange(125, snapshot)?.percent, 25);
  assert.equal(distributionRange(200, snapshot)?.percent, 100);
  for (const price of [null, 0, NaN, Infinity, 99, 201]) {
    assert.equal(distributionRange(price, snapshot), null);
  }
  for (const incomplete of [
    { sessions: 251 }, { low52: 0 }, { low52: null }, { high52: null },
    { high52: Infinity }, { high52: 100 }, { low52: 201 },
  ]) {
    assert.equal(distributionRange(125, { ...snapshot, ...incomplete }), null);
  }
});
