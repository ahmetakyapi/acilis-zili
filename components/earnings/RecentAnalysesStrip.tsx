import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { analysisHref, reactionName } from "@/lib/analysis";
import { readOutcome } from "@/lib/analysis-outcome";
import type { AnalysisIndexRow } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, formatPercentPlain, shownDirection } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import { LogoTile, PanelLink } from "@/components/ui/primitives";
import { OutcomeBadge } from "./OutcomeBadge";
import styles from "./RecentAnalysesStrip.module.css";

const ARROW = { up: "▲", down: "▼", flat: "=" } as const;
const TONE = { up: "text-up", down: "text-down", flat: "text-body" } as const;

/**
 * Takvim sekmesinin başındaki "Son Yazılan Analizler" (kapağın hemen altı).
 *
 * NEDEN VAR: takvim haftaya bakıyor, analizler ise açıklanmış bilançolara
 * ait; yazılan analiz takvimde ancak rozet olarak görünüyordu. Analiz yoksa
 * hiçbir şey basılmaz.
 *
 * YERİ VE BAŞLIĞI (1 Ocak 2027, sahibinin isteği: "Bu ekranda son bilanço
 * analizleri de yazsın"). Şerit vardı ama sayfanın dibindeydi; sahibi onu
 * hiç görmedi. Şimdi takvimin üstünde ve analizin kendi başlığı kartın
 * gövdesi: 21 Aralık'ta manşet `title`a inmişti ("tıklayınca okunuyor"),
 * dokunmatikte `title` hiç okunmaz. Kart tek soruya cevap verir: bu şirketin
 * bilançosu nasıl geldi? Kimlik + sonuç, analizin cümlesi, ilk tepki.
 *
 * KUTU TEK KAT: dış panel kalktı, kartların kendisi panel; bölüm başlığı
 * kutusuz (arayuz.md, `--panel-inset` hattı). Telefonda kartlar ekranın iki
 * kenarına kadar kayar ve sonraki kartın ucu görünür, geniş ekranda sığan
 * kadar TAM kart (31 Ekim kararı; eşikler CSS'te).
 *
 * VERİ SAYFADAN GELİYOR (20 Ekim): sayfa onu takvimle aynı turda soruyor
 * (`app/(app)/bilancolar/page.tsx`).
 */
export function RecentAnalysesStrip({ rows, t, locale }: { rows: AnalysisIndexRow[]; t: Dictionary; locale: Locale }) {
  if (rows.length === 0) return null;
  const L = t.analysisVisuals.list;

  return (
    <section aria-labelledby="son-analizler" className={styles.strip}>
      <header className={styles.head}>
        <h2 id="son-analizler" className="display-ink display-ink-tight w-fit min-w-0 text-lead font-semibold tracking-[var(--track-title)]">
          {t.analysis.recentStrip}
        </h2>
        <PanelLink href="/bilancolar/analizler">{t.common.showAll} →</PanelLink>
      </header>
      <div className={styles.rail}>
        <ul className={`no-scrollbar ${styles.list}`}>
          {rows.map((row) => {
            const { outcome } = readOutcome(row);
            const reaction = row.reactionPct;
            const direction = shownDirection(reaction, 1);
            return (
              <li key={`${row.symbol}-${row.period}`} className={styles.item}>
                <Link href={analysisHref(row.symbol, row.period)} prefetch={false} className={styles.card}>
                  <span className={styles.who}>
                    {/* Liste yuvası: yalnız depodaki logo (gerekçe `listLogoSrc`). */}
                    <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="md" />
                    <span className={styles.names}>
                      <span className={styles.symbol}>{row.symbol}</span>
                      <span className={styles.company}>{row.company}</span>
                    </span>
                    {outcome && <OutcomeBadge outcome={outcome} label={L.outcome[outcome]} />}
                  </span>
                  <span className={styles.headline}>{row.headline}</span>
                  <span className={styles.foot}>
                    <span>{row.periodLabel}</span>
                    {reaction !== null && (
                      <span className={styles.reaction}>
                        {reactionName(row, t)}{" "}
                        <b className={cn("figure", TONE[direction])}>
                          {ARROW[direction]} {formatPercentPlain(reaction, locale, 1)}
                        </b>
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
