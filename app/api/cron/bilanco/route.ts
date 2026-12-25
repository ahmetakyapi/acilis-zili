import { NextResponse } from "next/server";
import { and, eq, gte, inArray } from "drizzle-orm";
import { checkBearer, cronReadOnlySkip } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { notificationPrefs, notifications, watchlistItems, watchlists } from "@/lib/schema";
import { getEarningsWithOverrides } from "@/lib/earnings-overrides";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { normalizeTiming } from "@/lib/expected-move";
import { formatEtDateLong } from "@/lib/utils";
import { getEarningsBetweenResult } from "@/lib/data";
import { notifyUser } from "@/lib/notifications";
import { getDictionary } from "@/lib/i18n";
import { withLocale } from "@/lib/i18n/routing";

/**
 * "Bilanço yarın" hatırlatması (15 Ekim) — `deploy/cron-bilanco.sh` günde
 * bir çağırır. Tercihi açan hesaplara, takip listelerindeki şirketlerden
 * YARIN (ET) bilanço açıklayacak olanları tek bildirimde gönderir.
 *
 * - Takvim `getEarningsWithOverrides`tan okunur, HAM tablodan değil: elle
 *   tarih düzeltmeleri (earnings_overrides) sağlayıcının önüne geçiyor ve
 *   revize edilmiş eski tarihler `guncelBilanco` ile düşüyor. 20 Ekim'e
 *   kadar bu satır `getEarningsBetween` diyordu ama o yalnız sağlayıcı
 *   tablosunu okuyor: düzeltmenin tam da var olma sebebi olan şirkette
 *   (NVDA, 13 Ekim) hatırlatma ya hiç gitmiyor ya sağlayıcının yanlış
 *   gününe gidiyordu.
 * - Satır-başına-alarm değil GÜNLÜK İŞ: tekrar gönderimi engelleyen şey
 *   kadans (günde tek koşum) + gün-kapsamlı tag (aynı gün ikinci koşum
 *   öncekinin yerine geçer ama yeniden titreştirir — o yüzden crontab'da
 *   tek satır, tekrar yok).
 * - Kullanıcı başına EN ÇOK BİR bildirim: semboller tek gövdede sayılır,
 *   altı taneden fazlası "+n" ile söylenir.
 * - Tablolardan biri yoksa (migration 0033 / takip listeleri) sessizce
 *   atlanır; sonraki koşum dener.
 *
 * TEKRAR DENENEBİLİR (16 Ekim). Günde tek koşum ve tekrarsızlık yüzünden
 * 16:20'de denk gelen bir sürüm (servis birkaç saniye kapalı) ya da Neon
 * hatası o günün hatırlatmalarını sessizce yutuyordu: takvim okunamayınca
 * `getEarningsBetween` boş liste dönüyor, uç 200 "earnings: 0" diyordu.
 * Şimdi okuma hatası 503 (betik günlüğe yazar ve `curl --retry` ile yeniden
 * dener) ve son 12 saatte "bilanço" bildirimi almış hesap atlanır — aynı
 * günün ikinci koşumu kimseye ikinci bildirim göndermez.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Gövdede adıyla sayılan sembol sayısı; kalanı "+n". */
const LISTED_SYMBOLS = 6;

/**
 * TEK KOŞU KİLİDİ (17 Ekim denetimi). Betik `curl --max-time 90 --retry 4`
 * ile çağırıyor; yavaş bir push ucu (her biri 10 sn'ye kadar) koşuyu 90
 * saniyenin ötesine taşıyınca curl yeniden deniyor ama ilk istek sunucuda
 * SÜRÜYOR — ikinci koşu "son 12 saatte bildirim aldı mı" sorusunu ilki daha
 * o kullanıcılara varmadan soruyor ve onlara ikinci bildirim gidiyordu.
 * Uygulama VPS'te tek süreç: süreç içi bayrak yeter. Kilitliyken 200 döner
 * (curl 2xx'i yeniden denemez); ilk koşu işi bitiriyor.
 */
let running = false;

export async function GET(request: Request) {
  const auth = checkBearer(request, process.env.CRON_SECRET);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const readOnly = cronReadOnlySkip();
  if (readOnly) return NextResponse.json(readOnly);
  if (running) return NextResponse.json({ skipped: "running" });
  running = true;
  try {
    return await run();
  } finally {
    running = false;
  }
}

