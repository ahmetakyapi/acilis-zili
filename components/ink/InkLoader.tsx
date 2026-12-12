"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import type { InkSceneName } from "@/lib/ink/scenes";
import { BrandWord } from "@/components/brand/BellMark";
import { InkCanvas } from "./InkCanvas";
import styles from "./InkLoader.module.css";

/**
 * Gezinme beklemesinin kartı — hedefe göre seçilmiş KISA FİLM (31 Ekim).
 *
 * SAHNE HIZLANDIRILMIŞ (`LOADER_RATE`). Kart ancak gezinme 420 ms'yi
 * geçince çıkıyor ve çoğu bekleyiş bir-iki saniyede bitiyor; yazıldığı
 * hızda oynayan bir sahnenin yalnızca ilk çizgileri görünürdü.
 *
 * İKİ PERDE, DONMA YOK. Sahne son karesinde durup bekliyordu; uzun bir
 * bekleyişte kart donmuş bir resim gibi kalıyor, okuyucu "takıldı" sanıp
 * yeniden tıklıyordu (sahibinin itirazı: "kısa film gibi ilerlesin").
 * Birinci perde hedefin sahnesi (habere giderken pres, bilançoya terazi);
 * o bitince ikinci perde: çalan zil, döngülü — sahnelerin "dönmez" kuralının
 * belgeli tek istisnası olan yükleme göstergesi (lib/ink/scenes.ts →
 * `loop`). Perdeler arası geçiş çapraz sönme.
 *
 * YAZI DA İLERLİYOR, YÜZDE DEĞİL. Perde yazıları süreye bağlı (`PHASE_AT`):
 * kaç saniye geçtiğini söyler, ne kadar kaldığını değil — bilmediğimiz bir
 * şeyi ilerleme gibi çizmek veri dürüstlüğüyle çelişirdi. Yazının altındaki
 * film şeridi perdeleri sayar (hangi perdedeyiz), kalanı ölçmez.
 *
 * Hareketi azaltana tek kare ve ilk yazı: tuval son kareyi basıyor
 * (InkCanvas), yazı değişmiyor. Etiket `status` rolüyle okunuyor; tuval
 * süs, `aria-hidden`.
 */
const LOADER_RATE = 1.5;
/* 13 Aralık: Bir isteğin sunucuda hangi adımda olduğu bilinmiyor.
   Eski PHASE_AT şeridinden yalnızca uzun bekleme mesajını tutuyoruz.
   Dört kez/saniye uyanan sayaç yerine bir eşik ve tuvalin gerçek bitişi.
   Böylece arka plan sekmesinde duran ilk film, süresi doldu sanılıp
   ikinci filme atlamaz. Rota bittiğinde hiçbir süre beklenmez. */
const LONG_WAIT_MS = 9000;

type Props = {
  scene: InkSceneName;
  label: string;
  phases?: readonly string[];
  brand: string;
};

export function InkLoader(props: Props) {
  /* Beklerken başka bir hedef seçilirse önceki sahnenin bitişi
     yeni filmin başlangıcını atlamamalı. */
  return <RouteFilm key={props.scene} {...props} />;
}

function RouteFilm({ scene, label, phases, brand }: Props) {
  const reduced = useMotionPreference();
  const [longWait, setLongWait] = useState(false);
  const [act, setAct] = useState<"scene" | "transition" | "ringing">("scene");
  const pendingLabel = phases?.[3];
  useEffect(() => {
    if (reduced || !pendingLabel || longWait) return;
    const timer = window.setTimeout(() => setLongWait(true), LONG_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [reduced, pendingLabel, longWait]);
  const caption = !reduced && longWait && pendingLabel ? pendingLabel : phases?.[0] || label;
  const showBell = !reduced && act !== "scene";

  return (
    <div className={styles.card} role="status" aria-live="polite" aria-atomic="true">
      <span className={styles.brand} aria-hidden>
        <Image src="/art/acilis-zili.webp" alt="" width={34} height={34} unoptimized className={styles.icon} />
        <BrandWord name={brand} />
      </span>
      <span className={styles.stage} aria-hidden>
        {(!showBell || act === "transition") && (
          <span
            className={styles.scene}
            data-out={showBell || undefined}
            onTransitionEnd={(event) => {
              /* İki tuval yalnızca çapraz sönme boyunca üst üste.
                 Biten tuvalin tema ve görünürlük dinleyicileri de kalkar. */
              if (event.propertyName === "opacity" && showBell) setAct("ringing");
            }}
          >
            <InkCanvas scene={scene} seed={13} rate={LOADER_RATE} className={styles.canvas}
              onDone={() => {
                if (!reduced && scene !== "ringing") setAct("transition");
              }}
            />
          </span>
        )}
        {showBell && (
          <span key="ringing" className={styles.bell}>
            <InkCanvas scene="ringing" seed={13} className={styles.canvas} />
          </span>
        )}
      </span>
      <span className={styles.caption}>{caption}</span>
    </div>
  );
}
