import test from "node:test";
import assert from "node:assert/strict";
import { dayMove, portfolioDay, saleDayMove, symbolDays, type DayQuote } from "../lib/portfolio";

/**
 * Portföyün günlük değişimi — yalnızca seansı kanıtlanan kotasyon
 * (lib/portfolio.ts → "Günlük değişim").
 *
 * Rakamlar 24 Aralık 2026 denetiminden (sahte sağlayıcı, 13 Kasım 2026 seans
 * içi): ZETA 17,42 $, önceki kapanış 17,90 $.
 */

const SESSION = "2026-11-13";
const near = (actual: number | null | undefined, expected: number, eps = 1e-9) =>
  assert.ok(actual !== null && actual !== undefined && Math.abs(actual - expected) <= eps, `${actual} ≉ ${expected}`);

const quote = (price: number, prevClose: number | null, proven = true): DayQuote => ({
  price,
  change: prevClose === null ? null : price - prevClose,
  changePct: prevClose === null ? null : (price / prevClose - 1) * 100,
  prevClose,
  proven,
});
const ZETA = quote(17.42, 17.9);
const lot = (id: string, symbol: string, quantity: number, costUsd: number, boughtAt: string) => ({ id, symbol, quantity, costUsd, boughtAt });

test("kanıtlanmayan kotasyon değişim vermez", () => {
  const old = { quantity: 10, costUsd: 90, boughtAt: "2026-05-04" };
  const none = { changeUsd: null, changePct: null };
  assert.deepEqual(dayMove(old, quote(102, 100, false), SESSION), none);
  assert.deepEqual(dayMove(old, quote(102, null), SESSION), none, "önceki kapanış bilinmiyor: sıfır değil, yok");
  assert.deepEqual(dayMove(old, null, SESSION), none);
  assert.deepEqual(dayMove(old, quote(102, 100), SESSION), { changeUsd: 20, changePct: quote(102, 100).changePct });
  /* Bugün alınan parti de kanıtsız fiyatla ölçülmez. */
  assert.deepEqual(dayMove({ quantity: 10, costUsd: 90, boughtAt: SESSION }, quote(102, 100, false), SESSION), none);
});

test("bugün alınan parti dünkü kapanıştan değil kendi maliyetinden ölçülür", () => {
  const bought = dayMove({ quantity: 100, costUsd: 20, boughtAt: SESSION }, ZETA, SESSION);
  near(bought.changeUsd, -258);
  near(bought.changePct, -12.9);
  /* Kazançta da ters dönüyordu: kart −19,20 $ derken parti +16,80 $ kârda. */
  near(dayMove({ quantity: 40, costUsd: 17, boughtAt: SESSION }, ZETA, SESSION).changeUsd, 16.8);
  /* İlk işlem günü: önceki kapanış yok ama maliyet belli. */
  near(dayMove({ quantity: 10, costUsd: 20, boughtAt: SESSION }, quote(21, null), SESSION).changeUsd, 10);
  /* Hafta sonu ve gece anlatılan seans önceki işlem günü: alış günü ondan sonra. */
  near(dayMove({ quantity: 100, costUsd: 20, boughtAt: "2026-11-14" }, ZETA, SESSION).changeUsd, -258);
  /* Dün alınan parti önceki kapanıştan ölçülmeye devam eder. */
  near(dayMove({ quantity: 100, costUsd: 20, boughtAt: "2026-11-12" }, ZETA, SESSION).changeUsd, -48);
});

test("toplam: değişim ve taban aynı kuralla; −1,58 $ değil −211,58 $", () => {
  /* Öteki 13 parti tek kalemde: değer 12.483,22 $, günlük değişim +46,42 $. */
  const lots = [lot("d", "DIGER", 1, 9000, "2026-01-05"), lot("z", "ZETA", 100, 20, SESSION)];
  const quotes = new Map([["DIGER", quote(12_483.22, 12_436.8)], ["ZETA", ZETA]]);
  const { days, day } = portfolioDay({ lots, sales: [], quotes, sessionDate: SESSION });
  near(day.changeUsd, -211.58, 1e-6);
  near(day.changePct, (-211.58 / 14_436.8) * 100, 1e-6);
  assert.equal(day.covered, 2);
  assert.equal(day.excluded, 0);
  assert.equal(day.partial, false);
  near(days.get("z")?.changeUsd, -258);
});

