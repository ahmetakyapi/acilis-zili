"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { SpotlightCard } from "@/components/motion/PremiumMotion";
import { DataStamp, type DataStampLabels } from "@/components/ui/primitives";
import { Sparkline, sparkFrame } from "@/components/ui/Sparkline";
import type { Locale } from "@/lib/i18n/config";
import type { MarketSession } from "@/lib/market-hours";
import { cn, directionOf, directionText, formatPercent, formatPrice } from "@/lib/utils";
import { TickingFigure } from "@/components/ui/TickingFigure";
import { RollingFigure } from "@/components/ui/RollingFigure";
import type { WeekLine } from "@/lib/index-week";
import type { IndexFeed, IndexQuote } from "./index-feed";
import { INDEX_EVENT, type IndexTickerPatch } from "./index-event";
import styles from "./TodayExperience.module.css";

/* SAYI ENDEKSİN SEVİYESİ DEĞİL, FONUN FİYATI — gerekçenin tamamı
   `app/(app)/page.tsx` → IndexStrip başında. Sembol her genişlikte görünür. */
const INDEX_LABEL: Record<string, string> = {
  QQQ: "Nasdaq 100",
  SPY: "S&P 500",
  DIA: "Dow Jones",
  IWM: "Russell 2000",
};

/** Seans içinde kartların tazelenme aralığı. */
const POLL_MS = 60_000;
/** Başarısız turdan sonraki en uzun bekleme. */
const MAX_BACKOFF_MS = 300_000;


type Bars = Record<string, { time: number; value: number }[]>;

type IndexLiveLabels = {
  noData: string;
  preMarket: string;
  afterHours: string;
  lastClose: string;
  /** Yedek çizginin künyesi — "5 Seans". */
  week: string;
  data: DataStampLabels;
};

/**
 * Kahramanın endeks kartları — CANLI YAPRAK.
 *
 * Kartlar sunucuda çiziliyordu ve bir sonraki seans sınırına kadar
 * (`SessionRefresh`) yerinde duruyordu: seans açıkken açık bir sekme altı
 * buçuk saat boyunca yükleme anının fiyatlarını gösteriyor, yanında geri
 * sayım her saniye tikliyor ve gün akışı otuz saniyede bir yokluyordu.
 * Damga dürüsttü ("15:06 Güncellendi") ama canlı bir saatin yanında
 * yaşlanıyordu. Sayfa yanlış yerde canlıydı.
 *
 * İlk çizim sunucunun paketiyle BİREBİR aynı (aynı bileşen, aynı dizeler);
 * seans açıkken ya da uzatılmış seansta, sekme görünürken dakikada bir
 * `/api/endeks` okunuyor (gün akışının geri çekilme deseni). Kapalıyken
 * hiç istek yok. Değişen sayının zemini yön rengiyle bir kez yanıp
 * sönüyor; azaltılmış harekette yalnızca sayı değişiyor (CSS).
 *
 * Alt şerit aynı paketi okuyor: her tazelemede biçimlenmiş dizeler bir
 * pencere olayıyla şeride iletiliyor, iki yüzey aynı anda iki farklı fiyat
 * gösteremiyor.
 */
