/**
 * SOHBETİN GERÇEK İLERLEMESİ (2 Aralık 2026, sahibinin isteği: "düşünme
 * animasyonunu iyi yapan… gerçek bir danışman gibi davransın").
 *
 * SORUN: danışman (Opus 5.5, araç döngüsü, bir kez kendini düzeltme) bir
 * yanıt için 30–120 sn çalışabiliyor; ekranda bu sürede yalnız "Claude
 * düşünüyor…" ve tek döngüsel im vardı. Okur modelin ne yaptığını
 * (hangi hissenin grafiğine baktığını, bütçeyi bölüştürdüğünü, sayıları
 * doğruladığını) göremiyordu.
 *
 * KARAR: sunucu çalışırken GERÇEK adımları olay olarak yayar — veri
 * toplama, modele gidiş, her araç çağrısı (araç döngüsünün kendi
 * geri çağrısından, lib/ai-tool-loop.ts → `onToolCall`), sayı denetimi ve
 * kendini düzeltme — uç bunları Server-Sent Events biçiminde akıtır,
 * istemci adım listesi olarak çizer (components/ai/chat/ThinkingSteps.tsx).
 * UYDURMA ADIM YOK: zamanlayıcıyla dönen sahte "analiz ediliyor" metni
 * yazılmaz; her satır sunucuda gerçekten olan bir şeydir.
 *
 * METİN AKMAZ: son yanıt yine sayı denetiminden (ve üyede tavsiye
 * denetiminden) TAMAMEN geçtikten sonra tek parça `result` olayıyla gelir.
 * Akışla basılan metin denetimden düşünce ekrandan geri alınmak zorunda
 * kalırdı ("uydurma sayı bir an göründü"); bu karar
 * components/portfolio/analysis/AdvisorDesk.tsx'te yazılı ve aynen duruyor.
 * Akan yalnız ilerleme.
 *
 * NEDEN SSE (text/event-stream), NDJSON DEĞİL: vekil Caddy
 * (deploy/Caddyfile, `encode zstd gzip`) `text/event-stream` yanıtını
 * tamponlamadan, her yazımda iletir; uzunluğu belirsiz başka bir tür
 * sıkıştırma katmanında birikebilirdi. İstek POST olduğu için
 * `EventSource` değil, `fetch` + okuyucu (`readProgress`). Başlıklar
 * hemen gittiği için vekilin 180 sn'lik yanıt BAŞLIĞI sınırı
 * (`response_header_timeout`) artık gövdenin süresini kesmiyor; uçların
 * `maxDuration`ı (200 sn) ve çağrı içi süre bütçeleri yine geçerli.
 * Uzun düşünme arasında bağlantı boşta kalmasın diye `HEARTBEAT_MS`'de
 * bir SSE yorum satırı (": ping") gider; çözümleyici yok sayar.
 *
 * GERİYE UYUM: uç, istemci `Accept: text/event-stream` göndermezse eski
 * JSON yanıtını verir (Portföyüne Sor kutusu ve testler bu yoldan).
 *
 * Saf modül (Web akış API'leri; Node 18+ ve tarayıcı). Testi
 * tests/ai-progress.test.ts.
 */

/** Araç adları (lib/advisor-tools-data.ts) → adım türü. */
export const TOOL_STEPS = {
  teknik_analiz: "technical",
  grafik_ozeti: "chart",
  son_kapanis: "closes",
  bilanco_takvimi: "earnings",
  portfoy_durumu: "portfolio",
  butce_senaryosu: "budget",
  yogunlasma: "concentration",
} as const;

export type ToolStepKind = (typeof TOOL_STEPS)[keyof typeof TOOL_STEPS];

