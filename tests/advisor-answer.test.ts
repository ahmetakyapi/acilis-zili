import test from "node:test";
import assert from "node:assert/strict";
import { ADVISOR_BLOCKS, allText, decideAdvisorAnswer, ladderOf, parseFigure, viewParagraphs, viewText, type AdvisorModelAnswer } from "../lib/advisor-answer";

/**
 * Danışmanın yapılandırılmış yanıtı (lib/advisor-answer.ts): sayı
 * ayrıştırma, kabul kararı (bütün metin alanlarında sayı denetimi), seviye
 * merdiveni ve düz metin karşılığı. Canlı model yok.
 */

const INPUT = JSON.stringify({
  NVDA: { lastClose: "137,50 $", levels: ["135,16 $", "128,40 $", "119,90 $", "152,00 $", "145,10 $"], weight: "%48,2", after: "%23,3" },
  plan: { amount: "5.400 $", amount2: "4.000 $", shares: "39", shares2: "30" },
  earnings: "17 Aralık Perşembe",
});

const base = (over: Partial<AdvisorModelAnswer> = {}): AdvisorModelAnswer => ({
  verdict: "answered",
  stance: "add",
  summary: "**NVDA'ya kademeli ekle**; önce son kapanıştan, sonra destekten.",
  reasons: ["Trend yukarı, fiyat 50 günlük ortalamanın üstünde."],
  plan: [
    {
      symbol: "nvda",
      lastClose: "137,50 $",
      steps: [
        { level: "137,50 $", amount: "5.400 $", shares: "39" },
        { level: "135,16 $", amount: "4.000 $", shares: "30" },
        { level: "", amount: "", shares: "" },
      ],
      stop: "119,90 $",
      target: "152,00 $",
      marks: [{ label: "Direnç", level: "145,10 $" }, { label: "", level: "128,40 $" }],
    },
    { symbol: "<b>", lastClose: "", steps: [], stop: "", target: "", marks: [] },
  ],
  shifts: [{ label: "NVDA Ağırlığı", before: "%48,2", after: "%23,3" }],
  items: [],
  paragraphs: [],
  risks: ["Bilanço 17 Aralık Perşembe; oynaklık artabilir."],
  changeMind: "",
  partial: false,
  followUps: [],
  ...over,
});

test("sayı ayrıştırma: tr ve en biçimi, yüzde ve eksi", () => {
  assert.equal(parseFigure("1.234,56 $", "tr"), 1234.56);
  assert.equal(parseFigure("$1,234.56", "en"), 1234.56);
  assert.equal(parseFigure("5.400 $", "tr"), 5400);
  assert.equal(parseFigure("%48,2", "tr"), 48.2);
  assert.equal(parseFigure("−%24,1", "tr"), -24.1);
  assert.equal(parseFigure("-24.1%", "en"), -24.1);
  assert.equal(parseFigure("yok", "tr"), null);
});

test("kabul: plan satırları temizlenir, geçersiz sembol ve boş basamak düşer, merdiven kurulur", () => {
  const verdict = decideAdvisorAnswer(base(), INPUT + " 50", "tr", { adviceAllowed: true });
  assert.ok(verdict.ok && verdict.value.kind === "answered");
  const view = verdict.value.view;
  assert.equal(view.stance, "add");
  assert.equal(view.plan.length, 1);
  const row = view.plan[0]!;
  assert.equal(row.symbol, "NVDA");
  assert.equal(row.steps.length, 2);
  assert.deepEqual(row.marks, [{ label: "Direnç", level: "145,10 $" }]);
  assert.ok(row.ladder);
  const at = row.ladder!.points.map((p) => p.at);
  assert.deepEqual([...at].sort((a, b) => a - b), at, "noktalar küçükten büyüğe");
  assert.ok(at[0]! > 0 && at.at(-1)! < 1, "uçlarda pay");
  assert.equal(row.ladder!.points[0]!.kind, "stop");
  assert.equal(row.ladder!.points.at(-1)!.kind, "target");
  assert.deepEqual(view.shifts, [{ label: "NVDA Ağırlığı", before: "%48,2", after: "%23,3", beforePct: 48.2, afterPct: 23.3 }]);
});

