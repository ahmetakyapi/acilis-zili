import styles from "@/components/calendar/CalendarExperience.module.css";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { MarketHoliday } from "@/lib/market-hours";
import type { EconomicEventRow } from "@/lib/schema";
import { timePair, zoneTag } from "@/lib/session-clock";
import { cn, etDateParts, formatEtDateLong } from "@/lib/utils";
import { byImportance } from "@/components/calendar/lookahead";
import type { CSSProperties } from "react";

/**
 * Tarih şeridi — hafta ve ay görünümünün "hangi gün ne var" özeti.
 *
 * Eski şerit her günü aynı kutuyla basıyordu: boş günde tire, olaylı günde
 * mavi degrade. Degrade SEÇİLİ gün gibi okunuyordu (okuyucu 24'ün seçili
 * olduğunu sandı, hiçbir şey seçili değildi), hafta sonu ve tatil iş
 * gününden ayrılmıyordu ve ay görünümü 30 hücreyi gizli bir yatay
 * kaydırmaya diziyordu (ölçüldü: 1440'ta 1320 piksellik kapta 2876 piksel,
 * 30 hücrenin 16'sı ekran dışında, hiçbir işaret yok). 320'de haftanın bile
 * Pazartesi hücresi kayıyordu (308 > 284).
 *
 * Şimdi: iş günü iki birim, hafta sonu bir birim genişlikte — hafta sonu
 * açıklama taşımıyor, yeri de ona göre. Olay KULVARDA söyleniyor (önem
 * sırasıyla, en çok dört), tatil adıyla işaretli. Ay görünümü Pazartesi
 * başlayan gerçek bir yedi sütunlu ızgara; hiçbir şey kaydırmanın arkasına
 * saklanmıyor.
 *
 * Boş iş günü hücresi YAZI TAŞIMIYOR. Bir süre "Açıklama Yok" diyordu ve
 * aynı cümle hemen altındaki ajandanın sessiz satırında ("22–23 Eylül ·
 * Açıklama Yok") ikinci kez duruyordu; şerit bir özet, boşluğu noktasızlık
 * ve soluk rakam zaten söylüyor (18 Ekim: noktasızlığın yerini boş kulvar
 * aldı). Olgu iddiası ajandada, bir kez.
 *
 * Kulvar renkleri önem çiplerinin renkleri (kırmızı, sarı, gri): çipler
 * aynı panelin başında ve şeridin lejantı onlar. Ayrı bir biçim dili
 * (dolu / halka / küçük nokta) üçüncü bir sözlük açıyordu.
 */

/** Kulvarın yuva sayısı: en çok dört olay, fazlası "+N". */
const LANE_SLOTS = 4;
/** Hafta hücresinin ipucunda en önemli üç olay. */
const LIST_ROWS = 3;
/** Pazartesi başlayan hafta: 2024-01-01 bir Pazartesi. */
const MONDAY_ANCHOR = "2024-01-01";

type StripProps = {
  view: "week" | "month";
  dates: string[];
  byDay: Map<string, EconomicEventRow[]>;
  holidays: Map<string, MarketHoliday>;
  today: string;
  locale: Locale;
  t: Dictionary;
};

function utcNoon(date: string) {
  return new Date(`${date}T12:00:00Z`);
}

/** Pazar 0 … Cumartesi 6 — tarih UTC öğlesinde okunuyor, saat dilimi kaymaz. */
function weekdayOf(date: string) {
  return utcNoon(date).getUTCDay();
}

function isWeekend(date: string) {
  const day = weekdayOf(date);
  return day === 0 || day === 6;
}

/**
 * YOĞUNLUK KULVARI (18 Ekim). Nokta dizisi günün kaç olay taşıdığını
 * söylüyordu ama boş gün hiçbir şey çizmiyordu: sessiz bir haftada şerit
 * yedi soluk rakamdan ibaret kalıyor, "bu hafta boş mu, veri mi yok"
 * sorusu açıkta kalıyordu (sahibinin ekran görüntüsü: beş iş gününün dördü
 * boş). Şimdi her iş günü aynı dört yuvalı kulvarı taşıyor: dolu yuva bir
 * olay, rengi önemi (yüksek önce). Boş gün de kulvarını çiziyor — boşluk
 * artık bir ÖLÇÜ. Grafik dili sitenin geri kalanıyla aynı: `--line-soft`
 * kulvar üstünde 5 piksellik şerit (CLAUDE.md, görsel dil). Yuva sayısı her
 * günde aynı, yani günler arası yoğunluk çizginin uzunluğundan okunuyor.
 *
 * 6 KASIM'DA DEĞİŞTİ (inceleme notu): "boş gün de kulvarını çiziyor" ve
 * "yuva sayısı her günde aynı" bu şerit için artık geçerli değil — aşağıdaki
 * "BOŞ YUVA YOK" kararı boş yuvaları ve olaysız günün kulvarını kaldırdı.
 * Bu paragraf 18 Ekim kararının kaydı olarak duruyor; geçerli kural
 * aşağıda (altı haftalık görünüm eski kuralı koruyor).
 */
