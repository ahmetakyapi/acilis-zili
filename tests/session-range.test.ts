import assert from "node:assert/strict";
import { test } from "node:test";
import { sessionRange } from "@/components/stock/quote-session";

test("önceki seansın uçları bu seansın aralığı diye basılmaz", () => {
  assert.equal(sessionRange({ low: 100, high: 110, price: 108 }, false), null);
});

test("aynı seansın fiyatı gecikmeli uçların dışındaysa uç fiyata çekilir", () => {
  assert.deepEqual(sessionRange({ low: 100, high: 110, price: 105 }, true), { low: 100, high: 110 });
  assert.deepEqual(sessionRange({ low: 100, high: 110, price: 112 }, true), { low: 100, high: 112 });
  assert.deepEqual(sessionRange({ low: 100, high: 110, price: 98 }, true), { low: 98, high: 110 });
});

test("eksik ya da genişliği olmayan uçta aralık yok", () => {
  assert.equal(sessionRange({ low: null, high: 110, price: 105 }, true), null);
  assert.equal(sessionRange({ price: 105 }, true), null);
  assert.equal(sessionRange({ low: 100, high: 100, price: 100 }, true), null);
});
