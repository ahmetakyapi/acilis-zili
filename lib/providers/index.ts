import { PAID_ADJUSTMENT } from "./bar-adjustment";
import { cache } from "react";
import { withScreenBackup } from "./timeout";
import { after } from "next/server";
import { inArray, eq, and, sql } from "drizzle-orm";
import { db } from "../db";
import { candlesCache, quotesCache, symbols as symbolsTable } from "../schema";
import {
  boundedTtl,
  candleTtlSeconds,
  etParts,
  expectsSessionData,
  isSessionTrade,
  quoteTtlSeconds,
  type MarketStatus,
} from "../market-hours";
import * as alpaca from "./alpaca";
import * as finnhub from "./finnhub";
import * as fred from "./fred";
import {
  fail,
  ok,
  type Bar,
  type ChartRange,
  type CompanyProfile,
  type ProviderOk,
  type ProviderResult,
  type Quote,
} from "./types";
import { logoSrc } from "@/lib/logos";
import { currentProfileDate, positiveNumber, foreignCapInUsd } from "@/lib/market-cap";
import { canonicalSymbol } from "@/lib/symbols";
import { usableProfile } from "../profile-refresh";
import { dbQuotePack } from "../quote-warm";

export * as alpaca from "./alpaca";
export * as finnhub from "./finnhub";
export * as fred from "./fred";
export * as tcmb from "./tcmb";
export * from "./types";

/**
 * Sağlayıcı orkestrasyonu.
 *
 * Sıra her zaman aynı: canlı kaynak → yedek kaynak → Neon'daki son bilinen
 * değer. Üçü de başarısız olursa hata döner ve ekranda "veri alınamadı"
 * görünür. Hiçbir aşamada tahmini/uydurma değer üretilmez.
 */

export function providerStatus() {
  return {
    alpaca: alpaca.isAlpacaConfigured(),
    finnhub: finnhub.isFinnhubConfigured(),
    fred: fred.isFredConfigured(),
  };
}

/* --------------------------------------------------------------------------
   Fiyatlar
   -------------------------------------------------------------------------- */

/**
 * Tek yazmada kaç satır — Postgres'in 65535 parametre sınırının çok altında
 * (11 kolon × 500 = 5500) ve tek bir HTTP gövdesine rahat sığıyor.
 */
const QUOTE_WRITE_BATCH = 500;

/**
 * Taze fiyatları önbelleğe yazar; hata sessizce yutulur.
 *
 * TEK SORGU olması şart. Eskiden her kotasyon ayrı bir `db.insert()` idi ve
 * `Promise.all` ile paralel atılıyordu; neon-http'de her sorgu ayrı bir HTTP
 * gidiş-dönüşü olduğu için Şirketler dizini (513 sembol) TEK sayfa
 * görüntülemede 513 istek üretiyordu. Üstelik Alpaca yanıtı Data Cache'ten
 * gelse bile bu yazma çalıştığı için önbellek isabeti de aynı bedeli
 * ödüyordu.
 *
 * Artık çok satırlı tek upsert: 513 istek → 2 istek. `excluded.*` ile her
 * satır kendi yeni değerini alır.
 *
 * Yanıttan SONRA çalışır (`persistLater`, 20 Ekim). Eskiden `void` ile
 * bırakılıyordu ve sunucusuz fonksiyon yanıtı döndükten sonra donduğunda
 * yazma yarıda kesilebiliyordu; bu yüzden beklenmeye başlandı. Ama beklemek
 * yazmayı çizimin yoluna koydu: seans açıkken `tradedAt` her TTL penceresinde
 * değiştiği için aşağıdaki "değişmeyen satır" atlaması işlemiyor ve dizin
 * her pencerenin ilk görüntülemesinde iki upsert'i bekliyordu (ölçüm
 * aşağıda: 3,2 saniyelik yanıtın yarısı). `after()` iki derdi birden
 * çözüyor — yazma yanıtı bekletmiyor, süreç de onu bitirmeden kapanmıyor
 * (`next start` kapanırken bekleyen `after` işlerini tamamlıyor). Aynı
 * istekte `quotes_cache`i geri okuyan yok: `quotesFromCache` yalnız
 * sağlayıcı düştüğünde, yani hiçbir şey yazılmamışken; `quotesFromDbFresh`
 * (15 Aralık) bellek soğukken, isteğin başında — yazmadan önce.
 * Paketler de artık paralel; birbirlerinin satırına dokunmuyorlar.
 */
/**
 * En son yazılan işlem damgası — sembol → `tradedAt` (ms).
 *
 * DEĞİŞMEYEN SATIR YENİDEN YAZILMIYOR. Alpaca yanıtı Next'in veri
 * önbelleğinden geldiğinde de bu fonksiyon çalışıyordu: borsa kapalıyken
 * fiyatlar saatlerce sabit kalıyor ama Şirketler dizinini açan HER okuyucu
 * 753 satırlık iki upsert'i Neon'a gönderiyordu. Yazılan değer bir öncekinin
 * aynısıydı — tek kazandığı `updated_at` damgası, ki onu okuyan yok.
 *
 * Ölçüldü: sayfanın sunucu yanıtı 3,2 saniyeydi ve bunun yarısı bu yazma.
 * Seans açıkken `tradedAt` her kotasyonda değişiyor, yani yazma o zaman
 * eskisi gibi yapılıyor — atlanan yalnızca gereksiz olan.
 *
 * Harita süreç belleğinde ve sunucusuz ortamda örnek başına: bir örnek
 * "bilmiyorum" derse yazma yapılır, yani yanlış tarafa düşmüyor.
 */
const lastPersisted = new Map<string, number>();

/**
 * SEMBOL BAŞINA EN ÇOK 30 DAKİKADA BİR YAZMA (4 Aralık 2026 — Neon kotası
 * ayın 4'ünde bitti). Damga karşılaştırması seans dışında yazmayı kesiyordu
 * ama seans içinde damga her 15 saniyelik kotasyonda değişiyor: fiyat
 * gösteren her sayfa çizimi ve alarm taraması (beş dakikada bir, günde 16
 * saat) `quotes_cache`e yazıyor, işlem birimini uyutmuyordu. Tablo son
 * çare yedeği (`quotesFromCache`: sağlayıcı düşünce, `stale: true`
 * künyesiyle) ve piyasa değerinin taban fiyatı (`loadSymbolTable`, beş
 * dakikalık önbellek); ikisi için de 30 dakikalık yaş, 15 saniyelik yaş
 * kadar iyi — yedekten gelen fiyat her durumda "bayat" diye basılıyor.
 * Damgası olmayan kotasyon daha yeni bir fiyatın önüne geçemez.
 */
const QUOTE_PERSIST_MIN_MS = 30 * 60_000;
const lastPersistedAt = new Map<string, number>();

/**
 * `force` (15 Aralık, ısıtma işi — gerekçe lib/quote-warm.ts): 30 dakikalık
 * bekleme ve "değişmeyen satır" atlaması uygulanmaz, `updated_at` çekimin
 * anı (`at`) olur. Veritabanı katmanı satırı bu damgayla "taze" sayıyor;
 * kapalı piyasada işlem anı değişmese de damga her ısıtmada yenilenmeli.
 */
async function persistQuotes(
  quotes: Quote[],
  source: "alpaca" | "finnhub" = "alpaca",
  opts: { force?: boolean; at?: Date } = {},
): Promise<void> {
  if (quotes.length === 0) return;

  const nowMs = Date.now();
  const fresh = quotes.filter((q) => {
    const stamp = q.tradedAt?.getTime() ?? 0;
    /* Damgasız kayıt daha önce tablonun boş kalmaması için yazılıyordu.
       Aynı fiyat piyasa değeri hesabına da girdiği için artık gün şart. */
    if (!stamp || stamp > nowMs || !positiveNumber(q.price)) return false;
    if (opts.force) return true;
    const last = lastPersisted.get(q.symbol);
    if (last && stamp <= last) return false;
    // Yeni seansın ilk işlemi önceki seansın 30 dakikalık beklemesine takılmaz.
    return !last || nowMs - (lastPersistedAt.get(q.symbol) ?? 0) >= QUOTE_PERSIST_MIN_MS ||
      etParts(new Date(last)).dateStr !== etParts(q.tradedAt!).dateStr;
  });
  if (fresh.length === 0) return;

  const now = opts.at && opts.at.getTime() <= nowMs ? opts.at : new Date();
  const rows = fresh.map((q) => ({
    symbol: q.symbol,
    price: q.price,
    change: q.change,
    changePct: q.changePct,
    open: q.open,
    high: q.high,
    low: q.low,
    prevClose: q.prevClose,
    volume: q.volume,
    tradedAt: q.tradedAt,
    source: q.realtime ? "alpaca-live" : source,
    updatedAt: now,
  }));

  const chunks: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += QUOTE_WRITE_BATCH) {
    chunks.push(rows.slice(i, i + QUOTE_WRITE_BATCH));
  }

  try {
    await Promise.all(
      chunks.map((chunk) =>
        db
          .insert(quotesCache)
          .values(chunk)
          .onConflictDoUpdate({
            target: quotesCache.symbol,
            set: {
              price: sql`excluded.price`,
              change: sql`excluded.change`,
              changePct: sql`excluded.change_pct`,
              open: sql`excluded.open`,
              high: sql`excluded.high`,
              low: sql`excluded.low`,
              prevClose: sql`excluded.prev_close`,
              volume: sql`excluded.volume`,
              tradedAt: sql`excluded.traded_at`,
              source: sql`excluded.source`,
              updatedAt: sql`excluded.updated_at`,
            },
            /* Eşzamanlı isteklerin yavaş olanı daha yeni fiyatı geri alamaz.
               EŞİT damga yazılır (15 Aralık): aynı işlem anı aynı veridir ve
               ısıtma işinin yenilediği `updated_at` veritabanı katmanının
               tazelik ölçüsü (lib/quote-warm.ts). */
            setWhere: sql`${quotesCache.tradedAt} is null or ${quotesCache.tradedAt} <= excluded.traded_at`,
          }),
      ),
    );
    for (const q of fresh) {
      const stamp = q.tradedAt?.getTime();
      if (stamp) {
        lastPersisted.set(q.symbol, stamp);
        lastPersistedAt.set(q.symbol, nowMs);
      }
    }
  } catch {
    // Önbellek yazımı ürünün çalışması için zorunlu değil.
  }
}

