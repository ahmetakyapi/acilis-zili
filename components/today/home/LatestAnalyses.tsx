import type React from "react";
import { SpotlightCard } from "@/components/motion/PremiumMotion";
import { VerdictPill } from "@/components/ui/VerdictPill";
import styles from "@/components/today/TodayExperience.module.css";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { ScoreRing } from "@/components/earnings/ScoreRing";
import { PanelHeader, PanelLink, LogoTile } from "@/components/ui/primitives";
import { getAnalyses, getSymbolNames } from "@/lib/data";
import { leadEps, leadRevenue, type LeadFigure } from "@/lib/analysis-lead";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { analysisHref, verdictLabel, verdictOf, } from "@/lib/analysis";
import { cn, formatCompact, formatEtDateCompact, formatPercent, formatPercentPlain, formatPrice, MONEY_GAP } from "@/lib/utils";
import { figureTone } from "@/lib/home-visuals";
import rowStyles from "./LatestAnalyses.module.css";

/* Sol kolonun yedek kapasitesi — gerekçe `LatestAnalyses` içinde. */
const ANALYSES_BASE = 5;
const ANALYSES_MAX = 16;

/* ==========================================================================
   Son analizler
   ========================================================================== */

/**
 * Son bilanço analizleri.
 *
 * Kapı (Tümünü Gör) başlıkta duruyor. Boş liste basılmıyor: analiz yoksa
 * panel hiç çıkmıyor ve ızgara satırı kendiliğinden kapanıyor — okuma girişi
 * yukarıdaki Mercek bloğunda zaten var.
 */
export async function LatestAnalyses({
  locale,
  t,
}: {
  locale: Locale;
  t: Dictionary;
}) {
  /* BEŞ SATIR TABAN, SEKİZE KADAR YEDEK — favoriler listesindekiyle aynı
     kurgu, bu kez SOL kolon için. Sol kolonun boyu o günün verisine bağlı:
     bilanço açıklayan şirket yoksa "Bugün Bilanço Açıklayanlar" boş duruma
     düşüyor ve panel 156 piksele iniyor. Ölçüldü — böyle bir günde sol kolon
     1440 pikselde 127 piksel kısa kalıyordu ve o boşluğu kapatacak hiçbir
     şey yoktu.
     Sunucu sekiz satırın tamamını basıyor, beşten sonrası `hidden`;
     kaçının açılacağına tarayıcı iki kolonun dibini ölçerek karar veriyor
     (`FillColumn`). JavaScript kapalıysa beş satır kalıyor.
     SEKİZ → ON ALTI (29 Ekim, sahibinin ekranı: "sol taraf çok kısa, sağ
     taraf çok uzun"). Giriş yapmış okurda favoriler listesi ve Claude'un
     notu yan kolonu ~400 piksel uzatıyor; sekiz satırın hepsi açılmış ve
     sol kolon yine ~500 piksel kısa kalmıştı. Satır ~62 piksel; on altı
     satır o farkı kapatıyor, sığmayan yedek gizli kalıyor. */
  const analyses = await getAnalyses(locale, { limit: ANALYSES_MAX });

  if (analyses.length === 0) return null;

  /* GELİR BEKLENTİSİ TAKVİMDEN ALINMIYOR (21 Aralık 2026, canlıda
     bakıldı). Aynı gün takvim satırının beklentisiyle çizildi: MU kartı
     "63,6 Mr $ ▼ %0,4 · Beklenti 63,8 Mr $" diyordu, hemen altındaki analiz
     metni "beklentinin %2,3 üzerinde". Sağlayıcının konsensüsü analizin
     kullandığından başka bir an ya da tanım; aynı kartta iki ters yön.
     Kayıt gelir beklentisini tutmuyor (HBK'nınki sapmadan çözülüyor), o
     yüzden gelir yıllık büyümeyle çiziliyor. Kayda alan eklenirse
     `leadRevenueEstimate` oradan beslenir. */
  const meta = await getSymbolNames([...new Set(analyses.map((row) => row.symbol))]);
  return (
    <LatestAnalysesView
      analyses={analyses}
      logos={Object.fromEntries(Object.entries(meta).map(([symbol, row]) => [symbol, row?.logoUrl ?? null]))}
      locale={locale}
      t={t}
    />
  );
}

