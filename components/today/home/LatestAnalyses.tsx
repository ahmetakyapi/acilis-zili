import type React from "react";
import { SpotlightCard } from "@/components/motion/PremiumMotion";
import { VerdictPill } from "@/components/ui/VerdictPill";
import styles from "@/components/today/TodayExperience.module.css";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { ScoreRing } from "@/components/earnings/ScoreRing";
import { PanelHeader, PanelLink, LogoTile } from "@/components/ui/primitives";
import { getAnalyses, getSymbolNames } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { analysisHref, verdictLabel, verdictOf, } from "@/lib/analysis";
import { cn, formatEtDateCompact, formatPercentPlain } from "@/lib/utils";
import { robustScale } from "@/lib/analysis-visuals";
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

  const meta = await getSymbolNames([
    ...new Set(analyses.map((row) => row.symbol)),
  ]);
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
  | "verdict"
  | "score"
  | "revenueYoyPct"
  | "epsSurprisePct"
  | "reactionPct"
>;

/* SÜTUN BAŞINA TEK EKSEN, SIFIR VERİNİN YERİNDE (1 Aralık 2026, sahibinin
   sözü: "burası da çok daha iyi ve görsel olmalı… daha net okunabilmeli bu
   alanlar"). Eski `MetricStrip` sıfırı her ölçüde kulvarın ORTASINA
   koyuyordu: gelir ve HBK sürprizi neredeyse hep artı olduğu için kulvarın
   sol yarısı boş kalıyor, değer 64 piksellik yarıya sıkışıyor ve %0,2 /
   %6 gibi değerler 1–4 piksellik NOKTAYA düşüyordu (sahte veri, 1440: 48
   şeridin en kısası 1,3 piksel, üçü 4 pikselin altında). Şimdi her sütunun
   ekseni listenin kendi verisinden: eksi taraf eksi değerlerin, artı taraf
   artı değerlerin uca dayanıklı ölçeği (`robustScale`, %85'lik dilim),
   ikisi de sütunun TÜMÜNÜN ölçeğiyle tavanlı — yoksa tek bir aykırı
   (HBK'da −%71,4) eksi tarafı 75'e çekiyor, artı değerlerin çoğu
   kulvarın beşte birine sıkışıyordu (ölçüldü: sıfır %80'deydi, tavanla
   %62). Eksi değer yoksa sıfır kulvarın SOL ucunda, hepsi eksiyse SAĞ ucunda;
   ikisi de varsa sıfır oranında bir yerde ve orada sönük sıfır çentiği
   durur. Ölçek doğrusal ve sütunda ortak: aynı sütundaki iki çubuk
   birbirine dürüstçe kıyaslanır. Çubuk en az 3 piksel (sıfıra dayalı düz
   uç + yuvarlak dış uç: nokta değil kısa bir saplama okunur); sıfır değer
   çubuk basmaz. Ölçeği aşan değer uçta durur, gerçeği sayı söyler. */
type Axis = { neg: number; pos: number };

function axisOf(values: readonly (number | null | undefined)[]): Axis {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const neg = nums.filter((v) => v < 0);
  const pos = nums.filter((v) => v > 0);
  const cap = robustScale(nums);
  return {
    neg: neg.length > 0 ? Math.min(cap, robustScale(neg)) : 0,
    pos: pos.length > 0 || neg.length === 0 ? Math.min(cap, robustScale(pos)) : 0,
  };
}

function AxisBar({ value, axis, className }: { value: number; axis: Axis; className?: string }) {
  const span = axis.neg + axis.pos;
  const zero = (axis.neg / span) * 100;
  const side = value < 0 ? axis.neg : axis.pos;
  const share = (Math.min(Math.abs(value), side) / span) * 100;
  const width = `max(3px, ${share.toFixed(2)}%)`;
  return (
    <span aria-hidden data-draw className={cn("value-lane", className)}>
      {value !== 0 && (
        <i
          className="value-bar bar-fill"
          data-tone={value > 0 ? "up" : "down"}
          data-end={value > 0 ? "end" : "start"}
          style={value > 0 ? { left: `${zero}%`, width } : { right: `${100 - zero}%`, width }}
        />
      )}
      {axis.neg > 0 && axis.pos > 0 && <i className="value-notch" data-quiet style={{ left: `${zero}%` }} />}
    </span>
  );
}

/** "▲ %44,1" — yön üçgeni sayıdan küçük, rengi yönden; sıfır nötr. */
function Signed({ value, digits, locale, className }: { value: number; digits: number; locale: Locale; className?: string }) {
  return (
    <b className={cn("numeral", rowStyles.signed, value > 0 ? "text-up" : value < 0 ? "text-down" : "text-muted", className)}>
      {value !== 0 && <span aria-hidden className={rowStyles.tri}>{value > 0 ? "▲" : "▼"}</span>}
      {formatPercentPlain(value, locale, digits)}
    </b>
  );
}

/** Son analizlerin saf görünümü — veri `LatestAnalyses`te (`olcum` skill'i). */
export function LatestAnalysesView({
  analyses,
  logos,
  locale,
  t,
}: {
  analyses: readonly AnalysisListRow[];
  logos: Record<string, string | null | undefined>;
  locale: Locale;
  t: Dictionary;
}) {
  /* Öne çıkan kartın üç ölçüsü listenin ortak ekseninde — kartın şeridi
     aşağıdaki satırların büyüklüğüyle aynı dilde okunsun (eksen yukarıda,
     "SÜTUN BAŞINA TEK EKSEN"). */
  const axes = {
    revenue: axisOf(analyses.map((row) => row.revenueYoyPct)),
    eps: axisOf(analyses.map((row) => row.epsSurprisePct)),
    reaction: axisOf(analyses.map((row) => row.reactionPct)),
  };
  const L = t.analysisVisuals.list;
  const figuresOf = (row: AnalysisListRow) => [
    { key: "revenue", label: L.revenue, value: row.revenueYoyPct, digits: 0, axis: axes.revenue },
    { key: "eps", label: L.eps, value: row.epsSurprisePct, digits: 1, axis: axes.eps },
    { key: "reaction", label: L.reaction, value: row.reactionPct, digits: 1, axis: axes.reaction },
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
               satırlarla aynı ölçekte). */
            const figures = figuresOf(row).filter(
              (figure): figure is (typeof figure) & { value: number } => figure.value !== null,
            );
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
                    {figures.length > 0 && (
                      <dl className={rowStyles.figures} style={{ "--cols": figures.length } as React.CSSProperties}>
                        {figures.map((figure) => (
                          <div key={figure.key}>
                            <dt>{figure.label}</dt>
                            <dd>
                              <Signed value={figure.value} digits={figure.digits} locale={locale} className={rowStyles.hero} />
                              <AxisBar value={figure.value} axis={figure.axis} className={rowStyles.heroLane} />
                            </dd>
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
                    ve 15 piksellik sayı (700). */}
                <span className={rowStyles.metrics}>
                  {figuresOf(row).map((figure) => (
                    <span key={figure.key} className={rowStyles.metric} data-key={figure.key}>
                      {figure.value !== null && (
                        <>
                          <span className={rowStyles.metricHead}>
                            <span className={rowStyles.metricLabel}>{figure.label}</span>
                            <Signed value={figure.value} digits={figure.digits} locale={locale} />
                          </span>
                          <AxisBar value={figure.value} axis={figure.axis} className={rowStyles.lane} />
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