/*
 * BOŞ YUVA YOK (6 Kasım, sahibinin ekran görüntüsü: "boş günde gri
 * parçalar anlamsız"). Dört yuvanın boşları `--line-soft` gri parçalardı;
 * olaysız gün dört gri parça, tek olaylı gün bir dolu + üç gri taşıyordu ve
 * gri parça "düşük önemli olay" (`--impact-low`, o da gri) ile karışıyordu.
 * Şeritte artık yalnız DOLU parçalar: her olay sabit 14 piksellik bir
 * şerit, yoğunluk parçaların SAYISINDAN okunuyor; olaysız gün hiç kulvar
 * çizmiyor (boşluğu kutunun kesik kenarı söylüyor, CSS `.cell[data-empty]`).
 * Altı haftalık görünüm boş yuvalı kulvarı koruyor: orada her satır aynı
 * ızgarada, boşluk satırlar arası bir ölçü (WeekLookahead.tsx).
 */
function Lane({ events, order }: { events: EconomicEventRow[]; order: number }) {
  const sorted = byImportance(events);
  const extra = sorted.length - LANE_SLOTS;
  if (sorted.length === 0) return null;
  return (
    <span className={styles.lane} aria-hidden style={{ "--i": order } as CSSProperties}>
      {sorted.slice(0, LANE_SLOTS).map((event, slot) => (
        <span key={slot} className={`bar-fill ${styles.laneSlot}`} data-impact={event.importance} />
      ))}
      {extra > 0 && <span className={styles.laneMore}>+{extra}</span>}
    </span>
  );
}

/** Eşit sütunlarda toplam genişlik en yoğun güne, her parça o etki
 *  düzeyindeki açıklama sayısına orantılı. Boş gün ölçü çizmez. Şeritteki
 *  sıralama gündem listesini sıralamaz, kaynak saatleri değişmez. */
function WeekLoad({ events, peak, order }: { events: EconomicEventRow[]; peak: number; order: number }) {
  const counts = new Map<string, number>();
  for (const { importance } of events) counts.set(importance, (counts.get(importance) ?? 0) + 1);
  return (
    <span className={styles.weekLoad} aria-hidden style={{ width: `${100 * events.length / peak}%`, "--i": order } as CSSProperties}>
      {Array.from(counts, ([impact, count]) => (
        <span key={impact} className={`bar-fill ${styles.laneSlot}`} data-impact={impact} style={{ flexGrow: count }} />
      ))}
    </span>
  );
}

