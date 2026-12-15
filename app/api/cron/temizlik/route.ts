import { NextResponse } from "next/server";
import { lt } from "drizzle-orm";
import { checkBearer, cronReadOnlySkip } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { candlesCache } from "@/lib/schema";
import { candleCutoff, CANDLE_RETENTION_DAYS } from "@/lib/quote-warm";

/**
 * Önbellek tablolarının gece temizliği — deploy/cron-temizlik.sh günde bir.
 * Yalnız `candles_cache`: `CANDLE_RETENTION_DAYS` gündür tazelenmeyen satır
 * (gerekçe lib/quote-warm.ts). `quotes_cache` sembol başına tek satır ve
 * piyasa değerinin taban fiyatı; büyümüyor, silinmez. Üye verisine
 * dokunulmaz (15 Aralık, sahibinin onayıyla).
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const auth = checkBearer(request, process.env.CRON_SECRET);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const readOnly = cronReadOnlySkip();
  if (readOnly) return NextResponse.json(readOnly);

  const cutoff = candleCutoff(new Date());
  try {
    const removed = await db
      .delete(candlesCache)
      .where(lt(candlesCache.fetchedAt, cutoff))
      .returning({ symbol: candlesCache.symbol });
    return NextResponse.json({ candles: removed.length, retentionDays: CANDLE_RETENTION_DAYS, cutoff: cutoff.toISOString() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.name : "failed" }, { status: 500 });
  }
}
