import Image from "next/image";
import { getHolidays } from "@/lib/data";
import { nextBell, skyOf } from "@/lib/bell-countdown";
import { getI18n } from "@/lib/i18n";
import { getMarketStatus } from "@/lib/market-hours";
import { displayZone, formatInZone, zoneDateKey, zoneTag } from "@/lib/session-clock";
import { cn } from "@/lib/utils";
import { BellCountdown } from "./BellCountdown";
import styles from "./AuthExperience.module.css";

/**
 * GİRİŞ SAHNESİ (25 Aralık 2026; sahibinin isteği: "çok daha premium,
 * animasyonlu güzel bir ekran"). Gece göğünün altında Manhattan ve sıradaki
 * zili bekleyen zil. Süs değil: "Zil Çalmadan Önce Hazır Ol" cümlesinin
 * söylediği an, gerçek seans takvimiyle sayılıyor; göğün rengi de o anki
 * seansın (`skyOf`). Zil açılışta BİR KEZ sallanır, form gönderilirken
 * bekleme göstergesi olarak yine sallanır (`data-pending`, modül CSS'i).
 */
export async function AuthScene() {
  const [{ t, locale }, holidays] = await Promise.all([getI18n(), getHolidays()]);
  const now = new Date();
  const status = getMarketStatus(now, holidays);
  const bell = nextBell(status);
  const at = new Date(bell.at);
  const zone = displayZone(locale);
  const time = `${formatInZone(at, zone)} ${zoneTag(locale).primary}`;
  const day =
    zoneDateKey(at, zone) === zoneDateKey(now, zone)
      ? null
      : new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { weekday: "long", timeZone: zone }).format(at);
  const until = bell.kind === "open" ? t.today.countdownOpen : t.today.countdownClose;
  return (
    <div className={styles.scene} data-sky={skyOf(status.session)}>
      <div className={styles.sceneCopy}>
        {/* Başlık DEĞİL, künye cümlesi: sayfanın h1'i formun adı. */}
        <p className={cn("display-ink", styles.title)}>{t.auth.pitchTitle}</p>
        <BellCountdown
          bell={bell}
          serverNow={now.getTime()}
          line={<p className={styles.until}>{until}<span> · {day ? `${day} ` : ""}{time}</span></p>}
          labels={{
            rang: bell.kind === "open" ? t.today.tabRangOpen : t.today.tabRangClose,
            ...t.auth.countdownUnits,
          }}
        />
      </div>
      <div className={styles.bellStage} aria-hidden="true">
        <i className={styles.ring} /><i className={styles.ring} /><i className={styles.ring} />
        <Image src="/art/geri-sayim.webp" width={480} height={360} alt="" unoptimized priority className={styles.bell} />
      </div>
      <Image src="/art/mercek-manhattan.webp" width={860} height={257} alt="" unoptimized className={styles.skyline} />
    </div>
  );
}
