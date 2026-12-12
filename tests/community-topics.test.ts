import assert from "node:assert/strict";
import test from "node:test";
import { feedStats, feedTopics } from "../components/community/feed-model";

const posts = [
  { symbols: ["AMZN", "NVDA", "AMZN"], author: { username: "Ali" }, publishedAt: new Date("2026-12-11") },
  { symbols: ["AAPL", "NVDA"], author: { username: "Can" }, publishedAt: new Date("2026-12-10") },
  { symbols: ["AMZN"], author: { username: "Ece" }, publishedAt: new Date("2026-12-09") },
];
const { topSymbols } = feedStats(posts);

test("topluluk süzgeci aynı yazıyı sembol başına bir kez sayar ve tarih sırasını korur", () => {
  const { topics, selected, visible } = feedTopics(posts, topSymbols, "AMZN");
  assert.deepEqual(topics, [{ symbol: "AMZN", count: 2 }, { symbol: "NVDA", count: 2 }]);
  assert.equal(selected, "AMZN");
  assert.deepEqual(visible, [posts[0], posts[2]]);
});

test("eski bağlantı ve çoklu sorgu topluluk akışını boşaltmaz", () => {
  for (const symbol of ["AAPL", "ABC", ["AMZN", "NVDA"], undefined]) {
    const result = feedTopics(posts, topSymbols, symbol);
    assert.equal(result.selected, null);
    assert.deepEqual(result.visible, posts);
  }
});