test("seans günü satılanlar günün toplamına girer; aynı gün alınıp satılan kendi maliyetinden", () => {
  const nvda = { symbol: "NVDA", quantity: 14, priceUsd: 180, costUsd: 187.857142, boughtAt: "2026-03-02", soldAt: SESSION };
  const wmt = { symbol: "WMT", quantity: 10, priceUsd: 101.3, costUsd: 109.34, boughtAt: "2026-02-02", soldAt: SESSION };
  const zeta = { symbol: "ZETA", quantity: 40, priceUsd: 17.42, costUsd: 17, boughtAt: SESSION, soldAt: SESSION };
  near(saleDayMove(nvda, quote(179.8, 178.67), SESSION)?.changeUsd, 18.62);
  near(saleDayMove(wmt, quote(101.2, 104.9), SESSION)?.changeUsd, -36);
  near(saleDayMove(zeta, null, SESSION)?.changeUsd, 16.8, 1e-9);

  const lots = [lot("d", "DIGER", 1, 9000, "2026-01-05"), lot("z", "ZETA", 100, 20, SESSION)];
  const quotes = new Map([
    ["DIGER", quote(12_483.22, 12_436.8)],
    ["ZETA", ZETA],
    ["NVDA", quote(179.8, 178.67)],
    ["WMT", quote(101.2, 104.9)],
  ]);
  /* Önceki seansın satışı bugünün toplamına girmez. */
  const old = { ...nvda, soldAt: "2026-11-12" };
  const { day } = portfolioDay({ lots, sales: [old, nvda, wmt, zeta], quotes, sessionDate: SESSION });
  near(day.changeUsd, -212.16, 1e-6);
  const base = 14_436.8 + 14 * 178.67 + 10 * 104.9 + 40 * 17;
  near(day.changePct, (-212.16 / base) * 100, 1e-6);
  assert.equal(day.sold, 3);
  assert.deepEqual(day.soldExcluded, []);
  assert.equal(day.partial, false);
});

test("önceki kapanışı bilinmeyen satış uydurulmaz: toplam kısmi", () => {
  const lots = [lot("a", "MU", 10, 90, "2026-05-04")];
  const sale = { symbol: "NVDA", quantity: 5, priceUsd: 180, costUsd: 150, boughtAt: "2026-05-04", soldAt: SESSION };
  const run = (nvda: DayQuote | null) =>
    portfolioDay({ lots, sales: [sale], quotes: new Map([["MU", quote(102, 100)], ...(nvda ? [["NVDA", nvda] as const] : [])]), sessionDate: SESSION }).day;
  for (const day of [run(null), run(quote(179, null))]) {
    near(day.changeUsd, 20);
    assert.equal(day.sold, 0);
    assert.deepEqual(day.soldExcluded, ["NVDA"]);
    assert.equal(day.partial, true);
  }
});

test("satış listesi okunamadıysa toplam kısmi sayılır, satış yok denmez", () => {
  const lots = [lot("a", "MU", 10, 90, "2026-05-04")];
  const { day } = portfolioDay({ lots, sales: null, quotes: new Map([["MU", quote(102, 100)]]), sessionDate: SESSION });
  near(day.changeUsd, 20);
  assert.equal(day.partial, true);
  assert.deepEqual(day.soldExcluded, []);
});

test("kapsanmayan pozisyon sayılır, oran yalnız kapsananlardan", () => {
  const lots = [lot("a", "MU", 10, 90, "2026-05-04"), lot("b", "AMD", 10, 90, "2026-05-04"), lot("c", "YOKXA", 5, 100, "2026-05-04")];
  const quotes = new Map([["MU", quote(102, 100)], ["AMD", quote(99, 100)]]);
  const { days, day } = portfolioDay({ lots, sales: [], quotes, sessionDate: SESSION });
  near(day.changeUsd, 10);
  near(day.changePct, (10 / 2000) * 100);
  assert.equal(day.covered, 2);
  assert.equal(day.excluded, 1);
  assert.equal(day.partial, true);
  assert.deepEqual(days.get("c"), { changeUsd: null, changePct: null });
  assert.equal(portfolioDay({ lots: [lots[2]!], sales: [], quotes, sessionDate: SESSION }).day.changePct, null);
});

test("sembol satırı: aynı hissenin eski ve bugünkü partisi tek yüzdeye iner", () => {
  /* Ana sayfa kartı sembol başına tek satır basıyor; iki partinin yüzdesi
     artık farklı (eskisi önceki kapanıştan, yenisi maliyetinden). */
  const lots = [lot("a", "ZETA", 100, 10, "2026-05-04"), lot("b", "ZETA", 100, 20, SESSION), lot("c", "MU", 1, 90, "2026-05-04")];
  const quotes = new Map([["ZETA", ZETA], ["MU", quote(102, 100)]]);
  const { days } = portfolioDay({ lots, sales: [], quotes, sessionDate: SESSION });
  const merged = symbolDays(lots.map((l) => ({ ...l, valueUsd: l.quantity * quotes.get(l.symbol)!.price })), days);
  const pct = (-48 - 258) / (100 * 17.9 + 100 * 20) * 100;
  near(merged.get("a")?.changePct, pct);
  near(merged.get("b")?.changePct, pct);
  near(merged.get("a")?.changeUsd, -48);
  near(merged.get("b")?.changeUsd, -258);
  near(merged.get("c")?.changePct, 2);
});
