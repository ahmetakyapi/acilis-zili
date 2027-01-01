import type { CSSProperties } from "react";
import { frequencyLabel } from "@/components/calendar/DividendCalendar";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { DataStamp, EmptyState, Panel, PanelHeader } from "@/components/ui/primitives";
import { getSymbolDividends } from "@/lib/dividend-data";
import { getDictionary, type Locale } from "@/lib/i18n";
import { todayEt } from "@/lib/market-hours";
import {
  formatEtDateCompact,
  formatEtDateMedium,
  formatPrice,
  cn,
  plural,
} from "@/lib/utils";
import styles from "@/components/calendar/Dividends.module.css";
import { dividendCell } from "./dividend-copy";
import { rateDigits } from "./rate-digits";
import yr from "./DividendYears.module.css";
import facts from "./DividendFacts.module.css";

/**
 * Hisse sayfasının temettü paneli — sunucu bileşeni.
 *
 * Sıra ekran düzeninin sırası: başlık, sıradaki hak kesim (künye şeridi),
 * yıllara göre toplam (ölçü ızgarası, çubuklu), son ödemeler, künyeler
 * (stopaj, T+1), damga.
 *
 * YIL TOPLAMI ÇUBUKLU, çünkü panelin sorduğu soru "temettü artıyor mu" ve
 * cevabı üç sayının karşılaştırması (CLAUDE.md: karşılaştırılan her
 * büyüklük bir de çizgi olarak okunur). İçinde bulunulan yıl KISMİ ve
 * öyle etiketleniyor: eylüldeki bir yılın toplamı, tam yılın yanında
 * düşüş gibi okunurdu.
 *
 * Sayfaya yerleşimi bu paketin işi değil; çağıran yalnızca `symbol` ve
 * `locale` veriyor, sözlüğü panel kendisi okuyor.
 */

const RECENT_ROWS = 4;
/* Tam genişlikte altı ödeme (14 Kasım 2026): Son Ödemeler kolonu yılların
   yanında 75 piksel kısa bitiyordu (1440, ölçüldü: yıllar 212, liste 137);
   elde on beş ödeme varken dördünü basıp boş zemin bırakmak yerine kolon
   kendi verisiyle doluyor. */
const RECENT_ROWS_WIDE = 6;
/* Küçük tutarın hane sayısı: components/stock/rate-digits.ts (10 Kasım 2026). */

