"use client";

import { useEffect } from "react";
import { useMotionPreference } from "./useMotionPreference";

/**
 * ÇİZİM KAPISI (10 Kasım, tutarlılık denetimi). Kabukta BİR KEZ bağlanır;
 * `data-draw` taşıyan her öğenin CSS çizimi, öğe ekrana girdiği an oynar.
 *
 * NEDEN: veri çizimleri (ölçü şeridi, kulvar dolgusu, sütun) modül CSS'iyle
 * YÜKLEMEDE oynuyordu. Canlıda ölçüldü: dört ekranda 31 `MetricStrip` ve
 * ana sayfada 58 çizim ekranın altında, kimse görmeden dolup bitiyordu;
 * okur oraya indiğinde her şey çoktan durmuştu. Piyasalar ve şirket
 * sayfasının derinlik panelleri ise JS ile (`MotionExperience`) görününce
 * çiziyordu: aynı sitede iki ayrı davranış.
 *
 * NASIL: ekranın altındaki `data-draw` öğesi `data-armed` alır; globals.css
 * o durumda öğenin ve içinin `animation-name`ini kaldırır (öğe SON KAREDE
 * durur — sunucu son kareyi basar kuralı; görünmeyen yerde). Öğe ekrana
 * değdiği an öznitelik kalkar, animasyon adı geri gelir ve çizim BAŞTAN
 * oynar (gecikmeler ve kademe dahil). Duraklatma (`animation-play-state`)
 * yerine ad kaldırma: hidrasyon geç gelirse duraklatılan çizim yarıda
 * kalmış bir karede beklerdi.
 *
 * İlk ekrandaki öğeye DOKUNULMAZ: yüklemede kendi CSS'iyle oynar, ilk
 * boyama gecikmez. Hareketi azaltan için kapı hiç kurulmaz (genel blok
 * süreyi zaten sıfırlıyor). Akışla (Suspense) ve gezinmeyle sonradan gelen
 * öğeler `MutationObserver` ile yakalanır; yalnız eklenen düğümler izlenir,
 * stil değişiklikleri değil.
 *
 * Kullanım: çizimi taşıyan öğeye (ya da kabına) `data-draw` yaz. Yeni bir
 * sarmalayıcı bileşen gerekmez. Katalog: `.claude/rules/hareket.md`.
 */
export function DrawGate() {
  const reduced = useMotionPreference();

  useEffect(() => {
    if (reduced || typeof IntersectionObserver === "undefined") return;
    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.removeAttribute("data-armed");
        observer.unobserve(entry.target);
      }
    });
    // Sayaçtaki her rakam değişimi tüm sayfadaki çizimleri yeniden
    // aratıyordu. Yalnız eklenen alt ağaçları tara. Tüm kutu okumaları
    // öznitelikleri yazmadan önce biter, arada düzen hesabı tetiklenmez.
    const pending = new Set<Element>();
    const scan = () => {
      const below: Element[] = [];
      for (const node of pending) {
        if (seen.has(node) || !node.isConnected) continue;
        seen.add(node);
        if (node.getBoundingClientRect().top >= window.innerHeight) below.push(node);
      }
      pending.clear();
      for (const node of below) {
        node.setAttribute("data-armed", "");
        observer.observe(node);
      }
    };
    const collect = (root: Element) => {
      if (root.matches("[data-draw]")) pending.add(root);
      root.querySelectorAll("[data-draw]").forEach(node => pending.add(node));
    };
    let frame = 0;
    collect(document.body);
    scan();
    const mutations = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) collect(node);
        }
        for (const node of record.removedNodes) {
          if (!(node instanceof Element) || node.isConnected) continue;
          // Filtre değişirken görünmeden kaldırılan çizimleri bırak.
          const release = (item: Element) => {
            observer.unobserve(item);
            item.removeAttribute("data-armed");
          };
          if (node.matches("[data-draw][data-armed]")) release(node);
          node.querySelectorAll("[data-draw][data-armed]").forEach(release);
        }
      }
      if (pending.size && !frame) frame = requestAnimationFrame(() => {
        frame = 0;
        scan();
      });
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      mutations.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const node of document.querySelectorAll("[data-draw][data-armed]")) node.removeAttribute("data-armed");
    };
  }, [reduced]);

  return null;
}
