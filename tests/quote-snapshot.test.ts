import test from "node:test";
import { getMarketStatus, quoteBasis } from "../lib/market-hours";
import assert from "node:assert/strict";
import { getSnapshots } from "../lib/providers/alpaca";
import { resetAlpacaMemoForTests } from "../lib/providers/alpaca";
import { resetProviderUsageForTests } from "../lib/providers/usage";

/**
 * Anlık görüntünün gün barı — bildirilen hatanın testi.
 *
 * Alpaca gün barını yeni seansa ancak seans ilerleyince çeviriyor. Açılış
 * öncesinde `dailyBar` DÜNKÜ seans oluyor ve bu bir kez yakalanmıştı: DEĞİŞİM
 * hesabı düzeltildi (gerekçesi `referenceClose` üzerinde). Aynı bardan gelen
 * açılış, en yüksek, en düşük ve HACİM düzeltilmeden kalmıştı — sabah
 * 05:41'de bu sabahın fiyatının yanında dünün gün hacmi "Hacim" diye
 * duruyordu.
 */

async function withFetch<T>(handler: typeof fetch, run: () => Promise<T>) {
  const previousFetch = globalThis.fetch;
  const key = process.env.ALPACA_API_KEY_ID;
  const secret = process.env.ALPACA_API_SECRET_KEY;
  globalThis.fetch = handler;
  resetAlpacaMemoForTests();
  resetProviderUsageForTests();
  process.env.ALPACA_API_KEY_ID = "fixture-key";
  process.env.ALPACA_API_SECRET_KEY = "fixture-secret";
  try {
    return await run();
  } finally {
    globalThis.fetch = previousFetch;
    if (key === undefined) delete process.env.ALPACA_API_KEY_ID;
    else process.env.ALPACA_API_KEY_ID = key;
    if (secret === undefined) delete process.env.ALPACA_API_SECRET_KEY;
    else process.env.ALPACA_API_SECRET_KEY = secret;
  }
}

/**
 * Fikstür tarihleri BUGÜNE GÖRE kuruluyor, sabit değil.
 *
 * `snapshotToQuote` son işlemin üstünden beş günden fazla geçmişse sembolü
 * "ölü" sayıp değişimi boşaltıyor. Sabit bir ağustos tarihi yazılınca bütün
 * senaryolar o dala düşüyor ve test aslında hiçbir şey ölçmüyordu.
 *
 * Saat 14:00Z seçildi: yazın 10:00, kışın 09:00 ET — ikisinde de aynı takvim
 * günü. Alpaca gün barlarını gece yarısı civarına damgalıyor ve o damga yaz
 * saatinde bir gün, kış saatinde başka bir gün okunabiliyor; testin ölçtüğü
 * şey DST değil.
 */
/* TABAN SON HAFTA İÇİ GÜNÜ (31 Ekim): hafta sonu işlemi artık gece seansı
   sayılıyor ve fiyat olarak kullanılmıyor (`isOvernightTrade`); "bugün"
   cumartesiyse bu dosyanın senaryoları gece seansına düşüyordu. */
const DAY_MS = 86_400_000;
const weekdayBase = (() => {
  const day = new Date().getUTCDay();
  return Date.now() - (day === 6 ? 1 : day === 0 ? 2 : 0) * DAY_MS;
})();
const etDay = (offsetDays: number) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(weekdayBase + offsetDays * DAY_MS));

const at = (offsetDays: number) => `${etDay(offsetDays)}T14:00:00Z`;

const bar = (t: string, o: number, h: number, l: number, c: number, v: number) => ({
  t, o, h, l, c, v,
});

const snapshot = (payload: unknown) =>
  withFetch(
    async () => Response.json(payload),
    () => getSnapshots(["MRNA"], 15),
  );

test("açılış öncesinde gün barı DÜNÜN — alanları da dünün, o yüzden boş", async () => {
  /* Karar kaydındaki ölçümün şekli: fiyat bu sabahın ön seansından,
     gün barı DÜNKÜ seanstan, önceki gün barı ondan bir önceki gün. */
  const result = await snapshot({
    snapshots: {
      MRNA: {
        latestTrade: { p: 154.65, t: at(0) },
        dailyBar: bar(at(-1), 170.1, 176.4, 168.2, 174.38, 199_300_000),
        prevDailyBar: bar(at(-2), 61.2, 63.9, 60.8, 62.96, 88_000_000),
      },
    },
  });

  assert.ok(result.ok);
  const quote = result.data.MRNA;
  assert.equal(quote.price, 154.65);
  // Referans kapanış DÜNÜN kapanışı (174,38), önceki günün 62,96'sı değil.
  assert.equal(quote.prevClose, 174.38);
  assert.ok(quote.changePct !== null && quote.changePct < 0);
  assert.ok(Math.abs(quote.changePct! + 11.31) < 0.05);
  // Dünün gün barından gelen alanlar bu sabahı anlatmıyor.
  assert.equal(quote.open, null);
  assert.equal(quote.high, null);
  assert.equal(quote.low, null);
  assert.equal(quote.volume, null);
});

test("seans içinde gün barı bugünün — alanlar dolu", async () => {
  const result = await snapshot({
    snapshots: {
      MRNA: {
        latestTrade: { p: 158.4, t: at(0) },
        dailyBar: bar(at(0), 155.0, 159.2, 154.1, 158.4, 42_000_000),
        prevDailyBar: bar(at(-1), 170.1, 176.4, 168.2, 174.38, 199_300_000),
      },
    },
  });

  assert.ok(result.ok);
  const quote = result.data.MRNA;
  assert.equal(quote.prevClose, 174.38);
  assert.equal(quote.open, 155.0);
  assert.equal(quote.high, 159.2);
  assert.equal(quote.low, 154.1);
  assert.equal(quote.volume, 42_000_000);
});

