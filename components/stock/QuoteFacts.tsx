"use client";

import type { CSSProperties } from "react";
import { PlayOnView } from "@/components/motion/PlayOnView";
import type { Locale } from "@/lib/i18n/config";
import { cn, directionText, formatPercent, formatPrice, sharePriceDigits, shownDirection } from "@/lib/utils";
import { useLiveQuote } from "./ChartReadingContext";
import { sessionRange } from "./quote-session";
import styles from "./QuoteFacts.module.css";

type Range = { low: number; high: number };

/**
 * GRAFİĞİN ALTINDAKİ ÖLÇÜLER (1 Ocak 2027, sahibinin sözü: "çok karışık
 * duruyor, hiç premium bir hissiyat yok"). Önceki kapanış, haftalık değişim
 * ve 52 hafta bandı fiyatla grafiğin ARASINDA üç ayrı satırdaydı ve grafiği
 * telefonda ilk ekranın dışına itiyordu. Artık çizimden sonra tek düzenli
 * ızgara: iki sayı, iki aralık şeridi. Gün aralığı yeni bir okuma ama yeni
 * bir çağrı değil (`Quote.low/high`, aynı kotasyon).
 *
 * ARALIK = DİP–TEPE EKSENİ (10 Kasım kararı, Week52Band'den taşındı): uçlar
 * metin ve eksenin iki ucunda, im fiyatın yeri. Mavi yok, konum bir ölçü.
 * 52 haftanın "Tepeye %13 uzakta" cümlesi kalktı: im aynı şeyi söylüyor.
 *
 * Eksik ölçü hücre AÇMAZ. Canlı yoklama gelince im başlıktaki fiyatla
 * birlikte kayar. Gün aralığının uçları da yoklamanın kotasyonundan gelir,
 * istemcide biriktirilmez: arka plandaki sekme aradaki dibi kaçırırdı
 * (`sessionRange`). 52 haftanın ucu yalnız canlı fiyat onu aşınca uzar.
 */
export function QuoteFacts({
  price,
  prevClose,
  weekPct,
  day,
  year,
  locale,
  labels,
}: {
  price: number | null;
  prevClose: number | null;
  /** Son beş tamamlanmış seans; Son 5 Seans paneliyle aynı hesap. */
  weekPct: number | null;
  day: Range | null;
  year: Range | null;
  locale: Locale;
  labels: { title: string; prevClose: string; week: string; day: string; year: string };
}) {
  const live = useLiveQuote();
  const now = live?.price ?? price;
  const previous = live?.prevClose ?? prevClose;
  const grow = (range: Range | null): Range | null =>
    range && live && now !== null ? { low: Math.min(range.low, now), high: Math.max(range.high, now) } : range;
  // Canlı uç yalnız bu seansın kotasyonunu gönderir (app/api/chart).
  const dayRange = live ? sessionRange(live, true) : day;
  const yearRange = grow(year);
  if (previous === null && weekPct === null && !dayRange && !yearRange) return null;
  const money = (value: number) => formatPrice(value, locale, { currency: true, digits: sharePriceDigits(value) });
  return (
    <PlayOnView className={styles.wrap}>
      <dl className={styles.grid} aria-label={labels.title}>
        {previous !== null && (
          <div className={styles.cell}>
            <dt>{labels.prevClose}</dt>
            <dd className="numeral">{money(previous)}</dd>
          </div>
        )}
        {weekPct !== null && (
          <div className={styles.cell}>
            <dt>{labels.week}</dt>
            <dd className={cn("numeral", directionText(shownDirection(weekPct)))}>{formatPercent(weekPct, locale)}</dd>
          </div>
        )}
        {dayRange && <RangeCell label={labels.day} range={dayRange} price={now} money={money} />}
        {yearRange && <RangeCell label={labels.year} range={yearRange} price={now} money={money} />}
      </dl>
    </PlayOnView>
  );
}

/** Izgaranın yer tutucusu: dört hücre, aynı satır boyları. */
export function QuoteFactsSkeleton() {
  return (
    <div className={styles.wrap} aria-hidden>
      <div className={styles.grid}>
        {[false, false, true, true].map((range, index) => (
          <div key={index} className={cn(styles.cell, range && styles.range)}>
            <span className={cn("skeleton", styles.ghost)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function RangeCell({ label, range, price, money }: { label: string; range: Range; price: number | null; money: (value: number) => string }) {
  const position = price === null ? null : Math.min(1, Math.max(0, (price - range.low) / (range.high - range.low)));
  return (
    <div className={cn(styles.cell, styles.range)}>
      <dt>{label}</dt>
      <dd className={styles.axisRow}>
        <span className="numeral">{money(range.low)}</span>
        <span className="sr-only"> – </span>
        <span aria-hidden className={styles.axis} style={{ "--p": position ?? 0 } as CSSProperties}>
          <i className={styles.lane} />
          {position !== null && (
            <>
              <i className={styles.fill} />
              <i className={styles.travel}>
                <i className={styles.pin} />
              </i>
            </>
          )}
        </span>
        <span className="numeral">{money(range.high)}</span>
      </dd>
    </div>
  );
}