/**
 * Önbellek yazmasını yanıttan sonraya bırakır — gerekçesi `persistQuotes`
 * üzerinde. Kotasyon ve bar yazmaları bundan geçiyor; profil yazması
 * geçmiyor (gerekçesi `getCompanyProfile`te).
 *
 * İstek kapsamı dışında (betik, test) `after` hata atıyor; orada yazma
 * eskisi gibi beklenir, düşmez. Dönen söz `after` yolunda hemen çözülür.
 */
function persistLater(write: () => Promise<void>): Promise<void> {
  try {
    after(write);
    return Promise.resolve();
  } catch {
    return write();
  }
}

/**
 * Son çare: Neon önbelleğindeki son bilinen fiyat.
 *
 * KAYITLARIN YAŞI DA DÖNER. Eskiden yalnızca değerler dönüyordu ve çağıran
 * `ok(cached, "cache", { stale: true })` yazıyordu; `ok()` damga verilmediğinde
 * `new Date()` koyuyor, yani ekranda "önbellek · 14:32 güncellendi" görünüyordu
 * — 14:32 verinin yazıldığı an değil, SAYFANIN ÇİZİLDİĞİ an. Fiyat dünden
 * kalmış olabilirken damga onu az önce alınmış gösteriyordu; projenin
 * "eski veriyi güncelmiş gibi gösterme" kuralının doğrudan ihlali.
 */
async function quotesFromCache(
  symbolList: string[],
): Promise<{ quotes: Record<string, Quote>; oldest: Date | null }> {
  try {
    const rows = await db
      .select()
      .from(quotesCache)
      .where(inArray(quotesCache.symbol, symbolList));

    const result: Record<string, Quote> = {};
    let oldest: Date | null = null;
    for (const row of rows) {
      if (row.price === null || !positiveNumber(row.price) || !row.tradedAt ||
        !Number.isFinite(row.tradedAt.getTime()) || row.tradedAt.getTime() > Date.now()) continue;
      /* En ESKİ damga alınıyor, en yenisi değil: kartta tek bir tarih
         yazılıyor ve o tarih "bu ekrandaki en eski sayı ne kadar geride"
         sorusunu cevaplamalı. */
      if (row.updatedAt && (!oldest || row.updatedAt < oldest)) {
        oldest = row.updatedAt;
      }
      result[row.symbol] = {
        symbol: row.symbol,
        price: row.price,
        change: row.change,
        changePct: row.changePct,
        open: row.open,
        high: row.high,
        low: row.low,
        prevClose: row.prevClose,
        volume: row.volume,
        tradedAt: row.tradedAt,
      };
    }
    return { quotes: result, oldest };
  } catch {
    return { quotes: {}, oldest: null };
  }
}

/**
 * Veritabanı katmanı — satırlar ısıtma işinin yazdığı yaşta tazeyse paket
 * (kurallar `dbQuotePack`, lib/quote-warm.ts). Paket aynı tazelik
 * kuralından (`packCurrent`) da geçer: önceki seansın satırı "taze" yazılmış
 * olsa bile bugünün paketi sayılmaz. Hata ya da eksikte null.
 */
async function quotesFromDbFresh(
  symbolList: string[],
  status: MarketStatus,
  ttl: number,
): Promise<ProviderOk<Record<string, Quote>> | null> {
  try {
    const rows = await db.select().from(quotesCache).where(inArray(quotesCache.symbol, symbolList));
    const pack = dbQuotePack(rows, symbolList, Date.now(), ttl * 1000);
    if (!pack) return null;
    const total = Object.keys(pack.quotes).length;
    const source = pack.live === 0 ? "alpaca" : pack.live === total ? "alpaca-live" : "alpaca-mixed";
    const result = ok(pack.quotes, source, { fetchedAt: pack.oldest });
    return result.ok && packCurrent(result, status, ttl) ? result : null;
  } catch {
    return null;
  }
}

/**
 * Paketteki EN YENİ son işlem anı — hiçbirinde yoksa null.
 *
 * İki soruya birden cevap veriyor: ekrandaki damga ve paketin hangi seansa
 * ait olduğu (tazelik kararı). İkisi de "en yeni"yi istiyor: likiditesi
 * düşük semboller günler öncesini taşıyabilir ve paketin gününü onlar tayin
 * etmez. Yanıtın YAŞI burada sorulmuyor — paket 200'lük paralel paketlerden
 * birleşiyor ve yaş, en ESKİ paketin `Date` başlığından geliyor (20 Ekim,
 * `alpaca.getSnapshots`).
 */
function newestTrade(quotes: Record<string, Quote>): Date | null {
  let newest: Date | null = null;
  for (const quote of Object.values(quotes)) {
    if (quote.tradedAt && (!newest || quote.tradedAt > newest)) {
      newest = quote.tradedAt;
    }
  }
  return newest;
}

/**
 * Yanıtın kendi yaşı için tanınan pay (saniye).
 *
 * Damga sağlayıcının `Date` başlığından geliyor ve saatler birebir aynı
 * değil; ağ gecikmesi de var. Altmış saniye, seans içi 15 saniyelik ömrün
 * yanında bol bir pay ama iki-üç dakikalık bir gecikmeyi yakalamaya yetiyor.
 */
const RESPONSE_AGE_SLACK_SECONDS = 60;
/** Kapalı piyasada paketin en fazla yaşı, son seansın sonu henüz gelmediyse. */
const CLOSED_FLOOR_MS = 60 * 60 * 1000;

/**
 * Paket ŞU ANI anlatıyor mu — iki soru, iki ölçü.
 *
 * (1) GÜN: paketteki en yeni işlem, ekranın anlattığı seansın gününe ait mi
 *     (`isSessionTrade`). Bu kontrol önce eklendi ve bir hata düzeltmesinden
 *     geldi: sağlayıcı düşünce Neon önbelleğine düşülüyor ve önceki seansın
 *     yüzdeleri "seans içi" künyesiyle basılıyordu.
 *
 * (2) YAŞ: yanıtın kendisi ne kadar eski. Gün kontrolü tek başına YETMİYOR
 *     ve eksiği canlı seansın ortasında görünüyor — paket bugüne ait ama
 *     yetmiş üç dakika önce çekilmiş olabilir. Next'in veri önbelleği süresi
 *     dolmuş kaydı atmıyor, isteğe eski gövdeyi verip tazelemeyi arkasında
 *     yapıyor; günde birkaç kez okunan bir sayfada okuyucunun gördüğü paket,
 *     bir önceki ziyaretçinin çektiği paket oluyor. SNDK sayfasında tam
 *     olarak bu görüldü: başlıkta 1.689,93 $ ("17:02 Güncellendi") yazarken
 *     aynı ekrandaki 1G grafiği 18:15'e kadar bar taşıyordu ve son barın
 *     kapanışı 1.711,24 $ idi. İki fiyat yan yana, aradaki fark yüzde 1,3 —
 *     okuyucu için bu bir hata, bizim için bir önbellek isabeti.
 *
 * Yaş ölçüsü SAĞLAYICININ `Date` BAŞLIĞINDAN geliyor (`responseDate`), son
 * işlem anından değil: likiditesi düşük bir sembol canlı seansta da bir
 * saat işlem görmeyebilir ve onu bayat saymak yanlış olurdu. Başlık
 * önbellek isabetinde de ilk çekimin saatini taşıyor — gerekçesi
 * `types.ts` → `responseDate`.
 *
 * İkisi de yalnızca beslemenin bu seansa ait veri verebildiği anlarda
 * sorulur; hafta sonunda ve ön seansın ilk çeyreğinde eski paket beklenen
 * hâl, orada boşa istek gitmez.
 */
/** On beş dakikalık sağlayıcı gecikmesi artı yarım saat. */
const FROZEN_FEED_MS = 45 * 60_000;
const FROZEN_PACK_MIN = 5;

/* Dışa açık YALNIZCA test için: kural bir cümleye sığmıyor ve takvimin
   köşelerinde (gece yarısı, hafta sonu, ön seansın ilk çeyreği) davranışı
   ancak doğrudan çağrılarak tutulabiliyor. Çağıran tek yer `fetchQuotes`. */
export function packCurrent(
  pack: ProviderOk<Record<string, Quote>>,
  status: MarketStatus,
  ttl: number,
  now: Date = new Date(),
): boolean {
  /* KAPALI PİYASADA DA BİR ALT SINIR VAR (3 Ekim). Bu dal "beslemeden seans
     verisi beklenmiyorsa yaş sorulmaz" diyor ve HER paketi güncel sayıyordu.
     Cumartesi açılan MU sayfası cuma SABAHININ (06:45 ET) ön seans fiyatını
     basıyordu: o paket cuma sabahı önbelleğe yazılmış, Next süresi dolmuş
     kaydı stale-while-revalidate ile bir kez daha vermişti — seyrek açılan
     her sembolde olabilecek bir şey. Kural `closedResponseCurrent`te. */
  if (!expectsSessionData(status, now)) return closedResponseCurrent(pack.fetchedAt, status, now);
  const newest = newestTrade(pack.data);
  if (!isSessionTrade(newest, status)) return false;
  /* DONMUŞ AKIŞ (25 Aralık 2026): yanıt taze ama içindeki en yeni işlem
     saatler önceyse akış durmuştur. Yalnız ana seansta ve kalabalık pakette
     sorulur: tek başına sorulan az işlem gören hisse bir saat susabilir. */
  if (status.isRegularOpen && Object.keys(pack.data).length >= FROZEN_PACK_MIN && newest &&
      now.getTime() - newest.getTime() > FROZEN_FEED_MS) return false;
  const age = now.getTime() - pack.fetchedAt.getTime();
  return age <= (ttl + RESPONSE_AGE_SLACK_SECONDS) * 1000;
}

