"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { BellConfig, BellControl } from "./player";

/** Sunucu kadranı bitmiş çizer. Sayfanın dibine yaklaşılınca yalnız
 * oynatıcı yüklenir. Telefonda katlı gövde görünene dek hiç uyanmaz.
 * İlk tuş / tıklama parça ağdayken bile kaybolmasın. */
export function SessionBellLive({ children, config }: { children: ReactNode; config: BellConfig }) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    let disposed = false;
    let visible = false;
    let player: BellControl | undefined;
    let loading: Promise<BellControl | undefined> | undefined;
    const load = () => loading ??= import("./player").then(({ makePlayer }) => {
      if (disposed) return;
      player = makePlayer(root, config);
      player.visible(visible);
      return player;
    });
    const activate = () => {
      visible = true;
      if (player) player.visible(true);
      else void load();
    };
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const key = event.target.closest<HTMLElement>("[data-action]")?.dataset.action;
      if (!key) return;
      void load().then((p) => p?.action(key));
    };
    const keydown = (event: KeyboardEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.key !== "Escape" && (!event.target.hasAttribute("data-dial") ||
          !["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key))) return;
      event.preventDefault();
      void load().then((p) => p?.key(event.key));
    };
    const pointer = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-dial]")) return;
      const hover = event.type === "pointermove";
      if (hover && event.pointerType !== "mouse") return;
      if (!hover && event.button !== 0) return;
      if (player) player.point(event.clientX, event.clientY, hover);
      else void load().then((p) => p?.point(event.clientX, event.clientY, hover));
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) activate();
      else {
        visible = false;
        player?.visible(false);
      }
    }, { rootMargin: "120px 0px" });
    if (observer) observer.observe(root);
    else activate();
    root.addEventListener("click", click);
    root.addEventListener("keydown", keydown);
    root.addEventListener("pointerdown", pointer);
    root.addEventListener("pointermove", pointer);
    return () => {
      disposed = true;
      observer?.disconnect();
      root.removeEventListener("click", click);
      root.removeEventListener("keydown", keydown);
      root.removeEventListener("pointerdown", pointer);
      root.removeEventListener("pointermove", pointer);
      player?.dispose();
    };
  }, [config]);
  return <div className="sb-wrap"><div className="sb" ref={stage}>{children}</div></div>;
}

/* Önceki izometrik düzenin karar kayıtları. Eski ölçü ve animasyonlar
   Aralık 2026’daki düz kadranı değil, o dönemki tasarımı anlatır. */
/* Hareket (anatomy motion.md): zamana bağlı, kare süresi kitte 1/30 sn ile
   kırpılı. İlk görünüşte günün tekrarı (ibre 00:00'dan şimdiye, yolda zil
   anlarını geçerse çalar), sonra canlı saat: ibre 5 sn'de bir doğrudan
   yerine konur, döngü yalnız olayda uyanır.
   ÜÇÜNCÜ SÜRÜM (12 Ekim, sahibinin itirazı: "tıkladığı gibi değişmesin,
   smooth olsun; zil çalmak ne işe yarıyor anlamadım"): ibre hiçbir yere
   ışınlanmıyor, her hareket yumuşak başlayıp duran bir bacak (model.ts →
   `Leg`). Üst bilgi ve çizelgedeki "şimdi" imi İBREYİ izliyor, hedefi
   değil: saat yolda akıyor. Seans düğmesi o seansı oynatır, zil yolda
   açılışı ya da kapanışı geçince gerçekten çalar ve sahnede "Açılış Zili ·
   16:30" bildirimi belirir. "Zili Çal" (anlamsız tek vuruş) kalktı, yerine
   "Günü Oynat": iki zil sırayla. Oynatma bitince 4 sn bekler, yumuşakça
   şimdiye döner. Kadranın üstünde fareyle gezinmek o saati izler.
   Ekran dışında durur; hareketi azaltana canlı saat, tekrar ve yürüyüş yok
   (seans düğmesi ibreyi doğrudan seansın başına koyar). */
/* 0,6 → 0,9 (15 Ekim): çanın vuruştaki sarsıntısı ekranda ~1 pikseldi ve
   oynatmada vuruş neredeyse görünmüyordu; 0,9 hâlâ metal bir çan gibi
   küçük, ama zil anı duraklamasında seçilir. */
/** Canlı hâlde "sıradaki zile kalan" yazılsın mı. Ana sayfada kapalı:
      aynı geri sayım kahramanda büyük puntoyla duruyor (28 Kasım, Görsel
      Tur 5). Hap gezinirken, oynatırken ve zil çalınca yine görünür. */
