"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Seans sınırında sayfayı kendiliğinden tazeler. Hiçbir şey çizmez.
 *
 * SORUN: geri sayım sıfıra inince orada KİLİTLENİYORDU — "0 sa 00 dk" yazıp
 * kalıyor, yeni güne ancak okuyucu sayfayı elle yenileyince geçiyordu. Sebep
 * basit: hedef anı sunucu basıyor, istemci yalnızca aradaki farkı sayıyor.
 * Fark sıfırlandığında yeni hedefi kimse sormuyordu. Aynı donma geri sayımla
 * sınırlı da değildi; seans rozeti, gün şeridindeki "şimdi" imi ve şeritteki
 * fiyatlar da açık kalan sekmede eskiyordu.
 *
 * ÇÖZÜM: sınır anında `router.refresh()`. Sunucu bileşenleri yeniden koşar,
 * yeni hedef ve yeni rozet aynı tazelemede gelir. Hedef `nextTransition`:
 * seans anlatısının değişeceği İLK an (04:00 / 09:30 / kapanış / gece), yani
 * geri sayımın kendi hedefinden hiçbir zaman geç değil.
 *
 * DÖRT AYRINTI, dördü de bilinçli:
 *
 * 1. BEKLEME PARÇALANIR. Hafta sonu hedef 60 saat ötede olabiliyor; tek bir
 *    uzun `setTimeout` arka plan sekmesinde kısılıyor ve makine uyuyup
 *    uyandığında kaçırılıyor. En fazla 30 saniyelik adımlarla yürünüyor.
 *
 * 2. GİZLİ SEKME TAZELENMEZ. Terk edilmiş sekmeler için sunucuyu çalıştırmanın
 *    faydası yok; okuyucu geri döndüğünde `visibilitychange` zaten tazeliyor.
 *
 * 3. GERİ ÇEKİLME. Sunucu saati istemciden birkaç saniye geride olduğunda
 *    tazeleme AYNI hedefi geri döndürür ve döngü kurulurdu. Her başarısız
 *    turda bekleme ikiye katlanıyor (15 sn → 5 dk tavan); sunucu sınırı
 *    geçtiği anda yeni hedef gelir ve sayaç kendiliğinden sıfırlanır.
 *
 * 4. SEKMELER AYNI SANİYEDE TAZELENMEZ (20 Ekim). Her açık sekme sınır+1
 *    sn'de tazeliyordu; zili bekleyen okuyucular 09:30:01'de aynı anda tam
 *    ana sayfa çiziyor, önbellek kayıtları da tam o sınırda eskidiği için
 *    (`boundedTtl`) her çizim kendi sağlayıcı turunu açıyordu. Sekme başına
 *    rastgele 0–2,5 sn kaydırılıyor: ilk çizimin tazelediği önbelleği
 *    sonrakiler okuyor. Toplam gecikme Countdown'ın 4 saniyelik zil
 *    çalışının (`RING_MS`) içinde kalıyor, zil gecikmeyi örtüyor. Sekmeye
 *    dönüş yolu kaydırılmaz.
 */

/** İlk yeniden deneme aralığı ve tavanı. */
const RETRY_BASE_MS = 15_000;
const RETRY_CAP_MS = 300_000;
/** Uzun beklemenin tek adımı — daha uzun zamanlayıcılara güvenilmiyor. */
const STEP_MS = 30_000;
/** Sınır sonrası tazelemenin sekme başına en fazla kayması (madde 4). */
const SPREAD_MS = 2_500;

export function SessionRefresh({ atIso }: { atIso: string }) {
  const router = useRouter();
  const atMs = new Date(atIso).getTime();

  useEffect(() => {
    if (!Number.isFinite(atMs)) return;

    let timer = 0;
    let attempt = 0;
    const fireAt = atMs + Math.random() * SPREAD_MS;

    const tick = (returning = false) => {
      const remaining = (returning ? atMs : fireAt) - Date.now();
      if (remaining > 0) {
        timer = window.setTimeout(tick, Math.min(remaining + 1_000, STEP_MS));
        return;
      }
      if (document.visibilityState === "hidden") {
        timer = window.setTimeout(tick, STEP_MS);
        return;
      }
      router.refresh();
      attempt += 1;
      timer = window.setTimeout(
        tick,
        Math.min(RETRY_BASE_MS * 2 ** (attempt - 1), RETRY_CAP_MS),
      );
    };

    // Uyku sonrası hem eski zamanlayıcı hem görünürlük olayı aynı
    // saniyede çalışabilir. Dönüş de aynı yeniden deneme sırasını izler.
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() < atMs || attempt > 0) return;
      window.clearTimeout(timer);
      tick(true);
    };
    tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [atMs, router]);

  return null;
}