type AnalysisListRow = Pick<
  Awaited<ReturnType<typeof getAnalyses>>[number],
  | "symbol"
  | "period"
  | "periodLabel"
  | "company"
  | "reportDate"
  | "headline"
  | "locale"
  | "revenue"
  | "eps"
  | "verdict"
  | "score"
  | "revenueYoyPct"
  | "epsSurprisePct"
  | "reactionPct"
>;

/* ÇUBUK YERİNE HAP (19 Aralık 2026, telefon turu 3; sahibinin sözü:
   "daha görsel, daha anlaşılabilir, daha iyi olmalı; havada duruyormuş gibi
   hissettirmesin"). 1 Aralık'tan beri her ölçü sütunu kendi ekseninde bir
   çubuk çiziyordu (`AxisBar`: sıfır verinin yerinde, %85'lik dilimle
   tavanlı ölçek). Telefonda bu üç kusur bıraktı: (1) çubukların ortak
   tabanı yoktu, kulvar kartın içinde serbest duruyordu; (2) tavanı aşan
   %366 kulvarı doldururken %3,9'luk HBK sürprizi kulvarın ortasındaki
   sıfırdan açılıyordu, iki satır iki ayrı cetvel gibi okunuyordu; (3)
   eksenin nerede başladığı yazmıyordu. Aynı satırda yıllık büyüme, sürpriz
   ve fiyat tepkisi üç farklı büyüklük; ortak cetvele oturamazlar
   (arayuz.md: "karşılaştırılamayan ölçüde çubuk HİÇ basılmaz"). Şimdi her
   ölçü kendi etiketiyle NET BİR HAP: yön üçgeni + işaretsiz yüzde, zemin
   yönün wash'ı, rengi YAZILAN sayıdan (lib/home-visuals.ts → `figureTone`,
   "%0,0" boyanmaz). Hap sabit en az genişlikte, sütunda sağa yaslı. */
function FigurePill({
  value,
  digits,
  locale,
  className,
}: {
  value: number;
  digits: number;
  locale: Locale;
  className?: string;
}) {
  const tone = figureTone(value, digits);
  return (
    <span className={cn("numeral", rowStyles.fig, className)} data-tone={tone}>
      {tone !== "flat" && <span aria-hidden className={rowStyles.tri}>{tone === "up" ? "\u25B2" : "\u25BC"}</span>}
      {formatPercentPlain(value, locale, digits)}
    </span>
  );
}

type LeadCell = {
  key: string;
  label: string;
  value: string | null;
  pct: number | null;
  digits: number;
  pctLabel: string | null;
  sub: string;
};

/** Öne çıkan kartın üç sütunu — tutar, sapma ve alt satır (saf). */
function buildLeadFigures(
  row: AnalysisListRow,
  revenueEstimate: number | null,
  locale: Locale,
  t: Dictionary,
): LeadCell[] {
  const L = t.analysisVisuals.list;
  const money = (value: number) => `${formatCompact(value, locale)}${MONEY_GAP}$`;
  const eps = (value: number) => formatPrice(value, locale, { currency: true });
  const cells: LeadCell[] = [];
  const revenue: LeadFigure = leadRevenue(row, revenueEstimate);
  if (revenue.actual !== null || revenue.pct !== null) {
    const yoy = row.revenueYoyPct !== null ? L.yoy.replace("{value}", formatPercent(row.revenueYoyPct, locale, 0)) : null;
    cells.push({
      key: "revenue",
      label: L.leadRevenue,
      value: revenue.actual !== null ? money(revenue.actual) : null,
      pct: revenue.pct,
      digits: revenue.basis === "yoy" ? 0 : 1,
      pctLabel: revenue.basis === "estimate" ? L.surpriseLabel : revenue.basis === "yoy" ? L.yoyLabel : null,
      sub:
        revenue.basis === "estimate" && revenue.estimate !== null
          ? [L.estimate.replace("{value}", money(revenue.estimate)), yoy].filter(Boolean).join(" \u00b7\u00a0")
          : revenue.basis === "yoy"
            ? L.yoyLabel
            : "",
    });
  }
  const epsFigure = leadEps(row);
  if (epsFigure.actual !== null || epsFigure.pct !== null) {
    cells.push({
      key: "eps",
      label: L.leadEps,
      value: epsFigure.actual !== null ? eps(epsFigure.actual) : null,
      pct: epsFigure.pct,
      digits: 1,
      pctLabel: epsFigure.pct !== null ? L.surpriseLabel : null,
      sub: epsFigure.estimate !== null ? L.estimate.replace("{value}", eps(epsFigure.estimate)) : L.surpriseLabel,
    });
  }
  if (row.reactionPct !== null) {
    cells.push({
      key: "reaction",
      label: L.reaction,
      value: null,
      pct: row.reactionPct,
      digits: 1,
      pctLabel: null,
      sub: L.reactionNote,
    });
  }
  return cells;
}

