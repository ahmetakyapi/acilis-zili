import { ASKED_BY_NAME, expiringShares } from "@/lib/listing";
import { pruneNotifications } from "@/lib/notifications";
import { pruneEmailLog } from "@/lib/email-notify";
import { getDailyMarketSeries } from "@/lib/providers/daily-markets";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { checkBearer, cronReadOnlySkip } from "@/lib/api-auth";
import { and, desc, eq, gte, inArray, isNotNull, isNull, like, lt, lte, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  earningsCalendar,
  economicEvents,
  news as newsTable,
  macroSeries,
  pageViews,
} from "@/lib/schema";
import {
  getCompanyNews,
  getEarningsCalendar,
} from "@/lib/providers/finnhub";
import { DAILY_MARKET_SERIES, MACRO_SERIES, getSeries } from "@/lib/providers/fred";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { calendarRunwayDays, fillEventActuals, releaseDue, syncCalendar } from "@/lib/calendar-sync";
import { translatePendingNews, isTranslateConfigured } from "@/lib/translate";
import {
  getEarningsSymbolsMissingProfile,
  getIndexDriftCandidates,
  getStalestSymbols,
  SYMBOL_TABLE_TAG,
} from "@/lib/data";
import { refreshCompanyProfile } from "@/lib/providers";
import { refreshProfiles } from "@/lib/profile-refresh";
import { storedUsdCap } from "@/lib/market-cap-sql";
import { symbols as symbolsTable } from "@/lib/schema";
import { ALL_MEMBERS } from "@/db/seed/indices";
import { SPOTLIGHT_SYMBOLS } from "@/lib/spotlight";
import { TECHNICAL_SYMBOLS } from "@/lib/technical";
import { reconcileOverrides } from "@/lib/earnings-overrides";
import { upsertEarnings } from "@/lib/earnings-refresh";
import { syncMarketNews } from "@/lib/news-sync";
import { refreshSymbolMetrics } from "@/lib/symbol-metrics";
import { purgeOldErrors } from "@/lib/error-log";
import { syncInvestors } from "@/lib/investor-sync";
import { syncArk } from "@/lib/ark-sync";
import { syncTaxTariffs } from "@/lib/tax-tariff-sync";
import { TAX_TARIFFS_TAG } from "@/lib/tax-data";
import { INVESTORS_TAG } from "@/lib/investor-data";

/**
 * BÜTÇE. Finnhub ücretsiz katmanı dakikada 60 istek kabul ediyor ve bu
 * fonksiyonun toplam süresi 120 saniye. Yani bu koşum en fazla ~120 istek
 * atabilir ve pratikte daha azını atmalı — sınıra dayanmak 429 demek.
 *
 * Sayılar bir dönem bu aritmetiği hiç yapmadan konmuştu: 31 bilanço günü +
 * 20 şirket haberi + 60 profil + ~15 FRED = ~127 istek, yani koşum ancak
 * kotaya çarparak ya da yarıda kesilerek bitebiliyordu. Kuyruktaki iş
 * (profiller) sessizce hiç çalışmıyordu.
 *
 * Yeni dağılım ~84 istek: bilanço takvimi kısaltılmadı (gün gün çekmek bir
 * hata düzeltmesiydi — SNDK böyle kaybolmuştu), kısalan yerler haber ve
 * profil. Profil turu 60'tan 25'e indi. Evren büyüdükçe kalan profilleri
 * haber nöbetinin sonuna böldük. Bu koşumun süresi ve kotası aynı.
 *
 * Skor kartının sektör ölçüleri (2d') koşum başına 15 istek daha ekliyor:
 * toplam ~99, dakikada 60 sınırıyla yüz saniyelik bütçenin içinde. Adım
 * kotaya çarptığı anda kendini kesiyor (lib/symbol-metrics.ts).
 *
 * Ünlü yatırımcılar (0b) Finnhub kotasına DOKUNMUYOR (SEC, OpenFIGI ve
 * Kongre sunucusu) ama süreden yiyor; kendi tavanı var
 * (`INVESTOR_BUDGET_MS`). 13F sezonu dışında ~17 istek, birkaç saniye.
 *
 * İşi ayrı cron uçlarına bölmek (her birine kendi 120 saniyesi) daha iyi
 * olurdu ama cron SAYISI dağıtım planına bağlı; bu düzeltme hangi planda
 * olursa olsun çalışıyor.
 */
const COMPANY_NEWS_SYMBOLS = 12;
const PROFILE_REFRESH_LIMIT = 25;

/**
 * Koşumun kendine ayırdığı süre — fonksiyon sınırının altında bir pay.
 *
 * Adımlar bu süreyi aşmaya başlayınca KALANI ATLIYOR ve raporda söylüyor.
 * Yarıda kesilen bir fonksiyon hiçbir şey söylemeden ölüyordu; atlanan iş
 * ertesi gün zaten tekrar sıraya giriyor.
 *
 * DENETİM ÜÇ DÖNGÜNÜN İÇİNDEYDİ, ADIMLARIN ARASINDA DEĞİL. Sekiz adımdan
 * yalnızca üçü (takvim, şirket haberleri, profiller) bütçeye bakıyordu; o
 * üçü bütçeyi doldurup çıktığında geri kalan beş adım — çeviri, takvim
 * doldurma, endeks denetimi, makro seriler, gerçekleşen değerler — hiçbir
 * şey sormadan koşmaya devam ediyordu. Yani söz verilen "kalanı atla"
 * davranışı tam da gerekli olduğu anda çalışmıyordu.
 *
 * BUDAMA MUAF. Beşinci adım iki `DELETE` ve saniyenin altında; atlanması
 * hiçbir şey kazandırmaz, atlanması tablonun sonsuza kadar büyümesi
 * demektir. Pahalı olanlar 2c, 3 ve 4 — atlanması gerekenler de onlar.
 */
