"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, CalendarBlank, ChartLineUp, ChartPieSlice, Newspaper, Sparkle, SquaresFour, TrendUp, Warning } from "@phosphor-icons/react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ButtonLink, Skeleton } from "@/components/ui/primitives";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { AdvisorReport } from "@/lib/portfolio-advisor";
import type { EarningsDesk } from "@/lib/portfolio-earnings-desk";
import type { PortfolioScan } from "@/lib/portfolio-scan";
import type { ScanThemeKind } from "@/lib/portfolio-scan-model";
import { cn, directionOf, directionText, formatPercent } from "@/lib/utils";
import styles from "./ClaudeBrief.module.css";

/**
 * CLAUDE · BUGÜN — ana sayfa portföy kartının Claude bölümü (11 Kasım).
 *
 * ÜÇ KUTU TEK BÖLÜM OLDU. Kartın altında "Günün Taraması", "Bilanço
 * Masası" ve "Danışmanın Bugün" alt alta üç ayrı çerçeveli kutuydu (1440'ta
 * ~1.000 piksel); aynı hisseler için iki öneri listesi (Kişisel Plan ve
 * danışman) yan yana duruyor, her biri yalnız sembol ve hap taşıyordu.
 * Sahibinin itirazı: "çok daha görsel, çok daha kompakt, animasyonlu, daha
 * okunabilir, daha anlaşılabilir". Tek yüzey oldu.
 *
 * KARO IZGARASI KALKTI, TEK BİRİNCİL BUTON (28 Kasım, Görsel Tur 5;
 * sahibinin sözü: "ana sayfadaki portföy sayfasını da iyileştir, çok daha
 * iyi durabilir" + Tur 3'ün "tekrar eden şeylerden uzaklaşalım"). Bölümün
 * altı karoluk ızgarası (logo, sembol, beş seans şeridi, görüş hapı) hemen
 * üstündeki pozisyon listesinin AYNI hisselerini ikinci kez logolu
 * diziyordu; kart 1440'ta 838–956 piksel tutuyor, sol kolonu sağdan
 * 417–534 piksel uzun bırakıyordu (sahte sağlayıcı, sekiz sembol). Şimdi:
 *   1. Başlık — sahipte danışmanın günlük başlığı, üyede taramanınki; altında
 *      iki satırlık özet ve tema hapları (en çok üç).
 *   2. Bilanço çipleri — Bilanço Masası'ndan: açıklayan ve yaklaşanlar,
 *      günü ve zamanlamasıyla (başka yerde yazmıyor; çip masaya gider).
 *   3. Tek birincil buton taramanın tamamına (`/portfoy#tarama`: beş seans,
 *      Kişisel Plan, kâr al / zarar kes orada); sahipte yanında sessiz
 *      "Danışman" bağlantısı. Eski üç metin bağlantısı (Tarama · Danışman ·
 *      Bilanço Masası) bu ikisine indi.
 * Üç uç paralel istenir (her biri günde bir kez yazılır, sonrası önbellek);
 * kart görünüme yaklaşınca. Tarama gelmezse bölüm hiç basılmaz; metin
 * (sayı ya da tavsiye denetiminden) düşmüş VE masada kart yoksa da: tek
 * başına bir buton kartın dibinde yetim kalırdı.
 */

type Labels = {
  brief: Dictionary["claudeBrief"];
  scan: Dictionary["portfolioScan"];
  desk: Dictionary["earningsDesk"];
  advisor: Dictionary["portfolioAdvisor"];
};

const THEME_ICONS: Record<ScanThemeKind, typeof Sparkle> = {
  concentration: ChartPieSlice,
  momentum: TrendUp,
  calendar: CalendarBlank,
  technical: ChartLineUp,
  news: Newspaper,
  sector: SquaresFour,
  risk: Warning,
};
/* Çip tavanı (28 Kasım): tema ve bilanço çipleri tek sarılan satırda; 390'lık
   telefonda üç tema + üç bilanço altı satır tutuyordu (çip başına bir satır). */
const THEME_CHIPS = 2;
const DESK_CHIPS = 2;

type Data = { scan: PortfolioScan | null; advisor: AdvisorReport | null; desk: EarningsDesk | null };

async function getJson<T>(url: string, key: string): Promise<T | null> {
  try {
    const r = await fetch(url);
    const d = (await r.json()) as Record<string, unknown>;
    return d.ok ? ((d[key] as T | null | undefined) ?? null) : null;
  } catch {
    return null;
  }
}

