import test from "node:test";
import assert from "node:assert/strict";
import { directoryLede, orderPhrase, phoneSortPills, SORT_PILL_LABEL, splitCount } from "../lib/company-list";
import tr from "../lib/i18n/dictionaries/tr";
import en from "../lib/i18n/dictionaries/en";
import { formatMoneyCompact } from "../lib/utils";

/** Şirketler listesinin telefon kararları (lib/company-list.ts). */

const TR = tr.companyList;
const EN = en.companyList;

test("açılış cümlesi: bütün dizin, varsayılan sıra", () => {
  assert.equal(
    directoryLede({ count: 533, group: null, query: "", sort: "cap", dir: "desc" }, TR),
    "Takip edilen {n} şirket, piyasa değerine göre",
  );
  assert.equal(
    directoryLede({ count: 533, group: null, query: "", sort: "cap", dir: "desc" }, EN),
    "{n} tracked companies, by market cap",
  );
});

test("açılış cümlesi sektörü ve sıralamanın yönünü söyler", () => {
  assert.equal(
    directoryLede({ count: 533, group: "Teknoloji", query: "", sort: "degisim", dir: "asc" }, TR),
    "Teknoloji sektöründe {n} şirket, bugün en çok düşenler önde",
  );
  assert.equal(
    directoryLede({ count: 533, group: "Technology", query: "", sort: "hafta", dir: "desc" }, EN),
    "{n} companies in Technology, biggest weekly gainers first",
  );
});

test("arama sektörden önce gelir", () => {
  assert.equal(
    directoryLede({ count: 533, group: "Teknoloji", query: "nvidia", sort: "cap", dir: "desc" }, TR),
    "Aramayla eşleşen {n} şirket, piyasa değerine göre",
  );
});

test("sektör adındaki kalıp karakterleri replace diline girmez", () => {
  assert.equal(
    directoryLede({ count: 533, group: "$& Grup", query: "", sort: "cap", dir: "desc" }, TR),
    "$& Grup sektöründe {n} şirket, piyasa değerine göre",
  );
});

test("her sıralama ve yön için iki dilde de ifade var", () => {
  for (const sort of ["cap", "hacim", "fiyat", "degisim", "hafta"] as const) {
    for (const dir of ["asc", "desc"] as const) {
      assert.ok(orderPhrase(sort, dir, TR).length > 0, `${sort}:${dir} tr`);
      assert.ok(orderPhrase(sort, dir, EN).length > 0, `${sort}:${dir} en`);
      assert.notEqual(orderPhrase(sort, dir, TR), orderPhrase(sort, dir === "asc" ? "desc" : "asc", TR));
    }
  }
});

test("tek şirkette İngilizce tekil, Türkçe aynı", () => {
  assert.equal(
    directoryLede({ count: 1, group: null, query: "solventum", sort: "cap", dir: "desc" }, EN),
    "{n} company matches your search, by market cap",
  );
  assert.equal(
    directoryLede({ count: 1, group: "Semiconductors", query: "", sort: "cap", dir: "desc" }, EN),
    "{n} company in Semiconductors, by market cap",
  );
  assert.equal(
    directoryLede({ count: 1, group: null, query: "solventum", sort: "cap", dir: "desc" }, TR),
    "Aramayla eşleşen {n} şirket, piyasa değerine göre",
  );
});

test("sayının iki yanı ayrılır", () => {
  assert.deepEqual(splitCount("Takip edilen {n} şirket"), ["Takip edilen ", " şirket"]);
  assert.deepEqual(splitCount("{n} tracked"), ["", " tracked"]);
  assert.deepEqual(splitCount("sayısız"), ["sayısız", ""]);
});

test("haplar: varsayılan sırada Piyasa Değeri etkin", () => {
  const pills = phoneSortPills("cap", "desc", true);
  assert.deepEqual(pills.map((p) => p.id), ["cap", "gainers", "losers", "week"]);
  assert.deepEqual(pills.filter((p) => p.active).map((p) => p.id), ["cap"]);
});

test("haplar: Artanlar ve Düşenler aynı ölçünün iki yönü", () => {
  const gainers = phoneSortPills("degisim", "desc", true);
  const losers = phoneSortPills("degisim", "asc", true);
  assert.deepEqual(gainers.filter((p) => p.active).map((p) => p.id), ["gainers"]);
  assert.deepEqual(losers.filter((p) => p.active).map((p) => p.id), ["losers"]);
  const target = losers.find((p) => p.id === "losers")!;
  assert.equal(target.sort, "degisim");
  assert.equal(target.dir, "asc");
});

test("haplar: haftalık veri yoksa Haftalık basılmaz, haftalığa diziliyse kalır", () => {
  assert.deepEqual(phoneSortPills("cap", "desc", false).map((p) => p.id), ["cap", "gainers", "losers"]);
  const week = phoneSortPills("hafta", "asc", false);
  assert.deepEqual(week.map((p) => p.id), ["cap", "gainers", "losers", "week"]);
  assert.deepEqual(week.filter((p) => p.active).map((p) => p.id), ["week"]);
});

test("haplar: fiyat ya da hacim sırasında hiçbir hap etkin değil", () => {
  assert.equal(phoneSortPills("fiyat", "desc", true).some((p) => p.active), false);
  assert.equal(phoneSortPills("hacim", "asc", true).some((p) => p.active), false);
});

test("haplar: Piyasalar ile Şirketler aynı kural ve aynı etiket (Piyasa Değeri iki yönde etkin)", () => {
  // Paylaşılan `?sirala=cap&yon=asc` adresinde de hap seçili görünür; bağlantı azalan yöne gider.
  const asc = phoneSortPills("cap", "asc", true);
  assert.deepEqual(asc.filter((p) => p.active).map((p) => p.id), ["cap"]);
  assert.equal(asc.find((p) => p.id === "cap")!.dir, "desc");
  // Endeks Bileşenleri'nin kendi sıra anahtarları (ad, katkı) hiçbir hapı etkin yapmaz.
  assert.equal(phoneSortPills("ad", "asc", true).some((p) => p.active), false);
  assert.equal(phoneSortPills("katki", "desc", true).some((p) => p.active), false);
  // Etiketler tek ad alanından: "Piyasa Değeri", "Artanlar", "Düşenler", "Haftalık".
  assert.deepEqual(
    asc.map((p) => tr.markets[SORT_PILL_LABEL[p.id]]),
    ["Piyasa Değeri", "Artanlar", "Düşenler", "Haftalık"],
  );
  assert.deepEqual(asc.map((p) => en.markets[SORT_PILL_LABEL[p.id]]), ["Market Cap", "Gainers", "Losers", "Weekly"]);
});

test("piyasa değeri kısaltılmış yazılır, boş değer tire", () => {
  // Liste hücresinin biçimi: telefon sütununa sığan kısa hâl.
  // Birim sayıdan kopmaz: aradaki boşluk bölünmez boşluk; karşılaştırmada düz.
  const plain = (text: string) => text.replace(/\s/gu, " ");
  assert.equal(plain(formatMoneyCompact(3.2e12, "tr")), "3,20 T $");
  assert.equal(plain(formatMoneyCompact(845e9, "tr")), "845 Mr $");
  assert.equal(formatMoneyCompact(null, "tr"), "–");
});
