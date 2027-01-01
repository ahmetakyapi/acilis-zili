import { BAR_ADJUSTMENT, type BarAdjustment } from "./bar-adjustment";
import { getSpinOffs, type SpinOffRecord } from "./alpaca-corporate";
import { quoteOnExDate, rebaseOnSpinOff } from "../spin-off";
import { clockOf } from "../session-clock";
import { canonicalSymbol } from "../symbols";
import { positiveNumber } from "../market-cap";
import { FEED_DELAY_MINUTES, SESSION_BOUNDS, addEtDays, etDateTimeToUtc, etParts, quotedCloseMinutes, todayEt, type MarketStatus } from "../market-hours";
import { type ProviderFail,
  fail,
  ok,
  type Bar,
  type ChartRange,
  type ProviderResult,
  type Quote,
  responseDate,
} from "./types";
import { withBody } from "./timeout";
import { retryOnRateLimit } from "./rate-limit";
import { alpacaRequestKind, SAVING_REVALIDATE_SECONDS } from "./quota-guard";
import { ALPACA_BUDGET_PER_MINUTE, RequestBudget, SymbolMemo } from "./symbol-memo";
import { noteProviderResponse, providerSaving } from "./usage";

/**
 * Alpaca Market Data — fiyat ve grafik barları.
 *
 * BESLEME SEÇİMİ — ÖLÇÜLEREK DEĞİŞTİ.
 *
 * Uzun süre `iex` kullanıldı: "gerçek zamanlı" olduğu için doğru seçim gibi
 * duruyordu. IEX tek bir borsa ve konsolide tape'in yalnızca küçük bir
 * dilimini görüyor. Ölçüldü (19 Ağustos 2026 kapanışı, ekrandaki sayı /
 * gerçek konsolide hacim):
 *
 *     MRNA 3,67M / 199,3M (%1,8)   ·   INTC  4,43M / 110,3M (%4,0)
 *     NVDA 2,79M /  97,6M (%2,9)   ·   PFE   3,89M /  59,8M (%6,5)
 *
 * Oran sembolden sembole %2 ile %8 arasında değiştiği için asıl zarar
 * sayının küçüklüğü değil SIRALAMANIN BOZULMASIYDI: Şirketler dizini
 * "hacme göre sırala" dendiğinde gerçekte birinci olan MRNA'yı üçüncü,
 * gerçekte listede olmayan CMG ile CMCSA'yı ilk ona koyuyordu. Aynı besleme
 * gün barının açılış/en yüksek/en düşük değerlerini ve ÖNCEKİ KAPANIŞI da
 * kendi dilimiyle üretiyor, yani değişim yüzdesi de resmî kapanışa göre
 * değil IEX'in kendi kapanışına göre hesaplanıyordu.
 *
 * Daha kötüsü seans dışında: IEX'te açılış öncesi ve kapanış sonrası işlem
 * akmıyor. Sabah 05:58 ET'de sorulduğunda IEX'in "son işlemi" DÜNKÜ
 * kapanıştı (14 saat önce), oysa konsolide tape o dakikanın açılış öncesi
 * fiyatını veriyordu. Adı "Açılış Zili" olan ve açılış öncesini anlatan bir
 * sitede bu, ürünün tam merkezindeki veri boşluğuydu.
 *
 * Ücretsiz katman konsolide tape'i 15 dakika gecikmeyle veriyor ve iki
 * kapıdan geçiyor — anlık uçlarda `delayed_sip`, tarihsel bar ucunda `sip`.
 * Bu site gün sonu ve açılış öncesi okunuyor; 15 dakikalık gecikme, hacmin
 * yirmide birini görmekten çok daha ucuz. Ekrandaki künye gecikmeyi yazıyor.
 *
 * TUZAK: tarihsel bar ucunda `sip` yalnızca `end` verilmediğinde (ya da
 * `end` 15 dakikadan eskiyken) çalışıyor; "şimdi"yi kapsayan bir aralık
 * istenirse uç 403 döndürüyor. Bu dosyada `/bars` çağrılarının hiçbiri
 * `end` göndermiyor — Alpaca aralığı kendisi 15 dakika öncesinde kesiyor.
 * Yeni bir çağrı eklerken `end` verme.
 */

const BASE = "https://data.alpaca.markets/v2/stocks";
/** Anlık uçlar (`/snapshots`) — konsolide tape, 15 dakika gecikmeli. */
const SNAPSHOT_FEED = "delayed_sip";
/** Tarihsel bar ucu — aynı tape'in tarihsel kapısı. `end` VERME. */
const BAR_FEED = "sip";

function credentials(): { key: string; secret: string } | null {
  const key = process.env.ALPACA_API_KEY_ID;
  const secret = process.env.ALPACA_API_SECRET_KEY;
  if (!key || !secret) return null;
  return { key, secret };
}

export function isAlpacaConfigured(): boolean {
  return credentials() !== null;
}

/** Sağlayıcıya kesin giden isteklerin dakikalık bütçesi — süreç başına tek. */
const alpacaBudget = new RequestBudget(ALPACA_BUDGET_PER_MINUTE);

type FetchOpts = {
  revalidate: number;
  tags?: string[];
  /**
   * Next'in veri önbelleğini TAMAMEN atla.
   *
   * `revalidate` süresi dolmuş bir kaydı Next hemen atmıyor: isteğe eski
   * gövdeyi verip tazelemeyi arkasında yapıyor (stale-while-revalidate).
   * Trafiği yoğun bir sitede fark birkaç saniye; günde birkaç kez okunan bir
   * sayfada aradaki boşluk SEANS DEĞİŞTİRECEK kadar açılıyor — okuyucunun
   * gördüğü paket, onun bir önceki ziyaretinde çekilmiş olan.
   *
   * Bayrak bu yüzden var ve yalnızca bir yerde açılıyor: `fetchQuotes` elindeki
   * paketin seans gününü kontrol ediyor, paket eskiyse aynı isteği bir kez
   * önbelleksiz tekrarlıyor. Normal yolda kapalı — her çizimde sağlayıcıya
   * gitmek TTL'in var oluş sebebini ortadan kaldırırdı.
   */
  fresh?: boolean;
};

async function alpacaFetch<T>(
  path: string,
  params: Record<string, string>,
  opts: FetchOpts,
): Promise<ProviderResult<T>> {
  const creds = credentials();
  if (!creds) {
    return fail(
      "alpaca",
      "missing-key",
      "ALPACA_API_KEY_ID / ALPACA_API_SECRET_KEY tanımlı değil",
    );
  }

  const url = `${BASE}${path}?${new URLSearchParams(params).toString()}`;
  const kind = alpacaRequestKind(url);
  /* KOTA KORUMASI (27 Kasım; kural lib/providers/quota-guard.ts). Kalan
     hak azken ya da 429'dan sonra pencere sıfırlanana kadar: önbelleksiz ek
     istek hiç atılmaz (çağıran önbellekteki pakete düşer), önbellekli
     istek eldeki kaydı en az `SAVING_REVALIDATE_SECONDS` taze sayar, 429'da
     yeniden deneme yok. */
  const saving = providerSaving("alpaca");
  if (saving && opts.fresh) {
    return fail("alpaca", "rate-limited", "Alpaca kotası korunuyor");
  }
  /* ORTAK BÜTÇE (27 Kasım; gerekçe lib/providers/symbol-memo.ts):
     önbelleksiz istek sağlayıcıya KESİN gider, dakikalık bütçeden düşer.
     Bütçe bitince atılmaz; çağıran eldekine düşer. */
  if (opts.fresh && !alpacaBudget.take(Date.now())) {
    return fail("alpaca", "rate-limited", "Alpaca istek bütçesi doldu");
  }
  const revalidate = saving ? Math.max(opts.revalidate, SAVING_REVALIDATE_SECONDS) : opts.revalidate;

  try {
    /* Süre sınırı gövdeyi de kapsıyor — gerekçe lib/providers/timeout.ts'te
       (`withBody`). Hata gövdesi de yarışın içinde okunuyor; yanıt kaydı
       gövdeden önce, başlıklar gelir gelmez. 429'da kısa bekleyip yeniden
       deniyor — dakikalık pencere, gerekçe lib/providers/rate-limit.ts. */
    const { res, body } = await retryOnRateLimit(() => withBody(
      fetch(url, {
        headers: {
          "APCA-API-KEY-ID": creds.key,
          "APCA-API-SECRET-KEY": creds.secret,
          accept: "application/json",
        },
        ...(opts.fresh
          ? { cache: "no-store" as const }
          : { next: { revalidate, tags: opts.tags } }),
      }),
      (r) => {
        noteProviderResponse("alpaca", r, new Date(), kind);
        return r.ok ? r.json() : safeText(r);
      },
    ), saving ? { retries: 0 } : {});

    if (res.status === 429) {
      return fail("alpaca", "rate-limited", "Alpaca istek limiti aşıldı");
    }
    if (res.status === 404) {
      return fail("alpaca", "not-found", "Sembol bulunamadı");
    }
    if (!res.ok) {
      return fail(
        "alpaca",
        "upstream-error",
        `Alpaca ${res.status}: ${body}`,
      );
    }

    return ok(body as T, "alpaca", {
      fetchedAt: responseDate(res),
    });
  } catch (error) {
    return fail(
      "alpaca",
      "network",
      error instanceof Error ? error.message : "Alpaca'ya ulaşılamadı",
    );
  }
}

