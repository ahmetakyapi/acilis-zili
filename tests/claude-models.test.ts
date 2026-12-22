import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { fallbackParams, jsonFormat, OPUS_MODEL, resendOnSchemaMiss, SONNET_MODEL, structuredOutput } from "../lib/claude-models";
import { runToolLoop, type LoopResponse } from "../lib/ai-tool-loop";

/** Site içi modellerin ortak ayarı ve şemaya uymayan yanıt (lib/claude-models.ts). Canlı model yok. */

const MISS = { stop_reason: "schema_enforcement_failed", content: [{ type: "text", text: '{"a":' }] };
const OK = { stop_reason: "end_turn", content: [{ type: "text", text: '{"a":1}' }] };
const Schema = z.object({ a: z.number(), b: z.string().nullable().optional() });

/** Her gönderimde saati `cost` kadar ilerleten sahte model. */
function scripted(replies: (typeof OK | Error)[], cost: number) {
  let clock = 0;
  const calls: { timeout: number; resend: boolean }[] = [];
  return {
    calls,
    now: () => clock,
    send: async (timeout: number, resend: boolean) => {
      calls.push({ timeout, resend });
      clock += cost;
      const reply = replies[calls.length - 1]!;
      if (reply instanceof Error) throw reply;
      return reply;
    },
  };
}

test("şemaya uyan yanıt yeniden gönderilmez", async () => {
  const m = scripted([OK], 10);
  assert.equal(await resendOnSchemaMiss(m.send, 100, m.now), OK);
  assert.equal(m.calls.length, 1);
});

test("şemaya uymayan yanıt bir kez, yalnız kalan süreyle yeniden gönderilir", async () => {
  const m = scripted([MISS, OK], 30);
  assert.equal(await resendOnSchemaMiss(m.send, 100, m.now), OK);
  assert.deepEqual(m.calls, [{ timeout: 100, resend: false }, { timeout: 70, resend: true }]);
});

test("ikinci kez de uymazsa durur; çıktı null", async () => {
  const m = scripted([MISS, MISS, OK], 10);
  const r = await resendOnSchemaMiss(m.send, 100, m.now);
  assert.equal(m.calls.length, 2);
  assert.equal(structuredOutput(Schema, r), null);
});

test("kalan süre ilk denemeden kısaysa yeniden gönderilmez", async () => {
  const m = scripted([MISS, OK], 60);
  assert.equal(await resendOnSchemaMiss(m.send, 100, m.now), MISS);
  assert.equal(m.calls.length, 1);
});

test("yeniden gönderim atarsa ilk yanıt döner, ilk denemenin hatası yükselir", async () => {
  const m = scripted([MISS, new Error("bütçe")], 10);
  assert.equal(await resendOnSchemaMiss(m.send, 100, m.now), MISS);
  const down = scripted([new Error("kesinti")], 10);
  await assert.rejects(resendOnSchemaMiss(down.send, 100, down.now), /kesinti/);
});

test("yalnız end_turn okunur; geçerli JSON taşısa bile öteki nedenler null", () => {
  assert.deepEqual(structuredOutput(Schema, OK), { a: 1 });
  for (const stop_reason of ["schema_enforcement_failed", "refusal", "max_tokens", "tool_use"]) {
    assert.equal(structuredOutput(Schema, { ...OK, stop_reason }), null, stop_reason);
  }
  assert.equal(structuredOutput(Schema, { stop_reason: "end_turn", content: [] }), null);
  assert.equal(structuredOutput(Schema, { stop_reason: "end_turn", content: [{ type: "text", text: '{"a":"x"}' }] as never }), null);
  assert.equal(structuredOutput(Schema, null), null);
});

test("araç döngüsü şemaya uymayan turda aracı ÇALIŞTIRMAZ", async () => {
  let dispatched = 0;
  const half = { stop_reason: "schema_enforcement_failed", content: [{ type: "tool_use", id: "t1", name: "x", input: {} }] } as LoopResponse;
  const { final } = await runToolLoop({
    messages: [{ role: "user", content: "q" }],
    send: async () => half,
    dispatch: async () => {
      dispatched += 1;
      return { content: "{}", isError: false };
    },
  });
  assert.equal(dispatched, 0);
  assert.equal(structuredOutput(Schema, final), null);
});

test("şema JSON Schema dışı `nullable` taşımaz (5.6 400 döner)", () => {
  const format = jsonFormat(Schema);
  assert.equal(format.type, "json_schema");
  assert.ok(!JSON.stringify(format).includes('"nullable"'));
});

test("varsayılan modeller yedekli; tanınmayan model alanı göndermez", () => {
  for (const model of [SONNET_MODEL, OPUS_MODEL]) assert.equal(fallbackParams(model).fallbacks, "default");
  assert.deepEqual(fallbackParams("claude-haiku-5-5"), {});
});

test("belge ve örnek ortam koddaki varsayılanı söyler", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
  assert.match(read(".env.example"), new RegExp(`^CLAUDE_ANALYSIS_MODEL=${SONNET_MODEL}$`, "m"));
  assert.ok(read("README.md").includes(OPUS_MODEL) && read("README.md").includes(SONNET_MODEL));
  assert.ok(read("docs/claude-analysis.md").includes(SONNET_MODEL));
});
