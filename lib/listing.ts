import { canonicalSymbol } from "./symbols";

/**
 * KOTASYON EŞLEMESİ (24 Aralık 2026): ABD'de alınıp satılan birim ile veri
 * sağlayıcısının kaydı aynı menkul kıymet mi, değilse aradaki kat ne?
 *
 * Finnhub ABD sembolü sorulunca şirketin ANA kotasyonunu döndürüyor: TSM
 * sorulunca 2330.TW, SHEL sorulunca SHEL.L, BRK.B sorulunca BRK.A. Profil,
 * metrik ve takvim uçlarının üçü de böyle. Site eskiden kod tutmayan yanıtı
 * bütünüyle reddediyordu; sonuç canlıda ölçüldü (24 Aralık): 34 endeks üyesinin
 * piyasa değeri ve F/K'si boş, TSM ile ASML'nin yerel para tutarları `$` ile
 * basılı, TSM'nin bilançosu takvimde hiç yok, BRK.B'nin çeyrek kârı A payının
 * tutarıyla (8.909,54 $) duruyordu.
 *
 * Bu dosya eşlemenin tek kaynağı. Yalnız BELGEYLE doğrulanan oran yazılır;
 * oranı bilinmeyen ADS'de tutar hesaplanmaz, boş kalır.
 */
export type Listing = {
  /** Sağlayıcının bu sembol için döndürdüğü kod. */
  code: string;
  /** ABD'de adi payın kendisi işlem görüyor; ADS etiketi yazılmaz. */
  direct?: true;
  /** ABD'de işlem gören bir birim kaç adi pay (ADS oranı ya da sınıf katı). */
  perUnit: number;
  /** Raporlama para birimi. Sağlayıcının hisse başı tutarları bu parada. */
  currency: string;
  /** Sağlayıcının ülke kodu; profil satırı bununla karşılaştırılır. */
  country: string;
  /**
   * Takvim ve sürpriz satırlarındaki HBK hangi birimde: adi pay ("share") ya da
   * ABD birimi ("unit"). Metrik ucundaki hisse başı tutarlar HER ZAMAN adi pay
   * başına: PDD'nin son çeyreği takvimde 21,04 CNY (bir ADS), metrikte 5,01 CNY
   * (bir adi pay) ve bir ADS dört adi pay.
   */
  rows: "share" | "unit";
  /**
   * Sağlayıcının pay adedi şirketin tamamını saymıyorsa belgedeki adet.
   * NVO'da yalnız B payı, BIDU ve SE'de yalnız A sınıfı geliyor (piyasa değeri
   * %7-23 eksik), TM ve SAP'ta şirketin kendi elindeki paylar da sayılıyor
   * (%6-25 fazla). Belge `asOf`tan 15 ay sonra eskir (`outstandingShares`).
   */
  outstanding?: { shares: number; asOf: string };
  /**
   * Sağlayıcının son on iki ay HBK'si bu şirkette yanlış ya da eksik; onun
   * yerine açıklanan son dört çeyrek toplanır (`trailingEps`).
   */
  trailing?: "rows";
};

