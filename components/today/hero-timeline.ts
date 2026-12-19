import {
  AFTER_HOURS_MINUTES,
  SESSION_BOUNDS,
  OVERNIGHT_FIRST_SESSION,
  overnightOpenOf,
  quotedCloseMinutes,
  etDateTimeToUtc,
  etParts,
  type MarketStatus,
} from "@/lib/market-hours";

/**
 * KAHRAMANIN TEK ZAMAN ÇİZELGESİ (2 Aralık 2026, sahibinin sözü: "daha
 * görsel, daha iyi bir şekilde yapalım burayı da; 2 tane timeline niye var
 * mesela").
 *
 * Sayacın altında iki şerit vardı: anlatılan seansın 04:00–20:00 ET bandı
 * ve kapalı piyasada onun altında "Kapanıştan Açılışa" bekleme çizgisi
 * (31 Ekim). Kapalıyken üstteki şerit DÜNKÜ seansı baştan sona dolu
 * gösteriyordu, sayacın saydığı açılış ise yalnız alttaki çizginin ucundaydı:
 * aynı soru iki çizimde, ikisi de yarım cevaplıyordu.
 *
 * Şimdi tek şerit ve tek kural: şerit HER ZAMAN sayacın gittiği seansı tam
 * gösterir; ondan önceki bekleme (kapanış sonrası, gece, hafta sonu, tatil)
 * şeridin solunda SIKIŞTIRILMIŞ bir "gece" kesiti olur. "Şimdi" imi hangi
 * kesitteyse oradadır; sayacın hedefi (açılış ya da kapanış) şeridin
 * üstünde bir zil çentiğidir.
 *
 *   ön seans / seans içi : [ön][seans][akşam]                   — bugünün günü
 *   kapanış sonrası      : [akşam (bugün)][gece][ön][seans][akşam]  — sıradaki gün
 *   kapalı (gece, hafta sonu, tatil): [gece][ön][seans][akşam]  — sıradaki gün
 *
 * Gece kesitinin süresi 8 saat de olabilir (hafta içi), 56 saat de (hafta
 * sonu); doğrusal çizilse hafta sonu şeridin %75'ini yutardı. O yüzden ENİ
 * SABİT (`NIGHT_SHARE`), içindeki "şimdi" kendi süresine göre doğrusal.
 * Öteki kesitler ortak bir saat ölçeğinde.
 *
 * Saat aritmetiği `lib/market-hours.ts` yardımcılarıyla (ET günü + saat →
 * UTC); burada sabit fark yok.
 */
// 23/5 sonrasında "night" yalnız işlem yapılmayan bekleme kesiti.
// "overnight" işlem gören yedi saati, öteki seanslarla aynı ölçekte taşır.
export type RailSegmentKind = "overnight" | "night" | "pre" | "regular" | "after";
export type RailSegment = { kind: RailSegmentKind; from: number; to: number };
/** Gece kesitinin adı — sayfa sözlükten etiketini seçer. */
export type NightKind = "closed" | "weekend" | "holiday" | "pause";

export type HeroTimeline = {
  /** Sıralı, bitişik kesitler (unix saniye). */
  segments: RailSegment[];
  /** Gece kesitinin şeritteki payı (0–1); gece yoksa 0. */
  nightShare: number;
  nightKind: NightKind | null;
  /** Şeridin gösterdiği seansın zilleri (unix saniye). */
  openAt: number;
  closeAt: number;
  /** Sayacın saydığı zil. */
  target: "open" | "close";
  /** Gösterilen seansın ET günü — gün akışı işaretleri yalnız bu günse. */
  day: string;
  /** Gösterilen seansın ön seans başı (gece ile seans arasındaki sınır). */
  sessionStart: number;
};

/** Gece kesitinin sabit eni — şeridin beşte biri (ölçüm SessionRail.module.css). */
export const NIGHT_SHARE = 0.2;
/** Bu süreyi aşan bekleme bir gece değil: hafta sonu ya da tatil. */
const LONG_WAIT_SECONDS = 30 * 3600;

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const unix = (date: Date) => Math.round(date.getTime() / 1000);

/** Bir ET gününün seans kesitleri: ön seans başı, açılış, kapanış, akşam sonu. */
function sessionOf(day: string, closeMinutes: number) {
  const at = (minutes: number) => unix(etDateTimeToUtc(day, hhmm(minutes)));
  return {
    pre: at(SESSION_BOUNDS.preMarketOpen),
    open: at(SESSION_BOUNDS.regularOpen),
    close: at(closeMinutes),
    end: at(closeMinutes + AFTER_HOURS_MINUTES),
  };
}

const bands = (s: ReturnType<typeof sessionOf>, day: string): RailSegment[] => [
  ...(day >= OVERNIGHT_FIRST_SESSION
    ? [{ kind: "overnight" as const, from: unix(overnightOpenOf(day)), to: s.pre }]
    : []),
  { kind: "pre", from: s.pre, to: s.open },
  { kind: "regular", from: s.open, to: s.close },
  { kind: "after", from: s.close, to: s.end },
];

