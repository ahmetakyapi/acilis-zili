import { NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { readArmedAt } from "@/lib/alert-state";
import { alertPhase } from "@/lib/alert-phase";
import { staleBySplit } from "@/lib/alert-splits";
import { checkBearer, cronReadOnlySkip } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { percentAlerts, priceAlerts, symbols as symbolsTable } from "@/lib/schema";
import { getStatus } from "@/lib/data";
import { getQuotes } from "@/lib/providers";
import type { Quote } from "@/lib/providers/types";
import { isDirection, sessionReadings } from "@/lib/price-alerts";
import { isPercentDirection } from "@/lib/percent-alerts";
import {
  alertPayload,
  findHits,
  findPercentHits,
  percentPayload,
  type PendingAlert,
  type PendingPercentAlert,
} from "@/lib/alert-sweep";
import { getDictionary } from "@/lib/i18n";
import { withLocale } from "@/lib/i18n/routing";
import {
  deliveredAny,
  loadNotifyRetries,
  recordFirstNotify,
  retryNotify,
  type PercentRetry,
  type PriceRetry,
} from "@/lib/alert-state";
import { logNotifyFailure, notifyUserReport, type NotifyReport } from "@/lib/notifications";
import { withReason, type AlertReason } from "@/lib/alert-reason";
import { loadAlertReasons } from "@/lib/alert-reason-load";
import { memoShared } from "@/lib/shared-memo";
import { classifyDbError, isDbUnavailable } from "@/lib/db-errors";
import { dbBlock } from "@/lib/db-monitor";

/**
 * Alarm taraması — `deploy/cron-alerts.sh` seans boyunca beş dakikada bir
 * çağırır. Gerekçe `lib/alert-sweep.ts`. İki tür tek turda: fiyat hedefi
 * (price_alerts) ve günlük yüzde değişim (percent_alerts, 15 Ekim) — ikisi
 * de AYNI kotasyon paketini okur, yoksa aynı sembolün iki farklı fiyatı
 * iki ayrı alarmı değerlendirirdi (CLAUDE.md → aynı sayı aynı kaynaktan).
 *
 * Üç kapı, üçü de veri dürüstlüğünden:
 * - Piyasa KAPALIYKEN hiçbir şey yapılmıyor: fiyat değişmiyor, yeni bir
 *   tetik olamaz; kapanış fiyatıyla tetiklenecek olan zaten son açık
 *   pencerede tetiklendi.
 * - Paket BAYATSA (sağlayıcı düştü, Neon önbelleğindeki önceki seans)
 *   hiçbir şey yazılmıyor — yazma katmanı bayat kotasyon kullanmaz
 *   (CLAUDE.md "Veri dürüstlüğü" 4). Bayat fiyatla tetiklenen alarm,
 *   okuyucunun telefonuna yanlış bir haber gönderirdi.
 * - Tetik yazması `triggeredAt IS NULL` koşullu ve `returning`li: üst üste
 *   binen iki koşumdan işaretlenen alarm için ikinci bildirim gitmiyor.
 *   Yüzde alarmında `changePct` null olan sembol atlanıyor (null "sıfır"
 *   değil "önceki kapanış bilinmiyor").
 *
 * 16 Ekim'de üç kapı daha:
 * - SEMBOL kendi seansını kanıtlar (`sessionReadings`): paket güncel olsa da
 *   henüz işlem görmemiş hissenin kotasyonu dünün yüzdesini taşıyordu ve
 *   yüzde alarmı sabah dünkü hareketle tetikleniyordu.
 * - Bilinen ve bilinmeyen semboller AYRI paketlerde: uydurma sembolleri
 *   ayıklama bütçesi (8 deneme) tükenince paket düşüyor, herkesin alarmı
 *   atlanıyordu. Bilinmeyen grup düşerse yalnız kendisi düşer.
 * - Yüzde alarmı `createdAt <= şimdi` olunca bakılır: aynı seansta yeniden
 *   kurulan alarm ertesi seansa ertelenir (app/actions/alerts.ts →
 *   rearmPercentAlert), aynı hareket için ikinci bildirim gitmez.
 *   8 Kasım: bu kural SQL'de (`lte`) değil `alertPhase`te (lib/alert-phase.ts)
 *   — alarm düğmesinin "Sonraki Seansta Devreye Girer" künyesi aynı
 *   fonksiyondan okuyor, iki hesap ayrışamaz.
 *
 * 8 Kasım (migration 0043, lib/alert-state.ts): TETİKLENDİ ≠ BİLDİRİLDİ.
 * Her tetiğin ilk bildirim denemesi kanal kanal kayda geçer; hiçbir kanal
 * teslim etmediyse tur sonunda, tetik 2–15 dk yaşındaysa, bildirim BİR KEZ
 * daha denenir (`retried`, `recovered`). Sayfada sahiplenilen fiyat tetiği
 * de buradan denenir. Tur, piyasa kapalıyken ve bekleyen alarm yokken de
 * koşar: tekrarın fiyatla işi yok, tetik anının kayıtlı değerlerini
 * gönderir. Durum tablosu yoksa tur boş geçer (eski davranış).
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tetik kuyruğunun eşzamanlı işçisi ve yeni tetik sahiplenme tavanı —
 * gerekçe GET içinde. 55 sn: tavanda başlamış en uzun tetik (push 10 +
 * posta 10 + 2 + 10 ≈ 32 sn) de biterse yanıt betiğin 90 sn'sine yetişir.
 * 8 Kasım: 50 sn. Bildirim kanalları geçici hatada bir kez daha deniyor
 * (gelen kutusu 0,5 sn arayla, push 5xx'te 1 + 4 sn — lib/notifications.ts,
 * lib/push.ts → pushRetryable); en uzun tetik push 10 + 1 + 4 + posta
 * 10 + 2 + 10 ≈ 38 sn, 50 + 38 yine 90'ın altında.
 */
const SWEEP_WORKERS = 6;
const SWEEP_BUDGET_MS = 50_000;

/**
 * BEKLEYEN ALARM LİSTESİ SÜREÇ NOTUNDA (4 Aralık 2026 — Neon kotası ayın
 * 4'ünde bitti). Seans içinde (ET 04:00–20:00, hafta içi günde 16 saat)
 * tarama beş dakikada bir iki listeyi baştan okuyordu: günde ~384 sorgu ve
 * seans boyunca uyumayan bir işlem birimi. Liste ancak bir YAZMAYLA değişir
 * (alarm kurma/silme/yeniden kurma, tetik — app/actions/alerts.ts,
 * lib/alert-settle.ts, bu uç); `lib/db.ts` her yazmanın tablosunu nota
 * bildirdiği için o tabloya yazılınca not kendiliğinden düşer
 * (lib/shared-memo.ts). Hesap silmenin CASCADE'i bildirilmez: silinmiş
 * alarm notta kalırsa tetik yazması (`id` + `triggeredAt IS NULL`) satır
 * döndürmez ve bildirim gitmez — zararsız. Tavan bir saat (bu süreçte
 * görünmeyen yazar için). Notta `Date` korunur (`unstable_cache` metne
 * çevirirdi; `alertPhase` `createdAt` ile karşılaştırıyor).
 */
const PENDING_TTL_MS = 3_600_000;

/** Veritabanı yokken (kota, bağlantı) tarama hızlı ve sessiz döner — betik saatte bir satır yazar. */
function dbUnavailable(kind: string) {
  return NextResponse.json({ skipped: "db-unavailable", reason: kind });
}

export async function GET(request: Request) {
  const auth = checkBearer(request, process.env.CRON_SECRET);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const readOnly = cronReadOnlySkip();
  if (readOnly) return NextResponse.json(readOnly);

  const now = new Date();
  /* Her çıkış (veritabanı hatası hariç) bildirim tekrarı turundan geçer —
     gerekçe başlıkta. Tavan yeni tetiklerle ORTAK: tur en sonda koşar,
     süre dolduysa kalan tekrarlar sonraki taramaya (pencere 15 dk, tarama
     5 dk) kalır; yeni tetik her zaman önce. */
  const finish = async (body: Record<string, unknown>) =>
    NextResponse.json({ ...body, ...(await retryNotifications(now)) });

  /* KESİCİ AÇIKSA HİÇBİR ŞEY DENENMEZ (4 Aralık 2026): 402 / bağlantı
     hatasından sonra kesici (lib/db-monitor.ts) sorguları zaten anında
     düşürüyor; tekrar turu da veritabanı ister. 200 + `skipped`: betik
     (deploy/cron-alerts.sh) saatte bir uyarı yazar, beş dakikada bir değil. */
  const blocked = dbBlock(now.getTime());
  if (blocked) return dbUnavailable(blocked.kind);

  const status = await getStatus();
  if (status.session === "closed") return finish({ skipped: "closed" });

  let pending: (PendingAlert & { createdAt: Date })[];
  try {
    const rows = await memoShared("alert-sweep:price", { ttlMs: PENDING_TTL_MS, tables: ["price_alerts"] }, () => db
      .select({
        id: priceAlerts.id,
        userId: priceAlerts.userId,
        symbol: priceAlerts.symbol,
        direction: priceAlerts.direction,
        target: priceAlerts.target,
        createdAt: priceAlerts.createdAt,
        triggeredAt: priceAlerts.triggeredAt,
      })
      .from(priceAlerts)
      .where(isNull(priceAlerts.triggeredAt)));
    pending = rows.flatMap(({ createdAt, triggeredAt, ...row }) =>
      alertPhase({ createdAt, triggeredAt }, now) === "armed" &&
      isDirection(row.direction) &&
      Number.isFinite(Number(row.target))
        ? [{ ...row, createdAt, direction: row.direction, target: Number(row.target) }]
        : [],
    );
  } catch (error) {
    /* Veritabanı düştü (tablo 0026'dan beri var). 200 dönerken bu koşum
       "tetik yok" ile ayırt edilemiyordu ve günlüğe hiçbir şey düşmüyordu;
       503 ile cron-alerts.sh hata yolundan yazar (16 Ekim). */
    if (isDbUnavailable(error)) return dbUnavailable(classifyDbError(error) ?? "connection");
    console.error("[alarm] bekleyen alarmlar okunamadı", error);
    return NextResponse.json({ error: "db" }, { status: 503 });
  }

  /* Yüzde alarmları AYRI try/catch: tablo (migration 0033) fiyat
     alarmlarından sonra geldi ve yokluğu fiyat taramasını durdurmamalı. */
  let pendingPct: PendingPercentAlert[] = [];
  try {
    const rows = await memoShared("alert-sweep:percent", { ttlMs: PENDING_TTL_MS, tables: ["percent_alerts", "percent_alert_state"] }, async () => {
      const found = await db.select({
        id: percentAlerts.id,
        userId: percentAlerts.userId,
        symbol: percentAlerts.symbol,
        direction: percentAlerts.direction,
        thresholdPct: percentAlerts.thresholdPct,
        createdAt: percentAlerts.createdAt,
        triggeredAt: percentAlerts.triggeredAt,
      })
      .from(percentAlerts)
      .where(isNull(percentAlerts.triggeredAt));
      /* DEVREYE GİRİŞ ANI DA OKUNUR (25 Aralık 2026). Erteleme 0043'ten beri
         `armed_at`e yazılıyor; tarama yalnız `createdAt`e baktığı için
         "Yeniden Kur" denen alarm aynı seansta hemen yine çalıyordu. */
      const armed = await readArmedAt("percent", found.map((row) => row.id));
      /* Okunamadıysa bu tarama atlanır: "uyku yok" diye notlansa uyuyan
         alarm aynı seansta yeniden çalardı. */
      if (!armed) throw new Error("percent_alert_state okunamadı");
      return found.map((row) => ({ ...row, armedAt: armed.get(row.id) ?? null }));
    });
    /* Uyuyan alarm (devreye giriş ileride) burada elenir — gerekçe başlıkta. */
    pendingPct = rows.flatMap(({ createdAt, armedAt, triggeredAt, ...row }) =>
      alertPhase({ createdAt, armedAt, triggeredAt }, now) === "armed" &&
      isPercentDirection(row.direction) &&
      Number.isFinite(Number(row.thresholdPct))
        ? [{ ...row, direction: row.direction, thresholdPct: Number(row.thresholdPct) }]
        : [],
    );
  } catch (error) {
    if (!isDbUnavailable(error)) console.error("[alarm] yüzde alarmları okunamadı", error);
    pendingPct = [];
  }

  if (pending.length === 0 && pendingPct.length === 0) return finish({ pending: 0 });

  const symbols = [
    ...new Set([...pending.map((alert) => alert.symbol), ...pendingPct.map((alert) => alert.symbol)]),
  ];
  /* Bilinen semboller (evren tablosu) ve bilinmeyenler AYRI paketlerde —
     gerekçe başlıkta. Bir sembol iki türün alarmında da olsa TEK pakette:
     aynı sayı aynı kaynaktan. Sorgu düşerse hepsi tek grupta (eski hâl). */
  let known = new Set<string>();
  try {
    /* Süreç notunda (4 Aralık 2026): aynı alarm kümesi seans boyunca her
       taramada aynı evren sorgusunu atıyordu. `symbols` tablosuna yazılınca
       düşer (lib/shared-memo.ts); evrene yeni giren sembol en geç o yazmada
       görülür, tavan 6 saat. */
    const sorted = [...symbols].sort();
    const rows = await memoShared(`alert-sweep:known:${sorted.join(",")}`, { ttlMs: 6 * 3_600_000, tables: ["symbols"] }, () => db
      .select({ symbol: symbolsTable.symbol })
      .from(symbolsTable)
      .where(inArray(symbolsTable.symbol, sorted)));
    known = new Set(rows.map((row) => row.symbol));
  } catch {
    /* evren tablosu okunamadı — tek grup */
  }
  const groups = [symbols.filter((s) => known.has(s)), symbols.filter((s) => !known.has(s))].filter(
    (group) => group.length > 0,
  );
  const data: Record<string, Quote | undefined> = {};
  let usable = 0;
  for (const group of groups) {
    const pack = await getQuotes(group, status);
    if (!pack.ok || pack.stale) continue;
    usable += 1;
    Object.assign(data, pack.data);
  }
  if (usable === 0) {
    return finish({ pending: pending.length + pendingPct.length, skipped: "stale" });
  }

  /* Paket güncel olsa da her sembol KENDİ seansını kanıtlar — gerekçe
     lib/price-alerts.ts → sessionReadings. */
  const { prices, changes } = sessionReadings(data, status);
  const crossed = findHits(pending, prices);
  /* Hedefi bölünmeden eski kalan tetik çalmaz; `/api/cron/bolunme` düzeltir. */
  const createdOf = new Map(pending.map((alert) => [alert.id, alert.createdAt]));
  const outdated = await staleBySplit(crossed.map((hit) => ({ ...hit, createdAt: createdOf.get(hit.id)! })), now);
  const hits = crossed.filter((hit) => !outdated.has(hit.id));
  const pctHits = findPercentHits(pendingPct, changes);

  /* ALARM GEREKÇESİ (11 Kasım) — "neden hareket etti" tek cümlesi, yalnız
     tetiklenen semboller için, işçilerden ÖNCE ve tek süre tavanıyla
     (lib/alert-reason-load.ts → REASON_DEADLINE_MS, 2,5 sn). Yeni Claude
     çağrısı yok; okuma düşerse ya da yetişmezse bildirim gerekçesiz gider.
     Tavan tetik sahiplenme süresinden (`SWEEP_BUDGET_MS`) düşer, 50 sn'nin
     yanında küçük. */
  const reasons =
    hits.length + pctHits.length > 0
      ? await loadAlertReasons([...hits, ...pctHits].map((hit) => hit.symbol), now).catch(() => new Map<string, AlertReason>())
      : new Map<string, AlertReason>();

  /* HESAP BAŞINA KUYRUK, ALTI İŞÇİ (20 Ekim). Tetikler tek tek, sırayla
     işleniyordu: her biri sahiplenme + gelen kutusu + push (cihaz başına 10
     sn tavan) + alarm postası (10 sn; düşerse 2 sn ara ve bir tekrar). Sert
     bir düşüşte çok sayıda tetik dakikalar sürebiliyor, sondaki okuyucu geç
     haber alıyordu; asılı kalan bir push ucu kaydeden tek hesap (uç adres
     okuyucudan geliyor) her tetiğinde 10 saniye yakıp ARKASINDAKİ herkesi
     bekletiyordu. Şimdi tetikler hesaba göre gruplanır, altı işçi hesap
     kuyruğunu boşaltır: bir hesabın tetikleri kendi içinde sırayla (alarm
     postasının kullanıcı tavanı say-sonra-yaz, yarışmasın), yavaş hesap
     yalnız kendi işçisini tutar. Neon HTTP sürücüsü durumsuz; altı
     eşzamanlı sorgu güvenli. Günlük posta bütçesi de say-sonra-yaz: aynı
     anda sahiplenen işçiler onu en çok beş posta aşabilir — kabul edildi
     (bütçenin servis kotasına karşı payı lib/email-notify.ts → dailyBudget).

     SÜRE TAVANI (`SWEEP_BUDGET_MS`): `maxDuration` VPS'te uygulanmıyor,
     betik 90 sn'de bırakıyor, sonraki tarama beş dakika sonra. Tavandan
     sonra YENİ tetik sahiplenilmez: alarm `triggeredAt IS NULL` kalır ve
     sonraki tarama onu taze fiyatla yeniden değerlendirir. Bedeli bilerek
     kabul edildi: o arada geri dönen kısa bir kesişim kaçabilir — aksi
     hâlde koşular üst üste biniyordu. Sahiplenilmiş tetiğin bildirimi her
     zaman tamamlanır; ertelenen sayı yanıtta `deferred`. */
  let triggered = 0;
  let delivered = 0;
  let deferred = 0;
  const byUser = new Map<string, (() => Promise<void>)[]>();
  const enqueue = (userId: string, job: () => Promise<void>) => {
    const jobs = byUser.get(userId);
    if (jobs) jobs.push(job);
    else byUser.set(userId, [job]);
  };
  for (const hit of hits) enqueue(hit.userId, async () => {
    const claimed = await db
      .update(priceAlerts)
      .set({ triggeredAt: now, triggeredPrice: String(hit.price) })
      .where(and(eq(priceAlerts.id, hit.id), isNull(priceAlerts.triggeredAt), eq(priceAlerts.target, String(hit.target))))
      .returning({ id: priceAlerts.id })
      .catch((error) => {
        console.error("[alarm] tetik yazılamadı", error);
        return [];
      });
    if (claimed.length === 0) return;
    triggered += 1;
    /* Gelen kutusu + push tek girişten (lib/notifications.ts): bildirimi
       açmamış okuyucu da tetiği başlıktaki zilde görür. Tek hesabın hatası
       taramayı durdurmaz (`.catch`, 20 Ekim): bozuk push anahtarlı bir satır
       fırlatıp sonraki bütün tetikleri ve yüzde döngüsünü atlatıyordu —
       gerekçe lib/push.ts → deliverPush. Önce bekle, SONRA topla (20 Ekim):
       `delivered += await …` sol yanı bekleme ÖNCESİ okur; altı işçi
       eşzamanlıyken üst üste binen iki tetikten biri sayaçtan düşüyordu. */
    const report = await sendPriceNotice(hit, now, reasons.get(hit.symbol));
    delivered += report?.push ?? 0;
    /* Sonuç kayda (lib/alert-state.ts): hiçbir kanal teslim etmediyse
       sonraki tarama bir kez daha dener. */
    await recordFirstNotify("price", hit.id, report);
  });
  for (const hit of pctHits) enqueue(hit.userId, async () => {
    const claimed = await db
      .update(percentAlerts)
      .set({ triggeredAt: now, triggeredPct: String(hit.changePct) })
      .where(and(eq(percentAlerts.id, hit.id), isNull(percentAlerts.triggeredAt)))
      .returning({ id: percentAlerts.id })
      .catch((error) => {
        console.error("[alarm] tetik yazılamadı", error);
        return [];
      });
    if (claimed.length === 0) return;
    triggered += 1;
    /* Önce bekle, sonra topla — gerekçe fiyat tetiğinde. */
    const report = await sendPercentNotice(hit, now, reasons.get(hit.symbol));
    delivered += report?.push ?? 0;
    await recordFirstNotify("percent", hit.id, report);
  });

  const accounts = [...byUser.values()];
  await Promise.all(
    Array.from({ length: SWEEP_WORKERS }, async () => {
      for (let jobs = accounts.shift(); jobs; jobs = accounts.shift()) {
        for (const job of jobs) {
          if (Date.now() - now.getTime() > SWEEP_BUDGET_MS) {
            deferred += 1;
            continue;
          }
          await job().catch((error) => console.error("[alarm] tetik işlenemedi", error));
        }
      }
    }),
  );

  return finish({
    pending: pending.length,
    pendingPercent: pendingPct.length,
    symbols: symbols.length,
    triggered,
    delivered,
    deferred,
  });
}

type PriceNotice = PendingAlert & { price: number };
type PercentNotice = PendingPercentAlert & { changePct: number };

/**
 * Bildirimi gönderir, kanal sonuçlarını döndürür; fırlarsa `null` (tek
 * hesabın hatası taramayı durdurmaz — gerekçe yukarıda, 20 Ekim). İlk
 * deneme ve tekrar AYNI yükü kurar: push etiketi alarm başına, posta
 * anahtarı `alert:<id>:<tetik anı>` — `firedAt` tetik anının kendisi
 * olmalı, yoksa tekrar postası yeni bir posta sayılırdı.
 */
async function sendPriceNotice(hit: PriceNotice, firedAt: Date, reason?: AlertReason): Promise<NotifyReport | null> {
  return notifyUserReport(
    hit.userId,
    "alert",
    (locale) => {
      const p = alertPayload(hit, locale, getDictionary(locale).notifications);
      return { title: p.title, body: withReason(p.body, reason, locale), path: `/hisse/${hit.symbol}`, tag: p.tag };
    },
    withLocale,
    { alertId: hit.id, kind: "price", symbol: hit.symbol, direction: hit.direction, target: hit.target, price: hit.price, firedAt, reason },
  ).catch((error) => {
    logNotifyFailure(error);
    return null;
  });
}

async function sendPercentNotice(hit: PercentNotice, firedAt: Date, reason?: AlertReason): Promise<NotifyReport | null> {
  return notifyUserReport(
    hit.userId,
    "percent",
    (locale) => {
      const p = percentPayload(hit, locale, getDictionary(locale).notifications);
      return { title: p.title, body: withReason(p.body, reason, locale), path: `/hisse/${hit.symbol}`, tag: p.tag };
    },
    withLocale,
    { alertId: hit.id, kind: "percent", symbol: hit.symbol, direction: hit.direction, thresholdPct: hit.thresholdPct, changePct: hit.changePct, firedAt, reason },
  ).catch((error) => {
    logNotifyFailure(error);
    return null;
  });
}

/** Kayıtlı tetik değerlerinden bildirimi yeniden kurar; okunamayan satır atlanır (sahiplenmeden). */
function retrySender(row: PriceRetry | PercentRetry): (() => Promise<NotifyReport | null>) | null {
  if (row.kind === "price") {
    const target = Number(row.target);
    const price = Number(row.triggeredPrice);
    if (!isDirection(row.direction) || !Number.isFinite(target) || row.triggeredPrice == null || !(price > 0)) return null;
    const hit = { id: row.id, userId: row.userId, symbol: row.symbol, direction: row.direction, target, price };
    return async () => sendPriceNotice(hit, row.triggeredAt, (await loadAlertReasons([hit.symbol]).catch(() => null))?.get(hit.symbol));
  }
  const thresholdPct = Number(row.thresholdPct);
  const changePct = Number(row.triggeredPct);
  if (!isPercentDirection(row.direction) || !Number.isFinite(thresholdPct) || row.triggeredPct == null || !Number.isFinite(changePct)) {
    return null;
  }
  const hit = { id: row.id, userId: row.userId, symbol: row.symbol, direction: row.direction, thresholdPct, changePct };
  return async () => sendPercentNotice(hit, row.triggeredAt, (await loadAlertReasons([hit.symbol]).catch(() => null))?.get(hit.symbol));
}

/**
 * Bildirimi düşen tetiklerin tekrar turu — gerekçe başlıkta ve
 * lib/alert-state.ts. Aynı işçi sayısı ve süre tavanı (`now`dan ölçülür,
 * yeni tetiklerle ortak). Hesap başına sıralama yok: tekrar seyrek ve
 * posta tekrarsızlığı defterde; günlük bütçenin say-sonra-yaz payı yukarıda
 * kabul edildiği gibi.
 */
async function retryNotifications(now: Date): Promise<{ retried: number; recovered: number; retryDeferred: number }> {
  const queue = (await loadNotifyRetries(now)).flatMap((row) => {
    const send = retrySender(row);
    return send ? [{ row, send }] : [];
  });
  let retried = 0;
  let recovered = 0;
  let retryDeferred = 0;
  await Promise.all(
    Array.from({ length: SWEEP_WORKERS }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        if (Date.now() - now.getTime() > SWEEP_BUDGET_MS) {
          retryDeferred += 1;
          continue;
        }
        let claimed = false;
        const { send } = job;
        const report = await retryNotify(job.row, () => {
          claimed = true;
          return send();
        }).catch((error) => {
          console.error("[alarm] bildirim tekrarı işlenemedi", error);
          return null;
        });
        if (claimed) retried += 1;
        if (deliveredAny(report)) recovered += 1;
      }
    }),
  );
  return { retried, recovered, retryDeferred };
}