export function IndexLive({
  symbols,
  initial,
  bars,
  weeks,
  domain,
  openAt,
  closeAt,
  session,
  locale,
  labels,
  heading,
  headingNote,
}: {
  /** Destenin başlığı (sayfadan, `h2`); yanında künye ve ortak seans
   *  künyesi — gerekçe aşağıda, "KÜNYE BİR KEZ". */
  heading?: ReactNode;
  headingNote?: string;
  symbols: readonly string[];
  initial: Extract<IndexFeed, { ok: true }>;
  bars: Bars;
  /** Gün içi çizgi çizilemezse son beş seansın kapanışları (IndexStrip). */
  weeks: Record<string, WeekLine>;
  domain: [number, number];
  openAt: number;
  /** Asıl seansın kapanışı (unix saniye) — kıvılcım sahnesinin seans bandı. */
  closeAt: number;
  session: MarketSession;
  locale: Locale;
  labels: IndexLiveLabels;
}) {
  const [feed, setFeed] = useState(initial);
  /* Her sembolün kaçıncı değişimi — anahtar değişince sayı yeniden
     bağlanıyor ve yanıp sönme bir kez daha oynuyor. */
  const [flash, setFlash] = useState<Record<string, { n: number; tone: "up" | "down" }>>({});
  /* Yoklamayla gelen noktalar: sunucunun barlarından SONRAKİ son işlemler.
     Kıvılcım çizgisi aynı seans ekseninde her tazelemede bir nokta uzuyor;
     sayfa açıldığından beri geçen kısım boş kalmıyor. */
  const [trail, setTrail] = useState<Bars>({});
  const previous = useRef(initial);

  // Sunucu tazelemesi (SessionRefresh) yeni bir ilk paket getirirse o kazanır.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      previous.current = initial;
      setFeed(initial);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initial]);

  useEffect(() => {
    if (session === "closed") return;
    let timer = 0;
    let failures = 0;
    let active = true;
    let controller: AbortController | null = null;
    async function poll() {
      window.clearTimeout(timer);
      if (!active || document.hidden || controller) return;
      controller = new AbortController();
      let delay = POLL_MS;
      try {
        const response = await fetch("/api/endeks", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("unavailable");
        const next: IndexFeed = await response.json();
        if (!next.ok || !active) throw new Error("unavailable");
        const changed: Record<string, "up" | "down"> = {};
        for (const symbol of symbols) {
          const before = previous.current.quotes[symbol];
          const after = next.quotes[symbol];
          if (before && after && after.price !== before.price) {
            changed[symbol] = after.price > before.price ? "up" : "down";
          }
        }
        previous.current = next;
        setFeed(next);
        setTrail((current) => {
          const out = { ...current };
          for (const symbol of symbols) {
            const quote = next.quotes[symbol];
            if (!quote?.tradedAt) continue;
            const time = Math.round(Date.parse(quote.tradedAt) / 1000);
            const list = out[symbol] ?? [];
            if (list.length && list[list.length - 1]!.time >= time) continue;
            out[symbol] = [...list, { time, value: quote.price }];
          }
          return out;
        });
        if (Object.keys(changed).length) {
          setFlash((current) => {
            const out = { ...current };
            for (const [symbol, tone] of Object.entries(changed)) {
              out[symbol] = { n: (current[symbol]?.n ?? 0) + 1, tone };
            }
            return out;
          });
        }
        failures = 0;
      } catch {
        if (!active) return;
        // Son onaylı değerler yerinde kalır; damga yaşlarını söylemeye devam eder.
        failures++;
        delay = Math.min(MAX_BACKOFF_MS, POLL_MS * 2 ** failures);
      } finally {
        controller = null;
        if (active && !document.hidden) timer = window.setTimeout(poll, delay);
      }
    }
    function onVisibility() {
      window.clearTimeout(timer);
      if (!document.hidden) void poll();
    }
    timer = window.setTimeout(poll, POLL_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [session, symbols]);

  /* Şeride giden dizeler kartınkiyle aynı biçimleyiciden. */
  useEffect(() => {
    const patch: IndexTickerPatch = {};
    for (const symbol of symbols) {
      const quote = feed.quotes[symbol];
      if (!quote) continue;
      patch[symbol] = {
        value: formatPrice(quote.price, locale),
        change: formatPercent(quote.changePct, locale),
        changePct: quote.changePct,
      };
    }
    window.dispatchEvent(new CustomEvent<IndexTickerPatch>(INDEX_EVENT, { detail: patch }));
  }, [feed, locale, symbols]);

  /* KÜNYE BİR KEZ (28 Kasım, görsel tur 3). Yüzdenin hangi seansı
     anlattığı ("Kapanış Sonrası") dört kartın dördünde ayrı satırdı ve
     paket tek kaynaktan geldiği için hep aynı söz: 1440'ta dört kez 15
     piksel, kartların ortasında aynı gri satır. Dört kart aynı künyeyi
     taşıyorsa künye başlık satırına bir kez çıkar ve kartlar fiyat + yüzde
     + çizgiye iner; künyeler farklıysa (biri "Son Kapanış") her kart
     kendininkini yazmaya devam eder — dürüstlük kuralı aynen (Veri
     dürüstlüğü 4). */
  const notes = symbols.map((symbol) => {
    const quote = feed.quotes[symbol];
    return quote ? basisNote(quote, labels) : undefined;
  });
  const shared = notes.length > 0 && notes.every((note) => note !== undefined && note === notes[0]) ? notes[0] ?? null : null;

  return (
    <div className={cn("flex flex-col gap-2.5", styles.indexLive)}>
      {heading && (
        <div className={styles.indexHeading}>
          {heading}
          {/* Tek metin düğümü; AYRAÇ SONRAKİ SÖZE BAĞLI (28 Kasım, Görsel
              Tur 5). " · " düz boşlukla birleşiyordu: dar ekranda satır
              noktadan SONRA kırılıyor, nokta satır sonunda yetim kalıyordu
              ("… Fonlar · Bugün ·", canlı 390/360). Noktadan sonra bölünmez
              boşluk: kırılım yalnız noktanın önünde, nokta yeni satırı
              sonraki sözle başlatır. */}
          <span>{[headingNote, shared].filter(Boolean).join(" \u00b7\u00a0")}</span>
        </div>
      )}
      {/* Önceki yan kolon ölçümünde 1024'te dört sütunlu düzenin
          kartları 84 piksele düşüyor ve başlıklar "N…", "S&…", "Do…" diye
          kırpılıyordu. Kartlar her genişlikte 2×2 kalıyor. */}
      <div data-motion-stagger className={styles.indexGrid}>
        {symbols.map((symbol) => {
          const quote = feed.quotes[symbol];
          if (!quote) {
            return (
              <div key={symbol} className={styles.indexCard}>
                <p className="text-small font-semibold text-strong">{INDEX_LABEL[symbol] ?? symbol}</p>
                <p className="text-tiny text-muted">{symbol}</p>
                <p className="mt-1 text-small text-muted">{labels.noData}</p>
              </div>
            );
          }
          return (
            <IndexCard
              key={symbol}
              symbol={symbol}
              quote={quote}
              stale={feed.stale}
              bars={[
                ...(bars[symbol] ?? []),
                ...(trail[symbol] ?? []).filter(
                  (point) => point.time > ((bars[symbol] ?? []).at(-1)?.time ?? 0),
                ),
              ]}
              week={weeks[symbol]}
              domain={domain}
              openAt={openAt}
              closeAt={closeAt}
              locale={locale}
              labels={labels}
              flash={flash[symbol]}
              hideNote={shared !== null}
            />
          );
        })}
      </div>
      <DataStamp
        labels={labels.data}
        source={feed.source}
        at={feed.fetchedAt}
        stale={feed.stale}
        locale={locale}
      />
    </div>
  );
}

function IndexCard({
  symbol,
  quote,
  stale,
  bars,
  week,
  domain,
  openAt,
  closeAt,
  locale,
  labels,
  flash,
  hideNote = false,
}: {
  hideNote?: boolean;
  symbol: string;
  quote: IndexQuote;
  stale: boolean;
  bars: { time: number; value: number }[];
  week?: WeekLine;
  domain: [number, number];
  openAt: number;
  closeAt: number;
  locale: Locale;
  labels: IndexLiveLabels;
  flash?: { n: number; tone: "up" | "down" };
}) {
  /* YÜZDE HANGİ SEANSI ANLATIYOR (Veri dürüstlüğü 4). Açılış öncesinde
     "+%0,06" tam bir seansın hareketi gibi okunuyordu; künye onu adıyla
     söylüyor ("Açılış Öncesi"), Günün Hareketleri panelindeki kuralın
     aynısı. Bu seansa ait işlem YOKSA yüzde bir önceki seansı anlatıyor:
     yön rengi düşüyor, künye "Son Kapanış" diyor. */
  const lastClose = quote.basis === "lastClose";
  const tone = directionOf(quote.changePct);
  const note = hideNote ? null : basisNote(quote, labels);
  /* KIVILCIM ÇİZGİSİ SAYIYLA AYNI SEANSI ANLATMALI — gerekçe
     `app/(app)/page.tsx` → IndexStrip. Çizgi paket önbellekten geldiyse ya
     da bu seansta işlem yoksa hiç çizilmiyor. Çizginin son noktası
     kotasyonun kendisi: barlar da kotasyon da 15 dakika gecikmeli ama
     bar beş dakikalık bir kapanış, kotasyon son işlem. Son nokta fiyat
     olunca çizginin ucu kesik çizginin tam olarak yüzdenin söylediği
     tarafında biter. */
  const tradedSec = quote.tradedAt ? Math.round(Date.parse(quote.tradedAt) / 1000) : null;
  const points =
    tradedSec !== null && (bars.length === 0 || tradedSec > bars[bars.length - 1].time)
      ? [...bars, { time: tradedSec, value: quote.price }]
      : bars;
  const sparkOk = !stale && !lastClose;
  /* Gün içi çizgi yoksa beş seansın kapanışları (lib/index-week.ts — son
     kapanış kartın fiyatıyla aynı işlem günü değilse orada düşüyor). */
  const showWeek = !(sparkOk && points.length > 1) && !!week;
  /* YÖN KARTIN TEPESİNDE 3 PİKSELLİK ŞERİTTE (31 Ekim, sahibinin isteği;
     bilanço, teknik ve risk kartlarının dili — CLAUDE.md "Görsel Dil").
     Şerit, kartta RENKLİ yazan şeyin yönünü taşır: yüzde bu seansı
     anlatıyorsa onun; "Son Kapanış"ta yüzde nötr yazıldığı için şerit de
     nötr, beş seans çizgisi varsa onun yönü (künyesi yanında yazılı). */
  const stripTone = !lastClose ? tone : week && showWeek ? directionOf(week.changePct) : "flat";
  const value = formatPrice(quote.price, locale);
  /* SAYI GİRİŞTE YUVARLANIR (31 Ekim). İlk çizimde fiyat RollingFigure ile
     yerine oturuyor (sunucu HTML'inde, hidrasyonu beklemeden); ilk canlı
     değişimden sonra TickingFigure'a geçiliyor ve o, ekranda duran değeri
     (`entry`) bilerek yalnız değişen basamağı döndürüyor. Geçiş bir kez
     olur; sonrası eskisi gibi anahtarsız tek öğe. */
  const [entry] = useState(value);
  const label = INDEX_LABEL[symbol] ?? symbol;
  return (
    <Link href={`/hisse/${symbol}`} className={styles.indexLink} data-tone={stripTone}>
      <SpotlightCard className={styles.indexCard}>
        <div className={styles.indexIdentity}>
          <span className="text-tiny font-semibold text-body">{label}</span>
          <span className="numeral shrink-0 text-tiny text-muted">{symbol}</span>
        </div>
        <div className={styles.indexQuote}>
          {/* `key` YOK: öğe yeniden bağlanırsa dönen rakamlar önceki değeri
              unutur. Parlama, iki eş animasyon adı arasında gidip gelerek
              (`data-flash-n` çift/tek) her değişimde baştan oynuyor. */}
          <p
            data-flash={flash?.tone}
            data-flash-n={flash ? flash.n % 2 : undefined}
            className={styles.indexValue}
          >
            {/* Rakamlar yönünde dönüyor (ui/TickingFigure); zemin parlaması
                yerinde — biri "değişti" diyor, öteki "şu basamak". */}
            {flash ? (
              <TickingFigure
                value={value}
                initial={entry}
                direction={flash.tone}
                decimal={locale === "tr" ? "," : "."}
              />
            ) : (
              <RollingFigure value={value} />
            )}
          </p>
          <p
            className={cn(
              "numeral text-tiny font-semibold sm:text-small",
              lastClose ? "text-body" : directionText(tone),
            )}
          >
            {formatPercent(quote.changePct, locale)}
          </p>
          {note && <p className={styles.indexBasis}>{note}</p>}
        </div>
        {sparkOk && points.length > 1 && (
          <SessionStage
            points={points}
            baseline={quote.prevClose}
            domain={domain}
            openAt={openAt}
            closeAt={closeAt}
            tone={tone}
            title={`${label} · 1D`}
          />
        )}
        {week && showWeek && (
          <div className={styles.indexWeek}>
            <Sparkline
              points={week.points}
              title={`${label} · ${labels.week}`}
              tone={stripTone}
              height={40}
              className={styles.indexSpark}
            />
            <p className={styles.indexWeekNote}>
              <span>{labels.week}</span>
              <span className={cn("numeral", directionText(stripTone))}>{formatPercent(week.changePct, locale)}</span>
            </p>
          </div>
        )}
      </SpotlightCard>
    </Link>
  );
}

/** Yüzdenin seans künyesi; asıl seansta yok (`null`). */
function basisNote(quote: IndexQuote, labels: IndexLiveLabels): string | null {
  return quote.basis === "pre-market"
    ? labels.preMarket
    : quote.basis === "after-hours"
      ? labels.afterHours
      : quote.basis === "lastClose"
        ? labels.lastClose
        : null;
}

/**
 * KIVILCIM SAHNESİ (10 Kasım, görsel tur). Çizgi seans eksenine zamanıyla
 * oturuyor (Sparkline → "SEANS EKSENİ") ve bu doğru; ama açılış öncesinin
 * ilk saatinde çizgi kartın soldaki %6'sında bir kıpırtı, gerisi kesik
 * taban çizgisiydi: canlı ekranda (12:58 TR, 1440) çizgi 213 piksellik
 * alanın 12 pikselini tutuyordu ve dört kart "grafik yüklenmemiş" gibi
 * okunuyordu. Eksen DEĞİŞMEDİ (ölçeği oynatmak şekli sayıdan koparırdı);
 * boş kalan kısım artık ne olduğunu söylüyor, hepsi elde olan veriden:
 *  - ASIL SEANS BANDI: açılış ile kapanış zili arası çukur tonda bir alan
 *    (kahramandaki zil şeridinin bandıyla aynı eksen, `sessionDomain`).
 *    Çizgi banda girmeden "seans henüz başlamadı", girince "seansın şu
 *    kadarı geçti" diye okunuyor.
 *  - SON İŞLEM NOKTASI: çizginin ucunda yön renginde 6 piksellik nokta;
 *    kısa çizgi bir çizim hatası değil "şimdi burada" imi oluyor.
 * İkisi de SVG'nin dışında HTML: `preserveAspectRatio="none"` daireyi
 * elipse çeviriyor; konumlar eğrinin kendi ölçeğinden (`sparkFrame`).
 * Nokta çizgi yerine varınca belirir (marka eğrisi; azaltılmış harekette
 * son kare). Ölçüm TodayExperience.module.css → `.indexStage`.
 */
function SessionStage({
  points,
  baseline,
  domain,
  openAt,
  closeAt,
  tone,
  title,
}: {
  points: { time: number; value: number }[];
  baseline: number | null;
  domain: [number, number];
  openAt: number;
  closeAt: number;
  tone: "up" | "down" | "flat";
  title: string;
}) {
  const width = 200;
  const height = 40;
  const frame = sparkFrame({ points, width, height, baseline, domain });
  if (!frame) return null;
  const last = frame.shown[frame.shown.length - 1]!;
  const open = frame.xShare(openAt);
  const close = frame.xShare(closeAt);
  const lastShare = frame.xOf(last, frame.shown.length - 1) / width;
  const pct = (share: number) => `${(share * 100).toFixed(2)}%`;
  return (
    <div className={cn(styles.indexSpark, styles.indexStage)}>
      {/* AÇILIŞTAN ÖNCE ÖN SEANS KUŞAĞI, SONRA ASIL SEANS BANDI (10 Kasım,
          birleştirme). İlk hâlde açılış öncesinde de asıl seans gölgeleniyordu:
          çizgi solda, gölge ortada etiketsiz bir kutu olarak duruyor ve
          Piyasalar kapağının aynı gün kurulan diliyle (çizginin DURDUĞU dilim
          çukur tonda — `components/markets/IndexCard.tsx` → "ÖN SEANS
          KUŞAĞI") ters düşüyordu. İki ekran artık aynı şeyi söylüyor: gölge
          verinin içinde bulunduğu dilimdir. */}
      {open !== null && lastShare < open ? (
        <span aria-hidden className={styles.stageBand} data-pre style={{ left: 0, width: pct(open) }} />
      ) : open !== null && close !== null && close > open ? (
        <span
          aria-hidden
          className={styles.stageBand}
          style={{ left: pct(open), width: pct(close - open) }}
        />
      ) : null}
      <Sparkline
        points={points}
        title={title}
        tone={tone}
        width={width}
        height={height}
        baseline={baseline}
        domain={domain}
        split={openAt}
        className={styles.stageLine}
      />
      <span
        aria-hidden
        className={styles.stageNow}
        data-tone={tone}
        style={{
          left: pct(lastShare),
          top: pct(frame.yOf(last.value) / height),
        }}
      />
    </div>
  );
}
