import type { CSSProperties } from "react";
import { ReadingMode } from "@/components/stories/ReadingMode";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile, Panel, PanelHeader } from "@/components/ui/primitives";
import type { NewsPulse } from "@/lib/feed-visuals";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { cn, directionOf, directionText, formatPercentPlain, formatPercentText } from "@/lib/utils";
import feed from "./NewsFeed.module.css";

/**
 * HABERLER'İN GÖRSEL KATMANI (25 Ekim, sahibinin isteği: "logo + başlık
 * listesi okunmuyor"). Saf görünüm; sayılar lib/feed-visuals.ts'te, seans
 * kanıtı sayfada (`dayChange` yalnız bu seansa ait işlemden gelir — CLAUDE.md
 * "Veri dürüstlüğü" 4). Yüzde yön renginde; sayım çubuğu markanın yumuşak
 * mavisi (büyüklük), doygun mavi yalnız etkileşimde; sayılar metin renginde.
 */

type Names = Record<string, { logoUrl?: string | null; name?: string | null } | undefined>;
type L = Dictionary["feedVisuals"]["news"];

/** Küçük yön rozeti — ok yönü söylüyor, sayı işaretsiz (çift işaret yok). */
export function DirectionFigure({ pct, locale, className }: { pct: number | null | undefined; locale: Locale; className?: string }) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  /* Yuvarlanan sıfır ok taşımaz, küçük ama görünür harekette ikinci
     basamak korunur. */
  const digits = Math.abs(pct) < 0.05 ? 2 : 1;
  const text = formatPercentPlain(pct, locale, digits);
  const direction = /[1-9]/.test(text) ? directionOf(pct) : "flat";
  return (
    <span className={cn("numeral", directionText(direction), feed.figure, className)}>
      {direction !== "flat" && <span aria-hidden className={feed.arrow}>{direction === "up" ? "▲" : "▼"}</span>}
      <span className="sr-only">{direction === "up" ? "+" : direction === "down" ? "−" : ""}</span>
      {text}
    </span>
  );
}

/**
 * Kapsam künyesi + "En Çok Konuşulan Şirketler" şeridi. Kart bir süzgeç
 * bağlantısı (`?sembol=`), `scroll={false}`: sayfa içi süzgeç kalıbı.
 * Çubuğun boyu o şirketin haber sayısının şeritteki en yükseğe oranı.
 */
