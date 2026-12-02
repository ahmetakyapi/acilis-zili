import type { CSSProperties } from "react";
import { Eye, Warning } from "@phosphor-icons/react";
import { RichText } from "@/components/earnings/RichText";
import { AnswerText } from "@/components/ai/chat/AnswerText";
import { LogoTile } from "@/components/ui/primitives";
import { VerdictPill } from "@/components/ui/VerdictPill";
import type { AdvisorView, Ladder, PlanRowView, Stance } from "@/lib/advisor-answer";
import type { VerdictKey } from "@/lib/analysis";
import type { AiChatLabels } from "@/lib/i18n/dictionaries/ai-chat";
import { cn } from "@/lib/utils";
import styles from "./AdvisorAnswer.module.css";

/**
 * DANIŞMANIN YANITI, BLOK BLOK (2 Aralık 2026; şema ve doğruluk
 * lib/advisor-answer.ts). Danışmanla Konuş ve sahipte Bu Hisseye Sor aynı
 * çiziciyi kullanır. Sıra ekran kuralıyla aynı (.claude/rules/arayuz.md →
 * "Her Ekranda Aynı Sıra"): sonuç → ölçü/görsel → metin → uyarılar.
 *
 * - ÖZET: görüş hapı (`VerdictPill`; yön ikonu şekille de söyler: EKLE ve
 *   AL ↗, BEKLE/KORU/İZLE →, AZALT ve SAT ↘) + tek cümle, en büyük punto
 *   sonuca gider (17/700).
 * - PLAN: hisse başına satır — logo + sembol + son kapanış; SEVİYE
 *   MERDİVENİ (yatay ince eksen: son kapanış imi, alım basamakları mavi
 *   noktalar ve numaraları, stop kırmızı, hedef yeşil, grafik imleri gri
 *   çentik; konumlar sunucunun doğruladığı sayılardan, `ladderOf`); altında
 *   basamak çipleri (seviye · tutar · adet) ve stop/hedef. Tablo değil, kart
 *   satırı: telefonda yatay kaymaz.
 * - ÖNCE → SONRA: iki ince çubuk (önce soluk, sonra koyu), yüzde ise
 *   genişlik yüzdeden; yön rengi yok — yoğunlaşmanın azalması "iyi" ya da
 *   "kötü" değil, okurun kararı.
 * - GEREKÇE: kısa maddeler, güvenli satır içi çizici (RichText: yalnız
 *   **kalın** ve güvenli bağlantı).
 * - LİSTE (`items`): düz sorunun hafif yanıtı — logo, kalın etiket, kısa açıklama.
 * - RİSKLER ve FİKRİ NE DEĞİŞTİRİR: ikonlu kısa satırlar, yeni kutu açılmaz.
 * Renk anlam taşır (mavi etkileşim/plan, kırmızı stop, yeşil hedef); veri
 * bloklarında degrade yok, derinlik tonla (`surface-sunken`). Hareket yok:
 * yanıt metnidir, çizim değil; tek yeni öğe olan merdiven durağan bir
 * ölçek (veri çizimi değil, konum) — "nedeni tek cümleyle yazılamayan
 * hareket eklenmez".
 */

const STANCE_VERDICT: Record<Stance, VerdictKey> = { buy: "buy", add: "buy", wait: "hold", hold: "hold", watch: "hold", trim: "sell", sell: "sell" };

function LadderAxis({ ladder, symbol, labels }: { ladder: Ladder; symbol: string; labels: AiChatLabels["answer"] }) {
  const first = ladder.points[0]!;
  const last = ladder.points.at(-1)!;
  const steps = ladder.points.filter((p) => p.kind === "step");
  const zone = steps.length >= 2 ? { from: steps[0]!.at, to: steps.at(-1)!.at } : null;
  const titleOf = (p: Ladder["points"][number]) =>
    `${p.kind === "close" ? labels.lastClose : p.kind === "stop" ? labels.stop : p.kind === "target" ? labels.target : p.kind === "step" ? `${labels.steps} ${p.label}` : p.label} · ${p.value}`;
  return (
    <figure className={styles.ladder} aria-label={labels.ladder.replace("{symbol}", symbol)}>
      <div className={styles.axis}>
        <span className={styles.track} aria-hidden />
        {zone && <span className={styles.zone} style={{ "--from": zone.from, "--to": zone.to } as CSSProperties} aria-hidden />}
        {ladder.points.map((p, i) => (
          <span key={i} className={styles.point} data-kind={p.kind} style={{ "--at": p.at } as CSSProperties} title={titleOf(p)}>
            {p.kind === "step" && <b className={styles.pointLabel}>{p.label}</b>}
            <span className="sr-only">{titleOf(p)}</span>
          </span>
        ))}
      </div>
      <figcaption className={styles.ends} aria-hidden>
        <span className="numeral">{first.value}</span>
        <span className="numeral">{last.value}</span>
      </figcaption>
    </figure>
  );
}

