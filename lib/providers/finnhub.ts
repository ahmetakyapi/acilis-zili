import {
  fail,
  ok,
  type CompanyProfile,
  type EarningsEntry,
  type KeyMetrics,
  type NewsItem,
  type ProviderResult,
  type Quote,
  type Recommendation,
  type SymbolSearchResult,
  responseDate,
} from "./types";
import { withBody } from "./timeout";
import { retryOnRateLimit } from "./rate-limit";
import { saglayiciMetni } from "@/lib/text";
import { noteProviderResponse } from "./usage";
import { capCurrency, isHomeCode, matchesListingCode, classFactor } from "../listing";
import { positiveNumber, profileUnits } from "../market-cap";
import { epsOnTodaysShares } from "../eps-splits";
import { addEtDays, todayEt } from "../market-hours";
import { getStockSplits } from "./alpaca-corporate";
import { usdPer } from "../usd-rate";

/**
 * Finnhub — şirket meta verisi, haberler, bilanço takvimi.
 *
 * Grafik barları buradan alınmaz: ücretsiz katmanda /stock/candle güvenilir
 * değil. Fiyat için de birincil kaynak Alpaca'dır; buradaki /quote yalnızca
 * Alpaca düştüğünde devreye giren yedektir.
 */

const BASE = "https://finnhub.io/api/v1";

function apiKey(): string | null {
  return process.env.FINNHUB_API_KEY ?? null;
}

export function isFinnhubConfigured(): boolean {
  return apiKey() !== null;
}

/* Dışa açık: hisse sayfasının derinlik uçları (içeriden işlemler, ham
   metrikler) ayrı dosyada (`finnhub-depth.ts`) ama anahtar, süre sınırı ve
   429/403 ayrımı bu tek kapıdan geçmeli. */
export async function finnhubFetch<T>(
  path: string,
  params: Record<string, string>,
  opts: { revalidate: number; tags?: string[]; retries?: number },
): Promise<ProviderResult<T>> {
  const key = apiKey();
  if (!key) {
    return fail("finnhub", "missing-key", "FINNHUB_API_KEY tanımlı değil");
  }

  const url = `${BASE}${path}?${new URLSearchParams(params).toString()}`;

  try {
    /* Süre sınırı: sağlayıcı yanıt vermeyi bırakırsa sayfa kilitlenmesin.
       Gerekçesi ve iptal edilmemesinin sebebi lib/providers/timeout.ts'te;
       sınır gövde okumasını da kapsıyor (`withBody`, 20 Ekim). 429'da kısa
       bekleyip yeniden deniyor (60/dk pencere; lib/providers/rate-limit.ts). */
    const { res, body } = await retryOnRateLimit(() => withBody(
      fetch(url, {
        headers: { "X-Finnhub-Token": key, accept: "application/json" },
        next: { revalidate: opts.revalidate, tags: opts.tags },
      }),
      (r) => {
        noteProviderResponse("finnhub", r);
        return r.ok ? r.json() : null;
      },
    ), { retries: opts.retries });

    if (res.status === 429) {
      return fail("finnhub", "rate-limited", "Finnhub istek limiti aşıldı");
    }
    if (res.status === 403) {
      return fail(
        "finnhub",
        "upstream-error",
        "Finnhub bu uç noktaya erişimi reddetti (ücretsiz katman dışı olabilir)",
      );
    }
    if (!res.ok) {
      return fail("finnhub", "upstream-error", `Finnhub ${res.status}`);
    }

    return ok(body as T, "finnhub", {
      fetchedAt: responseDate(res),
    });
  } catch (error) {
    return fail(
      "finnhub",
      "network",
      error instanceof Error ? error.message : "Finnhub'a ulaşılamadı",
    );
  }
}

/* --------------------------------------------------------------------------
   Şirket profili
   -------------------------------------------------------------------------- */

type RawProfile = {
  name?: string;
  ticker?: string;
  exchange?: string;
  finnhubIndustry?: string;
  logo?: string;
  country?: string;
  currency?: string;
  marketCapitalization?: number;
  shareOutstanding?: number;
  ipo?: string;
  weburl?: string;
};