const BUDGET_MS = 100_000;

/**
 * Ünlü yatırımcılar adımının kendi tavanı (28 Eylül).
 *
 * Sezon dışında adım her yatırımcının SEC dosya listesini (16 istek) ve
 * Kongre'nin yıllık indeksini (~60 KB) soruyor, yeni bir şey yoksa çıkıyor:
 * birkaç saniye. Sezonda (Şubat, Mayıs, Ağustos, Kasım ortası) yeni 13F'ler
 * iniyor; Bridgewater'ın tek dosyası bin satır. Tavan dolunca kalan dosyalar
 * ertesi koşuma kalıyor — sıra yeniden eskiye, yani önce güncel dönem.
 *
 * OpenFIGI anahtarsız dakikada 25 istek veriyor (istek başına 10 CUSIP) ve
 * iki istek arası 2,5 saniye; koşum başına en fazla 4 istek, en büyük
 * pozisyon önce. Sezonda yeni CUSIP'lerin tamamı birkaç günde çözülüyor;
 * o arada ekran şirketin bildirimdeki adını yazıyor. `OPENFIGI_API_KEY`
 * verilirse istek başına 100 CUSIP.
 *
 * ADIM ERKEN KOŞUYOR, Finnhub adımlarından önce: sonda dursaydı bütçeyi
 * dolduran günlerde hiç koşmazdı ve sezonun dosyaları haftalarca inmezdi.
 * Tavanı küçük tutmak diğer adımların payını koruyor.
 */
const INVESTOR_BUDGET_MS = 15_000;
/** ARK adımının tavanı — altı küçük CSV normalde iki-üç saniye; gerekçe
    `syncArk` üzerinde. */
const ARK_BUDGET_MS = 15_000;
/**
 * Çeviri adımının (2c) tavanı (20 Ekim). Paket başına SDK sınırı 45 sn ve
 * iki deneme (lib/translate.ts); kırk haberlik koşu tavansız ~3 dakika
 * sürebiliyordu — 100 saniyelik bütçeyi ve betiğin 180 saniyelik curl
 * sınırını aşıp sonraki adımları (profiller, makro, gerçekleşenler)
 * atlatıyordu. Burada yeniden deneme kapalı ve adım en geç bu sürede, her
 * hâlde bütçe + 20 saniyede biter; yetişmeyen paket haber nöbetine kalır
 * (günde üç koşu, deploy/cron-news.sh).
 */
const TRANSLATE_BUDGET_MS = 45_000;
const INVESTOR_MAX_FILINGS = 6;
const INVESTOR_FIGI_REQUESTS = 4;

/**
 * Bilanço takvimi kaç gün ileri çekilir.
 *
 * Bilançolar sayfasının "Ay" sekmesi 29 gün gösteriyor ama burası 14 günde
 * duruyordu: aradaki iki hafta boş görünüyordu ve ancak gün gün yaklaştıkça
 * doluyordu. Sayfanın istediğinden bir gün fazlası çekilir ki sınırda boş
 * satır kalmasın. Maliyeti 31 Finnhub isteği ve koşumun en pahalı adımı bu;
 * yukarıdaki bütçe dağılımı buna göre kuruldu.
 */
const EARNINGS_HORIZON_DAYS = 30;
/**
 * GERİYE DOĞRU YENİDEN ÇEKİLEN GÜN SAYISI — gerçekleşen rakamlar için.
 *
 * Pencere yalnızca ileriye bakıyordu (bugün → +30). Bir rapor tarihi geçince
 * o gün bir daha hiç çekilmiyordu; oysa Finnhub `revenueActual`ı ancak
 * rapordan SONRA dolduruyor. Yani hisse sayfasındaki "Gelir · Gerçekleşen"
 * sütunu yapısal olarak hiç dolamıyordu — ölçüldü: 4.022 geçmiş satırın
 * 2.882'sinde gelir beklentisi var, yalnızca 224'ünde gerçekleşen. EPS
 * gerçekleşeni ayrı uçtan (sürprizler) geldiği için o sütun doluyordu ve
 * fark yanındaki boş sütunu daha da göze batırıyordu.
 *
 * Yedi gün geriye bakmak yediyi de yakalıyor: rapor günü + hafta sonu +
 * sağlayıcının gecikmesi. 7 ek istek, 60/dk limitinin çok altında.
 */
const EARNINGS_BACKFILL_DAYS = 7;
/** Takip listesinin bilançosu bu kadar ileriye kadar sembol sembol aranır —
    teknik bağlamın 45 günlük penceresi + pay (gerekçe adım 1b). */