async function safeText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 200);
  } catch {
    return "gövde okunamadı";
  }
}

/** A single rejected identifier must not erase the other 199 symbols.
 * Only remove an explicitly named member of this request; network errors are
 * never retried here (429 is retried once inside `alpacaFetch`, rate-limit.ts). The retry budget prevents malformed lists flooding
 * the provider. Known share-class aliases are normalized before this point.
 */
/**
 * GEÇERSİZ SEMBOL BİR SAAT HATIRLANIR (15 Aralık 2026, fiyat ısıtma —
 * lib/quote-warm.ts). Alpaca tanımadığı tek sembol için bütün paketi 400
 * ile reddediyor; aşağıdaki döngü sembolü çıkarıp paketi yeniden soruyor.
 * Isıtma aynı evreni 15 saniyede bir sorunca bu ayıklama her turda baştan
 * yapılırdı. (Canlıda ölçülen dakikada ~80 isteğin asıl sebebi bu değil,
 * evrenin boyutuydu: lib/quote-warm.ts → `WARM_LIMIT`.) Ayıklanan sembol artık bir saat
 * pakete konmuyor; yeni listelenen bir hisse en geç bir saat sonra
 * yeniden denenir. Süreç belleğinde (symbol-memo.ts ile aynı gerekçe).
 */
const INVALID_SYMBOL_TTL_MS = 60 * 60_000;
const invalidSymbols = new Map<string, number>();

function knownInvalid(symbol: string, now: number): boolean {
  const until = invalidSymbols.get(symbol);
  if (until === undefined) return false;
  if (until > now) return true;
  invalidSymbols.delete(symbol);
  return false;
}

async function symbolBatchRequest<T>(
  path: string,
  params: Record<string, string>,
  opts: FetchOpts,
): Promise<{ result: ProviderResult<T>; symbols: string }> {
  const asked = params.symbols.split(",");
  let symbols = asked.filter((symbol) => !knownInvalid(symbol, Date.now()));
  if (!symbols.length) {
    return { result: fail("alpaca", "empty", "Paketteki semboller geçersiz") as ProviderResult<T>, symbols: "" };
  }
  let result = await alpacaFetch<T>(path, symbols.length === asked.length ? params : { ...params, symbols: symbols.join(",") }, opts);
  for (let retry = 0; retry < 8 && !result.ok; retry++) {
    const invalid = /^Alpaca 400:.*invalid symbol: ([A-Za-z0-9./_-]+)/.exec(result.message)?.[1];
    if (!invalid || !symbols.includes(invalid)) break;
    invalidSymbols.set(invalid, Date.now() + INVALID_SYMBOL_TTL_MS);
    symbols = symbols.filter(symbol => symbol !== invalid);
    if (!symbols.length) break;
    result = await alpacaFetch<T>(path, { ...params, symbols: symbols.join(",") }, opts);
  }
  return { result, symbols: symbols.join(",") };
}

async function symbolBatchFetch<T>(path: string, params: Record<string, string>, opts: FetchOpts): Promise<ProviderResult<T>> {
  return (await symbolBatchRequest<T>(path, params, opts)).result;
}

type BarsPage = {
  bars?: Record<string, AlpacaBar[] | null>;
  next_page_token?: string | null;
};

/** Devam sayfası için emniyet tavanı: sayfa başına ~2.300 barla 23.000 bar. */
const MAX_BAR_PAGES = 10;

/**
 * Çoklu sembol `/bars` isteğinin BÜTÜN sayfaları, sembol başına birleşik.
 *
 * SAYFALAMA ŞART, SINIRIN ALTINDA KALMAK YETMİYOR (26 Eylül). Önceki kod
 * `limit`i 10.000'in altında tutup yanıtın tek parça geleceğini
 * varsayıyordu. Ölçüldü: dört endeks fonu için `limit=8000` istendi,
 * Alpaca yanıtı 2.365 barda kesip `next_page_token` döndürdü. Yanıt
 * sembol sırasıyla geldiği için kesilen hep listenin SONUNDAKİ sembol:
 * SPY Salı ve Çarşamba sabahında kaldı, "son işlem günü" süzgeci
 * Çarşamba'yı seçti ve ana sayfanın S&P 500 kartında grafik hiç çıkmadı
 * (kart, seansa ait olmayan çizgiyi doğru olarak basmıyor). Aynı kesilme
 * dönem yüzdesinde sessizce ESKİ bir günü "son gün" sayardı.
 *
 * Devam sayfası ilk sayfanın GERÇEKTEN kullandığı sembollerle isteniyor:
 * geçersiz bir sembol ilk istekte düşürüldüyse belirteç o listeye ait.
 *
 * Tavana varılıp belirteç hâlâ duruyorsa son sembol eksik olabilir ve
 * düşürülür: eksik bir seriyi tam gibi göstermektense hiç göstermemek
 * doğru (çağıranlar sembolün yokluğunu "veri yok" diye okuyor). Bir devam
 * sayfası hata verirse paketin tamamı hata sayılır, yarım veri dönmez.
 */
async function fetchBarPages(
  params: Record<string, string>,
  opts: FetchOpts,
): Promise<ProviderResult<Record<string, AlpacaBar[]>>> {
  const first = await symbolBatchRequest<BarsPage>("/bars", params, opts);
  if (!first.result.ok) return first.result;

  const merged: Record<string, AlpacaBar[]> = {};
  const requested = new Set(first.symbols.split(","));
  const add = (page: BarsPage) => {
    for (const [symbol, list] of Object.entries(page.bars ?? {})) {
      if (!requested.has(symbol) || !Array.isArray(list)) continue;
      const usable = list.filter(validBar);
      if (usable.length > 0) (merged[symbol] ??= []).push(...usable);
    }
  };
  add(first.result.data);
  let fetchedAt = first.result.fetchedAt;
  let token = first.result.data.next_page_token ?? null;
  for (let page = 1; token && page < MAX_BAR_PAGES; page++) {
    const next = await alpacaFetch<BarsPage>(
      "/bars",
      { ...params, symbols: first.symbols, page_token: token },
      opts,
    );
    if (!next.ok) return next;
    /* EN ESKİ sayfanın damgası: her sayfa ayrı önbellek kaydı, bayat gelen
       ikinci sayfa ilkinin damgasıyla taze görünmesin. */
    if (next.fetchedAt < fetchedAt) fetchedAt = next.fetchedAt;
    add(next.data);
    token = next.data.next_page_token ?? null;
  }
  if (token) {
    const last = Object.keys(merged).at(-1);
    if (last) delete merged[last];
  }
  return ok(merged, "alpaca", { fetchedAt });
}

/* --------------------------------------------------------------------------
   Anlık fiyat
   -------------------------------------------------------------------------- */