export async function getProfile(
  symbol: string,
  cron = false,
): Promise<ProviderResult<CompanyProfile>> {
  const result = await finnhubFetch<RawProfile>(
    "/stock/profile2",
    { symbol },
    // Cron gerçek yenilemede eski yanıtı alıp aynı sembolü sıranın
    // başında bırakmasın. İlk 429'da durur, ekranın kuralları değişmez.
    cron ? { revalidate: 0, retries: 0 } : { revalidate: 86400, tags: [`profile:${symbol}`] },
  );
  if (!result.ok) return result;

  const raw = result.data;
  const country = raw?.country?.trim().toUpperCase() || null;
  const currency = raw?.currency?.trim().toUpperCase() || null;
  /* Sağlayıcı yabancı şirketi ANA kotasyonuyla döndürüyor (INFY → INFY.NS).
     Kod tutmasa da ülkesi ve parası belli yabancı kotasyon aynı şirkettir:
     adı, ülkesi ve parası yazılır. Ülkesi ABD olan başka kod ise başka bir
     menkul kıymettir ve yalnız `lib/listing.ts` eşlemesiyle geçer. */
  const home = isHomeCode(raw?.ticker);
  if (!raw?.name || !(matchesListingCode(symbol, raw.ticker) ||
      (home && currency !== null && country !== null && country !== "US"))) {
    return fail("finnhub", "not-found", `${symbol} için profil bulunamadı`);
  }
  /* PİYASA DEĞERİ HER ZAMAN DOLAR (24 Aralık 2026). Sağlayıcı onu döndürdüğü
     kotasyonun İŞLEM parasında veriyor (`currency` ise raporlama parası):
     2330.TW'de 55,6 trilyon TWD, SHEL.L'de 214 milyar GBP. H.10 kuruyla
     çevrilince 21 yabancı şirkette bağımsız kaynakla fark çoğunda ≤ %7.
     Kur yoksa alan boş kalır. */
  const rate = raw.marketCapitalization ? await usdPer(capCurrency(raw.ticker!)) : null;

  return ok(
    {
      symbol,
      name: raw.name,
      // Ana kotasyonun borsası ve halka arz günü ABD'dekini anlatmaz.
      exchange: home ? null : raw.exchange ?? null,
      industry: raw.finnhubIndustry ?? null,
      logoUrl: raw.logo || null,
      country,
      currency,
      // Sağlayıcı MİLYON cinsinden verir; `currency` değerin değil raporların parası.
      marketCap: rate ? profileUnits(raw.marketCapitalization! * rate.rate) : null,
      shareOutstanding: profileUnits(raw.shareOutstanding),
      ipoDate: home ? null : raw.ipo ?? null,
      weburl: raw.weburl ?? null,
    },
    "finnhub",
    { fetchedAt: result.fetchedAt },
  );
}

/* --------------------------------------------------------------------------
   Yedek fiyat kaynağı
   -------------------------------------------------------------------------- */

type RawQuote = {
  c: number;
  d: number | null;
  dp: number | null;
  h: number;
  l: number;
  o: number;
  pc: number;
  t: number;
};

export async function getQuote(
  symbol: string,
  revalidate: number,
): Promise<ProviderResult<Quote>> {
  const result = await finnhubFetch<RawQuote>(
    "/quote",
    { symbol },
    { revalidate, tags: ["quotes"] },
  );
  if (!result.ok) return result;

  const raw = result.data;
  if (!raw || !positiveNumber(raw.c) || !positiveNumber(raw.t) ||
    !Number.isFinite(new Date(raw.t * 1000).getTime()) || raw.t * 1000 > Date.now()) {
    return fail("finnhub", "empty", `${symbol} için fiyat dönmedi`);
  }

  return ok(
    {
      symbol,
      price: raw.c,
      /* `?? 0` değil `?? null`: sağlayıcı alanı boş bıraktığında "değişim
         sıfır" değil "bilmiyoruz" demek. Gerekçe `Quote` tipinde. */
      change: raw.d ?? null,
      changePct: raw.dp ?? null,
      open: positiveNumber(raw.o),
      high: positiveNumber(raw.h),
      low: positiveNumber(raw.l),
      prevClose: positiveNumber(raw.pc),
      volume: null,
      tradedAt: raw.t ? new Date(raw.t * 1000) : null,
    },
    "finnhub",
    { fetchedAt: result.fetchedAt },
  );
}