/**
 * MELEZ KOTASYON — fiyat gerçek zamanlı (IEX), geri kalanı gecikmeli (SIP).
 *
 * SORUN. Ücretsiz katman konsolide tape'i 15 dakika geriden veriyor
 * (gerekçe `alpaca.ts` başında); seans içinde ekrandaki fiyat gerçek
 * fiyattan bu kadar uzaktı. IEX gerçek zamanlı ama tek borsa (hacmin %1-8'i,
 * aynı ölçüm) — yalnız başına kullanılması bu yüzden bırakılmıştı.
 *
 * ÖLÇÜLDÜ (1 Ekim seansı, 1 dakikalık barlar, 30 sembol — büyük, orta, az
 * işlem gören, endeks fonları). Aynı dakikada IEX'in son kapanışı ile
 * konsolide kapanış arasındaki fark ve bugünkü 15 dakikalık gecikmenin
 * kendi hatası, ikisi de gerçek konsolide fiyata göre:
 *
 *            15 dk gecikme  (medyan / p95 / en kötü)   melez
 *   NVDA     %0,218 / 0,628 / 0,980                    %0,006 / 0,032 / 0,078
 *   MU       %0,526 / 1,384 / 2,293                    %0,014 / 0,067 / 0,151
 *   ACN      %0,403 / 1,881 / 2,856                    %0,023 / 0,121 / 0,279
 *   ASTS     %0,390 / 1,360 / 3,858                    %0,043 / 0,225 / 0,528
 *   NVR      %0,374 / 0,976 / 1,307                    %0,077 / 0,673 / 1,161
 *
 * Melez medyanda 10-40 kat daha doğru. Tek zayıf yer IEX'in işlem görmediği
 * dakikalar (NVR seansın %62'si, DIA %44, AZO %34): orada IEX'in son barı
 * eskiyor. KURAL: bar üç dakikadan eskiyse o sembol gecikmeli fiyatta
 * kalıyor — ölçümde bu, en kötü durumda bugünkü hatayı aşmıyor (NVR'de
 * IEX'in kullanıldığı dakikalar %71, geri kalanı bugünkü gibi).
 *
 * NE DEĞİŞİYOR, NE DEĞİŞMİYOR.
 *  - Fiyat ve işlem anı: IEX barının kapanışı ve dakikası.
 *  - Değişim ve yüzde: RESMİ önceki kapanışa göre (SIP'in `prevClose`u) —
 *    taban değişmiyor, yalnızca pay güncelleniyor.
 *  - Gün içi yüksek/düşük: yeni fiyatı kapsayacak kadar genişliyor; aksi
 *    hâlde fiyat "En Yüksek"in üstünde basılırdı (işlem gerçekten oldu).
 *  - Hacim, açılış: gecikmeli tape'ten (IEX hacmi yirmide bir, sıralamayı
 *    bozar — gerekçe `alpaca.ts`).
 *  - Grafik barları: gecikmeli; 1G'nin son noktası zaten başlıktaki fiyatı
 *    okuyor (PriceChart → "SON NOKTANIN OKUMASI BAŞLIKTAKİ FİYATTIR"),
 *    iki sayı yine aynı.
 *
 * YALNIZCA NORMAL SEANSTA ve yalnızca SIP paketi güncelse: IEX'te seans
 * dışı işlem yok; açılış öncesi ve sonrası tape tek kaynak. Paketin künyesi
 * kaynağı söylüyor (`alpaca-live` / `alpaca-mixed`) ve IEX'in koşulu olan
 * atıf ("IEX Real-Time Price") damgada fiyatın yanında.
 *
 * İzin: IEX gerçek zamanlı verinin ücretsiz gösterimine atıfla izin veriyor
 * (eski adres iextrading.com/api-exhibit-a 404 veriyor; 25 Ekim'den beri iexexchange.io); bağlantı Hakkında sayfasında.
 */
const REALTIME_MAX_AGE_MS = 3 * 60 * 1000;

async function overlayRealtime(
  pack: ProviderOk<Record<string, Quote>>,
  status: MarketStatus,
  ttl: number,
  fresh = false,
): Promise<{ quotes: Record<string, Quote>; live: number }> {
  if (status.session !== "regular") return { quotes: pack.data, live: 0 };
  if (fresh) {
    const iex = await alpaca.getLatestIexBars(Object.keys(pack.data), ttl, { fresh: true });
    return iex.ok ? mergeRealtime(pack.data, iex.data, Date.now()) : { quotes: pack.data, live: 0 };
  }
  /* TAZELİK GERÇEK "ŞİMDİ"YE GÖRE. Yanıtın kendi saatine (`fetchedAt`)
     göre ölçülseydi Next'in önbelleğinden gelen on dakikalık bir yanıt
     kendi içinde "taze" görünür ve künye "Real-Time" derdi. Önbellekteki
     yanıt eskiyse bir kez önbelleksiz soruluyor (kotasyondaki kuralın eşi). */
  let iex = await alpaca.getLatestIexBars(Object.keys(pack.data), ttl);
  if (iex.ok && Date.now() - iex.fetchedAt.getTime() > (ttl + RESPONSE_AGE_SLACK_SECONDS) * 1000) {
    /* Tekrar düşerse önbellekteki yanıt kalır (20 Ekim). Damga artık EN
       ESKİ paketin (`getLatestIexBars`), yani tek bayat paket tekrarı
       tetikliyor; tekrarın 429'u taze paketlerin gerçek zamanlı fiyatını da
       silmesin. Bayat sembolü `mergeRealtime`in üç dakikalık sınırı eler. */
    const retry = await alpaca.getLatestIexBars(Object.keys(pack.data), ttl, { fresh: true });
    if (retry.ok) iex = retry;
  }
  if (!iex.ok) return { quotes: pack.data, live: 0 };
  return mergeRealtime(pack.data, iex.data, Date.now());
}

/**
 * Birleştirmenin saf hâli — kurallar `overlayRealtime` üzerinde.
 * Dışa açık YALNIZCA test için (tests/realtime-overlay.test.ts).
 */
export function mergeRealtime(
  data: Record<string, Quote>,
  bars: Record<string, { close: number; minute: Date }>,
  nowMs: number,
): { quotes: Record<string, Quote>; live: number } {
  const quotes: Record<string, Quote> = {};
  let live = 0;
  for (const [symbol, quote] of Object.entries(data)) {
    const bar = bars[symbol] ?? bars[canonicalSymbol(symbol)];
    /* AYNI ET GÜNÜ ŞART (16 Ekim). `prevClose` gecikmeli işlemin seansına
       göre seçildi (alpaca.ts → referenceClose). Gecikmeli tape'te bugün
       henüz işlem yoksa o referans DÜNKÜ kotasyonunki — iki gün önceki
       kapanış — ve bugünün IEX fiyatı onun üstüne konup `tradedAt` bugüne
       çekilince iki seansın toplam hareketi "bugün" diye basılıyor,
       önbelleğe yazılıyor ve yüzde alarmını tetikliyordu. İşlem anı yoksa
       referansın seansı da bilinmiyor. İkisinde de gecikmeli kotasyon kalır
       ve kendi seansını söyler. */
    const sameDay =
      quote.tradedAt !== null && Number.isFinite(quote.tradedAt.getTime()) &&
      bar !== undefined && Number.isFinite(bar.minute.getTime()) &&
      etParts(quote.tradedAt).dateStr === etParts(bar.minute).dateStr;
    const fresh =
      bar &&
      sameDay &&
      positiveNumber(bar.close) && bar.minute.getTime() <= nowMs &&
      nowMs - bar.minute.getTime() <= REALTIME_MAX_AGE_MS &&
      bar.minute.getTime() > quote.tradedAt!.getTime();
    if (!fresh) {
      quotes[symbol] = quote;
      continue;
    }
    const price = bar.close;
    const change = quote.prevClose !== null ? price - quote.prevClose : null;
    quotes[symbol] = {
      ...quote,
      price,
      change,
      changePct:
        change !== null && quote.prevClose ? (change / quote.prevClose) * 100 : null,
      high: quote.high !== null ? Math.max(quote.high, price) : null,
      low: quote.low !== null ? Math.min(quote.low, price) : null,
      tradedAt: bar.minute,
      realtime: true,
    };
    live += 1;
  }
  return { quotes, live };
}

/**
 * Kotasyon çekmenin gerçek gövdesi — sarmalayıcı aşağıda.
 *
 * AYNI İSTEKTE İKİ KEZ ÇALIŞMAMALI. Alpaca çağrısı Next'in `fetch`
 * belleklemesiyle zaten tekilleşiyordu ama ardından gelen `persistQuotes`
 * tekilleşmiyordu: hisse sayfası aynı sembolün kotasyonunu dört ayrı
 * bileşende soruyor (başlık, grafik, metrikler, uygunluk kartı) ve tek
 * satırlık aynı upsert dört kez Neon'a gidiyordu. Ana sayfada da benzeri
 * vardı — endeks şeridi ile layout'taki şerit aynı satırları iki kez
 * yazıyordu.
 */
