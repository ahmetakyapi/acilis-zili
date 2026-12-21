import { Star } from "@phosphor-icons/react/dist/ssr";
import { LogoTile, Panel } from "@/components/ui/primitives";
import { listLogoSrc } from "@/lib/logos";
import styles from "./WatchEarnings.module.css";

/**
 * TAKİP ETTİKLERİM'İN BOŞ DURUMU (21 Aralık 2026; sahibinin sözü: "çok
 * daha görsel olsun"). Oturum yokken ve takip listesi boşken aynı kalıp:
 * solda sekmenin ne yaptığını gösteren küçük bir çizim (üst üste üç büyük
 * şirket logosu ve takip yıldızı — bilanço sayfasının şirket satırı dili),
 * sağda tek cümle ve eylemler. Eskiden ortada tek gri cümle ve bir mürekkep
 * sahnesiydi; ne işe yaradığını söylüyordu ama nereye gidileceğini
 * göstermiyordu.
 *
 * Logolar örnek, veri değil: depodaki dosyalar (`listLogoSrc`), sorgu yok.
 * Çizim ekran okuyucudan gizli; başlık ve cümle her şeyi söylüyor.
 */
const SAMPLE = ["AAPL", "NVDA", "MSFT"] as const;

export function WatchEmpty({
  title,
  hint,
  actions,
}: {
  title: string;
  hint: string;
  actions: React.ReactNode;
}) {
  return (
    <Panel className={styles.empty}>
      <div className={styles.emptyArt} aria-hidden>
        {SAMPLE.map((symbol, index) => (
          <span key={symbol} className={styles.emptyLogo} style={{ "--i": index } as React.CSSProperties}>
            <LogoTile symbol={symbol} logoUrl={listLogoSrc(symbol)} size="lg" />
          </span>
        ))}
        <span className={styles.emptyStar}>
          <Star weight="fill" size={14} />
        </span>
      </div>
      <div className={styles.emptyCopy}>
        <h2 className={styles.emptyTitle} data-ink="plain">{title}</h2>
        <p className={styles.emptyHint}>{hint}</p>
        <div className={styles.emptyActions}>{actions}</div>
      </div>
    </Panel>
  );
}
