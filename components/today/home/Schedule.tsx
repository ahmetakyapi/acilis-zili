import { Buildings } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { DataError, EmptyState, LogoTile } from "@/components/ui/primitives";
import { getEarningsBetweenResult, getEventsBetweenResult, getHolidays, getSymbolNames } from "@/lib/data";
import { logoSrc } from "@/lib/logos";
import { addEtDays, isTradingDay, nextTradingDay, todayEt } from "@/lib/market-hours";
import { readerDayOffset, timePair, zoneTag } from "@/lib/session-clock";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { WEEK_PREVIEW_SHOWN, weekAheadDays } from "./week-ahead";
import styles from "./WeekAhead.module.css";

export async function WeekAhead({ locale, t }: { locale: Locale; t: Dictionary }) {
  const now = new Date();
  const today = todayEt(now);
  const from = addEtDays(today, 1);
  const to = addEtDays(today, 7);
  // İki takvim aynı yedi ET gününü paralel, önbellekli okur. Birinin
  // kesintisi ötekinin satırlarını veya takvim bağlantısını düşürmez.
  const [holidays, events, earnings] = await Promise.all([
    getHolidays(),
    getEventsBetweenResult(from, to),
    getEarningsBetweenResult(from, to),
  ]);
  // Tek önbellek okuması bütün haftayı besler. Profil eksikliği
  // takvimdeki şirketi veya günlük toplamı düşürmez.
  const profiles = earnings.ok ? await getSymbolNames(earnings.rows.map((row) => row.symbol)) : {};
  /* TATİLDE SIRADAKİ GÜNÜN ŞİRKETLERİ BURADA YOK (1 Ocak 2027). İşlem günü
     olmayan günde iki panel yukarıdaki bilanço listesi sıradaki işlem gününü
     gösteriyor (EarningsToday → "HAFTA SONU SIRADAKİ İŞLEM GÜNÜ") ve hafta
     aynı şirketleri ikinci kez sayıyordu. O gün yalnız sayısını söyler. */
  const listedAbove = isTradingDay(today, holidays) ? null : nextTradingDay(today, holidays);
  const { days, missingEvents, missingReports } = weekAheadDays(events, earnings, locale, profiles);
  if (!days.length) {
    if (missingEvents || missingReports) {
      return <DataError className="py-6" message={t.data.failed} hint={t.today.calendarFailedHint} />;
    }
    return <EmptyState compact title={t.today.weekAheadEmpty} />;
  }
  return (
    <>
      <WeekAheadList days={days} listedAbove={listedAbove} now={now} locale={locale} t={t} />
      {(missingEvents || missingReports) && (
        <p className={styles.missing}>{missingEvents ? t.today.weekEventsMissing : t.today.weekReportsMissing}</p>
      )}
    </>
  );
}

/**
 * HAFTANIN ZAMAN ÇİZELGESİ (8 Kasım, sahibinin isteği: "çok daha görsel,
 * çok daha iyi"). Satır başına "10 Kasım Salı / 16:30 TR" künyesi vardı:
 * aynı günün iki olayı tarihi iki kez yazıyor, göz haftanın hangi
 * günlerinin dolu olduğunu satırları tek tek okuyarak buluyordu ve dar
 * kapta "12 Kasım Perşembe" üç satıra kırılıyordu. Artık:
 *  - GÜN KAROSU: günün ilk olayının solunda takvim yaprağı (gün adı ve
 *    gün numarası). Ay satırı denendi: karoyu 46'dan 60 piksele çıkarıyor,
 *    liste zaten "önümüzdeki yedi gün" olduğu için numara yeterince
 *    tekil; tam tarih ekran okuyucuda. "Bugün" ve "Yarın" gün adının
 *    yerine geçer; uzaklık
 *    `readerDayOffset`ten, takvimin rozetleriyle AYNI kaynak. Liste ET'de
 *    yarından başladığı için "geçmiş" durumu oluşmuyor; en yakın gün
 *    okuyucuya göre "Bugün" olabilir (TR'de gece yarısından sonra, ET'de
 *    hâlâ dün). Yakın gün karosu dolu tonda, ötekiler çukur zeminde.
 *  - GÜN OKUYUCUNUN GÜNÜ: olay okuyucunun saatiyle gruplanıyor (20:00 ET
 *    açıklaması TR'de ertesi günün 03:00'ü, karosu da o günün). Saatsiz
 *    olay ET tarihinde kalıyor — `readerDayOffset` ile aynı kabul.
 *  - AYNI GÜNÜN ARDINDAKİ OLAY karosuz; karo sütununda dikey ray ve
 *    düğüm. Yedek satır (`data-fill`) tek başına açılabildiği için
 *    (`FillColumn` sığmayanı atlayıp sonrakini açabiliyor) her satır kendi
 *    karosunu TAŞIYOR; karo yalnız bir önceki görünür kardeş aynı günse
 *    CSS'te düşüyor. Hiçbir açılış sırasında satır günsüz kalmaz.
 *  - ÖNEM ÇUBUĞU: sağda üç basamaklı çubuk — yüksek üçü, orta ikisi dolu,
 *    `--impact-high` / `--impact-med` tonunda. Renk tek taşıyıcı değil,
 *    basamak SAYISI da anlatıyor (tonla "yüksek" kırmızı ile "düşük" gri
 *    ayrılmıyor: parlaklık oranı koyu temada 1,01:1, açıkta 1,09:1);
 *    ekran okuyucuya "Etki: Yüksek". Yüksek olayın adı da kalın.
 *  - SAAT kendi sütununda; dört sütun `subgrid` ile bütün satırlarda aynı
 *    hatta (saat sütunu `max-content`, sıkışmaz). Tablo rakamı denendi:
 *    iki noktayı rakam genişliğine açıp "16 : 30" yazıyordu.
 * Ölçüm `WeekAhead.module.css` başında.
 *
 * ESKİ KARAR (TELEFONDA TARİH SÜTUNU DEĞİL KÜNYE SATIRI): 86 piksellik tarih
 * sütunu "24 Eylül Perşembe"yi üç satıra kırıyor, satır sağı boş bir L'ye
 * dönüyordu (ölçüldü, 390); dar ekranda tarih olayın altına iniyordu. Karo
 * 44 piksel ve tarihi iki KISA satıra bilerek bölüyor (gün adı, numara),
 * sorun böylece her genişlikte tek düzenle çözüldü — `order` takası kalktı.
 *
 * İLK SÜRÜMDE ÜÇ SATIR TABAN, ALTIYA KADAR YEDEK — sağ kolonun doldurma kapasitesi.
 * Kapasite bir dönem YALNIZCA favoriler listesindeydi ve o liste giriş
 * yapmamış okuyucuda hiç yok: ölçüldü, 1024–1100 pikselde sağ kolon 114 ile
 * 244 piksel kısa kalıyordu ve açılacak tek bir satır bile bulunmuyordu.
 * Haftaya bakış her okuyucuda var ve zaten kırpılmış bir liste.
 */
