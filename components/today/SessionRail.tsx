"use client";

import { useEffect, useMemo, useState } from "react";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import { etDateTimeToUtc } from "@/lib/market-hours";
import { formatInZone } from "@/lib/session-clock";
import { requestFlowSelect, useFlowSnapshot } from "./day-flow-store";
import { railPosition, type RailSegment } from "./hero-timeline";
import styles from "./SessionRail.module.css";

/** Şeridin ilerleme adımı: saniye geri sayımda, şerit dakikanın işi. */
const TICK_MS = 60_000;
/** Rozetin taban eni ("01 15:30"): numara + saat + dolgu, 13 punto. */
const MARKER_WIDTH_PX = 62;
/** Aynı dakikada birden çok olay varsa rozete eklenen "+n"in eni. */
const MARKER_MORE_PX = 20;
/** İki rozetin kenarları arasındaki en küçük nefes. */
const MARKER_AIR_PX = 6;
/** Uçtaki saat yazısının eni ("03:00"). */
const END_LABEL_PX = 38;

/**
 * İşaretlerin eksendeki yeri — çakışanlar İTİLİR, saatleri kaymaz.
 * Gün akışının eski şeridindeki iki geçişli algoritmanın aynısı (orada
 * gerekçesi ölçülerle yazılıydı: 14:00 ile 14:30 telefonda 14 piksel
 * arayla düşüyor, rozetler birbirinin rakamını kesiyordu). Çentik gerçek
 * saatte kalır, kayan yalnızca rozet.
 *
 * ARALIK ROZETİN KENDİ ENİNDEN (10 Kasım). Merkezden merkeze sabit 68
 * pikseldi ve yalnız "01 15:30" rozetine (62) göreydi; "+1" taşıyan rozet
 * 78 piksel: canlıda (10 Kasım, 1440) "01 16:00" ile "02 16:30 +1" yan
 * yana 0 piksel arayla, tek bir kutu gibi duruyordu (kenarlar 294 / 294).
 * Artık komşu iki rozetin yarı enleri + 6 piksel nefes (enler tahmini:
 * 62, "+n" ile 82; gerçek rozet 1–2 piksel dar). Ölçüm (sahte veri, 1440,
 * 16:00 · 16:30 +1 · 17:15 kümesi): rozetler arası 8 ve 9 piksel.
 */
function spread(points: number[], width: number, widths: number[]): number[] {
  if (width <= 0) return points.map((p) => p * width);
  const order = points.map((p, i) => ({ i, x: p * width, w: widths[i] ?? MARKER_WIDTH_PX })).sort((a, b) => a.x - b.x);
  const gap = (a: { w: number }, b: { w: number }) => (a.w + b.w) / 2 + MARKER_AIR_PX;
  for (let k = 1; k < order.length; k++) order[k]!.x = Math.max(order[k]!.x, order[k - 1]!.x + gap(order[k - 1]!, order[k]!));
  for (let k = order.length - 1; k >= 0; k--) {
    const half = order[k]!.w / 2;
    const ceiling = k === order.length - 1 ? width - half : order[k + 1]!.x - gap(order[k]!, order[k + 1]!);
    order[k]!.x = Math.max(half, Math.min(order[k]!.x, ceiling));
  }
  const out = new Array<number>(points.length);
  for (const item of order) out[item.i] = item.x;
  return out;
}

type SessionRailLabels = {
  /** Şeridin adı — "Piyasa Saatleri". */
  name: string;
  selectEvent: string;
  /** Eksenin iki ucu, okuyucunun saatiyle: "11:00", "03:00 TR"; gece varsa sol uç gün adıyla ("Cmt 04:00"). */
  start: string;
  end: string;
  /** Gece ile gösterilen seans arasındaki sınırın saati ("12:00"); gece yoksa yok. */
  boundary?: string;
  /** Zil çentiklerinin adı ve saati: "Açılış 16:30", "Kapanış 23:00". */
  open: string;
  close: string;
  /** Bantların adı — "Ön Seans", "Seans", "Akşam Seansı". */
  bands?: { overnight: string; pre: string; regular: string; after: string };
  /** Gece kesitinin adı — "Piyasa Kapalı", "Hafta Sonu", "Resmî Tatil", "Gece Seansı". */
  night?: string;
};

