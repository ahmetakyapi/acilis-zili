"use client";

import { useEffect, useId, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { ARC_HALF_ANGLE, arcShare } from "./bell-arc";
import styles from "./BellArc.module.css";

/**
 * ZİL YAYI — telefonun karşılama çizimi (2 Ocak 2027, sahibinin sözü:
 * "karşılama ekranı çok daha görsel, animasyonlu ve premium olmalı… kolay
 * anlaşılabilir").
 *
 * Bir önceki zilden sıradaki zile tek yay: dolu kısım geçen süre, uçtaki im
 * şu an. Zil yayın ortasında durur (page.tsx, aynı ızgara alanı). Telefonda
 * seans şeridinin yerini alır, yanına eklenmez ("2 tane timeline niye var",
 * 2 Aralık); tablet ve masaüstünde şerit sürer, yay basılmaz.
 *
 * Saatler burada yazmaz: hedefin saati hemen alttaki cümlede (BellLine).
 * Sunucu son kareyi basar; yay ve im açılışta bir kez, birlikte yürür.
 */
const R = 148;
const CX = 160;
const CY = 158;
const point = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(CX + R * Math.sin(a)).toFixed(2)} ${(CY - R * Math.cos(a)).toFixed(2)}`;
};
const ARC = `M ${point(-ARC_HALF_ANGLE)} A ${R} ${R} 0 0 1 ${point(ARC_HALF_ANGLE)}`;

export function BellArc({
  from,
  to,
  initialNowMs,
  labels,
  className,
}: {
  /** Önceki ve sıradaki zil (unix saniye). */
  from: number;
  to: number;
  initialNowMs: number;
  labels: { from: string; to: string };
  className?: string;
}) {
  const id = useId();
  const [nowMs, setNowMs] = useState(initialNowMs);
  /* Yarım dakikada bir: yayın bir pikseli hafta içi bile ~3 dakika. */
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const share = arcShare(from, to, nowMs / 1000);
  const angle = -ARC_HALF_ANGLE + share * 2 * ARC_HALF_ANGLE;

  return (
    <div className={cn(styles.arc, className)}>
      <svg viewBox="0 0 320 114" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={styles.skyTop} />
            <stop offset="1" className={styles.skyEnd} />
          </linearGradient>
          <linearGradient id={`${id}-ink`} gradientUnits="userSpaceOnUse" x1="21" y1="0" x2="299" y2="0">
            <stop offset="0" className={styles.inkFrom} />
            <stop offset="1" className={styles.inkTo} />
          </linearGradient>
        </defs>
        <path d={`${ARC} Z`} fill={`url(#${id}-sky)`} />
        <path d={ARC} className={styles.track} />
        <path
          d={ARC}
          pathLength={1}
          className={styles.fill}
          stroke={`url(#${id}-ink)`}
          style={{ strokeDashoffset: Number((1 - share).toFixed(4)) }}
        />
        <g className={styles.now} style={{ "--at": `${angle.toFixed(2)}deg`, "--start": `${-ARC_HALF_ANGLE}deg` } as CSSProperties}>
          <circle cx={CX} cy={CY - R} r="11" className={styles.halo} />
          <circle cx={CX} cy={CY - R} r="5.5" className={styles.dot} />
        </g>
      </svg>
      <p className={styles.ends} aria-hidden="true">
        <span>{labels.from}</span>
        <span>{labels.to}</span>
      </p>
    </div>
  );
}