export type ProgressStep =
  /** Sunucu girdiyi topluyor: portföy ya da hisse sayfasının verisi. */
  | { kind: "gather"; scope: "portfolio" | "stock"; symbol?: string }
  /** Modele gidildi (ilk tur). */
  | { kind: "think" }
  /** Model bir araç çağırdı. */
  | { kind: "tool"; tool: ToolStepKind | "other"; symbols: string[] }
  /** Yanıt geldi; sayı (ve üyede tavsiye) denetimi. */
  | { kind: "verify" }
  /** Sayı denetiminden düştü; bir kez yeniden yazılıyor (lib/ai-self-correct.ts). */
  | { kind: "rewrite" };

/** Bir adımda en çok kaç sembol anılır (fazlası "+n"). */
const SYMBOLS_SHOWN = 3;
const SYMBOL = /^[A-Z][A-Z0-9.-]{0,9}$/;

/** Araç girdisindeki semboller (symbol, symbols, changes[].symbol); büyük harf, tekrarsız. */
function symbolsOf(input: unknown): string[] {
  if (!input || typeof input !== "object") return [];
  const record = input as Record<string, unknown>;
  const raw: unknown[] = [];
  if (typeof record.symbol === "string") raw.push(record.symbol);
  if (Array.isArray(record.symbols)) raw.push(...record.symbols);
  if (Array.isArray(record.changes)) raw.push(...record.changes.map((c) => (c && typeof c === "object" ? (c as { symbol?: unknown }).symbol : null)));
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const symbol = item.trim().toUpperCase();
    if (SYMBOL.test(symbol) && !out.includes(symbol)) out.push(symbol);
  }
  return out;
}

/** Modelin araç çağrısı → ilerleme adımı. Bilinmeyen araç "other". */
export function toolStep(name: string, input: unknown): ProgressStep {
  const tool = (TOOL_STEPS as Record<string, ToolStepKind>)[name] ?? "other";
  return { kind: "tool", tool, symbols: symbolsOf(input) };
}

/** Adım metinleri — sözlükte (portfolioAdvisor.chat.steps, askStock.steps), TR+EN. `{symbols}` yer tutucusu. */
export type ProgressCopy = {
  gatherPortfolio: string;
  gatherStock: string;
  think: string;
  tools: Record<ToolStepKind | "other", string>;
  /** Sembolsüz araç çağrısı (ör. portföy durumu, sembolsüz bütçe). */
  toolsPlain: Record<ToolStepKind | "other", string>;
  verify: string;
  rewrite: string;
};

const joinSymbols = (symbols: readonly string[]) =>
  symbols.length > SYMBOLS_SHOWN ? `${symbols.slice(0, SYMBOLS_SHOWN).join(", ")} +${symbols.length - SYMBOLS_SHOWN}` : symbols.join(", ");

/** Okura giden adım cümlesi. */
export function stepLabel(step: ProgressStep, copy: ProgressCopy): string {
  switch (step.kind) {
    case "gather":
      return step.scope === "portfolio" ? copy.gatherPortfolio : copy.gatherStock.replace("{symbols}", step.symbol ?? "");
    case "think":
      return copy.think;
    case "tool":
      return step.symbols.length ? copy.tools[step.tool].replace("{symbols}", joinSymbols(step.symbols)) : copy.toolsPlain[step.tool];
    case "verify":
      return copy.verify;
    case "rewrite":
      return copy.rewrite;
  }
}

/** Adımın kimliği: art arda gelen AYNI adım (aynı araç, aynı semboller) listeye ikinci kez girmez. */
export function stepKey(step: ProgressStep): string {
  return step.kind === "tool" ? `tool:${step.tool}:${step.symbols.join(",")}` : step.kind === "gather" ? `gather:${step.scope}:${step.symbol ?? ""}` : step.kind;
}

/** Listeye ekleme: son adımla aynıysa liste değişmez (yeniden çizim yok). */
export function appendStep(list: readonly ProgressStep[], step: ProgressStep): ProgressStep[] {
  const last = list.at(-1);
  return last && stepKey(last) === stepKey(step) ? (list as ProgressStep[]) : [...list, step];
}

