import assert from "node:assert/strict";
import { test } from "node:test";
import { compactText, exactFirst, matchCompanies, withinOneEdit } from "../lib/search-match";

const rows = [
  { symbol: "V", name: "Visa Inc", marketCap: 6e11 },
  { symbol: "JPM", name: "JPMorgan Chase & Co", marketCap: 8e11 },
  { symbol: "BRK.B", name: "Berkshire Hathaway Inc", marketCap: 1e12 },
  { symbol: "NVDA", name: "NVIDIA Corp", marketCap: 5e12 },
  { symbol: "APP", name: "Applovin Corp", marketCap: 1e11 },
];
const first = (query: string) => matchCompanies(rows, query)[0]?.symbol;

test("Türkçe klavye, boşluk ve noktalama farkı şirketi gizlemez", () => {
  assert.equal(first("vısa"), "V");
  assert.equal(first("NVIDIA"), "NVDA");
  assert.equal(first("nvıdıa"), "NVDA");
  assert.equal(first("jp morgan"), "JPM");
  assert.equal(first("brk b"), "BRK.B");
  assert.equal(first("brkb"), "BRK.B");
});

test("tek harf hatası yalnız başka sonuç yokken; alakasız metin boş", () => {
  assert.equal(first("nvida"), "NVDA");
  assert.equal(first("ab"), undefined);
  assert.equal(first("zzzzzz"), undefined);
  assert.ok(withinOneEdit("nvdiia", "nvidia"));
  assert.ok(!withinOneEdit("nvidia", "micron"));
});

test("birebir sembol başa gelir, gerisinin sırası değişmez", () => {
  assert.deepEqual(exactFirst([{ symbol: "MGLD" }, { symbol: "X" }, { symbol: "GLD" }], "gld").map((h) => h.symbol), ["GLD", "MGLD", "X"]);
  assert.equal(compactText("Gümüş"), "gumus");
});
