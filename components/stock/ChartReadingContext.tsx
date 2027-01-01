"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ChangePill, DataStamp, type DataStampLabels } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import { TickingFigure } from "@/components/ui/TickingFigure";
import { cn, directionOf, formatChange, formatPrice, sharePriceDigits } from "@/lib/utils";
import { AfterHoursLine } from "@/components/stock/AfterHoursLine";
import { quoteBasis, type MarketStatus } from "@/lib/market-hours";
import type { Locale } from "@/lib/i18n/config";
import styles from "./ChartReading.module.css";

/**
 * HİSSE SAYFASININ GRAFİĞİ — başlık hep canlı fiyatı, okuma grafiğin içinde.
 *
 * TARİHÇE. İmleç grafikte gezerken okuma önce grafiğin ÜSTÜNDEKİ 60 (telefonda
 * 72) piksellik ayrı bir satıra 32 puntoyla basılıyordu: aynı panelde iki
 * büyük fiyat vardı ve o satır imleç yokken de yerini tutuyordu. Sonra
 * (24 Eylül) okuma başlığın kendisine yazıldı — 48 puntoluk fiyat barın
 * kapanışına dönüşüyor, künye "{an} · Bar Kapanışı" diyordu. Bu da ikinci bir
 * sorun doğurdu (sahibinin geri bildirimi, aynı gün): "şu an kaç" sorusunun
 * cevabı imleç grafikten çıkana kadar ekrandan siliniyordu; aynı yerde iki
 * anlamlı sayı dönüşümlü duruyordu.
 *
 * ŞİMDİ: başlık HİÇ değişmiyor. Okuma noktanın yanında küçük bir etiket
 * (PriceChart → `floatingReading`); grafiğin üstüne ikinci bir büyük fiyat
 * satırı da açılmıyor. Sağlayıcı yalnızca "bu grafik hisse sayfasında" bilgisini
 * taşıyor; bağlam yoksa (yazıların içindeki `::: grafik` bloğu) grafik okumayı
 * kendi satırında gösteriyor.
 *
 * SUNUCU DÜĞÜMLERİ ÇOCUK OLARAK. Sağlayıcı istemci ama sardığı panelin çoğu
 * (kimlik, profil, damga) sunucuda çiziliyor — CLAUDE.md "İstemci ile sunucu
 * sınırı".
 */

/** Grafiğin canlı yoklamasından gelen kotasyon (3 Ekim). */
type LiveQuote = {
  tradedAt: string | null;
  prevClose: number | null;
  price: number | null;
  low?: number | null;
  high?: number | null;
  change: number | null;
  changePct: number | null;
  after?: { price: number; changePct: number };
  source: string;
  fetchedAt: string;
};

type ReadingContext = { live: LiveQuote | null; setLive: (quote: LiveQuote) => void };

const Context = createContext<ReadingContext | null>(null);

/**
 * CANLI KOTASYON DA BURADAN (3 Ekim). Grafik seans içinde dakikada bir
 * tazeleniyor (PriceChart → canlı yoklama) ve başlık fiyatı sunucu
 * çiziminde kalsaydı ekranda iki farklı "şu an" dururdu: eğrinin ucu
 * 12:05'i, başlık 12:00'yi (CLAUDE.md, veri dürüstlüğü 3). Grafik yeni
 * kotasyonu buraya yazıyor, başlık buradan okuyor — fiyat, değişim ve damga
 * birlikte.
 */
