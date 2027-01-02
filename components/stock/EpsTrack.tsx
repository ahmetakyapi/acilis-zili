import type { Dictionary, Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatMoneyCompact, formatPercent, formatPrice } from "@/lib/utils";
import { baseBars } from "./stock-lines";
import { epsSurprise, formatEpsSurprise, type PastQuarter } from "./past-quarters";
import styles from "./EpsTrack.module.css";

/**
 * EPS İZİ — geçmiş bilançolar tablosunun üstünde, çeyrek başına bir sütun
 * (23 Eylül).
 *
 * NEDEN: bölümün tek görseli dört bölmeli "Beklenti Karnesi" idi ve tablo
 * dört sayıyı 1318 piksele yayıyordu; EPS değerleri 173-212 piksellik
 * sütunlarda ~35 piksel yer tutuyor, gidişat (1,30 → 1,62 → 1,87 → 2,22)
 * rakam rakam okunarak çıkarılıyordu. İz aynı sayıları UZUNLUK olarak veriyor
 * (CLAUDE.md "Karşılaştırılan her büyüklük bir de ÇİZGİ olarak okunur").
 * Soldan sağa eskiden yeniye — sitenin okuma yönü zamanla aynı.
 *
 * MERMİ GRAFİĞİ (26 Eylül). İlk sürüm bir "lollipop"tu: halka beklenti,
 * nokta gerçekleşen, aralarında saç teli. Boş alanda yüzen noktalar bir
 * sütun grafiği gibi okunmuyordu ve "sütun grafiği kötü" diye bildirildi.
 * Şimdi beklenti kesik çizgili geniş bir çerçeve, gerçekleşen onun içinde
 * dolu bir sütun; ikisi de sıfırdan.
 *
 * Satırlar tablonunkiyle AYNI dizi (`buildPastQuarters`) ve sapma aynı
 * kuralla yazılıyor (`formatEpsSurprise`: yüzde tek ondalık ya da dolar
 * farkı), yani iz ile tablo bir çeyrek için iki farklı sayı gösteremez.
 * Renk tek taşıyıcı değil: yön yazının içinde işaretli (+/−).
 *
 * Çizim `aria-hidden` değil ama erişilebilir veri TABLODA; şekil yalnızca
 * tek cümlelik bir özetle adlanıyor. İstemci JavaScript'i yok: konumlar
 * sunucuda yüzde olarak hesaplanıyor, çizgiler `data-motion-draw="bar"` ile
 * bir kez büyüyor, noktalar `spark-dot` ile oturuyor.
 */
/** İzde en çok bu kadar çeyrek — tablonun gösterdiği kadar. */
const MAX_QUARTERS = 8;
/** Sıfırın altına inen çeyrekte alt uca bırakılan pay. */
const DOMAIN_PAD = 0.12;
/** Üst uçtaki pay: en yüksek sütunun sapma künyesi oraya iner. */
const DOMAIN_PAD_TOP = 0.46;

