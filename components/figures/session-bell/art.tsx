import Image from "next/image";
import type { Dictionary } from "@/lib/i18n";
import { DAY, segments, type BellDay } from "./model";

/** Kadran düz, tepesi 00 NY. 24 eşit çentik tek bir kesik çember.
 *  Yaylar dakika cinsinden çizilir, önceki akşam başlayan gece yayı
 *  00:00'da kopmaz. Çanın pikselleri statik, ibre dış halkada dolaşır. */
export function SessionBellArt({ day, nowMinutes, clock, session, labels }: {
  day: BellDay;
  nowMinutes: number;
  clock: string;
  session: string;
  labels: Dictionary["sessionBell"];
}) {
  return (
    <div className="sb-stage" data-closed={day.preview || undefined}>
      <div className="sb-dial" tabIndex={0} role="slider" data-dial=""
        aria-label={labels.label} aria-describedby="sb-dial-keys"
        aria-valuemin={0} aria-valuemax={DAY - 1} aria-valuenow={nowMinutes}
        aria-valuetext={`${clock} · ${session}`} title={labels.dialHint}>
        <svg viewBox="0 0 300 300" fill="none" aria-hidden="true">
          <g transform="rotate(-90 150 150)">
            <circle cx="150" cy="150" r="132" className="sb-ticks" strokeWidth="5"
              pathLength={DAY} strokeDasharray="2 58" strokeDashoffset="1" />
            <circle cx="150" cy="150" r="122" className="sb-track" strokeWidth="8" />
            {segments(day).map(({ kind, from, to }) => (
              <circle key={kind} cx="150" cy="150" r="122" data-kind={kind}
                className="sb-arc" pathLength={DAY} strokeWidth={kind === "regular" ? 11 : kind === "pause" ? 3 : 7}
                strokeDasharray={`${to - from - 6} ${DAY - to + from + 6}`} strokeDashoffset={-from - 3} />
            ))}
            {[day.open, day.close].map((minute) => (
              <circle key={minute} cx="272" cy="150" r="5.5" className="sb-contact"
                transform={`rotate(${minute / DAY * 360} 150 150)`} />
            ))}
          </g>
        </svg>
        <span className="sb-hour" aria-hidden="true">00</span>
        <span className="sb-hour" aria-hidden="true">06</span>
        <span className="sb-hour" aria-hidden="true">12 {labels.stamp}</span>
        <span className="sb-hour" aria-hidden="true">18</span>
        <i className="sb-needle" data-needle="" aria-hidden="true"
          style={{ transform: `rotate(${nowMinutes / DAY}turn)` }} />
      </div>
      <span className="sr-only" id="sb-dial-keys">{labels.dialKeys}</span>
      <button type="button" className="sb-bell" data-action="ring" aria-label={labels.ring}>
        <i className="sb-waves" aria-hidden="true" />
        <Image src="/art/seans-zili.webp" width={600} height={500} unoptimized loading="lazy"
          alt="" draggable={false} />
        <span className="sb-ring-label" aria-hidden="true">{labels.ring}</span>
      </button>
      <span className="sb-toast" data-toast="" role="status" />
    </div>
  );
}

/* Önceki izometrik düzenin karar kayıtları. Eski ölçü ve animasyonlar
   Aralık 2026’daki düz kadranı değil, o dönemki tasarımı anlatır. */

/* art.tsx */
/**
 * Statik çizim SUNUCUDA (anatomy references/react.md); her öğe prop'unun
 * kökünde kalıcı `key` (büyük sayfada tembel parça uyarısı).
 *
 * Ressam sırası arkadan öne: kaide → kadran (halka, yüz, çentik, seans
 * yayları, kontaklar, göbek) → ibre (canlı) → göbek vidası → arka direk →
 * çan (askı, gövde) → bobin ve dövücü → ön direk, travers → kablo (zeminde,
 * en önde). Sunucu canlı saati basar; çan dinlenmede.
 */
/* KADRAN YAZILARI OKUNACAK BOYDA YA DA HİÇ (14 Kasım 2026). Rakamlar
          3,4 ve künye 3,6 birimdi: ekranda 1440'ta 6,2 / 6,6, 1024'te 4,4,
          390'da 3,1 piksel (`olc.mjs` "svg<12"); hiçbir genişlikte
          okunmuyordu. Şimdi 6,8 / 7 birim: sahne 630 piksel ve üstündeyken
          (1440: 12,4 piksel; 768: 12,9) okunur; daha dar sahnede yazı HİÇ
          basılmaz (bell.css → "KADRAN YAZILARI", kap sorgusu). Saatler o
          zaman figürün altındaki seans çiplerinde ve sahnenin
          `aria-label`inde; kadran çentik ve renkli dilimle kalır. */
/* Ses halkaları çanın ARKASINDA başlıyor ama halka çandan geniş;
          önde kalan yarısı direğin önünde değil — FRONT katmanı sonra. */

/* geometry.ts */
/**
 * Bütün statik yollar, gün başına bir kez: seans yayları ve kontakların yeri
 * günün takvimine bağlı (yarım günde kapanış erken). Hareket edenler —
 * ibre, dövücü, çanın titreşimi — dinlenme yerinde kurulur; canlı bileşen
 * ibreyi yeniden çizer, ötekileri translate ile taşır.
 */
/** Çanın kesiti (s: ağızdan taca, r: yarıçap). Eğri düğümler yumuşak işaretli:
 *  lathe gölgeyi basamaksız çizer (anatomy craft: "staircase" yok). */
/* Sıradaki zilin yeri — kapalı günde açılış kontağında yanıp sönen im
         (bell.css `.sb-beacon`). Ekran noktası. */
/* Saat rakamları (15 Ekim): kadran yalnız çentik ve renkli dilimdi;
         "hangi saat nerede" sorusunu dışarıdaki seans kartları cevaplıyordu
         ama kadranın KENDİSİ cevaplamıyordu — "ne anlatıyor" şikâyetinin
         kökü. Dört ana saat NY ekseninde (00 tepede, model.ts), dilimlerin
         içinde r=32,5'te: çentik halkasına (39,9) değmiyor, göbekten (3,6)
         uzak. */
/* Ses halkaları (17 Ekim): vuruşta çanın belinden dışa yayılan üç iz
         halka — çanın titremesi ekranda ~1 piksel, vuruşu bunlar okutuyor.
         Zeminde değil çanın ortası hizasında; yalnız zil anında görünür. */

/* view.ts */
/**
 * Seans Zili'nin dünyası: x tezgâh boyunca (solda kadran, sağda çan), y
 * derinlik (+y okuyucuya yakın), z yukarı. Birim ~1 px. Azimut 55.
 */
/* Pay 18 → 10 (15 Ekim): makine kutusunda dört yanda 18 piksellik ölü hava
   taşıyordu ve telefonda zaten küçük olan sahneyi bir kademe daha
   küçültüyordu. 10 ile figür ~%5 büyüyor; overflow görünür (bell.css),
   taşma yok (390 ve 1280'de ölçüldü). */
/**
 * İbre: ucu sivri, kuyruğu karşı ağırlıklı ince bir levha. Dönme bir ekran
 * dönüşümüyle yapılamaz (z ekseni çevresinde); açı başına yeniden kurulur,
 * bu yüzden ağır kit modülleri yerine yalnız `iso` ile burada. Sunucu da
 * istemci de aynı fonksiyonu çağırır.
 */