async function fetchQuotes(
  symbolList: string[],
  status: MarketStatus,
  opts: { fresh?: boolean } = {},
): Promise<ProviderResult<Record<string, Quote>>> {
  const result = await fetchQuotesCore(symbolList, status, opts);
  if (!result.ok) return result;
  /* PAKETTE EKSİK KALAN SEMBOL SON BİLİNEN FİYATLA (28 Kasım, sahibinin
     ekran görüntüsü: portföyde SHAZ "Fiyat Yok"). Paket başarılı dönse de
     bir sembol eksik kalabiliyor (o sembolün paketi düştü, sağlayıcı o anda
     anlık görüntü vermedi); eskiden pozisyon "Fiyat Yok" diyordu. Eksik
     sembol veritabanındaki son kotasyonla tamamlanır — satır kendi işlem
     anını (`tradedAt`) taşıdığı için ekran onu seansın fiyatı diye değil
     "son fiyat" künyesiyle basar (veri dürüstlüğü 4). Önbelleğe GERİ
     yazılmaz (gerekçe `persistQuotes`). */
  const absent = [...new Set(symbolList)].filter((symbol) => !result.data[symbol]);
  if (absent.length === 0) return result;
  const cached = await quotesFromCache(absent);
  if (Object.keys(cached.quotes).length === 0) return result;
  return { ...result, data: { ...cached.quotes, ...result.data } };
}

async function fetchQuotesCore(
  symbolList: string[],
  status: MarketStatus,
  opts: { fresh?: boolean; warm?: boolean } = {},
): Promise<ProviderResult<Record<string, Quote>>> {
  if (symbolList.length === 0) return ok({}, "alpaca");

  const unique = [...new Set(symbolList)];
  const ttl = quoteTtlSeconds(status);

  /* BELLEK SOĞUKSA ÖNCE VERİTABANI (15 Aralık — gerekçe lib/quote-warm.ts).
     Isıtma işi sembol tablosunu dakikada bir yazıyor; deploy'dan sonraki
     ilk dakikada bellek boşken sayfa sağlayıcıya değil buraya düşer.
     Önbelleksiz istek (yazma katmanı, ısıtmanın kendisi) buradan geçmez.
     KAPANIŞ SONRASINDA DA GEÇMEZ (25 Aralık 2026): tablo yalnız kapanışı
     saklar, `after` yok; alarm taraması 130 $ yerine kapanışı okuyup
     tetiği atlardı. */
  if (!opts.fresh && status.session !== "after-hours" && !alpaca.snapshotsWarm(unique, ttl)) {
    const stored = await quotesFromDbFresh(unique, status, ttl);
    if (stored) return stored;
  }

  let primary = await alpaca.getSnapshots(unique, ttl, { fresh: opts.fresh, status });

  /* PAKET GÜNCEL DEĞİLSE BİR KEZ ÖNBELLEKSİZ TEKRARLANIR — gerekçesi
     `packCurrent` üzerinde. */
  if (primary.ok && !packCurrent(primary, status, ttl)) {
    const retaze = await alpaca.getSnapshots(unique, ttl, { fresh: true, status });
    if (retaze.ok) primary = retaze;
  }

  if (primary.ok) {
    /* DAMGA VERİNİN YAŞINI SÖYLÜYOR, İSTEĞİN ANINI DEĞİL.
       Aynı hata bir kez önbellek yolunda bulunup düzeltilmişti (gerekçesi
       `quotesFromCache` başında) ama CANLI yolda duruyordu: `alpacaFetch`
       damga vermiyor, `ok()` de damgasız çağrıda `new Date()` koyuyor. Next
       `fetch`i TTL dolduktan sonra bir süre eski gövdeyi servis edip
       tazelemeyi arkada yaptığı için ekranda saatler öncesinin fiyatı "az
       önce güncellendi" diye durabiliyordu — SNDK'da görüldü: başlık
       1.477,21 yazarken hissenin gerçek fiyatı 1.507 civarıydı ve damga o
       anın saatini gösteriyordu.

       Yerine yükün KENDİ zaman damgası konuyor: paketteki EN YENİ son işlem
       anı. Önbellek yolunda en ESKİSİ alınıyor çünkü orada her satırın ayrı
       bir yazılma zamanı var ve soru "en geride kalan ne kadar geride";
       burada bütün satırlar aynı anda atılan paketlerden geliyor (yaşları
       `packCurrent`te en eski paketle ölçülüp eskisi tekrarlanmış), sembollerin
       son işlem anları ise likiditeye göre farklı — o yüzden paketin ön ucu,
       yani en yenisi, o çekimin gerçek yaşını veriyor. Hiçbirinde işlem anı
       yoksa eski davranış sürüyor. */
    const enYeni = newestTrade(primary.data);

    /* Doğru damga yetmedi — İDDİA DA DÜZELTİLİYOR.
       Damganın gerçeği söylemesi bir adımdı; paket yine de `stale`
       işaretsiz dönüyordu, yani ekranlar onu canlı veri sayıp sıralamaya
       sokuyordu. Önbelleksiz tekrardan sonra bile seansa ait olmayan bir
       paket artık kendini eski ilan ediyor ve künye onu öyle basıyor. */
    const guncel = packCurrent(primary, status, ttl);
    const persistOpts = opts.warm ? { force: true, at: primary.fetchedAt } : {};

    /* MELEZ: güncel pakette fiyat gerçek zamanlıya çekiliyor (gerekçe ve
       ölçüm `overlayRealtime` üzerinde). Önbelleğe yazılan da bu hâl. */
    if (guncel) {
      const { quotes, live } = await overlayRealtime(primary, status, ttl, opts.fresh);
      if (live > 0) {
        await persistLater(() => persistQuotes(Object.values(quotes), "alpaca", persistOpts));
        const source = live === Object.keys(quotes).length ? "alpaca-live" : "alpaca-mixed";
        return ok(quotes, source, { fetchedAt: newestTrade(quotes) ?? enYeni ?? undefined });
      }
    }

    /* SEANSA AİT OLMAYAN PAKET ÖNBELLEĞE YAZILMIYOR. `persistQuotes`
       satırlara `updated_at = now` basıyor ve o damga `quotesFromCache`
       tarafından "bu sayıyı ne zaman öğrendik" diye okunuyor: eski bir
       paketi yazmak, son bilinen değer tablosuna hiçbir yeni bilgi katmadan
       oradaki yaşı sıfırlamak olurdu. */
    if (guncel) {
      const rows = Object.values(primary.data);
      await persistLater(() => persistQuotes(rows, "alpaca", persistOpts));
    }

    if (!enYeni) return guncel ? primary : { ...primary, stale: true };
    return ok(primary.data, "alpaca", { fetchedAt: enYeni, stale: !guncel });
  }

  // Yedek: Finnhub tek tek sorgular. Sadece küçük listelerde denenir,
  // 60 istek/dk sınırını bir sayfa yüklemesiyle tüketmemek için.
  if (unique.length <= 8 && finnhub.isFinnhubConfigured()) {
    const results = await Promise.all(
      unique.map((symbol) => finnhub.getQuote(symbol, ttl)),
    );
    const quotes: Record<string, Quote> = {};
    /* YEDEK YOL DA KENDİ DAMGASINI TAŞIR. Burası `ok(quotes, "finnhub")`
       diyordu, yani `types.ts` damgasız çağrıya `new Date()` koyuyor ve
       ekranda RENDER anı yazıyordu. Alpaca dalı ve önbellek dalı bu hatadan
       çoktan kurtarılmıştı; yedek yol arada kalmıştı ve tam da sağlayıcı
       düştüğünde, yani damganın en çok işe yaradığı anda yanlış saati
       basıyordu.

       Tercih sırası Alpaca dalıyla aynı: önce paketin EN YENİ işlem anı —
       veri o kadar taze. İşlem anı yoksa çekimlerin EN ESKİ `fetchedAt`i;
       Alpaca'daki gibi tek bir çekim yok, sembol başına ayrı `fetch` var ve
       her birinin önbellek yaşı bağımsız, yani sorulan soru "en geride
       kalan ne kadar geride". */
    let enYeniIslem: Date | null = null;
    let enEskiCekim: Date | null = null;
    for (const result of results) {
      if (!result.ok) continue;
      quotes[result.data.symbol] = result.data;
      const islem = result.data.tradedAt;
      if (islem && (!enYeniIslem || islem > enYeniIslem)) enYeniIslem = islem;
      if (!enEskiCekim || result.fetchedAt < enEskiCekim) {
        enEskiCekim = result.fetchedAt;
      }
    }
    if (Object.keys(quotes).length > 0) {
      /* TAZELİK KARARI ALPACA DALIYLA AYNI KURALDAN GEÇİYOR — gerekçesi
         orada. Yedek yol da Next'in veri önbelleğini kullanıyor, yani aynı
         biçimde bir önceki seansın paketini "canlı" diye döndürebilir.
         Önbelleksiz tekrar burada YOK: yol sembol başına ayrı istek atıyor ve
         yalnızca sekiz sembole kadar deneniyor, yani kazancı küçük, bedeli
         (sekiz ek istek, 60 istek/dk sınırı) büyük. İddia yine de
         düzeltiliyor: eski paket kendini eski ilan ediyor.

         KAPALI PİYASA DALI `true` DİYORDU (20 Ekim). Alpaca dalı 3 Ekim'de
         alt sınırını aldı (`packCurrent` → `closedResponseCurrent`), yedek
         yol almamıştı: cumartesi Alpaca düşükken seyrek açılan bir sembolün
         cuma sabahından kalma Finnhub kaydı stale-while-revalidate ile bir
         kez daha geliyor, perşembenin kapanışı güncel diye basılıp
         önbelleğe `updated_at = now` ile yazılıyordu. Ölçü en ESKİ çekim:
         sembol başına ayrı `fetch` var, en geride kalan karar verir. */
      const damga = enYeniIslem ?? enEskiCekim ?? undefined;
      const guncel = expectsSessionData(status)
        ? isSessionTrade(enYeniIslem, status)
        : closedResponseCurrent(enEskiCekim ?? new Date(0), status, new Date());
      if (guncel) await persistLater(() => persistQuotes(Object.values(quotes), "finnhub"));
      return ok(quotes, "finnhub", { fetchedAt: damga, stale: !guncel });
    }
  }

  // Son çare: en son bilinen değer, "güncel değil" damgasıyla.
  const cached = await quotesFromCache(unique);
  if (Object.keys(cached.quotes).length > 0) {
    return ok(cached.quotes, "cache", {
      stale: true,
      fetchedAt: cached.oldest ?? undefined,
    });
  }

  return primary;
}

