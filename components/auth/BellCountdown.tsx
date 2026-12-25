"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { TickingFigure } from "@/components/ui/TickingFigure";
import { countdownParts, type NextBell } from "@/lib/bell-countdown";
import styles from "./BellCountdown.module.css";

type Labels = { rang: string; days: string; hours: string; minutes: string; seconds: string };

/** Sıradaki zile saniyelik geri sayım. İlk çizim sunucunun anıyla; yalnız
 *  değişen rakam yuvarlanır. Ekran okuyucu saniyeleri duymaz, zilin saatini
 *  üstteki satırdan alır. */
export function BellCountdown({ bell, serverNow, line, labels }: { bell: NextBell; serverNow: number; line: ReactNode; labels: Labels }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const parts = countdownParts(bell.at, now);
  const rang = parts === null;
  /* Zil çalınca sahne bir kez tazelenir: sıradaki zil ve göğün rengi. Form
     istemcide durduğu için yazılanlar kalır. */
  const router = useRouter();
  useEffect(() => {
    if (!rang) return;
    const timer = setTimeout(() => router.refresh(), 4000);
    return () => clearTimeout(timer);
  }, [rang, router]);
  if (!parts) return <p className={styles.rang}>{labels.rang}</p>;
  const cells = [
    ...(parts.days > 0 ? [{ key: "d", value: String(parts.days), label: labels.days }] : []),
    { key: "h", value: String(parts.hours).padStart(2, "0"), label: labels.hours },
    { key: "m", value: String(parts.minutes).padStart(2, "0"), label: labels.minutes },
    { key: "s", value: String(parts.seconds).padStart(2, "0"), label: labels.seconds },
  ];
  return (<>
    {line}
    <div className={styles.countdown} aria-hidden="true">
      {cells.map((cell) => (
        <span key={cell.key} className={styles.cell} data-unit={cell.key}>
          <TickingFigure value={cell.value} direction="down" className={styles.cellFigure} />
          <span className={styles.cellLabel}>{cell.label}</span>
        </span>
      ))}
    </div>
  </>);
}