/* Saat ayrı parçada: telefonda (380–639) hap seans rozetiyle aynı
         satırda ve saatle birlikte sığmıyor, orada yalnız zilin adı kalıyor
         (bell.css → "Zil bildirimi"). Saat hemen altındaki iri saatte. */
/* Gezinirken ve oynatırken çizelgenin seansı; canlıda ŞU ANIN seansı —
         önizleme gününde (hafta sonu, tatil) canlı rozet hep "Piyasa Kapalı". */
/* Şerit kartın İÇİNDE (iki yandan girintili, 17 Ekim): im kartın
           değil şeridin boyunca yürür. */
/* Şeridin dolan kısmı (10 Kasım): seansın ibrenin geçtiği payı.
             Önizleme gününde canlı saat o günün çizelgesinde değil; dolgu
             yalnız gezinirken ve oynatırken yürür (gerekçe bell.css →
             "Seans çizelgesi"). Yalnız `transform` (scaleX). */
/* Önizleme gününde canlı saat o günün çizelgesinde değil: im sönük
           (10 Kasım; ray dolgusuyla aynı kural). */
/* Canlı saat ve ilk tekrar yalnız İŞLEM GÜNÜNDE zil çalar; önizleme
         gününde çizelge yarının, bugün zil yok. */
/* KAPALI GÜNDE (17 Ekim) ilk görünüş sıradaki işlem gününü bir kez
       oynatır: ibre ön seansa yürür, açılış ve kapanış zilleri çalar, sonra
       şimdiye döner. Gece yarısından şimdiye tekrar o gün boş bir kadranda
       anlamsız bir tur oluyordu. */
/* SAAT BİR GÖSTERGE (10 Kasım). "16:43 TR" tek kalın satırdı (26/800)
            ve dilim eki rakamla aynı ağırlıkta bağırıyordu. Rakam display
            ölçüde (panelin en anlamlı değeri: ibrenin gösterdiği saat,
            gezinirken ve oynatırken akar), ek ve ikinci saat sessiz künye.
            `paint` üç parçayı ayrı yazar (`splitClock`). */
/* ZİL BİLDİRİMİ BU HAPIN İÇİNDE (25 Ekim). Bildirim sahnenin sol
            üstünde çizimin üstüne biniyordu: 390'da kutusunun altında 307
            boyalı piksel (travers ve çanın halesi), 320'de kadrana da
            değiyordu; sahibinin isteği "Kapanış Zili görselin üstüne
            gelmesin". Sahnede çizimin bırakmadığı boş köşe yok (ibre kadranı
            genişliğe göre ölçekleniyor), sahnenin üstüne bildirim için şerit
            açmak da 2,4 saniyelik bir mesaj için her zaman boş duran ~40
            piksel demek. Bu hap zaten "sıradaki zile kalan"ı söylüyor;
            zil çalınca aynı hap zilin ADINI söylüyor ve simgesi sallanıyor:
            sayım ile sonucu aynı yerde, kadranın hemen üstündeki başlık
            satırında (ölçüm bell.css → "Zil bildirimi"). */
/* Telefonda (≤ 639) yalnız simge: saatin yanında duruyor ve yazılı
            hâli 30 piksellik saatle aynı satıra sığmıyor (10 Kasım, bell.css).
            Önce yalnız 320–379'da simgeydi (25 Ekim: yazılı düğme "Akşam
            Seansı" rozetine biniyordu). Geniş ekranda "Günü Oynat"ın
            yanında: ikisi saatin taşıyıcı denetimleri. */
/* "GÜNÜ OYNAT" BAŞTA (10 Kasım akşam): rozetin karşısında, içeriği
            kadar bir buton. Şeridin altındaydı; telefonda 312 × 48 dolu mavi
            şerit olarak panelin en ağır öğesiydi. Davranış aynı: ön
            seanstan akşam seansının sonuna, iki zil sırayla. Seans yoksa
            (çizelge boş) buton da yok. */
/* TEK KALIN GÜN ŞERİDİ (10 Kasım akşam; gerekçe bell.css → "TEK
              KALIN GÜN ŞERİDİ"). Sütun payı seansın süresi (`fr`), tabanı
              etiketin eni (`--seg-min`, bell.css). Her seans tek buton: üstte etiket
              (ad, iki saat), altta şeridin o seansa düşen parçası; içindeki
              dolgu seansın geçen payı. */
/* ZİLLER ASIL SEANSIN İKİ UCUNDA, ADIYLA (10 Kasım): zil tam
                    o sınırda çalar. Sabah iki seansın arasındaki boşluğa
                    sabit yüzdeyle konuyorlardı; sütunlar artık süreyle
                    orantılı, rozet ve adı asıl seansın kutusuna bağlı. */