/* React `cache()` argümanları KİMLİĞE göre eşliyor: her çağıran kendi
   dizisini yazdığı için `["NVDA"]` hiçbir zaman aynı dizi olmuyordu ve
   önbellek hiç tutmuyordu. Anahtar bu yüzden sıralı ve birleştirilmiş bir
   dize. `status` ise `getStatus()`ten geliyor ve o da `cache()`li, yani
   istek boyunca aynı nesne referansı. */
const quotesForKey = cache(async function quotesForKey(
  key: string,
  status: MarketStatus,
): Promise<ProviderResult<Record<string, Quote>>> {
  return fetchQuotes(key ? key.split(",") : [], status);
});

export async function getQuotes(
  symbolList: string[],
  status: MarketStatus,
): Promise<ProviderResult<Record<string, Quote>>> {
  const unique = [...new Set(symbolList)].sort();
  return quotesForKey(unique.join(","), status);
}

/**
 * SÜRE SINIRLI KOTASYON — yalnız EKRAN için (31 Ekim).
 *
 * Şirketler tablosu canlıda soğuk açılışta 5–8 sn bekliyordu (ölçüldü):
 * kotasyon zinciri (önbellek → tazelik denetimi → önbelleksiz tekrar →
 * gerçek zamanlı katman) ardışık ve yüz sembolün üzerinde. Sınır dolarsa
 * ekran son bilinen değeri "güncel değil" damgasıyla basar (CLAUDE.md
 * Veri dürüstlüğü 5: ekran bayat veriyi künyesiyle gösterebilir); canlı
 * istek ARKADA sürer ve önbelleği doldurur — bir sonraki açılış sıcak.
 * YAZMA katmanı bunu KULLANMAZ (o `getLiveQuotes`).
 */
export async function getQuotesWithin(
  symbolList: string[],
  status: MarketStatus,
  budgetMs: number,
): Promise<ProviderResult<Record<string, Quote>>> {
  return displayQuotesForKey([...new Set(symbolList)].sort().join(","), status, budgetMs);
}

/* Aynı ekranın şeridi, grafiği ve fiyatı hem ana isteği hem de
   gecikirse yapılan yedek okumayı paylaşır. Az sayıda kalmış eski
   satırla yeni bir listeyi boşaltma. Kısmi paketler yalnız geniş
   gruplarda ve en az %90 kapsamada kullanılır. Kaynağın eski olduğunu
   gizleme ve eksik zaman damgasını bugünün tarihiyle tamamlama. */
const displayQuotesForKey = cache(async function displayQuotesForKey(
  key: string,
  status: MarketStatus,
  budgetMs: number,
): Promise<ProviderResult<Record<string, Quote>>> {
  const symbols = key ? key.split(",") : [];
  const live = quotesForKey(key, status);
  if (!symbols.length) return live;
  return withScreenBackup(live, budgetMs, async () => {
    const cached = await quotesFromCache(symbols);
    // Bu yalnızca erken dönüş. Önceki seans işlemine erken öncelik
    // verilmez. Sağlayıcı gerçekten düşerse son bilinen yol yine açık.
    const current = Object.fromEntries(Object.entries(cached.quotes)
      .filter(([, quote]) => isSessionTrade(quote.tradedAt, status)));
    if (!cached.oldest || !Number.isFinite(cached.oldest.getTime()) || cached.oldest.getTime() > Date.now() ||
        Object.keys(current).length < Math.ceil(symbols.length * .9)) return null;
    return ok(current, "cache", { stale: true, fetchedAt: cached.oldest });
  });
});

/** Yalnız okuma. Alarm, analiz ve yazma yollarına süreli yedek girmez. */
export function getDisplayQuotes(symbols: string[], status: MarketStatus) {
  return getQuotesWithin(symbols, status, 1200);
}

/**
 * O ANIN KOTASYONU — hiçbir önbellekten geçmeden (11 Ekim).
 *
 * Claude analizi kalıcı bir belge yazıyor ve fiyat metne geçiyor (CLAUDE.md
 * → Veri dürüstlüğü 4: YAZMA katmanı bayat veri kullanmaz). `getQuotes`
 * ekran içindir: 15 saniyelik paylaşımlı önbellek ve istek içi `cache()`
 * ondan geçen her şeyi birkaç saniye geriden verebiliyor; seans açıkken
 * rapor "şu anki fiyata göre" yazılıyorsa o birkaç saniye bile gereksiz.
 * Burada anlık görüntü de gerçek zamanlı IEX katmanı da önbelleksiz
 * soruluyor. Seans dışında (ön/akşam seansı ya da kapalı) aynı yol son işlemi
 * verir. İstek içi önbellek yok: her çağrı sağlayıcıya gider — yalnız
 * rapor üretimi gibi seyrek yazma yolları için.
 */
export async function getLiveQuotes(
  symbolList: string[],
  status: MarketStatus,
): Promise<ProviderResult<Record<string, Quote>>> {
  return fetchQuotes([...new Set(symbolList)], status, { fresh: true });
}

/**
 * ISITMA — zamanlanmış işin tek girişi (`/api/cron/fiyatlar`; gerekçe
 * lib/quote-warm.ts). Önbelleksiz sorar, belleği doldurur ve güncel paketi
 * bekleme süresine takılmadan, çekim anıyla veritabanına yazar.
 */
export async function warmQuotes(
  symbolList: string[],
  status: MarketStatus,
): Promise<ProviderResult<Record<string, Quote>>> {
  return fetchQuotesCore([...new Set(symbolList)], status, { fresh: true, warm: true });
}

/**
 * Haftalık (5 işlem günü) yüzde değişim — toplu.
 *
 * Şirketler dizininde günlük değişimin yanında duruyor: tek bir günün
 * hareketi çoğu zaman gürültü, hafta ise yönü gösteriyor. Günlük barlardan
 * hesaplandığı için gün içi fiyattan bağımsız ve uzun TTL ile önbellekli;
 * seans içinde saat başı tazelenmesi yeterli.
 *
 * Sağlayıcı düşerse boş sözlük döner ve kolon "—" gösterir; sayfanın geri
 * kalanı etkilenmez.
 */
export async function getWeeklyChanges(
  symbolList: string[],
  status: MarketStatus,
): Promise<Record<string, number>> {
  /* Taban 900 saniye ama SINIRI AŞMADAN: `Math.max` doğrudan yazıldığında
     seans sınırına kırpılmış ömrü geri büyütüyor ve kayıt yeniden iki
     seansa birden ait olabiliyordu (bkz. `boundedTtl`). */
  const ttl = boundedTtl(Math.max(candleTtlSeconds("1M", status), 900), status);
  const result = await alpaca.getPeriodChanges(symbolList, 5, ttl);
  return result.ok ? result.data : {};
}

/** Sıralama haftaya bağlıysa tüm veriyi bekle. Diğer sıralamalarda
 * ikincil bir sütun 8 sn boyunca hazır fiyat listesini tutmasın. */
export function getTableWeek(symbols: string[], status: MarketStatus, required: boolean) {
  const weekly = getWeeklyChanges(symbols, status);
  return required ? weekly : withScreenBackup<Record<string, number>>(weekly, 2000, async () => ({}));
}

export async function getQuote(
  symbol: string,
  status: MarketStatus,
): Promise<ProviderResult<Quote>> {
  return singleQuote(symbol, await getQuotes([symbol], status));
}

export async function getDisplayQuote(symbol: string, status: MarketStatus) {
  return singleQuote(symbol, await getDisplayQuotes([symbol], status));
}

function singleQuote(symbol: string, result: ProviderResult<Record<string, Quote>>): ProviderResult<Quote> {
  if (!result.ok) return result;

  const quote = result.data[symbol];
  if (!quote) {
    return fail("alpaca", "not-found", `${symbol} için fiyat bulunamadı`);
  }
  return ok(quote, result.source, {
    stale: result.stale,
    fetchedAt: result.fetchedAt,
  });
}

/* --------------------------------------------------------------------------
   Grafik barları
   -------------------------------------------------------------------------- */

/**
 * En son yazılan bar dizisinin imzası — "sembol:aralık" → "adet:son bar saati".
 *
 * DEĞİŞMEYEN GRAFİK YENİDEN YAZILMIYOR. Kotasyonlardaki sorunun aynısı, daha
 * pahalı hâli: Alpaca yanıtı Next'in veri önbelleğinden geldiğinde de bu
 * fonksiyon çalışıyor ve yüzlerce noktalı jsonb dizisi Neon'a yeniden
 * gönderiliyordu — hisse sayfasını açan HER okuyucu için, üstelik barlar
 * günlük grafikte 12 saat, gün içi grafikte seans kapalıyken saatlerce hiç
 * değişmezken.
 *
 * İmza ucuz: dizinin uzunluğu ve son barın zamanı. Yeni bir bar geldiğinde
 * ikisinden biri mutlaka değişiyor, yani gerçek güncelleme hiç kaçmıyor.
 */
const sonBarImzasi = new Map<string, string>();

function barImzasi(bars: Bar[]): string {
  return `${bars.length}:${bars.length > 0 ? bars[bars.length - 1]!.time : 0}`;
}

/* `fetchedAt` SAĞLAYICININ YANIT ANI (20 Ekim), yazma anı değil. Satırın
   damgası `new Date()` idi: önbellekten gelmiş bir seri "az önce çekildi"
   diye yazılıyor, yedek yolun yaş kontrolü (`cachedBarsUsable`) ve künyesi
   ("önbellek · <saat>") verinin değil yazmanın saatini okuyordu —
   kotasyonda `quotesFromCache` başındaki hatanın bardaki eşi. Seansa ait
   olmayan yanıt hiç yazılmıyor; kural çağıranlarda. */