export async function DividendPanel({
  symbol,
  locale,
  wide = false,
}: {
  symbol: string;
  locale: Locale;
  /** Tam genişlikte duruyorsa: yıl toplamları ile son ödemeler yan yana. */
  wide?: boolean;
}) {
  const t = getDictionary(locale);
  const x = t.marketExtras;
  const result = await getSymbolDividends(symbol);
  const money = (value: number) =>
    formatPrice(value, locale, { currency: true, digits: rateDigits(value) });

  if (!result.ok) {
    return (
      <Panel className={styles.panel}>
        <PanelHeader title={x.panelTitle} />
        <EmptyState compact title={t.common.noData} hint={t.common.noDataHint} />
      </Panel>
    );
  }

  const { past, next } = result;
  /* TEMETTÜ ÖDEMEYEN ŞİRKETTE TEK SATIR (14 Kasım 2026, görsel tur). Boş
     panel başlık + cümle + stopaj paragrafı + damga basıyordu (1320×182):
     ödenmeyen bir temettünün vergisini anlatan dört satır. Yokluk bir
     bilgi, tek cümlede kalır; stopaj notu ve damga ödeme olan şirkette. */
  if (past.length === 0 && !next) {
    return (
      /* `data-dividend-none`: bilanço bölümünde başka hiçbir şey yoksa bölüm
         bu tek satıra iner (29 Kasım 2026; stock.module.css → "BOŞ BİLANÇO
         BÖLÜMÜ"). */
      <Panel className={cn(styles.panel, wide && styles.panelWide)} data-dividend-none="">
        <PanelHeader title={x.panelTitle} meta={x.panelNone} />
      </Panel>
    );
  }
  const currentYear = Number(todayEt().slice(0, 4));
  const years = new Map<number, { total: number; count: number }>();
  for (const item of past) {
    const year = Number(item.exDate.slice(0, 4));
    const entry = years.get(year) ?? { total: 0, count: 0 };
    entry.total += item.rate;
    entry.count += 1;
    years.set(year, entry);
  }
  const yearRows = [...years.entries()].sort(([a], [b]) => b - a);
  const peak = Math.max(...yearRows.map(([, entry]) => entry.total), Number.EPSILON);
  const recent = [...past].reverse().slice(0, wide ? RECENT_ROWS_WIDE : RECENT_ROWS);
  const lastPaid = past.reduce<(typeof past)[number] | null>((best, item) => (!best || item.exDate > best.exDate ? item : best), null);
  const freq = frequencyLabel(result.frequency, t);
  /* Temel Göstergeler'in sayısıyla aynı kaynak ve aynı basamak; altında
     nasıl kurulduğu ("0,25 $ × 4"). */
  const cell = dividendCell(result.yield, locale, t);
  const stopped = result.yield?.kind === "stopped";

  return (
    <Panel className={cn(styles.panel, wide && styles.panelWide)}>
      <PanelHeader title={x.panelTitle} meta={freq ?? undefined} />
        <>
          {/* ÜÇ SAYI ÖNCE (19 Aralık 2026, mobil turu 3; brif: "verim, son ödeme
              ve sıradaki tarih"). Önce yalnız açıklanmış bir sonraki ödeme
              varsa dört kutulu şerit basılıyordu; verim "Son Ödemeler"
              başlığının yanında, son ödeme listenin içindeydi. Şimdi her
              temettü ödeyen hissede aynı üç kutu: verim, son ödeme (tutar +
              tarih), sıradaki (hak kesim günü + tutar; yoksa "Açıklanmadı").
              Son alım günü sıradakinin altında, çünkü T+1'de asıl soru o. */}
          <dl className={facts.facts}>
            <div>
              <dt>{t.stockHero.dividendYield}</dt>
              {cell ? (
                <>
                  <dd className="numeral">{cell.value}</dd>
                  {cell.method && !stopped && <dd className={cn("numeral", facts.sub)}>{cell.method}</dd>}
                </>
              ) : (
                <dd className={facts.none}>–</dd>
              )}
            </div>
            <div>
              <dt>{t.stockHero.dividendLast}</dt>
              {lastPaid ? (
                <>
                  <dd className="numeral">{money(lastPaid.rate)}</dd>
                  <dd className={cn("numeral", facts.sub)}>{formatEtDateMedium(lastPaid.exDate, locale)}</dd>
                </>
              ) : (
                <dd className={facts.none}>–</dd>
              )}
            </div>
            <div>
              <dt>{t.stockHero.dividendNext}</dt>
              {next ? (
                <>
                  <dd className="numeral">{formatEtDateMedium(next.exDate, locale)}</dd>
                  <dd className={cn("numeral", facts.sub)}>
                    {money(next.rate)}
                    {result.nextLastBuy && <> · {x.lastBuy} {formatEtDateCompact(result.nextLastBuy, locale)}</>}
                  </dd>
                </>
              ) : (
                /* Ödemeyi kesen şirkette "Açıklanmadı" sıradaki bir ödeme
                   varmış gibi okunuyordu (INTC, 24 Aralık 2026). */
                <dd className={facts.none}>{stopped ? "–" : t.stockHero.dividendNextUnknown}</dd>
              )}
            </div>
          </dl>

          {/* GÖVDE SARMALI — dar panelde `display:contents` (düzen eskisi
              gibi), `wide`da iki sütunluk ızgara. */}
          {/* TELEFONDA ÖDEME LİSTESİ VE VERGİ NOTU KATLI (1 Ocak 2027): üç sayı
              ve yılların şeridi kartın cevabı; altı ödeme ile stopaj paragrafı
              ~330 pikseldi. 640 ve üstünde ikisi de açık. */}
          <div style={{ "--fold-inset": "var(--panel-inset)" } as CSSProperties}>
          <FoldToggle id={`temettu-${symbol}`} phone hiddenCount={1} more={t.stockDepth.dividendMore} less={t.stockDepth.detailsLess}>
          <div className={styles.panelBody}>
          {yearRows.length > 0 && (
            /* YILLAR SATIR SATIR, 12 PİKSELLİK ŞERİTLE (14 Kasım 2026).
               Gerekçe ve önceki ölçüm DividendYears.module.css. Şerit ortak
               `value-lane`/`value-bar` (soldan dolar, `data-draw` ile ekrana
               girince bir kez); oran yılların en büyüğüne göre. */
            <dl className={yr.years}>
              {yearRows.map(([year, entry]) => (
                <div key={year} className={yr.row}>
                  <dt>
                    <span className={cn("numeral", yr.year)}>
                      {year}
                      {year === currentYear && <small>{x.partialYear}</small>}
                    </span>
                    <span className={yr.count}>{plural(entry.count, x.paymentsOne, x.payments).replace("{n}", String(entry.count))}</span>
                  </dt>
                  <dd>
                    <span className={cn("value-lane", yr.lane)} data-draw="" aria-hidden>
                      <i className="value-bar bar-fill" style={{ left: 0, width: `${Math.max(1.5, (entry.total / peak) * 100)}%` }} />
                    </span>
                    <span className={cn("numeral", yr.amount)}>{money(entry.total)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {recent.length > 0 && (
            <div className={styles.recent} data-fold="">
              {/* GETİRİ TAHMİNİ BAŞLIĞIN SAĞINDA (30 Eylül): listenin altında
                  kendi satırını tutuyordu; aynı ödemelerden türüyor ve
                  onların başlığında okunuyor. */}
              <div className={styles.recentHead}>
                <h3>{x.recentPayments}</h3>
              </div>
              <ul>
                {recent.map((item) => (
                  <li key={`${item.exDate}-${item.rate}`}>
                    <span className="numeral">{formatEtDateMedium(item.exDate, locale)}</span>
                    <span className="numeral">{money(item.rate)}</span>
                    {item.special && <span className={styles.badge}>{x.special}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          </div>
      <div>
      <div className={styles.notes} data-fold="">
        {past.some((item) => item.splitAdjusted) && <p>{x.dividendSplitNote}</p>}
        <p>
          {result.foreign ? x.withholdingForeign : x.withholding}{" "}
          {/* Oran bireysel yatırımcı için anlaşma oranı (%20); %15 yalnızca
              oy hakkının %10'unu tutan şirketlere uygulanıyor. */}
          {!result.foreign && (
            <>
              <Link href="/rehber/w-8ben" className={styles.inlineLink}>{x.w8benGuide}</Link>
              <span aria-hidden> · </span>
            </>
          )}
          <Link href="/vergi" className={styles.inlineLink}>{x.taxGuide}</Link>
        </p>
        {/* YÖNTEM KATLAMADA (30 Eylül, "daha kompakt"). T+1 kuralı ve getiri
            yöntemi iki uzun paragraftı; stopaj cümlesi (okuyucunun cebine
            dokunan tek bilgi) açıkta kalıyor, ikisi katlamada. */}
        {/* "NASIL OKUNUR" KALKTI (19 Aralık 2026, ORTAK kural). T+1 kuralının
            özü sıradaki ödemenin "Son Alım" satırında; verim yöntemi kutunun
            adında ("~" yaklaşık değer). */}
      </div>
      </div>
          </FoldToggle>
          </div>
        </>
      <DataStamp labels={t.data} source={x.dividendSource} at={result.fetchedAt} locale={locale} className={styles.stamp} />
    </Panel>
  );
}