const LISTINGS = new Map<string, Listing>([
  /* ---- ADS: oran ihraççının SEC belgesinden, 24 Aralık 2026'da okundu ----
     Adresler https://www.sec.gov/Archives/edgar/data/ altında. */
  // 1046179/000162828026025362/exhibit21.htm
  ["TSM", { code: "2330.TW", perUnit: 5, currency: "TWD", country: "TW", rows: "share" }],
  // 2120882/000119312526299963/d32785d424b4.htm
  ["SKHY", { code: "000660.KS", perUnit: 0.1, currency: "KRW", country: "KR", rows: "share" }],
  // 1973239/000197323926000161/a993armgm-depositarysnot.htm
  ["ARM", { code: "ARM", perUnit: 1, currency: "USD", country: "GB", rows: "unit" }],
  // 1737806/000110465926130116/tm2630261d1_ex99-1.htm
  ["PDD", { code: "PDD", perUnit: 4, currency: "CNY", country: "IE", rows: "unit" }],
  // 1577552/000110465926130115/tm2630263d1_ex99-1.htm
  ["BABA", { code: "BABA", perUnit: 8, currency: "CNY", country: "HK", rows: "unit" }],
  // 353278/000035327826000012/exhibit21descriptionofther.htm
  ["NVO", { code: "NOVO B.CO", perUnit: 1, currency: "DKK", country: "DK", rows: "share",
    // 353278/000117184326008244/f6k_122326.htm: 4.465.000.000 A+B eksi 63.583.131 kendi payı
    outstanding: { shares: 4_401_416_869, asOf: "2026-12-22" } }],
  // 1306965/000117184326006962/exh_991.htm
  ["SHEL", { code: "SHEL.L", perUnit: 2, currency: "USD", country: "GB", rows: "share" }],
  // 1000184/000110465926020058/R1.htm
  ["SAP", { code: "SAP.DE", perUnit: 1, currency: "EUR", country: "DE", rows: "share",
    // 1000184/000110465926118617/tm2628113d1_ex99-1.htm: 3Ç 2026 ağırlıklı ORTALAMASI,
    // kendi payları hariç. Dönem sonu adedi belgede yok; ortalama sağlayıcının
    // kendi paylarını da sayan 1.228,5 milyonundan gerçeğe yakın.
    outstanding: { shares: 1_150_000_000, asOf: "2026-09-30" } }],
  // 1549802/000119312526464688/d179042dex991.htm
  ["JD", { code: "9618.HK", perUnit: 2, currency: "CNY", country: "CN", rows: "share" }],
  // 1110646/000110465926129894/tm2630023d1_ex99-1.htm
  ["NTES", { code: "NTES", perUnit: 5, currency: "CNY", country: "HK", rows: "unit" }],
  // 1329099/000119312526462286/d767848dex991.htm
  ["BIDU", { code: "BIDU", perUnit: 8, currency: "CNY", country: "CN", rows: "unit",
    // 1329099/000119312526109289/d38065d20f.htm (A + B)
    outstanding: { shares: 2_722_014_080, asOf: "2025-12-31" } }],
  // 1703399/000114036126015366/ef20067274_20f.htm
  ["SE", { code: "SE", perUnit: 1, currency: "USD", country: "SG", rows: "unit",
    outstanding: { shares: 611_034_168, asOf: "2025-12-31" } }],
  // 1089113/000162828026070495/exhibita1-scheduleto.htm
  ["HSBC", { code: "HSBA.L", perUnit: 5, currency: "USD", country: "GB", rows: "share",
    // Sağlayıcı 2,34 $ diyor, dört çeyreğin toplamı 1,67 $; çeyrek serisi boş.
    trailing: "rows" }],
  // 313807/000031380726000006/a31122025bpxex2descripti.htm
  ["BP", { code: "BP.L", perUnit: 6, currency: "USD", country: "GB", rows: "share" }],
  // 313838/000119312526274893/d28719dex22.htm
  ["SONY", { code: "6758.T", perUnit: 1, currency: "JPY", country: "JP", rows: "share",
    // −20,5 ¥, ayrılan finans kolunun durdurulan faaliyet zararını içeriyor;
    // süren işlerin dört çeyreği 212 ¥.
    trailing: "rows" }],
  // 1094517/000119312526264811/d101983d20f.htm
  ["TM", { code: "7203.T", perUnit: 10, currency: "JPY", country: "JP", rows: "share",
    // 1094517/000119312526448368/d87505dex992.htm: ihraç edilen eksi kendi payları
    outstanding: { shares: 11_778_247_313, asOf: "2026-09-30" } }],
  // 217410/000021741026000007/a024-descriptionofsecuri.htm
  ["UL", { code: "ULVR.L", perUnit: 1, currency: "EUR", country: "GB", rows: "share" }],
  // 863064/000162828026009531/ex02-1descripsecurities2025.htm
  ["RIO", { code: "RIO.L", perUnit: 1, currency: "USD", country: "GB", rows: "share" }],
  // 811809/000119312526354647/bhp-ex2_1.htm
  ["BHP", { code: "BHP.AX", perUnit: 2, currency: "USD", country: "AU", rows: "share" }],
  // 1269238/000119312526183379/d27369d20f.htm
  ["TCOM", { code: "9961.HK", perUnit: 1, currency: "CNY", country: "SG", rows: "share" }],
  // 1736541/000110465926041765/nio-20251231x20f.htm
  ["NIO", { code: "NIO", perUnit: 1, currency: "CNY", country: "CN", rows: "unit" }],

  /* ---- Doğrudan kotasyon: ABD'de işlem gören, adi payın kendisi ---- */
  // 937966/000162828026011378/exhibit21.htm
  ["ASML", { direct: true, code: "ASML.AS", perUnit: 1, currency: "EUR", country: "NL", rows: "share",
    // Metrik serisi altı aylık ve bir çeyrek geride (27,0 €; son dört çeyrek 35,0 €).
    trailing: "rows" }],
  // 901832/000165495426000792/a2714r.htm (2 Şubat 2026'ya kadar 0,5 paylık ADS idi)
  ["AZN", { direct: true, code: "AZN.L", perUnit: 1, currency: "USD", country: "GB", rows: "share" }],
  // 1639920/000162828026006874/ck0001639920-20251231.htm
  ["SPOT", { direct: true, code: "SPOT", perUnit: 1, currency: "EUR", country: "LU", rows: "unit" }],
  // 1075124/000119312526201824/d139216dex991.htm
  ["TRI", { direct: true, code: "TRI.TO", perUnit: 1, currency: "USD", country: "CA", rows: "share" }],
  // 1468522/000162828026064381/fer-20251231.htm
  ["FER", { direct: true, code: "FER.MC", perUnit: 1, currency: "EUR", country: "NL", rows: "share",
    trailing: "rows" }],
  // 1650107/000165010726000029/R1.htm
  ["CCEP", { direct: true, code: "CCEP", perUnit: 1, currency: "EUR", country: "GB", rows: "unit" }],

  /* ---- ABD'li şirketin öteki pay sınıfı ----
     Sağlayıcı iki sınıfa tek kayıt tutuyor. Aşağıdaki sınıfların kâr ve
     temettü hakkı eşit; tek fark BRK'de: bir A payı 1.500 B payı eder. */
  ["BRK.B", { code: "BRK.A", perUnit: 1 / 1500, currency: "USD", country: "US", rows: "share" }],
  ["GOOG", { code: "GOOGL", perUnit: 1, currency: "USD", country: "US", rows: "share" }],
  ["FOX", { code: "FOXA", perUnit: 1, currency: "USD", country: "US", rows: "share" }],
  ["NWS", { code: "NWSA", perUnit: 1, currency: "USD", country: "US", rows: "share" }],
]);

