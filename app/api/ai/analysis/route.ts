import { lastTradeOf } from "@/lib/last-trade";
import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { analysisAccess } from "@/lib/ai-analysis-access";
import { reserveAnalysis, releaseAnalysis } from "@/lib/ai-analysis-quota";
import { analysisModel, failureKind, generateAnalysis } from "@/lib/ai-analysis";
import { AnalysisInput } from "@/lib/ai-analysis-schema";
import { JOB_BUDGET_MS } from "@/lib/ai-analysis-lock";
import { db } from "@/lib/db";
import { aiAnalysisRequests } from "@/lib/schema";
import { getStatus, isKnownSymbol } from "@/lib/data";
import { getQuotes } from "@/lib/providers";
import { readTextCapped } from "@/lib/read-body";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 180;
const respond = (data: unknown, status = 200) => NextResponse.json(data, {
  status, headers: { "Cache-Control": "private, no-store", "Vary": "Cookie" },
});
const HISTORY_LIMIT = 20;
const configured = () => !!process.env.CLAUDE_ANALYSIS_API_KEY && process.env.CLAUDE_ANALYSIS_DISABLED !== "1";

export async function GET(request: Request) {
  try {
    const access = await analysisAccess();
    if (!access || !configured()) return respond({ error: "forbidden" }, 403);
    const params = new URL(request.url).searchParams;
    /* Hesabın kilit hâli (8 Kasım): `inProgress` artık `phase`ten türer;
       `cooldown`da `cooldownUntil` masanın "Tekrar Dene" geri sayımını
       besler. `?state=1` yalnız bu alanları döndürür — masa başarısız
       denemeden sonra soğumayı buradan öğrenir, rapor geçmişini okumaz. */
    const state = { phase: access.phase, cooldownUntil: access.cooldownUntil,
      inProgress: access.phase === "running", remaining: access.remaining, dailyLimit: access.dailyLimit };
    if (params.get("state") === "1") return respond(state);
    const symbol = params.get("symbol")?.toUpperCase();
    const locale = params.get("locale");
    // Analizlerim'den gelen bağlantı: rapor başka dilde üretilmiş olabilir, dil süzgeci uygulanmaz.
    const id = z.uuid().safeParse(params.get("id"));
    const history = await db.select({ id: aiAnalysisRequests.id, symbol: aiAnalysisRequests.symbol,
      horizon: aiAnalysisRequests.horizon, locale: aiAnalysisRequests.locale, result: aiAnalysisRequests.result,
    }).from(aiAnalysisRequests).where(and(
      eq(aiAnalysisRequests.userId, access.userId), eq(aiAnalysisRequests.status, "completed"),
      id.success ? eq(aiAnalysisRequests.id, id.data) : undefined,
      !id.success && symbol ? eq(aiAnalysisRequests.symbol, symbol) : undefined,
      !id.success && locale ? eq(aiAnalysisRequests.locale, locale) : undefined,
    )).orderBy(desc(aiAnalysisRequests.createdAt)).limit(HISTORY_LIMIT);
    return respond({ ...state, history,
      current: symbol && !id.success ? await currentQuote(symbol) : null });
  } catch { return respond({ error: "unavailable" }, 503); }
}

/** "Rapordan Bugüne" için: bayat kotasyon büyük puntoyla gösterilmez, hiç gönderilmez. */
async function currentQuote(symbol: string) {
  try {
    const status = await getStatus();
    const quotes = await getQuotes([symbol], status);
    const day = quotes.ok && !quotes.stale ? quotes.data[symbol] : null;
    // Raporun fiyatı da son işlemden yazılıyor (lib/ai-analysis.ts): aynı taban.
    const quote = day ? lastTradeOf(day) : null;
    return quote ? { price: quote.price, at: quote.tradedAt ?? null, realtime: !!quote.realtime } : null;
  } catch { return null; }
}

