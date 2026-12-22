import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import { cardKey } from "@/lib/company-card-key";
import type { Locale } from "@/lib/i18n";
import { withLocale } from "@/lib/i18n/routing";
import { formatMoneyCompact, formatPercent } from "@/lib/utils";
import styles from "./CompanyLeaders.module.css";

type Leader = {
  symbol: string;
  name: string;
  logoUrl: string | null;
  marketCap: number | null;
  /** Sayfanın zaten çektiği seans kotasyonundan günlük değişim; yoksa null
   *  ve hap basılmaz ("%0,00" uydurulmaz). */
  changePct?: number | null;
};

/** The former orbital selector showed a second company/market-cap reading
 * below ten logos. That added 90px to the cover (355.8px at 1440px) and
 * required two interactions to open a company. The ranked board now links
 * directly to each company. Ranking still comes from the directory's real
 * market caps; equal logo sizes are navigation, the bar is the size.
 *
 * ON ŞİRKET BİRDEN (21 Aralık 2026, sahibinin sözü: "Burayi da 10 sirket
 * gozukecek sekile getirelim ona uygun bir tasarim premium bir tasarim
 * olsun"). Önce tek satırlık yatay ray beş karo gösteriyor, kalan beşi
 * "1–5 / 10" sayacı ve iki okla sayfalanıyordu: sıralamanın yarısı
 * gizliydi ve sayaç ne olduğunu anlatmıyordu. Şimdi on şirket tek
 * levhada: geniş panelde 5 × 2 karo (1–5 üstte, 6–10 altta), dar panelde
 * iki sütunlu sıralama listesi (1–5 solda, 6–10 sağda). Ad görünür
 * metinden çıktı (sembol + logo yeterince tanıtıyor; ad erişilebilir adda
 * ve şirket kartında); yerine günlük değişim. */
export function CompanyLeaders({ leaders, locale, empty }: {
  leaders: Leader[];
  locale: Locale;
  /** Doğrulanmış tutar yoksa örnek sayı göstermeyiz. */
  empty: string;
}) {
  const visible = leaders.slice(0, 10);
  if (!visible.length) return <p className="text-small text-muted">{empty}</p>;
  /* Çubuğun ölçeği listenin BİRİNCİSİ: doğrusal, logaritmik değil (gerekçe
     tablolardaki piyasa değeri çubuğuyla aynı — büyüklüğü çarpıtmamak). */
  const peak = Math.max(...visible.map((item) => item.marketCap ?? 0), 1);

  /* Başlık ("Piyasanın Devleri" + künye) 25 Ekim'den beri kapak sekmesinde
     (`CoverTabs`): panelin adı sekmenin kendisi, h2 sekme panelinde. */
  return (
    <ol className={styles.choices} data-motion-stagger data-leader-list="">
      {visible.map((item, index) => {
        const change = item.changePct ?? null;
        const tone = change === null ? null : change > 0 ? "up" : change < 0 ? "down" : "flat";
        const label = [
          `${index + 1}. ${item.name} (${item.symbol})`,
          item.marketCap !== null ? formatMoneyCompact(item.marketCap, locale) : null,
          change !== null ? formatPercent(change, locale) : null,
        ].filter(Boolean).join(" · ");
        return <li key={item.symbol} style={{ "--i": index } as CSSProperties}>
          <Link href={withLocale(`/hisse/${item.symbol}`, locale)} prefetch={false}
            className={styles.company} data-first={index === 0 || undefined} aria-label={label}
            /* Şirket kartı (components/ui/CompanyCard); yerel `title=` ipucu
               kalktı — kartın yanında tarayıcının kendi ipucu da açılıp ikisi
               üst üste biniyordu (/teknik-analiz'de 22 Eylül'de aynı karar). */
            data-cc={cardKey(item.symbol, "leaders")}>
            {/* SIRA LOGONUN SOLUNDA (22 Aralık 2026, sahibinin sözü: "1 2
                gibi sirketlerin yazan siralamasi logonun solunda olsun
                piyasa degeriyle cok yan yana durmasin"). Logonun köşesindeki
                rozet tutarın hemen yanına düşüyordu; sıra artık kendi dar
                sütununda, lideri marka mavisi. */}
            <span className={styles.rank} aria-hidden="true">{index + 1}</span>
            <span className={styles.logo}>
              <LogoTile symbol={item.symbol} logoUrl={item.logoUrl} size="md" />
            </span>
            <span className={styles.symbol}>{item.symbol}</span>
            {tone ? <span className={styles.change} data-tone={tone}>{formatPercent(change, locale)}</span> : null}
            <span className={styles.cap}>{formatMoneyCompact(item.marketCap, locale)}</span>
            {/* PAY ÇUBUĞU: birinciye oranla KALIN şerit (ortak "DEĞER
                ÇUBUĞU": kulvar 5, dolgu 8); liderinki tam ve marka mavisi. */}
            {item.marketCap ? (
              <span aria-hidden className={`value-lane ${styles.share}`}>
                <i className="value-bar" data-end="end"
                  style={{ left: 0, width: `${Math.max(2, (item.marketCap / peak) * 100)}%` }} />
              </span>
            ) : <span aria-hidden className={styles.share} />}
          </Link>
        </li>;
      })}
    </ol>
  );
}
