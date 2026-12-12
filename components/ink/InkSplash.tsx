"use client";

/* 13 Aralık. İlk sahne artık başlıktaki gerçek marka. Araya tam ekran
   katman, zamanlayıcıyla bekleme ya da ikinci bir tuval girmiyor. İlk boya
   kararı ve oturum kapsamı korunuyor. Önceki çözümün gerekçesi aşağıda. */

/**
 * Açılış: sitenin oturumdaki İLK yüklemesinde mürekkeple çizilen zil.
 *
 * Kararı boyamadan ÖNCE `INK_SPLASH_SCRIPT` veriyor ve `<html>`e
 * `ink-splash` sınıfını yazıyor; katman yalnızca o sınıfla görünüyor. Böylece
 * içerik bir kare görünüp sonra örtülmüyor, JavaScript kapalıysa da hiç
 * açılmıyor. Kural:
 *
 * - Oturumda bir kez (`sessionStorage`) — ikinci sekme, yenileme, iç
 *   gezinme açılışı bir daha göstermiyor.
 * - Hareketi azaltan okuyucu ve tarayıcı botları hiç görmüyor: arama motoru
 *   sayfanın üstünde bir katman değil, sayfanın kendisini görmeli.
 * - Tıklama, tuş, tekerlek ya da dokunuşla hemen geçiliyor.
 * - CSS'te bir emniyet var: hidrasyon hiç gelmezse katman kendiliğinden
 *   kalkıyor (`--ink-safety`, globals.css).
 *
 * AÇILIŞ EŞİĞE DEĞİL SON TARİHE BAĞLI (26 Eylül). Önceki kural şuydu:
 * hidrasyon 900 ms'yi geçtiyse sahne HİÇ oynamaz. Gerekçesi doğruydu —
 * yavaş bir telefonda boş ekrana üç saniye eklemek okuyucuyu sayfadan
 * uzak tutuyor — ama eşik yanlış yere düşmüştü: üretimde hidrasyon
 * 0,7-1,1 saniye arasında ölçüldü (aciliszili.com, masaüstü, 6 koşum),
 * yani eşik dağılımın TAM ORTASINDAYDI ve sahne yazı tura oynuyordu.
 * Aynı yüklemeyi iki kez ölçtüm: birinde 939. ms'de katman açılıp 1020'de
 * iptal edildi (tuval hiç boyanmadı), ötekinde sahne baştan sona oynadı.
 *
 * Şimdi soru "geç mi kaldı" değil, "kalan süreye sığar mı": sahnenin
 * SAATİ hızlandırılıp açılış her hâlde `DEADLINE_MS`te bitiriliyor. Geç
 * hidrasyonda sahne kısalıyor, çok geçse hiç oynamıyor. Okuyucu sayfaya
 * her koşulda aynı anda kavuşuyor; eskiden bitiş hidrasyona bağlıydı ve
 * 3,8 saniyeyi buluyordu.
 *
 * Emniyet katmanı sahneyi ORTASINDAN kesmiyor: oynamaya karar verildiği
 * an `ink-splash-live` sınıfı emniyeti kapatıyor ve kapanışı React
 * yürütüyor. Kesilirse kapanış animasyonu (`ink-splash-out`, yalnızca
 * `to` karesi var) katmanı TAM OPAK geri getirip söndürüyordu — ölçüldü,
 * 8,6. saniyede sayfanın üstünde bir parlama.
 */
