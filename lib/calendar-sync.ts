import { and, eq, gt, gte, inArray, isNull, lte, notInArray, sql } from "drizzle-orm";
import { db } from "./db";
import { economicEvents } from "./schema";
import { MACRO_SERIES, getReleaseDates, getReleasedObservation, getSeriesRelease } from "./providers/fred";
import { eventFamily } from "./day-flow";
import { previousRange, storedRange } from "./fomc-statement";
import { addEtDays, etDateTimeToUtc, todayEt } from "./market-hours";
import { announcedEventSeeds, rollingEventSeeds } from "../db/seed/economic-events";

/**
 * Takvimin kendi kendini uzatması.
 *
 * SORUN: ekonomik takvimin ilan edilmiş tarihleri (TÜFE, istihdam raporu)
 * `db/seed/economic-events.ts` içine ELLE işleniyordu ve bir gün bitiyorlardı.
 * Bittiklerinde takvim sessizce boşalıyor — hata yok, sadece "yaklaşan olay
 * yok" yazıyor. Bir yatırımcının TÜFE gününü kaçırması için fazlasıyla
 * yeterli. Tohumu elle tazelemek de çözüm değildi: kimse takvimin dolu olup
 * olmadığını her ay kontrol etmiyor.
 *
 * ÇÖZÜM: FRED zaten her yayının İLAN EDİLMİŞ GELECEK tarihlerini veriyor
 * (`/release/dates`). Günlük cron bunu çekip takvimi bir yıl ileriye kadar
 * dolduruyor. Kaynak resmî, tarih tahmin değil, ve kimsenin bir şey
 * hatırlaması gerekmiyor.
 *
 * ELLE İŞLENEN KAZANIR: aynı gün ve aynı seri için tohumda bir kayıt varsa
 * ona dokunulmuyor. Tohumdaki başlıklar daha iyi ("TÜFE — Temmuz Verisi")
 * ve saatleri kesin; FRED yalnızca onların bittiği yerden devam ediyor.
 *
 * FOMC FRED'DEN GELMEZ. Fed'in toplantı takvimi bir FRED "yayını" değil —
 * politika faizi serisinin bağlı olduğu H.15 günlük yayınlanır ve toplantı
 * günleriyle ilgisi yoktur. FOMC tarihleri koda elle işlenir
 * (`db/seed/economic-events.ts`), canlı takvime ise 25 Aralık 2026'dan beri
 * buradan yazılır (`syncAnnounced`); `manualCoverage()` ömrünü takip ediyor.
 */

/**
 * Takvime olay üreten yayınlar — yayın başına TEK temsilci seri.
 *
 * Neden temsilci: bir FRED yayını birden çok seri taşıyor. TÜFE yayını hem
 * CPIAUCSL hem CPILFESL'i içeriyor; ikisi için de olay üretmek takvime aynı
 * güne iki özdeş satır koyardı. Yayının kendisi bir takvim olayıdır, içindeki
 * her seri değil.
 *
 * Seri kimlikleri MACRO_SERIES'te zaten üretimde kullanılanlardan seçildi;
 * doğrulanmamış yeni bir kimlik eklenmedi.
 */
const CALENDAR_RELEASES = [
  {
    seriesId: "CPIAUCSL",
    slug: "cpi",
    /* BLS ve BEA yayınları 08:30 ET'de çıkar — bu bir kural, tahmin değil.
       FRED yalnızca tarihi veriyor, saati vermiyor. */
    timeEt: "08:30",
    titleTr: "TÜFE Enflasyon Verisi",
    titleEn: "CPI Inflation Data",
    unit: "%",
  },
  {
    seriesId: "PAYEMS",
    slug: "employment-situation",
    timeEt: "08:30",
    titleTr: "İstihdam Raporu",
    titleEn: "Employment Situation",
    unit: "bin",
  },
  {
    seriesId: "PCEPILFE",
    slug: "core-pce",
    timeEt: "08:30",
    titleTr: "Çekirdek PCE, Fed'in Baktığı Enflasyon Ölçüsü",
    titleEn: "Core PCE, the Fed's Preferred Gauge",
    unit: "%",
  },
] as const;