async function persistBars(
  symbol: string,
  range: ChartRange,
  bars: Bar[],
  fetchedAt: Date,
): Promise<void> {
  const anahtar = `${symbol}:${range}`;
  const imza = barImzasi(bars);
  if (sonBarImzasi.get(anahtar) === imza) return;
  try {
    await db
      .insert(candlesCache)
      .values({ symbol, timeframe: range, bars, fetchedAt })
      .onConflictDoUpdate({
        target: [candlesCache.symbol, candlesCache.timeframe],
        set: { bars, fetchedAt },
        setWhere: sql`${candlesCache.fetchedAt} <= excluded.fetched_at`,
      });
    sonBarImzasi.set(anahtar, imza);
  } catch {
    // yoksay
  }
}

/** Çoklu bar yazması — tek upsert. */
async function persistBarsMulti(
  range: ChartRange,
  bySymbol: Record<string, Bar[]>,
  fetchedAt: Date,
): Promise<void> {
  const entries = Object.entries(bySymbol).filter(
    ([symbol, bars]) => sonBarImzasi.get(`${symbol}:${range}`) !== barImzasi(bars),
  );
  if (entries.length === 0) return;
  try {
    await db
      .insert(candlesCache)
      .values(
        entries.map(([symbol, bars]) => ({
          symbol,
          timeframe: range,
          bars,
          fetchedAt,
        })),
      )
      .onConflictDoUpdate({
        target: [candlesCache.symbol, candlesCache.timeframe],
        set: {
          bars: sql`excluded.bars`,
          fetchedAt: sql`excluded.fetched_at`,
        },
        setWhere: sql`${candlesCache.fetchedAt} <= excluded.fetched_at`,
      });
    for (const [symbol, bars] of entries) {
      sonBarImzasi.set(`${symbol}:${range}`, barImzasi(bars));
    }
  } catch {
    // yoksay
  }
}

/**
 * Birden çok sembolün grafik barları.
 *
 * `getChartBars` tek sembolle çalışıyor ve çağıranlar döngüde çağırıyordu:
 * giriş yapmış bir kullanıcının ana sayfası tek çizimde 12 Alpaca isteği +
 * 12 Neon yazması üretiyordu. Sağlayıcı çoklu sembolü zaten destekliyor,
 * yazma da tek upsert'e sığıyor.
 *
 * Sağlayıcı düşerse önbellekteki son barlara düşülür — tek sembollük
 * yoldaki davranışın aynısı, tek sorguda.
 *
 * YEDEK YOL SESSİZ: dönüş tipi yalnızca barlar, yani çağıran bir serinin
 * sağlayıcıdan mı yoksa aylar öncesinden kalmış bir satırdan mı geldiğini
 * ANLAYAMIYOR. Tek sembollük yol bunu `stale` bayrağıyla söylüyor ve ekranda
 * damga çıkıyor; burada öyle bir kanal yok. İki koruma eklendi:
 *
 *   · Satırın yaşı sınırlı. Süresiz bir yedek "son bilinen grafik" değil,
 *     bir enkaz: bir aylık bir satır bugünün grafiği diye çizilirdi. Beş gün,
 *     `alpaca.ts`teki ölü sembol eşiğiyle aynı gerekçe — uzun hafta sonu ve
 *     tatil birleşince dört günü buluyor.
 *   · `allowCache: false` yedeği tamamen kapatıyor. Ekrana çizen çağıranlar
 *     için eski bir seri hiç seriden iyidir; VERİTABANINA YAZAN çağıran için
 *     değil. Teknik analiz fotoğrafı bu yüzden kapalı istiyor (gerekçesi
 *     `getTechnicalSnapshots`te, bayat kotasyon kuralının aynısı).
 */
const BARS_CACHE_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;

/**
 * Gün içi aralıklar — bir SEANSIN şeklini çiziyorlar, bir dönemin değil.
 *
 * "1D" tek işlem gününün beş dakikalık barları, "1W" beş günün yarım saatlik
 * barları; ikisinin de son barı içinde bulunduğumuz seansa ait olmalı.
 */
const INTRADAY_RANGES = new Set<ChartRange>(["1D", "1W"]);

/**
 * Önbellekten gelen bar dizisi EKRANIN ANLATTIĞI SEANSI mı çiziyor?
 *
 * Yaş sınırı tek başına yetmiyordu ve eksiği gün içi aralıklarda görünüyor:
 * beş günlük tavan, DÜNKÜ seansın 1G serisini geçerli sayıyor. Ana sayfanın
 * endeks kartlarında bu şöyle çıkıyor — yüzdenin altındaki kıvılcım çizgisi
 * bugünün yüzdesiyle dünün seans şeklini yan yana koyuyor. Aynı hata
 * kotasyon tarafında bir kez bulundu (gerekçesi `MarketStatus.sessionDate`
 * üzerinde); bar tarafında da aynı kural geçerli.
 *
 * Dönemsel aralıklarda (1A ve üstü) kural yaş sınırı olarak kalıyor: oradaki
 * seri zaten günlük/haftalık barlardan kuruluyor ve son barın bugün olması
 * beklenmiyor — seans açıkken günün barı henüz kapanmamış olabilir.
 */
function cachedBarsUsable(
  range: ChartRange,
  bars: Bar[],
  fetchedAt: Date | null,
  status: MarketStatus,
  now: Date = new Date(),
): boolean {
  if (!Array.isArray(bars) || bars.length === 0) return false;
  if (!fetchedAt || !Number.isFinite(fetchedAt.getTime()) || fetchedAt > now ||
    fetchedAt.getTime() < now.getTime() - BARS_CACHE_MAX_AGE_MS) {
    return false;
  }
  // Eski önbellek, sağlayıcı doğrulaması eklenmeden önce yazılmış olabilir.
  if (bars.some(bar => !bar || !positiveNumber(bar.time) || bar.time * 1000 > now.getTime() ||
    !positiveNumber(bar.open) || !positiveNumber(bar.close) || !positiveNumber(bar.high) || !positiveNumber(bar.low))) return false;
  if (!INTRADAY_RANGES.has(range)) return true;
  const last = bars[bars.length - 1];
  return etParts(new Date(last.time * 1000)).dateStr === status.sessionDate;
}

export async function getChartBarsMulti(
  symbolList: string[],
  range: ChartRange,
  status: MarketStatus,
  options: { allowCache?: boolean; fresh?: boolean } = {},
): Promise<Record<string, Bar[]>> {
  const unique = [...new Set(symbolList)];
  if (unique.length === 0) return {};

  const ttl = candleTtlSeconds(range, status);
  const primary = await alpaca.getBarsMulti(unique, range, ttl, { fresh: options.fresh });
  const out: Record<string, Bar[]> = primary.ok ? { ...primary.data } : {};
  let fetchedAt = primary.ok ? primary.fetchedAt : null;
  /* Önbelleğe YAZILABİLECEK seriler — yalnızca güncel bir yanıttan gelenler
     (20 Ekim). Yazılan `primary.data` idi: önbellekten eski gelip taze
     tekrarla DEĞİŞTİRİLMİŞ seri `candles_cache`e yine yazılıyor, tekrar da
     düştüyse eski seri `fetched_at = now` ile kalıcılaşıyordu. Kotasyondaki
     kuralın aynısı (`fetchQuotes` → "SEANSA AİT OLMAYAN PAKET ÖNBELLEĞE
     YAZILMIYOR"): eski yanıtı yazmak yeni bilgi katmadan satırın yaşını
     sıfırlamak, sonraki bir sağlayıcı kesintisinde de o seriyi bugünün
     grafiği diye çizdirmek olurdu. */
  let guncel: Record<string, Bar[]> = {};

  /* Tek sembollük yolla aynı tazelik kuralı (`barsCurrent`): önbellekten
     eski gelen semboller bir kez önbelleksiz, yalnızca onlar. */
  if (primary.ok) {
    /* Yanıt yaşı paketin tamamı için tek ölçü; eskiyse bütün semboller bir
       kez önbelleksiz. */
    const stale = barsCurrent(primary.fetchedAt, status, ttl) ? [] : unique.filter((symbol) => out[symbol]);
    if (stale.length === 0) guncel = primary.data;
    else {
      const retry = await alpaca.getBarsMulti(stale, range, ttl, { fresh: true });
      if (retry.ok && barsCurrent(retry.fetchedAt, status, ttl)) { Object.assign(out, retry.data); fetchedAt = retry.fetchedAt; guncel = retry.data; }
      else if (options.allowCache === false) for (const symbol of stale) delete out[symbol];
    }
  }

  // Ücretli/yazılan rapor, tarihî serinin eksik son seansını yeni gibi yorumlamaz.
  if (options.allowCache === false) {
    for (const symbol of unique) {
      if (out[symbol] && !cachedBarsUsable(range, out[symbol], fetchedAt, status)) delete out[symbol];
    }
  }

  /* `out` yazılıyor, yalnızca güncel yanıttan gelen sembolleri: `allowCache:
     false` süzgecinden geçmiş hâli de bu, yedek satırlar ise henüz eklenmedi. */
  const yazilacak = Object.fromEntries(Object.entries(out).filter(([symbol]) => symbol in guncel));
  if (fetchedAt && Object.keys(yazilacak).length > 0) {
    const at = fetchedAt;
    await persistLater(() => persistBarsMulti(range, yazilacak, at));
  }

  const missing = unique.filter((symbol) => !out[symbol]);
  if (missing.length === 0 || options.allowCache === false) return out;

  return { ...out, ...await readCachedBars(missing, range, status) };
}

