/**
 * ARAÇ DÖNGÜSÜ (2 Aralık 2026) — `callClaude`ın (lib/stock-insights.ts)
 * araçlı yolunun saf çekirdeği; ağa dokunmaz, `send` dışarıdan verilir
 * (testte sahte model). Gerekçe lib/advisor-tools.ts.
 *
 * Akış (Anthropic tool use, elle döngü): model `tool_use` ile durursa
 * asistan içeriği DEĞİŞTİRİLMEDEN konuşmaya eklenir (düşünme blokları
 * dahil: Opus 5.5'ten beri düşünme blokları konuşmaya bağlıdır, düzenlenmiş
 * geçmiş reddedilir; 5.6'da bu denetim her hesapta açık), her araç çağrısı dağıtıcıyla çalışır ve sonuçlar TEK
 * okur mesajında geri gider (paralel çağrılar bölünmez). Tur sınırı:
 * `maxRounds` modele gidiş, ayrıca `deadline` (an, ms): vekil sunucunun
 * yanıt başlığı zaman aşımı 180 sn (deploy/Caddyfile); süre dolunca sıradaki
 * tur son tur sayılır. Sınıra varıldığında bekleyen çağrılar
 * "sınır doldu" hatasıyla yanıtlanır ve son bir tur, araçsız yanıt için
 * gönderilir. Model yine araç isterse döngü biter, çıktı yok sayılır.
 *
 * İLERLEME (2 Aralık 2026): `onToolCall` her araç çalışmadan HEMEN önce
 * çağrılır (sınır doldu yanıtında çağrılmaz: o araç çalışmıyor). Uç bunu
 * okura "NVDA'nın grafiğine bakıyor" adımı olarak akıtır (lib/ai-progress.ts);
 * geri çağrının hatası döngüyü kırmaz.
 *
 * Testi tests/advisor-tools.test.ts.
 */

export type LoopBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | { type: string; [k: string]: unknown };

export type LoopMessage = { role: "user" | "assistant"; content: string | readonly unknown[] };

export type LoopResponse = { stop_reason: string | null; content: readonly LoopBlock[] };

export type LoopResult = { final: LoopResponse | null; rounds: number; toolCalls: number };

export const MAX_TOOL_ROUNDS = 8;

const isToolUse = (b: LoopBlock): b is { type: "tool_use"; id: string; name: string; input: unknown } => b.type === "tool_use";

export async function runToolLoop(options: {
  messages: readonly LoopMessage[];
  send: (messages: readonly LoopMessage[]) => Promise<LoopResponse>;
  dispatch: (name: string, input: unknown) => Promise<{ content: string; isError: boolean }>;
  maxRounds?: number;
  limitMessage?: string;
  /** Bu andan (ms) sonra araç çalıştırılmaz; bekleyen çağrılar sınır hatasıyla yanıtlanır. */
  deadline?: number;
  now?: () => number;
  /** Araç çalışmadan önce (ilerleme olayı; lib/ai-progress.ts). */
  onToolCall?: (name: string, input: unknown) => void;
}): Promise<LoopResult> {
  const now = options.now ?? Date.now;
  const maxRounds = options.maxRounds ?? MAX_TOOL_ROUNDS;
  const messages: LoopMessage[] = [...options.messages];
  let rounds = 0;
  let toolCalls = 0;
  let closed = false;
  for (;;) {
    const response = await options.send(messages);
    rounds += 1;
    if (response.stop_reason !== "tool_use") return { final: response, rounds, toolCalls };
    const uses = response.content.filter(isToolUse);
    if (uses.length === 0) return { final: response, rounds, toolCalls };
    /* Sınır: bir tur daha araç çalıştırırsak son yanıt turu kalmaz. */
    if (rounds >= maxRounds || closed) return { final: null, rounds, toolCalls };
    const lastChance = rounds === maxRounds - 1 || (options.deadline !== undefined && now() >= options.deadline);
    closed = lastChance;
    messages.push({ role: "assistant", content: response.content });
    const results = [];
    for (const use of uses) {
      if (lastChance) {
        results.push({ type: "tool_result", tool_use_id: use.id, content: JSON.stringify({ error: options.limitMessage ?? "tool round limit reached; answer now" }), is_error: true });
        continue;
      }
      try {
        options.onToolCall?.(use.name, use.input);
      } catch {
        /* İlerleme yayını yanıtı etkilemez. */
      }
      const result = await options.dispatch(use.name, use.input);
      toolCalls += 1;
      results.push({ type: "tool_result", tool_use_id: use.id, content: result.content, ...(result.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
  }
}

/** Son yanıtın metni (yapılandırılmış çıktı JSON'u): son metin bloğu. */
export function finalText(response: LoopResponse | null): string | null {
  if (!response) return null;
  const texts = response.content.filter((b): b is { type: "text"; text: string } => b.type === "text" && typeof (b as { text?: unknown }).text === "string");
  return texts.at(-1)?.text ?? null;
}