type AlpacaBar = {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

function validBar(bar: AlpacaBar): boolean {
  if (!bar?.t || !positiveNumber(bar.o) || !positiveNumber(bar.h) ||
    !positiveNumber(bar.l) || !positiveNumber(bar.c)) return false;
  const time = Date.parse(bar.t);
  return time > 0 && time <= Date.now() && Number.isFinite(bar.v) && bar.v >= 0;
}

type SingleBars = { symbol?: string; bars?: Record<string, AlpacaBar[]> | AlpacaBar[] };

/** Tek sembol isteğinde bile dizi farklı bir sembolle gelmiş olabilir.
 * Kayıt anahtarı olmayan dizi, gövdedeki sembol doğrulanırsa kullanılır. */
function barsForSymbol(payload: SingleBars, symbol: string): AlpacaBar[] {
  const requested = canonicalSymbol(symbol);
  const { bars, symbol: received } = payload;
  if (received !== undefined && (typeof received !== "string" || canonicalSymbol(received) !== requested)) return [];
  const list = Array.isArray(bars) ? (received ? bars : []) : bars?.[requested];
  return Array.isArray(list) ? list.filter(validBar) : [];
}

type AlpacaSnapshot = {
  symbol?: string;
  latestTrade?: { p: number; t: string; c?: string[] };
  dailyBar?: AlpacaBar;
  prevDailyBar?: AlpacaBar;
  minuteBar?: AlpacaBar;
};

/** Alpaca iki farklı zarf döndürebiliyor; ikisini de aç. */
function unwrapSnapshots(
  payload: unknown,
): Record<string, AlpacaSnapshot> | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (record.snapshots && typeof record.snapshots === "object") {
    return record.snapshots as Record<string, AlpacaSnapshot>;
  }
  return record as Record<string, AlpacaSnapshot>;
}

/**
 * Son işlemin üstünden bu kadar geçtiyse sembol "ölü" sayılır.
 *
 * Beş gün: uzun bir hafta sonu + tatil kombinasyonu dört günü buluyor
 * (ör. Şükran Günü haftası) ve canlı bir sembol bu kadar sessiz kalabilir.
 * Beşinci güne ulaşan bir sembol artık işlem görmüyor demektir.
 */
const STALE_TRADE_MS = 5 * 24 * 60 * 60 * 1000;

/**
 * "Önceki kapanış" HANGİ BAR?
 *
 * Alpaca `dailyBar` ile `prevDailyBar` veriyor ve doğal okuma "prevDailyBar
 * önceki kapanıştır" oluyor. Seans açıkken doğru; AÇILIŞ ÖNCESİNDE DEĞİL.
 *
 * 20 Ağustos 2026, 05:41 ET (açılış öncesi) — MRNA'nın anlık görüntüsü:
 *
 *     latestTrade  20 Ağustos 05:41   154,65   ← bu sabahın ön seansı
 *     dailyBar     19 Ağustos         174,38   ← DÜNKÜ seans, henüz kapanmış
 *     prevDailyBar 18 Ağustos          62,96
 *
 * Alpaca gün barını yeni seansa ancak seans ilerleyince çeviriyor, yani o
 * pencerede `prevDailyBar` DÜNÜN DEĞİL ÖNCEKİ GÜNÜN kapanışı. Ekranda MRNA
 * "+%145,64" yazıyordu: bu iki günün toplam hareketiydi ve okuyucu onu
 * bu sabahın hareketi sanıyordu.
 *
 * Kural: fiyatın ait olduğu ET günü, gün barının ET gününden SONRAYSA son
 * kapanmış seans gün barının kendisidir — referans kapanış `dailyBar.c`.
 * Aynı gündeyse gün barı içinde bulunduğumuz seanstır, referans
 * `prevDailyBar.c` kalır. Gün ayrımı ET takvimiyle yapılıyor: UTC ile
 * yapılırsa akşam seansı (20:00 ET = 00:00 UTC) ertesi güne kayıyor.
 */
function barDayOf(bar: AlpacaBar | undefined): string | null {
  if (!bar?.t || !Number.isFinite(Date.parse(bar.t))) return null;
  return etParts(new Date(bar.t)).dateStr;
}

function referenceClose(
  snap: AlpacaSnapshot,
  previousSessionBar: boolean,
  priceDay: string,
): number | null {
  const reference = previousSessionBar ? snap.dailyBar : snap.prevDailyBar;
  const day = barDayOf(reference);
  return day && day < priceDay ? positiveNumber(reference?.c) : null;
}

/**
 * GECE SEANSI İŞLEMİ (31 Ekim, ölçüldü). Alpaca'nın son işlemi artık gece
 * seansını da (20:00–04:00 ET, hafta sonuna uzanan) içeriyor. Cumartesi
 * QQQ'nun son işlemi 00:59 ET'deydi: fiyat 702,25, cuma kapanışına göre
 * +%1,70 — ve site bunu "Son Kapanış +%1,70" diye basıyordu. Cuma'nın
 * gerçek kapanışı 690,49, değişimi −%3,47; aynı sayfadaki Son Seansın
 * Silueti −%3,47 diyordu (CLAUDE.md Veri dürüstlüğü 3: aynı sayı iki
 * yerde). O tarihte sitede gece seansı yoktu. Şimdi 23/5 takvimi var,
 * fakat sağlayıcının gece işlemi tek başına geçerli bir günlük yüzde
 * sağlamıyor. Son gün barının kapanışı ve kendi değişimi basılıyor.
 */
export function isOvernightTrade(tradedAt: Date | null): boolean {
  if (!tradedAt) return false;
  const et = etParts(tradedAt);
  const weekend = et.weekday === 0 || et.weekday === 6;
  return weekend || et.minutes < SESSION_BOUNDS.preMarketOpen || et.minutes >= SESSION_BOUNDS.afterHoursClose;
}

/** SIP koşul kodları: resmî kapanış (`M`), kapanış müzayedesi (`6`). */
const OFFICIAL_CLOSE = new Set(["M", "6"]);

/** O günün ana seansının bittiği dakika (yarım gün 13:00). */
const closeMinuteOf = (day: string, status?: MarketStatus) =>
  status?.sessionDate === day ? quotedCloseMinutes(status) : status?.earlyCloses?.[day] ?? SESSION_BOUNDS.regularClose;

/** Kapanmış seansın kotasyonu: fiyat gün barının kapanışı. */
function closingQuote(symbol: string, daily: AlpacaBar, prev: number | null, day: string, status?: MarketStatus): Quote {
  const change = prev !== null ? daily.c - prev : null;
  return {
    symbol,
    price: daily.c,
    change,
    changePct: change !== null && prev ? (change / prev) * 100 : null,
    open: daily.o ?? null,
    high: daily.h ?? null,
    low: daily.l ?? null,
    prevClose: prev,
    volume: daily.v ?? null,
    /* Son dakikanın SONU (olağan gün 15:59:59, yarım gün 12:59:59): tam zil
       anını `quoteBasis` kapanış sonrası sayar; dakikanın başı yazılsaydı
       önbellekteki 15:59:40 işlemi kapanıştan "yeni" kalırdı. */
    tradedAt: new Date(etDateTimeToUtc(day, clockOf(closeMinuteOf(day, status) - 1)).getTime() + 59_999),
  };
}