export function heroTimeline(status: MarketStatus, nowMs: number): HeroTimeline {
  const now = Math.floor(nowMs / 1000);
  /* Anlatılan seans (bugün ya da son kapanan). sessionDomain ile aynı
     kapanışı kullan. Olağan 16:00 varsayımı yarım günü uzatıyordu. */
  const current = sessionOf(status.sessionDate, quotedCloseMinutes(status));

  if (status.session === "pre-market" || status.session === "regular") {
    return {
      segments: bands(current, status.sessionDate),
      nightShare: 0,
      nightKind: null,
      openAt: current.open,
      closeAt: current.close,
      target: status.session === "regular" ? "close" : "open",
      day: status.sessionDate,
      sessionStart: current.pre,
    };
  }

  /* Sıradaki seans: açılışın ET günü ve o günün kapanışı (`nextClose`
     yarım günü zaten taşıyor; kapanış sonrasında ve kapalıyken ikisi de
     aynı günün zilleri). */
  const openParts = etParts(status.nextOpen);
  const nextDay = openParts.dateStr;
  const closeParts = etParts(status.nextClose);
  const next = sessionOf(nextDay, closeParts.dateStr === nextDay ? closeParts.minutes : SESSION_BOUNDS.regularClose);

  const segments: RailSegment[] = [];
  if (status.session === "after-hours") {
    segments.push({ kind: "after", from: current.close, to: current.end });
  }
  /* Gece bugünkü akşam seansının bittiği anda başlar. Kapalıyken "şimdi"
     ondan önce olamaz ama saat kayması ihtimaline karşı alt sınır — YALNIZ
     kapalıyken: kapanış sonrasında "şimdi" akşam bandının içinde ve alt
     sınır geceyi o banda bindiriyordu (kesitler üst üste, ölçüldü). */
  const nightFrom = status.session === "after-hours" ? current.end : Math.min(current.end, now);
  const upcoming = bands(next, nextDay);
  const start = upcoming[0]!.from;
  // Gece açıldığında hafta sonunun taralı alanı silinir. Ön seansa
  // geçerken eksen ve im artık yer değiştirmez. Günlük ara tam bir saat
  // ölçeğinde, yalnız uzun bekleme sabit payda görülür.
  const wait = status.overnightOpen ? 0 : Math.max(0, start - nightFrom);
  const pause = wait > 0 && wait <= 3600;
  if (wait) segments.push({ kind: "night", from: nightFrom, to: start });
  segments.push(...upcoming);
  const nightKind: NightKind | null = !wait ? null
    : pause ? "pause"
    : status.holiday && !status.tradingToday ? "holiday"
    : status.isWeekend ? "weekend"
    : wait > LONG_WAIT_SECONDS ? openParts.weekday === 1 ? "weekend" : "holiday"
    : "closed";

  return {
    segments,
    nightShare: !wait ? 0 : pause ? wait / (next.end - segments[0]!.from) : NIGHT_SHARE,
    nightKind,
    openAt: next.open,
    closeAt: next.close,
    target: "open",
    day: nextDay,
    sessionStart: next.pre,
  };
}

/**
 * Bir anın şeritteki yeri (0–1): gece kesiti sabit payında, öteki kesitler
 * ortak saat ölçeğinde. Şeridin dışındaki an uca yapışır.
 */
export function railPosition(segments: RailSegment[], nightShare: number, seconds: number): number {
  const timed = segments.reduce((sum, s) => (s.kind === "night" ? sum : sum + (s.to - s.from)), 0);
  const hasNight = segments.some((s) => s.kind === "night");
  const timedShare = hasNight ? 1 - nightShare : 1;
  let x = 0;
  for (const s of segments) {
    const width = s.kind === "night" ? nightShare : timed > 0 ? (timedShare * (s.to - s.from)) / timed : 0;
    if (seconds <= s.from) return x;
    if (seconds < s.to) return x + (width * (seconds - s.from)) / Math.max(1, s.to - s.from);
    x += width;
  }
  return Math.min(1, x);
}

/**
 * Telefonda şerit yalnız SEANS GÜNÜNDE (19 Aralık 2026, sahibinin sözü:
 * "karşılama ekranı çok karmaşık… anlaşılabilir, rahat bir şekilde
 * olmalı"). Hafta sonu ve tatilde şeridin sol beşte biri iki günü taralı
 * bir kesite sıkıştırıyor ve "Cmt 04:00 … 04:00 TR" uçlarıyla okunmuyordu;
 * o gün sorulan tek şey "ne zaman açılıyor", onu sayaç ve zil cümlesi
 * söylüyor. Hafta içi gece (bekleme ≤ 30 saat) ve gece seansı şeridi tutar:
 * sıradaki seans bugün ya da yarın sabah. Masaüstünde şerit her zaman var.
 */
export function railOnPhone(timeline: Pick<HeroTimeline, "nightKind">): boolean {
  return timeline.nightKind !== "weekend" && timeline.nightKind !== "holiday";
}
