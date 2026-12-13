"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import type { InkSceneName } from "@/lib/ink/scenes";
import { BellMark, BrandWord } from "@/components/brand/BellMark";
import { loaderArt, type LoaderArt } from "./loader-art";
import styles from "./InkLoader.module.css";

/* Kartın kendisini RouteProgress 420 ms'den önce istemiyor. Hedef
   çizimliyse bu gezinmede sahne motorunu da tuvali de isteme. */
const InkCanvas = dynamic(() => import("./InkCanvas").then((module) => module.InkCanvas), {
  ssr: false,
  loading: () => <BellMark size={44} />,
});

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
  pathname?: string;
  label: string;
  phases?: readonly string[];
  brand: string;
};

export function InkLoader(props: Props) {
  /* Beklerken başka bir hedef seçilirse önceki sahnenin bitişi
     yeni filmin başlangıcını atlamamalı. */
  return <RouteFilm key={props.pathname ?? props.scene} {...props} />;
}

function RouteFilm({ scene, pathname, label, phases, brand }: Props) {
  const reduced = useMotionPreference();
  const [longWait, setLongWait] = useState(false);
  const art = loaderArt(scene, pathname);
  const pendingLabel = phases?.[3];
  useEffect(() => {
    if (reduced || !pendingLabel || longWait) return;
    const timer = window.setTimeout(() => setLongWait(true), LONG_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [reduced, pendingLabel, longWait]);
  const caption = !reduced && longWait && pendingLabel ? pendingLabel : phases?.[0] || label;
  return (
    <div className={styles.card} role="status" aria-live="polite" aria-atomic="true">
      <span className={styles.stage} aria-hidden>
        {art ? <Illustration art={art} /> : <ShortFilm scene={scene} reduced={reduced} />}
      </span>
      <span className={styles.brand} aria-hidden>
        <BrandWord name={brand} />
      </span>
      <span className={styles.caption}>{caption}</span>
    </div>
  );
}

/* Marka işareti ilk karede hazır. Yalnız hedefin WebP'si düşük öncelikle
   istenir. Çözülemezse işaret kalır. Resim hareket etmez, ses dalgaları
   beklemenin sürdüğünü gösterir. Yeni durum anonsu ya da sayaç yok. */
function Illustration({ art }: { art: LoaderArt }) {
  const [ready, setReady] = useState(false);
  const wave = "M31 26Q10 55 31 84M169 26Q190 55 169 84";
  return (
    <span className={styles.art} data-ready={ready || undefined}>
      <svg className={styles.waves} viewBox="0 0 200 110" focusable="false">
        <path d={wave} />
        <path d={wave} />
      </svg>
      <span className={styles.placeholder}><BellMark size={44} /></span>
      <Image
        src={art.src}
        width={art.width}
        height={art.height}
        alt=""
        className={styles.image}
        unoptimized
        loading="eager"
        decoding="async"
        fetchPriority="low"
        onLoad={(event) => setReady(event.currentTarget.naturalWidth > 0)}
      />
      {ready && art.highlights.length > 0 && (
        <svg className={styles.light} viewBox={`0 0 ${art.width} ${art.height}`} focusable="false">
          {art.highlights.map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <path d="M0-32Q3-3 25 0Q3 3 0 32Q-3 3-25 0Q-3-3 0-32Z" />
            </g>
          ))}
        </svg>
      )}
    </span>
  );
}

function ShortFilm({ scene, reduced }: { scene: InkSceneName; reduced: boolean }) {
  const [act, setAct] = useState<"scene" | "transition" | "ringing">("scene");
  const showBell = !reduced && act !== "scene";
  return (
    <span className={styles.film}>
      {(!showBell || act === "transition") && (
        <span
          className={styles.scene}
          data-out={showBell || undefined}
          onTransitionEnd={(event) => {
            /* İki tuval yalnızca çapraz sönme boyunca üst üste.
               Biten tuvalin tema ve görünürlük dinleyicileri de kalkar. */
            if (event.target === event.currentTarget && event.propertyName === "opacity" && showBell) {
              setAct("ringing");
            }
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
  );
}
