import type React from "react";
import { cn } from "@/lib/utils";
import { verdictStroke, type VerdictKey } from "@/lib/analysis";
import { RollingFigure } from "@/components/ui/RollingFigure";
import styles from "@/components/earnings/EarningsReport.module.css";

/**
 * 0–100 skor halkası.
 *
 * Sayı SVG `<text>` değil, üstüne bindirilmiş HTML katmanı: SVG metni font
 * yüklenene kadar ölçüsüz kalıyor ve halkanın içinde kayıyordu. HTML katmanı
 * aynı yazı tipini sayfanın geri kalanıyla birlikte alıyor.
 *
 * Renk tek başına anlam taşımasın diye halka hiçbir yerde yalnız durmuyor —
 * yanında ya da altında daima AL/TUT/SAT yazısı var.
 *
 * Halka her yerde görüşün çizim tonunda (`verdictStroke` → `--verdict-*`).
 * Görüş turunda bilanço karnesi için mürekkep seçeneği (`tone="ink"`)
 * eklenmişti; 25 Ekim renk kararıyla kalktı — aynı skor teknik ekranda
 * renkli, bilançoda gri duruyordu.
 */
export function ScoreRing({
  score,
  verdict,
  size = 64,
  showDenominator = false,
  roll = false,
  className,
}: {
  score: number;
  verdict: VerdictKey;
  size?: number;
  /** "/ 100" alt satırı — yalnızca 60px üstü halkalarda okunuyor. */
  showDenominator?: boolean;
  /** Skor halkayla birlikte yuvarlanarak otursun (14 Ekim) — YALNIZCA ilk
      ekrandaki kapak halkası için (RollingFigure'ın kendi kuralı: yükleme
      animasyonu, görünüme giriş değil). Halka 0,9 sn kendini çizerken sayı
      donuk duruyordu; dolan ölçüyle sonucu baştan söyleyen sayı iki ayrı
      tempoydu. Liste halkaları `false` kalır. */
  roll?: boolean;
  className?: string;
}) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.min(100, Math.max(0, score)) / 100) * circumference;

  /* BOY BİR DEĞİŞKENDEN OKUNUYOR (24 Eylül). Bilanço kapağı halkayı
     masaüstünde 80, telefonda 56 piksel istiyor ve ikisi aynı düğüm:
     iki halka basıp birini gizlemek skoru ekran okuyucuya iki kez
     okuturdu. Kap `--score-ring-size` verirse o geçerli, vermezse `size`;
     değişken satır içi stilde değil üst kapta tanımlandığı için bir medya
     sorgusu onu değiştirebiliyor. Ölçek eşikleri (`size >= 96`) prop'a
     bakmaya devam ediyor. */
  const box = `var(--score-ring-size, ${size}px)`;

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: box, height: box }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 64 64"
        className={cn("block", size >= 96 && styles.scoreDial)}
        aria-hidden
      >
        {size >= 96 && Array.from({ length: 50 }, (_, index) => (
          <line
            key={index}
            x1="32"
            y1={index % 5 === 0 ? "0.5" : "1.2"}
            x2="32"
            y2={index % 5 === 0 ? "3" : "2.4"}
            stroke="var(--line-strong)"
            strokeWidth={index % 5 === 0 ? "0.75" : "0.4"}
            transform={`rotate(${index * 7.2} 32 32)`}
          />
        ))}
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth={size >= 96 ? 3 : 6}
        />
        {/* Halka kendini çiziyor — kural globals.css → .ring-fill. Çevre CSS
            değişkeniyle geçiyor ki keyframe ölçmeden başlangıç ofsetini bilsin. */}
        <circle
          className="ring-fill"
          style={{ "--ring-circumference": circumference } as React.CSSProperties}
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={verdictStroke(verdict)}
          strokeWidth={size >= 96 ? 3 : 6}
          strokeLinecap="round"
          strokeDasharray={`${filled.toFixed(1)} ${circumference.toFixed(1)}`}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn("figure leading-none text-strong", size >= 96 ? "font-bold" : "font-semibold")}
          /* "/ 100" KALKTI (31 Ekim, sahibinin isteği: "81 yazsak da anlamlı").
             Halkanın kendisi 100 üzerinden dolan bir ölçü; sayının altına
             paydayı yazmak aynı şeyi ikinci kez söylüyordu. Payda yokken
             sayı halkanın içini daha çok dolduruyor. */
          style={{ fontSize: `calc(${box} * ${showDenominator ? 0.27 : 0.34})` }}
        >
          {roll ? <RollingFigure value={String(score)} delayMs={200} /> : score}
        </span>
        {/* 11 piksel (`text-tiny`): "/ 100" bir sözcük gibi okunuyor;
            `--text-micro` yalnızca metin OLMAYAN yerde (globals.css). 10 piksel
            de halkanın içinde, skorun dev puntosunun yanında okunmuyordu. */}
        {showDenominator && (
          <span data-ring-denominator className="mt-px text-tiny font-semibold text-muted">
            / 100
          </span>
        )}
      </div>
    </div>
  );
}
