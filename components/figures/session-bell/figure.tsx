import type { Dictionary, Locale } from "@/lib/i18n";
import { AFTER_HOURS_MINUTES, SESSION_BOUNDS, etParts, type MarketStatus } from "@/lib/market-hours";
import { TR_ZONE, displayZone, formatInZone } from "@/lib/session-clock";
import { SessionBellArt } from "./art";
import type { BellChip } from "./live";
import { hhmm, segments, type BellDay, type BellText } from "./model";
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
export function SessionBellFigure({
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
     (`nextClose`, yarım gün dahil). Gerekçe model.ts → `BellDay.preview`. */
  const preview = !status.tradingToday;
  const close = preview ? etParts(status.nextClose).minutes : status.closeMinutes;
  const day: BellDay = {
    tradingToday: status.tradingToday,
    preview,
    preOpen: SESSION_BOUNDS.preMarketOpen,
    open: SESSION_BOUNDS.regularOpen,
    close,
    afterClose: close + AFTER_HOURS_MINUTES,
    trOffset,
  };
  /* Kartlardaki TR saati sıradaki işlem gününün farkıyla: ABD yaz saati
     pazar günü değişiyor ve hafta sonu önizlemesi bugünün farkıyla bir saat
     kayık basardı. */
  let chipOffset = trOffset;
  if (!status.tradingToday) {
    const [oh, om] = formatInZone(status.nextOpen, TR_ZONE).split(":").map(Number);
    chipOffset = ((oh * 60 + om - etParts(status.nextOpen).minutes) % 1440 + 1440) % 1440;
    if (chipOffset > 720) chipOffset -= 1440;
  }
  const text: BellText = { sessions: B.sessions, clock: B.clock, toOpen: B.toOpen, toClose: B.toClose, units: B.units };
  const range = (from: number, to: number, offset: number) => `${hhmm(from + offset)}–${hhmm(to + offset)}`;
  const chips: BellChip[] = segments(day).map((segment) => ({
    kind: segment.kind,
    name: B.sessions[segment.kind],
    // Saat sırası sitenin kuralı: TR'de büyük satır İstanbul, EN'de New York.
    /* Birincil satır EKSİZ (10 Kasım akşam): EN'de "04:00–09:30 NY" 20
       puntoyla akşam seansının etiketinden 9 piksel taşıyordu (1440/1024/390,
       ölçüldü). TR'de zaten eksizdi; iki dilde kural aynı — büyük satır
       okuyucunun saati, alttaki öteki dilim ve eki. */
    tr: locale === "tr" ? range(segment.from, segment.to, chipOffset) : range(segment.from, segment.to, 0),
    ny: locale === "tr" ? `${range(segment.from, segment.to, 0)} NY` : `${range(segment.from, segment.to, chipOffset)} TR`,
    from: segment.from,
    to: segment.to,
  }));

  const holiday = status.holiday && !status.holiday.earlyCloseEt ? (locale === "tr" ? status.holiday.nameTr : status.holiday.nameEn) : null;
  const zone = displayZone(locale);
  const nextOpen = `${new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { timeZone: zone, weekday: "long" }).format(status.nextOpen)} ${formatInZone(status.nextOpen, zone)}`;
  const closedNote = status.tradingToday ? null : B.closedNote.replace("{name}", holiday ?? B.weekend).replace("{next}", nextOpen);
  const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { timeZone: zone, ...options }).format(status.nextOpen);
  const nextDayName = fmt({ weekday: "long" });
  const previewHeading = preview ? B.previewHeading.replace("{date}", `${nextDayName} ${fmt({ day: "numeric", month: "long" })}`) : null;
  // Notta zil saatleri okuyucunun birincil saatiyle (TR'de İstanbul, EN'de New York).
  const primary = (minutes: number) => hhmm(minutes + (locale === "tr" ? chipOffset : 0));
  const note = B.note.replace("{open}", primary(day.open)).replace("{close}", primary(day.close));

  return (
    <SessionBellArt
      day={day}
      text={text}
      labels={{
        previewing: B.previewing,
        playingDay: preview ? B.previewDay.replace("{day}", nextDayName) : B.playingDay,
        back: B.back,
        play: B.play,
        playing: B.playing,
        openBell: B.openBell,
        closeBell: B.closeBell,
        openShort: B.openShort,
        closeShort: B.closeShort,
        openAt: primary(day.open),
        closeAt: primary(day.close),
        note,
        closedNote,
        chipsLabel: B.chipsLabel,
        previewHeading,
      }}
      chips={chips}
      label={B.label}
      nowMinutes={nowMinutes}
      nowMs={nowMs}
      nextOpenMs={status.nextOpen.getTime()}
      nextCloseMs={status.nextClose.getTime()}
      stamp={B.stamp}
      countdown={countdown}
    />
  );
}