/* --------------------------------------------------------------------------
   Haberler
   -------------------------------------------------------------------------- */

type RawNews = {
  category?: string;
  datetime: number;
  headline: string;
  id: number;
  image?: string;
  related?: string;
  source?: string;
  summary?: string;
  url: string;
};

function toNewsItems(raw: RawNews[], fallbackSymbol?: string): NewsItem[] {
  return raw
    .filter((n) => n.headline && n.url && n.datetime)
    .map((n) => ({
      providerId: `finnhub:${n.id}`,
      /* Sağlayıcı metni OLDUĞU GİBİ yazılıyordu ve iki tür bozukluk
         taşıyordu: ham HTML varlıkları ("Reddit&#39;s") ve kodlama
         hatası ("RenTec’s", "CorporaciÃ³n"). Gerekçe lib/text.ts'te. */
      headline: saglayiciMetni(n.headline) ?? n.headline,
      summary: saglayiciMetni(n.summary),
      url: n.url,
      imageUrl: n.image || null,
      source: n.source ?? null,
      category: n.category ?? null,
      symbols: n.related
        ? n.related.split(",").filter(Boolean)
        : fallbackSymbol
          ? [fallbackSymbol]
          : [],
      publishedAt: new Date(n.datetime * 1000),
    }));
}

export async function getMarketNews(
  category = "general",
): Promise<ProviderResult<NewsItem[]>> {
  const result = await finnhubFetch<RawNews[]>(
    "/news",
    { category },
    { revalidate: 900, tags: ["news"] },
  );
  if (!result.ok) return result;

  const items = toNewsItems(result.data ?? []);
  if (items.length === 0) {
    return fail("finnhub", "empty", "Haber dönmedi");
  }
  return ok(items, "finnhub", { fetchedAt: result.fetchedAt });
}

export async function getCompanyNews(
  symbol: string,
  from: string,
  to: string,
  options: { fresh?: boolean } = {},
): Promise<ProviderResult<NewsItem[]>> {
  const result = await finnhubFetch<RawNews[]>(
    "/company-news",
    { symbol, from, to },
    { revalidate: options.fresh ? 0 : 1800, tags: [`news:${symbol}`] },
  );
  if (!result.ok) return result;

  const items = toNewsItems(result.data ?? [], symbol);
  return ok(items, "finnhub", { fetchedAt: result.fetchedAt });
}

/* --------------------------------------------------------------------------
   Bilanço takvimi
   -------------------------------------------------------------------------- */

type RawEarnings = {
  earningsCalendar?: {
    date: string;
    epsActual: number | null;
    epsEstimate: number | null;
    hour: string | null;
    quarter: number | null;
    revenueActual: number | null;
    revenueEstimate: number | null;
    symbol: string;
    year: number | null;
  }[];
};

export async function getEarningsCalendar(
  from: string,
  to: string,
  symbol?: string,
  freshness: "calendar" | "results" = "calendar",
): Promise<ProviderResult<EarningsEntry[]>> {
  const params: Record<string, string> = { from, to };
  if (symbol) params.symbol = symbol;

  const result = await finnhubFetch<RawEarnings>("/calendar/earnings", params, {
    // Gün akışı, bugünün gerçekleşen sonuçlarını bir dakikalık ortak
    // fetch önbelleğiyle okur. İleri tarihli takvim altı saat kalır.
    revalidate: freshness === "results" ? 60 : 21600,
    tags: ["earnings"],
  });
  if (!result.ok) return result;

  const list = result.data?.earningsCalendar ?? [];
  /* BRK.B'nin tahmini A payı başına geliyor (8.426,72 $; B payı 5,62 $). */
  const perClass = (value: number | null, code: string) => (value === null ? null : value * classFactor(code));
  /* Sembolle sorulunca sağlayıcı ana borsa ya da öteki sınıf kodunu döndürür
     (TSM → 2330.TW, BRK.B → BRK.A); satır sorulan sembolündür. */
  const codeOf = (code: string) => (symbol && matchesListingCode(symbol, code) ? symbol : code);
  const entries: EarningsEntry[] = list.map((raw) => ({ ...raw, symbol: codeOf(raw.symbol) })).map((e) => ({
    symbol: e.symbol,
    reportDate: e.date,
    hour: e.hour || null,
    epsEstimate: perClass(e.epsEstimate, e.symbol),
    epsActual: perClass(e.epsActual, e.symbol),
    revenueEstimate: e.revenueEstimate,
    revenueActual: e.revenueActual,
    quarter: e.quarter,
    year: e.year,
  }));

  return ok(entries, "finnhub", { fetchedAt: result.fetchedAt });
}

