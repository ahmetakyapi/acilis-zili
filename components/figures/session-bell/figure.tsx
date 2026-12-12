import type { CSSProperties } from "react";
import { getHolidays } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { etDateTimeToUtc, etParts, type MarketStatus } from "@/lib/market-hours";
import { TR_ZONE, displayZone, formatInZone, zoneTag } from "@/lib/session-clock";
import { SessionBellArt } from "./art";
import { SessionBellLive } from "./live";
import { clockOf, countdownOf, liveSessionAt, segmentProgress, segments, type BellText } from "./model";
import { bellSchedule } from "./schedule";
import "./bell.css";

/**
 * SEANS ZİLİ — ana sayfanın açıklayıcı figürü (anatomy skill'i, kit
 * components/iso). Kahramandaki mürekkep zili seansın RUH HÂLİNİ
 * anlatıyor; bu bölüm zilin NE ZAMAN çaldığını ve şimdi ne olduğunu
 * gösteriyor. Saatler `getMarketStatus`tan (yarım gün, tatil, hafta sonu).
 *
 * İKİNCİ SÜRÜM (12 Ekim, sahibinin itirazı: "yazılar okunmuyor, dil kötü,
 * renk yok, nasıl kullanılacağı belli değil"): figür kartının monospace köşe
 * yazıları ve uzun altyazı kalktı. Üstte büyük renkli seans rozeti, iki
 * saat ve geri sayım; kadranda renkli seans dilimleri (asıl seans mavi:
 * sitenin seans şeridiyle aynı, uzatılmış seanslar pirinç); altta TR saatiyle
 * üç seans düğmesi ve "Zili Çal". Metin tek satır.
 *
 * 10 KASIM 2026 (sahibinin isteği: "Seans Zili'ni de bugünkü çıtaya
 * getir"): çizimin kendisi (art.tsx, geometry.ts, view.ts, model.ts) aynı;
 * değişen ÇEVRESİ — sağ kolonun düzeni (durum satırı, display saat ve
 * yanında oynatma denetimleri, kart + günün rayı, dipte not), sahnenin
 * kolon boyuna gerilen kutusu. Gerekçe ve ölçüm bell.css → "SAĞ KOLON TEK
 * IZGARA", "KART + RAY", "ÖLÇÜM 10 KASIM"; markup live.tsx.
 *
 * 10 KASIM AKŞAM (sahibi: "seans zilini de iyileştirebilir misin"): üç
 * kart + ince ray TEK KALIN GÜN ŞERİDİNE döndü (seanslar süreyle orantılı,
 * zil anları adıyla: "Açılış 17:30", "Kapanış 00:00"); saat ve "kapanışa
 * kalan" tek satır; "Günü Oynat" rozetin karşısında içeriği kadar. Gerekçe
 * bell.css → "TEK KALIN GÜN ŞERİDİ". Kahramandaki `SessionRail` günün
 * özeti, bu panel etkileşimli ayrıntı.
 */