/**
 * ZİL ŞERİDİ — geri sayımın altında, sayacın saydığı aralığın kendisi.
 *
 * Gün şeridi eskiden "Bugünün Akışı" panelinin içindeydi: 1440'ta 623
 * piksellik panelin 190 pikseli şeritti ve açılış/kapanış saatleri ilk
 * ekranda İKİ KEZ yazıyordu (zil künyesinde ve şeridin üstünde). Kahramanın
 * zaten saydığı şey bu eksenin bir noktası; şerit oraya, sayacın altına
 * taşındı ve zil künyesinin iki kıl çizgisinin yerini aldı.
 *
 * TEK ŞERİT (2 Aralık 2026, sahibinin sözü: "2 tane timeline niye var").
 * Kapalı piyasada şeridin altında ikinci bir "Kapanıştan Açılışa" çizgisi
 * duruyordu (31 Ekim, WaitLine) ve üstteki şerit DÜNKÜ seansı baştan sona
 * dolu gösteriyordu. Artık kesitler `hero-timeline.ts`ten geliyor: şerit
 * hep sayacın gittiği seansı tam gösterir, öncesindeki bekleme (kapanış
 * sonrası, gece, hafta sonu, tatil) solda sabit enli, taralı bir "gece"
 * kesiti; "şimdi" imi hangi kesitteyse orada, şimdi ile sayacın hedefi
 * arası çerçeveli ("kalan"). Sayaç kalanı rakamla, şerit aynı aralığı
 * yerle söylüyor — iki çizgi değil, bir çizgi. WaitLine ve CSS'i silindi.
 *
 * Geometri markanın ağız çubuğu: 10 piksel boy (8'di; tek şerit kaldı,
 * bir kademe kalınlaştı), yarıçap boyun yarısı. Seansın kendi saat ekseni
 * 04:00–20:00 ET (erken kapanışta 17:00), yani seans içinde endeks
 * kartlarındaki kıvılcım çizgileriyle AYNI eksen (`sessionDomain`). Ön
 * seans ve kapanış sonrası çukur tonda, asıl seans mavinin %30'u, geçen
 * kısım düz mavi; gece taralı.
 *
 * "Şimdi" dakikada bir ilerliyor (600 ms, marka eğrisi); azaltılmış
 * harekette geçiş yok. Olay işaretleri gün akışının kendi fotoğrafından
 * (`day-flow-store`) ve yalnızca şeridin gösterdiği günse — gece kesiti
 * geldiğinden beri kapalı piyasada da çıkabiliyorlar: şerit artık sıradaki
 * seansı gösteriyor, akış da çoğu zaman o günün takvimi. Telefonda işaret
 * düğmesi yok, çentik var — 350 piksele sıkışmış rozetler gün akışında bir
 * kez denenip kaldırılmıştı.
 */
