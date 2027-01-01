import { NextResponse } from "next/server";
import { windowBars } from "@/lib/chart-window";
import { etParts, isSessionTrade } from "@/lib/market-hours";
import { getHolidays, getStatus, isKnownSymbol } from "@/lib/data";
import { getChartBars, getQuote } from "@/lib/providers";
import { isChartRange, type Bar } from "@/lib/providers/types";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { isValidSymbol } from "@/lib/utils";

/* --------------------------------------------------------------------------
   Oran sınırı

   Bu uç yetkisiz, herkese açık ve HER İSTEKTE Alpaca'ya gidebiliyor: her
   farklı sembol Next'in veri önbelleğinde ayrı bir anahtar, yani önbellek
   isabetsiz. `isValidSymbol` yalnızca biçimi doğruladığı için "AAAA" gibi
   milyonlarca uydurma sembol geçerli sayılıyordu ve tek bir döngü Alpaca'nın
   ücretsiz katmanındaki 200 istek/dk sınırını dakikalar içinde tüketiyordu.
   Kota bittiğinde site çökmüyor (önbellekten "güncel değil" damgasıyla
   sürüyor) ama canlı fiyat herkes için ölüyordu.

   Ayrım kota değil KARDİNALİTE üzerinden yapılır:

     TANINAN sembol — `symbols` tablosundaki ~500 hisse. Kapalı bir küme ve
       her yanıtı önbellekli, yani ne kadar gezilirse gezilsin sağlayıcıya
       giden istek sayısının bir tavanı var. Sınır cömert: grafiğin sekiz
       aralığı arasında hızlıca gezinen bir kullanıcı takılmamalı.

     TANINMAYAN sembol — aramanın Finnhub üzerinden bulduğu uzun kuyruk.
       Meşru bir keşif yolu, o yüzden kapatılmıyor; ama sayım saldırısının
       tek girişi de burası ve orası sonsuz bir uzay. Dar tutuluyor: bir
       insan dakikada sekiz bilinmeyen hisseye bakmaz, bir betik saniyede
       bakar.

   DAR SINIRIN BEDELİ ÖĞRENİLDİ. Hisse sayfasında tanınan sembollere de
   dakikada 40 konmuştu; Next'in `<Link>` ön yüklemesi bunu kendiliğinden
   tüketip kullanıcının gerçek tıklamalarını blokladı. Buradaki tavan o
   yüzden gerçek kullanımın çok üstünde tutuluyor — sınır, koruduğu
   kullanıcıyı dışarıda bırakırsa yanlış kurulmuş demektir.

   Sınırlayıcının sunucusuz ortamda örnek başına çalıştığı ve neyi
   çözmediği lib/rate-limit.ts başında yazılı — dağıtık bir saldırıya karşı
   asıl katman Vercel Firewall'daki IP kuralı, bu değil.
   -------------------------------------------------------------------------- */
const KNOWN_LIMIT = 300;
const UNKNOWN_LIMIT = 10;
const WINDOW_MS = 60_000;

export type ChartResponse =
  | {
      ok: true;
      bars: Bar[];
      source: string;
      stale: boolean;
      fetchedAt: string;
      /**
       * Önceki seansın kapanışı — yalnızca 1G için gönderilir. Günlük yüzde
       * TradingView/Midas konvansiyonuyla buna göre hesaplanır; açılış boşluğu
       * (gap) kaybolmaz.
       */
      prevClose?: number;
      /**
       * 1G'de güncel kotasyon (3 Ekim) — grafiğin canlı yoklaması başlıktaki
       * fiyatı da tazeliyor; eğri ile fiyat aynı yanıttan geliyor.
       */
      /**
       * Çizilen gün hâlâ işlem görüyor mu (3 Ekim) — grafiğin canlı yoklaması
       * seans kapanınca bununla duruyor.
       */
      live?: boolean;
      quote?: {
        price: number | null;
        /** Günün uçları (components/stock/quote-session.ts → `sessionRange`). */
        low: number | null;
        high: number | null;
        change: number | null;
        changePct: number | null;
        tradedAt: string | null;
        /** Kapanış sonrası son işlem (lib/last-trade.ts). */
        after?: { price: number; changePct: number };
        source: string;
        fetchedAt: string;
      };
    }
  | { ok: false; reason: string };