export function ChartReadingProvider({ children }: { children: ReactNode }) {
  const [live, setLive] = useState<LiveQuote | null>(null);
  const value = useMemo(() => ({ live, setLive }), [live]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Grafik hisse sayfasının içinde mi (okuma yüzen etikette). */
export function useChartReading(): boolean {
  return useContext(Context) !== null;
}

/** Grafiğin canlı kotasyonu bağlama yazması için; bağlam yoksa no-op. */
export function usePublishLiveQuote(): (quote: LiveQuote) => void {
  return useContext(Context)?.setLive ?? noop;
}
const noop = () => {};

/** Başlığın tek künyesi: işlem anına göre çip ya da kısa söz. */
type ReadoutLabels = {
  pre: ReactNode;
  post: ReactNode;
  /** Zil çaldıktan sonra büyük fiyatın adı ("Kapanış"). */
  close: string;
  /** Seans sürerken değişimin penceresi ("Bugün"). */
  today: string;
};

/**
 * Başlığın fiyat satırı ve TEK künyesi — canlı hâl, sunucudan gelen değerlerle.
 * İmleç okuması buraya yazılmıyor (gerekçe dosyanın başında).
 *
 * ÜÇ BASAMAK (1 Ocak 2027, sahibinin sözü: "çok karışık duruyor, hiç premium
 * bir hissiyat yok"). Fiyat bloğu beş küçük satırdı: fiyat + yüzde + fark,
 * seans + önceki kapanış, veri damgası, 5 seans hapı, piyasa değeri + sektör,
 * durum cümlesi; grafik 390'da ancak y=538'de başlıyordu. Şimdi fiyat ile
 * yüzde, altında "fark · seans · tarih", varsa tek satır seans dışı işlem ve
 * hemen grafik. Önceki kapanış, haftalık değişim ve aralıklar grafiğin
 * altındaki ölçü ızgarasında (QuoteFacts.tsx), damga onun dibinde
 * (`ChartStamp`), piyasa değeri ile sektör Şirket Profili'nde: her sayı bir
 * kez. 10 Kasım "FİYAT BLOĞU, TEK OKUMA" ve 19 Aralık "KARŞILAMA KÜNYESİ"
 * düzenlerinin yerine geçer.
 */
export function HeaderReadout({
  price,
  change,
  changePct,
  locale,
  label,
  after,
  status,
  source,
  staleLabel,
  labels,
}: {
  price: number | null;
  change: number | null;
  changePct: number | null;
  locale: Locale;
  /** Sunucunun künyesi: seans çipi, "Kapanış · 31 Ara" ya da "Bugün". */
  label: ReactNode;
  /** Kapanış sonrası işlem; yüzdesi günün kapanışına göre. */
  after?: { price: number; changePct: number } | null;
  /** İlk güncel işlem gelince önceki güne ait fiyat tarihi kalmamalı. */
  status: MarketStatus;
  source: string;
  /** Kotasyon bayatsa uyarının metni. */
  staleLabel?: string;
  labels: ReadoutLabels;
}) {
  const live = useContext(Context)?.live ?? null;
  const serverPrice = formatPrice(price, locale, { currency: true, digits: sharePriceDigits(price) });
  const serverChange = formatChange(change, locale);
  if (live) {
    price = live.price;
    change = live.change;
    changePct = live.changePct;
    after = live.after;
    const basis = live.tradedAt ? quoteBasis({ tradedAt: new Date(live.tradedAt) }, status) : null;
    source = live.source;
    staleLabel = undefined;
    label = live.after ? labels.close : basis === "pre-market" ? labels.pre : basis === "after-hours" ? labels.post : labels.today;
  }
  const tone = directionOf(change);
  const formatted = formatPrice(price, locale, { currency: true, digits: sharePriceDigits(price) });
  return (
    <div className={styles.readout}>
      <div className={styles.line}>
        {/* FİYAT YUVARLANARAK GELİYOR (28 Eylül). Başlık fiyatı sayfanın ilk
            okunan sayısı ve ilk ekranda; `RollingFigure` onu sunucuda son
            hâliyle basıyor, yalnızca rakam şeritleri CSS'le yerine dönüyor
            (JS yok, genişlik sıçramıyor, ekran okuyucu düz sayıyı duyuyor).
            Değer yoksa tire düz metin kalır. */}
        <p className={cn("tote", styles.price)}>
          {price === null ? (
            formatted
          ) : live ? (
            /* CANLI GÜNCELLEMEDE yalnızca değişen rakamlar dönüyor (9 Ekim,
               gerekçe ui/TickingFigure). İlk değer sunucunun bastığı:
               grafiğin ilk yoklaması farklı bir fiyat getirirse o değişim
               de görünüyor. */
            <TickingFigure value={formatted} initial={serverPrice} decimal={locale === "tr" ? "," : "."} />
          ) : (
            <RollingFigure value={formatted} />
          )}
        </p>
        {/* Yüzde fiyattan sonraki ilk okuma, fiyatla aynı satırda. Seansını
            kanıtlayamayan yüzde hiç basılmaz (gece boyu boş "–" hapı yok). */}
        {changePct !== null && <ChangePill changePct={changePct} locale={locale} size="lg" />}
      </div>
      <p className={styles.sub}>
        {change !== null && (
          <span className={cn("numeral", styles.diff, tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-muted")}>
            {live ? (
              <TickingFigure value={formatChange(change, locale)} initial={serverChange} decimal={locale === "tr" ? "," : "."} />
            ) : (
              formatChange(change, locale)
            )}
          </span>
        )}
        {label && <span>{label}</span>}
        {/* DAMGADAN İKİ ŞEY FİYATIN YANINDA KALIR (1 Ocak 2027). Damga
            grafiğin altına indi; IEX'in gösterim koşulu atfı fiyatın yanında
            istiyor, bayat uyarısı da fiyat okunmadan görünmeli. */}
        {isIexPrice(source) && <span className={styles.attribution}>IEX Real-Time Price</span>}
        {staleLabel && <span className="text-brass-ink">{staleLabel}</span>}
      </p>
      {after && <AfterHoursLine after={after} chip={labels.post} locale={locale} className={styles.after} />}
    </div>
  );
}

const isIexPrice = (source: string) => source === "alpaca-live" || source === "alpaca-mixed";

/** Canlı kotasyon (varsa); grafiğin altındaki ölçü ızgarası okur. */
export function useLiveQuote(): LiveQuote | null {
  return useContext(Context)?.live ?? null;
}

/** Veri damgası grafiğin altında, tek sessiz satır. Canlı yoklama gelince
 *  saati istemcide yenilenir; başlık fiyatıyla aynı kotasyon. */
export function ChartStamp({ stamp, labels, locale }: { stamp: ReactNode; labels: DataStampLabels; locale: Locale }) {
  const live = useLiveQuote();
  return (
    <div className={styles.stampSlot}>
      {live ? <DataStamp labels={labels} source={live.source} at={live.fetchedAt} locale={locale} className="m-0 justify-start" /> : stamp}
    </div>
  );
}