/** Maliyetle kıyaslanan seri (`PAID_ADJUSTMENT`). Düşerse boş döner: ayrılmaya
 * göre düzeltilmiş ortak seri maliyetin yanında yanlış getiri çizerdi. */
export async function getPaidBars(symbolList: string[], range: ChartRange, status: MarketStatus): Promise<Record<string, Bar[]>> {
  const paid = await alpaca.getBarsMulti([...new Set(symbolList)], range, candleTtlSeconds(range, status), { adjustment: PAID_ADJUSTMENT });
  return paid.ok ? paid.data : {};
}

async function readCachedBars(
  missing: string[],
  range: ChartRange,
  status: MarketStatus,
  currentOnly = false,
): Promise<Record<string, Bar[]>> {
  const out: Record<string, Bar[]> = {};
  try {
    const rows = await db
      .select()
      .from(candlesCache)
      .where(
        and(
          inArray(candlesCache.symbol, missing),
          eq(candlesCache.timeframe, range),
        ),
      );
    for (const row of rows) {
      if (!row.bars) continue;
      if (currentOnly && !barsCurrent(row.fetchedAt, status, candleTtlSeconds(range, status))) continue;
      const cached = row.bars as Bar[];
      if (!cachedBarsUsable(range, cached, row.fetchedAt, status)) continue;
      out[row.symbol] = cached;
    }
  } catch {
    // yoksay
  }

  return out;
}

/* Küçük grafik gruplarında tek gecikme tüm kapağı bekletmesin.
   Bu yolda satır başına bayat damgası yok. Erken yedek için TÜM
   sembollerin aynı normal tazelik ve seans kontrolünden geçmesi şart.
   Yazma ve raporlama doğrudan getChartBarsMulti kullanır. */
const displayBarsForKey = cache(async (key: string, range: ChartRange, status: MarketStatus) => {
  const symbols = key ? key.split(",") : [];
  const primary = getChartBarsMulti(symbols, range, status);
  if (!symbols.length || symbols.length > 60) return primary;
  return withScreenBackup(primary, 1400, async () => {
    const cached = await readCachedBars(symbols, range, status, true);
    return symbols.every((symbol) => cached[symbol]?.length) ? cached : null;
  });
});

export function getDisplayBarsMulti(symbols: string[], range: ChartRange, status: MarketStatus) {
  return displayBarsForKey([...new Set(symbols)].sort().join(","), range, status);
}

/**
 * KAPALI PİYASADA YANIT GÜNCEL Mİ — fiyat paketi ve bar serisi için tek kural.
 *
 * Beslemeden seans verisi beklenmeyen anlarda (gece, hafta sonu, ön seansın
 * ilk çeyreği) doğru yanıt, anlatılan seansın verisi TAMAMLANDIKTAN sonra
 * çekilmiş olanı: `status.sessionEnd` (o günün kendi kapanışı + akşam
 * seansı + besleme gecikmesi; yarım günler dahil). Bu an henüz gelmediyse
 * (ön seansın ilk çeyreğinde bugünün sonu ileride) yanıtın bir saatten yeni
 * olması yetiyor — sınırı bekleyen her istek önbelleksiz gitmesin.
 *
 * Ölçü sağlayıcının `Date` başlığı (`responseDate`): önbellek isabetinde de
 * ilk çekimin anını taşıyor, yani stale-while-revalidate'in verdiği eski
 * kayıt burada yakalanıyor.
 */
function closedResponseCurrent(fetchedAt: Date, status: MarketStatus, now: Date): boolean {
  const floor = Math.min(status.sessionEnd.getTime(), now.getTime() - CLOSED_FLOOR_MS);
  return fetchedAt.getTime() >= floor;
}

/**
 * Bar serisi ŞU ANI anlatıyor mu? (3 Ekim) — kotasyondaki `packCurrent`in
 * barlardaki karşılığı.
 *
 * Hisse sayfası grafiği bazen saatler önceki seriyi çiziyordu: barlar
 * Next'in veri önbelleğinden `revalidate` ile geliyor ve süresi dolmuş kayıt
 * stale-while-revalidate ile bir kez DAHA veriliyor — günde birkaç kez açılan
 * bir sembolde o kayıt sabahtan kalma olabiliyor.
 *
 *  - Seans verisi bekleniyorsa (`expectsSessionData`): yanıt TTL + payından
 *    eski olamaz. Tek ölçü bu. Bir dönem gün içi aralıklarda ayrıca "son bar
 *    15 dakika + bar süresi kadar yeni olmalı" deniyordu; yanıt tazeyse seri
 *    zaten sağlayıcının verebildiği en yeni seri, ve az işlem gören bir
 *    sembolde (SHAZ: 79 kovanın 73'ünde işlem) son dakikalarda bar olmaması
 *    gerçek bir durum — kural onu her istekte önbelleksiz tekrara
 *    zorluyordu.
 *  - Beklenmiyorsa (gece, hafta sonu): `closedResponseCurrent`.
 *
 * Güncel değilse çağıran bir kez önbelleksiz tekrarlıyor. Dışa açık YALNIZCA
 * test için (tests/chart-freshness.test.ts).
 */
export function barsCurrent(
  fetchedAt: Date,
  status: MarketStatus,
  ttl: number,
  now: Date = new Date(),
): boolean {
  if (!expectsSessionData(status, now)) return closedResponseCurrent(fetchedAt, status, now);
  return now.getTime() - fetchedAt.getTime() <= (ttl + RESPONSE_AGE_SLACK_SECONDS) * 1000;
}

/**
 * SIP serisinin bittiği yerden sonrasını gerçek zamanlı IEX barlarıyla
 * tamamlar. Yalnızca SON SIP barından SONRAKİ barlar ekleniyor (aynı kova
 * iki kez çizilmiyor), gelecekte zaman damgası taşıyan bar atılıyor. 1G'de
 * sonuç yeniden son işlem gününe süzülüyor: ön seansın başında SIP serisi
 * hâlâ dünü taşırken IEX bugünün ilk barlarını verirse grafik yalnızca bugünü
 * çiziyor, iki günü yan yana değil.
 *
 * Dışa açık YALNIZCA test için.
 */
export function spliceRealtimeTail(
  sip: readonly Bar[],
  iex: readonly Bar[],
  range: ChartRange,
  now: Date = new Date(),
): { bars: Bar[]; added: number } {
  const lastSip = sip[sip.length - 1]?.time ?? 0;
  const nowSec = now.getTime() / 1000;
  const tail = iex.filter((bar) => bar.time > lastSip && bar.time <= nowSec);
  if (tail.length === 0) return { bars: [...sip], added: 0 };
  const merged = [...sip, ...tail];
  const bars =
    range === "1D" ? alpaca.onlyLastTradingDay(merged) : range === "1W" ? alpaca.withoutOvernight(merged) : merged;
  return { bars, added: tail.length };
}

/** Kuyruğun TTL'i: seans içinde 20 saniye — başlıktaki melez fiyatın ritmi. */
const TAIL_TTL_SECONDS = 20;

export async function getChartBars(
  symbol: string,
  range: ChartRange,
  status: MarketStatus,
): Promise<ProviderResult<Bar[]>> {
  const ttl = candleTtlSeconds(range, status);
  let primary = await alpaca.getBars(symbol, range, ttl);

  /* Önbellekten eski seri geldiyse bir kez önbelleksiz (gerekçe
     `barsCurrent`). */
  if (primary.ok && !barsCurrent(primary.fetchedAt, status, ttl)) {
    const retry = await alpaca.getBars(symbol, range, ttl, { fresh: true });
    /* Tekrar da düşerse eldeki seri gösteriliyor ama KENDİNİ ESKİ İLAN
       EDİYOR — kotasyondaki kuralın aynısı. */
    primary = retry.ok ? retry : { ...primary, stale: true };
  }

  if (primary.ok) {
    // Yanıttan sonra yazılır (`persistLater` — gerekçe `persistQuotes`
    // üzerinde). Kendini eski ilan etmiş seri YAZILMIYOR (20 Ekim): tekrar
    // düştüyse elimizde yalnız eski yanıt var ve onu yazmak satırın yaşını
    // sıfırlamak olurdu (`getChartBarsMulti` → `guncel`).
    // Önbelleğe YALNIZCA SIP serisi yazılıyor; gerçek zamanlı kuyruk her
    // istekte yeniden ekleniyor, saklanan seri tek kaynaklı kalıyor.
    if (!primary.stale) {
      const series = primary.data;
      const at = primary.fetchedAt;
      await persistLater(() => persistBars(symbol, range, series, at));
    }

    /* GERÇEK ZAMANLI KUYRUK — seans açıkken gün içi aralıklarda. Kuyruk
       alınamazsa SIP serisi tek başına çiziliyor (15 dakika geriden). */
    /* YALNIZCA ANA SEANSTA (3 Ekim). IEX 08:00'den önce ve 17:00 ET'den sonra
       işlem görmüyor; uzatılmış seansta kuyruk ya boş geliyordu ya da ince
       likiditenin fiyatını taşıyordu, boş geldiğinde de her istek
       önbelleksiz tekrara düşüyordu. Başlıktaki melez kotasyon da yalnızca
       ana seansta (`overlayRealtime`) — eğrinin ucu ile fiyat aynı kuralda. */
    if ((range === "1D" || range === "1W") && status.session === "regular") {
      const lastSip = primary.data[primary.data.length - 1]?.time ?? 0;
      let tail = await alpaca.getIexBarsSince(symbol, range, lastSip, TAIL_TTL_SECONDS);
      /* Kuyruğun kendisi de önbellekten eski gelebilir: YANITIN yaşı TTL +
         paydan büyükse bir kez önbelleksiz (`overlayRealtime`teki kuralın
         eşi). Ölçü son barın saati DEĞİL (20 Ekim): ücretsiz SIP serisi hep
         15 dakika geriden bittiği için "son bar 15 dakikadan eski" sınaması
         IEX'te seyrek işlem gören her sembolde — 1H'nin yarım saatlik
         kovalarında likit olanlarda da — her çizimi önbelleksiz tekrara
         zorluyordu; `barsCurrent`in bıraktığı hatanın aynısı. */
      if (tail.ok && Date.now() - tail.fetchedAt.getTime() > (TAIL_TTL_SECONDS + RESPONSE_AGE_SLACK_SECONDS) * 1000) {
        const retry = await alpaca.getIexBarsSince(symbol, range, lastSip, TAIL_TTL_SECONDS, { fresh: true });
        if (retry.ok) tail = retry;
      }
      if (tail.ok) {
        const spliced = spliceRealtimeTail(primary.data, tail.data, range);
        if (spliced.added > 0) {
          return ok(spliced.bars, "alpaca-mixed", { fetchedAt: new Date() });
        }
      }
    }
    return primary;
  }

  return (await readCachedChart(symbol, range, status)) ?? primary;
}