/** Takvim bu kadar gün ileriye doldurulur. */
const HORIZON_DAYS = 365;

type CalendarSyncReport = {
  /** İlan edilmiş listelerden (BLS, BEA, Fed) yazılan gelecek olay sayısı. */
  announced: number;
  /** FRED'den eklenen yeni olay sayısı. */
  inserted: number;
  /** Yuvarlanan kurallı seriden eklenen olay sayısı. */
  rolling: number;
  /** Kaynağı artık vermediği için silinen GELECEK olay sayısı (ertelenen yayın, düzelen kural). */
  removed: number;
  /** Sorun yaşanan yayınlar — sessizce yutulmaz, cron raporunda görünür. */
  problems: string[];
};

/**
 * Takvimi bugünden bir yıl ileriye kadar doldurur.
 *
 * Her adım kendi hatasını yutar ve rapora yazar: FRED düşerse takvim
 * eskisi gibi çalışmaya devam eder, yalnızca uzamaz.
 */
export async function syncCalendar(
  today: string = todayEt(),
): Promise<CalendarSyncReport> {
  const report: CalendarSyncReport = {
    announced: 0,
    inserted: 0,
    rolling: 0,
    removed: 0,
    problems: [],
  };
  const horizon = addEtDays(today, HORIZON_DAYS);

  /* ---- 0. Kodda işlenmiş resmî listeler (BLS, BEA, Fed) ---- */
  await syncAnnounced(report, today);

  /* ---- 1. İlan edilmiş yayın tarihleri (FRED) ---- */

  // Elle işlenmiş kayıtlar önce okunur; üzerlerine yazılmayacak.
  const claimed = new Set<string>();
  try {
    const existing = await db
      .select({
        date: economicEvents.eventDate,
        seriesId: economicEvents.fredSeriesId,
      })
      .from(economicEvents)
      .where(
        and(
          gte(economicEvents.eventDate, today),
          lte(economicEvents.eventDate, horizon),
          inArray(
            economicEvents.fredSeriesId,
            CALENDAR_RELEASES.map((r) => r.seriesId),
          ),
        ),
      );
    for (const row of existing) {
      if (row.seriesId) claimed.add(`${row.seriesId}|${row.date}`);
    }
  } catch (error) {
    report.problems.push(
      `mevcut kayıtlar okunamadı: ${message(error)} — güvenli tarafta kalmak için FRED adımı atlandı`,
    );
    // Neyin zaten var olduğunu bilmeden yazmak çift kayıt üretir.
    return finishWithRolling(report, today);
  }

  for (const release of CALENDAR_RELEASES) {
    try {
      const found = await getSeriesRelease(release.seriesId);
      if (!found.ok) {
        report.problems.push(`${release.slug}: ${found.message}`);
        continue;
      }

      const dates = await getReleaseDates(found.data.id, today, horizon);
      if (!dates.ok) {
        report.problems.push(`${release.slug}: ${dates.message}`);
        continue;
      }

      // FRED geçmiş tarihleri de dönebiliyor; takvim ileriye bakar.
      const listed = dates.data.filter((date) => date >= today && date <= horizon);

      /* ERTELENEN YAYIN (20 Ekim). Slug tarihi taşıyor ve satırlar yalnız
         ekleniyordu: BLS/BEA bir yayını kaydırınca (2025 kapanmasında TÜFE)
         yeni tarih ekleniyor, eskisi yüksek önemli olay olarak kalıyordu —
         takvimde, pazar postasında ve Claude yorumunun girdisinde, yani
         yazma katmanında. FRED'in listesinde artık olmayan GELECEK tarihli
         KENDİ satırlarımız (`fred-release`) silinir; elle işlenmiş kayıtlar
         ve bugünün satırı (gerçekleşeni yazılmış olabilir) dokunulmaz.
         Pencerede tarih yoksa silme de yok: boş `notInArray` her satırı
         seçerdi. */
      if (listed.length > 0) {
        const removed = await db
          .delete(economicEvents)
          .where(
            and(
              eq(economicEvents.source, "fred-release"),
              eq(economicEvents.fredSeriesId, release.seriesId),
              gt(economicEvents.eventDate, today),
              lte(economicEvents.eventDate, horizon),
              notInArray(economicEvents.eventDate, listed),
            ),
          )
          .returning({ id: economicEvents.id });
        report.removed += removed.length;

        /* Koddaki listeden gelen ve FRED'in aynı ay için BAŞKA gün ilan
           ettiği satır da ertelenmiştir. FRED'in hiç günü olmayan ay
           dokunulmaz: orada bilgi yok, erteleme değil. */
        const months = new Set(listed.map((date) => date.slice(0, 7)));
        const family = [release.seriesId, ...Object.keys(RELEASE_OF).filter((id) => RELEASE_OF[id] === release.seriesId)];
        const own = await db
          .select({ id: economicEvents.id, date: economicEvents.eventDate })
          .from(economicEvents)
          .where(and(
            inArray(economicEvents.source, AGENCY_SOURCES),
            inArray(economicEvents.fredSeriesId, family),
            gt(economicEvents.eventDate, today),
            notInArray(economicEvents.eventDate, listed),
          ));
        const moved = own.filter((row) => months.has(row.date.slice(0, 7))).map((row) => row.id);
        if (moved.length > 0) {
          await db.delete(economicEvents).where(inArray(economicEvents.id, moved));
          report.removed += moved.length;
        }
      }

      const rows = listed
        .filter((date) => !claimed.has(`${release.seriesId}|${date}`))
        .map((date) => ({
          eventDate: date,
          eventTimeEt: release.timeEt,
          slug: `fred-${release.slug}-${date}`,
          titleTr: release.titleTr,
          titleEn: release.titleEn,
          importance: "high" as const,
          unit: release.unit,
          fredSeriesId: release.seriesId,
          source: "fred-release",
        }));

      if (rows.length === 0) continue;

      // Aynı slug ikinci kez gelirse dokunma — bu iş her gün tekrar koşuyor.
      await db.insert(economicEvents).values(rows).onConflictDoNothing({
        target: [economicEvents.slug, economicEvents.eventDate],
      });
      report.inserted += rows.length;
    } catch (error) {
      report.problems.push(`${release.slug}: ${message(error)}`);
    }
  }

  return finishWithRolling(report, today);
}