/* ---------------------------------------------------------------------------
   Akış: sunucu (SSE yazımı) ve istemci (SSE okuması)
   --------------------------------------------------------------------------- */

export const HEARTBEAT_MS = 15_000;

/** Bir SSE olayı: `event:` ve tek satırlık JSON `data:`. */
export function sseEvent(event: "step" | "result", data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export type StreamResult = { status: number; body: unknown };

/**
 * İlerleme akışı yanıtı. `run` adımları `emit` ile yayar ve sonucu
 * ({ status, body }) döndürür; sonuç TEK `result` olayıyla gider, akış
 * kapanır. HTTP durumu 200'dür (başlıklar ilk adımdan önce gitti); asıl
 * durum `result.status`te. `run` atarsa 500'lük `{ ok: false, reason:
 * "error" }` gider — akış asla yarım kalmaz.
 */
export function progressResponse(
  run: (emit: (step: ProgressStep) => void) => Promise<StreamResult>,
  options: { headers?: Record<string, string>; heartbeatMs?: number } = {},
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const write = (text: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          open = false;
        }
      };
      const beat = setInterval(() => write(": ping\n\n"), options.heartbeatMs ?? HEARTBEAT_MS);
      let result: StreamResult;
      try {
        result = await run((step) => write(sseEvent("step", step)));
      } catch {
        result = { status: 500, body: { ok: false, reason: "error" } };
      }
      clearInterval(beat);
      write(sseEvent("result", result));
      if (open) controller.close();
      open = false;
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      /* `no-transform`: aradaki katman sıkıştırıp biriktirmesin. */
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
      ...options.headers,
    },
  });
}

/** İstemci SSE'yi istiyor mu (uç iki yanıt biçimini de verir). */
export const wantsStream = (request: Request) => (request.headers.get("accept") ?? "").includes("text/event-stream");

/**
 * Artımlı SSE çözümleyici: parça parça gelen metni olaylara böler. Boş
 * satır olayı bitirir; ":" ile başlayan satır yorumdur (yürek atışı);
 * bozuk JSON'lu olay atlanır.
 */
export function createSseParser() {
  let buffer = "";
  const parseBlock = (block: string): { event: string; data: unknown } | null => {
    let event = "message";
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (!line || line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (data.length === 0) return null;
    try {
      return { event, data: JSON.parse(data.join("\n")) };
    } catch {
      return null;
    }
  };
  return {
    push(chunk: string): { event: string; data: unknown }[] {
      buffer += chunk.replace(/\r\n?/g, "\n");
      const out: { event: string; data: unknown }[] = [];
      let at: number;
      while ((at = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        const parsed = parseBlock(block);
        if (parsed) out.push(parsed);
      }
      return out;
    },
  };
}

const isStep = (value: unknown): value is ProgressStep =>
  Boolean(value) && typeof value === "object" && typeof (value as { kind?: unknown }).kind === "string";

/**
 * Yanıtı oku: SSE ise adımları `onStep`e iletir ve `result` olayını
 * döndürür; JSON ise (erken ret: köken, oturum, dakika sınırı — uç bunları
 * akış açmadan verir) gövdeyi HTTP durumuyla döndürür. Akış `result`
 * olmadan biterse (bağlantı koptu) `{ status: 0, body: null }`.
 */
export async function readProgress(response: Response, onStep: (step: ProgressStep) => void): Promise<StreamResult> {
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("text/event-stream") || !response.body) {
    const body = await response.json().catch(() => null);
    return { status: response.status, body };
  }
  const parser = createSseParser();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let result: StreamResult | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    const events = parser.push(done ? decoder.decode() + "\n\n" : decoder.decode(value, { stream: true }));
    for (const e of events) {
      if (e.event === "step" && isStep(e.data)) onStep(e.data);
      else if (e.event === "result" && e.data && typeof e.data === "object") result = e.data as StreamResult;
    }
    if (done || result) break;
  }
  if (result) reader.cancel().catch(() => {});
  return result ?? { status: 0, body: null };
}