function PlanRow({ row, labels }: { row: PlanRowView; labels: AiChatLabels["answer"] }) {
  return (
    <li className={styles.planRow}>
      <div className={styles.planHead}>
        <LogoTile symbol={row.symbol} size="xs" />
        <b className={cn("numeral", styles.planSymbol)}>{row.symbol}</b>
        {row.lastClose && (
          <span className={styles.planClose}>
            {labels.lastClose} <b className="numeral">{row.lastClose}</b>
          </span>
        )}
      </div>
      {row.ladder && <LadderAxis ladder={row.ladder} symbol={row.symbol} labels={labels} />}
      {row.steps.length > 0 && (
        <ol className={styles.stepChips} aria-label={labels.steps}>
          {row.steps.map((s, i) => (
            <li key={i} className={styles.stepChip}>
              <span className={styles.stepNo} aria-hidden>
                {i + 1}
              </span>
              <b className="numeral">{s.level}</b>
              {s.amount && <span className="numeral">{s.amount}</span>}
              {s.shares && <span className={cn("numeral", styles.muted)}>{labels.shares.replace("{n}", s.shares.replace(/\s*(adet|shares?)$/i, ""))}</span>}
            </li>
          ))}
        </ol>
      )}
      {(row.stop || row.target) && (
        <p className={styles.exits}>
          {row.stop && (
            <span className={styles.exit} data-kind="stop">
              {labels.stop} <b className="numeral">{row.stop}</b>
            </span>
          )}
          {row.target && (
            <span className={styles.exit} data-kind="target">
              {labels.target} <b className="numeral">{row.target}</b>
            </span>
          )}
        </p>
      )}
    </li>
  );
}

export function AdvisorAnswer({ view, labels }: { view: AdvisorView; labels: AiChatLabels["answer"] }) {
  const maxShift = Math.max(1, ...view.shifts.flatMap((s) => [s.beforePct ?? 0, s.afterPct ?? 0].map(Math.abs)));
  return (
    <div className={styles.answer}>
      {(view.summary || view.stance) && (
        <div className={styles.summary}>
          {view.stance && <VerdictPill verdict={STANCE_VERDICT[view.stance]} label={labels.stances[view.stance]} size="sm" />}
          {view.summary && (
            <p className={styles.summaryText}>
              <RichText text={view.summary} />
            </p>
          )}
        </div>
      )}

      {view.plan.length > 0 && (
        <section className={styles.block} aria-label={labels.plan}>
          <h4 className={styles.kicker}>{labels.plan}</h4>
          <ul className={styles.planList}>
            {view.plan.map((row) => (
              <PlanRow key={row.symbol} row={row} labels={labels} />
            ))}
          </ul>
        </section>
      )}

      {view.shifts.length > 0 && (
        <section className={styles.block} aria-label={labels.shifts}>
          <h4 className={styles.kicker}>{labels.shifts}</h4>
          <ul className={styles.shifts}>
            {view.shifts.map((s, i) => (
              <li key={i} className={styles.shift}>
                <span className={styles.shiftLabel}>{s.label}</span>
                <span className={styles.shiftFigures}>
                  <span className={cn("numeral", styles.muted)}>{s.before}</span>
                  <span aria-hidden className={styles.muted}>→</span>
                  <b className="numeral">{s.after}</b>
                </span>
                {s.beforePct !== null && s.afterPct !== null && (
                  <span className={styles.shiftBars} aria-hidden>
                    <span className="value-lane" data-draw>
                      <i className={cn("value-bar bar-fill", styles.barBefore)} style={{ left: 0, width: `${Math.max(2, (Math.abs(s.beforePct) / maxShift) * 100)}%` }} />
                    </span>
                    <span className="value-lane" data-draw>
                      <i className={cn("value-bar bar-fill", styles.barAfter)} style={{ left: 0, width: `${Math.max(2, (Math.abs(s.afterPct) / maxShift) * 100)}%` }} />
                    </span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.reasons.length > 0 && (
        <section className={styles.block} aria-label={labels.reasons}>
          <h4 className={styles.kicker}>{labels.reasons}</h4>
          <ul className={styles.reasons}>
            {view.reasons.map((r, i) => (
              <li key={i}>
                <RichText text={r} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.items.length > 0 && (
        <ul className={styles.items}>
          {view.items.map((item, i) => (
            <li key={i} className={styles.item}>
              {item.symbol && <LogoTile symbol={item.symbol} size="xs" />}
              <span className={styles.itemText}>
                <b className={styles.itemTitle}>
                  {item.symbol && <span className="numeral">{item.symbol} · </span>}
                  {item.title}
                </b>
                {item.detail && (
                  <span className={styles.itemDetail}>
                    <RichText text={item.detail} />
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {view.paragraphs.length > 0 && (
        <div className={styles.prose}>
          <AnswerText paragraphs={view.paragraphs} />
        </div>
      )}

      {(view.risks.length > 0 || view.changeMind) && (
        <section className={styles.block} aria-label={labels.risks}>
          {view.risks.length > 0 && (
            <>
              <h4 className={styles.kicker}>{labels.risks}</h4>
              <ul className={styles.lines}>
                {view.risks.map((r, i) => (
                  <li key={i}>
                    <Warning size={15} weight="duotone" aria-hidden className={styles.riskIcon} />
                    <span>
                      <RichText text={r} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {view.changeMind && (
            <p className={styles.changeMind}>
              <Eye size={15} weight="duotone" aria-hidden className={styles.mindIcon} />
              <span>
                <b>{labels.changeMind}: </b>
                <RichText text={view.changeMind} />
              </span>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