export async function GET(
  request: Request,
  context: RouteContext<"/api/chart/[symbol]">,
) {
  const { symbol: rawSymbol } = await context.params;
  const symbol = rawSymbol.toUpperCase();
  const range = new URL(request.url).searchParams.get("range") ?? "1D";

  if (!isValidSymbol(symbol)) {
    return NextResponse.json<ChartResponse>(
      { ok: false, reason: "invalid-symbol" },
      { status: 400 },
    );
  }
  if (!isChartRange(range)) {
    return NextResponse.json<ChartResponse>(
      { ok: false, reason: "invalid-range" },
      { status: 400 },
    );
  }

  /* Sınır sağlayıcıya gitmeden ÖNCE uygulanır. Tanınırlık önbellekteki
     sembol tablosundan okunuyor, Neon'a yalnız tabloda olmayan sembol
     soruluyor (20 Ekim, gerekçe `isKnownSymbol`): grafik seans boyunca
     dakikada bir yoklanıyor ve her yoklama bu sorguyu sıralı ödüyordu.
     Seans durumu da aynı turda — tatil takvimi önbellekli, sağlayıcıya
     gitmiyor; sınırlanan istekte okunup atılması ucuz. */
  const [known, status] = await Promise.all([isKnownSymbol(symbol), getStatus()]);
  const limited = rateLimit(
    clientKey(request, known ? "chart" : "chart-unknown"),
    known ? KNOWN_LIMIT : UNKNOWN_LIMIT,
    WINDOW_MS,
  );
  if (!limited.allowed) {
    return NextResponse.json<ChartResponse>(
      { ok: false, reason: "rate-limited" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
    );
  }

  const [result, quoteResult] = await Promise.all([
    getChartBars(symbol, range, status),
    range === "1D" ? getQuote(symbol, status) : Promise.resolve(null),
  ]);

  if (!result.ok) {
    return NextResponse.json<ChartResponse>(
      { ok: false, reason: result.reason },
      { status: result.reason === "not-found" ? 404 : 502 },
    );
  }

  // Gece seansında veya veri gecikirken dünün eğrisiyle bugünün
  // kotasyonunu birleştirme. Fiyat, yüzdesi ve tabanı aynı günün paketi.
  const last = result.data.at(-1);
  const lastTrade = last ? new Date(last.time * 1000) : null;
  const current = range === "1D" ? isSessionTrade(lastTrade, status)
    : Boolean(lastTrade && etParts(lastTrade).dateStr === status.sessionDate);
  const quote = current && !result.stale && quoteResult?.ok && !quoteResult.stale &&
    isSessionTrade(quoteResult.data.tradedAt, status) ? quoteResult : null;
  const prevClose = quote?.data.prevClose;

  return NextResponse.json<ChartResponse>({
    ok: true,
    bars: windowBars(result.data, range, range === "1W" ? await getHolidays() : []).bars,
    source: result.source,
    stale: Boolean(result.stale),
    fetchedAt: result.fetchedAt.toISOString(),
    ...(prevClose != null && Number.isFinite(prevClose) && prevClose > 0 ? { prevClose } : {}),
    live: status.session !== "closed" && current,
    ...(quote
      ? {
          quote: {
            price: quote.data.price,
            low: quote.data.low,
            high: quote.data.high,
            change: quote.data.change,
            changePct: quote.data.changePct,
            tradedAt: quote.data.tradedAt?.toISOString() ?? null,
            ...(quote.data.after ? { after: { price: quote.data.after.price, changePct: quote.data.after.changePct } } : {}),
            source: quote.source,
            fetchedAt: quote.fetchedAt.toISOString(),
          },
        }
      : {}),
  });
}