function snapshotToQuote(symbol: string, snap: AlpacaSnapshot, status?: MarketStatus): Quote | null {
  if (snap.symbol !== undefined && (typeof snap.symbol !== "string" || canonicalSymbol(snap.symbol) !== symbol)) return null;
  // Fiyat ve zaman tek kayıttan gelir. Son işlemin fiyatı yoksa dakika
  // kapanışına o işlemin saati yazılamaz. Gün barı da kendi ziliyle okunur.
  const trade = snap.latestTrade;
  const minute = snap.minuteBar;
  const useTrade = !!trade?.t && positiveNumber(trade.p) !== null;
  const useMinute = !useTrade && !!minute?.t && positiveNumber(minute.c) !== null;
  const rawTradedAt = useTrade ? new Date(trade.t) : useMinute ? new Date(minute.t) : null;
  /* Gece seansı: fiyat gün barının kapanışı, an o seansın kapanış zili,
     referans bir önceki gün barı — gerekçe `isOvernightTrade`. */
  if (rawTradedAt && !Number.isFinite(rawTradedAt.getTime())) return null;
  if (!rawTradedAt || isOvernightTrade(rawTradedAt)) {
    // Eksik gün barında gece işlemini normal seans fiyatı gibi aşağıya
    // geçirme. Yeni işlem gününe dönen, henüz kapanmamış bar da kullanılamaz.
    const daily = snap.dailyBar;
    if (!daily?.t || !Number.isFinite(Date.parse(daily.t)) || !Number.isFinite(daily.c) || daily.c <= 0) return null;
    const barDay = etParts(new Date(daily.t)).dateStr;
    if (!status && !rawTradedAt) return null;
    if (status && (barDay > status.sessionDate ||
      (barDay === status.etDate && status.etMinutes < status.closeMinutes))) return null;
    const prior = snap.prevDailyBar;
    const prev = prior?.t && Number.isFinite(Date.parse(prior.t)) &&
      etParts(new Date(prior.t)).dateStr < barDay && Number.isFinite(prior.c) && prior.c > 0
      ? prior.c : null;
    return closingQuote(symbol, snap.dailyBar!, prev, barDay, status);
  }
  const tradedAt = rawTradedAt;
  const price = positiveNumber(useTrade ? trade?.p : minute?.c);
  const traded = etParts(tradedAt);
  if (status && (traded.dateStr > status.etDate ||
    (traded.dateStr === status.etDate && traded.minutes > status.etMinutes))) return null;
  const barDay = barDayOf(snap.dailyBar);
  const oncekiSeansBari = barDay !== null && traded.dateStr > barDay;
  const sameDay = traded.dateStr === barDay;
  const prevClose = referenceClose(snap, oncekiSeansBari, traded.dateStr);
  if (price === null) return null;

  /* Önceki kapanış yoksa değişim SIFIR DEĞİL, BİLİNMİYOR. Sıfır yazmak
     ekranda "bugün fiyat hiç değişmedi" cümlesini kuruyordu. */
  const change = prevClose !== null ? price - prevClose : null;
  const changePct =
    change !== null && prevClose !== null && prevClose !== 0
      ? (change / prevClose) * 100
      : null;

  /* ZİL ÇALDIKTAN SONRA GÜNÜN SONUCU KAPANIŞTIR — gerekçe lib/last-trade.ts.
     Gün barı bugünün değilse (sağlayıcı henüz yazmadı) son işlem kalır. */
  if (sameDay && traded.minutes >= closeMinuteOf(traded.dateStr, status) && validBar(snap.dailyBar!) &&
    Date.now() - tradedAt.getTime() <= STALE_TRADE_MS) {
    const daily = snap.dailyBar!;
    /* Borsanın resmî kapanış bildirimi işlem değildir: 24 Aralık'ta SPY'nin
       "son işlemi" 17:00:00'da kapanış fiyatıyla gelen `M` kaydıydı ve
       "Kapanış Sonrası %0,00" diye basılacaktı. */
    if (useTrade && trade?.c?.some((code) => OFFICIAL_CLOSE.has(code))) {
      return closingQuote(symbol, daily, prevClose, traded.dateStr, status);
    }
    return {
      ...closingQuote(symbol, daily, prevClose, traded.dateStr, status),
      after: { price, changePct: (price / daily.c - 1) * 100, tradedAt },
    };
  }

  /* ÖLÜ SEMBOLÜN DEĞİŞİMİ BUGÜNÜN DEĞİŞİMİ DEĞİL. Borsadan çıkmış ya da
     işlemi durmuş semboller için sağlayıcı son işlem gününün fotoğrafını
     döndürmeye devam ediyor: NLST'nin son işlemi 2021'de, CLSD'ninki
     2025 Kasım'da ve ikisi de o günün yüzdesini taşıyor (−%27,7 gibi).
     Bu sayı "değişime göre sırala" listelerinin tepesine oturuyor ve
     okuyucu bugün böyle bir hareket olduğunu sanıyor — evrende bu durumda
     34 sembol var (ölçüldü).

     Fiyat KALIYOR (son bilinen değer bir bilgidir, künyesi de var), yalnızca
     DEĞİŞİM bilinmiyor sayılıyor: sıfır yazmak da yanlış olurdu, çünkü
     "bugün değişmedi" başka bir iddia. */
  const stale =
    tradedAt !== null && Date.now() - tradedAt.getTime() > STALE_TRADE_MS;

  return {
    symbol,
    price,
    change: stale ? null : change,
    changePct: stale ? null : changePct,
    /* GÜN BARI BU SEANSA AİT DEĞİLSE ALANLARI DA DEĞİL.
       `referenceClose` üstteki karar kaydında açılış öncesinde `dailyBar`ın
       DÜNKÜ seans olduğunu ölçüyor ve DEĞİŞİM hesabını ona göre düzeltiyordu;
       aynı bardan gelen açılış, en yüksek, en düşük ve HACİM düzeltilmeden
       kalmıştı. Sonuç, sabah 05:41'de bu sabahın fiyatının yanında dünün
       gün hacminin "Hacim" diye durmasıydı — Şirketler dizininde sütun ve
       sıralama, hisse sayfasında ölçü satırı. İkisi de hangi güne ait
       olduğunu yazmıyor, çünkü normal seansta bugüne ait.

       Değer null'a iniyor, sıfıra değil: "bu sabah henüz gün barı yok" ile
       "hacim sıfır" farklı iki iddia — ölü sembolün değişiminde kurulan
       ayrımın aynısı. Aynı tuzağı `lib/technical.ts` fotoğrafta zaten
       yakalamıştı (`todayVolume` yalnızca normal seansta doluyor); kural
       artık kaynağında. */
    open: sameDay ? positiveNumber(snap.dailyBar?.o) : null,
    high: sameDay ? positiveNumber(snap.dailyBar?.h) : null,
    low: sameDay ? positiveNumber(snap.dailyBar?.l) : null,
    prevClose,
    volume: sameDay ? (snap.dailyBar?.v ?? null) : null,
    tradedAt,
  };
}

/**
 * Tek istekte sorulacak sembol sayısı — URL uzunluğu sınırı için.
 * Hem anlık fiyat hem dönemsel değişim uçları bunu kullanır.
 */
const BATCH_SIZE = 200;

/** Listeyi `BATCH_SIZE`lık paketlere böler — iki toplu uç da bunu kullanıyor. */
function batches(symbols: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < symbols.length; i += BATCH_SIZE) {
    out.push(symbols.slice(i, i + BATCH_SIZE));
  }
  return out;
}

/**
 * Anlık fiyatlar — çok sembollü.
 *
 * `getPeriodChanges` gibi BATCH_SIZE'lık paketlere bölünür. Eskiden tüm liste
 * tek URL'ye diziliyordu; Şirketler dizini 513 sembolle çağırdığında sorgu
 * dizesi 2200 karakteri buluyordu — bugün çalışıyor ama evren büyüdüğünde
 * sessizce kırılacak bir sınırın dibinde duruyordu.
 *
 * Paketlerden biri düşerse diğerleri yine döner: kısmi sonuç, hiç sonuç
 * olmamasından iyidir. Hiçbiri dönmezse son hata yukarı taşınır ve çağıran
 * önbelleğe düşer.
 */
export async function getSnapshots(
  symbols: string[],
  revalidate: number,
  opts: { fresh?: boolean; status?: MarketStatus } = {},
): Promise<ProviderResult<Record<string, Quote>>> {
  if (symbols.length === 0) return ok({}, "alpaca");

  const unique = [...new Set(symbols.map(canonicalSymbol))];
  /* SEMBOL BAŞINA BELLEK ÖNBELLEĞİ (27 Kasım; gerekçe
     lib/providers/symbol-memo.ts). Next'in adres başına önbelleği yerine:
     taze sembol sağlayıcıya gitmez, eksikler tek istekte sorulur, aynı anda
     gelen istek uçuşu paylaşır. Süre eskisi gibi `revalidate`. */
  const memo = await snapshotMemo.get(unique, revalidate * 1000, batch => fetchSnapshotsNow(batch, opts.status), { fresh: opts.fresh });
  const quotes = memo.data;
  if (Object.keys(quotes).length === 0 || memo.oldestAt === null) {
    return memo.failure ?? fail("alpaca", "empty", "Hiçbir sembol için fiyat dönmedi");
  }

  for (const symbol of symbols) {
    const quote = quotes[canonicalSymbol(symbol)];
    if (quote && symbol !== quote.symbol) quotes[symbol] = { ...quote, symbol };
  }
  return ok(quotes, "alpaca", { fetchedAt: new Date(memo.oldestAt) });
}

const snapshotMemo = new SymbolMemo<Quote, ProviderFail>();