/* ÇERÇEVEDE VE PARÇADA AÇILMAZ (28 Eylül). Kök düzen gömülü parçaları da
   (`/gomulu/*`) sarıyor ve başka bir sitenin içindeki küçük bir geri sayım
   kutusu, ilk yüklemede 3,4 saniye boyunca tam ekran mürekkep sahnesiyle
   örtülürdü. `self!==top` çerçeveyi yakalıyor (çapraz kökende de
   karşılaştırma serbest); yol denetimi parçanın doğrudan açıldığı hâli.
   Yol denetimi düzenli ifade DEĞİL: şablon dizesinde `\/` kaçışı düşüyor ve
   betik sözdizimi hatasıyla hiç çalışmıyordu (ölçüldü, konsolda hata).

   DIŞA AKTARILMIYOR (20 Ekim): dize bir dönem buradan kök düzene (sunucu)
   veriliyordu; "use client" modülün dışa aktardığı değer sunucuya dize
   değil istemci referansı olarak varıyor ve yalnız tesadüfen, yine bir
   istemci bileşenine (`next/script`) geçtiği için çalışıyordu. Düzen artık
   betiği aşağıdaki `InkSplashScript` bileşeniyle basıyor. */
/* Sınıf yalnız üst çubuktaki ilk vuruşu etkinleştirir. Sekme gizliyken
   oturum hakkı tüketilmez. İlk etkileşim, sayfadan ayrılma ya da hareket
   tercihi değişiminde efekt ve geçici dinleyiciler birlikte kalkar.
   Ayrıştırma anındaki betik pencereye değişken bırakmamalı. */
const INK_SPLASH_SCRIPT = `(function(){try{
  var d=document.documentElement,p=location.pathname;
  if(p.indexOf("/en/")===0)p=p.slice(3);
  if(window.self!==window.top||(p+"/").indexOf("/gomulu/")===0||document.hidden||
     d.hasAttribute("data-navigating")||/bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent))return;
  var motion=matchMedia("(prefers-reduced-motion: reduce)");
  if(motion.matches||sessionStorage.getItem("az-ink"))return;
  var stop=new AbortController(),opts={passive:true,capture:true,signal:stop.signal};
  function finish(){
    d.classList.remove("ink-splash");
    clearTimeout(timer);
    stop.abort();
  }
  sessionStorage.setItem("az-ink","1");
  d.classList.add("ink-splash");
  var timer=setTimeout(finish,1600);
  ["pointerdown","keydown","wheel","pagehide"].forEach(function(type){window.addEventListener(type,finish,opts)});
  document.addEventListener("visibilitychange",finish,opts);
  motion.addEventListener("change",finish,opts);
}catch(e){}})();`;

/* Sıra önemli: önce işaret, sonra sınıf. `setItem` kota yüzünden fırlatırsa
   sınıf hiç eklenmiyor; tersinde açılış her yüklemede gösterilirdi. */

/**
 * Kararı veren betik — kök düzende `<body>`nin İLK çocuğu, HTML ayrıştırılırken
 * eşzamanlı koşar, yani gövde boyanmadan önce.
 *
 * `next/script` + `beforeInteractive` DEĞİL (20 Ekim). 15 Ekim'de ona
 * geçilmişti ama App Router'da satır içi `beforeInteractive` çalıştırılabilir
 * kod basmıyor: `self.__next_s` kuyruğuna yazıyor ve kod ancak Next'in
 * çalışma zamanı açılınca (`app-bootstrap` → `loadScriptsInSequence`), ana
 * parçalar indikten sonra koşuyor (node_modules/next/dist/client/script.js).
 * Akan sayfa o arada boyanıyor ve katman üstüne sonradan iniyordu — tam da
 * yukarıdaki notun önlediğini söylediği kare.
 *
 * O geçişin gerekçesi (kök düzen istemcide yeniden çizilince — segment
 * 404'leri — React'in `<script>` uyarısı) yalnız geliştirme yapısında var.
 * Next'in kendi kılavuzundaki yardımcı onu da susturuyor: sunucuda
 * `text/javascript`, istemcide `text/plain`; tür farkını
 * `suppressHydrationWarning` kabul ediyor, DOM'a eklenen betik zaten koşmuyor
 * (node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md).
 */
export function InkSplashScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: INK_SPLASH_SCRIPT }}
    />
  );
}
