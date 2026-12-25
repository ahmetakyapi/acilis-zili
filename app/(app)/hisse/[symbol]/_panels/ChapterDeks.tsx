import { getKeyMetrics } from "@/lib/stock-metrics";
import type { Dictionary, Locale } from "@/lib/i18n";
import { getStatus } from "@/lib/data";
import { getDisplayQuote } from "@/lib/providers";
import { peerSpread } from "@/lib/peer-spread";
import { isSessionTrade } from "@/lib/market-hours";
import { readerDayOffset } from "@/lib/session-clock";
import { bandFiyatiKapsiyorMu, formatPercentPlain, peRatioOf } from "@/lib/utils";
import { sectorPeerValues } from "./peer-spreads";

/**
 * Bölüm başlıklarının VERİ satırı (10 Kasım 2026, görsel kalite turu).
 *
 * "Değerleme", "Bilançolar" ve "Gündem" yalın birer kelimeydi: 30 puntoluk
 * başlık, altında doğrudan paneller. `ChapterHeading`in `dek` yuvası tam
 * bunun için var ve kuralı orada yazılı: genel bir tanıtım cümlesi değil,
 * o şirketin o bölümdeki TEK satırlık verisi. Okur başlığa bakınca bölümün
 * içinde ne bulacağını sayıyla görüyor.
 *
 * YENİ İSTEK YOK. Bilançolar ve Gündem satırları sayfa kabuğunun zaten
 * okuduğu değerlerden (takvim, yatırımcılar, mercek) kuruluyor ve senkron.
 * Değerleme satırı Temel Göstergeler'in çağrılarını (istek içi ve altı
 * saat önbellekli) paylaşıyor ve akışla geliyor; yedeği aynı yükseklikte
 * görünmez bir satır, yani geldiğinde hiçbir şey kaymıyor. Veri yoksa satır
 * boş kalıyor (yüksekliği korunarak) — uydurma cümle basılmıyor.
 */
/* 13 Aralık. Önceki yedek tek bir boşlukla her koşulda satır
   ayırıyordu. Sonuç yoksa DOM boş, varsa geniş ekranda başlıkla
   aynı satırda. Böylece başlıktan ilk göstergeye tek aralık kalır. */

/**
 * "F/K Sektör Medyanının %28 Üstünde" — değerleme bölümünün tek satırı.
 *
 * DEĞİŞTİ (29 Kasım 2026, Görsel Tur 7; sahibinin sözü: "tekrarları da
 * azaltalım"). Satır "Al Yönünde %61 · 49 Analist" idi ve aynı pay bölümün
 * içinde üç kez daha basılıyordu: Analist Görüşleri halkasının ortasında,
 * Analist Görüşleri Nasıl Değişti'nin cümlesinde ("%69 → %61") ve son ay
 * satırında. 10 Kasım kararı (başlığın altında o bölümün TEK satırlık
 * verisi) korunuyor; veri artık bölümün başka hiçbir yerde yazmayan
 * sonucu: F/K'nın sektör medyanına UZAKLIĞI. Kart medyanı ve yüzdelik
 * konumu çiziyor, farkın kendisini yazmıyor. Kaynak Temel Göstergeler'in
 * aynı çağrıları (kotasyon, metrik, sektör komşuları; istek içi önbellekli,
 * yeni tur yok) ve aynı koşullar: F/K canlı fiyattan, yalnız dolar
 * cinsinde ve ölçüler hisseye aitse (`bandFiyatiKapsiyorMu`). Sektör verisi
 * yoksa (endeks dışı) satır boş kalır, yüksekliği korunur.
 */
export async function ValuationDek({ symbol, locale, t }: { symbol: string; locale: Locale; t: Dictionary }) {
  const status = await getStatus();
  const [metrics, quote, peers] = await Promise.all([
    getKeyMetrics(symbol),
    getDisplayQuote(symbol, status),
    sectorPeerValues(symbol, status),
  ]);
  const currency = metrics.ok ? metrics.data.currency : null;
  const price = quote.ok && !quote.stale && isSessionTrade(quote.data.tradedAt, status) ? quote.data.price : null;
  const m = metrics.ok ? metrics.data : null;
  if (!m || !peers || currency !== "USD" || !bandFiyatiKapsiyorMu(price, m.low52, m.high52)) {
    return null;
  }
  const pe = peRatioOf(price, m.eps);
  const spread = pe !== null ? peerSpread(pe, peers.values.pe) : null;
  if (pe === null || !spread || !(spread.median > 0)) return null;
  const diff = ((pe - spread.median) / spread.median) * 100;
  const v = t.stockVisuals;
  const line =
    Math.round(Math.abs(diff)) === 0
      ? v.dekValuationEqual
      : (diff > 0 ? v.dekValuationAbove : v.dekValuationBelow).replace("{p}", formatPercentPlain(Math.abs(diff), locale, 0));
  return <span className="numeral">{line}</span>;
}

/**
 * "Sonraki Rapora 50 Gün" — kabuğun takvim okumasından.
 *
 * DEĞİŞTİ (29 Kasım 2026, Görsel Tur 7). Satır "Sonraki Rapor 17 Şubat
 * Çarşamba · Kapanış Sonrası" idi; hemen altındaki Yaklaşan Bilanço kartı
 * aynı tarihi ve saati büyük puntoyla, Şirket Özeti de üçüncü kez
 * yazıyordu. Satır artık tarihin kendisini değil UZAKLIĞINI söylüyor (kart
 * söylemiyor): bölümün tek satırlık verisi (10 Kasım kararı) korunuyor,
 * tarih bir kez kartta. Gün farkı okurun gününden
 * (`readerDayOffset`): 00:25 TR'de burada "Bugün", bilanço sayfasında "Dün" yazıyordu.
 */
export function earningsDek(
  next: { date: string; hour: string | null } | null,
  locale: Locale,
  t: Dictionary,
): string | undefined {
  if (!next) return undefined;
  const days = readerDayOffset(next.date, null, locale);
  const v = t.stockVisuals;
  if (days < 0) return undefined;
  if (days === 0) return v.dekEarningsToday;
  if (days === 1) return v.dekEarningsTomorrow;
  return v.dekEarningsIn.replace("{n}", String(days));
}

/** "6 Ünlü Yatırımcının Portföyünde · 3 Mercek Yazısı" — kabuğun okumalarından. */
/* YAZI SAYISI YALNIZ KESİNSE (29 Kasım 2026, Görsel Tur 7). Kabuk mercek
   satırlarını `limit` ile (3) okuyor; sayı tavana değdiğinde gerçek toplam
   bilinmiyor ve satır "3 Mercek Yazısı" derken aynı bölümün Mercek başlığı
   "9 Yazı" yazıyordu (canlı AAPL). Tavandaysa parça basılmaz; toplam
   bölümün kendi başlığında. */
export function contextDek(holders: number, stories: number, storyLimit: number, t: Dictionary): string | undefined {
  const parts = [
    holders > 0 ? t.stockVisuals.dekHolders.replace("{n}", String(holders)) : null,
    stories > 0 && stories < storyLimit ? t.stockVisuals.dekStories.replace("{n}", String(stories)) : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : undefined;
}