/** Belgeyle doğrulanmış eşleme; yoksa null. */
export function listingOf(symbol: string): Listing | null {
  return LISTINGS.get(canonicalSymbol(symbol)) ?? null;
}

/** Bir ADS kaç adi pay? ADS olmayan ya da oranı belgesiz sembolde null. */
export function ordinarySharesPerAds(symbol: string): number | null {
  const listing = listingOf(symbol);
  return listing && !listing.direct && listing.country !== "US" ? listing.perUnit : null;
}

/** Sağlayıcının tarih aralığı takviminde görünmeyen semboller: takvim ABD
 * kodlarıyla dönüyor, ana borsasıyla kayıtlı şirket ancak adıyla sorulunca
 * geliyor (24 Aralık 2026: 23 Şubat 2027 için 199 satır, HSBC ve FER yok). */
export const ASKED_BY_NAME = [...LISTINGS].flatMap(([symbol, listing]) =>
  isHomeCode(listing.code) || symbol === "BRK.B" ? [symbol] : []);

/** Aynı kodu mu söylüyorlar? Boşluk ve tire yazımı fark yaratmaz (NOVO B.CO). */
const sameCode = (a: string, b: string) =>
  canonicalSymbol(a).replace(/[\s-]/g, "") === canonicalSymbol(b).replace(/[\s-]/g, "");

/** Sağlayıcının yanıtındaki kod sorulan sembole mi ait? */
export function matchesListingCode(symbol: string, code: unknown): boolean {
  if (typeof code !== "string" || code.trim() === "") return false;
  const listing = listingOf(symbol);
  return sameCode(symbol, code) || (listing !== null && sameCode(listing.code, code));
}

