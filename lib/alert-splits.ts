import "server-only";
import { sql } from "drizzle-orm";
import { readArmedAt } from "@/lib/alert-state";
import { db } from "@/lib/db";
import { etParts, todayEt } from "@/lib/market-hours";
import { alertSplitAdjustments, effectiveSplits, splitsAfter, type SplitAlert, type StockSplit } from "@/lib/portfolio-splits";
import { rowsOf } from "@/lib/portfolio-write";
import { getStockSplits } from "@/lib/providers/alpaca-corporate";
import { noteTableWrite } from "@/lib/shared-memo";

/**
 * FİYAT ALARMI VE HİSSE BÖLÜNMESİ (25 Aralık 2026). Bölünme cron'u yalnız
 * portföy partilerini düzeltiyordu; 250 $ altına kurulan alarm 10'a 1
 * bölünmede "18 $" diye çalıyor, üstüne kurulan hiç çalmıyordu.
 *
 * İşaret `price_alert_state.armed_at`: fiyat alarmında boştu (uyku yalnız
 * yüzde alarmının). Düzeltme anını taşıyınca aynı bölünme ikinci kez
 * uygulanmaz ve kuruluş tarihi kaymaz.
 */

const MAX_LOOKBACK_DAYS = 730;
const dayBefore = (today: string, days: number) =>
  new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

async function splitsSince(symbols: string[], from: string, today: string): Promise<StockSplit[] | null> {
  const floor = dayBefore(today, MAX_LOOKBACK_DAYS);
  const result = await getStockSplits(symbols, from > floor ? from : floor, today);
  if (!result.ok) return null;
  return result.data.map((record) => ({ symbol: record.symbol, exDate: record.exDate, ratio: record.newRate / record.oldRate }));
}

export async function applyAlertSplits(now: Date = new Date()): Promise<{ ok: boolean; adjusted: number; skipped: number }> {
  const today = todayEt(now);
  let alerts: SplitAlert[];
  try {
    const result = await db.execute(sql`
      select a.id, a.symbol, a.target::text as target, a.ref_price::text as ref_price,
             ((greatest(a.created_at, coalesce(s.armed_at, a.created_at)) at time zone 'America/New_York')::date)::text as since
        from price_alerts a
        left join price_alert_state s on s.alert_id = a.id
       where a.triggered_at is null`);
    alerts = (rowsOf(result) as { id: string; symbol: string; target: string; ref_price: string | null; since: string }[]).map(
      (row) => ({ id: row.id, symbol: row.symbol, target: row.target, refPrice: row.ref_price, since: row.since }),
    );
  } catch {
    return { ok: false, adjusted: 0, skipped: 0 };
  }
  if (alerts.length === 0) return { ok: true, adjusted: 0, skipped: 0 };
  const from = alerts.reduce((min, alert) => (alert.since < min ? alert.since : min), today);
  const splits = await splitsSince([...new Set(alerts.map((alert) => alert.symbol))], from, today);
  if (!splits) return { ok: false, adjusted: 0, skipped: 0 };

  let adjusted = 0;
  let skipped = 0;
  for (const item of alertSplitAdjustments(alerts, effectiveSplits(splits, today, etParts(now).minutes))) {
    try {
      /* Tek deyim, koşullu: arada çalan ya da değişen alarma dokunulmaz ve
         işaret ancak hedef yazıldıysa konur (gerekçe portfolio-split-apply.ts). */
      const result = await db.execute(sql`
        with updated as (
          update price_alerts
             set target = ${item.target}::numeric, ref_price = ${item.refPrice}::numeric
           where id = ${item.id} and triggered_at is null and target = ${item.fromTarget}::numeric
          returning id
        )
        insert into price_alert_state (alert_id, armed_at, updated_at)
        select id, now(), now() from updated
        on conflict (alert_id) do update set armed_at = excluded.armed_at, updated_at = now()
        returning alert_id`);
      if (rowsOf(result).length > 0) adjusted += 1;
      else skipped += 1;
    } catch {
      skipped += 1;
    }
  }
  /* `with updated as (update …` yazma sayılmıyor (kalıp yalnız deyim başına
     bakar); not elle düşürülmezse tarama bir saat eski hedefi okurdu. */
  if (adjusted > 0) for (const table of ["price_alerts", "price_alert_state"]) noteTableWrite(table);
  return { ok: true, adjusted, skipped };
}

/**
 * Çalmış alarm yeniden kurulurken hedefi: çaldığı sürece düzeltme ona
 * dokunmuyor (yukarıda `triggered_at is null`), kuruluş tarihi de burada
 * yenilendiği için arada olan bölünme bir daha hiç görülmezdi. Sağlayıcı
 * yanıt vermezse eski hedef döner.
 */
export async function splitAdjustedTarget(alert: { id: string; symbol: string; target: string; createdAt: Date }, now: Date = new Date()): Promise<string> {
  const today = todayEt(now);
  const armed = await readArmedAt("price", [alert.id]);
  const at = Math.max(alert.createdAt.getTime(), armed?.get(alert.id)?.getTime() ?? 0);
  const since = todayEt(new Date(at));
  const splits = await splitsSince([alert.symbol], since, today).catch(() => null);
  if (!splits) return alert.target;
  const [change] = alertSplitAdjustments(
    [{ id: alert.id, symbol: alert.symbol, target: alert.target, refPrice: null, since }],
    effectiveSplits(splits, today, etParts(now).minutes),
  );
  return change ? String(change.target) : alert.target;
}

/**
 * Hedefi bölünmeden eski kalan tetikler: bölünme günü düzeltme yazılmadan
 * (açılış öncesi işlem de bölünmüş fiyattan) alarm çalmasın. Yalnız TETİK
 * varken sorulur, tarama başına ek istek yok. Sağlayıcı yanıt vermezse alarm
 * normal çalar: seyrek bir yanlış, kaçan alarmdan iyidir.
 */
export async function staleBySplit(
  hits: readonly { id: string; symbol: string; createdAt: Date | string }[],
  now: Date,
): Promise<Set<string>> {
  if (hits.length === 0) return new Set();
  const today = todayEt(now);
  const armed = await readArmedAt("price", hits.map((hit) => hit.id));
  const since = new Map(hits.map((hit) => [hit.id, todayEt(armed?.get(hit.id) ?? new Date(hit.createdAt))]));
  const from = [...since.values()].reduce((min, day) => (day < min ? day : min), today);
  const splits = await splitsSince([...new Set(hits.map((hit) => hit.symbol))], from, today).catch(() => null);
  if (!splits) return new Set();
  return new Set(hits.filter((hit) => splitsAfter(splits, hit.symbol, since.get(hit.id)!, today).length > 0).map((hit) => hit.id));
}
