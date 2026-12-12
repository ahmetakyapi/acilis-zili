import assert from "node:assert/strict";
import test from "node:test";
import { compareSearch } from "../components/markets/compare-search";

const hit = (symbol: string) => ({ symbol, name: symbol });
const ready = { term: "AA", hits: [hit("AAPL"), hit("AAL")] };

test("Sembol seçimi yalnız güncel aramanın görünen satırlarından yapılır", () => {
  assert.deepEqual(compareSearch("", ready, []), { state: "empty", hits: [] });
  assert.deepEqual(compareSearch("NV", ready, []), { state: "loading", hits: [] });
  assert.deepEqual(compareSearch("AA", null, []), { state: "loading", hits: [] });
  assert.deepEqual(compareSearch("AA", ready, ["AAPL"]), { state: "ready", hits: [hit("AAL")] });
});

test("Yeniden ararken eski ağ hatası geçerli yanıtı gölgeleyemez", () => {
  const failed = { term: "AA", hits: null };
  assert.deepEqual(compareSearch("AA", failed, []), { state: "error", hits: [] });
  assert.equal(compareSearch("MS", failed, []).state, "loading");
  assert.equal(compareSearch("AA", ready, []).hits[0]?.symbol, "AAPL");
  assert.deepEqual(compareSearch("AA", { term: "AA", hits: [] }, []), { state: "ready", hits: [] });
});

test("Altı sonuç sınırı seçili hisseler elendikten sonra uygulanır", () => {
  const items = Array.from({ length: 9 }, (_, i) => hit(`X${i}`));
  const { hits } = compareSearch("X", { term: "X", hits: items }, ["X0", "X2"]);
  assert.deepEqual(hits.map((item) => item.symbol), ["X1", "X3", "X4", "X5", "X6", "X7"]);
  assert.equal(items.length, 9);
});
