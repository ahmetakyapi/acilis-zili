import { Panel, PanelHeader } from "@/components/ui/primitives";
import { FoldToggle } from "@/components/ui/FoldToggle";
import type { Occurrence } from "@/lib/event-pages";
import type { Dictionary, Locale } from "@/lib/i18n";
import { fill, longDate, weekdayName } from "@/lib/market-answers";
import { cn } from "@/lib/utils";
import styles from "./UpcomingDates.module.css";

/** Telefonda katlanmadan görünen satır (yerinde açılan anahtarla gerisi). */
const PHONE_ROWS = 6;

export type UpcomingRow = {
  event: Occurrence;
  /** Okuyucunun takvim günü (`readerDate`, page.tsx). */
  date: string;
  /** Türkiye saati; saati ilan edilmemiş olayda null. */
  time: string | null;
};

/**
 * YAKLAŞAN TARİHLER: TABLO DEĞİL, YIL YIL LİSTE (28 Kasım 2026, Görsel Tur 7).
 *
 * Önce beş sütunlu bir tabloydu (Tarih · Gün · Türkiye Saati · New York ·
 * Açıklama). Canlıda /takvim/fomc (1440, 28 Kasım) dokuz satırın dokuzunda
 * "Çarşamba", "14:00" ve "Fed Faiz Kararı (FOMC)" yazıyordu: beş sütunun
 * üçü bilgi taşımayan tekrar, 1318 piksellik satırda içerik ~1060 piksele
 * dağılmış seyrek bir ızgara, 9 satır 9 × 44–67 piksel. Kural (arayuz.md →
 * "Yoğunluk ve tekrar"): her satırda aynı olan künye başlık satırına BİR
 * KEZ çıkar.
 *
 * - Sütun ancak satırdan satıra DEĞİŞİYORSA basılır: hafta günü, New York
 *   saati ve açıklamanın adı hepsinde aynıysa başlığın künyesine iner
 *   ("Hepsi Çarşamba · New York 14:00"). TÜFE sayfasında ad ay ay değiştiği
 *   için ("Kasım TÜFE Verisi") satırda kalır. Türkiye saati HER ZAMAN
 *   satırda: ABD yaz saati onu 21:00 ↔ 22:00 oynatıyor (sabit yazılmaz).
 * - Yıl satır satır yazılmaz: liste yıllara bölünür, yıl grubun başlığı.
 * - Sıradaki tarih ayrışır: tarih mavi mürekkep, solunda 3 piksellik hat
 *   (takvimdeki yüksek etkili olay satırının dili). Kalan gün hapı
 *   denendi ve kalktı: hemen üstteki ölçü şeridi "Kalan Süre 26 Gün"
 *   diyor (390'da ikisi aynı ekranda, ölçüldü).
 * - Geniş ekranda iki sütun (CSS `columns`, okuma sırası yukarıdan aşağı),
 *   telefonda tek sütun ve ilk `PHONE_ROWS` satırdan sonrası yerinde açılan
 *   katlamada (`FoldToggle`, JS'siz). Katlıyken sayaç başlıkta değil
 *   anahtarda ("+3 Tarih Daha").
 *
 * Veri aynı: sayfanın tek sorgusundan gelen `upcomingOccurrences`; yeni
 * alan yok. Ölçüm UpcomingDates.module.css sonunda.
 */
export function UpcomingDates({
  rows,
  locale,
  L,
}: {
  rows: UpcomingRow[];
  locale: Locale;
  L: Dictionary["eventPages"];
}) {
  if (rows.length === 0) return null;
  const titleOf = (event: Occurrence) => (locale === "tr" ? event.titleTr : event.titleEn);
  const same = <T,>(pick: (row: UpcomingRow) => T) => rows.every((row) => pick(row) === pick(rows[0]));

  const sameDay = same((row) => weekdayName(row.date, locale));
  const sameNy = same((row) => row.event.eventTimeEt) && rows[0].event.eventTimeEt !== null;
  const sameTitle = same((row) => titleOf(row.event));
  const constants = [
    sameDay ? fill(L.datesAllOn, { day: weekdayName(rows[0].date, locale) }) : null,
    sameNy ? fill(L.nyTag, { time: rows[0].event.eventTimeEt! }) : null,
  ].filter(Boolean);

  /* Yıl grupları; satırın genel sırası katlama için. */
  const years: { year: string; rows: { row: UpcomingRow; index: number }[] }[] = [];
  rows.forEach((row, index) => {
    const year = row.date.slice(0, 4);
    const group = years.at(-1);
    if (group && group.year === year) group.rows.push({ row, index });
    else years.push({ year, rows: [{ row, index }] });
  });
  const hidden = Math.max(0, rows.length - PHONE_ROWS);

  return (
    <Panel>
      <PanelHeader
        title={L.datesTitle}
        meta={constants.length > 0 ? <span className={cn(styles.meta, "numeral")}>{constants.join(" · ")}</span> : undefined}
      />
      <div className={styles.foldScope}>
      <FoldToggle id="olay-yaklasan" hiddenCount={hidden} phone more={fill(L.datesMore, { n: hidden })} less={L.datesLess}>
        <div className={styles.years}>
          {years.map((group) => (
            <section
              key={group.year}
              className={styles.year}
              aria-label={group.year}
              data-fold={group.rows.every(({ index }) => index >= PHONE_ROWS) || undefined}
            >
              <p className={cn(styles.yearHead, "numeral")} aria-hidden>{group.year}</p>
              <ol className={styles.list}>
                {group.rows.map(({ row, index }) => {
                  const next = index === 0;
                  const sub = [sameDay ? null : weekdayName(row.date, locale), sameTitle ? null : titleOf(row.event)].filter(Boolean);
                  return (
                    <li key={row.event.slug + row.event.eventDate} className={styles.item} data-fold={index >= PHONE_ROWS || undefined}>
                      <div className={styles.row} data-next={next || undefined}>
                        <span className={styles.when}>
                          <strong className="numeral">{longDate(row.date, locale, { year: false })}</strong>
                          {sub.length > 0 && <span className={styles.sub}>{sub.join(" · ")}</span>}
                        </span>
                        <span className={styles.tags}>
                          {row.event.projections && <span className={styles.tag}>{L.projections}</span>}
                        </span>
                        <span className={styles.time}>
                          {row.time ? <strong className="numeral">{row.time}</strong> : <span className={styles.unknown}>{L.timeUnknown}</span>}
                          {row.event.eventTimeEt && !sameNy && (
                            <span className={cn(styles.sub, "numeral")}>{fill(L.nyTag, { time: row.event.eventTimeEt })}</span>
                          )}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </FoldToggle>
      </div>
    </Panel>
  );
}