/** Koddaki BLS/BEA listelerinin kaynakları. */
const AGENCY_SOURCES = ["bls-schedule", "bls-rule", "bea-schedule"];

/** Aynı yayının ikinci satırı: FRED'e yalnız temsilci seri sorulur. */
const RELEASE_OF: Record<string, string> = { CPILFESL: "CPIAUCSL", UNRATE: "PAYEMS" };

/** `federalreserve` kaynağının her satırı koddaki listeden çıkar. */
const FED_SOURCE = "federalreserve";

/**
 * KODDAKİ LİSTE CANLIYA KENDİLİĞİNDEN GİDER (25 Aralık 2026). TÜFE, PCE,
 * istihdam ve FOMC tarihleri canlı takvime yalnız elle koşulan tohumla
 * yazılıyordu; FRED gelecek yılı geç ilan edince (25 Aralık'ta 2027'nin
 * TÜFE'si için boş dönüyordu) ocak takvimi boş kaldı, Fed'in 2027 değişikliği
 * de görünmedi. Liste artık her gün ekleniyor.
 *
 * ÇİFT SATIR YOK: FRED o yayının o ayı için satır getirdiyse (aynı gün ya da
 * ERTELENMİŞ gün) koddaki satır eklenmez; ertelemede eskisini FRED adımı
 * siler. Yoksa elle silinen satır her gece geri gelirdi.
 * SİLME yalnız Fed kaynağında ve yalnız gelecekte: orada tek kaynak bu liste,
 * iptal edilen toplantı (27 Ekim 2027) takvimde karar günü diye kalmasın.
 */
