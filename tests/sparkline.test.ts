import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sparkFrame, Sparkline } from "../components/ui/Sparkline";

test("yatay fiyat doğru yüksekliğe oturur, önceki kapanış da aynı hatta", () => {
  for (const value of [0, 100, -3]) {
    for (const baseline of [undefined, value]) {
      const frame = sparkFrame({ points: [{ value }, { value }], baseline });
      assert.ok(frame);
      assert.ok(Math.abs(frame.yShare(value) - 0.5) < 1e-9);
    }
  }
});

test("bozuk seans ekseni sıra numarasına çevrilmez ve tek nokta çizilmez", () => {
  const domain: [number, number] = [10, 20];
  for (const points of [
    [{ time: 10, value: 1 }, { value: 2 }],
    [{ time: 10, value: 1 }, { time: 12, value: NaN }],
    [{ time: 15, value: 1 }, { time: 12, value: 2 }],
    [{ time: 10, value: 1 }, { time: 21, value: 2 }],
  ]) assert.equal(sparkFrame({ points, domain }), null);
});

test("aynı adlı iki grafiğin renkleri birbirine sızmaz, tabanı kesen dolgu gerçek izi kapatır", () => {
  const chart = () => createElement(Sparkline, {
    title: "SPY", points: [{ time: 1, value: 99 }, { time: 3, value: 101 }],
    domain: [1, 3], split: 2, baseline: 100,
  });
  const html = renderToStaticMarkup(createElement("div", null, chart(), chart()));
  const ids = [...html.matchAll(/linearGradient id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, 4);
  for (const id of ids) assert.ok(html.includes(`url(#${id})`));
  assert.equal(html.match(/<polygon/g)?.length, 2);
  const offsets = [...html.matchAll(/offset="([^"]+)" stop-color=/g)];
  assert.equal(offsets.length, 4);
  for (const [, value] of offsets) assert.ok(Math.abs(Number(value) - 0.5) < 1e-9);
  const line = html.match(/<polyline [^>]*points="([^"]+)"/)?.[1];
  assert.ok(line);
  assert.ok(html.includes(`points="4.0,20.0 ${line} 196.0,20.0"`));
});
