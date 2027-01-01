import test from "node:test";
import assert from "node:assert/strict";
import { primaryOnly } from "../db/seed/indices";
import { canonicalSymbol } from "../lib/symbols";
import { getSnapshots, getPeriodChanges, getBars, getBarsMulti } from "../lib/providers/alpaca";
import { resetAlpacaMemoForTests } from "../lib/providers/alpaca";
import { resetProviderUsageForTests } from "../lib/providers/usage";

async function withProvider(handler: typeof fetch, run: () => Promise<void>) {
  const fetchBefore = globalThis.fetch;
  const key = process.env.ALPACA_API_KEY_ID, secret = process.env.ALPACA_API_SECRET_KEY;
  process.env.ALPACA_API_KEY_ID = "fixture"; process.env.ALPACA_API_SECRET_KEY = "fixture";
  globalThis.fetch = handler;
  resetAlpacaMemoForTests();
  resetProviderUsageForTests();
  try { await run(); } finally {
    globalThis.fetch = fetchBefore;
    if (key === undefined) delete process.env.ALPACA_API_KEY_ID; else process.env.ALPACA_API_KEY_ID = key;
    if (secret === undefined) delete process.env.ALPACA_API_SECRET_KEY; else process.env.ALPACA_API_SECRET_KEY = secret;
  }
}
// Sembol deneyi bir normal seans işlemi gerektirir. Duvar saatini
// kullanmak hafta sonu gün barı eksik bir gece kaydı üretiyordu.
const snapshot = { latestTrade: { p: 200, t: "2026-12-08T16:00:00Z" }, prevDailyBar: { c: 190 } };
const bar = (c: number) => ({ c, o: c, h: c, l: c, v: 100, t: new Date().toISOString() });

test("grafikte yanlış kod, geçersiz fiyat ve gelecek tarih kullanılmaz", async () => {
  await withProvider(async () => Response.json({ symbol: "2330.TW", bars: [bar(3)] }), async () => {
    assert.equal((await getBars("TSM", "1M", 0)).ok, false);
  });
  await withProvider(async () => Response.json({ bars: { TSM: [
    bar(20), bar(0), bar(-1), { ...bar(11), t: "invalid" },
    { ...bar(100), t: new Date(Date.now() + 86_400_000).toISOString() },
  ] } }), async () => {
    const result = await getBars("TSM", "1M", 0);
    assert.ok(result.ok);
    assert.deepEqual(result.data.map(item => item.close), [20]);
  });
});

test("Berkshire aliases use the canonical row regardless of database order", () => {
  const rows = [{ symbol: "BRK-B", name: "Alias" }, { symbol: "BRK.B", name: "Canonical" }, { symbol: "BRK-A", name: "Class A" }, { symbol: "AAPL", name: "Apple" }];
  for (const input of [rows, [...rows].reverse()]) {
    const result = primaryOnly(input);
    assert.equal(result.length, 2);
    assert.equal(result.find(row => row.symbol === "BRK.B")?.name, "Canonical");
  }
  assert.deepEqual(primaryOnly([{ symbol: "BRK-B" }]), [{ symbol: "BRK.B" }]);
  assert.equal(canonicalSymbol(" brk/b "), "BRK.B");
  assert.equal(canonicalSymbol("ABC-P"), "ABC-P");
});

test("normalizing a Berkshire alias preserves Apple and Amazon in the same snapshot batch", async () => {
  await withProvider(async input => {
    assert.equal(new URL(String(input)).searchParams.get("symbols"), "AAPL,BRK.B,AMZN");
    return Response.json({ AAPL: snapshot, "BRK.B": snapshot, AMZN: snapshot });
  }, async () => {
    const result = await getSnapshots(["AAPL", "BRK-B", "AMZN"], 0);
    assert.ok(result.ok);
    assert.equal(result.data.AAPL.price, 200);
    assert.equal(result.data["BRK-B"].price, 200);
    assert.equal(result.data.AMZN.price, 200);
  });
});

test("kapanışı eksik gece işlemi aynı paketteki geçerli fiyatları düşürmez", async () => {
  await withProvider(async () => Response.json({
    AAPL: snapshot,
    AMZN: { latestTrade: { p: 220, t: "2026-12-09T02:15:00Z" } },
  }), async () => {
    const result = await getSnapshots(["AAPL", "AMZN"], 0);
    assert.ok(result.ok);
    assert.deepEqual(Object.keys(result.data), ["AAPL"]);
    assert.equal(result.data.AAPL.price, 200);
  });
});

