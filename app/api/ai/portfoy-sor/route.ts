import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { progressResponse, wantsStream } from "@/lib/ai-progress";
import { isBot } from "@/lib/analytics";
import { askPortfolio, MAX_TURNS, portfolioQuestionQuota } from "@/lib/portfolio-question";
import { rateLimit } from "@/lib/rate-limit";
import { readTextCapped } from "@/lib/read-body";
import { insightsConfigured } from "@/lib/stock-insights";
import { normalizeQuestion } from "@/lib/stock-question-core";

/**
 * Portföyüne Sor (11 Kasım) — POST `{ question, locale }`. Gerekçe, veri ve
 * doğruluk kuralları lib/portfolio-question.ts.
 *
 * Bu Hisseye Sor ucunun (app/api/ai/hisse-sor) denetimleri aynen: çerez
 * kimliğiyle ücretli çağrı başlatan uç olduğu için köken aynı site olmalı,
 * gövde 2 KB'yi aşamaz, bot ve oturumsuz geri çevrilir, okur başına
 * dakikada 4 istek (portföy girdisi hisse sorusundan ağır). Günlük hak ve
 * uçuştaki soru `askPortfolio`da. Yanıt kişisel: önbelleğe alınmaz.
 */
export const dynamic = "force-dynamic";
/* 90 → 200 sn (2 Aralık 2026): sahipte Opus 5.5 ve bir kez kendini düzeltme;
   en kötü hâlde iki çağrı × 90 sn (lib/stock-insights.ts → OWNER_CALL). */
export const maxDuration = 200;

/* 8 KB (11 Kasım): gövde artık sohbetin önceki üç adımını da taşıyor (soru ≤ 600 + yanıt ≤ 1.200 karakter × 3).
   24 KB (2 Aralık 2026): altı adım (lib/portfolio-question.ts → MAX_TURNS). Orantılı hesap: (600 + 1.200)
   karakter × 6 adım = 10.800 karakter; Türkçe harfler UTF-8'de iki bayt, en kötü ~21,6 KB + soru + JSON
   sarmalı. 32 KB tavanının altında. */
const MAX_BODY_BYTES = 24 * 1024;
const PER_MINUTE = 4;

const respond = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });

/* `history` (11 Kasım): danışmanla sohbetin önceki adımları, en çok üç;
   yalnız bağlam (lib/portfolio-question.ts → PortfolioTurn). 2 Aralık 2026:
   en çok altı (MAX_TURNS). */
const Body = z.object({
  question: z.string().max(600),
  locale: z.enum(["tr", "en"]),
  history: z.array(z.object({ question: z.string().max(600), answer: z.string().max(1200) })).max(MAX_TURNS).optional(),
});

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(process.env.NEXT_PUBLIC_SITE_URL || request.url).origin) return respond({ ok: false, reason: "origin" }, 403);
  if (!insightsConfigured()) return respond({ ok: false, reason: "off" }, 503);
  if (isBot(request.headers.get("user-agent") ?? "")) return respond({ ok: false, reason: "bot" }, 403);
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return respond({ ok: false, reason: "auth" }, 401);
  if (!rateLimit(`portfoy-sor:${userId}`, PER_MINUTE, 60_000).allowed) return respond({ ok: false, reason: "rate", remaining: portfolioQuestionQuota.left(userId) }, 429);

  let body: z.infer<typeof Body>;
  try {
    const raw = await readTextCapped(request, MAX_BODY_BYTES);
    if (raw === null) return respond({ ok: false, reason: "bad-request" }, 400);
    const parsed = Body.safeParse(JSON.parse(raw));
    if (!parsed.success) return respond({ ok: false, reason: "bad-request" }, 400);
    body = parsed.data;
  } catch {
    return respond({ ok: false, reason: "bad-request" }, 400);
  }
  const question = normalizeQuestion(body.question);
  if (!question) return respond({ ok: false, reason: "question", remaining: portfolioQuestionQuota.left(userId) }, 400);

  const statusOf = (result: Awaited<ReturnType<typeof askPortfolio>>) =>
    result.ok
      ? 200
      : result.reason === "quota" || result.reason === "busy"
        ? 429
        : result.reason === "budget"
          ? 503
          : result.reason === "empty"
            ? 404
            : result.reason === "unverified"
              ? 422
              : 502;
  /* İLERLEME AKIŞI (2 Aralık 2026; gerekçe lib/ai-progress.ts): istemci
     `Accept: text/event-stream` gönderirse gerçek adımlar (veri, modele
     gidiş, araç çağrıları, doğrulama, yeniden yazma) akar, yanıt denetimden
     geçtikten sonra tek parça `result` olayıyla gelir. Erken retler
     (köken, oturum, dakika sınırı, gövde) yukarıda düz JSON. */
  if (wantsStream(request)) {
    return progressResponse(
      async (emit) => {
        const result = await askPortfolio(userId, question, body.locale, body.history ?? [], { onProgress: emit });
        return { status: statusOf(result), body: result };
      },
      { headers: { Vary: "Cookie, Accept" } },
    );
  }
  const result = await askPortfolio(userId, question, body.locale, body.history ?? []);
  return respond(result, statusOf(result));
}
