import type { Quote } from "./providers/types";
import { positiveNumber } from "./market-cap";

/**
 * FİYATLARI ZAMANLANMIŞ İŞ TAZELER, SAYFALAR OKUR (15 Aralık 2026; sahibinin
 * isteği: "kullanıcı sayısı arttıkça herkesin ayrı bir istek attığı
 * senaryoda kotalar biter… istekleri rate limitlerimize uygun olacak
 * şekilde atalım").
 *
 * ÖNCE: kotasyon sayfa çizilirken soruluyordu. Sembol başına bellek
 * önbelleği (lib/providers/symbol-memo.ts) aynı sembolü 15 saniyede bir
 * kezden fazla sormuyordu ama iki açık vardı: bellek her deploy'da ve
 * yeniden başlatmada boşalıyordu (ilk dakika bütün trafik sağlayıcıya
 * gidiyordu) ve istek sayısı ziyaretçinin hangi sayfaları açtığına
 * bağlıydı.
 *
 * ŞİMDİ üç katman:
 * 1. Zamanlanmış iş (`/api/cron/fiyatlar`; deploy/cron-fiyatlar.sh her
 *    dakika koşar ve ucu 14 saniye arayla dört kez çağırır) ÇEKİRDEK
 *    EVRENİ (`pickWarmSymbols`: endeks fonları + dolar hacmine göre en
 *    likit hisseler, toplam `WARM_LIMIT`) önbelleksiz sorar, belleği
 *    doldurur ve `quotes_cache`e yazar. Sıklık kotasyon ömrünü izler
 *    (`quoteTtlSeconds`, `warmDue`): normal seansta 15 saniye, ön seans ve
 *    kapanış sonrasında dakika, piyasa kapalıyken 15 dakika. Bedel SABİT ve
 *    kullanıcı sayısından bağımsız: 200'lük paketlerle 4 anlık görüntü + 4
 *    gerçek zamanlı IEX barı isteği, normal seansta dakikada ~32 —
 *    Alpaca'nın dakikalık 200 hakkının %16'sı (ortak bütçe 150,
 *    symbol-memo.ts); seans dışında dakikada 4 ya da daha az.
 *    İLK SÜRÜM tablonun TAMAMINI ısıtıyordu: canlıda tablo ~2.100 sembol
 *    çıktı ve tur başına 11 + 9 paketle dakikada ~80 istek ölçüldü
 *    (15 Aralık, 16:50–17:32 UTC). Uzun kuyruk (az işlem gören, nadiren
 *    açılan) eskisi gibi ilk istendiğinde, sembol başına bellekle çekilir.
 * 2. Sayfa önce belleğe bakar; iş ömür dolmadan tazelediği sürece sayfa
 *    sağlayıcıya gitmez. Ömür 15 saniyede KALDI: 60 saniyeyken sahibinin
 *    "endeksler güncellenmiyor" şikâyeti gelmişti (market-hours.ts).
 * 3. Bellek soğuksa (deploy'dan sonraki ilk dakika) veritabanındaki satır
 *    YAŞI ÖMRÜ GEÇMEDİYSE oradan okunur (`dbQuotePack`), sağlayıcıya
 *    gidilmez. Tablo dışı semboller (portföydeki egzotik bir hisse) eskisi
 *    gibi ilk istendiklerinde çekilir.
 *
 * NEDEN 15 DAKİKA DEĞİL. Ücretsiz Alpaca beslemesi (SIP) 15 dakika
 * GECİKMELİ ama 15 dakikada bir DEĞİŞMİYOR: her an 15 dakika önceki fiyatı
 * veriyor, kayan bir pencere. Üstelik normal seansta fiyat gerçek zamanlı
 * IEX barıyla düzeltiliyor (index.ts → overlayRealtime). 15 dakikalık
 * önbellek fiyatı 30 dakikaya kadar geride bırakırdı; 15 saniyelik
 * tazeleme kotanın altıda birine sığıyor.
 */

/** Isıtılan en çok sembol: 200'lük dört paket. */
export const WARM_LIMIT = 800;

export type WarmCandidate = {
  symbol: string;
  isIndexProxy: boolean | null;
  volume: number | null;
  cachedPrice: number | null;
};

/**
 * Çekirdek evren: önce endeks fonları (ana sayfa, piyasalar, sektörler),
 * sonra son bilinen dolar hacmi (`volume × price`, quotes_cache) en büyük
 * hisseler. Hacim para biriminden bağımsız (ABD kotasyonu) ve okurun
 * baktığı hisselerin iyi bir vekili; piyasa değeri yabancı ADS'lerde
 * yerel para birimiyle saklandığı için sıralamaya uygun değil.
 */
