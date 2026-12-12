"use client";

import { useEffect, useRef } from "react";
import { THEME_PALETTE } from "@/lib/theme-palette";
import type { InkPalette } from "@/lib/ink/engine";
import { INK_SCENES, sceneTime, type InkScene, type InkSceneName } from "@/lib/ink/scenes";
import { cn } from "@/lib/utils";

/**
 * Mürekkep sahnesini bir tuvale çizer.
 *
 * Süs: `aria-hidden`, odaklanamaz, tıklamayı geçirir. Kararlar:
 *
 * - Renkler TEMADAN okunuyor (`--text-strong`, `--brass`, `--page-bg`) ve
 *   `data-theme` değişince yeniden okunuyor; tuvalin zemini saydam, yani
 *   sahne hangi yüzeyde durursa o yüzeyin üstüne mürekkep düşüyor.
 * - Sahne İLK GÖRÜNDÜĞÜNDE başlıyor, bir kez oynuyor ve son karesinde
 *   duruyor. Sayfanın dibindeki bir boş durum, okuyucu oraya indiğinde
 *   çiziliyor — yüklenirken görünmeden oynayıp bitmiş olmuyor.
 * - Hareketi azaltan okuyucuya sahnenin son karesi TEK kez basılıyor. Motor
 *   saf olduğu için bu bir kısayol değil, aynı karenin kendisi.
 * - Ekrandan çıkarsa ya da sekme arka plana düşerse kare istenmiyor; geri
 *   gelince kaldığı saniyeden devam ediyor.
 * - Piksel yoğunluğu 2'de kesiliyor: 3x ekranda kazanç görünmüyor, maliyet
 *   dokuz kat piksel.
 * - `rate` sahnenin SAATİNİ hızlandırır, karelerini atlamaz: motor saf
 *   olduğu için 1,4 hızda da aynı çizim, yalnızca daha kısa sürede çıkar.
 *   Açılış bunu bir SON TARİHE uymak için kullanıyor (`InkSplash`).
 */
export function InkCanvas({
  scene,
  def: custom,
  seed = 7,
  rate = 1,
  delay = 0,
  className,
  onDone,
}: {
  scene: InkSceneName;
  /**
   * ÇAĞIRANIN KURDUĞU SAHNE (24 Ekim) — verilirse `scene`in yerine geçer.
   * Veriyle tohumlanan sahneler (Günün Posteri, şiddeti günün genişliğinden
   * gelen zil vuruşu) kayıttaki sabit sahnelerden biri değil, veriden
   * kurulan bir `InkScene`. İstemcide `useMemo` ile kurulmalı: her çizimde
   * yeni nesne, sahneyi baştan oynatır. `scene` yine verilir; künye ve
   * tür denetimi için kayıttaki en yakın sahnenin adı.
   */
  def?: InkScene;
  seed?: number;
  /** Sahne saatinin çarpanı: 1 yazıldığı hız, 1,4 aynı sahne %40 kısa. */
  rate?: number;
  /** Görününce sahnenin başlamadan önce beklediği süre (sn) — yan yana
   *  sahnelerin sırayla çizilmesi için. Beklerken ilk kare duruyor. */
  delay?: number;
  className?: string;
  /** Sahne son karesine vardığında. */
  onDone?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const def = custom ?? INK_SCENES[scene];
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = preference.matches;
    const speed = rate > 0 ? rate : 1;
    const wait = Math.max(0, delay);

    let pal: InkPalette = readPalette();
    let raf = 0;
    let start = -1;
    let inView = false;
    let visible = false;
    let finished = false;
    let lastT = 0;
    /* Gecikme dahil sahne saati; duraklayıp devam ederken buradan sürülüyor. */
    let lastClock = 0;

    let dpr = 1;
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      /* YERLEŞİM ölçüsü, dönüşümlü değil. `getBoundingClientRect` atadaki
         transform'u da ölçüyor: zil düğmesinin basış çökmesi (`HeroBell`
         :active, scale .93) sırasında kurulan tuval %7 küçük açılıyor ve
         ölçek geri gelince sahne bir tık bulanık kalıyordu (ölçüldü:
         195×183 yerine 181×170). ResizeObserver transform'a tepki vermez,
         yani kutu kendini sonradan da düzeltmiyordu. `clientWidth` bu
         sahte küçülmeyi hiç görmüyor. */
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    const draw = (t: number) => {
      lastT = t;
      const cw = canvas.width;
      const ch = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      if (def.fill) {
        // Kutu tuvalin kendisi (çerçeve): CSS pikseliyle çiziliyor.
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        def.render(ctx, sceneTime(def, t), pal, seed, { w: cw / dpr, h: ch / dpr });
        return;
      }
      const { w, h } = def.box;
      const k = Math.min(cw / w, ch / h);
      ctx.setTransform(k, 0, 0, k, (cw - w * k) / 2, (ch - h * k) / 2);
      def.render(ctx, sceneTime(def, t), pal, seed, def.box);
    };

    const tick = (now: number) => {
      if (start < 0) start = now;
      const clock = ((now - start) / 1000) * speed;
      lastClock = clock;
      const t = Math.max(0, clock - wait);
      draw(t);
      // Döngülü sahne (yükleme göstergesi) bitmez; görünür kaldıkça döner.
      if (t >= def.end && def.loop === undefined) {
        raf = 0;
        finished = true;
        doneRef.current?.();
        return;
      }
      raf = visible ? requestAnimationFrame(tick) : 0;
    };

    const play = () => {
      if (reduce || raf || finished || !visible) return;
      // Kaldığı saniyeden devam: başlangıcı geçen süre kadar geri al.
      // Saat hızlandırılmışsa geri alınan gerçek süre de o kadar kısa.
      start = start < 0 ? -1 : performance.now() - (lastClock / speed) * 1000;
      raf = requestAnimationFrame(tick);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    size();
    if (reduce) {
      draw(def.end);
      finished = true;
      doneRef.current?.();
    }

    // Sistem tercihi sayfa açıkken de değişebilir. Bitmiş sahneyi yeniden
    // başlatma; bekleyen ya da dönen sahneyi son karesine oturt.
    const onPreference = () => {
      reduce = preference.matches;
      if (!reduce || finished) return;
      pause();
      draw(def.end);
      finished = true;
      doneRef.current?.();
    };
    preference.addEventListener("change", onPreference);

    const ro = new ResizeObserver(() => {
      size();
      draw(lastT);
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      visible = inView && !document.hidden;
      if (visible) play();
      else pause();
    });
    io.observe(canvas);

    const onVisibility = () => {
      visible = inView && !document.hidden;
      if (visible) play();
      else pause();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const mo = new MutationObserver(() => {
      pal = readPalette();
      draw(lastT);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      pause();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      preference.removeEventListener("change", onPreference);
    };
  }, [scene, custom, seed, rate, delay]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none block", className)}
    />
  );
}

function readPalette(): InkPalette {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const fallback = THEME_PALETTE[root.dataset.theme === "dark" ? "dark" : "light"];
  const v = (name: string, value: string) => css.getPropertyValue(name).trim() || value;
  return {
    ink: v("--text-strong", fallback.strong),
    spark: v("--brass", fallback.brass),
    paper: v("--page-bg", fallback.page),
    up: v("--up", fallback.up),
    down: v("--down", fallback.down),
    lane: v("--line-soft", fallback.lane),
    rule: v("--line-strong", fallback.rule),
  };
}