/** Anlık görüntüler bellekte taze mi — istek atmadan (gerekçe `SymbolMemo.covers`). */
export function snapshotsWarm(symbols: string[], revalidate: number): boolean {
  return snapshotMemo.covers(symbols.map(canonicalSymbol), revalidate * 1000);
}

/** Testler için: bellek önbellekleri ve bütçe sıfırlanır (süreç başına tek durum). */
export function resetAlpacaMemoForTests(): void {
  snapshotMemo.clear();
  recentSpinOffs = null;
  latestBarMemo.clear();
  barsMemos.clear();
  changeMemos.clear();
  alpacaBudget.clear();
  invalidSymbols.clear();
}

/**
 * Eksik sembollerin anlık görüntüsü — sağlayıcıya, önbelleksiz.
 *
 * `BATCH_SIZE`lık paketlere bölünür. Eskiden tüm liste tek URL'ye
 * diziliyordu; Şirketler dizini 513 sembolle çağırdığında sorgu dizesi 2200
 * karakteri buluyordu. Paketlerden biri düşerse diğerleri yine döner:
 * kısmi sonuç, hiç sonuç olmamasından iyidir. Hiçbiri dönmezse son hata.
 */
async function fetchSnapshotsNow(unique: string[], status?: MarketStatus): Promise<{ ok: true; data: Record<string, Quote>; at: number; covered: string[] } | { ok: false; failure: ProviderFail }> {
  const quotes: Record<string, Quote> = {};
  const covered: string[] = [];
  let fetchedAt: Date | undefined;
  let lastFailure: ProviderFail | null = null;

  /* PAKETLER PARALEL. Döngü `await` ile sırayla bekliyordu: 670 sembollük
     şirketler dizini dört pakete bölünüyor ve dördü arka arkaya gidiyordu.
     Ölçüldü — sayfanın yanıtı 2,8 saniye, tek başına bu döngüden. */
  const results = await Promise.all(
    batches(unique).map((batch) =>
      symbolBatchFetch<unknown>(
        "/snapshots",
        { symbols: batch.join(","), feed: SNAPSHOT_FEED },
        { revalidate: 0, tags: ["quotes"], fresh: true },
      ).then((result) => ({ batch, result })),
    ),
  );

  for (const { batch, result } of results) {
    if (!result.ok) {
      lastFailure = result;
      continue;
    }
    const snapshots = unwrapSnapshots(result.data);
    if (!snapshots) {
      lastFailure = fail("alpaca", "empty", "Snapshot yanıtı beklenen biçimde değil") as ProviderFail;
      continue;
    }
    covered.push(...batch);
    for (const symbol of batch) {
      const snap = snapshots[symbol];
      if (!snap) continue;
      const quote = snapshotToQuote(symbol, snap, status);
      if (quote) quotes[symbol] = quote;
    }
    /* EN ESKİ paketin damgası (20 Ekim): yaş "en geride kalan ne kadar
       geride" sorusu; eski paket varsa çağıran bir kez tekrarlıyor. */
    if (!fetchedAt || result.fetchedAt < fetchedAt) fetchedAt = result.fetchedAt;
  }

  if (!fetchedAt) return { ok: false, failure: lastFailure ?? (fail("alpaca", "empty", "Hiçbir sembol için fiyat dönmedi") as ProviderFail) };
  await rebaseSpinOffDay(quotes);
  return { ok: true, data: quotes, at: fetchedAt.getTime(), covered };
}

/** Son bir haftanın ayrılmaları, süreç notunda: liste günde bir değişir, kotasyon
 * yolu her tazelemede sormaz. Okunamayan liste on dakika sonra yeniden denenir. */
let recentSpinOffs: { until: number; rows: Promise<SpinOffRecord[]> } | null = null;

function spinOffsOfTheWeek(): Promise<SpinOffRecord[]> {
  if (recentSpinOffs && recentSpinOffs.until > Date.now()) return recentSpinOffs.rows;
  const today = todayEt();
  const entry = { until: Date.now() + 60 * 60_000, rows: Promise.resolve<SpinOffRecord[]>([]) };
  entry.rows = getSpinOffs(addEtDays(today, -7), today).then((list) => {
    if (list.ok) return list.data;
    entry.until = Date.now() + 10 * 60_000;
    return [];
  });
  recentSpinOffs = entry;
  return entry.rows;
}

/** Ayrılma günündeki kotasyonun önceki kapanışı; gerekçe `rebaseOnSpinOff`. */
async function rebaseSpinOffDay(quotes: Record<string, Quote>): Promise<void> {
  const hits = (await spinOffsOfTheWeek()).filter(({ symbol, exDate }) =>
    quotes[symbol] && quoteOnExDate(quotes[symbol], exDate, (at) => etParts(at).dateStr));
  await Promise.all(hits.map(async ({ symbol, exDate }) => {
    const bars = await getDailyBarsBetween([symbol], addEtDays(exDate, -7), new Date(`${addEtDays(exDate, -1)}T22:00:00Z`), 15 * 60);
    quotes[symbol] = rebaseOnSpinOff(quotes[symbol], bars.ok ? bars.data[symbol]?.at(-1)?.close ?? null : null);
  }));
}

/**
 * IEX'in SON DAKİKA BARI — gerçek zamanlı, tek borsa (2 Ekim).
 *
 * Melez kotasyonun gerçek zamanlı ayağı (gerekçe ve ölçüm
 * `lib/providers/index.ts` → `overlayRealtime`). Tek tek işlem (`/trades/
 * latest`) DEĞİL dakika barı: bar yalnızca fiyat belirleyen işlemlerden
 * kuruluyor, küsuratlı ve sıra dışı basılan işlemler (odd-lot, geç
 * bildirim) kapanışı oynatmıyor. Ölçüm de bu barlarla yapıldı.
 *
 * Dönen `t` dakikanın BAŞLANGICI. Hiç bar yoksa sembol sonuçta yok.
 */
export async function getLatestIexBars(
  symbols: string[],
  revalidate: number,
  opts: { fresh?: boolean } = {},
): Promise<ProviderResult<Record<string, { close: number; minute: Date }>>> {
  if (symbols.length === 0) return ok({}, "alpaca");
  const unique = [...new Set(symbols.map(canonicalSymbol))];
  /* Sembol başına bellek önbelleği — gerekçe `getSnapshots`te. */
  const memo = await latestBarMemo.get(unique, revalidate * 1000, fetchLatestIexNow, { fresh: opts.fresh });
  if (memo.oldestAt === null) {
    /* Hiç bar yoksa (seans dışı, IEX'te işlem yok) boş ama başarılı paket;
       istek düştüyse hatası. */
    return memo.failure ?? ok({}, "alpaca");
  }
  return ok(memo.data, "alpaca", { fetchedAt: new Date(memo.oldestAt) });
}

const latestBarMemo = new SymbolMemo<{ close: number; minute: Date }, ProviderFail>();

async function fetchLatestIexNow(
  unique: string[],
): Promise<{ ok: true; data: Record<string, { close: number; minute: Date }>; at: number; covered: string[] } | { ok: false; failure: ProviderFail }> {
  const out: Record<string, { close: number; minute: Date }> = {};
  let fetchedAt: Date | undefined;
  let lastFailure: ProviderFail | null = null;
  const covered: string[] = [];
  const results = await Promise.all(
    batches(unique).map((batch) =>
      symbolBatchFetch<{ bars?: Record<string, AlpacaBar | null> }>(
        "/bars/latest",
        { symbols: batch.join(","), feed: "iex" },
        { revalidate: 0, tags: ["quotes"], fresh: true },
      ).then((result) => ({ batch, result })),
    ),
  );
  for (const { batch, result } of results) {
    if (!result.ok) {
      lastFailure = result;
      continue;
    }
    covered.push(...batch);
    for (const [symbol, bar] of Object.entries(result.data?.bars ?? {})) {
      if (!batch.includes(symbol) || !bar || typeof bar.c !== "number" || !Number.isFinite(bar.c) || bar.c <= 0) continue;
      const minute = new Date(bar.t);
      if (!Number.isFinite(minute.getTime()) || minute.getTime() > Date.now()) continue;
      out[symbol] = { close: bar.c, minute };
    }
    /* EN ESKİ paketin damgası (20 Ekim) — gerekçe `getSnapshots`te. */
    if (!fetchedAt || result.fetchedAt < fetchedAt) fetchedAt = result.fetchedAt;
  }
  if (!fetchedAt) return { ok: false, failure: lastFailure ?? (fail("alpaca", "empty", "IEX barı dönmedi") as ProviderFail) };
  return { ok: true, data: out, at: fetchedAt.getTime(), covered };
}

