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
 *
 * Sayacın saydığı zil: TR saati ana, NY ikincil ve sağda. Masaüstü ve
 * tablette iki karolu `BellLedger` yerinde; ikisinden yalnız biri görünür
 * (`display:none`, ekran okuyucu da bir kez duyar — TodayExperience.module.css
 * → "TELEFONDA TEK MESAJ").
 *
 * 22 ARALIK 2026, SADELEŞTİ (sahibinin sözü, 440 ekran görüntüsüyle:
 * "Mobilde buralar karmaşık… daha az açıklama olmalı"). Seans gününde
 * şeridin üstünde "Açılış 17:30 · Kapanış 00:00" zaten yazıyor; hemen
 * altındaki karo aynı iki saati bir kez daha, NY karşılığıyla söylüyordu.
 * Artık şerit görünüyorsa (`railShown`) karo hiç basılmaz. Şerit yokken
 * (hafta sonu, tatil) tek satır kalır: ne zaman çalıyor. İkinci satır yalnız
 * ERKEN KAPANIŞ gününde ve şerit olsa da: saat farklı, okur kaçırmamalı.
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
  railShown,
  className,
}: {
  locale: Locale;
  t: Dictionary;
  status: MarketStatus;
  nowMs: number;
  /** Telefonda seans şeridi basılıyor mu (`railOnPhone`). */
  railShown: boolean;
  className?: string;
}) {
  const trading = status.session === "regular";
  const zone = displayZone(locale);
  const altZone = secondaryZone(locale);
  const tags = zoneTag(locale);
  const target = trading ? status.nextClose : status.nextOpen;
  const early = etParts(status.nextClose).minutes !== SESSION_BOUNDS.regularClose;
  if (railShown && !early) return null;
  const weekdayLong = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { timeZone: zone, weekday: "long" });

  /* "Bugün" · "Yarın" · ötesi hafta günü. Okuyucu pazartesiyi arıyor,
     "3 Gün Sonra"yı değil (BellLedger → dayOf ile aynı gerekçe). */
  function dayOf(at: Date) {
    const away = bellDaysAway(at, nowMs, zone);
    if (away <= 0) return t.calendar.today;
    if (away === 1) return t.calendar.tomorrow;
    return weekdayLong.format(at);
  }

  const time = formatInZone(target, zone);
  /* Cümle sözlükten tek parça: sözcük sırası dile ait ("Rings Monday at
     09:30"); Türkçe ek saatin okunuşundan (bell-line.ts → trLocative). Saat
     ayrı kalın öğe: satırdaki tek 600. */
  const [before, after] = t.today.bellRings
    .replace("{day}", dayOf(target))
    .replace("{suffix}", trLocative(time))
    .split("{time}");

  return (
    <div className={[styles.line, className].filter(Boolean).join(" ")} role="group" aria-label={t.today.bellsLabel}>
      {!railShown && (
        <p className={styles.main}>
          <time dateTime={target.toISOString()} className={styles.when}>
            {before}
            <strong className="numeral">{time}</strong>
            {after}
          </time>
          <span className={`numeral ${styles.alt}`}>
            {formatInZone(target, altZone)} {tags.secondary}
          </span>
        </p>
      )}
      {early && (
        <p className={styles.sub}>
          <span className={styles.early}>{t.market.earlyClose}</span>
          <time dateTime={status.nextClose.toISOString()} className="numeral">
            {t.today.bellClose} {formatInZone(status.nextClose, zone)} {tags.primary}
          </time>
        </p>
      )}
    </div>
  );
}
