import test from "node:test";
import assert from "node:assert/strict";
import { packCurrent } from "../lib/providers";
import { getMarketStatus, type MarketHoliday } from "../lib/market-hours";
import { ok, type Quote } from "../lib/providers/types";

/**
 * "Bu paket ŞU ANI mı anlatıyor" — bildirilen hatanın testi.
 *
 * Şikâyet: SNDK sayfasında başlıkta 1.689,93 $ ("17:02 Güncellendi") yazarken
 * aynı ekrandaki 1G grafiği 18:15'e kadar bar taşıyordu ve son barın kapanışı
 * 1.711,24 $ idi. İki fiyat yan yana, aradaki fark yüzde 1,3.
 *
 * Sebep gün kontrolünün YETMEMESİ: paket bugüne aitti, yani `isSessionTrade`
 * doğru diyordu — ama yetmiş üç dakika önce çekilmişti. Next'in veri
 * önbelleği süresi dolmuş kaydı atmıyor, isteğe eski gövdeyi verip
 * tazelemeyi arkasında yapıyor.
 */

const HOLIDAYS: MarketHoliday[] = [];

/** ET yerel saatini UTC anına çevirir — eylülde EDT (-04:00). "HH:mm" da
    "HH:mm:ss" de kabul ediliyor; saniye ekini elle eklemek bir kez geçersiz
    tarih üretti ve test sessizce yanlış tarafa düştü. */
const edt = (dateStr: string, time: string) =>
  new Date(`${dateStr}T${time.length === 5 ? `${time}:00` : time}-04:00`);

const quote = (tradedAt: Date): Record<string, Quote> => ({
  SNDK: {
    symbol: "SNDK",
    price: 1689.93,
    change: 75.54,
    changePct: 4.68,
    open: null,
    high: null,
    low: null,
    prevClose: 1614.39,
    volume: null,
    tradedAt,
  },
});

/** Seans içi paket: işlem anı ve yanıt damgası ayrı ayrı verilebiliyor. */
const pack = (tradedAt: Date, fetchedAt: Date) =>
  ok(quote(tradedAt), "alpaca", { fetchedAt });

test("seans içinde taze paket güncel sayılır", () => {
  const now = edt("2026-09-18", "10:30");
  const status = getMarketStatus(now, HOLIDAYS);
  assert.equal(status.session, "regular");
  // Gecikmeli beslemede en yeni işlem ~15 dakika geride, yanıt az önce alındı.
  const taze = pack(edt("2026-09-18", "10:15"), edt("2026-09-18", "10:29:50"));
  assert.equal(packCurrent(taze, status, 15, now), true);
});

test("seans içinde ESKİ YANITLI paket güncel değildir — bildirilen hata", () => {
  const now = edt("2026-09-18", "10:30");
  const status = getMarketStatus(now, HOLIDAYS);
  /* Paket bugüne ait — gün kontrolü bunu geçiriyordu. Ama yanıt yetmiş üç
     dakika önce üretilmiş; ekranda "şu anki fiyat" diye o duruyordu. */
  const bayat = pack(edt("2026-09-18", "09:02"), edt("2026-09-18", "09:17"));
  assert.equal(packCurrent(bayat, status, 15, now), false);
});

test("pay ömrün üstüne ekleniyor, ömürle birlikte büyüyor", () => {
  const now = edt("2026-09-18", "10:30");
  const status = getMarketStatus(now, HOLIDAYS);
  const at = (ms: number) => new Date(now.getTime() - ms);
  // 15 sn ömür + 60 sn pay = 75 saniye tolerans.
  assert.equal(packCurrent(pack(at(0), at(70_000)), status, 15, now), true);
  assert.equal(packCurrent(pack(at(0), at(80_000)), status, 15, now), false);
  // Kapalıyken ömür 900 saniye; aynı paket orada sorulmuyor bile (aşağıda).
});

test("likiditesi düşük sembol bayat sayılmaz — ölçü yanıtın yaşı", () => {
  const now = edt("2026-09-18", "10:30");
  const status = getMarketStatus(now, HOLIDAYS);
  /* Sembol bir saattir işlem görmemiş ama yanıt az önce alınmış: elimizdeki
     veri güncel, hisse sessiz. İkisi ayrı şeyler. */
  const sessiz = pack(edt("2026-09-18", "09:20"), edt("2026-09-18", "10:29:55"));
  assert.equal(packCurrent(sessiz, status, 15, now), true);
});