/* --------------------------------------------------------------------------
   Toplu dönemsel değişim

   Şirketler dizininde 500 satır var; her biri için ayrı bar isteği atmak
   mümkün değil. Alpaca'nın /bars ucu `symbols` parametresini virgülle
   ayrılmış liste olarak kabul ediyor ve sonucu sembol → bar dizisi olarak
   döndürüyor, yani tüm dizin birkaç istekle çıkıyor.

   Günlük barla çalışıyoruz: hafta içindeki 5 işlem gününü kapsaması için
   takvimde ~12 gün geriye gidiliyor (hafta sonu + olası tatil payı).
   -------------------------------------------------------------------------- */

/**
 * Verilen sembollerin son `sessions` işlem günündeki yüzde değişimi.
 * Yeterli bar olmayan semboller sonuçta hiç görünmez (null yerine eksik).
 */
export async function getPeriodChanges(
  symbols: string[],
  sessions: number,
  revalidate: number,
): Promise<ProviderResult<Record<string, number>>> {
  if (symbols.length === 0) return ok({}, "alpaca");

  /* SEMBOL BAŞINA BELLEK ÖNBELLEĞİ (27 Kasım; gerekçe `getBarsMulti` ve
     lib/providers/symbol-memo.ts). Ölçüldü: hisse sayfasının sektör eşleri
     için altı aylık değişim isteği (83 sembol, 126 seans) 2,15 MB; Next 2 MB
     üstünü önbelleğe almadığı için HER hisse sayfası görüntülemesi bu isteği
     yeniden atıyordu. Seans sayısı başına sembol sembol tutuluyor. */
  const unique = [...new Set(symbols.map(canonicalSymbol))];
  let memo = changeMemos.get(sessions);
  if (!memo) {
    memo = new SymbolMemo<number, ProviderFail>();
    changeMemos.set(sessions, memo);
  }
  const result = await memo.get(unique, revalidate * 1000, (missing) => fetchPeriodChangesNow(missing, sessions));
  if (result.oldestAt === null) return result.failure ?? ok({}, "alpaca");
  const changes = result.data;
  for (const symbol of symbols) {
    const value = changes[canonicalSymbol(symbol)];
    if (value !== undefined) changes[symbol] = value;
  }
  return ok(changes, "alpaca", { fetchedAt: new Date(result.oldestAt) });
}

const changeMemos = new Map<number, SymbolMemo<number, ProviderFail>>();

async function fetchPeriodChangesNow(
  unique: string[],
  sessions: number,
): Promise<{ ok: true; data: Record<string, number>; at: number; covered: string[] } | { ok: false; failure: ProviderFail }> {
  const lookbackDays = Math.max(12, sessions * 2 + 6);
  const start = new Date(Date.now() - lookbackDays * 86400000).toISOString().slice(0, 10);
  const changes: Record<string, number> = {};
  let lastFailure: ProviderFail | null = null;
  let fetchedAt: Date | undefined;

  const results = await Promise.all(
    batches(unique).map((batch) =>
      fetchBarPages(
        {
          symbols: batch.join(","),
          timeframe: "1Day",
          start,
          /* Tavan aşılınca Alpaca isteği REDDEDİYOR (75+ sembolde skor
             kartının Momentum ekseni kayboluyordu); sayfalama kalanını getirir. */
          limit: String(Math.min(MAX_BARS_PER_REQUEST, batch.length * (sessions + 8))),
          adjustment: BAR_ADJUSTMENT,
          feed: BAR_FEED,
          sort: "asc",
        },
        { revalidate: 0, tags: ["bars", `changes:${sessions}`], fresh: true },
      ).then((result) => ({ batch, result })),
    ),
  );

  const covered: string[] = [];
  for (const { batch, result } of results) {
    if (!result.ok) {
      lastFailure = result;
      continue;
    }
    covered.push(...batch);
    if (!fetchedAt || result.fetchedAt < fetchedAt) fetchedAt = result.fetchedAt;
    for (const [symbol, bars] of Object.entries(result.data)) {
      if (bars.length < 2) continue;
      const last = bars[bars.length - 1];
      /* `sessions` gün öncesi; o kadar bar yoksa sembol YOK. Eldeki en eskisi
         kullanılıyordu ve beş haftalık hisseye "altı aylık" fark yazılıyordu. */
      const base = bars[bars.length - 1 - sessions];
      if (!base?.c || !last?.c) continue;
      changes[symbol] = ((last.c - base.c) / base.c) * 100;
    }
  }
  if (!fetchedAt) return { ok: false, failure: lastFailure ?? (fail("alpaca", "empty", "Değişim barı dönmedi") as ProviderFail) };
  return { ok: true, data: changes, at: fetchedAt.getTime(), covered };
}

/* --------------------------------------------------------------------------
   Grafik barları
   -------------------------------------------------------------------------- */

type RangeSpec = {
  timeframe: string;
  /** Başlangıç için geriye gidilecek gün sayısı. */
  lookbackDays: number;
  limit: number;
};

/**
 * Aralık → bar çözünürlüğü.
 * 1G'de 5 dakikalık barlar seansın şeklini korur; 5 yılda haftalık barlar
 * hem yeterli hem de tek istekte sığar.
 */
/* Gün sayıları PAYLI: dönemin tabanı (başlangıç günü ya da öncesindeki son
   kapanış) tatile denk gelse de seride olsun. Payı ekran kırpar
   (`lib/chart-window.ts`); 200 günlük ortalama gibi hesaplar payı kullanır. */
const RANGE_SPECS: Record<ChartRange, RangeSpec> = {
  "1D": { timeframe: "5Min", lookbackDays: 4, limit: 2000 },
  "1W": { timeframe: "30Min", lookbackDays: 12, limit: 2000 },
  "1M": { timeframe: "1Day", lookbackDays: 39, limit: 500 },
  "3M": { timeframe: "1Day", lookbackDays: 100, limit: 500 },
  "6M": { timeframe: "1Day", lookbackDays: 192, limit: 500 },
  YTD: { timeframe: "1Day", lookbackDays: 0, limit: 500 },
  "1Y": { timeframe: "1Day", lookbackDays: 375, limit: 500 },
  "5Y": { timeframe: "1Week", lookbackDays: 1845, limit: 400 },
};

function startDateFor(range: ChartRange, now: Date): string {
  if (range === "YTD") {
    /* YIL ET'DEN OKUNUR. `getUTCFullYear()` 31 Aralık'ta New York saatiyle
       19:00'dan sonra bir sonraki yılı veriyordu — ET hâlâ eski yılda ama
       istek gelecek yılın 1 Ocak'ından başlayan boş bir aralık istiyor,
       Alpaca bar döndürmüyor ve grafik "veri yok" gösteriyordu. Aynı
       dosyadaki `lastTradingDayOnly` gün ayrımını bilinçli olarak ET ile
       yapıyor; bu satır o kuralın dışında kalmıştı. */
    /* YBB'nin tabanı önceki yılın son kapanışı, o yüzden 20 Aralık'tan. Beş
       gün geriden okunan yıl, yılın ilk seansına kadar biten yılı gösterir
       (1 Ocak'ta son bar 31 Aralık'ın). */
    const year = Number(todayEt(new Date(now.getTime() - 5 * 86400000)).slice(0, 4));
    return `${year - 1}-12-20`;
  }
  const spec = RANGE_SPECS[range];
  const start = new Date(now.getTime() - spec.lookbackDays * 86400000);
  return start.toISOString().slice(0, 10);
}

