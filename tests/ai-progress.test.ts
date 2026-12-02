import test from "node:test";
import assert from "node:assert/strict";
import { dayText } from "../lib/advisor-tools";
import {
  appendStep,
  createSseParser,
  progressResponse,
  readProgress,
  sseEvent,
  stepLabel,
  toolStep,
  wantsStream,
  type ProgressStep,
} from "../lib/ai-progress";
import { runToolLoop, type LoopResponse } from "../lib/ai-tool-loop";
import { aiChatEn, aiChatTr } from "../lib/i18n/dictionaries/ai-chat";

/**
 * Sohbetin gerçek ilerlemesi (lib/ai-progress.ts): adım üretimi, SSE yazımı
 * ve okuması, araç döngüsünün ilerleme geri çağrısı. Canlı model yok.
 */

test("araç çağrısı → adım: semboller girdiden, büyük harf, tekrarsız; bilinmeyen araç 'other'", () => {
  assert.deepEqual(toolStep("teknik_analiz", { symbol: "nvda" }), { kind: "tool", tool: "technical", symbols: ["NVDA"] });
  assert.deepEqual(toolStep("son_kapanis", { symbols: ["MU", "mu", "AMD"] }), { kind: "tool", tool: "closes", symbols: ["MU", "AMD"] });
  assert.deepEqual(toolStep("yogunlasma", { changes: [{ symbol: "PLTR", amount_usd: 1 }] }), { kind: "tool", tool: "concentration", symbols: ["PLTR"] });
  assert.deepEqual(toolStep("portfoy_durumu", {}), { kind: "tool", tool: "portfolio", symbols: [] });
  assert.deepEqual(toolStep("yeni_arac", { symbol: "<script>" }), { kind: "tool", tool: "other", symbols: [] });
});

test("adım cümlesi: sözlükten, sembol yerinde; sembolsüz araçta düz cümle; üçten fazla sembol +n", () => {
  const tr = aiChatTr.steps;
  assert.equal(stepLabel({ kind: "tool", tool: "technical", symbols: ["NVDA"] }, tr), "NVDA teknik analizini okuyor");
  assert.equal(stepLabel({ kind: "tool", tool: "budget", symbols: ["NVDA", "MU", "AMD", "PLTR"] }, tr), "Bütçeyi NVDA, MU, AMD +1 arasında bölüştürüyor");
  assert.equal(stepLabel({ kind: "tool", tool: "budget", symbols: [] }, tr), "Bütçeyi bölüştürüyor");
  assert.equal(stepLabel({ kind: "gather", scope: "stock", symbol: "MU" }, tr), "MU sayfasının verisini topluyor");
  assert.equal(stepLabel({ kind: "verify" }, aiChatEn.steps), "Checking the numbers");
  /* Her adım türünün iki dilde metni var. */
  for (const copy of [aiChatTr.steps, aiChatEn.steps]) {
    for (const value of [...Object.values(copy.tools), ...Object.values(copy.toolsPlain), copy.gatherPortfolio, copy.think, copy.verify, copy.rewrite]) assert.ok(value.trim());
    for (const value of Object.values(copy.tools)) if (!value.includes("{symbols}")) assert.ok(value === copy.toolsPlain.portfolio || value === copy.toolsPlain.other, value);
  }
});

test("art arda aynı adım listeye ikinci kez girmez", () => {
  const a: ProgressStep = { kind: "tool", tool: "chart", symbols: ["NVDA"] };
  let list = appendStep([], { kind: "think" });
  list = appendStep(list, a);
  const same = appendStep(list, { ...a, symbols: ["NVDA"] });
  assert.equal(same, list);
  assert.equal(appendStep(list, { kind: "tool", tool: "chart", symbols: ["MU"] }).length, 3);
});

test("SSE çözümleyici: parça sınırları, yürek atışı yorumu, bozuk JSON atlanır, CRLF", () => {
  const parser = createSseParser();
  const text = `: ping\n\n${sseEvent("step", { kind: "think" })}event: step\ndata: {bozuk\n\n${sseEvent("result", { status: 200, body: { ok: true } })}`.replace("\n\n: ", "\r\n\r\n: ");
  const out: { event: string; data: unknown }[] = [];
  for (let i = 0; i < text.length; i += 7) out.push(...parser.push(text.slice(i, i + 7)));
  assert.deepEqual(out, [
    { event: "step", data: { kind: "think" } },
    { event: "result", data: { status: 200, body: { ok: true } } },
  ]);
});

