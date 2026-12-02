import test from "node:test";
import assert from "node:assert/strict";
import { filterFollowUps, isRepeat } from "../lib/chat-follow-ups";
import { normalizeHistory, OWNER_PORTFOLIO_TOOLS, OWNER_STOCK_TOOLS, stockAskCapabilities } from "../lib/stock-question-core";
import { mergeFollowUps, type Suggestion } from "../lib/stock-question-suggest";

/**
 * Takip sorularının ortak süzgeci (lib/chat-follow-ups.ts), Bu Hisseye
 * Sor'un model + havuz birleşimi ve sahip/üye yetenek ayrımı
 * (lib/stock-question-core.ts → `stockAskCapabilities`).
 */

test("tekrar: büyük/küçük harf, noktalama ve sözcük sırası yok sayılır; farklı soru tekrar değil", () => {
  assert.equal(isRepeat("NVDA'nın grafiği ne gösteriyor?", "nvda'nın grafiği ne gösteriyor", "tr"), true);
  assert.equal(isRepeat("Grafiği ne gösteriyor NVDA'nın?", "NVDA'nın grafiği ne gösteriyor?", "tr"), true);
  assert.equal(isRepeat("İLK BEŞ POZİSYON NE?", "ilk beş pozisyon ne", "tr"), true);
  assert.equal(isRepeat("NVDA'nın grafiği ne gösteriyor?", "MU'nun bilançosu ne zaman?", "tr"), false);
  assert.equal(isRepeat("", "x", "tr"), false);
});

test("süzgeç: sayı, tavsiye (üyede), uzunluk, sorulmuş soru ve iç tekrar; en çok üç", () => {
  const grounding = '{"weight":"%48,2"}';
  const items = [
    "Ağırlığım %48,2 mi?",
    "Hedef 500 olur mu?",
    "NVDA almalı mıyım?",
    "x".repeat(91),
    "Bilanço ne zaman?",
    "bilanço ne zaman",
    "Sektör payım ne?",
    "Beta kaç?",
    "Korelasyon nasıl?",
  ];
  const member = filterFollowUps(items, { grounding, locale: "tr", adviceAllowed: false, asked: ["Sektör payım ne"] });
  assert.deepEqual(member, ["Ağırlığım %48,2 mi?", "Bilanço ne zaman?", "Beta kaç?"]);
  const owner = filterFollowUps(items, { grounding, locale: "tr", adviceAllowed: true });
  assert.ok(owner.includes("NVDA almalı mıyım?"));
});

test("Bu Hisseye Sor: önce modelin soruları, boş yer havuzdan; sorulmuş olan girmez", () => {
  const pool: Suggestion[] = [
    { topic: "lastEarnings", text: "Son bilançoda beklentiyi aştı mı?" },
    { topic: "analysts", text: "Analistlerin görüşü nasıl dağılıyor?" },
    { topic: "dividend", text: "Temettü verimi ne kadar?" },
  ];
  const out = mergeFollowUps(
    ["Analistlerin görüşü nasıl dağılıyor", "Hisse bilançoya nasıl tepki verdi?"],
    pool,
    { topic: "valuation", sources: ["valuation"] },
    { texts: ["Son bilançoda beklentiyi aştı mı"], topics: [] },
    "tr",
  );
  assert.deepEqual(out.map((o) => o.text), ["Analistlerin görüşü nasıl dağılıyor", "Hisse bilançoya nasıl tepki verdi?", "Temettü verimi ne kadar?"]);
  assert.equal(out[0]!.topic, null);
  assert.equal(out[2]!.topic, "dividend");
  /* Model önermezse eski davranış: havuzdan. */
  assert.ok(mergeFollowUps([], pool, { topic: null, sources: [] }, { texts: [], topics: [] }, "tr").length > 0);
});

test("yetenek ayrımı: üyede araç yok, tavsiye denetimi açık; sahipte hisse araçları, portföy varsa portföy araçları", () => {
  const member = stockAskCapabilities(false, true);
  assert.deepEqual(member.tools, []);
  assert.equal(member.adviceGuard, true);
  assert.equal(member.ownerModel, false);
  assert.equal(member.structured, false);
  assert.equal(member.readerNumbers, false);
  assert.deepEqual(member.history, { turns: 2, answerChars: 320 });
  const owner = stockAskCapabilities(true, false);
  assert.deepEqual(owner.tools, [...OWNER_STOCK_TOOLS]);
  assert.equal(owner.adviceGuard, false);
  assert.equal(owner.ownerModel, true);
  assert.equal(owner.structured, true);
  assert.deepEqual(stockAskCapabilities(true, true).tools, [...OWNER_STOCK_TOOLS, ...OWNER_PORTFOLIO_TOOLS]);
});

test("geçmiş: varsayılan iki tur ve 320 karakter; sahip sınırıyla altı tur", () => {
  const raw = Array.from({ length: 7 }, (_, i) => ({ question: `Soru numarası ${i}`, answer: "y".repeat(700) }));
  const member = normalizeHistory(raw);
  assert.equal(member.length, 2);
  assert.equal(member[0]!.answer.length, 320);
  const owner = normalizeHistory(raw, stockAskCapabilities(true, false).history);
  assert.equal(owner.length, 6);
  assert.equal(owner[0]!.answer.length, 600);
});