async function syncAnnounced(report: CalendarSyncReport, today: string): Promise<void> {
  try {
    const seeds = announcedEventSeeds().filter((event) => event.eventDate >= today);
    if (seeds.length === 0) return;
    const fromFred = await db
      .select({ date: economicEvents.eventDate, seriesId: economicEvents.fredSeriesId })
      .from(economicEvents)
      .where(and(eq(economicEvents.source, "fred-release"), gte(economicEvents.eventDate, today)));
    const monthOf = (seriesId: string | null, date: string) => `${seriesId}|${date.slice(0, 7)}`;
    const taken = new Set(fromFred.map((row) => monthOf(row.seriesId, row.date)));
    const rows = seeds.filter(({ source, fredSeriesId, eventDate }) =>
      !fredSeriesId || !AGENCY_SOURCES.includes(source) || !taken.has(monthOf(RELEASE_OF[fredSeriesId] ?? fredSeriesId, eventDate)));
    if (rows.length > 0) {
      const added = await db.insert(economicEvents).values(rows).onConflictDoNothing({
        target: [economicEvents.slug, economicEvents.eventDate],
      }).returning({ id: economicEvents.id });
      report.announced = added.length;
    }

    const fed = seeds.filter((event) => event.source === FED_SOURCE).map((event) => event.slug);
    if (fed.length === 0) return;
    const removed = await db
      .delete(economicEvents)
      .where(
        and(
          eq(economicEvents.source, FED_SOURCE),
          gt(economicEvents.eventDate, today),
          notInArray(economicEvents.slug, fed),
        ),
      )
      .returning({ id: economicEvents.id });
    report.removed += removed.length;
  } catch (error) {
    report.problems.push(`ilan edilmiş listeler: ${message(error)}`);
  }
}

/** Başvuru kuralı bu kadar gün geriye de üretilir; yanlış güne yazılmış boş satır düzelir. */
const CLAIMS_REPAIR_DAYS = 14;

/**
 * Kurala bağlı seriler — haftalık işsizlik başvuruları.
 *
 * Bunlar için FRED'e gitmeye gerek yok: "her Perşembe 08:30 ET, perşembe
 * federal tatilse çarşamba" bir kural. Tohumdaki üreteç burada da
 * kullanılıyor ki tek bir tanım olsun.
 *
 * KENDİ KENDİNİ ONARIR (20 Ekim): ekleme `onConflictDoNothing`, yani üreteç
 * düzelince eski satır kalırdı (tatil kayması eklenince 26 Kasım 2026
 * perşembesi). Üretilen son haftaya kadar, üretilmeyen satır silinir.
 * `dol-rule`de pencere 14 gün GERİDEN başlar (`CLAIMS_REPAIR_DAYS`):
 * sonradan öğrenilen istisnada yanlış güne yazılmış satır da düzelsin; onun
 * sonucu ve beklentisi silinmeden önce doğru güne taşınır.
 */
