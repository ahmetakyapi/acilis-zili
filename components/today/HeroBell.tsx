"use client";

import { useCallback, useEffect, useId, useState, type CSSProperties } from "react";
import { playBellSound, primeBellSound } from "@/components/sound/bell-sound";
import type { InkSceneName } from "@/lib/ink/scenes";
import { cn } from "@/lib/utils";
import { BELL_RANG_EVENT } from "./bell-event";
import { readBellEnergy } from "./bell-energy";
import styles from "./HeroBell.module.css";

/**
 * Kahraman zili bir DÜĞME (14 Ekim) — "Zili Çal".
 *
 * Zil süstü: `aria-hidden`, tıklamayı geçiriyordu. Sahibi onu "daha
 * kullanışlı" istedi ve sitenin adını taşıyan karakterin tek yapamadığı
 * şey çalmaktı. Tıklanınca `heroTap` sahnesi oynuyor (lib/ink/scenes.ts —
 * kırpma, kurulma, iki vuruş, kıvılcım); her basış tuvali yeniden kurup
 * sahneyi baştan oynatıyor (`key`), yani sabırsız parmak zili istediği
 * kadar çalabiliyor.
 *
 * - Tohum basış sayısından türetiliyor: her vuruşun fırça dokusu ve
 *   kıvılcım saçılımı bir öncekinden ince farklı — deterministik, ama
 *   mekanik değil.
 * - İlk sahne (seansa göre uyuyan/bekleyen/çalan zil) ilk basışa kadar
 *   aynen korunuyor; `delay` yalnızca o açılış sahnesinin (sayfayla
 *   birlikte gelen tek kendiliğinden oynayış) bekleme payı.
 * - Hareketi azaltan okuyucuda InkCanvas son kareyi basar: düğme görsel
 *   olarak sessiz kalır ama odak halkası ve ad ("Zili Çal") durur —
 *   davranış eksik değil, hareketsiz.
 * - Ekran okuyucu için tek ad `aria-label`; tuval `aria-hidden` kalıyor.
 * - SAYAÇ SIFIRA VARINCA da aynı zil çalıyor: Countdown `BELL_RANG_EVENT`
 *   yayınlıyor (gerekçe bell-event.ts) ve zil anında markanın karakteri
 *   kendisi vuruyor — yanda beliren ikinci bir zil yok.
 * - ŞİDDET GÜNDEN (24 Ekim): kapanıştan sonra ana sayfanın siluet şeridi
 *   (`home/SkylineStrip.tsx`; 25 Ekim'e kadar künye DaySeal) o günün
 *   tek yönlülüğünü yazıyor (`bellEnergy`, lib/day-poster.ts; köprü
 *   `bell-energy.ts`) ve vuruş sahnesi onunla kuruluyor (`makeHeroTap`).
 *   Sıfırken kayıttaki `heroTap` ile birebir aynı sahne.
 *   ŞİDDET BASIŞ ANINDA DONDURULUYOR (25 Ekim): ilk sürüm şiddete abone
 *   olup sahneyi `energy`ye bağlı kuruyordu; okur zile bastıktan SONRA
 *   künye gelip şiddeti yazınca yeni sahne nesnesi InkCanvas'ın etkisini
 *   yeniden kuruyor ve vuruş kendiliğinden bir daha oynuyordu ("sahne bir
 *   kez oynar"). Şimdi değer basışta okunup `tap`e yazılıyor; sahne yalnız
 *   yeni bir basışla değişiyor. Abonelik de gereksizleşti: şiddet bir
 *   çizim girdisi değil, basışın girdisi.
 * - SES (24 Ekim, varsayılan kapalı — components/sound/bell-sound.ts):
 *   basınca tıklamanın içinde çalıyor; sayaç sıfırlanınca yalnızca bu
 *   sayfada bir etkileşimle açılmış bağlam varsa. Sayfadaki ilk dokunuş ya
 *   da tuş, ayar açıksa bağlamı açıyor ki zil anı da duyulsun. Ayar
 *   kapalıyken bağlam hiç kurulmuyor (`primeBellSound` önce tercihe bakıyor).
 */
/* İlk çizimin karar kaydı yukarıda. 44–132 px aralığında yüzün birkaç
   pikseli vardı. Artık aynı dört sahne tek vektör çizimini paylaşır.
   Kapanışta üç Z, geçişte sayaca bakan gözler, ana seansta iki vuruş.
   İlk HTML yüzü taşır. Tuval, boyut gözlemcisi ve her karede yeniden
   çizim gerekmez. Anahtar yalnız çizimi yeniler, buton odağını korur. */