const TRACKED_EARNINGS_HORIZON_DAYS = 60;

/** Sayfa ölçümü kaç gün saklanır — panelin en geniş penceresi altı ay. */
const VIEW_RETENTION_DAYS = 180;

/**
 * Haber kaç gün saklanır.
 *
 * Günde ~60 genel + ~50 şirket haberi yazılıyor (özet, çeviri ve sembol
 * dizisiyle birlikte) ve hiçbiri silinmiyordu. Ekran zaten yalnızca son
 * 20-60 haberi gösteriyor; birikenin tek etkisi tablo boyutu ve yedek
 * maliyeti. Doksan gün, hisse sayfasındaki "son haberler" penceresinin çok
 * üstünde.
 */
const NEWS_RETENTION_DAYS = 90;

/**
 * Gerçekleşen değeri boş olaylar kaç gün geriye kadar doldurulur.
 *
 * Yedi gündü ve adım bütçe biterse atlanıyordu: bir haftalık kesinti o
 * haftanın olaylarını kalıcı olarak boş bırakıyordu (13 Ekim: geçmiş tarihli
 * bülten bağlamında `actual` hep boş). 45 gün aylık yayının bir sonrakine
 * kadar her şeyi kapsıyor; değer olay gününün vintage'ından okunduğu için
 * geç doldurulan satıra yanlış ayın değeri yapışmıyor. Saat kuralı (30
 * dakika pay, saatsiz olay atlanır) `lib/calendar-sync.ts` → `releaseDue`.
 */
const ACTUALS_LOOKBACK_DAYS = 45;

export const maxDuration = 120;

/**
 * TEK KOŞU KİLİDİ (20 Ekim) — app/api/cron/haberler ve bilanco'daki kilidin
 * aynısı. Betik `curl --max-time 180 --retry 3` ile çağırıyor (deploy/
 * cron-daily.sh); bütçe adımları yalnız BAŞLAMADAN denetliyor, yani geç
 * başlayan bir adım koşuyu 180 saniyenin üstüne itebilir. O zaman curl
 * yeniden deniyor ama ilk istek sunucuda SÜRÜYOR (`maxDuration` VPS'te
 * uygulanmıyor): ikinci koşu bütün günlük tazelemeyi baştan yapıyor, henüz
 * yazılmamış çevirileri bir kez daha ücretliyordu. Uygulama tek süreç;
 * süreç içi bayrak yeter. Kilitliyken 200 (curl 2xx'i yeniden denemez).
 */
let running = false;

/**
 * Günlük senkron — Vercel Cron her sabah 06:00 ET civarı çağırır.
 * Sıra: bilanço takvimi → haberler → makro seriler → gerçekleşen değerler →
 * günlük özet. Her adım kendi hatasını yutar; biri düşse diğerleri çalışır.
 */