export function CalendarStrip({ view, dates, byDay, holidays, today, locale, t }: StripProps) {
  const intlLocale = locale === "tr" ? "tr-TR" : "en-US";
  const weekdayShort = new Intl.DateTimeFormat(intlLocale, { weekday: "short", timeZone: "UTC" });
  const countLabel = (count: number) =>
    `${count} ${count === 1 ? t.calendar.eventOne : t.calendar.eventMany}`;

  const peak = Math.max(1, ...dates.map((date) => byDay.get(date)?.length ?? 0));
  const primaryTag = zoneTag(locale).primary;
  function cell(date: string, index: number) {
    const events = byDay.get(date) ?? [];
    const count = events.length;
    const weekend = isWeekend(date);
    const holiday = holidays.get(date);
    const isToday = date === today;
    const { day, month } = etDateParts(date, locale);
    /* Ay değişince ya da ızgaranın ilk hücresinde ay adı sayının yanında:
       "1 Eki" olmadan 30'dan sonra gelen 1'in hangi ay olduğu okunmuyordu. */
    const showMonth = view === "month" && (day === "1" || index === 0);
    const holidayLabel = holiday
      ? holiday.earlyCloseEt
        ? t.market.earlyClose
        : t.market.closed
      : null;
    const holidayName = holiday ? (locale === "tr" ? holiday.nameTr : holiday.nameEn) : null;

    /* Hafta sonu ve tatil kulvar çizmez: orada açıklama olmaması bir ölçü
       değil (gündemdeki karar). Tatil adıyla duruyor, hafta sonu boş. */
    const lane = view === "month" && count > 0 ? <Lane events={events} order={index} /> : null;
    const note = count ? (
      <>
        <span className={styles.cellCount}>{count}<span> {count === 1 ? t.calendar.eventOne : t.calendar.eventMany}</span></span>
        {/* Yarım günün olayları varsa da erken kapanış söylenir (24 Kasım). */}
        {holidayLabel && !weekend && <span className={styles.cellNote}>{holidayLabel}</span>}
      </>
    ) : holidayLabel && !weekend ? (
      <span className={styles.cellNote}>{holidayLabel}</span>
    ) : null;
    /* GÜNÜN OLAYLARI HÜCREDE (10 Kasım 2026; önceki: yalnız en önemli
       olayın adı, iki satır kırpık — "GÜNÜN ÖNE ÇIKANI"). Şerit artık
       verinin şeklinde (CSS `.strip`, "IZGARA VERİNİN ŞEKLİNDE"): olaysız
       gün dar bir sırt, olaylı gün kalan genişliği alıyor; genişleyen
       hücre o günün en çok üç olayını saatiyle ve önem şeridiyle yazıyor,
       fazlası "+N". Telefonda hücre ~40 piksel: liste gizli, kulvar var. */
    // Haftada adlar alttaki olay satırında bir kez okunur. Saat ve
    // başlıklar hücrenin ipucunda da kalır, hacim tüm kayıtları sayar.
    const sorted = view === "week" ? byImportance(events) : [];
    const tooltip = [holidayName, ...sorted.slice(0, LIST_ROWS).map((event) => {
      const when = event.eventTimeEt ? `${timePair(event.eventDate, event.eventTimeEt, locale).primary} ${primaryTag} · ` : "";
      return when + (locale === "tr" ? event.titleTr : event.titleEn);
    })].filter(Boolean).join("\n");
    const label = [formatEtDateLong(date, locale), isToday && t.calendar.today, holidayLabel, holidayName, countLabel(count),
      ...(["high", "medium", "low"] as const).map((level) => {
        const n = events.filter((event) => event.importance === level).length;
        const name = level === "high" ? t.calendar.impactHigh : level === "medium" ? t.calendar.impactMedium : t.calendar.impactLow;
        return n && `${name} ${n}`;
      })].filter(Boolean).join(", ");

    const contents = (
      <>
        {view === "week" && (
          <span className={styles.cellTop}>
            <span>{weekdayShort.format(utcNoon(date))}</span>
            {isToday && <span className={styles.cellToday}>{t.calendar.today}</span>}
          </span>
        )}
        <span className={styles.cellNum}>
          <strong className="numeral">{day}</strong>
          {showMonth ? <span>{month}</span> : <span className="sr-only">{month}</span>}
          {view === "month" && isToday && <span className="sr-only">{t.calendar.today}</span>}
        </span>
        {sorted.length > 0 && <WeekLoad events={sorted} peak={peak} order={index} />}
        {(lane || note) && (
          <span className={styles.cellFoot}>
            {lane}
            {note}
          </span>
        )}
        {holidayName && <span className="sr-only">{holidayName}</span>}
      </>
    );

    const attrs = {
      className: styles.cell,
      "data-weekend": weekend || undefined,
      "data-today": isToday || undefined,
      "data-holiday": holiday ? (holiday.earlyCloseEt ? "early" : "closed") : undefined,
      "data-empty": count === 0 || undefined,
      title: tooltip || undefined,
      /* Olaylı günün payı: bir olay 2, iki olay 3, üç ve üstü 4 birim
         (yalnız hafta, ≥768; CSS `.strip`). Yeni ölçüde yalnız çubuğun
         uzunluğu değişir, dolu hücreler eşit genişlikte kalır. */
      "aria-label": count ? label : undefined,
    };

    return count ? (
      /* Erişilebilir ad GÖRÜNEN metnin kendisi ("Per 24 Eyl 1 Olay"):
         `aria-label` görünen kısaltmayı ("Per") düşürüyordu ve sesle
         "Per 24" diyen kullanıcı bağlantıyı bulamıyordu (WCAG 2.5.3 — aynı
         gerekçe primitives'teki SegmentItem notunda). Ay adı ekran
         okuyucu için gizli metin. */
      <a key={date} href={`#gun-${date}`} {...attrs}>
        {contents}
      </a>
    ) : (
      <span key={date} {...attrs}>
        {contents}
      </span>
    );
  }

  if (view === "week") {
    return (
      <nav className={styles.strip} aria-label={t.calendar.datesNav} data-draw>
        {dates.map(cell)}
      </nav>
    );
  }

  /* Sütun başlığı telefonda da KISA ad, tek harf değil: Türkçenin tek
     harflik adları "P S Ç P C C P" — üç P, iki C; hangi sütunun Pazartesi
     hangisinin Perşembe olduğu okunmuyordu. "Pzt" 10 puntoda ~20 piksel,
     390'daki 49 piksellik iş günü sütununa da 25 piksellik hafta sonuna da
     sığıyor.
     Ay: ilk hücreden önceki iş günleri boş yer tutucu. Bugünden önceki
     günler sorgulanmıyor; oraya bir şey yazmak uydurmak olurdu. */
  const leading = (weekdayOf(dates[0]) + 6) % 7;
  const headDays = Array.from({ length: 7 }, (_, index) => {
    const [year, monthNum, dayNum] = MONDAY_ANCHOR.split("-").map(Number);
    return new Date(Date.UTC(year, monthNum - 1, dayNum + index, 12));
  });

  return (
    <nav className={cn(styles.strip, styles.month)} aria-label={t.calendar.datesNav} data-draw>
      {headDays.map((date, index) => (
        <span key={`head-${index}`} className={styles.monthHead} aria-hidden data-weekend={index > 4 || undefined}>
          {weekdayShort.format(date)}
        </span>
      ))}
      {Array.from({ length: leading }, (_, index) => (
        <span key={`blank-${index}`} className={styles.blank} aria-hidden />
      ))}
      {dates.map(cell)}
    </nav>
  );
}
