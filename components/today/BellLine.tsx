import type { Dictionary, Locale } from "@/lib/i18n";
import { SESSION_BOUNDS, etParts, type MarketStatus } from "@/lib/market-hours";
import { displayZone, formatInZone, secondaryZone, zoneTag } from "@/lib/session-clock";
import { bellDaysAway, trLocative } from "./bell-line";
import styles from "./BellLine.module.css";

/**
 * ZİL CÜMLESİ — telefonda geri sayımın altındaki tek blok (19 Aralık 2026).
 *
 * Sahibinin sözü (telefon ekran görüntüsüyle): "Karşılama ekranı çok
 * karmaşık; daha görsel, daha güzel, net okunabilir, anlaşılabilir, rahat
 * bir şekilde olmalı." 390'da sayacın altında seans şeridi (dört saat
 * etiketi, taralı kesit, cetvel) ve iki zil karosu (etiket, tarih, iki saat
 * — altı ayrı bilgi) üst üste duruyordu. Burada tek cümle kalıyor:
 *
 *   Pazartesi 17:30'da Çalıyor              09:30 NY
 *   Kapanış Zili 00:00
 *
 * Birinci satır sayacın saydığı zil (TR saati ana, NY ikincil ve sağda),
 * ikinci satır öteki zil — seans içinde sonraki açılış. Masaüstü ve
 * tablette iki karolu `BellLedger` yerinde; ikisinden yalnız biri görünür
 * (`display:none`, ekran okuyucu da bir kez duyar — TodayExperience.module.css
 * → "TELEFONDA TEK MESAJ").
 *
 * Sunucu bileşeni: dakikada bir bile değişen bir şey yok; okuyucunun gece
 * yarısında "Bugün / Yarın" sayfa tazelenmesiyle kayar (page.tsx →
 * SessionRefresh), BellLedger ile aynı.
 */
export function BellLine({
  locale,
  t,
  status,
  nowMs,
  className,
}: {
  locale: Locale;
  t: Dictionary;
  status: MarketStatus;
  nowMs: number;
  className?: string;
}) {
  const trading = status.session === "regular";
  const zone = displayZone(locale);
  const altZone = secondaryZone(locale);
  const tags = zoneTag(locale);
  const target = trading ? status.nextClose : status.nextOpen;
  const other = trading ? status.nextOpen : status.nextClose;
  const weekdayLong = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { timeZone: zone, weekday: "long" });
  const weekdayShort = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { timeZone: zone, weekday: "short" });

  /* "Bugün" · "Yarın" · ötesi hafta günü. Okuyucu pazartesiyi arıyor,
     "3 Gün Sonra"yı değil (BellLedger → dayOf ile aynı gerekçe). */
  function dayOf(at: Date, long: boolean) {
    const away = bellDaysAway(at, nowMs, zone);
    if (away <= 0) return t.calendar.today;
    if (away === 1) return t.calendar.tomorrow;
    return (long ? weekdayLong : weekdayShort).format(at);
  }

  const time = formatInZone(target, zone);
  /* Cümle sözlükten tek parça: sözcük sırası dile ait ("Rings Monday at
     09:30"); Türkçe ek saatin okunuşundan (bell-line.ts → trLocative). Saat
     ayrı kalın öğe: satırdaki tek 600. */
  const [before, after] = t.today.bellRings
    .replace("{day}", dayOf(target, true))
    .replace("{suffix}", trLocative(time))
    .split("{time}");
  const otherEarly = !trading && etParts(other).minutes !== SESSION_BOUNDS.regularClose;
  const targetEarly = trading && etParts(target).minutes !== SESSION_BOUNDS.regularClose;

  return (
    <div className={[styles.line, className].filter(Boolean).join(" ")} role="group" aria-label={t.today.bellsLabel}>
      <p className={styles.main}>
        <time dateTime={target.toISOString()} className={styles.when}>
          {before}
          <strong className="numeral">{time}</strong>
          {after}
        </time>
        {targetEarly && <span className={styles.early}>{t.market.earlyClose}</span>}
        <span className={`numeral ${styles.alt}`}>
          {formatInZone(target, altZone)} {tags.secondary}
        </span>
      </p>
      <p className={styles.sub}>
        <span>{trading ? t.today.nextOpen : t.today.bellClose}</span>
        <time dateTime={other.toISOString()} className="numeral">
          {trading ? `${dayOf(other, false)} ` : ""}
          {formatInZone(other, zone)} {tags.primary}
        </time>
        {otherEarly && <span className={styles.early}>{t.market.earlyClose}</span>}
      </p>
    </div>
  );
}