export async function GET(request: Request) {
  /* Eskiden `if (secret && ...)` yazıyordu: CRON_SECRET tanımsızsa koşul hiç
     çalışmıyor ve bu uç herkese açık kalıyordu. Sağlayıcılardan veri çekip
     veritabanına yazan bir uç için kabul edilemez — artık üretimde anahtar
     yoksa istek reddediliyor. */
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
  const report: Record<string, string | number> = {};
  const today = todayEt();
  const startedAt = Date.now();
  const outOfTime = () => Date.now() - startedAt > BUDGET_MS;

  /* Günlük kapanışları önce kontrol et: haber/profil bütçesi bu beş
     seriyi atlatmasın. Başarısız kaynak yanıtında son iyi önbelleği koru. */
  await Promise.all(DAILY_MARKET_SERIES.map(async (definition) => {
    try {
      const result = await getDailyMarketSeries(definition, 30, { forceRefresh: true });
      if (result.ok) {
        revalidateTag(`macro:${definition.slug}`, { expire: 0 });
        report[definition.seriesId] = result.data.observations.at(-1)?.date ?? "gözlem yok";
      } else {
        report[definition.seriesId] = `hata: ${result.reason}`;
      }
    } catch {
      report[definition.seriesId] = "hata: yenilenemedi";
    }
  }));

  /* ---- 0b. Ünlü yatırımcılar: SEC 13F + Kongre bildirimleri ----
     Kendi tavanıyla (gerekçe `INVESTOR_BUDGET_MS`). Sağlayıcı hataları
     rapora yazılıyor; tablo yoksa (migration uygulanmadı) veritabanı hatası
     burada yakalanıyor ve koşum devam ediyor. */
  try {
    const result = await syncInvestors({
      deadline: Date.now() + INVESTOR_BUDGET_MS,
      maxFilings: INVESTOR_MAX_FILINGS,
      maxFigiRequests: INVESTOR_FIGI_REQUESTS,
    });
    if (result.changed) revalidateTag(INVESTORS_TAG, { expire: 0 });
    report.investors = result.summary;
  } catch (error) {
    report.investors = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 0c. ARK'ın günlük ETF dosyaları (Cathie Wood'un son işlemleri) ----
     Altı küçük CSV, anahtarsız; dosya tarihi zaten yazılıysa yazım yok.
     13F adımından ayrı `try`: biri düşerse öteki yine koşuyor. */
  try {
    const result = await syncArk({ deadline: Date.now() + ARK_BUDGET_MS });
    if (result.changed) revalidateTag(INVESTORS_TAG, { expire: 0 });
    report.ark = result.summary;
  } catch (error) {
    report.ark = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 0d. Gelir vergisi tarifesi (GİB) ----
     Tek küçük JSON; PDF yalnızca yeni bir yıl belirince (yılda bir) iner ve
     sağlamasından geçmezse yazılmaz. Gerekçe lib/tax-tariff-sync.ts. */
  try {
    const result = await syncTaxTariffs();
    if (result.changed) revalidateTag(TAX_TARIFFS_TAG, { expire: 0 });
    report.taxTariffs = result.summary;
  } catch (error) {
    report.taxTariffs = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 1. Bilanço takvimi (bugün → +30 gün) ----
     Finnhub tek yanıtı ~1500 kayıtla keser; geniş aralık limit yüzünden bazı
     günleri düşürür (SNDK böyle kaybolmuştu). Bu yüzden GÜN GÜN çekilir —
     38 istek (7 geri + 31 ileri), 60/dk limitine sığar. Yazım yine toplu
     upsert'tir.

     Beklenti ve gerçekleşen (epsEstimate/epsActual, revenueEstimate/
     revenueActual) her koşumda ÜZERİNE YAZILIR: analist beklentisi bilanço
     gününe kadar revize olur, sonrasında gerçekleşen değer düşer. Yani bu
     tablo elle bakım istemiyor, kendi kendine güncel kalıyor. */
  try {
    const unique = new Map<
      string,
      NonNullable<Awaited<ReturnType<typeof getEarningsCalendar>> extends infer R
        ? R extends { ok: true; data: (infer T)[] }
          ? T
          : never
        : never>
    >();
    let anyOk = false;
    let firstError = "";
    let skippedDays = 0;
    /* Negatif ofsetler geçmiş haftayı yeniden çekiyor (gerekçe
       `EARNINGS_BACKFILL_DAYS`). Sıra geriden ileriye: gerçekleşenler önce
       düşsün, bütçe biterse uzak gelecek eksik kalsın. */
    for (
      let offset = -EARNINGS_BACKFILL_DAYS;
      offset <= EARNINGS_HORIZON_DAYS;
      offset++
    ) {
      /* Takvim ilk adım ve en önemlisi; yine de sınırsız değil. Bütçe
         biterse kalan günler ertesi koşumda çekilir — o güne kadar takvimin
         uzak ucu eksik kalır, yakın ucu değil. `skippedDays` yalnızca İLERİ
         pencereyi sayar; temizlik sorgusu o sayıyla çalışıyor ve geçmiş
         günler zaten onun kapsamı dışında. */
      if (outOfTime()) {
        skippedDays = EARNINGS_HORIZON_DAYS - Math.max(offset, 0) + 1;
        break;
      }
      const day = addEtDays(today, offset);
      const result = await getEarningsCalendar(day, day);
      if (!result.ok) {
        firstError ||= result.message;
        continue;
      }
      anyOk = true;
      for (const entry of result.data) {
        unique.set(`${entry.symbol}|${entry.reportDate}`, entry);
      }
    }
    if (anyOk) {
      /* Koşumun TEK damgası. Aşağıdaki temizlik "bu koşumda dokunulmayan
         satır" diye ayırıyor; her paket kendi `new Date()`ini yazsaydı
         paketler arasında milisaniyelik fark olur ve ölçüt bulanıklaşırdı. */
      const runAt = new Date();
      const rows = [...unique.values()];
      await upsertEarnings(rows, runAt);

      /* ---- Revize edilmiş tarihin ölü satırını sil ----
         Tekil anahtar `(symbol, report_date)`: sağlayıcı bir şirketin
         beklenen rapor tarihini değiştirdiğinde upsert eski satırı
         güncellemiyor, YENİSİNİ ekliyor ve eskisi tabloda kalıyordu.
         Ölçüldü: 566 sembol-çeyrek çifti birden fazla tarihte duruyordu ve
         takvimde aynı şirket aynı çeyrek için iki kez görünüyordu.

         Silme ÜÇ KOŞULU BİRDEN istiyor, yani asla tekil bir satırı
         düşüremez: satır bu koşumda gerçekten taranan pencerede olacak
         (bütçe yüzünden atlanan günler hariç), bu koşumda dokunulmamış
         olacak ve aynı sembol-çeyrek için DAHA YENİ bir kardeşi bulunacak.
         Geçmiş tarihler pencerenin dışında; gerçekleşen rakamlar duruyor. */
      const taranan = EARNINGS_HORIZON_DAYS - skippedDays;
      if (taranan > 0) {
        const silinen = await db.execute(sql`
          delete from earnings_calendar e
          where e.report_date between ${today} and ${addEtDays(today, taranan)}
            and e.updated_at < ${runAt}
            and e.quarter is not null and e.year is not null
            and exists (
              select 1 from earnings_calendar y
              where y.symbol = e.symbol and y.quarter = e.quarter
                and y.year = e.year and y.updated_at > e.updated_at
            )
        `);
        report.earningsPurged = silinen.rowCount ?? 0;
      }

      report.earnings =
        skippedDays > 0
          ? `${rows.length} (son ${skippedDays} gün bütçe yüzünden atlandı)`
          : rows.length;
    } else {
      report.earnings = `atlandı: ${firstError}`;
    }
  } catch (error) {
    report.earnings = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 1b. Takip edilen sembollerin UZAK bilançosu ----
     Gün gün tarama 30 günde duruyor; teknik bağlam ise 45 gün ileriye
     bakıyor. 13 Ekim taramasında NVDA'nın Kasım ortasındaki bilançosu tam o
     boşluğa düşmüştü: `earnings_next` boş, rutin tarihi web'den arıyordu.
     Bütün takvimi 60 güne uzatmak 30 ek istek demekti; burada yalnızca
     takip listesindeki (teknik ∪ spotlight — hedef rutininin adayları) ve
     penceresinde kaydı OLMAYAN
     semboller, sembol başına TEK istekle soruluyor. Yazım aynı upsert. */
  if (outOfTime()) {
    report.earningsTracked = "atlandı: bütçe";
  } else
  try {
    const horizon = addEtDays(today, TRACKED_EARNINGS_HORIZON_DAYS);
    /* Gün gün taramada hiç görünmeyenler (ana borsa koduyla kayıtlı ADR'ler,
       BRK.B) adıyla sorulur ve ufkun tamamı istenir. */
    const byName = new Set<string>(ASKED_BY_NAME);
    const tracked = [...new Set<string>([...TECHNICAL_SYMBOLS, ...SPOTLIGHT_SYMBOLS, ...ASKED_BY_NAME])];
    const known = await db
      .select({ symbol: earningsCalendar.symbol, reportDate: earningsCalendar.reportDate })
      .from(earningsCalendar)
      .where(
        and(
          inArray(earningsCalendar.symbol, tracked),
          gte(earningsCalendar.reportDate, addEtDays(today, -EARNINGS_BACKFILL_DAYS)),
          lte(earningsCalendar.reportDate, horizon),
        ),
      );
    const have = new Set(known.filter((row) => row.reportDate >= today).map((row) => row.symbol));
    /* Adıyla sorulanın satırını başka hiçbir adım tazelemez; raporu yakınken
       (tarih kayar, sonuç gelir) her koşuda, uzaktayken yalnız satırı yoksa.
       Hepsini her gün sormak günlük turla birlikte dakikalık kotaya
       dayanırdı; bu yüzden sırada da sondalar. */
    const soon = addEtDays(today, EARNINGS_BACKFILL_DAYS);
    const near = new Set(known.filter((row) => row.reportDate <= soon).map((row) => row.symbol));
    const missing = tracked.filter((symbol) => !have.has(symbol) || (byName.has(symbol) && near.has(symbol)));
    let found = 0;
    let failed = 0;
    for (const symbol of missing) {
      if (outOfTime()) break;
      const result = await getEarningsCalendar(
        byName.has(symbol) ? addEtDays(today, -EARNINGS_BACKFILL_DAYS) : addEtDays(today, EARNINGS_HORIZON_DAYS + 1),
        horizon,
        symbol,
      );
      if (!result.ok) continue;
      /* Aynı gün iki kez gelebilir (BRK.A ve BRK.B aynı sembole çevrilir). */
      const rows = [...new Map(result.data.filter((entry) => entry.symbol === symbol).map((entry) => [entry.reportDate, entry])).values()];
      if (rows.length === 0) continue;
      try {
        await upsertEarnings(rows, new Date());
        found += rows.length;
      } catch {
        failed += 1;
      }
    }
    report.earningsTracked = `${missing.length} sembol soruldu, ${found} kayıt${failed ? `, ${failed} yazılamadı` : ""}`;
  } catch (error) {
    report.earningsTracked = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 1c. Elle düzeltilmiş bilanço tarihleri ----
     Takvim yazıldıktan SONRA: sağlayıcı aynı tarihi ve pencereyi artık
     söylüyorsa elle kayıt kapanır, farklı söylüyorsa `conflict` olur
     (`lib/earnings-overrides.ts`). */
  try {
    const tally = await reconcileOverrides(today);
    report.earningsOverrides = tally
      ? `${tally.open} açık, ${tally.conflict} çelişki, ${tally.closed} kapandı`
      : "tablo yok (migration uygulanmadı mı?)";
  } catch (error) {
    report.earningsOverrides = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2. Piyasa haberleri ---- (lib/news-sync.ts; günde üç kez ayrıca /api/cron/haberler) */
  try {
    report.news = await syncMarketNews();
  } catch (error) {
    report.news = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2b. Şirket haberleri ----
     Genel akış Yahoo ağırlıklı ve Yahoo her habere aynı yer tutucu logoyu
     iliştiriyor; o beslemeden okunur bir görsel çıkmıyor. Şirket bazlı uç
     ise makalenin kendi görselini veriyor (Benzinga, SeekingAlpha, Reuters
     foto servisi…). Bu yüzden en büyük şirketler için ayrıca çekiliyor. */
  try {
    const majors = await db
      .select({ symbol: symbolsTable.symbol })
      .from(symbolsTable)
      .where(isNotNull(storedUsdCap))
      .orderBy(desc(storedUsdCap))
      .limit(COMPANY_NEWS_SYMBOLS);

    const from = addEtDays(today, -2);
    let inserted = 0;

    let skipped = 0;
    for (const { symbol } of majors) {
      if (outOfTime()) {
        skipped++;
        continue;
      }
      const result = await getCompanyNews(symbol, from, today);
      if (!result.ok) continue;

      const rows = result.data
        .filter((item) => item.imageUrl)
        .slice(0, 4)
        .map((item) => ({
          providerId: item.providerId,
          headline: item.headline,
          summary: item.summary,
          url: item.url,
          imageUrl: item.imageUrl,
          source: item.source,
          category: item.category,
          symbols: item.symbols?.length ? item.symbols : [symbol],
          publishedAt: item.publishedAt,
        }));

      if (rows.length > 0) {
        await db.insert(newsTable).values(rows).onConflictDoNothing();
        inserted += rows.length;
      }
    }

    report.companyNews =
      skipped > 0 ? `${inserted} (${skipped} sembol atlandı)` : inserted;
  } catch (error) {
    report.companyNews = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2c. Haber çevirisi (Claude — anahtar varsa) ---- */
  if (outOfTime()) {
    report.translate = "atlandı: bütçe";
  } else
  try {
    if (isTranslateConfigured()) {
      report.translate = await translatePendingNews(40, {
        deadline: Math.min(Date.now() + TRANSLATE_BUDGET_MS, startedAt + BUDGET_MS + 20_000),
        maxRetries: 0,
      });
    } else {
      report.translate = "atlandı: DEEPL_API_KEY, ANTHROPIC_API_KEY ya da CLAUDE_ANALYSIS_API_KEY yok";
    }
  } catch (error) {
    report.translate = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2d. Sembol profillerini tazele ----
     Profil; hisse sayısı, sektör ve logoyu taşır. Piyasa değeri sayfalarda
     canlı fiyat × hisse sayısı olarak hesaplandığı için bu kayıtların gün
     içinde tazelenmesi gerekmez — hisse sayısı ancak geri alım/ihraçla
     değişir. Hafta içi burada 25 sembollük pay var. Bu sayı bir
     dönem 60'tı ve koşum 120 saniyelik fonksiyon bütçesini aşıyordu, bu
     yüzden kuyruğun sonundaki profiller sessizce hiç çalışmıyordu (gerekçe
     dosyanın başında). Finnhub'ın dakikada 60 istek sınırı da aynı kapıdan
     geçiyor. */
  try {
    /* Sıra: adla seçilen şirketler → yaklaşan bilançoların tanınmayan
       sembolleri → kalan bütçeyle en uzun süredir güncellenmeyenler. refreshCompanyProfile
       symbols tablosuna kendisi yazar (insert/update).

       Adla seçilenler en başta çünkü onların künyesi EKRANDA KULLANILIYOR:
       takvimde görünür katmana, gün şeridine ve analiz aday havuzuna sembolle
       giriyorlar ama ad, sektör ve logo profilden geliyor. ONDS bu yüzden
       aylarca künyesiz kaldı — bilanço takviminde kaydı vardı, `symbols`
       tablosunda hiç satırı yoktu. Sekiz sembol; günlük 25'lik bütçenin
       yanında küçük ama görmezden gelinecek kadar değil — sayı büyürse
       bütçenin de büyümesi gerekir. */
    const [upcoming, stalest] = await Promise.all([
      getEarningsSymbolsMissingProfile(7, 10),
      getStalestSymbols(PROFILE_REFRESH_LIMIT),
    ]);
    const targets = [
      ...new Set([...SPOTLIGHT_SYMBOLS, ...upcoming, ...stalest]),
    ].slice(0, PROFILE_REFRESH_LIMIT);

    // Kalıcı hatanın yeniden deneme zamanı artık profil damgasından
    // ayrı. "Bulunamadı" yanıtı, eski piyasa değerini taze gösteremez.
    const result = await refreshProfiles(targets, startedAt + BUDGET_MS, refreshCompanyProfile);
    if (result.written) revalidateTag(SYMBOL_TABLE_TAG, { expire: 0 });
    report.profiles = result.written === targets.length ? result.written
      : `${result.written} (${result.skipped} atlandı, ${result.attempted - result.written} hata)`;
  } catch (error) {
    report.profiles = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* Belgeden elle yazılan pay adedi iki aydan kısa sürede eskiyecekse raporda
     görünür: 15 ayı dolunca piyasa değeri sessizce boşalıyor (lib/listing.ts). */
  const expiring = expiringShares();
  if (expiring.length > 0) report.sharesExpiring = expiring.join(", ");

  /* ---- 2d'. Skor kartının sektör ölçüleri ----
     Hisse sayfasındaki skor kartı bir şirketi SEKTÖRÜNE göre konumluyor ve
     bunun için sektördeki her şirketin ölçüsü gerekiyor; sayfa başına
     onlarca Finnhub isteği yerine `symbol_metrics` tablosunda birikiyor.
     Koşum başına küçük bir paket, en eskiden başlayarak (sayı ve gerekçe
     lib/symbol-metrics.ts → SYMBOL_METRICS_BATCH). Tablo yoksa adım
     sessizce atlanıyor ve raporda söylüyor. */
  if (outOfTime()) {
    report.symbolMetrics = "atlandı: bütçe";
  } else
  try {
    report.symbolMetrics = await refreshSymbolMetrics({ outOfTime });
  } catch (error) {
    report.symbolMetrics = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2e. Ekonomik takvimi ileriye doldur ----
     Takvimin ilan edilmiş tarihleri elle tohumlanıyordu ve bir gün bitip
     ekranı sessizce boşaltıyordu. Artık FRED'in yayın takviminden bir yıl
     ileriye kadar uzuyor, koddaki resmî listeler (BLS, BEA, Fed) de her gün
     ekleniyor. Ayrıntı: lib/calendar-sync.ts */
  if (outOfTime()) {
    report.calendar = "atlandı: bütçe";
  } else
  try {
    const sync = await syncCalendar(today);
    report.calendar = `+${sync.announced} ilan, +${sync.inserted} yayın, +${sync.rolling} haftalık${sync.removed > 0 ? `, -${sync.removed} silinen` : ""}`;
    if (sync.problems.length > 0) {
      report.calendarProblems = sync.problems.join(" | ");
    }
    /* Takvimin ömrü rapora yazılır: bu sayı küçülüyorsa senkron çalışmıyor
       demektir ve bunu takvim boşalmadan ÖNCE görmek gerekir. */
    report.calendarRunwayDays = await calendarRunwayDays(today);
  } catch (error) {
    report.calendar = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2f. Endeks listesi güncelliğini yitirdi mi ----
     indices.ts elle bakiliyor ve bir kez gercekten eskidi (SPCX Nasdaq-100'e
     girdi, dosya kacirdi). Otomatik duzeltemiyoruz — Finnhub'in bilesen ucu
     ucretsiz katmanda 403 — ama dev bir sirketin hicbir endekste gorunmemesi
     tespit edilebilir bir tutarsizlik. Raporda cikar, insan bakar. */
  try {
    const known = new Set(ALL_MEMBERS.map((member) => member.symbol));
    const drifting = await getIndexDriftCandidates(known);
    report.indexDrift =
      drifting.length === 0
        ? "yok"
        : drifting
            .slice(0, 5)
            .map((row) => `${row.symbol} (${Math.round(row.marketCap / 1e9)}Mr$)`)
            .join(", ");
  } catch (error) {
    report.indexDrift = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 2g. Eski hata kayıtları ----
     `app_errors` otuz günden eskisini tutmuyor (KVKK metninde yazılı süre).
     Tek bir DELETE, sağlayıcıya gitmiyor; bütçe kontrolü gerekmiyor.
     Fonksiyon hatayı değer olarak döndürüyor, tablo yoksa 0. */
  report.errorsPurged = await purgeOldErrors();

  /* ---- 2h. Eski bildirimler ----
     Gelen kutusu 90 günden eskisini tutmuyor (lib/notifications.ts). */
  report.notificationsPurged = await pruneNotifications();
  /* E-posta defteri de 90 gün (lib/email-notify.ts). */
  report.emailLogPurged = await pruneEmailLog();

  /* ---- 3. Makro seriler ---- */
  if (outOfTime()) {
    report.macro = "atlandı: bütçe";
  } else
  try {
    let count = 0;
    for (const definition of MACRO_SERIES) {
      /* ÖNBELLEKSİZ (25 Aralık 2026): cron günde bir koşuyor ve önbellekteki
         yanıt yayından önceki günden kalabiliyordu; kasım çekirdek PCE'si
         ertesi güne kadar yazılmadı. */
      const result = await getSeries(definition, undefined, { forceRefresh: true });
      if (!result.ok) continue;
      await db
        .update(macroSeries)
        .set({
          // Ad ve birim koddan: tabloda eski ad kalmasın ("Fed Politika Faizi").
          titleTr: definition.titleTr,
          titleEn: definition.titleEn,
          unit: definition.unit,
          latestValue: result.data.latestValue,
          prevValue: result.data.prevValue,
          periodLabel: result.data.periodLabel,
          observations: result.data.observations,
          updatedAt: new Date(),
        })
        .where(eq(macroSeries.seriesId, definition.seriesId));
      count++;
    }
    report.macro = count;
  } catch (error) {
    report.macro = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 4. Geçmiş olayların gerçekleşen değerleri ----
     Son 45 günün olaylarından actual'ı boş olanlara olay gününün FRED
     gözlemini işle. Sonraki açıklama tarihini de takvimden doldur.

     AÇIKLANMAMIŞ OLAY DIŞARIDA. Sorgu bugünün olaylarını da kapsıyordu ve
     cron 06:30 ET civarında koşuyor; ekonomik veriler ise 08:30 ET'de
     çıkıyor. Yani TÜFE gününde, veri daha AÇIKLANMADAN, FRED'in o an
     verdiği en güncel gözlem — geçen ayınki — bugünün olayına "gerçekleşen"
     diye yazılıyordu. Ekranda uydurma bir sayı değil, YANLIŞ TARİHE
     yapıştırılmış gerçek bir sayı görünüyordu ki bu daha da kötü: hiçbir
     yerde şüphe uyandırmıyor.

     Kural: olayın kendi saati geçmediyse dokunma. Payı 30 dakika — FRED
     yayını anında yansıtmıyor. */
  if (outOfTime()) {
    report.actuals = "atlandı: bütçe";
  } else
  try {
    const now = new Date();
    const pending = await db
      .select()
      .from(economicEvents)
      .where(
        and(
          gte(economicEvents.eventDate, addEtDays(today, -ACTUALS_LOOKBACK_DAYS)),
          lte(economicEvents.eventDate, today),
          // Dolu ama fazla haneli satır da okunur (`overPrecise`).
          or(isNull(economicEvents.actual), like(economicEvents.actual, "%.__%")),
        ),
      );
    /* Bugünün açıklanmamış satırları sayılır ama sorulmaz — saat kuralı
       `releaseDue`da, bülten bağlamı da aynı kuralla dolduruyor. */
    const skippedUnreleased = pending.filter(
      (event) => event.eventDate === today && !releaseDue(event, now),
    ).length;
    /* SON GÖZLEM DEĞİL, VINTAGE (13 Ekim): `getSeries` en son gözlemi veriyordu;
       pencere 45 güne çıkınca geçen ayın satırına bu ayın değeri yapışırdı.
       Gerekçe `fillEventActuals`. */
    const { filled } = await fillEventActuals(pending, now);

    // Makro kartlardaki "sonraki açıklama" — takvimdeki ilk ileri tarihli olay
    for (const definition of MACRO_SERIES) {
      const [next] = await db
        .select({ date: economicEvents.eventDate })
        .from(economicEvents)
        .where(
          and(
            eq(economicEvents.fredSeriesId, definition.seriesId),
            gte(economicEvents.eventDate, today),
          ),
        )
        .orderBy(economicEvents.eventDate)
        .limit(1);
      /* Takvimde sıradaki yoksa BOŞALT: geçmiş tarih "Sonraki Açıklama" diye
         kalıyordu. */
      await db
        .update(macroSeries)
        .set({ nextReleaseAt: next?.date ?? null })
        .where(eq(macroSeries.seriesId, definition.seriesId));
    }

    report.actuals = filled;
    /* Atlananlar raporda görünür: sayı sürekli sıfırdan büyükse cron çok
       erken koşuyor demektir ve bu bir ayar sorunu, bir hata değil. */
    if (skippedUnreleased > 0) {
      report.actualsSkipped = `${skippedUnreleased} olay henüz açıklanmadı`;
    }
  } catch (error) {
    report.actuals = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* ---- 5. Ölçüm kayıtlarını buda ----
     Sayfa görüntülemeleri satır satır tutuluyor ve hiçbir şey silmezse tablo
     sonsuza kadar büyür. Panelin en geniş penceresi altı ay; daha eskisinin
     tek faydası fatura. Silme İŞ GÜNÜNE değil takvim gününe göre: ölçüm
     borsanın kapalı olduğu günlerde de birikiyor. */
  try {
    const cutoff = addEtDays(today, -VIEW_RETENTION_DAYS);
    /* SATIRLARI GERİ ÇEKMEDEN SAY. `.returning()` silinen her satırın
       uuid'sini Neon'dan HTTP üzerinden geri getiriyordu; cron birkaç gün
       aksadıktan sonra koştuğunda bu yüz binlerce uuid'lik bir yanıt olabilir
       ve zaten dar olan bütçeyi boşuna yer. Sürücü etkilenen satır sayısını
       zaten veriyor. */
    const deleted = await db.delete(pageViews).where(lt(pageViews.viewedOn, cutoff));
    report.viewsPurged = deleted.rowCount ?? 0;
  } catch (error) {
    report.viewsPurged = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* Haber tablosu da budanıyor — ölçüm buduluyordu ama haber sonsuza kadar
     büyüyordu. Gerekçe NEWS_RETENTION_DAYS'te. */
  try {
    const cutoff = new Date(
      Date.parse(`${addEtDays(today, -NEWS_RETENTION_DAYS)}T00:00:00Z`),
    );
    const deleted = await db
      .delete(newsTable)
      .where(lt(newsTable.publishedAt, cutoff));
    report.newsPurged = deleted.rowCount ?? 0;
  } catch (error) {
    report.newsPurged = `hata: ${error instanceof Error ? error.message : "?"}`;
  }

  /* Bülten üretimi BİLEREK YOK. Cron bir dönem kural tabanlı bir özet
     yazıyordu (madde listesi hâlinde takvim + bilanço + endeks) ve 13:30'da
     günün slotunu dolduruyordu; kart 16:00'ya kadar bu mekanik metni "BUGÜN"
     rozetiyle gösteriyor, elle yazılmış dünkü bülteni ve eskime notunu hiç
     göstermiyordu. Bülteni yalnızca claude.ai rutini yazar (09:00 ET,
     POST /api/brief); o saate kadar kart en son bülteni "dünün yazısı" notuyla
     gösterir — o mekanizma BriefSwitch'te hazır ve doğru davranış bu. */

  return NextResponse.json({ ok: true, date: today, report });
}