test("kapalı piyasada son seansın sonundan sonra çekilen paket güncel", () => {
  // Cumartesi: anlatılan seans cuma; cuma akşam seansı bittikten sonra
  // çekilmiş paket (son işlem 19:59) doğru olan.
  const cumartesi = edt("2026-09-19", "10:00");
  const status = getMarketStatus(cumartesi, HOLIDAYS);
  const cumaSonu = pack(edt("2026-09-18", "19:59"), edt("2026-09-18", "21:10"));
  assert.equal(packCurrent(cumaSonu, status, 900, cumartesi), true);
});

test("kapalı piyasada cuma GÜNDÜZÜNÜN paketi güncel değildir — 3 Ekim hatası", () => {
  /* Cumartesi açılan sayfa cuma sabahının ön seans fiyatını basıyordu:
     paket önbellekten (stale-while-revalidate) geliyordu ve bu dal kapalı
     piyasada her paketi kabul ediyordu. 16:30 paketi de akşam seansını
     (16:00-20:00) kaçırıyor. */
  const cumartesi = edt("2026-09-19", "10:00");
  const status = getMarketStatus(cumartesi, HOLIDAYS);
  const sabah = pack(edt("2026-09-18", "06:45"), edt("2026-09-18", "07:00"));
  assert.equal(packCurrent(sabah, status, 900, cumartesi), false);
  const ogleden = pack(edt("2026-09-18", "16:00"), edt("2026-09-18", "16:30"));
  assert.equal(packCurrent(ogleden, status, 900, cumartesi), false);
});

test("ön seansın ilk çeyreğinde bir saatten yeni paket yeter", () => {
  /* 04:05 ET: beslemeden henüz bugünün verisi beklenmiyor ve bugünün
     seans sonu ileride — taban "bir saatten yeni". */
  const now = edt("2026-09-18", "04:05");
  const status = getMarketStatus(now, HOLIDAYS);
  assert.equal(packCurrent(pack(edt("2026-09-17", "19:59"), edt("2026-09-18", "03:40")), status, 60, now), true);
  assert.equal(packCurrent(pack(edt("2026-09-17", "19:59"), edt("2026-09-18", "02:30")), status, 60, now), false);
});

test("önceki seansın paketi seans içinde güncel değildir", () => {
  const now = edt("2026-09-18", "10:30");
  const status = getMarketStatus(now, HOLIDAYS);
  const dun = pack(edt("2026-09-17", "16:00"), edt("2026-09-18", "10:29:50"));
  assert.equal(packCurrent(dun, status, 15, now), false);
});

test("yarım günün ertesinde akşam seansı 17:00'de biten paket güncel", () => {
  /* 27 Kasım 2026: kapanış 13:00, akşam seansı 17:00, besleme 17:15'te
     tamam (EST, -05:00). Cumartesi o akşamın 17:20 paketi doğru olan. */
  const holidays: MarketHoliday[] = [
    { date: "2026-11-27", nameTr: "Şükran Günü Ertesi", nameEn: "Day After Thanksgiving", earlyCloseEt: "13:00" },
  ];
  const cumartesi = new Date("2026-11-28T15:00:00Z");
  const status = getMarketStatus(cumartesi, holidays);
  const est = (time: string) => new Date(`2026-11-27T${time}:00-05:00`);
  assert.equal(packCurrent(pack(est("16:59"), est("17:20")), status, 900, cumartesi), true);
  assert.equal(packCurrent(pack(est("12:59"), est("13:30")), status, 900, cumartesi), false);
});

test("donmuş akış: yanıt taze ama kalabalık paketin en yeni işlemi saatler önce", () => {
  const now = edt("2026-09-22", "14:00");
  const status = getMarketStatus(now, HOLIDAYS);
  const crowd = (tradedAt: Date) =>
    ok(Object.fromEntries(["A", "B", "C", "D", "E"].map((symbol) => [symbol, { ...quote(tradedAt).SNDK!, symbol }])), "alpaca", { fetchedAt: now });
  assert.equal(packCurrent(crowd(edt("2026-09-22", "10:05")), status, 60, now), false);
  assert.equal(packCurrent(crowd(edt("2026-09-22", "13:40")), status, 60, now), true);
  /* Tek hisse susabilir: az işlem göreni bayat saymıyoruz. */
  assert.equal(packCurrent(pack(edt("2026-09-22", "10:05"), now), status, 60, now), true);
});