export async function SessionBellFigure({
  status,
  nowMs,
  locale,
  t,
  countdown = true,
}: {
  status: MarketStatus;
  nowMs: number;
  locale: Locale;
  t: Dictionary;
  /** Canlı "sıradaki zile kalan" hapı. Ana sayfa kapatır: aynı geri sayım
      kahramanda (28 Kasım, Görsel Tur 5; live.tsx → `countdown`). */
  countdown?: boolean;
}) {
  const B = t.sessionBell;
  const now = new Date(nowMs);
  const nowMinutes = etParts(now).minutes;
  // TR'nin ET'den farkı bu an için (yaz saati geçişleri iki ülkede farklı haftada).
  const [trH, trM] = formatInZone(now, TR_ZONE).split(":").map(Number);
  let trOffset = ((trH * 60 + trM - nowMinutes) % 1440 + 1440) % 1440;
  if (trOffset > 720) trOffset -= 1440;

  /* KAPALI GÜN (hafta sonu, tatil) → ÖNİZLEME (17 Ekim): kadran sıradaki
     işlem gününün seanslarını taşır; kapanışı o günün kapanışı
     (`nextClose`, yarım gün dahil). Gerekçe model.ts → `BellDay.preview`.
     Artık işlem günü gece seansıyla da başlayabilir. getHolidays, getStatus
     ile aynı istek önbelleğinden gelir. */
  const { day, date, windows, early } = bellSchedule(status, locale, await getHolidays());
  const tags = zoneTag(locale);
  /* Kartlardaki TR saati sıradaki işlem gününün farkıyla: ABD yaz saati
     pazar günü değişiyor ve hafta sonu önizlemesi bugünün farkıyla bir saat
     kayık basardı. Canlı saat bugünün farkını korur. */
  const text: BellText = {
    sessions: { ...B.sessions, overnight: t.market.overnight, pause: t.market.pause },
    clock: B.clock, toOpen: B.toOpen, toClose: B.toClose, units: B.units,
  };
  const current = liveSessionAt(nowMinutes, day);
  const active = segments(day).find((segment) => segment.kind === current);
  const clock = clockOf(nowMinutes, { ...day, trOffset }, text);
  const [primary, secondary] = clock.split(" · ");
  const nextOpenMs = status.nextOpen.getTime();
  const nextCloseMs = status.nextClose.getTime();
  const dateText = Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: displayZone(locale), weekday: "short", day: "numeric", month: "short",
  }).format(etDateTimeToUtc(date, "12:00"));
  const heading = day.preview ? B.previewHeading.replace("{date}", dateText) : dateText;
  const holiday = day.preview && status.holiday && !status.holiday.earlyCloseEt
    ? (locale === "tr" ? status.holiday.nameTr : status.holiday.nameEn) : null;

  return (
    <SessionBellLive config={{
      day, text, nowMinutes, nowMs, nextOpenMs, nextCloseMs, trOffset, countdown,
      labels: { open: B.openBell, close: B.closeBell, play: B.play, back: B.back },
    }}>
      <SessionBellArt day={day} nowMinutes={nowMinutes} clock={clock}
        session={text.sessions[current]} labels={B} />
      <div className="sb-panel">
        <div className="sb-head">
          <div className="sb-clock">
            <span className="sb-badge" data-badge="" data-kind={current}>
              {text.sessions[current]}
            </span>
            <div>
              <b className="numeral" data-primary="">{primary.split(" ")[0]}</b>
              <span>{tags.primary}</span>
              <span data-secondary="">{secondary}</span>
            </div>
          </div>
          <button className="sb-play" type="button" data-action="day">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 2.8v10.4L13 8Z" />
              <path d="M5 2 1.7 5.4 5 8.8M2 5.4h7.5a4 4 0 1 1 0 8H7" />
            </svg>
            <span data-play-label="">{B.play}</span>
            <i aria-hidden="true" data-progress="" />
          </button>
        </div>
        <div className="sb-summary">
          <span>{heading}</span>
          {holiday ? <span>{holiday}</span> : null}
          {early ? <strong>{t.market.earlyClose}</strong> : null}
          <span className="sb-mode">{B.previewing}</span>
          {countdown ? <span data-count="">{countdownOf(nowMs, nowMinutes, day, nextOpenMs, nextCloseMs, text)}</span> : null}
        </div>
        <div className="sb-list" role="group" aria-label={B.chipsLabel}>
          {windows.map(({ key, primary, secondary }) => (
            <button key={key} type="button" className="sb-slot" data-action={key} data-kind={key}
              aria-current={current === key ? "time" : undefined}
              style={active?.kind === key ? { "--p": segmentProgress(nowMinutes, day, active) } as CSSProperties : undefined}>
              <span className="sb-name">
                <i aria-hidden="true" />{text.sessions[key]}
              </span>
              {/* Birincil satır EKSİZ (10 Kasım akşam): EN'de "04:00–09:30 NY"
                  20 puntoyla akşam seansının etiketinden 9 piksel taşıyordu.
                  İki saat artık aynı satırda da durduğundan ikisine de
                  daha küçük, ayrılmaz dilim eki geliyor. */}
              <span className="sb-hours">{primary} <small>{tags.primary}</small></span>
              <span className="sb-hours sb-other">{secondary} <small>{tags.secondary}</small></span>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2 12.5 8 5 12.8Z" /></svg>
              <i className="sb-elapsed" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </SessionBellLive>
  );
}