export function NewsPulseStrip({
  pulse,
  scope,
  names,
  dayChange,
  labels,
  locale,
}: {
  pulse: NewsPulse;
  /** "Son 18 Saat · 60 Haber" — `pulseScope`. */
  scope: string | null;
  names: Names;
  dayChange: Record<string, number>;
  labels: L;
  locale: Locale;
}) {
  if (!scope || pulse.top.length === 0) return null;
  const max = Math.max(1, ...pulse.top.map((entry) => entry.count));
  return (
    <Panel aria-label={labels.stripTitle} className={feed.pulse}>
      {/* KAPSAM BAŞLIĞIN KÜNYESİ (29 Kasım 2026, Görsel Tur 9b; sahibinin
          onayı: "kalksın ve sadeleşsin"). Başlığın altında iki satırlık bir
          cümleydi (390'da 44 piksel); aynı iki sayı başlığın sağında tek
          künye. Alt satırdaki ipucu da tek cümleye indi (390'da üç → iki
          satır). Gerekçe `lib/feed-visuals.ts` → `pulseScope`. */}
      <PanelHeader title={labels.stripTitle} meta={scope} />
      {pulse.top.length > 0 && (
        <ol className={feed.companies} data-draw>
          {pulse.top.map((entry, index) => (
            <li key={entry.symbol} className={feed.companyItem} style={{ "--i": index } as CSSProperties}>
              <Link
                href={`/haberler?sembol=${encodeURIComponent(entry.symbol)}`}
                scroll={false}
                prefetch={false}
                className={feed.company}
                aria-label={[
                  labels.companyAria.replace("{symbol}", entry.symbol).replace("{n}", String(entry.count)),
                  dayChange[entry.symbol] !== undefined && formatPercentText(dayChange[entry.symbol], locale),
                ].filter(Boolean).join(", ")}
              >
                <span className={feed.companyHead}>
                  <LogoTile symbol={entry.symbol} logoUrl={names[entry.symbol]?.logoUrl} size="sm" />
                  <span className={feed.companyId}>
                    <span className={feed.companySymbol}>{entry.symbol}</span>
                    <span className={feed.companyName}>{names[entry.symbol]?.name ?? ""}</span>
                  </span>
                </span>
                <span className={feed.companyFoot}>
                  <span className={feed.companyCount}>
                    {entry.count === 1 ? labels.storyCountOne : labels.storyCount.replace("{n}", String(entry.count))}
                  </span>
                  <DirectionFigure pct={dayChange[entry.symbol]} locale={locale} />
                </span>
                <span className={feed.countLane} aria-hidden>
                  <span className={`bar-fill ${feed.countBar}`} style={{ "--share": entry.count / max } as CSSProperties} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <p className={feed.hint}>{labels.stripHint}</p>
    </Panel>
  );
}

/** Saatin boyu kendi grubu içindeki haber sayısıdır. Birden fazla
 * saati kapsayan durakların iki ucu da görünür. Katlı durak bağlantısı,
 * hedefiyle aynı FoldToggle altında ve aynı anda açılır. */
export function HourNav({ stops, labels, compactLabel }: {
  stops: { id: string; count: number; date: string; time: string; folded: boolean; newDay: boolean }[];
  labels: L;
  compactLabel: string;
}) {
  const peak = Math.max(1, ...stops.map((stop) => stop.count));
  return (
    <div className={feed.tools}>
      {stops.length > 1 && (
        <nav className={feed.stops} aria-label={labels.timelineLabel} data-draw>
          {stops.map((stop) => {
            const count = stop.count === 1 ? labels.storyCountOne : labels.storyCount.replace("{n}", String(stop.count));
            const label = `${stop.date} · ${stop.time} · ${count}`;
            return (
              <a
                key={stop.id}
                href={`#${stop.id}`}
                data-fold={stop.folded || undefined}
                className={feed.stop}
                aria-label={label}
                title={label}
              >
                <span className="numeral">
                  {stop.newDay && <b className={feed.stopDay}>{stop.date}</b>}
                  {stop.time}
                </span>
                <span className="value-lane" aria-hidden>
                  <i className="value-bar bar-fill" style={{ left: 0, width: `${100 * stop.count / peak}%` }} />
                </span>
              </a>
            );
          })}
        </nav>
      )}
      <ReadingMode label={compactLabel} />
    </div>
  );
}

/** Saat başlığı — zaman çizgisinin durağı. */
export function HourHead({
  id,
  from,
  to,
  dayOffset,
  dayLabel,
  showDay = true,
  count,
  labels,
}: {
  id: string;
  from: string;
  to: string | null;
  dayOffset: number;
  dayLabel: string;
  /** Gün adı yalnız günün ilk durağında (28 Kasım, Görsel Tur 7); ötekilerde
   *  ekran okuyucuya kalır, gözden kalkar. */
  showDay?: boolean;
  count: number;
  labels: L;
}) {
  const day = dayOffset === 0 ? labels.today : dayOffset === -1 ? labels.yesterday : dayLabel;
  return (
    <h2 id={id} className={feed.hourHead} data-ink="plain">
      <span className={feed.hourClock} data-range={to ? "" : undefined}>
        {from}
        {to && <span className={feed.hourTo}>-{to}</span>}
      </span>
      <span className={showDay ? feed.hourDay : "sr-only"}>{day}</span>
      <span className={feed.hourCount}>
        {count === 1 ? labels.storyCountOne : labels.storyCount.replace("{n}", String(count))}
      </span>
    </h2>
  );
}