test("ölü sembolün değişimi bilinmiyor, fiyatı duruyor", async () => {
  const result = await snapshot({
    snapshots: {
      MRNA: {
        latestTrade: { p: 0.42, t: "2021-03-04T15:41:00Z" },
        dailyBar: bar("2021-03-04T05:00:00Z", 0.5, 0.55, 0.4, 0.42, 12_000),
        prevDailyBar: bar("2021-03-03T05:00:00Z", 0.6, 0.62, 0.55, 0.58, 20_000),
      },
    },
  });

  assert.ok(result.ok);
  const quote = result.data.MRNA;
  assert.equal(quote.price, 0.42);
  assert.equal(quote.change, null);
  assert.equal(quote.changePct, null);
});

test("gece işleminde kapanış yoksa veya gün barı ileri sarıldıysa güncel fiyat uydurulmaz", async () => {
  const status = getMarketStatus(new Date("2026-12-08T02:30:00Z"));
  for (const dailyBar of [undefined, bar("2026-12-08T05:00:00Z", 1, 2, 1, 2, 2)]) {
    const result = await withFetch(
      async () => Response.json({ MRNA: { latestTrade: { p: 99, t: "2026-12-08T02:15:00Z" }, dailyBar } }),
      () => getSnapshots(["MRNA"], 15, { status }),
    );
    assert.equal(result.ok, false);
  }
});

test("anlık görüntüde fiyat ve saat aynı işlemden gelir, başka sembol ve gelecek işlem reddedilir", async () => {
  const status = getMarketStatus(new Date("2026-12-08T16:00:00Z"));
  const result = await withFetch(
    async () => Response.json({
      AAPL: {
        latestTrade: { t: "2026-12-08T15:59:00Z" },
        minuteBar: bar("2026-12-08T15:47:00Z", 10, 12, 9, 11, 50),
        prevDailyBar: bar("2026-12-08T05:00:00Z", 8, 10, 7, 10, 200),
      },
      TSM: { symbol: "2330.TW", latestTrade: { p: 10, t: "2026-12-08T15:30:00Z" } },
      SKHY: { latestTrade: { p: 12, t: "2026-12-09T15:30:00Z" } },
      BAD: { latestTrade: { p: -1, t: "2026-12-08T15:30:00Z" } },
    }),
    () => getSnapshots(["AAPL", "TSM", "SKHY", "BAD"], 15, { status }),
  );
  assert.ok(result.ok);
  assert.deepEqual(Object.keys(result.data), ["AAPL"]);
  assert.equal(result.data.AAPL.price, 11);
  assert.equal(result.data.AAPL.tradedAt?.toISOString(), "2026-12-08T15:47:00.000Z");
  assert.equal(result.data.AAPL.prevClose, null);
  assert.equal(result.data.AAPL.changePct, null);
});

test("tatil dönüşünde son yarım gün barı 13.00 ET sonrası işlem sayılmaz", async () => {
  const status = getMarketStatus(new Date("2026-12-28T02:30:00Z"), [
    { date: "2026-12-24", earlyCloseEt: "13:00", nameTr: "", nameEn: "" },
    { date: "2026-12-25", earlyCloseEt: null, nameTr: "", nameEn: "" },
  ]);
  const result = await withFetch(
    async () => Response.json({ MRNA: {
      latestTrade: { p: 99, t: "2026-12-28T02:15:00Z" },
      dailyBar: bar("2026-12-24T05:00:00Z", 9, 11, 9, 11, 3000),
      prevDailyBar: bar("2026-12-23T05:00:00Z", 9, 10, 9, 10, 5000),
    } }),
    () => getSnapshots(["MRNA"], 15, { status }),
  );
  assert.ok(result.ok);
  assert.equal(result.data.MRNA.price, 11);
  assert.equal(result.data.MRNA.changePct, 10);
  assert.equal(quoteBasis(result.data.MRNA, status), "session");
});

test("ayrılma günü: anlık görüntünün ham önceki kapanışı düzeltilmiş barla değişir, öteki sembole dokunulmaz", async () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  const day = etDay(0);
  const snap = {
    latestTrade: { p: 250, t: `${day}T15:00:00Z` },
    dailyBar: { o: 245, h: 251, l: 244, c: 250, v: 10, t: `${day}T14:30:00Z` },
    prevDailyBar: { o: 460, h: 466, l: 459, c: 464.42, v: 10, t: `${etDay(-1)}T15:00:00Z` },
  };
  const result = await withFetch(async (input) => {
    const url = String(input);
    if (url.includes("corporate-actions")) return json({ corporate_actions: { spin_offs: [{ source_symbol: "AAA", new_symbol: "AAAN", ex_date: day }] } });
    if (url.includes("/bars")) return json({ bars: { AAA: [{ o: 243, h: 244, l: 242, c: 243.41, v: 10, t: `${etDay(-1)}T15:00:00Z` }] } });
    return json({ AAA: snap, BBB: snap });
  }, () => getSnapshots(["AAA", "BBB"], 0));
  assert.ok(result.ok);
  assert.equal(result.data.AAA.prevClose, 243.41);
  assert.equal(result.data.BBB.prevClose, 464.42);
});
