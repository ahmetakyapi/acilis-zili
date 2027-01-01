"use client";

import { useLayoutEffect, useRef } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import styles from "./EarningsHorizon.module.css";

/**
 * Ufkun çizimi: beş gün kartı. Veri sunucuda seçilip biçimlenip geliyor
 * (`EarningsHorizon`); burada durum yok, yalnız hafta geçişinin yönü.
 *
 * YENİDEN KURULUM (21 Aralık 2026, sahibinin sözü: "Cok karisik ve hic
 * gorsel durmuyo iyilestirmemiz gerek bu kabul edilemez"). Eski katman
 * seçim durumu taşıyordu: karo bir düğmeydi, üstüne gelmek ya da dokunmak
 * alttaki okuma şeridine gelir/EPS beklentisini ve karneyi yazıyordu; gün
 * başlığı bir gün seçiciydi (sayı, yoğunluk şeridi, seans ikonları, ▲/▼).
 * Okur önce çizimin dilini çözmek zorundaydı. Şimdi her şey göründüğü
 * gibi: gün kartı, içinde en büyük üç şirketin satırı, satır bir
 * bağlantı. Seçilecek, odaklanacak ya da açıklanacak bir şey kalmadı.
 *
 * DÜZEN (CSS kap sorgusu, `EarningsHorizon.module.css`): geniş kapta beş
 * sütun tek sıra (tatil ve bilançosuz gün dar), orta kapta iki sütun,
 * dar kapta alt alta kart. Yatay kaydırma hiçbir genişlikte yok.
 */

export type HorizonRow = {
  symbol: string;
  /** Kısa şirket adı; sembolle aynıysa null (tekrar yazılmaz). */
  name: string | null;
  logoUrl: string | null;
  /** "1,79 Tr $"; değer bilinmiyorsa null ("–" basılır). */
  capText: string | null;
  /** "Açılış Öncesi" / "Kapanış Sonrası"; saati bilinmiyorsa null. */
  windowText: string | null;
  href: string;
};

export type HorizonDay = {
  date: string;
  weekday: string;
  /** "22 Ara". */
  dateText: string;
  today: boolean;
  /** `closed` tam tatil, `empty` bilançosuz iş günü: ikisi de dar sütun. */
  kind: "open" | "closed" | "empty";
  /** Günün TÜM açıklayanları. */
  count: number;
  /** "{count} Bilanço" kalıbı (tekil/çoğul dile göre). */
  countWord: string;
  rows: HorizonRow[];
  /** "+20 Şirket Daha"; gösterilenden fazlası yoksa null. */
  moreText: string | null;
  moreHref: string;
};

type Labels = { today: string; closed: string; closedLabel: string; empty: string };

/* HAFTA DEĞİŞİMİNİN YÖNÜ (10 Kasım, görsel kalite turu). Yeni hafta GELDİĞİ
   yönden kayıyor (sonraki hafta sağdan, önceki soldan; 14 piksel +
   saydamlık, CSS `weekFrom*`). Önceki hafta modül değişkeninde: bileşen
   `key` ile yeniden kurulduğu için durumda tutulamaz. Yalnız İSTEMCİDE ve
   yerleşim efektinde yazılıyor — sunucuda modül değişkeni istekler arası
   ortak olurdu ve işaretleme hidrasyonu bozardı. */
let lastMonday: string | null = null;

export function HorizonGrid({ days, labels, monday }: { days: HorizonDay[]; labels: Labels; monday?: string }) {
  const gridRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!monday) return;
    const previous = lastMonday;
    lastMonday = monday;
    if (previous && previous !== monday && gridRef.current) gridRef.current.dataset.from = monday > previous ? "next" : "prev";
  }, [monday]);

  /* Geniş kapta sütun şablonu veriden: açık gün eşit pay, tatil ve
     bilançosuz gün dar (içerik kadar, açık günün yarısından az). Dar ve
     orta kapta CSS kendi şablonunu kullanır (`--days` yok sayılır). */
  const busiest = Math.max(1, ...days.map((day) => day.count));
  const columns = days.map((day) => (day.kind === "open" ? "minmax(0, 1fr)" : "minmax(124px, .5fr)")).join(" ");

  return (
    <div className={styles.frame}>
      <div className={styles.grid} ref={gridRef} style={{ "--days": columns } as React.CSSProperties}>
        {days.map((day, index) => (
          <DayCard key={day.date} day={day} labels={labels} share={day.count / busiest} index={index} />
        ))}
      </div>
    </div>
  );
}

function DayCard({ day, labels, share, index }: { day: HorizonDay; labels: Labels; share: number; index: number }) {
  const [before, after = ""] = day.countWord.split("{count}");
  return (
    <section className={styles.day} data-kind={day.kind} data-today={day.today || undefined} aria-label={`${day.weekday} ${day.dateText}`}>
      <header className={styles.head}>
        <span className={styles.when}>
          <span className={styles.weekday}>{day.weekday}</span>
          {/* "Bugün" hapı tarihin yanında, sayının değil: dar sütunda gün
              adı ile sayı arasına girip satırı taşırmasın. */}
          <span className={styles.dateLine}>
            <time className={styles.date} dateTime={day.date}>{day.dateText}</time>
            {day.today && <span className={styles.todayPill}>{labels.today}</span>}
          </span>
        </span>
        {day.kind === "open" && (
          <span className={styles.count}>
            {before}
            <b className="figure">{day.count}</b>
            {after}
          </span>
        )}
      </header>
      {/* GÜNÜN YOĞUNLUĞU (1 Ocak 2027): haftanın en kalabalık gününe göre tek
          çubuk, telefon ajandasının karosuyla aynı çizim. 21 Aralık'ta
          kalkan şerit adsızdı; bunun sayısı ve birimi hemen üstünde. */}
      {day.kind === "open" && (
        <span aria-hidden className={`value-lane ${styles.dayLane}`} data-draw>
          <i className="value-bar bar-fill" style={{ left: 0, width: `${Math.max(4, Math.round(share * 100))}%`, "--i": index } as React.CSSProperties} />
        </span>
      )}
      {day.kind === "closed" && <p className={styles.quiet}>{labels.closed}<span className="sr-only">, {labels.closedLabel}</span></p>}
      {day.kind === "empty" && <p className={styles.quiet}>{labels.empty}</p>}
      {day.kind === "open" && (
        <ul className={styles.rows}>
          {day.rows.map((row) => (
            <li key={row.symbol}>
              <Link href={row.href} prefetch={false} className={styles.row}>
                {/* HARF KAROSU SAKİN (21 Aralık 2026): logosu olmayan
                    şirkette karo nötr tonda; mavi etkileşim rengi, harf
                    karosunda bağlantı sanılıyordu. */}
                <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="lg" className={styles.logo} />
                <span className={styles.id}>
                  <span className={styles.symbol}>{row.symbol}</span>
                  {row.name && <span className={styles.name}>{row.name}</span>}
                </span>
                <span className={styles.cap}>
                  <span className={`figure ${styles.capValue}`} data-empty={row.capText ? undefined : true}>{row.capText ?? "–"}</span>
                  {row.windowText && <span className={styles.window}>{row.windowText}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {day.moreText && (day.moreHref.startsWith("#")
        ? <a href={day.moreHref} className={styles.more}>{day.moreText}</a>
        : <Link href={day.moreHref} prefetch={false} className={styles.more}>{day.moreText}</Link>)}
    </section>
  );
}