export function SessionRail({
  segments,
  nightShare,
  openAt,
  closeAt,
  sessionStart,
  day,
  live,
  target,
  initialNowMs,
  zone,
  labels,
}: {
  /** Sıralı, bitişik kesitler (unix saniye) — `heroTimeline`. */
  segments: RailSegment[];
  /** Gece kesitinin şeritteki payı (0–1). */
  nightShare: number;
  openAt: number;
  closeAt: number;
  /** Gösterilen seansın ön seans başı (gece ile seansın sınırı). */
  sessionStart: number;
  /** Gösterilen seansın ET günü. */
  day: string;
  /** Seans (ön, asıl ya da sonrası) sürüyor mu — nabız yalnızca o zaman. */
  live: boolean;
  /** Sayacın saydığı zil: seans içinde kapanış, öteki her an açılış. */
  target: "open" | "close";
  initialNowMs: number;
  /** Okuyucunun saat dilimi — olay rozetindeki saat onunla yazılır. */
  zone: string;
  labels: SessionRailLabels;
}) {
  const [nowMs, setNowMs] = useState(initialNowMs);
  const [width, setWidth] = useState(0);
  const [axis, setAxis] = useState<HTMLDivElement | null>(null);
  const reduced = useMotionPreference();
  const snapshot = useFlowSnapshot();

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      if (!document.hidden) setNowMs(Date.now());
      timer = window.setTimeout(tick, TICK_MS - (Date.now() % TICK_MS) + 50);
    };
    const resume = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    timer = window.setTimeout(tick, 0);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);

  useEffect(() => {
    if (!axis || typeof ResizeObserver === "undefined") return;
    const sync = () => setWidth(axis.clientWidth);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(axis);
    return () => observer.disconnect();
  }, [axis]);

  const first = segments[0]!.from;
  const lastTo = segments[segments.length - 1]!.to;
  const at = (seconds: number) => railPosition(segments, nightShare, seconds);
  const nowSeconds = nowMs / 1000;
  const nowFraction = at(nowSeconds);
  const showNow = nowSeconds >= first && nowSeconds <= lastTo;
  const open = at(openAt);
  const close = at(closeAt);
  const targetAt = target === "open" ? openAt : closeAt;
  const hasNight = segments.some((segment) => segment.kind === "night");
  const overnight = segments.find(segment => segment.kind === "overnight");
  const sessionX = at(sessionStart);

  /* Aynı dakikadaki olaylar TEK işaret: numara ilkinin, "+n" kalanların.
     Yer şeridin kesitlerinden (`railPosition`); seansın dışındaki saat
     seansın ucuna yapışır. */
  const groups = useMemo(() => {
    if (!snapshot || snapshot.dateEt !== day) return [];
    const byTime = new Map<string, { id: string; index: number; title: string; released: boolean }[]>();
    snapshot.events.forEach((event, index) => {
      if (!event.timeEt) return;
      const list = byTime.get(event.timeEt) ?? [];
      list.push({ id: event.id, index, title: event.title, released: event.status !== "scheduled" });
      byTime.set(event.timeEt, list);
    });
    return [...byTime.entries()]
      .map(([time, events]) => {
        const seconds = etDateTimeToUtc(day, time).getTime() / 1000;
        const clamped = Math.max(overnight?.from ?? sessionStart, Math.min(lastTo, seconds));
        return { time, events, at: railPosition(segments, nightShare, clamped) };
      })
      .sort((a, b) => a.at - b.at);
  }, [snapshot, day, segments, nightShare, overnight, sessionStart, lastTo]);
  const xs = useMemo(
    () =>
      spread(
        groups.map((group) => group.at),
        width,
        groups.map((group) => MARKER_WIDTH_PX + (group.events.length > 1 ? MARKER_MORE_PX : 0)),
      ),
    [groups, width],
  );
  /* Uca yaslanan olay rozeti eksenin uç saatini örtüyordu; değen yazı
     çizilmez, saati rozet zaten söylüyor. */
  const near = MARKER_WIDTH_PX / 2 + END_LABEL_PX;
  const startCovered = width > 0 && xs.some((x) => x < near);
  const endCovered = width > 0 && xs.some((x) => x > width - near);

  function choose(id: string) {
    requestFlowSelect(id);
    document.getElementById("gunun-akisi")?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
  }

  const pct = (value: number) => `${(value * 100).toFixed(3)}%`;
  /* Giriş gecikmesi işaretin yatay konumundan (CSS `--x`, SessionRail.module.css
     → "İŞARETLER FIRÇAYI İZLER"): çizgi oraya varınca işaret beliriyor. */
  const markAt = (value: number, extra?: Record<string, string>) =>
    ({ ...extra, "--x": value.toFixed(3) }) as React.CSSProperties;

  /* SAAT CETVELİ (26 Eylül). Şerit düz bir çubuktu; saat ekseni olduğu
     yalnızca iki uçtaki saatten anlaşılıyordu. Altında her tam saatte ince
     bir çentik, seansın başından itibaren dört saatte bir uzun çentik —
     şerit bir saat ölçeği gibi okunuyor. Tam saat ET'de hesaplanıyor; TR
     ile fark tam saat olduğu için çentikler okuyucunun saatinde de tam
     saate düşüyor. Gece kesitinde cetvel YOK (2 Aralık 2026): orada ölçek
     sıkıştırılmış, çentik yalan söylerdi; kesit taralı. */
  const hours: { at: number; major: boolean }[] = [];
  const seen = new Set<number>();
  for (const segment of segments) {
    if (segment.kind === "night") continue;
    for (let s = Math.ceil(segment.from / 3600) * 3600; s <= segment.to; s += 3600) {
      if (seen.has(s)) continue;
      seen.add(s);
      hours.push({ at: at(s), major: Math.round((s - sessionStart) / 3600) % 4 === 0 });
    }
  }
  /* "KALAN" ÇERÇEVESİ (2 Aralık 2026): şimdi ile sayacın hedefi arası.
     Sayacın rakamları bu aralığın uzunluğu; çerçeve onun şeritteki yeri. */
  const remaining = showNow && nowSeconds < targetAt ? { from: nowFraction, to: at(targetAt) } : null;

  return (
    <div className={styles.rail} role="group" aria-label={labels.name} data-extended={overnight ? "" : undefined}>
      <span className="sr-only">{labels.open} · {labels.close} · {zone}</span>
      {/* ZİLLERİN ADI ÇENTİĞİN ÜSTÜNDE (24 Eylül). Şeritte iki çentik vardı
          ama hangisinin açılış hangisinin kapanış olduğunu hiçbir şey
          söylemiyordu; okuyucu üç bandın (ön seans, seans, kapanış sonrası)
          anlamını tahmin etmek zorundaydı. Adlar çentiğin tam üstünde,
          sayacın saydığı zil koyu. Saatler okuyucunun saatiyle. */}
      <div className={styles.bells} aria-hidden="true">
        <span data-label className={`${styles.bellLabel} ${styles.mark}`} data-target={target === "open" || undefined} style={markAt(open, { left: pct(open) })}>
          {labels.open}
        </span>
        <span data-label className={`${styles.bellLabel} ${styles.mark}`} data-target={target === "close" || undefined} style={markAt(close, { left: pct(close) })}>
          {labels.close}
        </span>
        {/* BANT ADLARI — ön seans kendi bandının başına, akşam sağa yaslı
            (zil adlarıyla çakışmasın diye), seans bandının ortasında; gece
            kesitinin adı kesitin başına yaslı (dar şeritte de görünür;
            ortalanınca 390'da kesitin 64 pikseline sığmıyordu). Dar
            şeritte öteki bant adları gizli:
            350 pikselde zil adlarının üstüne biniyorlar (CSS). Kapanış
            sonrasında bugünün akşam bandı adsız — "şimdi" orada, seans
            çipi zaten söylüyor. GECE VARKEN AKŞAM BANDI ADSIZ (2 Aralık 2026): seans
            şeridin %80'ine sıkışınca "Akşam Seansı" 1440'ta ve 1024'te
            "Kapanış 00:00" adının üstüne biniyordu (ölçüldü); yarının akşam
            seansı o anın sorusu değil. */}
        {segments.map((segment, index) => {
          const name = segment.kind === "night" ? labels.night : labels.bands?.[segment.kind];
          if (!name) return null;
          // Dar bir saatlik araya metin sığmaz. Gece ve ön seansın
          // arasındaki sınır alt eksende, ikisi de aynı saat ölçeğinde.
          if (overnight && (segment.kind === "regular" || segment.kind === "after" ||
            (segment.kind === "night" && nightShare < 0.1))) return null;
          if (segment.kind === "after" && (index !== segments.length - 1 || hasNight)) return null;
          const from = at(segment.from);
          const to = at(segment.to);
          const align = segment.kind === "pre" || segment.kind === "night" || segment.kind === "overnight" ? "start" : segment.kind === "after" ? "end" : "center";
          const x = align === "start" ? from : align === "end" ? to : (from + to) / 2;
          return (
            <span
              key={`label-${segment.kind}-${index}`}
              data-label
              className={`${styles.bandLabel} ${styles.mark}`}
              data-align={align}
              data-kind={segment.kind}
              style={markAt(x, align === "end" ? { right: pct(1 - x) } : { left: pct(x) })}
            >
              {name}
            </span>
          );
        })}
      </div>
      <div ref={setAxis} className={styles.axis}>
        {/* Kesitler, her biri kendi dolgusuyla: ön seans ve kapanış sonrası
            yarı tonda dolar, asıl seans tam mavi — endeks kartlarındaki
            kıvılcım çizgisinin açılıştan önceki yarı tonuyla aynı dil. Tek
            bir düz dolgu, akşam seansında şeridi baştan sona tek renk bir
            ilerleme çubuğuna çeviriyordu ve seansın nerede olduğu
            okunmuyordu (1440, 17:28 NY'de ölçüldü). Gece taralı, geçen
            kısmı sessiz mavi. */}
        <div aria-hidden="true" className={styles.track}>
          {segments.map((segment, index) => {
            const from = at(segment.from);
            const to = at(segment.to);
            const share =
              segment.to > segment.from
                ? Math.max(0, Math.min(1, (nowSeconds - segment.from) / (segment.to - segment.from)))
                : 0;
            return (
              <span
                key={`${segment.kind}-${index}`}
                className={styles.band}
                data-band={segment.kind}
                style={{ left: pct(from), width: pct(to - from) }}
              >
                <span
                  className={styles.elapsed}
                  data-still={reduced || undefined}
                  style={{ transform: `scaleX(${share.toFixed(4)})` }}
                />
              </span>
            );
          })}
        </div>
        {remaining && (
          <span
            aria-hidden="true"
            className={styles.remaining}
            data-still={reduced || undefined}
            style={{ left: pct(remaining.from), width: pct(Math.max(0, remaining.to - remaining.from)) }}
          />
        )}
        {/* Zil çentikleri gerçek saatte; sayacın saydığı zil koyu ve uzun. */}
        <span aria-hidden="true" className={`${styles.bell} ${styles.mark}`} data-target={target === "open" || undefined} style={markAt(open, { left: pct(open) })} />
        <span aria-hidden="true" className={`${styles.bell} ${styles.mark}`} data-target={target === "close" || undefined} style={markAt(close, { left: pct(close) })} />
        {hours.map((hour) => (
          <span
            aria-hidden="true"
            key={`hour-${hour.at}`}
            className={`${styles.hour} ${styles.mark}`}
            data-major={hour.major || undefined}
            style={markAt(hour.at, { left: pct(hour.at) })}
          />
        ))}
        {showNow && (
          <span
            aria-hidden="true"
            className={styles.now}
            data-live={live || undefined}
            data-still={reduced || undefined}
            /* Dakika parite biti: her tikte 0↔1 döner ve halka bir kez
               atar (CSS "NABIZ VERİYLE ATAR"). */
            data-beat={Math.floor(nowMs / TICK_MS) % 2}
            style={{ left: pct(nowFraction) }}
          />
        )}
        {groups.map((group) => (
          <span
            aria-hidden="true"
            key={`tick-${group.time}`}
            className={`${styles.tick} ${styles.mark}`}
            data-released={group.events.some((event) => event.released) || undefined}
            style={markAt(group.at, { left: pct(group.at) })}
          />
        ))}
      </div>
      <div className={styles.lane}>
        <span data-label className={`numeral ${styles.end} ${styles.mark}`} data-covered={startCovered || undefined} style={markAt(0)}>{labels.start}</span>
        {labels.boundary && (hasNight || overnight) && (
          <span data-label className={`numeral ${styles.end} ${styles.boundary} ${styles.mark}`} style={markAt(sessionX, { left: pct(sessionX) })}>
            {labels.boundary}
          </span>
        )}
        {groups.map((group, index) => {
          const firstEvent = group.events[0]!;
          const x = width > 0 ? xs[index]! : null;
          return (
            <button
              key={group.time}
              type="button"
              className={`${styles.marker} ${styles.mark}`}
              data-released={group.events.some((event) => event.released) || undefined}
              style={markAt(group.at, x === null ? { left: pct(group.at) } : ({ left: `${x}px` } as unknown as Record<string, string>))}
              onClick={() => choose(firstEvent.id)}
              aria-label={`${labels.selectEvent}: ${group.events.map((event) => event.title).join(", ")}`}
              title={group.events.map((event) => event.title).join(", ")}
            >
              {/* NUMARA + SAAT (24 Eylül). Rozet yalnızca "01", "02" diyordu:
                  aşağıdaki Bugünün Akışı listesinin sıra numarası, ama şeritte
                  neyi işaret ettiği okunmuyordu. Saat eklenince rozet kendini
                  anlatıyor ("01 · 15:30" — o saatte bir olay var); numara
                  listeyle bağı koruyor, tıklamak o satıra götürüyor. */}
              <small className="numeral">{String(firstEvent.index + 1).padStart(2, "0")}</small>
              <span className="numeral">{formatInZone(etDateTimeToUtc(day, group.time), zone)}</span>
              {group.events.length > 1 && <small className="numeral">+{group.events.length - 1}</small>}
            </button>
          );
        })}
        <span data-label className={`numeral ${styles.end} ${styles.mark}`} data-covered={endCovered || undefined} style={markAt(1)}>{labels.end}</span>
      </div>
    </div>
  );
}