/* --------------------------------------------------------------------------
   Halka arz takvimi

   Ücretsiz katmanda açık olan uçlardan biri. Bilanço takvimiyle aynı desen:
   tarih aralığı sorulur, liste döner. Kayıtların bir kısmı henüz fiyat
   aralığı belirlenmemiş "expected" durumundadır; ekranda o alanlar boş
   gösterilir, uydurulmaz.
   -------------------------------------------------------------------------- */

type RawIpo = {
  ipoCalendar?: {
    date: string;
    exchange: string | null;
    name: string;
    numberOfShares: number | null;
    price: string | null;
    status: string | null;
    symbol: string;
    totalSharesValue: number | null;
  }[];
};

type IpoEntry = {
  date: string;
  symbol: string;
  name: string;
  exchange: string | null;
  /** "15.00-17.00" ya da "10.00" — sağlayıcı serbest metin veriyor. */
  priceRange: string | null;
  shares: number | null;
  /** Toplam arz büyüklüğü (dolar). */
  totalValue: number | null;
  /** expected | priced | filed | withdrawn */
  status: string | null;
};

export async function getIpoCalendar(
  from: string,
  to: string,
): Promise<ProviderResult<IpoEntry[]>> {
  const result = await finnhubFetch<RawIpo>(
    "/calendar/ipo",
    { from, to },
    { revalidate: 21600, tags: ["ipo"] },
  );
  if (!result.ok) return result;

  const list = result.data?.ipoCalendar ?? [];
  const entries: IpoEntry[] = list
    // Geri çekilmiş arzlar takvimde yer tutmasın.
    .filter((e) => (e.status ?? "").toLowerCase() !== "withdrawn")
    .map((e) => ({
      date: e.date,
      symbol: e.symbol,
      name: e.name,
      exchange: e.exchange,
      priceRange: e.price || null,
      shares: e.numberOfShares,
      totalValue: e.totalSharesValue,
      status: e.status,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return ok(entries, "finnhub", { fetchedAt: result.fetchedAt });
}

/* --------------------------------------------------------------------------
   Bilanço geçmişi — earnings surprises
   Ücretsiz katman son 4 çeyreğin EPS beklenti/gerçekleşen çiftini verir;
   takvim tablosunun kapsamadığı geçmiş için tek güvenilir kaynak.
   -------------------------------------------------------------------------- */

type RawSurprise = {
  actual: number | null;
  estimate: number | null;
  period: string;
  quarter: number | null;
  symbol: string;
  year: number | null;
};

type EarningsSurprise = {
  /** Çeyreğin bittiği tarih (YYYY-MM-DD). */
  period: string;
  epsEstimate: number | null;
  epsActual: number | null;
  quarter: number | null;
  year: number | null;
};

/** Dört çeyrek + açıklama gecikmesi. */
const EPS_SPLIT_LOOKBACK_DAYS = 460;

export async function getEarningsSurprises(
  symbol: string,
): Promise<ProviderResult<EarningsSurprise[]>> {
  const today = todayEt();
  const [result, splits] = await Promise.all([
    finnhubFetch<RawSurprise[]>(
      "/stock/earnings",
      { symbol },
      { revalidate: 21600, tags: [`surprises:${symbol}`] },
    ),
    getStockSplits([symbol], addEtDays(today, -EPS_SPLIT_LOOKBACK_DAYS), today, { cached: true }),
  ]);
  if (!result.ok) return result;

  const list = epsOnTodaysShares((result.data ?? [])
    .filter((row) => row.period)
    .map((row) => ({
      period: row.period,
      epsEstimate: row.estimate === null ? null : row.estimate * classFactor(symbol),
      epsActual: row.actual === null ? null : row.actual * classFactor(symbol),
      quarter: row.quarter,
      year: row.year,
    })),
    symbol,
    splits.ok ? splits.data.map((split) => ({ ...split, ratio: split.newRate / split.oldRate })) : [],
    today,
  );

  if (list.length === 0) {
    return fail("finnhub", "empty", `${symbol} için bilanço geçmişi yok`);
  }
  return ok(list, "finnhub", { fetchedAt: result.fetchedAt });
}

/* --------------------------------------------------------------------------
   Analist tavsiyeleri ve metrikler
   -------------------------------------------------------------------------- */

type RawRecommendation = {
  /* Finnhub SORULAN sembolü değil, karşılık getirdiği KOTASYONU yazıyor:
     TSM sorulduğunda "2330.TW" dönüyor. Alan yanıtta hep vardı ama tipte
     tanımlı olmadığı için görünmezdi. */
  symbol: string;
  period: string;
  strongBuy: number;
  buy: number;
  hold: number;
  sell: number;
  strongSell: number;
};

export async function getRecommendations(
  symbol: string,
): Promise<ProviderResult<Recommendation[]>> {
  const result = await finnhubFetch<RawRecommendation[]>(
    "/stock/recommendation",
    { symbol },
    { revalidate: 86400, tags: [`reco:${symbol}`] },
  );
  if (!result.ok) return result;

  const list = result.data ?? [];
  if (list.length === 0) {
    return fail("finnhub", "empty", "Analist verisi yok");
  }
  return ok(list, "finnhub", { fetchedAt: result.fetchedAt });
}

/** Ham `/stock/metric` alanları → ekranın tipi. Uç `finnhub-depth.ts`te,
 * birim çevirisi `lib/stock-metrics.ts`te. */
export function keyMetricsFrom(m: Record<string, number | null>): KeyMetrics {
  return {
    peRatio: m.peTTM ?? m.peBasicExclExtraTTM ?? null,
    eps: m.epsTTM ?? m.epsBasicExclExtraItemsTTM ?? null,
    forwardPe: m.forwardPE ?? null,
    dividendIndicatedAnnual: m.dividendIndicatedAnnual ?? null,
    beta: m.beta ?? null,
    high52: m["52WeekHigh"] ?? null,
    low52: m["52WeekLow"] ?? null,
    bookValuePerShare:
      m.bookValuePerShareQuarterly ?? m.bookValuePerShareAnnual ?? null,
    priceToBook: m.pbQuarterly ?? m.pbAnnual ?? m.pb ?? null,
    debtToEquity:
      m["totalDebt/totalEquityQuarterly"] ??
      m["totalDebt/totalEquityAnnual"] ??
      null,
    cashPerShare:
      m.cashPerSharePerShareQuarterly ?? m.cashPerSharePerShareAnnual ?? null,
    netMarginPct: m.netProfitMarginTTM ?? null,
  };
}

/* --------------------------------------------------------------------------
   Sembol arama
   -------------------------------------------------------------------------- */

type RawSearch = {
  count?: number;
  result?: {
    description: string;
    displaySymbol: string;
    symbol: string;
    type: string;
  }[];
};

export async function searchSymbols(
  query: string,
): Promise<ProviderResult<SymbolSearchResult[]>> {
  const result = await finnhubFetch<RawSearch>(
    "/search",
    { q: query, exchange: "US" },
    { revalidate: 3600, tags: ["search"] },
  );
  if (!result.ok) return result;

  const list = (result.data?.result ?? [])
    // Nokta içeren semboller çoğunlukla ABD dışı listelemeler.
    .filter((r) => r.symbol && !r.symbol.includes("."))
    .slice(0, 12)
    .map((r) => ({
      symbol: r.displaySymbol || r.symbol,
      description: r.description,
      type: r.type ?? null,
    }));

  return ok(list, "finnhub", { fetchedAt: result.fetchedAt });
}