export function HeroBell({
  scene,
  label,
  className,
}: {
  /** Seansa göre açılış sahnesi — page.tsx seçiyor. */
  scene: Extract<InkSceneName, "heroSleep" | "heroWait" | "heroRing">;
  label: string;
  className?: string;
}) {
  /* Basış sayısı ve O BASIŞTAKİ şiddet (0…1; yalnız tamamlanmış seansın
     künyesi yazar). Sahne yalnız bu ikiliden kuruluyor. */
  const enamel = useId();
  const [tap, setTap] = useState({ count: 0, energy: 0, scene });
  /* Aynı açık sekme bir sonraki güne kalabilir. Önceki seansa ait vuruş
     ertesi gün yeniden oynatılmasın. */
  if (tap.scene !== scene) setTap({ count: 0, energy: 0, scene });
  const pose = tap.count ? "heroTap" : scene;
  const energy = tap.energy;
  const strike = useCallback((gesture: boolean) => {
    const amount = readBellEnergy();
    setTap((current) => ({ count: current.count + 1, energy: amount, scene }));
    playBellSound({ gesture, energy: amount });
  }, [scene]);
  useEffect(() => {
    const ring = () => strike(false);
    window.addEventListener(BELL_RANG_EVENT, ring);
    return () => window.removeEventListener(BELL_RANG_EVENT, ring);
  }, [strike]);
  useEffect(() => {
    const prime = () => {
      primeBellSound();
    };
    const options = { once: true, capture: true } as const;
    window.addEventListener("pointerdown", prime, options);
    window.addEventListener("keydown", prime, options);
    return () => {
      window.removeEventListener("pointerdown", prime, options);
      window.removeEventListener("keydown", prime, options);
    };
  }, []);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(styles.button, className)}
      onClick={() => strike(true)}
    >
      <svg
        key={`${pose}:${tap.count}`}
        className={styles.bell}
        viewBox="0 0 160 150"
        aria-hidden="true"
        focusable="false"
        data-scene={pose}
        style={{
          "--force": 1 + .4 * energy,
          "--reach": 1 + .15 * energy,
          "--flare": .9 + (tap.count % 5) * .05,
        } as CSSProperties}
      >
        <defs>
          <linearGradient id={enamel} x1="18%" y1="0%" x2="73%" y2="100%">
            <stop stopColor="var(--bell-light)" />
            <stop offset=".38" stopColor="var(--mark-stop-2)" />
            <stop offset="1" stopColor="var(--bell-deep)" />
          </linearGradient>
        </defs>
        {/* Ses dalgaları sabit eksende kalır. Gövdeyle birlikte dönmezler. */}
        {(pose === "heroTap" || pose === "heroRing") && (
          <g className={styles.waves}>
            <path d="M25 50q-13 19-4 40M135 50q13 19 4 40" />
            <path d="M25 50q-13 19-4 40M135 50q13 19 4 40" />
            {energy >= .5 && <path d="M25 50q-13 19-4 40M135 50q13 19 4 40" />}
          </g>
        )}
        <g className={styles.shell}>
          <circle className={styles.loop} cx="80" cy="27" r="10" />
          <g className={styles.clapper}>
            <circle cx="80" cy="118" r="12" fill="var(--mark-lip)" stroke="var(--brass)" strokeWidth="2" />
            <path className={styles.glint} d="M74 119q1 4 5 5" />
          </g>
          <path
            className={styles.body}
            fill={`url(#${enamel})`}
            d="M80 30c-21 0-34 15-36 37l-1 12c-1 9-5 16-12 22-5 5-2 13 5 13h88c7 0 10-8 5-13-7-6-11-13-12-22l-1-12c-2-22-15-37-36-37Z"
          />
          <path className={styles.glint} d="M55 63q3-16 18-21" />
          <path className={styles.lip} d="M41 105Q80 99 119 105" />
          <g className={styles.face}>
            {pose === "heroSleep" ? (
              <path d="M59 72q6 8 13 0m16 0q6 8 13 0" />
            ) : (
              <g className={styles.eyes}>
                <ellipse cx="66" cy="71" rx="4.5" ry="6" />
                <ellipse cx="94" cy="71" rx="4.5" ry="6" />
              </g>
            )}
            <path d="M71 85q9 10 18 0" />
          </g>
          {(pose === "heroTap" || pose === "heroRing") && (
            <g className={styles.hits}>
              <path d="M109 120l3 7m5-8 7 4m-24-3-2 6" />
              <path d="M51 120l-3 7m-5-8-7 4m24-3 2 6" />
            </g>
          )}
        </g>
        {pose === "heroSleep" && (
          <g className={styles.sleep}>
            <path d="M119 45h8l-8 8h8" />
            <path d="M128 29h11l-11 11h11" />
            <path d="M138 9h14l-14 14h14" />
          </g>
        )}
      </svg>
    </button>
  );
}