/**
 * Sağlayıcı şirketi BAŞKA bir ülkenin borsasıyla mı anlatıyor? Kodun sonunda
 * borsa eki olur (`.TW`, `.L`, `.AS`). Pay sınıfı harfi (`BRK.A`) ek değildir.
 */
export function isHomeCode(code: unknown): code is string {
  return typeof code === "string" && /\.[A-Z]{1,3}$/i.test(code.trim()) && !/\.[A-D]$/i.test(code.trim());
}

const TRADING_CURRENCY: Record<string, string> = {
  AS: "EUR", BR: "EUR", DE: "EUR", HE: "EUR", IR: "EUR", LS: "EUR", MC: "EUR", MI: "EUR", PA: "EUR", VI: "EUR",
  L: "GBP", SW: "CHF", CO: "DKK", ST: "SEK", OL: "NOK", TO: "CAD", V: "CAD", AX: "AUD", T: "JPY", HK: "HKD",
  TW: "TWD", TWO: "TWD", KS: "KRW", KQ: "KRW", NS: "INR", BO: "INR", SI: "SGD", SA: "BRL", MX: "MXN", JO: "ZAR",
};

/** Piyasa değerinin para birimi: raporlama değil, döndürülen kotasyonun İŞLEM
 * parası (SHEL.L doları raporlar, değeri sterlin). Tanınmayan borsada null. */
export function capCurrency(code: string): string | null {
  if (!isHomeCode(code)) return "USD";
  return TRADING_CURRENCY[code.trim().toUpperCase().split(".").pop()!] ?? null;
}

const DAY = 86_400_000;

/** Belgedeki adet; 15 aydan eskiyse null (yıllık rapor yenilenmiş olmalı). */
export function outstandingShares(listing: Listing, now = Date.now()): number | null {
  if (!listing.outstanding) return null;
  return now - Date.parse(listing.outstanding.asOf) <= 456 * DAY ? listing.outstanding.shares : null;
}

/** Belgedeki pay adedi iki aydan kısa sürede eskiyecek semboller (cron raporu). */
export function expiringShares(now = Date.now()): string[] {
  return [...LISTINGS].flatMap(([symbol, listing]) =>
    listing.outstanding && outstandingShares(listing, now + 60 * DAY) === null ? [symbol] : []);
}

/** Kâr rakamını bir ABD birimine taşıyan SINIF katı. ADS'lerde 1: şirket
 * sonucunu kendi parasıyla açıklar ve öyle gösterilir. */
export function classFactor(symbol: string): number {
  const listing = listingOf(symbol);
  return listing?.country === "US" ? listing.perUnit : 1;
}

/** Çeyrek satırlarının tutarı kaç birimlik: sınıf çevrimi satırda yapıldıysa
 * ya da satır zaten ABD birimi başınaysa `perUnit` bir daha uygulanmaz
 * (BRK.B'nin ileri F/K'sı bu yüzden 38.147 çıkmıştı). */
export function rowUnits(symbol: string): number {
  const listing = listingOf(symbol);
  return listing && (listing.country === "US" || listing.rows === "unit") ? listing.perUnit : 1;
}

/**
 * Son on iki ayın hisse başı kârı, adi pay başına ve raporlama parasında.
 * `rows` istenen şirkette dört ARDIŞIK ve taze çeyrek şart; yoksa null, çünkü
 * sağlayıcının tek sayısı orada zaten yanlış.
 */
export function trailingEps(
  listing: Listing | null,
  reported: number | null,
  rows: readonly { period: string; epsActual: number | null }[],
  now = Date.now(),
): number | null {
  if (listing?.trailing !== "rows") return reported;
  const last = [...rows].sort((a, b) => b.period.localeCompare(a.period)).slice(0, 4);
  if (last.length < 4 || last.some((row) => row.epsActual === null || !Number.isFinite(row.epsActual))) return null;
  const at = last.map((row) => Date.parse(row.period));
  if (!(now - at[0] <= 200 * DAY) || at.some((t, i) => i > 0 && !(at[i - 1] - t >= 80 * DAY && at[i - 1] - t <= 100 * DAY))) return null;
  const sum = last.reduce((total, row) => total + row.epsActual!, 0);
  return listing.rows === "unit" ? sum / listing.perUnit : sum;
}
