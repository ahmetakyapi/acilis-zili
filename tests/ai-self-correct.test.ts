import test from "node:test";
import assert from "node:assert/strict";
import { ungroundedNumbers, withReaderNumbers } from "../lib/ai-grounding";
import { correctionMessage, MAX_SELF_CORRECTIONS, selfCorrect, shouldRetry, type SelfCorrectVerdict } from "../lib/ai-self-correct";
import { answerBlocks } from "../lib/answer-blocks";
import { decidePortfolioAnswer, MAX_PARAGRAPHS, OWNER_MAX_PARAGRAPHS, type PortfolioModelAnswer } from "../lib/portfolio-question-core";

/**
 * Bir kez kendini düzeltme (lib/ai-self-correct.ts), okurun sayıları
 * (lib/ai-grounding.ts → withReaderNumbers) ve sohbet yanıtının blokları
 * (lib/answer-blocks.ts). Canlı model çağrısı yok: model bir sahte
 * fonksiyonla taklit edilir (sıradaki yanıtı döner, çağrıları sayar).
 */

test("okurun sayıları: soru ve önceki turlardaki sayılar izinli metne girer, denetim aynı kalır", () => {
  const input = JSON.stringify({ weight: "%40,0" });
  const grounding = withReaderNumbers(input, ["39k dolar ile ne eklerim", "önceki yanıt: 12 adet"]);
  assert.deepEqual(ungroundedNumbers("39 bin dolarının %40,0'ı", grounding), []);
  assert.deepEqual(ungroundedNumbers("12 adet", grounding), []);
  /* Okurun yazmadığı sayı hâlâ düşer. */
  assert.deepEqual(ungroundedNumbers("41 bin", grounding), ["41"]);
  assert.equal(withReaderNumbers(input, ["sayısız soru"]), input);
});

test("yeniden deneme kararı: yalnız sayı denetimi, liste dolu, en çok bir kez", () => {
  const ungrounded: SelfCorrectVerdict<string> = { ok: false, reason: "ungrounded", missing: ["180"], retryable: true };
  assert.equal(MAX_SELF_CORRECTIONS, 1);
  assert.equal(shouldRetry(ungrounded, 0), true);
  assert.equal(shouldRetry(ungrounded, 1), false, "ikinci düzeltme yok");
  assert.equal(shouldRetry({ ok: false, reason: "advice-pattern", missing: ["öneririm"], retryable: false }, 0), false, "tavsiye kalıbı yeniden yazdırılmaz");
  assert.equal(shouldRetry({ ok: false, reason: "empty", missing: [], retryable: true }, 0), false);
  assert.equal(shouldRetry({ ok: true, value: "x" }, 0), false);
});