test("sayı denetimi BÜTÜN alanlarda: plan tutarındaki uydurma sayı yanıtı düşürür ve yeniden denenir", () => {
  const out = base();
  out.plan[0]!.steps[0]!.amount = "6.100 $";
  const verdict = decideAdvisorAnswer(out, INPUT + " 50", "tr", { adviceAllowed: true });
  assert.ok(!verdict.ok);
  assert.equal(verdict.reason, "ungrounded");
  assert.equal(verdict.retryable, true);
  assert.deepEqual(verdict.missing, ["6.100"]);
  assert.match(allText(out), /6\.100 \$/);
});

test("üyede tavsiye kalıbı düşer ve yeniden denenmez; sahipte serbest", () => {
  const out = base({ summary: "NVDA almanı öneririm.", reasons: [], plan: [], shifts: [], risks: [] });
  const member = decideAdvisorAnswer(out, INPUT, "tr", { adviceAllowed: false });
  assert.ok(!member.ok && member.reason === "advice-pattern" && !member.retryable);
  assert.ok(decideAdvisorAnswer(out, INPUT, "tr", { adviceAllowed: true }).ok);
});

test("hükümler: veride yok, senaryo (yalnız portföyde), boş yanıt", () => {
  assert.deepEqual(decideAdvisorAnswer(base({ verdict: "not_in_data" }), INPUT, "tr", { adviceAllowed: true }), { ok: true, value: { kind: "unanswerable" } });
  assert.deepEqual(decideAdvisorAnswer(base({ verdict: "scenario_unavailable" }), INPUT, "tr", { adviceAllowed: true, scenarios: true }), { ok: true, value: { kind: "scenario-unavailable" } });
  assert.deepEqual(decideAdvisorAnswer(base({ verdict: "scenario_unavailable" }), INPUT, "tr", { adviceAllowed: true }), { ok: true, value: { kind: "unanswerable" } });
  const empty = decideAdvisorAnswer(base({ summary: " ", reasons: [], plan: [], shifts: [], risks: [], stance: "none" }), INPUT, "tr", { adviceAllowed: true });
  assert.ok(!empty.ok && empty.reason === "empty" && !empty.retryable);
});

test("hafif yanıt: özet + liste, plan yok; düz metin karşılığı listeyi '- ' satırlarıyla verir", () => {
  const verdict = decideAdvisorAnswer(
    base({ stance: "none", summary: "Sıradaki bilanço NVDA'da.", reasons: [], plan: [], shifts: [], risks: [], items: [{ symbol: "NVDA", title: "17 Aralık Perşembe", detail: "Kapanış sonrası." }, { symbol: "", title: "", detail: "" }] }),
    INPUT,
    "tr",
    { adviceAllowed: true },
  );
  assert.ok(verdict.ok && verdict.value.kind === "answered");
  const view = verdict.value.view;
  assert.equal(view.stance, null);
  assert.equal(view.items.length, 1);
  assert.deepEqual(viewParagraphs(view), ["**Sıradaki bilanço NVDA'da.**", "- NVDA · 17 Aralık Perşembe: Kapanış sonrası."]);
  assert.match(viewText(view), /NVDA · 17 Aralık Perşembe/);
});

test("merdiven: tek değer ya da ayrıştırılamayan seviyelerde çizim yok", () => {
  assert.equal(ladderOf({ symbol: "MU", lastClose: "100,00 $", steps: [{ level: "100,00 $", amount: null, shares: null }], stop: null, target: null, marks: [] }, "tr"), null);
  assert.equal(ladderOf({ symbol: "MU", lastClose: null, steps: [], stop: "yok", target: null, marks: [] }, "tr"), null);
});

test("istemdeki blok tarifi iki dilde ve sayısız (örnek sayı modelin kopyalayacağı kalıba dönüşür)", () => {
  for (const text of [ADVISOR_BLOCKS.tr, ADVISOR_BLOCKS.en]) {
    assert.deepEqual(text.match(/\d/g) ?? [], []);
    for (const field of ["summary", "stance", "reasons", "plan", "shifts", "items", "risks", "changeMind"]) assert.ok(text.includes(field), field);
  }
});