export function EpsTrack({
  rows,
  locale,
  currency,
  t,
}: {
  /** En yeni çeyrek başta — tablonun sırası. */
  rows: readonly PastQuarter[];
  locale: Locale;
  currency: string | boolean;
  t: Dictionary;
}) {
  const quarters = rows
    .filter((row) => row.epsActual !== null || row.epsEstimate !== null)
    .slice(0, MAX_QUARTERS)
    .reverse();
  const paired = quarters.filter((row) => row.epsActual !== null && row.epsEstimate !== null);
  // Tek çeyrekte bir iz çizilmez: gidişatı olmayan tek nokta tablonun kopyası.
  if (paired.length < 2) return null;

  const values = quarters.flatMap((row) =>
    [row.epsEstimate, row.epsActual].filter((value): value is number => value !== null),
  );
  /* SÜTUNLAR SIFIRDAN (26 Eylül). Mermi grafiğinde uzunluk değerin kendisi;
     taban sıfır olmazsa 1,30 ile 2,22 arasındaki fark olduğundan büyük
     görünürdü. Aralık bu yüzden sıfırı her zaman içeriyor; zarar eden
     çeyrek sıfır çizgisinin ALTINA iniyor. Üstte sapma künyesine pay. */
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const spanV = hi - lo || 1;
  const top = hi + spanV * DOMAIN_PAD_TOP;
  const bottom = lo < 0 ? lo - spanV * DOMAIN_PAD : lo;
  const y = (value: number) => ((value - bottom) / (top - bottom)) * 100;
  const zero = y(0);
  const crossesZero = lo < 0;
  /** Değerden sıfıra uzanan sütunun yeri: alt kenar ve boy (yüzde). */
  const bar = (value: number) => ({
    bottom: `${Math.min(zero, y(value))}%`,
    height: `${Math.max(Math.abs(y(value) - zero), 0.8)}%`,
  });

  const beat = paired.filter((row) => epsSurprise(row.epsEstimate, row.epsActual)?.direction === "up").length;
  const summary = (
    beat === paired.length
      ? t.earnings.beatRecordAll
      : beat === 0
        ? t.earnings.beatRecordNone
        : t.earnings.beatRecordLine
  )
    .replace("{total}", String(paired.length))
    .replace("{beat}", String(beat));

  /* ÖZET SÜTUNU (26 Eylül). Dört sütun 1300 piksellik panele yayılınca
     araları boş kalıyor ve grafik kartla uyumsuz, "tuhaf" duruyordu.
     Grafik artık solundaki bir özetle birlikte: kaç çeyrekte beklenti
     aşıldı (dört küçük işaretle), ortalama sapma ve son çeyreğin EPS'i.
     Ortalama yalnızca yüzde sapmalardan; mutlak (dolar) sapma karışırsa
     iki ayrı birim toplanırdı. */
  const pctSurprises = paired
    .map((row) => epsSurprise(row.epsEstimate, row.epsActual))
    .filter((value): value is NonNullable<typeof value> => value !== null && value.kind === "pct");
  const avg = pctSurprises.length === paired.length && pctSurprises.length > 0
    ? pctSurprises.reduce((sum, item) => sum + item.value, 0) / pctSurprises.length
    : null;
  const latest = [...quarters].reverse().find((row) => row.epsActual !== null) ?? null;
  const revenueValues = quarters.map((row) => row.revenueActual);
  /* Gelir sırası çeyreklerin en az dörtte üçünde gelir varsa (tablo sütunuyla
     aynı eşik, PastEarnings → `mostly`): yarısı boş bir sıra boş taban
     çizgilerinden ibaret görünüyordu (sahte NVDA, 4 çeyreğin 2'si). */
  const revenue =
    revenueValues.filter((v) => v !== null && v > 0).length >= Math.max(2, Math.ceil(quarters.length * 0.75))
      ? baseBars(revenueValues)
      : null;

  return (
    <div className={styles.wrap}>
    <aside className={styles.aside}>
      <p className={styles.asideLabel}>{t.earnings.beatRecord}</p>
      <p className={styles.beatCount}>
        {t.earnings.epsBeatCount.replace("{beat}", String(beat)).replace("{total}", String(paired.length))}
      </p>
      <span aria-hidden className={styles.beatMarks}>
        {paired.map((row) => (
          <i key={row.key} data-beat={epsSurprise(row.epsEstimate, row.epsActual)?.direction === "up" || undefined} />
        ))}
      </span>
      <dl className={styles.asideFacts}>
        {avg !== null && (
          <div>
            <dt>{t.earnings.epsAvgSurprise}</dt>
            <dd className="numeral" data-tone={avg > 0 ? "up" : avg < 0 ? "down" : undefined}>{formatPercent(avg, locale, 1)}</dd>
          </div>
        )}
        {latest?.epsActual !== null && latest && (
          <div>
            <dt>{t.earnings.epsLatest}</dt>
            <dd className="numeral">{formatPrice(latest.epsActual, locale, { currency })}</dd>
          </div>
        )}
      </dl>
    </aside>
    <figure className={styles.track} aria-label={summary}>
      {/* LEJANT KALKTI (19 Aralık 2026, mobil turu 3; ORTAK kural: lejant
          satırı yok, görsel kendini anlatır). Her sütunun üstünde gerçekleşen
          EPS ve beklenti farkı yazılı; kesikli çerçeve beklentinin yeri,
          değeri çerçevenin kendi etiketinde. */}
      {/* SIFIR ÇİZGİSİ yalnızca aralık sıfırı geçiyorsa (zarardan kâra ya
          da tersi). Her sütunun çizim alanı onu kendi içinde çiziyor;
          sütunlar arasında boşluk olmadığı için tek bir çizgi gibi okunuyor. */}
      <ol
        className={styles.columns}
        style={{
          gridTemplateColumns: `repeat(${quarters.length}, minmax(0, 1fr))`,
          "--eps-zero": `${zero}%`,
        } as React.CSSProperties}
        data-zero={crossesZero || undefined}
      >
        {quarters.map((row) => {
          const surprise = epsSurprise(row.epsEstimate, row.epsActual);
          const est = row.epsEstimate;
          const act = row.epsActual;
          return (
            <li key={row.key} className={styles.column}>
              <span aria-hidden className={styles.plot}>
                {/* Sapma künyesi iki sütunun YÜKSEĞİNİN hemen üstünde — hangi
                    sayının hangi çeyreğe ait olduğu çizgi izlenmeden okunuyor. */}
                {surprise && est !== null && act !== null && (
                  <span
                    className={cn("numeral", styles.surprise)}
                    data-tone={surprise.direction}
                    style={{ bottom: `calc(${y(Math.max(est, act, 0))}% + 6px)` }}
                  >
                    <b>{formatPrice(act, locale, { currency })}</b>
                    <small>{formatEpsSurprise(surprise, locale, currency)}</small>
                  </span>
                )}
                {/* BEKLENTİ: geniş, kesik çizgili bir çerçeve. GERÇEKLEŞEN:
                    onun içinde dolu, daha dar bir sütun. Dolu sütun çerçeveyi
                    aşıyorsa beklenti aşıldı, altında kalıyorsa ıskalandı —
                    göz okumadan görüyor. İkisi de sıfırdan uzanıyor ve
                    görünüme girince bir kez büyüyor (`data-motion-draw`). */}
                {est !== null && (
                  <span className={styles.estimate} data-neg={est < 0 || undefined} data-motion-draw="bar" style={bar(est)}>
                    <span className={cn("numeral", styles.estimateValue)}>
                      {t.calendar.forecast} {formatPrice(est, locale, { currency })}
                    </span>
                  </span>
                )}
                {act !== null && (
                  <span
                    className={styles.actual}
                    data-tone={surprise?.direction ?? "flat"}
                    data-motion-draw="bar"
                    style={bar(act)}
                  />
                )}
              </span>
              <span className={cn("numeral", styles.axis)}>{row.shortLabel ?? ""}</span>
            </li>
          );
        })}
      </ol>
      {revenue && (
        /* GELİR DE ÇEYREK ÇEYREK (19 Aralık 2026, brif: "çeyrek başına gelir
           ve EPS, beklenti farkı; tabana oturan çubuklar"). Gelir yalnız
           tablodaydı ve tablo katlıydı. EPS sütunlarıyla aynı ızgarada ince
           bir sıra: tabandan değere çubuk (ölçek en büyük çeyrek,
           `baseBars`), üstünde değer ve beklenti farkı. */
        <div className={styles.revenue}>
          <p className={styles.revenueLabel}>{t.stockHero.revenue}</p>
          <ol className={styles.revenueColumns} style={{ gridTemplateColumns: `repeat(${quarters.length}, minmax(0, 1fr))` }}>
            {quarters.map((row, i) => {
              const h = revenue[i];
              const gap =
                row.revenueActual !== null && row.revenueEstimate !== null && row.revenueEstimate > 0
                  ? ((row.revenueActual - row.revenueEstimate) / row.revenueEstimate) * 100
                  : null;
              return (
                <li key={row.key}>
                  {row.revenueActual !== null && (
                    <span className={cn("numeral", styles.revenueValue)}>
                      {formatMoneyCompact(row.revenueActual, locale, typeof currency === "string" ? currency : null)}
                      {gap !== null && (
                        <small data-tone={gap > 0 ? "up" : gap < 0 ? "down" : undefined}>{formatPercent(gap, locale, 1)}</small>
                      )}
                    </span>
                  )}
                  {/* Geliri bilinmeyen çeyrek sıfır gibi okunmasın. */}
                  {row.revenueActual === null && <span className={cn(styles.revenueValue, styles.revenueMissing)}>–</span>}
                  <span aria-hidden className={styles.revenuePlot}>
                    {h !== null && h !== undefined && <i style={{ height: `${h}%` }} data-motion-draw="bar" />}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </figure>
    </div>
  );
}
