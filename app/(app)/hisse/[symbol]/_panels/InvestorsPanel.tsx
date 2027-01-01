import { amountRange, formatShares, formatWeight, moveLabel, moveTone, quarterLabel, txLabel, txTone } from "@/components/investors/format";
import styles from "@/components/investors/Investors.module.css";
import { Portrait } from "@/components/investors/Portrait";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { Panel, PanelHeader, PanelLink } from "@/components/ui/primitives";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { StockInvestors } from "@/lib/investor-data";
import { investorBySlug, investorFirm } from "@/lib/investors";
import { cn, formatEtDateMedium, formatMoneyCompact, formatPercent } from "@/lib/utils";
import type { CSSProperties } from "react";
import depth from "./depth.module.css";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { ScaleBar } from "@/components/markets/CompareScale";
import visuals from "./visuals.module.css";

/**
 * "Ünlü Yatırımcılar" — bu hisseyi son bildirimlerinde tutan yatırımcılar
 * ve son dönemdeki hareketleri, varsa Kongre işlemleri (28 Eylül).
 *
 * VERİ SAYFADAN GELİYOR, AKIŞTAN DEĞİL. "Panel basılacak mı" sorusu
 * sayfanın ön okumasında yanıtlanıyor (yerel, önbellekli bir sorgu;
 * mercek satırlarının gerekçesi): hiç kayıt yoksa panel HİÇ basılmıyor ve
 * geç gelen bir blok altındaki haberleri itmiyor.
 *
 * Yeri içeriden işlemlerin hemen altı: ikisi de "bu hisseyi kim alıp
 * satıyor" sorusu, biri yönetimin öteki ünlü yatırımcıların. Bir süre
 * Şirket Özeti'nin altındaydı; sahibi "çok üstte" buldu ve Gündem'e indi.
 *
 * KOMPAKT (28 Eylül): geniş ekranda sahipler ve Kongre işlemleri iki
 * sütun, dar ekranda ilk dört sahip açık, gerisi `FoldToggle` ile.
 */
const MAX_HOLDERS = 8;
/** Dar ekranda açık gelen sahip sayısı. */
const HOLDER_FOLD = 4;
/** Katlama anahtarının iç payı — satırların metin hattı (liste 10 + satır 8). */
const FOLD_INSET = "18px";