async function run(): Promise<NextResponse> {

  const tomorrow = addEtDays(todayEt(), 1);
  /* Sağlayıcı sorgusu hatayı FIRLATIYOR (okunamayan takvim boş takvim
     değil — 503 ve yeniden deneme); yalnız düzeltme tablosu okunamazsa
     sağlayıcı satırlarına sessizce düşülüyor (`loadOpenOverrides`). */
  let rows: Awaited<ReturnType<typeof getEarningsWithOverrides>>;
  try {
    rows = await getEarningsWithOverrides(tomorrow, tomorrow);
  } catch (error) {
    console.error("[bilanço] takvim okunamadı", tomorrow, error);
    return NextResponse.json({ date: tomorrow, error: "calendar" }, { status: 503 });
  }
  if (rows.length === 0) return NextResponse.json({ date: tomorrow, earnings: 0 });
  const reporting = new Set(rows.map((row) => row.symbol));

  let watchers: { userId: string; symbol: string }[];
  try {
    watchers = await db
      .select({ userId: watchlists.userId, symbol: watchlistItems.symbol })
      .from(watchlistItems)
      .innerJoin(watchlists, eq(watchlistItems.watchlistId, watchlists.id))
      .innerJoin(
        notificationPrefs,
        and(
          eq(notificationPrefs.userId, watchlists.userId),
          eq(notificationPrefs.earningsReminder, true),
        ),
      )
      .where(inArray(watchlistItems.symbol, [...reporting]));
  } catch (error) {
    /* notification_prefs yok (migration 0033) ya da veritabanı düştü —
       ikisi de görünür olmalı: 503, betik günlüğe yazar ve yeniden dener. */
    console.error("[bilanço] takipçiler okunamadı", error);
    return NextResponse.json({ date: tomorrow, error: "db" }, { status: 503 });
  }
  if (watchers.length === 0) {
    return NextResponse.json({ date: tomorrow, earnings: reporting.size, users: 0 });
  }

  const byUser = new Map<string, Set<string>>();
  for (const row of watchers) {
    const set = byUser.get(row.userId) ?? new Set<string>();
    set.add(row.symbol);
    byUser.set(row.userId, set);
  }

  /* Aynı günün önceki koşumunda bildirim almış hesaplar atlanır. Kutu
     tablosu yoksa (migration 0035) bilgi yok — gönderim sürer. */
  const since = new Date(Date.now() - 12 * 3600 * 1000);
  let alreadySent = new Set<string>();
  try {
    const sent = await db
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(
        and(
          eq(notifications.kind, "earnings"),
          gte(notifications.createdAt, since),
          inArray(notifications.userId, [...byUser.keys()]),
        ),
      );
    alreadySent = new Set(sent.map((row) => row.userId));
  } catch {
    /* tablo yok */
  }

  /* OTURUM EKRANLARLA AYNI SÜZGEÇTEN (`dropDoubtfulWindows`): ham takvimin
     saati çoğu şirkette sağlayıcının tahmini. Kanıtlanmayan pencere yazılmaz;
     bu okuma düşerse hatırlatma penceresiz gider. */
  const vetted = await getEarningsBetweenResult(tomorrow, tomorrow).catch(() => null);
  const windows = new Map((vetted?.ok ? vetted.rows : []).map((row) => [row.symbol, normalizeTiming(row.hour)]));

  let delivered = 0;
  let skipped = 0;
  for (const [userId, symbols] of byUser) {
    if (alreadySent.has(userId)) {
      skipped += 1;
      continue;
    }
    const list = [...symbols].sort();
    delivered += await notifyUser(
      userId,
      "earnings",
      (locale) => {
        const t = getDictionary(locale).notifications;
        const named = list.slice(0, LISTED_SYMBOLS).join(", ");
        const rest = list.length - LISTED_SYMBOLS;
        const window = windows.get(list[0]!) ?? null;
        const body = (list.length === 1 ? t.earningsBodyOne : t.earningsBody)
          .replace("{symbols}", rest > 0 ? `${named} +${rest}` : named)
          .replace("{n}", String(list.length))
          /* Gün ve oturum yazılı: kutuda ertesi gün okunan "yarın" tek
             başına hangi günü anlattığını söylemiyor. */
          .replace("{date}", formatEtDateLong(tomorrow, locale))
          .replace("{window}", window ? t.earningsWindow[window] : "")
          .replace(/ +(?=[ .])/g, "");
        return {
          title: t.earningsTitle,
          body,
          path: "/bilancolar/takip",
          /* Gün-kapsamlı tag: aynı günün ikinci koşumu (olmamalı) yığmaz. */
          tag: `earnings-${tomorrow}`,
        };
      },
      withLocale,
      /* Tek hesabın hatası sonrakilerin hatırlatmasını düşürmez (20 Ekim) —
         gerekçe lib/push.ts → deliverPush. */
    ).catch(() => 0);
  }

  return NextResponse.json({
    date: tomorrow,
    earnings: reporting.size,
    users: byUser.size,
    skipped,
    delivered,
  });
}
