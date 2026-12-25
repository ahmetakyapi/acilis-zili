import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { analysisHref, reactionName } from "@/lib/analysis";
import { readOutcome } from "@/lib/analysis-outcome";
import type { AnalysisIndexRow, SymbolMeta } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, formatPercentPlain } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import { LogoTile, Panel, PanelHeader, PanelLink } from "@/components/ui/primitives";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { OutcomeBadge } from "./OutcomeBadge";
import styles from "./RecentAnalysesStrip.module.css";

/**
 * Takvim sekmesinin altındaki "son yazılan analizler" şeridi.
 *
 * NEDEN VAR: takvim BUGÜNDEN İLERİYE bakıyor, analizler ise açıklanmış —
 * yani geçmiş — bilançolara ait; dünkü ya da geçen haftaki analizler
 * takvimde hiç görünmüyordu. Şerit tek satır: takvimle yarışmıyor, yalnızca
 * "burada okunacak bir şey var" diyor. Analiz yoksa hiçbir şey basmaz.
 *
 * VERİ SAYFADAN GELİYOR (20 Ekim): sayfa onu takvimle aynı turda soruyor
 * (`app/(app)/bilancolar/page.tsx`); `SymbolAnalyses`in kalıbı.
 *
 * YENİDEN KURGU (21 Aralık 2026; sahibinin sözü: "çok karışık ve hiç
 * görsel durmuyor"). Bilanço sayfasının ortak dili: tek panel
 * (`Panel` + `PanelHeader`), içinde ince çizgiyle ayrılmış öğeler — mini
 * kartlar kalktı (accent yüzeyin içinde kenarlıklı kart: kart içinde kart).
 * Öğe Analizler listesinin satırıyla aynı kalıp: logo, sembol ve ad, sağda
 * BEKLENTİYE GÖRE SONUÇ rozeti (`lib/analysis-outcome.ts`); altında dönem
 * ve varsa ilk tepki. Manşet ve görüş hapı kalktı: manşet tıklayınca
 * okunuyor (bağlantının `title`ında), görüşün yeri Analizler sekmesi.
 */
export function RecentAnalysesStrip({
  rows,
  t,
  locale,
}: {
  rows: AnalysisIndexRow[];
  /** Şeridin logosu artık yalnız depodan (`listLogoSrc`); alan çağıranın
   *  sözleşmesi için duruyor, okunmuyor. */
  meta?: Record<string, SymbolMeta>;
  t: Dictionary;
  locale: Locale;
}) {
  if (rows.length === 0) return null;
  const L = t.analysisVisuals.list;

  return (
    <Panel aria-label={t.analysis.recentStrip} className={styles.strip}>
      <PanelHeader
        title={t.analysis.recentStrip}
        action={<PanelLink href="/bilancolar/analizler">{t.common.showAll} →</PanelLink>}
      />
      {/* Telefonda öğeler kayar (`ScrollEdges` sağ kenarı soldurarak
          "devamı var" diyor); ≥ 640'ta kabın genişliğine sığan kadar TAM
          öğe ızgarada, sığmayan gizli (31 Ekim kararı; eşikler CSS'te). */}
      <div className={styles.rail}>
        <ScrollEdges as="ul" className={`no-scrollbar ${styles.list}`}>
          {rows.map((row, index) => {
            const { outcome } = readOutcome(row);
            const reaction = row.reactionPct;
            return (
              <li key={`${row.symbol}-${row.period}`} className={styles.item} style={{ "--i": index } as CSSProperties}>
                <Link
                  href={analysisHref(row.symbol, row.period)}
                  prefetch={false}
                  title={row.headline}
                  className={styles.tile}
                  data-outcome={outcome ?? undefined}
                >
                  {/* Liste yuvası: yalnız depodaki logo (gerekçe `listLogoSrc`). */}
                  <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="md" />
                  <span className={styles.names}>
                    <span className={styles.symbol}>{row.symbol}</span>
                    <span className={styles.company}>{row.company}</span>
                  </span>
                  {outcome && <OutcomeBadge outcome={outcome} label={L.outcome[outcome]} className={styles.badge} />}
                  <span className={styles.meta}>
                    <span className={styles.period}>{row.periodLabel}</span>
                    {reaction !== null && (
                      <span className={styles.reaction}>
                        {reactionName(row, t)}{" "}
                        <b className={cn("numeral", reaction > 0 ? "text-up" : reaction < 0 ? "text-down" : "text-body")}>
                          {reaction > 0 ? "▲" : reaction < 0 ? "▼" : "="} {formatPercentPlain(reaction, locale, 1)}
                        </b>
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ScrollEdges>
      </div>
    </Panel>
  );
}
