import test from "node:test";
import assert from "node:assert/strict";
import { groupOf, readInboxItem } from "../lib/inbox-view";

/** Bildirim satırının okunuşu (lib/inbox-view.ts) — gövde biçimleri yazma yollarıyla aynı. */

test("fiyat alarmı: sembol yoldan, cümle sembolden sonra, gerekçe ikinci satır", () => {
  const r = readInboxItem({
    kind: "alert",
    title: "NVDA Alarmı",
    body: "NVDA 180,00 $ üstüne çıktı · Şimdi 181,42 $\nVeri merkezi haberleri hisseyi taşıdı.",
    url: "/hisse/NVDA",
  });
  assert.equal(r.symbol, "NVDA");
  assert.equal(r.ticker, "NVDA");
  assert.equal(r.text, "180,00 $ üstüne çıktı · Şimdi 181,42 $");
  assert.equal(r.detail, "Veri merkezi haberleri hisseyi taşıdı.");
  assert.equal(r.href, "/hisse/NVDA");
});

test("noktalı sembol ve gövdesi sembolle başlamayan alarm", () => {
  const r = readInboxItem({ kind: "percent", title: "BRK.B Alarmı", body: "Eşik aşıldı", url: "/hisse/BRK.B" });
  assert.equal(r.symbol, "BRK.B");
  assert.equal(r.ticker, null);
  assert.equal(r.text, "Eşik aşıldı");
  assert.equal(r.detail, null);
});

test("tek sembollü bilanço hatırlatması şirketin bilanço sayfasına gider", () => {
  const r = readInboxItem({ kind: "earnings", title: "Bilanço Yarın", body: "NVDA yarın bilanço açıklıyor.", url: "/bilancolar/takip" });
  assert.equal(r.symbol, "NVDA");
  assert.equal(r.text, "yarın bilanço açıklıyor.");
  assert.equal(r.href, "/bilancolar/NVDA");
});

test("çok sembollü bilanço hatırlatması: liste ve kalan sayı", () => {
  const tr = readInboxItem({
    kind: "earnings",
    title: "Bilanço Yarın",
    body: "Takip ettiğin 8 şirket yarın bilanço açıklıyor: AMD, AMZN, GOOGL, META, MSFT, NFLX +2",
    url: "/bilancolar/takip",
  });
  assert.deepEqual(tr.symbols, ["AMD", "AMZN", "GOOGL", "META", "MSFT", "NFLX"]);
  assert.equal(tr.more, 2);
  assert.equal(tr.text, "Takip ettiğin 8 şirket yarın bilanço açıklıyor");
  assert.equal(tr.symbol, null);
  assert.equal(tr.href, "/bilancolar/takip");
  const en = readInboxItem({ kind: "earnings", title: "Earnings Tomorrow", body: "2 companies you follow report tomorrow: AAPL, F", url: "/bilancolar/takip" });
  assert.deepEqual(en.symbols, ["AAPL", "F"]);
  assert.equal(en.more, 0);
});

test("iki noktadan sonrası sembol listesi değilse düz cümle kalır", () => {
  const r = readInboxItem({ kind: "earnings", title: "Bilanço Yarın", body: "Not: yarın yoğun gün", url: "/bilancolar/takip" });
  assert.deepEqual(r.symbols, []);
  assert.equal(r.text, "Not: yarın yoğun gün");
});

test("yazı bildirimi: başlık cümle, gövde ayrıntı; gruplar", () => {
  const r = readInboxItem({ kind: "post_rejected", title: "Yazın Geri Gönderildi", body: "“X” için not var.", url: "/yazilarim/1" });
  assert.equal(r.text, "Yazın Geri Gönderildi");
  assert.equal(r.detail, "“X” için not var.");
  assert.equal(r.symbol, null);
  assert.equal(groupOf("percent"), "alerts");
  assert.equal(groupOf("post_approved"), "posts");
  assert.equal(groupOf("earnings"), "earnings");
});

test("günlü bilanço hatırlatması aynı okunur (25 Aralık 2026)", () => {
  const one = readInboxItem({ kind: "earnings", title: "Bilanço Yarın", body: "NVDA yarın (29 Aralık Salı) kapanış sonrası bilanço açıklıyor.", url: "/bilancolar/takip" });
  assert.equal(one.symbol, "NVDA");
  const many = readInboxItem({ kind: "earnings", title: "Bilanço Yarın", body: "Takip ettiğin 2 şirket yarın (29 Aralık Salı) bilanço açıklıyor: AAPL, F", url: "/bilancolar/takip" });
  assert.deepEqual(many.symbols, ["AAPL", "F"]);
});