/** Son analizlerin saf görünümü — veri `LatestAnalyses`te (`olcum` skill'i). */
export function LatestAnalysesView({
  analyses,
  logos,
  leadRevenueEstimate = null,
  locale,
  t,
}: {
  analyses: readonly AnalysisListRow[];
  /** Öne çıkan analizin gelir beklentisi (takvimden); yoksa `null`. */
  leadRevenueEstimate?: number | null;
  logos: Record<string, string | null | undefined>;
  locale: Locale;
  t: Dictionary;
}) {
  const L = t.analysisVisuals.list;
  const figuresOf = (row: AnalysisListRow) => [
    { key: "revenue", label: L.revenue, value: row.revenueYoyPct, digits: 0 },
    { key: "eps", label: L.eps, value: row.epsSurprisePct, digits: 1 },
    { key: "reaction", label: L.reaction, value: row.reactionPct, digits: 1 },
  ] as const;

  return (
    /* KUTUSUZ AÇIK BÖLÜM (14 Kasım, görsel tur; gerekçe
       TodayExperience.module.css → "ÜÇ KAT"). Panel ve `PanelHeader`
       kalktı: üstte hairline, başlık panel başlığı ölçüsünde (Mercek ile
       aynı), öne çıkan kart bölümün tek yüzeyi, satırlar sayfa zemininde. */
    <section className={styles.open}>
      <PanelHeader
        title={t.today.latestAnalyses}
        className="!px-0"
        action={<PanelLink href="/bilancolar/analizler">{t.common.showAll}</PanelLink>}
      />
      {/* SÜTUN BAŞLIĞI LİSTENİN TEPESİNDE (14 Kasım). Üç ölçünün adı
          yalnız İLK satırın hücrelerinde yazıyordu (10 Kasım kararı: 45
          tekrar yerine tek satır) ama o satır bir veri satırıydı: başlık
          hücrenin içinde değerle aynı hatta duruyor, alttaki on dört
          satırın sütunları başlıksız okunuyordu (canlı, 1440). Şimdi adlar
          satırların ÜSTÜNDE kendi hattında, hücrelerle aynı ızgarada
          (hücre eni ve aralık LatestAnalyses.module.css; hap sütunu
          `--pill`); her satır yalnız değer + şerit taşır, ad ekran
          okuyucuda kalır. Başlık satırı süs: `aria-hidden` (adlar hücrede
          `sr-only`). Kaç sütunun göründüğüne yine panelin eni karar verir
          (kap sorgusu). 1 ARALIK: dar kapta (telefon) başlık yok, satır
          iki ölçüyü kendi etiketiyle taşır (module.css → "TELEFONDA"). */}
      <ul className={cn("divide-y divide-line-soft", rowStyles.list)}>
        {analyses.map((row, index) => {
          const verdict = verdictOf(row.verdict);
          const logo = logos[row.symbol];
          if (index === 0) {
            /* ÖNE ÇIKAN KART (31 Ekim). Halka "/ 100" paydası, altta küçük
               bir "Oku" ve ikinci kez yazılmış bir AL hapı taşıyordu;
               sahibinin itirazı "anlamsız duruyor". Artık görüş halkanın
               yanında adıyla, çeyreğin üç ölçüsü şeritle (bilanço karnesinin
               dili) ve tek, belirgin bir eylem.
               1 ARALIK 2026 — ÜÇ ÖLÇÜ KARTIN KAHRAMANI (sahibinin sözü:
               "özellikle mercek kısımlarını çok daha premium görsel ve göze
               hitap eden bir tasarımla ele alalım"). Üç çukur kutuda 12
               piksellik yüzde ve noktaya dönen şerit vardı; kartın en büyük
               puntosu halkadaki puandı, ölçüler özetin ALTINDA kalıyordu.
               Sıra artık tek bakışta: kimlik (56'lık logo, ad 22/700) →
               görüş (halka + adı) → üç ölçü tek çukur bantta, hairline'la
               bölünmüş üç sütun: etiket, display sayı (700, −0,03em) ve 12
               piksellik kalın şerit (satırın kahramanı kuralı) → özet →
               eylem. "Beklentinin %44 Üstünde" gibi bağlam satırı tartıldı:
               sözlükte yalnız HBK için karşılığı var (`dayFlow.beat`),
               üç sütundan birinde bağlam, ikisinde boşluk dengesiz
               duruyordu; bağlamı ortak eksen veriyor (şerit aşağıdaki
               satırlarla aynı ölçekte).
               19 ARALIK 2026: şerit yerine hap, özet iki satır (gerekçe
               yukarıda, `FigurePill`). */
            /* TUTAR + BEKLENTİ + YÜZDE (21 Aralık 2026, sahibinin sözü:
               "gelir değeri, beklenti falan da yazsın, yanında yüzdesel
               değeri yazsın"). Kart yalnız üç yüzde taşıyordu; "▲ %366"nın
               hangi tutar, "▲ %3,9"un hangi beklentiye göre olduğu metne
               inmeden okunmuyordu. Şimdi her sütun: etiket → TUTAR ve
               yanında sapma hapı → altında beklenti. Gelirin beklentisi
               takvimden; yoksa hap yıllık büyümeye döner ve alt satır bunu
               söyler (lib/analysis-lead.ts). Tepkinin tutarı yok: hap ve
               neyin hareketi olduğu. */
            const leadFigures = buildLeadFigures(row, leadRevenueEstimate, locale, t);
            return (
              <li key={`${row.symbol}-${row.period}`}>
                <Link href={analysisHref(row.symbol, row.period)} prefetch={false} className={rowStyles.leadLink} data-verdict={verdict}>
                  <SpotlightCard className={rowStyles.lead}>
                    <div className={rowStyles.identity}>
                      <LogoTile symbol={row.symbol} logoUrl={logo} size="xl" className={rowStyles.leadLogo} />
                      <div>
                        <h3>{row.company}</h3>
                        <small>
                          <span className={rowStyles.symbol}>{row.symbol}</span>
                          <span aria-hidden className={rowStyles.dot}>·</span>
                          {row.periodLabel}
                          <span aria-hidden className={rowStyles.dot}>·</span>
                          {formatEtDateCompact(row.reportDate, locale)}
                        </small>
                      </div>
                    </div>
                    <div className={rowStyles.score}>
                      <ScoreRing score={row.score} verdict={verdict} size={60} />
                      <span className={rowStyles.verdict}>
                        <span>{t.analysis.verdictLabel}</span>
                        <b data-verdict={verdict}>{verdictLabel(verdict, t)}</b>
                      </span>
                    </div>
                    {leadFigures.length > 0 && (
                      <dl className={rowStyles.figures} style={{ "--cols": leadFigures.length } as React.CSSProperties}>
                        {leadFigures.map((figure) => (
                          <div key={figure.key}>
                            <dt>{figure.label}</dt>
                            <dd className={rowStyles.leadMain}>
                              {figure.value && <span className={cn("numeral", rowStyles.leadValue)}>{figure.value}</span>}
                              {figure.pct !== null && (
                                <FigurePill
                                  value={figure.pct}
                                  digits={figure.digits}
                                  locale={locale}
                                  className={figure.value ? undefined : rowStyles.hero}
                                />
                              )}
                              {figure.pctLabel && <span className="sr-only">{figure.pctLabel}</span>}
                            </dd>
                            <dd className={rowStyles.leadSub}>{figure.sub}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <p lang={row.locale} className={rowStyles.excerpt}>{row.headline}</p>
                    <span className={rowStyles.cta}>{t.dayFlow.readAnalysis}<ArrowUpRight size={15} weight="bold" /></span>
                  </SpotlightCard>
                </Link>
                {analyses.length > 1 && (
                  <div className={rowStyles.colHead} aria-hidden="true">
                    <span>{t.today.analysesCompany}</span>
                    <span className={rowStyles.metrics}>
                      {figuresOf(row).map((column) => (
                        <span key={column.key} className={rowStyles.metric} data-key={column.key}>{column.label}</span>
                      ))}
                    </span>
                    <span className={rowStyles.colPill}>{t.today.analysesVerdict}</span>
                  </div>
                )}
              </li>
            );
          }
          return (
            <li
              key={`${row.symbol}-${row.period}`}
              /* `hidden` bu satırda React'in değil FillColumn'un: akışla gelen bölüm
                 henüz hydrate olmadan ölçüp açabiliyor ve React sunucudaki
                 `hidden`ı istemcidekiyle karşılaştırıp uyumsuzluk yazıyordu
                 (ana sayfa, 1440, aralıklı; ölçüldü). Nitelik bilerek React
                 dışında değişiyor; uyarı bastırılıyor, yama yapılmıyor. */
              data-fill={index >= ANALYSES_BASE ? "" : undefined}
              hidden={index >= ANALYSES_BASE}
              suppressHydrationWarning
            >
              <Link href={analysisHref(row.symbol, row.period)} prefetch={false} className={rowStyles.row}>
                <LogoTile symbol={row.symbol} logoUrl={logo} size="lg" className={rowStyles.rowLogo} />
                <span className={rowStyles.who}>
                  <span className={rowStyles.name}>{row.company}</span>
                  {/* Künye sarar, kesilmez (19 Aralık 2026, mobil tur 2): 390'da
                      "RKLB · 3Ç 2026 · 12 K…" kırpılıyordu. Ayraç noktası öğenin
                      `::before`'unda; satır başına düşen nokta kabın taşma
                      payında gizli kalır (LatestAnalyses.module.css → `.meta`). */}
                  <span className={rowStyles.meta}>
                    <span className={cn(rowStyles.metaItem, rowStyles.symbol)}>{row.symbol}</span>
                    <span className={rowStyles.metaItem}>{row.periodLabel}</span>
                    <span className={rowStyles.metaItem}>{formatEtDateCompact(row.reportDate, locale)}</span>
                  </span>
                </span>
                {/* İLK TEPKİ SATIRDA DA (31 Ekim, sahibinin isteği: "çok daha
                    görsel"). Satır yalnız ad ve hap taşıyordu; öne çıkan
                    kartın ölçüsü aynı ölçekte burada da çizili, dar ekranda
                    yer açmak için gizli. Haplar eşit genişlikte
                    (VerdictPill → "EŞİT GENİŞLİK"), sütun hizası bozulmuyor. */}
                {/* ÜÇ ÖLÇÜ, KARTLA AYNI SIRA (10 Kasım, görsel tur). Öne çıkan
                    kart Gelir · HBK Sürprizi · İlk Tepki'yi üç kutuda
                    gösterirken satırlar yalnız tepkiyi taşıyordu: kart çok
                    yoğun, satırlar çok seyrek okunuyor, aynı listenin iki
                    hâli iki ayrı panel gibi duruyordu. Satır artık aynı üç
                    ölçüyü aynı sırada, aynı ortak eksende ve aynı şeritle
                    taşıyor; değeri olmayan ölçünün hücresi boş kalır ama
                    sütun yerini tutar, haplar ve şeritler her satırda aynı
                    hatta. Kaç ölçünün sığdığına PANELİN eni karar veriyor
                    (kap sorgusu; gerekçe ve ölçüm LatestAnalyses.module.css).
                    1 ARALIK: `MetricStrip` (5 piksellik kulvarda 1 piksele
                    düşen dolgu) yerine kalın değer çubuğu (`value-bar`, 8)
                    ve 15 piksellik sayı (700).
                    19 ARALIK 2026: çubuk yerine hap (`FigurePill`); sütun
                    hizası aynı, hap sütunda sağa yaslı. */}
                <span className={rowStyles.metrics}>
                  {figuresOf(row).map((figure) => (
                    <span key={figure.key} className={rowStyles.metric} data-key={figure.key}>
                      {figure.value !== null && (
                        <>
                          <span className={rowStyles.metricLabel}>{figure.label}</span>
                          <FigurePill value={figure.value} digits={figure.digits} locale={locale} />
                        </>
                      )}
                    </span>
                  ))}
                </span>
                <VerdictPill verdict={verdict} label={verdictLabel(verdict, t)} score={row.score} className={rowStyles.pill} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