test("düzeltme notu düşen sayıları listeler, rakamlı örnek vermez", () => {
  const tr = correctionMessage(["180", "180", "15.000"], "tr");
  assert.match(tr, /"180", "15\.000"/);
  assert.equal((tr.match(/"180"/g) ?? []).length, 1, "tekrarsız");
  assert.doesNotMatch(tr.replace(/"[^"]*"/g, ""), /\d/, "listenin dışında rakam yok");
  assert.match(correctionMessage(["7"], "en"), /number check/);
  assert.match(correctionMessage(["7"], "tr", { readerNumbers: true }), /okurun kendi sözlerinde/);
  assert.doesNotMatch(correctionMessage(["7"], "tr"), /okurun/);
});

/* ---- Akış: sahte modelle ---- */

const INPUT = JSON.stringify({ budget: { amount: "39.000 $" }, allocation: { NVDA: "13.000 $", at: "176,00 $" } });
const answer = (paragraphs: string[]): PortfolioModelAnswer => ({ verdict: "answered", paragraphs, measures: [], partial: false, followUps: [] });

function fakeModel(replies: (PortfolioModelAnswer | null | Error)[]) {
  const calls: { kind: "first" | "retry"; missing?: string[]; previous?: PortfolioModelAnswer }[] = [];
  let i = 0;
  const next = async () => {
    const reply = replies[i++];
    if (reply instanceof Error) throw reply;
    return reply ?? null;
  };
  return {
    calls,
    first: async () => {
      calls.push({ kind: "first" });
      return next();
    },
    retry: async (previous: PortfolioModelAnswer, missing: string[]) => {
      calls.push({ kind: "retry", missing, previous });
      return next();
    },
  };
}

const judge = (out: PortfolioModelAnswer) => {
  const d = decidePortfolioAnswer(out, INPUT, "tr", { adviceAllowed: true, maxParagraphs: OWNER_MAX_PARAGRAPHS });
  return d.kind === "rejected"
    ? { ok: false as const, reason: d.reason, missing: d.missing, retryable: d.reason === "ungrounded" }
    : { ok: true as const, value: d };
};

test("akış: ilk yanıt sayı denetiminden düşer → düzeltme notuyla ikinci yanıt geçer", async () => {
  const model = fakeModel([
    answer(["NVDA'ya 15.000 $ ayır, 180 $ civarında başla."]),
    answer(["**NVDA'ya 13.000 $** ayır; ikinci kademe 176,00 $ seviyesinde."]),
  ]);
  const result = await selfCorrect({ first: model.first, retry: model.retry, judge });
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
  assert.deepEqual(model.calls.map((c) => c.kind), ["first", "retry"]);
  assert.deepEqual(model.calls[1]!.missing, ["15.000", "180"], "düzeltme çağrısı düşen sayıları taşır");
  assert.match(model.calls[1]!.previous!.paragraphs[0]!, /15\.000/, "önceki yanıt konuşmaya geri verilir");
  if (result.ok && "paragraphs" in result.value) assert.match(result.value.paragraphs[0]!, /13\.000/);
});

test("akış: ikinci yanıt da düşerse ret döner (doğrulanamadı), üçüncü çağrı yok", async () => {
  const model = fakeModel([answer(["15.000 $"]), answer(["14.000 $"]), answer(["13.000 $"])]);
  const result = await selfCorrect({ first: model.first, retry: model.retry, judge });
  assert.equal(result.ok, false);
  assert.equal(model.calls.length, 2);
  if (!result.ok) {
    assert.equal(result.reason, "ungrounded");
    assert.deepEqual(result.missing, ["14.000"]);
    assert.equal(result.attempts, 2);
  }
});

test("akış: ilk yanıt geçerse düzeltme çağrısı yapılmaz", async () => {
  const model = fakeModel([answer(["NVDA'ya 13.000 $."])]);
  const result = await selfCorrect({ first: model.first, retry: model.retry, judge });
  assert.equal(result.ok, true);
  assert.equal(model.calls.length, 1);
});

test("akış: düzeltme çağrısı atarsa (ör. ortak bütçe bitti) ilk ret döner", async () => {
  const model = fakeModel([answer(["15.000 $"]), new Error("budget")]);
  const result = await selfCorrect({ first: model.first, retry: model.retry, judge });
  assert.equal(result.ok, false);
  if (!result.ok) assert.deepEqual(result.missing, ["15.000"]);
});

test("akış: çıktı yoksa no-output; tavsiye kalıbı yeniden yazdırılmaz", async () => {
  const empty = fakeModel([null]);
  const r1 = await selfCorrect({ first: empty.first, retry: empty.retry, judge });
  assert.equal(r1.ok, false);
  if (!r1.ok) assert.equal(r1.reason, "no-output");

  const member = fakeModel([answer(["NVDA'yı almalısın."]), answer(["x"])]);
  const r2 = await selfCorrect({
    first: member.first,
    retry: member.retry,
    judge: (out) => {
      const d = decidePortfolioAnswer(out, INPUT, "tr", { adviceAllowed: false });
      return d.kind === "rejected" ? { ok: false, reason: d.reason, missing: d.missing, retryable: d.reason === "ungrounded" } : { ok: true, value: d };
    },
  });
  assert.equal(r2.ok, false);
  assert.equal(member.calls.length, 1);
});

test("sahibin yanıtı daha uzun olabilir; üyede eski tavan", () => {
  const many = answer(["Bir.", "İki.", "Üç.", "Dört.", "Beş.", "Altı.", "Yedi."]);
  const owner = decidePortfolioAnswer(many, INPUT, "tr", { adviceAllowed: true, maxParagraphs: OWNER_MAX_PARAGRAPHS });
  const member = decidePortfolioAnswer(many, INPUT, "tr", { adviceAllowed: false });
  assert.ok("paragraphs" in owner && owner.paragraphs.length === OWNER_MAX_PARAGRAPHS);
  assert.ok("paragraphs" in member && member.paragraphs.length === MAX_PARAGRAPHS);
});

test("yanıt blokları: ardışık madde satırları liste, kalanı paragraf", () => {
  assert.deepEqual(answerBlocks("**NVDA** öne çıkıyor.\n- İlk kademe son kapanışta\n- İkinci kademe destekte\nSonra bekle."), [
    { kind: "text", text: "**NVDA** öne çıkıyor." },
    { kind: "list", items: ["İlk kademe son kapanışta", "İkinci kademe destekte"] },
    { kind: "text", text: "Sonra bekle." },
  ]);
  assert.deepEqual(answerBlocks("Tek paragraf."), [{ kind: "text", text: "Tek paragraf." }]);
  assert.deepEqual(answerBlocks("• bir\n* iki"), [{ kind: "list", items: ["bir", "iki"] }]);
  assert.deepEqual(answerBlocks("**Kalın** ile başlayan satır liste değil"), [{ kind: "text", text: "**Kalın** ile başlayan satır liste değil" }]);
  assert.deepEqual(answerBlocks("satır bir\nsatır iki"), [{ kind: "text", text: "satır bir satır iki" }]);
});