export async function getBars(
  symbol: string,
  range: ChartRange,
  revalidate: number,
  opts: { fresh?: boolean } = {},
): Promise<ProviderResult<Bar[]>> {
  const spec = RANGE_SPECS[range];
  const now = new Date();

  /* Devam sayfaları izlenir (25 Aralık 2026): tek sembolde de yanıt sınırın
     altında kesilebiliyor. NVDA'nın 1H grafiği iki seans önce bitiyordu. */
  const result = await fetchBarPages(
    {
      symbols: canonicalSymbol(symbol),
      timeframe: spec.timeframe,
      start: startDateFor(range, now),
      limit: String(spec.limit),
      adjustment: BAR_ADJUSTMENT,
      feed: BAR_FEED,
      sort: "asc",
    },
    { revalidate, tags: [`bars:${symbol}`], fresh: opts.fresh },
  );
  if (!result.ok) return result;

  const list = result.data[canonicalSymbol(symbol)];

  if (!list || list.length === 0) {
    return fail("alpaca", "empty", `${symbol} için bar verisi yok`);
  }

  let bars: Bar[] = list.map((b) => ({
    time: Math.floor(new Date(b.t).getTime() / 1000),
    open: b.o,
    high: b.h,
    low: b.l,
    close: b.c,
    volume: b.v,
  }));

  // 1G yalnızca en son işlem gününü göstermeli; hafta sonu ve tatillerde
  // geriye dönük veri çektiğimiz için son günü ayıklıyoruz.
  if (range === "1D") {
    bars = lastTradingDayOnly(bars);
  } else if (range === "1W") {
    bars = withoutOvernight(bars);
  }

  return ok(bars, "alpaca", { fetchedAt: result.fetchedAt });
}

/**
 * GERÇEK ZAMANLI KUYRUK — `sinceSec`ten sonraki IEX barları (3 Ekim).
 *
 * Ücretsiz katmanın SIP bar ucu son 15 dakikayı vermiyor; gün içi grafik bu
 * yüzden hep 15-20 dakika geriden bitiyordu ve başlıktaki melez (gerçek
 * zamanlı) fiyatla eğrinin ucu arasında boşluk kalıyordu. IEX tek borsa ama
 * gerçek zamanlı ve fiyatı konsolide tape'e çok yakın (ölçüm: `mergeRealtime`,
 * lib/providers/index.ts — melez fiyat medyanda 10-40 kat daha doğru). Kuyruk
 * yalnızca SIP serisinin BİTTİĞİ yerden sonrasını dolduruyor; grafik hacim
 * çizmiyor, IEX hacminin küçüklüğü ekrana yansımıyor.
 *
 * Kısa TTL (çağıran veriyor) + çağıranın tazelik kontrolü: süresi dolmuş
 * kayıt stale-while-revalidate ile bir kez daha verilebildiği için eski bir
 * kuyruk gelirse çağıran `fresh` ile tekrarlıyor.
 */
export async function getIexBarsSince(
  symbol: string,
  range: ChartRange,
  sinceSec: number,
  revalidate: number,
  opts: { fresh?: boolean } = {},
): Promise<ProviderResult<Bar[]>> {
  const spec = RANGE_SPECS[range];
  const result = await alpacaFetch<SingleBars>(
    "/bars",
    {
      symbols: canonicalSymbol(symbol),
      timeframe: spec.timeframe,
      start: new Date((sinceSec + 1) * 1000).toISOString(),
      limit: "500",
      adjustment: BAR_ADJUSTMENT,
      feed: "iex",
      sort: "asc",
    },
    { revalidate, tags: [`bars:${symbol}`], fresh: opts.fresh },
  );
  if (!result.ok) return result;
  const bars: Bar[] = barsForSymbol(result.data, symbol)
    .map((b) => ({
      time: Math.floor(new Date(b.t).getTime() / 1000),
      open: b.o,
      high: b.h,
      low: b.l,
      close: b.c,
      volume: b.v,
    }))
    .filter((bar) => bar.time > sinceSec && Number.isFinite(bar.close) && bar.close > 0);
  return ok(bars, "alpaca", { fetchedAt: result.fetchedAt });
}

/** Gün içi aralıkta son işlem günü — `getChartBars` kuyruğu ekledikten sonra yeniden süzüyor. */
export function onlyLastTradingDay(bars: Bar[]): Bar[] {
  return lastTradingDayOnly(bars);
}

/**
 * Alpaca'nın tek istekte döndürdüğü en fazla bar sayısı.
 *
 * `limit` sembol BAŞINA değil, YANITIN TAMAMI için geçerli. İstek hâlâ
 * tavana sığacak kadar sembolle bölünüyor, ama bu tek başına yetmiyor:
 * Alpaca sınırın ÇOK altında da sayfa kesebiliyor (ölçüm ve gerekçe
 * `fetchBarPages` başında). Devam sayfaları orada izleniyor.
 */
const MAX_BARS_PER_REQUEST = 10_000;
/** Takvim gününün işlem günü payı (252/365 ≈ 0,69), sayfaya sığdırma için cömert. */
const TRADING_DAY_SHARE = 0.72;
/** Uzun aralıkta bile paket bu kadar sembolden küçülmesin (istek sayısı tavanı). */
const MIN_SYMBOLS_PER_BATCH = 20;

/**
 * Birden çok sembolün barları — TEK istekte.
 *
 * `getBars` tek sembolle çalışıyor ve çağıranlar onu döngüde çağırıyordu:
 * ana sayfanın endeks şeridi 4, favori özeti 8, /mercek 12'ye kadar. Her
 * çağrı ayrı bir Alpaca isteği artı ayrı bir `candles_cache` yazması
 * demekti. Alpaca'nın `/bars` ucu virgüllü sembol listesi kabul ediyor ve
 * yanıtı zaten sembol → bar dizisi olarak veriyor.
 *
 * Bulunamayan sembol sonuçta HİÇ görünmez (boş dizi değil): çağıran onu
 * "veri yok" diye ayırt edebilsin.
 */
export async function getBarsMulti(
  symbols: string[],
  range: ChartRange,
  revalidate: number,
  opts: { fresh?: boolean; adjustment?: BarAdjustment } = {},
): Promise<ProviderResult<Record<string, Bar[]>>> {
  if (symbols.length === 0) return ok({}, "alpaca");

  /* SEMBOL BAŞINA BELLEK ÖNBELLEĞİ (27 Kasım; gerekçe
     lib/providers/symbol-memo.ts). Ölçüldü: hisse sayfasının sektör eşleri
     isteği (83 sembol, dokuz aylık günlük bar) 2,15 MB ve Next 2 MB üstünü
     önbelleğe almıyor ("items over 2MB can not be cached"); üstelik eş
     listesi her sayfada başka sırayla. Her hisse sayfası görüntülemesi
     sayfalı birkaç Alpaca isteği atıyordu. Artık aralık başına sembol
     sembol tutuluyor: aynı aralıkta istenen sembol, hangi listeyle
     istenirse istensin, süresi içinde bir kez çekiliyor. */
  const unique = [...new Set(symbols.map(canonicalSymbol))].sort();
  const adjustment = opts.adjustment ?? BAR_ADJUSTMENT;
  const memoKey = `${range}|${adjustment}`;
  let memo = barsMemos.get(memoKey);
  if (!memo) {
    memo = new SymbolMemo<Bar[], ProviderFail>();
    barsMemos.set(memoKey, memo);
  }
  const result = await memo.get(unique, revalidate * 1000, (missing) => fetchBarsMultiNow(missing, range, adjustment), { fresh: opts.fresh });
  if (result.oldestAt === null) return result.failure ?? ok({}, "alpaca");
  const out = result.data;
  for (const symbol of symbols) {
    const bars = out[canonicalSymbol(symbol)];
    if (bars) out[symbol] = bars;
  }
  return ok(out, "alpaca", { fetchedAt: new Date(result.oldestAt) });
}

const barsMemos = new Map<string, SymbolMemo<Bar[], ProviderFail>>();