// Artık bir gün tek yaprak. Tek ekonomik açıklama olsa bile bilançoları
// olan öteki günler görünür. Dolgu yalnız aynı günün ek olaylarını açar.
function WeekAheadList({
  days, listedAbove, locale, t, now,
}: {
  days: ReturnType<typeof weekAheadDays>["days"];
  /** Şirketleri üstteki bilanço panelinde duran gün. */
  listedAbove: string | null;
  locale: Locale;
  t: Dictionary;
  now: Date;
}) {
  const tags = zoneTag(locale);
  const tag = locale === "en" ? "en-US" : "tr-TR";
  const weekday = new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" });
  const full = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const sevenDays = addEtDays(todayEt(now), 6);

  return (
    <ul className={styles.list}>
      {days.map(({ date: day, events, reports, preview: companiesOf }) => {
        const preview = day === listedAbove ? [] : companiesOf;
        const date = new Date(`${day}T12:00:00Z`);
        const offset = readerDayOffset(day, null, locale, now);
        const relative = offset === 0 ? t.calendar.today : offset === 1 ? t.calendar.tomorrow : null;
        const reportLabel = reports === 1 ? t.today.weekReport : t.today.weekReports.replace("{count}", String(reports));
        const companies = preview.map(({ symbol, name }) => name ? `${name} (${symbol})` : symbol);
        const plain = preview.every(({ symbol, logo }) => !(logo ?? logoSrc(symbol, null)));
        const firstHigh = events.findIndex((event) => event.importance === "high");
        const name = full.format(date);
        // Hafta görünümü bugünden 6 gün sonrasına dek. Yedinci günün
        // bağlantısı ay görünümüne gider ki hedef çapa gerçekten bulunsun.
        const view = day > sevenDays ? "?aralik=ay" : "";
        return (
          <li key={day} className={styles.row}>
            <time dateTime={day} className={styles.tile} data-near={relative ? "" : undefined}>
              <span aria-hidden className={styles.tileWeekday}>{relative ?? weekday.format(date).replace(/\.$/, "")}</span>
              <span aria-hidden className={cn("numeral", styles.tileNumber)}>{date.getUTCDate()}</span>
              <span className="sr-only">{relative ? `${relative}, ${name}` : name}</span>
            </time>
            <div className={styles.agenda}>
              {events.map((event, index) => {
                const times = event.eventTimeEt ? timePair(event.eventDate, event.eventTimeEt, locale) : null;
                const high = event.importance === "high";
                const level = `${t.calendar.impact}: ${high ? t.calendar.impactHigh : t.calendar.impactMedium}`;
                // Yüksek etkili olayları ve her gün en az bir açıklamayı
                // baştan göster. Saat sırasını yedek açıldığında da koru.
                const extra = !high && (firstHigh >= 0 || index > 0);
                const calendar = event.eventDate > sevenDays ? "?g=month" : "";
                return (
                  <div key={event.id} hidden={extra} data-fill={extra ? "" : undefined} suppressHydrationWarning>
                    <Link href={`/takvim${calendar}#gun-${event.eventDate}`} prefetch={false}
                      className={styles.event} data-high={high || undefined}>
                      <span className={styles.time}>
                        {times ? (
                          <>
                            <span className="numeral">{times.primary}</span>
                            <span className={styles.zone} data-show={locale === "tr" ? undefined : ""}>{tags.primary}</span>
                          </>
                        ) : <span className={styles.noTime}>{t.today.weekNoTime}</span>}
                      </span>
                      <span className={styles.title}>{locale === "tr" ? event.titleTr : event.titleEn}</span>
                      <span className={styles.impact} data-level={high ? "high" : "medium"} title={level}>
                        <i aria-hidden /><i aria-hidden /><i aria-hidden />
                        <span className="sr-only">{level}</span>
                      </span>
                    </Link>
                  </div>
                );
              })}
              {reports > 0 && (
                <Link href={`/bilancolar${view}#earnings-day-${day}`} prefetch={false} className={styles.reports}
                  aria-label={[name, reportLabel, companies.join(", ")].filter(Boolean).join(" · ")}>
                  {/* GÜNDE HİÇ LOGO YOKSA YER TUTUCU DA YOK (29 Aralık 2026):
                      altı bina ikonu hiçbir şey söylemiyor, adların 34
                      pikselini alıyordu ("Saba Capital Inco…"). Logolu gün
                      hizası için yuvayı korur. */}
                  {preview.length > 0 && <span className={styles.companies} aria-hidden data-plain={plain || undefined}>
                    {preview.slice(0, WEEK_PREVIEW_SHOWN).map((item, index) => (
                      <Company key={item.symbol} {...item} title={companies[index]} />
                    ))}
                  </span>}
                  {/* "N BİLANÇO →" YERİNE BUTON (21 Aralık 2026, sahibinin
                      sözü: "bilanco butonlari anlasilir degil ve tasarimdan
                      uzak olmus"). Satır sonundaki çıplak sayı + ok ne
                      olduğunu söylemiyordu; artık sitenin "Tümünü Gör"
                      deyimi ve yanında günün toplamı kabarcıkta. Hedef aynı
                      (`/bilancolar…#earnings-day-…`), bütün tepsi tıklanır,
                      buton yalnız görünür eylem.
                      1 OCAK 2027: hap, kabarcık ve ok kalktı (ortak dil: eylem
                      oksuz düz metin); "21 Bilanço" mavi bağlantı, neyin
                      sayısı olduğunu kendisi söylüyor. */}
                  <span className={cn("numeral", styles.more)} aria-hidden>{reportLabel}</span>
                  {/* Yedek ikinci satır (gerekçe week-ahead.ts → "ÜÇ AÇIK +
                      ÜÇ YEDEK"): `hidden` + `data-fill`, `FillColumn` sığarsa
                      açar. `hidden`ı React değil doldurucu değiştirir. */}
                  {preview.length > WEEK_PREVIEW_SHOWN && (
                    <span className={cn(styles.companies, styles.companiesMore)} aria-hidden data-plain={plain || undefined} data-fill="" hidden suppressHydrationWarning>
                      {preview.slice(WEEK_PREVIEW_SHOWN).map((item, index) => (
                        <Company key={item.symbol} {...item} title={companies[WEEK_PREVIEW_SHOWN + index]} />
                      ))}
                    </span>
                  )}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ŞİRKET ÇİPİ (21 Aralık 2026, sahibinin sözü: "hava duruyormus gibi duruyor").
   Ad iki satıra sarıyor ("Eaton Vance Tax-Advantaged Global Dividend
   Income Fund"), sembol adın altında soluk kalıyordu: satır boyu gün başına
   değişiyor, göz sembolü bulamıyordu. Artık sembol önde ve güçlü (700,
   kural: şirket sembolü 700), ad yanında TEK satırda kırpılır; tam ad
   `title`da ve bağlantının `aria-label`ında.
   SAKİN YER TUTUCU: logo yoksa `LogoTile` iki harfli mavi karo basıyordu;
   bir günde altı mavi "EP/EF/JH" karosu logoların önüne geçen en yüksek
   sesli öğeydi. Logo kaynağı (`logoSrc`, LogoTile'ın kendi kararı) yoksa
   çukur zeminde ince kenarlı, soluk bina ikonlu bir yuva; görsel düşerse
   LogoTile'ın yedeği aynen kalır. */
function Company({ symbol, logo, name, title }: { symbol: string; logo: string | null; name?: string; title: string }) {
  const source = logo ?? logoSrc(symbol, null);
  return (
    <span className={styles.company} title={title}>
      {source ? <LogoTile symbol={symbol} logoUrl={source} size="sm" />
        : <span className={styles.blank}><Buildings size={14} weight="regular" /></span>}
      <span className={styles.identity}>
        <b>{symbol}</b>
        {name && <span>{name}</span>}
      </span>
    </span>
  );
}
