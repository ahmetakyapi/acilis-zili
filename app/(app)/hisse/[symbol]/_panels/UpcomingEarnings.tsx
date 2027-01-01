import { earningsHref } from "@/lib/earnings-company";
import { AddToCalendar } from "@/components/earnings/AddToCalendar";
import styles from "../stock.module.css";
import { Panel, PanelHeader, PanelLink } from "@/components/ui/primitives";
import { getNextRow } from "@/lib/earnings-next";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { cn, formatMoneyCompact, formatEtDateLong, formatPrice } from "@/lib/utils";
import { paraSecenegi } from "./shared";

/**
 * Yaklaşan bilanço: bölümün ilk kartı.
 * Tarih, seans zamanı ve analistlerin EPS + gelir beklentisi bir arada.
 */

export async function UpcomingEarnings({
  symbol,
  locale,
  t,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  /* Yerel takvim, yoksa sağlayıcı (gerekçe `lib/earnings-next.ts`): bilanço
     sayfası ve profil karosu aynı okuyucudan. */
  const [paraOpt, next] = await Promise.all([paraSecenegi(symbol), getNextRow(symbol)]);
  if (!next) return null;

  /* BEKLENTİ KARNESİ BU KARTTAN KALKTI (28 Kasım 2026, Görsel Tur 5).
     Kart, son dört çeyreğin "aşıldı mı" özetini dört kapsül + cümleyle
     basıyordu ("Son 4 çeyreğin tamamında beklenti aşıldı"). Aynı dört
     çeyreğin aynı karnesi ~550 piksel aşağıda Geçmiş Bilançolar'ın yan
     sütununda da var (`EpsTrack` → "Beklenti Karnesi", aynı kaynak
     `getEarningsSurprises`); okur aynı cevabı aynı bölümde iki kez
     okuyordu (sahibinin "tekrar eden şeylerden uzaklaşalım" çizgisi).
     Karne geçmişin özeti, yeri geçmişin paneli; bu kart yalnız ileriye
     bakıyor: tarih, seans zamanı, iki beklenti. Sürpriz çağrısı da bu
     yüzden buradan kalktı. (Eski gerekçe: karne tablonun kopyası değil özetiydi; özet
     artık tablonun yanında duruyor.) */

  const earningsHourLabel: Record<string, string> = {
    bmo: t.earnings.beforeOpen,
    amc: t.earnings.afterClose,
    dmh: t.earnings.duringMarket,
  };

  const hour = next.hour ? (earningsHourLabel[next.hour] ?? t.earnings.timeUnknown) : t.earnings.timeUnknown;
  const estimates: [string, string][] = [
    ...(next.epsEstimate !== null
      ? [[t.earnings.epsEstimate, formatPrice(next.epsEstimate, locale, { currency: paraOpt })] as [string, string]]
      : []),
    ...(next.revenueEstimate !== null
      ? [[t.earnings.revenueEstimate, formatMoneyCompact(next.revenueEstimate, locale, paraOpt)] as [string, string]]
      : []),
  ];

  /* ÖTEKİ PANELLERLE AYNI KABUK (1 Ocak 2027; gerekçe stock.module.css →
     "YAKLAŞAN BİLANÇO SAKİN KART"). Pirinç şerit, takvim ikonu ve ikinci mavi
     bağlantı satırı kalktı: bilanço sayfası başlığın sağında, kartın içinde
     tek eylem Takvime Ekle (aynı uç `/api/takvim`, aynı .ics; 8 Ekim). */
  return (
    <Panel>
      <PanelHeader
        title={t.stock.nextEarnings}
        action={<PanelLink href={earningsHref(symbol)}>{t.earningsSeason.company.pageLink}</PanelLink>}
      />
      <div className={styles.upcomingBody}>
        <div>
          <p className={cn("numeral", styles.earningsDate)}>{formatEtDateLong(next.reportDate, locale)}</p>
          <p className={styles.earningsHour}>
            {hour}
            {!next.confirmed && ` · ${t.earningsSeason.company.estimatedDate}`}
          </p>
          <div className={styles.upcomingActions}>
            <AddToCalendar symbol={symbol} date={next.reportDate} label={t.earnings.addToCalendar} className="m-0 w-fit" />
          </div>
        </div>
        {estimates.length > 0 && (
          <dl className={styles.estimates}>
            {estimates.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="numeral">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Panel>
  );
}