/** Eksik sembollerin barları — sağlayıcıya, önbelleksiz (gerekçe `getBarsMulti`). */
async function fetchBarsMultiNow(
  unique: string[],
  range: ChartRange,
  adjustment: BarAdjustment,
): Promise<{ ok: true; data: Record<string, Bar[]>; at: number; covered: string[] } | { ok: false; failure: ProviderFail }> {
  const spec = RANGE_SPECS[range];
  /* SIRALI (20 Ekim): sonuç sembole göre anahtarlı, sırayı geri kuran
     çağıran (seri rengi adresteki yerden türüyor — app/api/karsilastir/route.ts). */
  const perRequest = Math.max(1, Math.min(BATCH_SIZE, Math.floor(MAX_BARS_PER_REQUEST / spec.limit)));
  const start = startDateFor(range, new Date());

  const out: Record<string, Bar[]> = {};
  let lastFailure: ProviderFail | null = null;
  let fetchedAt: Date | undefined;

  /* PAKETLER PARALEL (20 Ekim) — gerekçe `fetchSnapshotsNow` içinde.
     Sayfalama paketin İÇİNDE sıralı kalıyor (`fetchBarPages`). */
  const batchList: string[][] = [];
  for (let i = 0; i < unique.length; i += perRequest) batchList.push(unique.slice(i, i + perRequest));
  const results = await Promise.all(
    batchList.map((batch) =>
      fetchBarPages(
        {
          symbols: batch.join(","),
          timeframe: spec.timeframe,
          start,
          limit: String(Math.min(MAX_BARS_PER_REQUEST, spec.limit * batch.length)),
          adjustment,
          feed: BAR_FEED,
          sort: "asc",
        },
        { revalidate: 0, tags: ["bars", `bars:${range}`], fresh: true },
      ).then((result) => ({ batch, result })),
    ),
  );

  const covered: string[] = [];
  for (const { batch, result } of results) {
    if (!result.ok) {
      lastFailure = result;
      continue;
    }
    covered.push(...batch);
    /* EN ESKİ paketin damgası — gerekçe `fetchSnapshotsNow`teki damgayla aynı. */
    if (!fetchedAt || result.fetchedAt < fetchedAt) fetchedAt = result.fetchedAt;
    for (const [symbol, list] of Object.entries(result.data)) {
      let bars: Bar[] = list.map((b) => ({
        time: Math.floor(new Date(b.t).getTime() / 1000),
        open: b.o,
        high: b.h,
        low: b.l,
        close: b.c,
        volume: b.v,
      }));
      if (range === "1D") bars = lastTradingDayOnly(bars);
      else if (range === "1W") bars = withoutOvernight(bars);
      if (bars.length > 0) out[symbol] = bars;
    }
  }

  if (!fetchedAt) return { ok: false, failure: lastFailure ?? (fail("alpaca", "empty", "Bar dönmedi") as ProviderFail) };
  return { ok: true, data: out, at: fetchedAt.getTime(), covered };
}

/**
 * Gün ayrımı New York takvimine göre yapılır — UTC'ye göre yapılırsa
 * kapanış sonrası barlar (20:00 ET = 00:00 UTC) ertesi güne kayar.
 */
function lastTradingDayOnly(bars: Bar[]): Bar[] {
  /* Gece seansı barları önce düşüyor (31 Ekim): cumartesi 1G grafiği
     00:00–00:50 ET gece barlarını "bugün" diye çiziyordu — eğrinin ucu
     209, başlıktaki cuma kapanışı 204,64 (Veri dürüstlüğü 3). Son gün de
     gece barlarına göre değil, seans barlarına göre seçiliyor. */
  const session = withoutOvernight(bars);
  if (session.length === 0) return session;
  const dayOf = (bar: Bar) => etParts(new Date(bar.time * 1000)).dateStr;
  const lastDay = dayOf(session[session.length - 1]);
  return session.filter((b) => dayOf(b) === lastDay);
}

/** Gün içi seriden gece seansı barlarını ayıklar — gerekçe `isOvernightTrade`. */
export function withoutOvernight(bars: Bar[]): Bar[] {
  return bars.filter((bar) => !isOvernightTrade(new Date(bar.time * 1000)));
}

/* --------------------------------------------------------------------------
   Belirli bir günün kapanışları (Günün Posteri, 24 Ekim)
   -------------------------------------------------------------------------- */

/**
 * `[start, end]` aralığındaki GÜNLÜK barlar — yüzlerce sembol, birkaç istek.
 *
 * Günün Posteri geçmiş bir seansı anlatıyor (`lib/day-poster-data.ts`):
 * S&P 500'ün ~500 üyesinin o günkü ve bir önceki seanstaki kapanışı lazım,
 * yani sembol başına iki-üç bar. `getBarsMulti` aralığı "bugünden geriye"
 * kuruyor; bir yıl önceki bir gün için 500 sembolün yıllık serisi çekilirdi.
 *
 * `end` BURADA VERİLİYOR, dosya başındaki tuzağa rağmen: kural "şimdiyi
 * kapsayan aralıkta `sip` 403 döner". Çağıran yalnızca TAMAMLANMIŞ bir
 * seansı soruyor (`posterComplete`, kapanış + gecikme + pay geçmiş) ve
 * `end` o günün kapanışına bağlı; yine de güvence olarak beslemenin
 * verebildiği andan (`now − gecikme − 1 dk`) ileriye taşmıyor.
 *
 * Ölçüldü (24 Ekim, SPY, 23 Ekim seansı): günlük barın kapanışı 759,97 —
 * 16:00 ET dakika barının kapanışıyla aynı; akşam seansının son işlemi
 * 761,11. Yani gün barı ASIL SEANSIN kapanışı, akşam işlemleri girmiyor.
 */
export async function getDailyBarsBetween(
  symbols: string[],
  start: string,
  end: Date,
  revalidate: number,
  adjustment: BarAdjustment = BAR_ADJUSTMENT,
): Promise<ProviderResult<Record<string, Bar[]>>> {
  if (symbols.length === 0) return ok({}, "alpaca");
  const unique = [...new Set(symbols.map(canonicalSymbol))].sort();
  /* Beslemenin verebildiği en yeni an, bir dakika payla. */
  const latest = Date.now() - (FEED_DELAY_MINUTES + 1) * 60_000;
  const endIso = new Date(Math.min(end.getTime(), latest)).toISOString();

  /* PAKET BOYU ARALIKTAN (31 Ekim). 200 sembollük paket uzun aralıkta tek
     sayfaya sığmıyordu: risk masasının genişliği 400 günlük seriyi istiyor,
     200 × ~280 bar = ~56 bin bar, yani paket başına 6 sayfa — sayfalar
     paketin İÇİNDE sıralı (`fetchBarPages`, sayfa başı ~3 sn). Günün ilk
     açılışı ~17 sn bekliyordu (ölçüldü). Paket artık bir sayfaya sığacak
     boyda; paketler paralel. Günün Posteri gibi kısa aralıkta paket yine
     200 (tavan). İşlem günü takvim gününün ~%72'si; pay için yukarı. */
  const tradingDays = Math.max(
    1,
    Math.ceil(((Date.parse(endIso) - Date.parse(start)) / 86_400_000) * TRADING_DAY_SHARE),
  );
  const perBatch = Math.max(
    MIN_SYMBOLS_PER_BATCH,
    Math.min(BATCH_SIZE, Math.floor(MAX_BARS_PER_REQUEST / tradingDays)),
  );
  const symbolBatches: string[][] = [];
  for (let i = 0; i < unique.length; i += perBatch) symbolBatches.push(unique.slice(i, i + perBatch));

  const results = await Promise.all(
    symbolBatches.map((batch) =>
      fetchBarPages(
        {
          symbols: batch.join(","),
          timeframe: "1Day",
          start,
          end: endIso,
          limit: String(MAX_BARS_PER_REQUEST),
          adjustment,
          feed: BAR_FEED,
          sort: "asc",
        },
        { revalidate, tags: ["bars", "bars:day"] },
      ),
    ),
  );

  /* YARIM PAKET YOK: `getBarsMulti` bir paket düşünce kalanını döndürüyor;
     burada düşen paket, genişliği üyelerin üçte ikisiyle saymak ya da bir
     sektörü eksik basmak demek. Biri düşerse hepsi hata. */
  const out: Record<string, Bar[]> = {};
  let fetchedAt: Date | undefined;
  for (const result of results) {
    if (!result.ok) return result;
    if (!fetchedAt || result.fetchedAt < fetchedAt) fetchedAt = result.fetchedAt;
    for (const [symbol, list] of Object.entries(result.data)) {
      out[symbol] = list.map((b) => ({
        time: Math.floor(new Date(b.t).getTime() / 1000),
        open: b.o,
        high: b.h,
        low: b.l,
        close: b.c,
        volume: b.v,
      }));
    }
  }
  for (const symbol of symbols) {
    const bars = out[canonicalSymbol(symbol)];
    if (bars) out[symbol] = bars;
  }
  return ok(out, "alpaca", { fetchedAt });
}