export function InvestorsPanel({ data, locale, t }: { data: StockInvestors; locale: Locale; t: Dictionary }) {
  const ti = t.investors;
  const holders = data.holders.slice(0, MAX_HOLDERS);
  /* PORTFÖY PAYI ŞERİDİ (25 Ekim). "Portföyde %22,4" ile "Portföyde %0,3"
     aynı puntoda yan yana duruyordu; biri yatırımcının en büyük bahsi,
     öteki kenarda bir kalem. Şerit aynı sayıyı uzunluk olarak söylüyor.
     Ölçek listedeki en büyük pay (künyede yazılı): mutlak %0–100 ölçeğinde
     yüzde birlik paylar görünmez bir piksele iniyordu. Çıkılan pozisyonda
     şerit yok — pay sıfır, "çıktı" yazıyor. Renk nötr: büyük pay iyi ya da
     kötü değil (CompareScale → ScaleBar `neutral`). */
  const peak = Math.max(0, ...holders.filter((h) => !h.exited).map((h) => h.weight));
  /** Geniş ekrandaki iki sütunun satır sayısı. */
  const holderRows = Math.max(1, Math.ceil(holders.length / 2));
  const paired = holders.length === 1 && data.trades.length > 0 && data.trades.length <= 2;
  return (
    <Panel className={paired ? depth.investorPair : undefined}>
      <PanelHeader title={ti.panelTitle} action={<PanelLink href="/yatirimcilar">{ti.panelAll}</PanelLink>} />
      {holders.length > 0 && (
        <div style={{ "--fold-inset": FOLD_INSET } as CSSProperties}>
        <FoldToggle
          id="investors-fold"
          hiddenCount={holders.length - HOLDER_FOLD}
          more={t.stockDepth.investorsShowMore.replace("{n}", String(holders.length - HOLDER_FOLD))}
          less={t.common.less}
        >
        <ul
          className={cn(styles.holderList, depth.holderGrid)}
          style={{ "--rows": holderRows } as CSSProperties}
          data-motion-stagger
        >
          {holders.map((holder, index) => {
            const investor = investorBySlug(holder.slug);
            if (!investor) return null;
            const closed = investor.status === "closed";
            return (
              <li
                key={holder.slug}
                className="min-w-0"
                data-fold={index >= HOLDER_FOLD ? "" : undefined}
                /* Geniş ekranda satırın ızgaradaki yeri (sütun sütun okuma
                   korunuyor); gerekçe depth.module.css → "ORTAK SÜTUNLAR". */
                style={{ "--r": (index % holderRows) + 1, "--c": Math.floor(index / holderRows) } as CSSProperties}
              >
                <Link href={`/yatirimcilar/${holder.slug}`} prefetch={false} className={styles.holderRow}>
                  <Portrait investor={investor} size="sm" />
                  <span className={styles.holderId}>
                    <b>{investor.name}</b>
                    <small>
                      {investorFirm(investor, locale)} · {quarterLabel(holder.period, ti)}
                      {closed ? ` · ${ti.fundClosed}` : ""}
                    </small>
                  </span>
                  <span className={styles.holderMove}>
                    <span className={styles.moveChip} data-tone={moveTone(holder.move)}>
                      {moveLabel(holder.move, ti)}
                      {holder.changePct !== null && holder.move !== "unchanged" && holder.move !== "soldOut" && (
                        <b className="numeral">{formatPercent(holder.changePct, locale, 0)}</b>
                      )}
                    </span>
                    {/* Çıkılan pozisyonda hap zaten "Tamamen Sattı" diyor (1 Ocak 2027). */}
                    {!holder.exited && (
                      <small className="numeral">{ti.panelWeight.replace("{weight}", formatWeight(holder.weight, locale))}</small>
                    )}
                    {!holder.exited && peak > 0 && (
                      <ScaleBar ratio={holder.weight / peak} signed={false} className={visuals.weightBar} />
                    )}
                  </span>
                  <span className={cn("numeral", styles.holderValue)}>
                    <b>{formatMoneyCompact(holder.value, locale)}</b>
                    {/* Birim yazılı (25 Ekim son düzeltme): "228 Mn" tek başına
                        dolar mı hisse mi okunmuyordu. */}
                    <small>{t.stockVisuals.sharesUnit.replace("{n}", formatShares(holder.amount, locale))}</small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        </FoldToggle>
        </div>
      )}
      {data.trades.length > 0 && (
        <div className={cn(styles.holderTrades, depth.trades)}>
          <h3 className={styles.holderTradesTitle}>{ti.panelCongress}</h3>
          <ul className={depth.tradeGrid}>
            {data.trades.map((trade) => {
              const investor = investorBySlug(trade.member);
              return (
                <li key={`${trade.docId}-${trade.rowNo}`}>
                  <Link href={`/yatirimcilar/${trade.member}`} prefetch={false} className={styles.holderTrade}>
                    {investor && <Portrait investor={investor} size="chip" />}
                    {/* AD PORTRENİN YANINDA (29 Eylül, sahibinin isteği). Yalnızca
                        portre vardı; kimin işlem yaptığı yüzü tanımayana
                        okunmuyordu. Ad üstte, tarih altında sönük: satır
                        genişlemiyor, iki sütun yine sığıyor. */}
                    <span className={styles.holderTradeWho}>
                      <b>{investor?.name ?? trade.member}</b>
                      <span className="numeral">{formatEtDateMedium(trade.txDate, locale)}</span>
                    </span>
                    <span className={styles.txChip} data-tone={txTone(trade.txType)}>
                      {txLabel(trade.txType, ti)}
                      {trade.assetType === "OP" ? ` · ${ti.optionShort}` : ""}
                    </span>
                    <span className="numeral">{amountRange(trade.amountLow, trade.amountHigh, locale, ti)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {/* İki dipnot tek katlamada (1 Ocak 2027). */}
      <details className={cn(depth.how, depth.howInset)}>
        <summary>{t.stockDepth.howRead}</summary>
        <p>{ti.note13f}</p>
        {holders.length > 0 && peak > 0 && <p>{t.stockVisuals.weightNote.replace("{max}", formatWeight(peak, locale))}</p>}
      </details>
    </Panel>
  );
}