test("akış uçtan uca: adımlar sırayla, sonuç tek olay; başlıklar SSE", async () => {
  const response = progressResponse(async (emit) => {
    emit({ kind: "gather", scope: "portfolio" });
    emit({ kind: "tool", tool: "technical", symbols: ["NVDA"] });
    emit({ kind: "verify" });
    return { status: 422, body: { ok: false, reason: "unverified" } };
  });
  assert.match(response.headers.get("content-type") ?? "", /text\/event-stream/);
  assert.match(response.headers.get("cache-control") ?? "", /no-transform/);
  const steps: ProgressStep[] = [];
  const result = await readProgress(response, (s) => steps.push(s));
  assert.deepEqual(steps.map((s) => s.kind), ["gather", "tool", "verify"]);
  assert.deepEqual(result, { status: 422, body: { ok: false, reason: "unverified" } });
});

test("akış: iş atarsa yarım kalmaz, 500'lük sonuç gelir; uzun beklemede yürek atışı gider", async () => {
  const failing = progressResponse(async () => {
    throw new Error("x");
  });
  assert.deepEqual(await readProgress(failing, () => {}), { status: 500, body: { ok: false, reason: "error" } });
  const slow = progressResponse(
    async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
      return { status: 200, body: { ok: true } };
    },
    { heartbeatMs: 10 },
  );
  const raw = await slow.text();
  assert.match(raw, /^: ping/m);
  assert.match(raw, /event: result/);
});

test("okuyucu: JSON yanıt (erken ret) aynen döner; sonuçsuz kopan akış status 0", async () => {
  const json = new Response(JSON.stringify({ ok: false, reason: "rate" }), { status: 429, headers: { "content-type": "application/json" } });
  assert.deepEqual(await readProgress(json, () => {}), { status: 429, body: { ok: false, reason: "rate" } });
  const cut = new Response(sseEvent("step", { kind: "think" }), { headers: { "content-type": "text/event-stream" } });
  const steps: ProgressStep[] = [];
  assert.deepEqual(await readProgress(cut, (s) => steps.push(s)), { status: 0, body: null });
  assert.equal(steps.length, 1);
});

test("uç akışı yalnız istenince açar", () => {
  assert.equal(wantsStream(new Request("http://x", { headers: { accept: "text/event-stream" } })), true);
  assert.equal(wantsStream(new Request("http://x", { headers: { accept: "application/json" } })), false);
});

test("araç döngüsü: her çalışan araçtan önce onToolCall; sınır yanıtında çağrılmaz; geri çağrı hatası döngüyü kırmaz", async () => {
  const calls: string[] = [];
  let round = 0;
  const send = async (): Promise<LoopResponse> => {
    round += 1;
    if (round === 1)
      return {
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "a", name: "teknik_analiz", input: { symbol: "NVDA" } },
          { type: "tool_use", id: "b", name: "grafik_ozeti", input: { symbol: "NVDA" } },
        ],
      };
    return { stop_reason: "end_turn", content: [{ type: "text", text: "{}" }] };
  };
  const result = await runToolLoop({
    messages: [{ role: "user", content: "x" }],
    send,
    dispatch: async () => ({ content: "{}", isError: false }),
    onToolCall: (name) => {
      calls.push(name);
      if (name === "grafik_ozeti") throw new Error("yayın düştü");
    },
  });
  assert.deepEqual(calls, ["teknik_analiz", "grafik_ozeti"]);
  assert.equal(result.toolCalls, 2);
  /* Süre dolduysa araçlar çalışmaz, ilerleme de yayılmaz. */
  const late: string[] = [];
  round = 0;
  await runToolLoop({ messages: [{ role: "user", content: "x" }], send, dispatch: async () => ({ content: "{}", isError: false }), deadline: 0, now: () => 1, onToolCall: (n) => late.push(n) });
  assert.deepEqual(late, []);
});

test("araç çıktısında gün okurun dilinde; ISO değil", () => {
  assert.equal(dayText("2026-12-17", "tr"), "17 Aralık Perşembe");
  assert.equal(dayText("2026-12-17", "en"), "Thursday, December 17");
  assert.equal(dayText("17 Aralık", "tr"), "17 Aralık");
});
