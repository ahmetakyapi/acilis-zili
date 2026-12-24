import assert from "node:assert/strict";
import test from "node:test";
import { ASKED_BY_NAME, capCurrency, expiringShares, isHomeCode, listingOf, outstandingShares, trailingEps } from "../lib/listing";
import { rateFrom } from "../lib/usd-rate";

const now = Date.parse("2026-12-24T18:00:00Z");
const quarters = (values: (number | null)[], from = ["2026-09-30", "2026-06-30", "2026-03-31", "2025-12-31"]) =>
  values.map((epsActual, i) => ({ period: from[i], epsActual }));

test("borsa eki pay sınıfından ayrılır, değer kotasyonun işlem parasındadır", () => {
  assert.ok(isHomeCode("2330.TW") && isHomeCode("SHEL.L") && isHomeCode("7203.T") && isHomeCode("NOVO B.CO"));
  assert.equal(isHomeCode("BRK.A") || isHomeCode("BF.B") || isHomeCode("PDD") || isHomeCode(undefined), false);
  assert.equal(capCurrency("SHEL.L"), "GBP");
  assert.equal(capCurrency("BABA"), "USD");
  assert.equal(capCurrency("X.QQ"), null);
});

test("sağlayıcının yanlış saydığı on iki ay, dört ardışık çeyrekten toplanır", () => {
  const hsbc = listingOf("HSBC");
  assert.equal(trailingEps(listingOf("NVDA"), 9.31, [], now), 9.31);
  assert.ok(Math.abs(trailingEps(hsbc, 2.3393, quarters([0.4, 0.42, 0.45, 0.4]), now)! - 1.67) < 1e-9);
  assert.equal(trailingEps(hsbc, 2.3393, quarters([0.4, 0.42, 0.45]), now), null);
  assert.equal(trailingEps(hsbc, 2.3393, quarters([0.4, null, 0.45, 0.4]), now), null);
  // Unilever'ın satırları 2010'dan kalmaydı: bayat ve kopuk çeyrek toplanmaz.
  assert.equal(trailingEps(hsbc, 1, quarters([1, 1, 1, 1], ["2010-12-31", "2010-09-30", "2010-06-30", "2010-03-31"]), now), null);
  assert.equal(trailingEps(hsbc, 1, quarters([1, 1, 1, 1], ["2026-06-30", "2025-12-31", "2025-06-30", "2024-12-31"]), now), null);
});

test("belgedeki pay adedi 15 ay sonra kullanılmaz ve önceden haber verir", () => {
  const se = listingOf("SE")!;
  assert.equal(outstandingShares(se, now), 611_034_168);
  assert.equal(outstandingShares(se, Date.parse("2027-05-01")), null);
  assert.deepEqual(expiringShares(now), []);
  assert.ok(expiringShares(Date.parse("2027-02-15")).includes("SE"));
});

test("takvimde adıyla sorulması gerekenler ana borsa kodlu olanlardır", () => {
  assert.ok(ASKED_BY_NAME.includes("TSM") && ASKED_BY_NAME.includes("HSBC") && ASKED_BY_NAME.includes("BRK.B"));
  assert.equal(ASKED_BY_NAME.includes("BABA") || ASKED_BY_NAME.includes("GOOG"), false);
});

test("kurun yönü seriye göre döner, iki haftadan eski kur kullanılmaz", () => {
  assert.equal(rateFrom("EUR", { date: "2026-12-18", value: 1.0693 }, now)!.rate, 1.0693);
  assert.ok(Math.abs(rateFrom("TWD", { date: "2026-12-18", value: 33.14 }, now)!.rate - 1 / 33.14) < 1e-12);
  assert.equal(rateFrom("EUR", { date: "2026-12-01", value: 1.07 }, now), null);
  assert.equal(rateFrom("TRY", { date: "2026-12-18", value: 40 }, now), null);
});