/* Hisse sayfasındaki yıllık grafik, hareketli ortalamalar ve teknik
   fotoğraf tek bir istek + en fazla tek bir yedek okuma paylaşır. */
export const getDisplayBars = cache(async function getDisplayBars(
  symbol: string,
  range: ChartRange,
  status: MarketStatus,
) {
  return withScreenBackup(getChartBars(symbol, range, status), 1400, () => readCachedChart(symbol, range, status));
});

async function readCachedChart(
  symbol: string,
  range: ChartRange,
  status: MarketStatus,
): Promise<ProviderResult<Bar[]> | null> {
  try {
    const [row] = await db
      .select()
      .from(candlesCache)
      .where(
        and(
          eq(candlesCache.symbol, symbol),
          eq(candlesCache.timeframe, range),
        ),
      )
      .limit(1);

    /* YAŞ SINIRI BU YOLDA YOKTU. Çoklu yol satırın yaşına bakıyordu, tek
       sembollük yol bakmıyordu: aylar öncesinden kalmış bir satır "1Y grafiği"
       diye çizilebiliyordu. Aynı kural, aynı yardımcı — gün içi aralıklarda
       seans günü, dönemsel aralıklarda beş günlük tavan. */
    const cached = row?.bars ? (row.bars as Bar[]) : null;
    if (cached && cachedBarsUsable(range, cached, row.fetchedAt, status)) {
      return ok(cached, "cache", {
        stale: true,
        fetchedAt: row.fetchedAt,
      });
    }
  } catch {
    // yoksay
  }

  return null;
}

/* --------------------------------------------------------------------------
   Şirket profili — Finnhub'dan gelir, symbols tablosunda kalıcılaşır
   -------------------------------------------------------------------------- */

/* İSTEK İÇİNDE TEKİL (15 Ekim taraması): hisse sayfasında dört ayrı panel
   (StockHeader, ProfileCard, MetricsCard, StockJsonLd) aynı profili soruyor;
   Finnhub fetch'i Next'in istek-içi memoization'ıyla teke inse de gövde dört
   kez koşup AYNI upsert'i dört ayrı Neon gidiş-dönüşü olarak atıyordu —
   kotasyonlarda ölçülüp düzeltilen desenin (yukarıda "tek satırlık aynı
   upsert dört kez") profildeki eşi. Anahtar tek string, kimlik sorunu yok. */
/**
 * En son yazılan profil yanıtının damgası — sembol → Finnhub `Date` (ms).
 *
 * DEĞİŞMEYEN PROFİL YENİDEN YAZILMIYOR (20 Ekim). `cache()` upsert'i istek
 * başına teke indirmişti ama HER hisse sayfası görüntülemesi yine bir
 * `symbols` upsert'ini bekliyordu — profil 24 saatlik veri önbelleğinden
 * birebir aynı gelirken. Kotasyondaki `lastPersisted` ve bardaki
 * `sonBarImzasi` ile aynı gerekçe. Damga sağlayıcının `Date` başlığı
 * (`responseDate`): önbellek isabetinde değişmiyor, yalnızca Finnhub gerçekten
 * yeniden sorulunca değişiyor. Yeni sembolün kendini onarması (hisse
 * sayfası) ve günlük nöbetin "en eski önce" dönüşü bozulmuyor: damga başına
 * ilk yanıt yine yazılıyor, atlanan yalnızca bu sürecin AYNI damgayla zaten
 * yazdığı — o yazma `updated_at`i çoktan ilerletti. Başlık yoksa `ok()`
 * damgayı `new Date()` koyuyor, yani yazma her seferinde yapılıyor.
 *
 * Yazma `persistLater`e taşınmadı: günlük nöbet profilleri tazeledikten
 * sonra aynı koşumda sektör ölçülerine geçiyor ve yeni sembolün sektörünü
 * o adımda okuyabilmeli; damga atlaması görüntülemedeki bedeli zaten
 * kaldırıyor.
 */
const lastProfileStamp = new Map<string, number>();

export const getCompanyProfile = cache(async function getCompanyProfile(
  symbol: string,
): Promise<ProviderResult<CompanyProfile>> {
  return loadCompanyProfile(canonicalSymbol(symbol), false);
});

/** Yazma yoluna ekran yedeğini döndürme: hem 429'u hem de eksik
 * profili saklıyor, cron yanlışlıkla bunları tazelenmiş sayıyordu. */
export function refreshCompanyProfile(symbol: string) {
  return loadCompanyProfile(canonicalSymbol(symbol), true);
}

async function loadCompanyProfile(symbol: string, cron: boolean): Promise<ProviderResult<CompanyProfile>> {
  const live = await finnhub.getProfile(symbol, cron);
  if (cron && !live.ok) return live;

  if (live.ok && !live.stale && currentProfileDate(live.fetchedAt)) {
    // Eksik birimi olan yanıt ekranın adını sağlayabilir, ama eldeki
    // geçerli pay adedini silmesin veya eski kaydın tarihini ilerletmesin.
    if (!usableProfile(live.data)) {
      return cron ? fail("finnhub", "empty", "Profil birimi veya değeri eksik") : live;
    }
    const profile = live.data;
    const stamp = live.fetchedAt.getTime();
    if (lastProfileStamp.get(profile.symbol) !== stamp) {
      try {
        const saved = await db
          .insert(symbolsTable)
          .values({
            symbol: profile.symbol,
            name: profile.name,
            exchange: profile.exchange,
            industry: profile.industry,
            logoUrl: profile.logoUrl,
            country: profile.country,
            currency: profile.currency,
            marketCap: profile.marketCap,
            shareOutstanding: profile.shareOutstanding,
            ipoDate: profile.ipoDate,
            weburl: profile.weburl,
            updatedAt: live.fetchedAt,
          })
          .onConflictDoUpdate({
            target: symbolsTable.symbol,
            set: {
              name: profile.name,
              exchange: sql`coalesce(${profile.exchange}, ${symbolsTable.exchange})`,
              industry: profile.industry,
              logoUrl: profile.logoUrl,
              // Seed satırındaki varsayılan USD, KRW/TWD profilini
              // dolara çeviremez. Birimler ve miktarlar tek yazımdır.
              country: profile.country,
              currency: profile.currency,
              marketCap: profile.marketCap,
              shareOutstanding: profile.shareOutstanding,
              /* Tohumla gelen satırda tarih boş kalıyordu (SPCX): temettü
                 geçmişi halka arzdan önceki kayıtları buna göre eliyor. */
              ipoDate: sql`coalesce(${profile.ipoDate}::date, ${symbolsTable.ipoDate})`,
              weburl: profile.weburl,
              updatedAt: live.fetchedAt,
            },
            setWhere: sql`${symbolsTable.updatedAt} <= excluded.updated_at or
              (${symbolsTable.country} is null and excluded.country is not null)`,
          })
          .returning({ symbol: symbolsTable.symbol });
        if (!saved.length && cron) return fail("finnhub", "upstream-error", "Profil daha eski");
        // Yalnız başarılı yazmadan sonra: düşen yazma bir sonrakinde denenir.
        lastProfileStamp.set(profile.symbol, stamp);
      } catch {
        if (cron) return fail("finnhub", "upstream-error", "Profil kaydedilemedi");
      }
    }
    /* Veritabanına KAYNAK adresi yazılıyor (indirme betiği onu okuyor),
       ekrana dönen ise yerel dosya. İkisi ayrı: biri kaynak kaydı, öteki
       sunum. Gerekçe `lib/logos.ts`'te. */
    return ok(
      { ...live.data, logoUrl: logoSrc(live.data.symbol, live.data.logoUrl) },
      live.source,
      { fetchedAt: live.fetchedAt, stale: live.stale },
    );
  }

  if (cron) return fail("finnhub", "empty", "Güncel profil bulunamadı");
  try {
    const [row] = await db
      .select()
      .from(symbolsTable)
      .where(eq(symbolsTable.symbol, symbol))
      .limit(1);

    if (row) {
      return ok(
        {
          symbol: row.symbol,
          name: row.name,
          exchange: row.exchange,
          industry: row.industry,
          logoUrl: logoSrc(row.symbol, row.logoUrl),
          country: row.country,
          currency: row.currency,
          // Yabancı satırda çeviri öncesi yazılmış değer yerel paradır.
          marketCap: currentProfileDate(row.updatedAt) && (row.country === "US" || foreignCapInUsd(row.updatedAt))
            ? positiveNumber(row.marketCap) : null,
          shareOutstanding: currentProfileDate(row.updatedAt) ? positiveNumber(row.shareOutstanding) : null,
          ipoDate: row.ipoDate,
          weburl: row.weburl,
        },
        "cache",
        { stale: true, fetchedAt: row.updatedAt },
      );
    }
  } catch {
    // yoksay
  }

  return live.ok ? fail("finnhub", "empty", `${symbol} için güncel profil bulunamadı`) : live;
}
