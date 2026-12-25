import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getMetricSeries, getRawMetrics, resetMetricNotes } from "../lib/providers/finnhub-depth";

const body = {
  metric: { beta: 1.2 },
  series: {
    annual: { eps: [{ period: "2025-12-31", v: 4 }], roa: [{ period: "2025-12-31", v: 9 }] },
    quarterly: { bookValue: [{ period: "2026-09-30", v: 7 }], roeTTM: [{ period: "2026-09-30", v: 3 }] },
  },
};

test("ölçü ve seri tek yanıttan okunur; hata notlanmaz", async () => {
  const original = globalThis.fetch;
  const key = process.env.FINNHUB_API_KEY;
  process.env.FINNHUB_API_KEY = "test";
  let calls = 0, down = true;
  globalThis.fetch = async () => {
    calls++;
    return down ? new Response("{}", { status: 500 }) : Response.json(body);
  };
  try {
    resetMetricNotes();
    assert.equal((await getRawMetrics("AAA")).ok, false);
    down = false;
    calls = 0;
    const [raw, series] = await Promise.all([getRawMetrics("AAA"), getMetricSeries("AAA")]);
    assert.ok(raw.ok && series.ok);
    assert.equal(raw.data.beta, 1.2);
    assert.deepEqual(series.data, { annual: { eps: body.series.annual.eps }, quarterly: { bookValue: body.series.quarterly.bookValue } });
    assert.ok((await getRawMetrics("AAA")).ok);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    if (key === undefined) delete process.env.FINNHUB_API_KEY; else process.env.FINNHUB_API_KEY = key;
    resetMetricNotes();
  }
});

test("okunan her seri notta tutulur", () => {
  const source = readFileSync("lib/providers/finnhub-depth.ts", "utf8");
  const kept = (name: string) => new Set([...source.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]));
  const annual = kept("ANNUAL_SERIES"), quarterly = kept("QUARTERLY_SERIES");
  for (const file of ["lib/metric-unit.ts", "lib/stock-metrics.ts", "lib/screening-data.ts"]) {
    const text = readFileSync(file, "utf8");
    for (const [, key] of text.matchAll(/\bannual\??\.(\w+)/g)) assert.ok(annual.has(key!), `${file}: annual.${key}`);
    for (const [, key] of text.matchAll(/\bquarterly\??\.(\w+)/g)) assert.ok(quarterly.has(key!), `${file}: quarterly.${key}`);
    for (const [, key] of text.matchAll(/latest\("(\w+)"\)/g)) assert.ok(quarterly.has(key!), `${file}: ${key}`);
  }
});
