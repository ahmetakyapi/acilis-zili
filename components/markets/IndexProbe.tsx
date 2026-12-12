"use client";

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Locale } from "@/lib/i18n/config";
import { displayZone, formatInZone, zoneDateKey, zoneTag } from "@/lib/session-clock";
import { formatEtDateCompact, formatPrice } from "@/lib/utils";
import { nearestBarIndex } from "./CompareTimeline";
import c from "./IndexCover.module.css";

/**
 * SVG ve eksen sunucuda kalır. Noktanın yüzdelik yeri aynı sparkFrame'den
 * geldiği için imleç, SVG'nin oranı değişse de eğrinin üstündedir. İki bar
 * arasında fiyat türetilmez. Gelecek saatler son bilinen işlemde kalır.
 */
export function IndexProbe({ points, label, hint, locale }: {
  points: { x: number; y: number; time: number; value: number }[];
  label: string;
  hint: string;
  locale: Locale;
}) {
  const id = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const xValues = useMemo(() => points.map((point) => point.x), [points]);
  const last = points.length - 1;
  if (last < 1) return null;
  const index = Math.min(picked ?? last, last);
  const point = points[index];
  const date = new Date(point.time * 1000);
  const zone = displayZone(locale);
  const day = formatEtDateCompact(zoneDateKey(date, zone), locale);
  const time = `${day} · ${formatInZone(date, zone)} ${zoneTag(locale).primary}`;
  const price = formatPrice(point.value, locale, { currency: true });

  function read(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    setPicked(nearestBarIndex(xValues, ((event.clientX - box.left) / box.width) * 100));
  }

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const to = ({
      ArrowLeft: index - 1, ArrowRight: index + 1,
      ArrowDown: index - 1, ArrowUp: index + 1,
      Home: 0, End: last, PageDown: index - 10, PageUp: index + 10,
    } as Record<string, number>)[event.key];
    if (event.key === "Escape") setPicked(null);
    else if (to !== undefined) {
      event.preventDefault();
      setPicked(Math.max(0, Math.min(last, to)));
    }
  }

  return (
    <>
      <span className="sr-only" id={id}>{hint}</span>
      <div
        className={c.probe}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-describedby={id}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={`${time}, ${price}`}
        onKeyDown={move}
        onFocus={() => setPicked(last)}
        onBlur={() => setPicked(null)}
        onPointerDown={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          read(event);
        }}
        onPointerMove={read}
        onPointerLeave={(event) => { if (event.pointerType === "mouse") setPicked(null); }}
        onPointerCancel={() => setPicked(null)}
      >
        {picked !== null && (
          <span aria-hidden className={c.probeMarks}>
            <i className={c.probeGuide} style={{ left: `${point.x}%` }} />
            <i className={c.probeDot} style={{ left: `${point.x}%`, top: `${point.y}%` }} />
            <span
              className={`${c.probeRead} numeral`}
              data-bottom={point.y < 50 || undefined}
              style={{ left: `${point.x}%`, translate: `-${point.x}% 0` }}
            >
              {time} <b>{price}</b>
            </span>
          </span>
        )}
      </div>
    </>
  );
}
