import { ArrowDown, ArrowRight, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { auth } from "@/auth";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { hasAnalysisAccess } from "@/lib/ai-analysis-access";
import { FOCUS_OF, type AnalysisFocus } from "@/lib/ai-analysis-core";
import { listSymbolReports, type ReportSummary } from "@/lib/ai-analysis-reports";
import { getDictionary, type Locale } from "@/lib/i18n";
import { insightsConfigured } from "@/lib/stock-insights";
import { cn } from "@/lib/utils";
import styles from "./ClaudeEntryChip.module.css";

/**
 * KÜNYE ŞERİDİNDE CLAUDE (25 Ekim UX turu). Şirket sayfasında "Şirket
 * Analizi" paneli telefonda y=6.277'de, 1280'de 3.468'de; "Yeni Analiz
 * Oluştur" 32 piksellik bir düğme olarak 3.542'de duruyordu (denetim
 * ölçümü). Okur Claude'un bu hisse hakkında ne dediğini ya da yeni bir
 * analiz başlatabileceğini ancak sayfanın dibine inince öğreniyordu.
 *
 * Bu çip tek satırlık, İKİNCİL bir giriş: ekranın birincil eylemi
 * teknik kartın dibindeki düz mavi Claude butonu (`ClaudeAction`; 28 Kasım
 * 2026'dan beri Şirket Analizi bandının butonu da ikincil, gerekçe
 * AskStock.tsx). Çip ya son raporu açar ("Claude Raporu · 1–2 Hafta · TUT
 * · Aç") ya da yeni analize götürür ("Claude ile Analiz"); ikisini birden
 * basmaz.
 *
 * GÖRÜŞÜN UFKU ÇİPTE (28 Kasım 2026, Görsel Tur 4). Şirket sayfasında aynı
 * hisse için dört görüş duruyordu (Claude çipi, teknik kart, analist
 * dağılımı, Şirket Analizi satırları) ve çip hangi ufku anlattığını
 * söylemiyordu: "TUT" teknik kartın "SAT"ının yanında çelişki gibi
 * okunuyordu. Raporun vadesi (`horizon`: 1–2 Hafta / 3–6 Ay) artık görüşün
 * önünde; telefonda şerit dar, ufuk orada erişilebilir adda kalıyor.
 *
 * Kim neyi görür — ClaudeCta'nın kuralıyla BİREBİR (orada `claudeState`;
 * dışa açık olmadığı için aynı iki `cache`li sorgu burada da soruluyor,
 * istek içinde ek tur yok): rapor okumak herkese açık, yeni analiz hakkı
 * olana ve misafire (Claude sayfası giriş ister). Hakkı olmayan oturumlu
 * okura rapor yoksa çip hiç basılmaz — tam kartın "boş vitrin yok" kuralı.
 *
 * Bağlantılar `rel="nofollow"`: /claude/* kişisel ve `noindex` (gerekçe
 * ClaudeCta.tsx → `claudeHref`). Rapor bağlantısı raporun KİMLİĞİYLE
 * açılır (`rapor=`): Claude sayfası odağı rapordan çıkarıyor, çipin ayrıca
 * odak bilmesine gerek yok.
 */
/** Okuyanın hakkı ve hissenin raporları — iki sorgu da istek içinde `cache`li. */
async function entryState(symbol: string) {
  const session = await auth();
  const viewerId = session?.user?.id ?? null;
  const [reports, canGenerate] = await Promise.all([
    listSymbolReports(symbol, viewerId).catch(() => [] as ReportSummary[]),
    viewerId ? hasAnalysisAccess(viewerId).catch(() => false) : Promise.resolve(false),
  ]);
  return { reports, canGenerate, signedIn: viewerId !== null };
}

/**
 * Önden başlat: çip, onu basan bileşenin (StockHeader) kendi beklemeleri
 * bittikten SONRA çizilir; sorgular o ana kalırsa başlığa bir Neon turu
 * eklenirdi. Başlık kotasyonu beklerken bunu çağırıyor, çip geldiğinde
 * `cache` aynı sözü döndürüyor.
 */
export function preloadClaudeEntry(symbol: string) {
  void entryState(symbol).catch(() => null);
}

export async function ClaudeEntryChip({
  symbol,
  locale,
  focus,
  className,
  reportOnly = false,
}: {
  symbol: string;
  locale: Locale;
  /** Verilirse yalnız o odağın raporu; verilmezse hangi odakta olursa en yenisi. */
  focus?: AnalysisFocus;
  className?: string;
  /** Yalnız rapor varsa bas; "Analiz Et" kolu çizilmez (gerekçe aşağıda). */
  reportOnly?: boolean;
}) {
  const { reports, canGenerate, signedIn } = await entryState(symbol);
  const latest = reports.find((report) => !focus || FOCUS_OF[report.horizon] === focus) ?? null;
  const canAsk = canGenerate || !signedIn;
  /* GENİŞ EKRANDA YALNIZ RAPOR (29 Kasım 2026, Görsel Tur 7; sahibinin sözü:
     "burayı da bir tık daha iyileştirebiliriz, kararları sen verirsin").
     ≥768'de künye şeridinde üç ayrı ağırlıkta hap duruyordu ve "Claude ile
     Analiz" kolu, aynı ilk ekranda sağ kolonun dibindeki birincil mavi
     butonun (teknik kart ya da Şirket Analizi kartı) kopyasıydı: aynı eylem
     iki kez, 700 piksel arayla. Şeritte artık yalnız ÇİPİN KENDİ işi kalıyor:
     bu hisse için yazılmış raporu açmak. Telefonda kart grafiğin altına
     düştüğü için şerit yine iki kolu da taşıyor. */
  if (!latest && (!canAsk || reportOnly)) return null;

  const dict = getDictionary(locale);
  const t = dict.stockEntry;
  const base = `/claude/${encodeURIComponent(symbol)}`;

  if (latest) {
    const verdict = dict.aiAnalysis.verdicts[latest.verdict];
    const horizon = dict.aiAnalysis[latest.horizon];
    return (
      <Link
        href={`${base}?sekme=rapor&rapor=${encodeURIComponent(latest.id)}`}
        rel="nofollow"
        prefetch={false}
        aria-label={t.claudeReportLabel.replace("{horizon}", horizon).replace("{verdict}", verdict)}
        className={cn("tap-44", styles.chip, className)}
        data-verdict={latest.verdict}
      >
        <Sparkle className={styles.spark} size={14} weight="fill" aria-hidden />
        {/* Telefonda kısa ad: şeritte uzun ad tek başına satırı dolduruyor,
            yanındaki çipin kenar solması görünmüyordu (EN 239/250 piksel). */}
        <span className={cn(styles.label, styles.long)}>{t.claudeReport}</span>
        <span className={cn(styles.label, styles.short)}>{t.claudeShort}</span>
        <span aria-hidden className={cn(styles.dot, styles.horizonDot)}>·</span>
        <span className={styles.horizon}>{horizon}</span>
        <span aria-hidden className={styles.dot}>·</span>
        <b className={styles.verdict}>{verdict}</b>
        <span aria-hidden className={cn(styles.dot, styles.goDot)}>·</span>
        <span className={styles.go}>{t.claudeOpen}</span>
        <ArrowRight className={styles.arrow} size={13} weight="bold" aria-hidden />
      </Link>
    );
  }

  const odak = focus === "selection" ? "secim" : "teknik";
  return (
    <Link
      href={`${base}?odak=${odak}&sekme=yeni`}
      rel="nofollow"
      prefetch={false}
      aria-label={t.claudeCreate}
      className={cn("tap-44", styles.chip, className)}
    >
      <Sparkle className={styles.spark} size={14} weight="fill" aria-hidden />
      {/* `.go` DEĞİL (29 Kasım 2026): `.go` 480 altında gizleniyor (rapor
          çipinin "· Aç"ı için) ve bu kolun TEK etiketi de onunla gidiyordu;
          390'da çip yıldız + oktan ibaret, adsız bir hap kalıyordu (sahte
          NVDA). Soru çapasının 11 Kasım düzeltmesiyle aynı. */}
      {/* Şirket kapağında telefonda kısa ad (29 Kasım 2026, Görsel Tur 9):
          4 ikonla aynı satırda 360'ta 116 piksel kalıyor; "Claude ile
          Analiz" + ok 161 istiyordu. 380'in altında "Claude", erişilebilir ad
          `aria-label`da tam. Kural ClaudeEntryChip.module.css → `.createShort`. */}
      <span className={cn(styles.askLabel, styles.createLong)}>{t.claudeCreate}</span>
      <span aria-hidden className={cn(styles.askLabel, styles.createShort)}>{t.claudeShort}</span>
      <ArrowRight className={styles.arrow} size={13} weight="bold" aria-hidden />
    </Link>
  );
}

/* Panelin kimliği components/stock/AskStock.tsx → `ANCHOR`. Oradan içe
   aktarılamıyor: `"use client"` modülün dışa aktardığı değer sunucuya
   istemci referansı olarak gelir (CLAUDE.md). İkisi birlikte değişir. */
const ASK_ANCHOR = "bu-hisseye-sor";

/**
 * "Bu Hisseye Sor" çapası (25 Ekim UX turu). Panel telefonda y=3.172'de,
 * 1280'de 1.854'te — okurun aklına soru künyeyi okurken geliyor. Çapa aynı
 * sayfada, panelin yerine iner; panel yalnız Claude anahtarı varken basılıyor
 * (`insightsConfigured`), çapa da öyle — boş yere inen bağlantı olmasın.
 */
export function AskStockChip({ locale, className }: { locale: Locale; className?: string }) {
  if (!insightsConfigured()) return null;
  const t = getDictionary(locale).stockEntry;
  return (
    <a href={`#${ASK_ANCHOR}`} className={cn("tap-44", styles.chip, styles.quiet, className)}>
      {/* `.go` DEĞİL (11 Kasım): `.go` 480 altında gizleniyor (rapor
          çipinin "· Aç"ı için), çapanın TEK etiketi de onunla gidiyordu.
          390'da çip 27 piksellik çıplak bir oka iniyor, `tap-44` alanı
          kutudan 10 piksel taşıyordu (duman testi: "sıkışan +10px"). */}
      <span className={styles.askLabel}>{t.ask}</span>
      <ArrowDown className={styles.arrow} size={13} weight="bold" aria-hidden />
    </a>
  );
}