async function finishWithRolling(
  report: CalendarSyncReport,
  today: string,
): Promise<CalendarSyncReport> {
  try {
    /* 24 Aralık 2026: tüketici güveninin iki serisi de buradan (gerekçe
       `rollingEventSeeds`). Silme kaynak başına, her kaynağın kendi son
       üretilen gününe kadar: Michigan listesi aralıkta biterken başvuruların
       penceresi bir yıl ileride. */
    const claimsFrom = addEtDays(today, -CLAIMS_REPAIR_DAYS);
    const rows = rollingEventSeeds(today, claimsFrom).map((event) => ({
      eventDate: event.eventDate,
      eventTimeEt: event.eventTimeEt,
      slug: event.slug,
      titleTr: event.titleTr,
      titleEn: event.titleEn,
      importance: event.importance,
      unit: event.unit,
      fredSeriesId: event.fredSeriesId,
      source: event.source,
    }));

    await db.insert(economicEvents).values(rows).onConflictDoNothing({
      target: [economicEvents.slug, economicEvents.eventDate],
    });
    report.rolling = rows.length;

    for (const source of new Set(rows.map((row) => row.source))) {
      const own = rows.filter((row) => row.source === source);
      const last = own.at(-1)?.eventDate;
      if (!last) continue;
      const stale = await db
        .select({
          id: economicEvents.id,
          eventDate: economicEvents.eventDate,
          actual: economicEvents.actual,
          forecast: economicEvents.forecast,
          previous: economicEvents.previous,
        })
        .from(economicEvents)
        .where(
          and(
            eq(economicEvents.source, source),
            gte(economicEvents.eventDate, source === "dol-rule" ? claimsFrom : today),
            lte(economicEvents.eventDate, last),
            notInArray(
              economicEvents.slug,
              own.map((row) => row.slug),
            ),
          ),
        );
      if (stale.length === 0) continue;

      /* DEĞER KAYBOLMAZ: yanlış güne yazılmış satırın sonucu ve beklentisi
         aynı yayının doğru gününe taşınır (24 Aralık 2026 → 23 Aralık).
         Önce taşı, sonra sil: arada düşen istek beklentiyi kaybettirmesin. */
      for (const row of stale) {
        const home = own.find((event) => event.eventDate === addEtDays(row.eventDate, -1));
        if (!home || (row.actual === null && row.forecast === null)) continue;
        await db
          .update(economicEvents)
          .set({ actual: row.actual, forecast: row.forecast, previous: row.previous, updatedAt: new Date() })
          .where(and(eq(economicEvents.slug, home.slug), isNull(economicEvents.actual)));
      }
      await db.delete(economicEvents).where(inArray(economicEvents.id, stale.map((row) => row.id)));
      report.removed += stale.length;
    }
  } catch (error) {
    report.problems.push(`kurallı seriler: ${message(error)}`);
  }
  return report;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "bilinmeyen hata";
}

/**
 * Takvimde kaç gün ileriye kadar YÜKSEK ÖNEMLİ olay var.
 *
 * Cron raporunda görünür: sayı küçülmeye başladıysa senkron çalışmıyor
 * demektir ve bunu takvim tamamen boşalmadan önce görmek gerekir.
 */
export async function calendarRunwayDays(
  today: string = todayEt(),
): Promise<number> {
  try {
    const [row] = await db
      .select({ furthest: sql<string | null>`max(${economicEvents.eventDate})` })
      .from(economicEvents)
      .where(
        and(
          gte(economicEvents.eventDate, today),
          eq(economicEvents.importance, "high"),
        ),
      );

    if (!row?.furthest) return 0;
    return Math.round(
      (Date.parse(`${row.furthest}T00:00:00Z`) -
        Date.parse(`${today}T00:00:00Z`)) /
        86400000,
    );
  } catch {
    return 0;
  }
}

/* --------------------------------------------------------------------------
   Gerçekleşen değerin SAKLANMASI
   -------------------------------------------------------------------------- */

/** Açıklama saatinden bu kadar sonra FRED'e sorulur — yayın anında yansımıyor. */
const RELEASE_GRACE_MINUTES = 30;

type EventRow = typeof economicEvents.$inferSelect;

/** Olayın açıklama anı ve payı geçti mi. Saati olmayan olay "geçmedi". */
export function releaseDue(event: Pick<EventRow, "eventDate" | "eventTimeEt">, now: Date): boolean {
  if (!event.eventTimeEt) return false;
  return etDateTimeToUtc(event.eventDate, event.eventTimeEt).getTime() + RELEASE_GRACE_MINUTES * 60000 <= now.getTime();
}

/**
 * Kurumun açıkladığından fazla hane taşıyan sonuç ("3.73251"): 25 Aralık
 * 2026'dan önce arındırılmış seriden hesaplanıp yazılmış satır. Yeniden
 * okunur ki takvim %3,73, ana sayfa %3,7 demesin.
 */