const shortDay = (date: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

export function ClaudeBrief({
  locale,
  labels,
  owner,
}: {
  locale: Locale;
  labels: Labels;
  owner: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || data || failed) return;
    const load = () => {
      Promise.all([
        getJson<PortfolioScan>(`/api/ai/portfoy-taramasi?dil=${locale}`, "scan"),
        owner ? getJson<AdvisorReport>(`/api/ai/portfoy-danisman?ufuk=gunluk&dil=${locale}`, "report") : Promise.resolve(null),
        getJson<EarningsDesk>(`/api/ai/bilanco-masasi?dil=${locale}`, "desk"),
      ]).then(([scan, advisor, desk]) => (scan ? setData({ scan, advisor, desk }) : setFailed(true)));
    };
    if (typeof IntersectionObserver === "undefined") return load();
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (io.disconnect(), load()), { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [data, failed, locale, owner]);

  const L = labels.brief;
  const head = (meta?: ReactNode) => (
    <div className={styles.head}>
      <span className={styles.title}>
        <Sparkle size={16} weight="duotone" aria-hidden className={styles.spark} />
        {L.title}
      </span>
      {meta}
    </div>
  );
  if (failed) return <div ref={ref} hidden />;
  if (!data?.scan) {
    /* İskelet yüklenmiş bölümün iskeleti: başlık, iki metin satırı, buton
       yüksekliği. Karo iskeleti karo ızgarasıyla birlikte kalktı. */
    return (
      <div ref={ref} className={styles.brief} aria-busy>
        {head()}
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-10 w-44" />
      </div>
    );
  }

  const { scan, advisor, desk } = data;
  const text = scan.text;
  const headline = advisor?.text.headline ?? text?.headline ?? null;
  const summary = advisor?.text.summary ?? text?.summary ?? null;
  const deskCards = (desk?.cards ?? []).slice(0, DESK_CHIPS);
  if (!headline && !summary && deskCards.length === 0) return <div ref={ref} hidden />;
  /* Takvim teması bilanço çipinin tekrarı ("Marvell 2 Aralık'ta Açıklıyor"
     ile "MRVL 2 Ara Çar · Kapanış Sonrası" yan yana): çip varken düşer. */
  const themes = (text?.themes ?? []).filter((theme) => !(deskCards.length > 0 && theme.kind === "calendar")).slice(0, THEME_CHIPS);
  const sessionLabel = labels.scan.session.replace(
    "{date}",
    new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${scan.session}T12:00:00Z`)),
  );

  return (
    <div ref={ref} className={styles.brief}>
      {head(
        <span className={styles.meta}>
          {owner && <span className={styles.badge}>{labels.advisor.badge}</span>}
          {sessionLabel}
        </span>,
      )}

      {/* Metin ~72 karakterle sınırlı (geniş kapta 880 piksellik satır ~130
          karakterdi); altında tek eylem satırı: çipler ve buton
          (ClaudeBrief.module.css → "GENİŞ KAPTA"). */}
      <div className={styles.body}>
      {(headline || summary) && (
        <div className={styles.text}>
          {headline && <p className={styles.headline}>{headline}</p>}
          {summary && <p className={styles.summary}>{summary}</p>}
        </div>
      )}

      <div className={styles.side}>
      {(themes.length > 0 || deskCards.length > 0) && (
        <div className={styles.chips}>
          {themes.length > 0 && (
            <ul className={styles.themes}>
              {themes.map((theme, i) => {
                const Icon = THEME_ICONS[theme.kind];
                return (
                  <li key={i} data-kind={theme.kind} title={theme.detail}>
                    <Icon size={13} weight="duotone" aria-hidden />
                    <span className={styles.themeTitle}>{theme.title}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {deskCards.length > 0 && (
            <ul className={styles.desk} aria-label={L.earnings}>
              {deskCards.map((card) => (
                <li key={card.symbol}>
                  <Link href="/portfoy#bilanco-masasi" prefetch={false} className={styles.deskChip} data-phase={card.phase}>
                    <CalendarBlank size={13} weight="duotone" aria-hidden />
                    <b className="numeral">{card.symbol}</b>
                    {card.phase === "after" ? (
                      <>
                        <span>{L.reported}</span>
                        {card.reaction && <b className={cn("numeral", directionText(directionOf(card.reaction.pct)))}>{formatPercent(card.reaction.pct, locale, 1)}</b>}
                      </>
                    ) : (
                      <span>
                        {shortDay(card.reportDate, locale)} · {labels.desk.timing[card.timing as keyof typeof labels.desk.timing] ?? ""}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={styles.actions}>
        <ButtonLink href="/portfoy#tarama" prefetch={false} variant="primary" size="sm" className={styles.cta}>
          {L.open}
          <ArrowRight size={14} weight="bold" aria-hidden />
        </ButtonLink>
        {owner && (
          <Link href="/portfoy/analiz#danisman" prefetch={false} className={styles.quiet}>
            {L.advisor}
            <ArrowRight size={12} weight="bold" aria-hidden />
          </Link>
        )}
      </div>
      </div>
      </div>
    </div>
  );
}