export function pickWarmSymbols(rows: readonly WarmCandidate[], limit = WARM_LIMIT): string[] {
  const dollars = (row: WarmCandidate) =>
    row.volume !== null && row.cachedPrice !== null && Number.isFinite(row.volume * row.cachedPrice) ? row.volume * row.cachedPrice : -1;
  return [...rows]
    .sort((a, b) => Number(Boolean(b.isIndexProxy)) - Number(Boolean(a.isIndexProxy)) || dollars(b) - dollars(a) || a.symbol.localeCompare(b.symbol))
    .slice(0, limit)
    .map((row) => row.symbol);
}

/** İki ısıtma arası en az — kotasyon ömrünün (15 / 60 / 900 sn) biraz altı, çağrı kaymasına pay. */
export const WARM_REGULAR_GAP_MS = 12_000;
export const WARM_EXTENDED_GAP_MS = 50_000;
export const WARM_CLOSED_GAP_MS = 14 * 60_000;

export type WarmSession = "pre-market" | "regular" | "after-hours" | "closed";

/** Bu çağrıda ısıtma yapılsın mı. */
export function warmDue(session: WarmSession, lastWarmAt: number | null, nowMs: number): boolean {
  if (lastWarmAt === null || lastWarmAt > nowMs) return true;
  const gap = session === "regular" ? WARM_REGULAR_GAP_MS : session === "closed" ? WARM_CLOSED_GAP_MS : WARM_EXTENDED_GAP_MS;
  return nowMs - lastWarmAt >= gap;
}

/** `quotes_cache` satırının okunan alanları. */
export type CachedQuoteRow = {
  symbol: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  volume: number | null;
  tradedAt: Date | null;
  source: string;
  updatedAt: Date;
};

/**
 * Veritabanındaki kotasyonlar sayfaya TAZE paket olarak verilebilir mi.
 *
 * Hepsi ya da hiçbiri: istenen her sembolün satırı olmalı, fiyatı geçerli,
 * işlem anı gelecekte olmamalı ve satırın yazılma anı (`updatedAt`:
 * sağlayıcıdan çekildiği an, ısıtma işi böyle yazar) `maxAgeMs`ten genç
 * olmalı. Biri eksikse null — çağıran normal zincire (bellek → sağlayıcı)
 * döner; yarım paket iki farklı yaştan sayıyı yan yana koyardı.
 *
 * `alpaca-live` kaynaklı satır gerçek zamanlı IEX fiyatıdır; `realtime`
 * işareti geri konur ki künyedeki IEX atfı düşmesin. Damga EN ESKİ
 * `updatedAt` (ekrandaki en geride kalan sayı ne kadar geride).
 */
export function dbQuotePack(
  rows: readonly CachedQuoteRow[],
  symbols: readonly string[],
  nowMs: number,
  maxAgeMs: number,
): { quotes: Record<string, Quote>; oldest: Date; live: number } | null {
  const wanted = new Set(symbols);
  if (wanted.size === 0) return null;
  const bySymbol = new Map(rows.map((row) => [row.symbol, row]));
  const quotes: Record<string, Quote> = {};
  let oldest: Date | null = null;
  let live = 0;
  for (const symbol of wanted) {
    const row = bySymbol.get(symbol);
    if (!row || row.price === null || !positiveNumber(row.price)) return null;
    const traded = row.tradedAt?.getTime();
    const written = row.updatedAt.getTime();
    if (!traded || !Number.isFinite(traded) || traded > nowMs) return null;
    if (!Number.isFinite(written) || written > nowMs || nowMs - written > maxAgeMs) return null;
    if (!oldest || row.updatedAt < oldest) oldest = row.updatedAt;
    const realtime = row.source === "alpaca-live";
    if (realtime) live += 1;
    quotes[symbol] = {
      symbol,
      price: row.price,
      change: row.change,
      changePct: row.changePct,
      open: row.open,
      high: row.high,
      low: row.low,
      prevClose: row.prevClose,
      volume: row.volume,
      tradedAt: row.tradedAt,
      ...(realtime ? { realtime: true } : {}),
    };
  }
  return oldest ? { quotes, oldest, live } : null;
}

/**
 * GRAFİK BARI ÖNBELLEĞİNİN SAKLAMA SÜRESİ. `candles_cache` sembol × aralık
 * başına bir satır tutuyor ve satır her tazelemede `fetched_at`ı
 * yeniliyor; bu kadar gündür tazelenmeyen satırı kimse açmamış demektir
 * (aralıkların en uzun ömrü bir saat, `candleTtlSeconds`). Gece işi siler
 * (`/api/cron/temizlik`); yeniden açılırsa sağlayıcıdan baştan çekilir.
 */
export const CANDLE_RETENTION_DAYS = 30;

export function candleCutoff(now: Date): Date {
  return new Date(now.getTime() - CANDLE_RETENTION_DAYS * 86_400_000);
}