export function overPrecise(event: Pick<EventRow, "actual" | "fredSeriesId">): boolean {
  const published = MACRO_SERIES.find((series) => series.seriesId === event.fredSeriesId)?.published;
  return published !== undefined && (event.actual?.trim().split(".")[1]?.length ?? 0) > published;
}

/**
 * FRED bir yayını ertesi gün işleyebiliyor (23 Aralık 2026 başvuruları
 * 24'ünün vintage'ında): gün geçtiyse ertesi günün vintage'ına da bakılır,
 * o da yayından önceki günle karşılaştırılarak.
 */
async function lateObservation(seriesId: string, date: string, now: Date) {
  const next = addEtDays(date, 1);
  return next <= todayEt(now) ? getReleasedObservation(seriesId, next, addEtDays(date, -1)) : null;
}

/**
 * Fed kararının sonucu Fed'in kendi bülteninden (gerekçe
 * `lib/fomc-statement.ts`): FRED'in hedef serisi yeni aralığı ertesi gün
 * yazıyor, bu yüzden 9 Aralık 2026 kararının satırı haftalarca boş kaldı.
 * Metin dilden bağımsız ("4.00-4.25"); ekran `formatEventValue`da biçimler.
 * İçe aktarma tembel: `providers/fed` yalnız sunucuda yüklenebilir.
 */
async function fomcActual(date: string): Promise<{ actual: string; previous: string | null } | null> {
  const { getFomcRelease } = await import("./providers/fed");
  const decision = (await getFomcRelease(date))?.decision;
  return decision ? { actual: storedRange(decision), previous: storedRange(previousRange(decision)) } : null;
}

/**
 * Açıklanmış ama `actual`ı boş olayların gerçekleşen değerini FRED'den çekip
 * YAZAR; doldurulmuş satırlarla birlikte listeyi geri döner.
 *
 * NEDEN (13 Ekim). Değer ekranda canlı okunuyordu (Gün Akışı, Takvim:
 * `getReleasedObservation`) ama yalnızca BUGÜNÜN satırı için ve hiçbir yere
 * yazılmıyordu; cron da yalnızca son yedi güne bakıyor ve bütçe biterse
 * adımı atlıyordu. Sonuç: geçmiş tarihli bülten bağlamı (`retrospective`)
 * `actual`ı boş görüyordu ve rutin rakamı web'den arıyordu.
 *
 * VINTAGE, SON GÖZLEM DEĞİL. Değer olay gününün FRED vintage'ından okunuyor
 * (`getReleasedObservation`): iki hafta sonra doldurulan bir TÜFE satırına
 * o arada yayımlanmış bir sonraki ayın değeri yapışmasın. Vintage yeni
 * gözlem göstermiyorsa (yayın ertelenmiş, seri desteklenmiyor) satıra
 * DOKUNULMAZ — uydurma değil boşluk.
 *
 * Yazma hatası yutulur: okuma yolu (bülten bağlamı) yazamasa da değeri
 * yanıtta taşır.
 */
export async function fillEventActuals<T extends EventRow>(
  events: readonly T[],
  now: Date = new Date(),
): Promise<{ events: T[]; filled: number }> {
  let filled = 0;
  const out = await Promise.all(
    events.map(async (event) => {
      if (event.actual !== null && event.actual.trim() !== "" && !overPrecise(event)) return event;
      if (!event.fredSeriesId || !releaseDue(event, now)) return event;
      const fresh = eventFamily(event.slug) === "fomc-rate"
        ? await fomcActual(event.eventDate)
        : (await getReleasedObservation(event.fredSeriesId, event.eventDate)) ??
          (await lateObservation(event.fredSeriesId, event.eventDate, now));
      if (!fresh) return event;
      const next = { ...event, actual: fresh.actual, previous: fresh.previous ?? event.previous };
      try {
        await db
          .update(economicEvents)
          .set({ actual: next.actual, previous: next.previous, updatedAt: new Date() })
          .where(eq(economicEvents.id, event.id));
        filled++;
      } catch {
        /* okuma yolu yine değeri taşır */
      }
      return next;
    }),
  );
  return { events: out, filled };
}