export async function POST(request: Request) {
  // Cookie kimliğiyle yazan uç: başka sitelerden ücretli istek üretilemez.
  if (request.headers.get("origin") !== new URL(process.env.NEXT_PUBLIC_SITE_URL || request.url).origin) return respond({ error: "origin" }, 403);
  if (Number(request.headers.get("content-length") || 0) > 1024) return respond({ error: "invalid-input" }, 400);
  let id: string | null = null;
  let userId: string | null = null;
  let completed = false;
  try {
    const access = await analysisAccess();
    if (!access) return respond({ error: "forbidden" }, 403);
    if (!configured()) return respond({ error: "unavailable" }, 503);
    // Tavan okurken sayılır: parçalı gövde Content-Length taşımaz (lib/read-body.ts, 20 Ekim).
    const raw = await readTextCapped(request, 1024);
    if (raw === null) return respond({ error: "invalid-input" }, 400);
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return respond({ error: "invalid-input" }, 400); }
    const parsed = AnalysisInput.safeParse(input);
    if (!parsed.success) return respond({ error: "invalid-input" }, 400);
    const { requestId, symbol, horizon, locale } = parsed.data;
    if (!(await isKnownSymbol(symbol))) return respond({ error: "unknown-symbol" }, 400);
    // Aynı işin ağ üzerinden tekrar gönderilmesi ikinci Claude ücretini üretmez.
    const [previous] = await db.select().from(aiAnalysisRequests).where(and(
      eq(aiAnalysisRequests.id, requestId), eq(aiAnalysisRequests.userId, access.userId),
    )).limit(1);
    if (previous) {
      if (previous.symbol !== symbol || previous.horizon !== horizon || previous.locale !== locale) return respond({ error: "invalid-input" }, 400);
      if (previous.status === "completed" && previous.result) return respond({ id: requestId, result: previous.result, reused: true });
      return respond({ error: previous.status === "processing" ? "busy" : "analysis-failed" }, previous.status === "processing" ? 429 : 503);
    }
    /* Son an rezervasyondan sayılır (isteği göndermeden önce alınır: veritabanının
       `now()`ından erken düşer, pay güvenli yanda kalır). Kilit `LOCK_MS`, iş
       `JOB_BUDGET_MS` (kilitten türer, lib/ai-analysis-lock.ts). İş bu ana kadar
       bitmezse kendisi düşer ve hakkı iade eder; kilidi aşıp kurtarmayla yarışmaz. */
    const deadline = Date.now() + JOB_BUDGET_MS;
    if (!(await reserveAnalysis(access.userId, requestId))) {
      const current = await analysisAccess();
      return respond({ error: current?.remaining === 0 ? "quota" : "busy" }, 429);
    }
    id = requestId; userId = access.userId;
    await db.insert(aiAnalysisRequests).values({ id, userId, symbol, horizon, locale,
      status: "processing", model: analysisModel() });
    const result = await generateAnalysis(symbol, horizon, locale, deadline, async ({ inputTokens, outputTokens, model }) => {
      await db.update(aiAnalysisRequests).set({ inputTokens, outputTokens, model }).where(and(eq(aiAnalysisRequests.id, requestId), eq(aiAnalysisRequests.userId, access.userId)));
    });
    if (!configured()) throw new Error("forbidden");
    // Yetki/kilit kontrolü sonuç kaydıyla aynı SQL'de: iptal edilmiş iş yayınlanmaz.
    const saved = await db.update(aiAnalysisRequests).set({ status: "completed", result }).where(and(
      eq(aiAnalysisRequests.id, id), eq(aiAnalysisRequests.userId, userId), eq(aiAnalysisRequests.status, "processing"),
      sql`EXISTS (SELECT 1 FROM ai_analysis_access WHERE user_id = ${userId}::uuid AND enabled = true AND lock_id = ${id}::uuid AND lock_until > now())`,
    )).returning({ id: aiAnalysisRequests.id });
    if (!saved.length) throw new Error("forbidden");
    completed = true;
    return respond({ id, result, reused: false });
  } catch (error) {
    if (id && userId) {
      try { await db.update(aiAnalysisRequests).set({ status: "failed" }).where(and(eq(aiAnalysisRequests.id, id), eq(aiAnalysisRequests.userId, userId), eq(aiAnalysisRequests.status, "processing"))); }
      catch { /* Gizli upstream hata metni loglanmaz. */ }
    }
    // Neden düştüğü artık sunucu günlüğünde görünüyor (25 Ekim: BE raporu
    // izsiz düştü); yalnız sınıf, kod ve tür — üst katman metni yazılmaz.
    console.error("[claude analiz] düştü", failureKind(error));
    const code = error instanceof Error ? error.message : "unavailable";
    // Veri turu bütçeyi aştıysa ("data-timeout", günlükte ayrı görünür) okura veri hatası olarak gider.
    const safe = code === "data-unavailable" || code === "data-timeout" ? "data-unavailable" : code === "forbidden" ? code : "analysis-failed";
    return respond({ error: safe }, safe === "forbidden" ? 403 : 503);
  } finally {
    if (id && userId) {
      try { await releaseAnalysis(userId, id, !completed); } catch { /* Süreli kilit sonraki istekte temizlenir. */ }
    }
  }
}
