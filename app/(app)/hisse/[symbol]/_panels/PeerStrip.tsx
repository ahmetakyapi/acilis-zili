import type { PeerSpread } from "@/lib/peer-spread";
import { cn } from "@/lib/utils";
import styles from "./visuals.module.css";
import mx from "./metrics.module.css";

/** Medyan etiketi kenara taşmasın: merkezi kulvarın bu aralığında tutulur (yüzde). */
const TAG_MIN = 16;
const TAG_MAX = 84;

/**
 * Sektör kulvarı — Temel Göstergeler'de değerin altında (25 Ekim).
 *
 * Hisse Skor Kartı'nın şeridiyle AYNI DİL (depth.module.css → `.strip`):
 * 5 piksellik kulvar, üstünde 8 piksellik dolu çubuk, koyu ince medyan
 * çentiği. Fark: skor kartı YÜZDELİK uzayında (çubuk sıfırdan başlar), bu
 * kulvar DEĞER uzayında — "F/K 39,85" ile sektör medyanı 31,2 arasındaki
 * mesafe gerçek mesafe; çubuk MEDYANDAN değere uzanır ve o farkın
 * uzunluğudur.
 *
 * NOKTA KALKTI (10 Kasım 2026, sahibinin sözü: "böyle nokta nokta ne
 * anlatıyor anlamıyorum; yatayda uzun kalın çizgi seviyorum"). Önceki
 * hâlde aynı 15 piksellik rayda dört im vardı: kulvar, medyandan uzanan 5
 * piksellik ince çubuk, medyan çentiği, değerin 11 piksellik noktası (ölçek
 * dışındaysa içi boş halka). Şimdi tek çubuk + tek kıyas imi: çubuğun dış
 * ucu değerin yeri (yuvarlak), medyana dayanan ucu düz. Ölçeğin dışındaki
 * değerde çubuk kulvarın ucuna kadar gider; gerçek sayı hücrede yazılı.
 *
 * KAHRAMAN ŞERİT (29 Kasım 2026, Görsel Tur 7). Temel Göstergeler'in başına
 * çıkan üç ölçünün şeridi: çubuk 12 piksel (`--bar-h`, arayuz.md "satırın
 * kahramanıysa 12–14"), kulvar 5, çentik kulvarı 6 piksel aşar ve medyan
 * çentiğin ÜSTÜNDE adıyla yazılı ("Medyan 31,2"). Önce medyanın sayısı yalnız
 * `title`daydı ve okur koyu çizginin ne olduğunu "Nasıl Okunur"u açmadan
 * bilemiyordu (ana oturumun gözlemi: "sektör medyanı nerede?").
 *
 * Hareket sitenin ortak sözleşmesi (components/motion/PremiumMotion.tsx):
 * çubuk medyandan büyüyor (`line`). Hareketi azaltana ve JS'siz hâlde son
 * kare.
 */
export function PeerStrip({
  spread,
  position,
  aria,
  medianTag,
}: {
  spread: PeerSpread;
  /** Yüzdelik künyesi ("Sektörün %72'sinden Yüksek"). */
  position: string;
  aria: string;
  /** Çentiğin üstündeki ad ("Medyan 31,2"). */
  medianTag: string;
}) {
  const tagAt = Math.min(TAG_MAX, Math.max(TAG_MIN, spread.medianAt));
  const width = Math.abs(spread.at - spread.medianAt);
  const growsLeft = spread.at < spread.medianAt;
  return (
    <span className={cn(styles.peer, mx.heroPeer)} role="img" aria-label={aria} title={aria}>
      <span className={mx.medianTag} style={{ left: `${tagAt}%` }} aria-hidden>
        {medianTag}
      </span>
      <span className={cn("value-lane", styles.peerRail, mx.heroRail)} aria-hidden>
        <i
          className="value-bar"
          data-end={growsLeft ? "start" : "end"}
          data-motion-draw="line"
          /* En az 1,5: medyanın dibindeki değerde de çubuğun yönü görünsün. */
          style={{
            ...(growsLeft ? { right: `${100 - spread.medianAt}%` } : { left: `${spread.medianAt}%` }),
            width: `${Math.max(width, 1.5)}%`,
            transformOrigin: growsLeft ? "right center" : "left center",
          }}
        />
        <i className="value-notch" style={{ left: `${spread.medianAt}%` }} />
      </span>
      {/* Künye TEK SATIR: konum. Medyanın sayısı ekran okuyucu adında ve
          üzerine gelince (`title`); görünür ikinci satır kartı iki ızgara
          satırında 32 piksel uzatıyor, komşu Hareketli Ortalamalar'ın
          altında boşluk açıyordu (ölçüldü, 25 Ekim). Medyanın YERİ çentikte. */}
      <span className={styles.peerCaption} aria-hidden>
        <span>{position}</span>
      </span>
    </span>
  );
}
