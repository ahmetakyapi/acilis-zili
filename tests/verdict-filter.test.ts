import assert from "node:assert/strict";
import test from "node:test";
import { analysisTableLabels, verdictCounts, verdictFilterLabels, verdictOf } from "../lib/analysis";
import tr from "../lib/i18n/dictionaries/tr";
import en from "../lib/i18n/dictionaries/en";

test("plan sayacı sıfır AL'ı korur, yalnızca yayımlanmış görüşleri sayar", () => {
  const stances = [...Array<string>(13).fill("TUT"), "sat", "SELL", "SAT"];
  assert.deepEqual(verdictCounts(stances.map(verdictOf)), { all: 16, buy: 0, hold: 13, sell: 3 });
  assert.deepEqual(verdictCounts([]), { all: 0, buy: 0, hold: 0, sell: 0 });
});

test("bilanço filtresi kart sınırını aşan raporları ve aynı şirketin iki dönemini de sayar", () => {
  const reports = [...Array<"buy">(18).fill("buy"), "hold", "sell"] as const;
  assert.deepEqual(verdictCounts(reports), { all: 20, buy: 18, hold: 1, sell: 1 });
});

test("plan ve bilanço filtrelerinde aynı dildeki seçeneklerin adları eşleşir", () => {
  for (const t of [tr, en]) {
    const labels = verdictFilterLabels(t);
    assert.deepEqual(analysisTableLabels(t).verdictFilter, labels);
    assert.deepEqual([labels.all, labels.buy, labels.hold, labels.sell],
      t === tr ? ["Tümü", "AL", "TUT", "SAT"] : ["All", "BUY", "HOLD", "SELL"]);
  }
});
