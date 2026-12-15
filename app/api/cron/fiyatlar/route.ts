import { NextResponse } from "next/server";
import { checkBearer, cronReadOnlySkip } from "@/lib/api-auth";
import { getStatus, getWarmSymbols } from "@/lib/data";
import { warmQuotes } from "@/lib/providers";
import { warmDue } from "@/lib/quote-warm";

/**
 * Fiyat ısıtma — deploy/cron-fiyatlar.sh her dakika dört kez çağırır.
 * Gerekçe ve bedel lib/quote-warm.ts. Sıklık `warmDue`da: çağrı sık, iş
 * seansa göre seyrek; erken çağrı `not-due` deyip hiçbir şey sormadan döner.
 *
 * Durum süreç belleğinde (sunucu tek süreç; mavi-yeşil geçişte yeni süreç
 * ilk çağrıda ısıtır). Üst üste binen çağrı beklemez, `running` der.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

let running = false;
let lastWarmAt: number | null = null;

export async function GET(request: Request) {
  const auth = checkBearer(request, process.env.CRON_SECRET);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const readOnly = cronReadOnlySkip();
  if (readOnly) return NextResponse.json(readOnly);
  if (running) return NextResponse.json({ skipped: "running" });

  const status = await getStatus();
  if (!warmDue(status.session, lastWarmAt, Date.now())) {
    return NextResponse.json({ skipped: "not-due", session: status.session });
  }
  running = true;
  const started = Date.now();
  try {
    const symbols = await getWarmSymbols();
    if (symbols.length === 0) return NextResponse.json({ skipped: "no-symbols" });
    const result = await warmQuotes(symbols, status);
    // Düşen tur da sayılır: sağlayıcı düşükken her çağrıda yeniden denemek
    // kotayı tüketir; sıradaki tur kendi aralığında yine dener.
    lastWarmAt = started;
    if (!result.ok) {
      return NextResponse.json({ warmed: 0, symbols: symbols.length, session: status.session, error: result.reason });
    }
    return NextResponse.json({
      warmed: Object.keys(result.data).length,
      symbols: symbols.length,
      session: status.session,
      source: result.source,
      stale: Boolean(result.stale),
      ms: Date.now() - started,
    });
  } finally {
    running = false;
  }
}