test("a newly rejected identifier does not poison the remaining quote batch", async () => {
  const requests: string[] = [];
  await withProvider(async input => {
    // Şirket ayrılması listesi ayrı uçtur; burada yalnız kotasyon paketleri sayılır.
    if (String(input).includes("corporate-actions")) return Response.json({ corporate_actions: {} });
    const symbols = new URL(String(input)).searchParams.get("symbols")!; requests.push(symbols);
    if (symbols.includes("BAD-X")) return Response.json({ message: "code=400, message=invalid symbol: BAD-X" }, { status: 400 });
    return Response.json({ AAPL: snapshot, AMZN: snapshot });
  }, async () => {
    const result = await getSnapshots(["AAPL", "BAD-X", "AMZN"], 0);
    assert.ok(result.ok); assert.deepEqual(Object.keys(result.data), ["AAPL", "AMZN"]);
    assert.deepEqual(requests, ["AAPL,BAD-X,AMZN", "AAPL,AMZN"]);
    // Ayıklanan sembol bir saat pakete girmez: ısıtma her turda ayıklamayı
    // baştan yapıp fazladan istek atmasın (lib/providers/alpaca.ts).
    requests.length = 0;
    const again = await getSnapshots(["AAPL", "BAD-X", "AMZN"], 0, { fresh: true });
    assert.ok(again.ok);
    assert.deepEqual(requests, ["AAPL,AMZN"]);
  });
});

/* 429 artık `alpacaFetch` içinde kısa bekleyip AYNI istekle yeniden deneniyor
   (18 Kasım, lib/providers/rate-limit.ts); sembol yine tahminle düşürülmüyor. */
test("unknown provider errors are not retried or guessed; 429 retries the same request", async () => {
  for (const [status, expected] of [[429, 3], [503, 1], [400, 1]] as const) {
    const requests: string[] = [];
    await withProvider(async (input) => { requests.push(new URL(String(input)).searchParams.get("symbols")!); return Response.json({ message: "invalid symbol: NOT-REQUESTED" }, { status }); }, async () => {
      assert.equal((await getSnapshots(["AAPL"], 0)).ok, false);
      assert.equal(requests.length, expected, String(status));
      assert.ok(requests.every((symbols) => symbols === "AAPL"));
    });
  }
});

test("weekly returns and multi-company charts isolate invalid symbols too", async () => {
  await withProvider(async input => {
    const symbols = new URL(String(input)).searchParams.get("symbols")!;
    if (symbols.includes("BAD-X")) return Response.json({ message: "invalid symbol: BAD-X" }, { status: 400 });
    assert.equal(symbols, "AAPL,BRK.B");
    return Response.json({ bars: { AAPL: [...Array(5).fill(bar(100)), bar(110)], "BRK.B": [...Array(5).fill(bar(200)), bar(220)] } });
  }, async () => {
    const weekly = await getPeriodChanges(["AAPL", "BAD-X", "BRK-B"], 5, 0);
    assert.ok(weekly.ok); assert.equal(weekly.data.AAPL, 10); assert.equal(weekly.data["BRK-B"], 10);
    const chart = await getBarsMulti(["AAPL", "BAD-X", "BRK-B"], "1M", 0);
    assert.ok(chart.ok); assert.equal(chart.data.AAPL.length, 6); assert.equal(chart.data["BRK-B"].length, 6);
  });
});

test("tek sembolün barlarında devam sayfası izlenir", async () => {
  await withProvider(async input => {
    const token = new URL(String(input)).searchParams.get("page_token");
    return Response.json(token ? { bars: { NVDA: [bar(110)] } } : { bars: { NVDA: [bar(100)] }, next_page_token: "x" });
  }, async () => {
    const chart = await getBars("NVDA", "1M", 0);
    assert.ok(chart.ok); assert.deepEqual(chart.data.map((row) => row.close), [100, 110]);
    // Dönemden kısa geçmişte getiri üretilmez.
    const half = await getPeriodChanges(["NVDA"], 126, 0);
    assert.ok(half.ok); assert.equal(half.data.NVDA, undefined);
  });
});
