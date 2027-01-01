import { Suspense, type CSSProperties } from "react";
import { ArrowSquareOut, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { CompanyCards } from "@/components/ui/CompanyCards";
import { LogoTile, Panel, PanelHeader } from "@/components/ui/primitives";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import type { CompanyCardExtra } from "@/lib/company-card";
import type { SymbolMeta } from "@/lib/data";
import type { Dictionary } from "@/lib/i18n";
import type { FundDetail as FundDetailData } from "@/lib/investor-data";
import type { HoldingRecord, Move, PositionView, SoldView } from "@/lib/investor-view";
import type { Investor } from "@/lib/investors";
import { secFilingUrl } from "@/lib/providers/sec-13f";
import { cn, formatEtDateMedium, formatMoneyCompact, formatPercent, plural } from "@/lib/utils";
import { asOfLabel, formatShares, formatWeight, moveLabel, moveTone, positionRowView, quarterLabel, type MapPosition } from "./format";
import { CompanyInner, PositionRow } from "./PositionRow";
import { PositionsMore } from "./PositionsMore";
import styles from "./Investors.module.css";

/**
 * 13F yatırımcısının detay gövdesi — kapağın altındaki her şey, ekran
 * düzeni sırasıyla (CLAUDE.md): ana görsel (en büyük pozisyonların kart
 * ızgarası) → hareketler → katlı tam tablo ve opsiyonlar → geçmiş.
 * Künye satırı kapağın içinde (`FundStrip` → `InvestorHero facts`);
 * künyeler ve uyarı sayfanın kendisinde.
 *
 * 25 EKİM. Ana görsel bir ağaç haritasıydı (1440'ta ~800 piksel; Buffett'ta
 * AAPL karosu ekranın dörtte biri, küçük pozisyonlar okunmayan karolar) ve
 * altında 25 satırlık açık bir tablo duruyordu. Sahibinin "daha kartlı,
 * daha kompakt" isteğiyle harita KART IZGARASINA döndü: en büyük sekiz
 * pozisyon, her biri logo, ağırlık (büyük sayı + aynı ölçekli çizgi), değer
 * ve çeyreğin hareketi; kalan tek satır. Tablo katlı (`details`), açınca
 * tamamı.
 */

/** Hareket sütununda grup başına görünen satır. */
const GROUP_ROWS = 5;
/** Ana görseldeki pozisyon kartı sayısı (1440'ta 4 × 2). */
const TOP_CARDS = 8;
/** Tabloda açık gelen satır; kalanı açılır bölümde. */
const TABLE_ROWS = 25;

type Labels = Dictionary["investors"];

export function FundStrip({
  detail,
  locale,
  t,
}: {
  detail: FundDetailData;
  locale: string;
  t: Labels;
}) {
  return (
    <dl className={styles.strip}>
      <div>
        <dt>{t.periodLabel}</dt>
        <dd className="numeral">{quarterLabel(detail.period, t)}</dd>
        <small>{asOfLabel(detail.period, locale, t)}</small>
      </div>
      <div>
        <dt>{t.stripFiled}</dt>
        <dd className="numeral">{formatEtDateMedium(detail.filedAt, locale)}</dd>
      </div>
      <div>
        <dt>{t.positionsLabel}</dt>
        <dd className="numeral">{detail.diff.positions.length}</dd>
      </div>
      {detail.diff.optionValue > 0 && (
        <div>
          <dt>{t.stripOptions}</dt>
          <dd className="numeral">{formatMoneyCompact(detail.diff.optionValue, locale)}</dd>
        </div>
      )}
      <div>
        <dt>{t.stripSource}</dt>
        <dd>
          <a
            href={secFilingUrl(detail.cik, detail.accession)}
            target="_blank"
            rel="noopener noreferrer"
            className={`tap-44 ${styles.stripLink}`}
          >
            {t.sourceSec}
            <ArrowSquareOut size={13} weight="bold" aria-hidden />
          </a>
        </dd>
      </div>
    </dl>
  );
}

export function FundBody({
  detail,
  investor,
  known,
  locale,
  t,
}: {
  detail: FundDetailData;
  investor: Investor;
  known: Record<string, SymbolMeta>;
  locale: string;
  t: Labels;
}) {
  const tickerOf = (cusip: string) => detail.tickers[cusip] ?? null;
  const decorate = (position: PositionView): MapPosition => {
    const ticker = tickerOf(position.cusip);
    const meta = ticker ? known[ticker] : undefined;
    /* Sembolü bilinmeyen pozisyonda sınıf da yazılıyor: Burry'nin "BRUKER
       CORP" yeni satırı imtiyazlı hisse (6.375 PREF SER A), satılan BRKR
       adi hisse — adları aynı, menkul kıymetleri farklı. */
    /* Bilinen sembolde ad kendi tablomuzdan: SEC'in adı büyük harfli ve
       kısaltılmış ("BANK OF AMER CORP"), dizindeki hareket panosu ise
       aynı şirketi "Bank of America Corp" diye yazıyordu. */
    const issuer = meta?.name ?? (ticker ? position.issuer : [position.issuer, position.titleOfClass].filter(Boolean).join(" · "));
    return { ...position, issuer, ticker, linkable: Boolean(meta), logoUrl: meta?.logoUrl ?? null };
  };
  const positions = detail.diff.positions.map(decorate);
  const closed = investor.status === "closed";

  /* ŞİRKET KARTI — haritanın karoları, hareket listeleri ve tablonun açık
     satırları aynı kaydı açıyor: şirketin kendisi (ad, sektör, piyasa
     değeri, fiyat) + bu portföydeki payı ve çeyreğin hareketi. Kayıt
     YALNIZCA GÖRÜNEN pozisyonlar için: Bridgewater bin pozisyon taşıyor ve
     açılır bölümdeki satırların hepsine kayıt basmak sayfayı büyütürdü
     (bkz. CompanyCards ölçümü). Kotasyon bu sayfada başka yerde sorulmuyor;
     kart kendisi soruyor ve akışla iniyor, ilk bayt beklemiyor. */
  const visible = new Set<string>();
  const addVisible = (ticker: string | null, linkable: boolean) => {
    if (ticker && linkable) visible.add(ticker);
  };
  positions.slice(0, TOP_CARDS).forEach((p) => addVisible(p.ticker, p.linkable));
  positions.slice(0, TABLE_ROWS).forEach((p) => addVisible(p.ticker, p.linkable));
  (["new", "increased", "decreased"] as const).forEach((move) =>
    moveItems(positions, move).slice(0, GROUP_ROWS).forEach((item) => addVisible(item.ticker, item.linkable)),
  );
  const sold = soldItemsOf(detail, known);
  sold.slice(0, GROUP_ROWS).forEach((item) => addVisible(item.ticker, item.linkable));
  const cardFacts = (dict: Dictionary): Record<string, CompanyCardExtra> => {
    const facts: Record<string, CompanyCardExtra> = {};
    for (const position of positions) {
      if (!position.ticker || !visible.has(position.ticker) || facts[position.ticker]) continue;
      const move =
        position.changePct !== null && position.move !== "unchanged"
          ? `${moveLabel(position.move, t)} ${formatPercent(position.changePct, locale, 0)}`
          : moveLabel(position.move, t);
      facts[position.ticker] = {
        facts: [
          [dict.companyCard.portfolioShare, formatWeight(position.weight, locale)],
          ...(detail.diff.compared ? [[dict.companyCard.quarterMove, move] as [string, string]] : []),
        ],
      };
    }
    for (const item of sold) {
      if (!item.ticker || !visible.has(item.ticker) || facts[item.ticker]) continue;
      facts[item.ticker] = { facts: [[dict.companyCard.quarterMove, t.moveSoldOut]] };
    }
    return facts;
  };

  return (
    <>
      <TopPositions
        positions={positions}
        compared={detail.diff.compared}
        period={detail.period}
        locale={locale}
        t={t}
      />

      <MovesPanel detail={detail} positions={positions} known={known} closed={closed} locale={locale} t={t} />

      <PositionsTable positions={positions} compared={detail.diff.compared} locale={locale} t={t} />

      {detail.diff.options.length > 0 && (
        <OptionsTable options={detail.diff.options} tickerOf={tickerOf} known={known} locale={locale} t={t} />
      )}

      {detail.history.length > 1 && <HistoryPanel history={detail.history} locale={locale} t={t} />}

      <Suspense fallback={null}>
        <CompanyCards symbols={[...visible]} names={known} extras={cardFacts} />
      </Suspense>
    </>
  );
}

/* --------------------------------------------------------------------------
   En büyük pozisyonlar
   -------------------------------------------------------------------------- */

function TopPositions({
  positions,
  compared,
  period,
  locale,
  t,
}: {
  positions: MapPosition[];
  compared: boolean;
  period: string;
  locale: string;
  t: Labels;
}) {
  const top = positions.filter((position) => position.value > 0).slice(0, TOP_CARDS);
  if (top.length === 0) return null;
  /* Ölçek portföyün en büyük ağırlığı: tam kulvar = en büyük pozisyon.
     Bütün kartlarda aynı ölçek, yani çizgiler birbirine kıyaslanabilir. */
  const peak = Math.max(...top.map((position) => position.weight), 0.0001);
  const rest = positions.slice(TOP_CARDS);
  const restWeight = rest.reduce((sum, position) => sum + position.weight, 0);
  return (
    <Panel>
      <PanelHeader title={t.topHoldings} meta={quarterLabel(period, t)} />
      <ol className={styles.topGrid} data-motion-stagger>
        {top.map((position) => {
          const tone = moveTone(position.move);
          const body = (
            <>
              <span className={styles.topHead}>
                {position.ticker ? (
                  <LogoTile symbol={position.ticker} logoUrl={position.logoUrl} size="md" />
                ) : (
                  <span className={styles.noLogo} aria-hidden />
                )}
                <span className={styles.topId}>
                  <b className="numeral">{position.ticker ?? position.issuer}</b>
                  <small>{position.issuer}</small>
                </span>
              </span>
              <span className={styles.topFigure}>
                <strong className="numeral">{formatWeight(position.weight, locale)}</strong>
                <small className="numeral">{formatMoneyCompact(position.value, locale)}</small>
              </span>
              <span className="value-lane" aria-hidden>
                <i className="value-bar" data-motion-draw="line" style={{ left: 0, width: `${(position.weight / peak) * 100}%` }} />
              </span>
              {compared && (
                <span className={styles.topMove}>
                  <span className={styles.moveChip} data-tone={tone}>
                    {moveLabel(position.move, t)}
                    {(position.move === "increased" || position.move === "decreased") && position.changePct !== null && (
                      <b className="numeral">{formatPercent(position.changePct, locale, 0)}</b>
                    )}
                  </span>
                </span>
              )}
            </>
          );
          return (
            <li key={position.cusip} className="flex min-w-0">
              {position.linkable && position.ticker ? (
                <Link href={`/hisse/${position.ticker}`} prefetch={false} className={styles.topCard} data-cc={position.ticker}>
                  {body}
                </Link>
              ) : (
                <div className={styles.topCard}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      {rest.length > 0 && (
        <p className={cn(styles.topRest, "numeral")}>
          {t.topRest.replace("{count}", String(rest.length)).replace("{weight}", formatWeight(restWeight, locale))}
        </p>
      )}
    </Panel>
  );
}

/* --------------------------------------------------------------------------
   Bu çeyrek ne yaptı
   -------------------------------------------------------------------------- */

type GroupItem = {
  cusip: string;
  ticker: string | null;
  issuer: string;
  value: number;
  changePct: number | null;
  linkable: boolean;
  logoUrl: string | null;
};

/** Bir hareket grubunun satırları, sütunun sırasıyla (kart kaydı da aynı
    sırayı kullanıyor: görünen ilk `GROUP_ROWS`). */
function moveItems(positions: MapPosition[], move: Move): GroupItem[] {
  return positions
    .filter((position) => position.move === move)
    .sort((a, b) => (move === "new" ? b.value - a.value : Math.abs(b.changePct ?? 0) * b.value - Math.abs(a.changePct ?? 0) * a.value))
    .map<GroupItem>((position) => ({
      cusip: position.cusip,
      ticker: position.ticker,
      issuer: position.issuer,
      value: position.value,
      changePct: position.changePct,
      linkable: position.linkable,
      logoUrl: position.logoUrl,
    }));
}

function soldItemsOf(detail: FundDetailData, known: Record<string, SymbolMeta>): GroupItem[] {
  return detail.diff.sold.map<GroupItem>((sold: SoldView) => {
    const ticker = detail.tickers[sold.cusip] ?? null;
    const meta = ticker ? known[ticker] : undefined;
    return {
      cusip: sold.cusip,
      ticker,
      issuer: meta?.name ?? sold.issuer,
      value: sold.prevValue,
      changePct: -100,
      linkable: Boolean(meta),
      logoUrl: meta?.logoUrl ?? null,
    };
  });
}

function MovesPanel({
  detail,
  positions,
  known,
  closed,
  locale,
  t,
}: {
  detail: FundDetailData;
  positions: MapPosition[];
  known: Record<string, SymbolMeta>;
  closed: boolean;
  locale: string;
  t: Labels;
}) {
  const pick = (move: Move) => moveItems(positions, move);
  const soldItems = soldItemsOf(detail, known);
  /* İKİ TARAF (10 Kasım, gerekçe Investors.module.css → `.moves`): alış
     tarafı ve satış tarafı. ÖNCE (1440, canlı, Buffett; gruplar 1/5/5/1
     satır): dört kutunun dördü de 366 piksel, tek satırlı iki kutunun
     ~255'er pikseli boş; gövde 401. SONRA (1440, sahte veri, 3/5/5/0 satır):
     kutular 166 / 253 / 253 / 166, taraflar aynı hatta bitiyor, gövde 466;
     boy kısalmıyor, boş kutu kalmıyor. 390'da tek sütun (değişmedi). */
  const sides = [
    [
      { key: "new", title: t.moveNew, tone: "up", items: pick("new") },
      { key: "increased", title: t.moveIncreased, tone: "up", items: pick("increased") },
    ],
    [
      { key: "decreased", title: t.moveDecreased, tone: "down", items: pick("decreased") },
      { key: "soldOut", title: t.moveSoldOut, tone: "down", items: soldItems },
    ],
  ] as const;

  return (
    <Panel>
      <PanelHeader
        title={closed ? t.lastQuarterTitle : t.didTitle}
        meta={
          detail.previousPeriod
            ? t.didMeta
                .replace("{prev}", quarterLabel(detail.previousPeriod, t))
                .replace("{cur}", quarterLabel(detail.period, t))
            : undefined
        }
      />
      {detail.diff.compared ? (
        <div className={styles.moves}>
          {sides.map((groups) => (
          <div key={groups[0].key} className={styles.moveSide}>
          {groups.map((group) => (
            <section key={group.key} className={styles.moveGroup} data-tone={group.tone}>
              <h3 className={styles.moveGroupTitle}>
                <span>{group.title}</span>
                <b className="numeral">{group.items.length}</b>
              </h3>
              {group.items.length === 0 ? (
                <p className={styles.moveEmpty}>{t.didEmpty}</p>
              ) : (
                <ol className={styles.moveList} data-motion-stagger>
                  {group.items.slice(0, GROUP_ROWS).map((item) => {
                    const body = (
                      <>
                        {item.ticker ? (
                          <LogoTile symbol={item.ticker} logoUrl={item.logoUrl} size="sm" />
                        ) : (
                          <span className={styles.noLogo} aria-hidden />
                        )}
                        <span className={styles.moveId}>
                          <b className="numeral">{item.ticker ?? item.issuer}</b>
                          <small>{item.issuer}</small>
                        </span>
                        <span className={styles.moveFigures}>
                          {group.key !== "new" && group.key !== "soldOut" && item.changePct !== null && (
                            <b className="numeral">{formatPercent(item.changePct, locale, 0)}</b>
                          )}
                          <small className="numeral">{formatMoneyCompact(item.value, locale)}</small>
                        </span>
                      </>
                    );
                    return (
                      <li key={item.cusip} className="min-w-0">
                        {item.linkable && item.ticker ? (
                          <Link href={`/hisse/${item.ticker}`} prefetch={false} className={styles.moveRow} data-cc={item.ticker}>
                            {body}
                          </Link>
                        ) : (
                          <div className={styles.moveRow}>{body}</div>
                        )}
                      </li>
                    );
                  })}
                  {group.items.length > GROUP_ROWS && (
                    <li className={styles.moveMore}>{t.more.replace("{count}", String(group.items.length - GROUP_ROWS))}</li>
                  )}
                </ol>
              )}
            </section>
          ))}
          </div>
          ))}
        </div>
      ) : (
        <p className="border-t border-line px-4 py-4 text-small text-muted sm:px-5">{t.didFirst}</p>
      )}
    </Panel>
  );
}

/* --------------------------------------------------------------------------
   Tam tablo
   -------------------------------------------------------------------------- */

function PositionsTable({
  positions,
  compared,
  locale,
  t,
}: {
  positions: MapPosition[];
  compared: boolean;
  locale: string;
  t: Labels;
}) {
  const peak = Math.max(...positions.map((position) => position.weight), 0.0001);
  const head = (
    <thead>
      <tr>
        <th scope="col" className={styles.colRank}>
          <span className="sr-only">{t.colRank}</span>
        </th>
        <th scope="col">{t.colCompany}</th>
        <th scope="col" className={cn(styles.num, styles.colShares)}>{t.colShares}</th>
        <th scope="col" className={cn(styles.num, styles.colValue)}>{t.colValue}</th>
        <th scope="col" className={styles.colWeight}>{t.colWeight}</th>
        {compared && <th scope="col" className={cn(styles.num, styles.colChange)}>{t.colChange}</th>}
      </tr>
    </thead>
  );
  /* Satırın hücreleri sunucuda biçimleniyor (`positionRowView`), çizim
     ortak satırda (`PositionRow`). Açılır kalan da aynı görünümü veri
     olarak alıyor — gerekçe `PositionsMore` başında. */
  const rows = positions.map((position, index) =>
    positionRowView(position, index, peak, compared, locale, t),
  );
  const first = rows.slice(0, TABLE_ROWS);
  const rest = rows.slice(TABLE_ROWS);
  /* KATLI (25 Ekim): sayfanın ana görseli pozisyon kartları; tablo onların
     tamamı, isteyen açar. `summary` bastığın yerde açılıyor
     (`ExpandInPlace`, CLAUDE.md "Küçük ama kritik"). */
  return (
    <details className={cn("panel", styles.tablePanel, styles.tableFold)}>
      <summary className={styles.tableSummary}>
        <h2 className="display-ink display-ink-tight w-fit text-lead font-semibold tracking-[var(--track-title)]">{t.tableShow.replace("{count}", String(positions.length))}</h2>
        <CaretDown size={16} weight="bold" className={styles.tableSummaryIcon} aria-hidden />
      </summary>
      <div className={styles.tableScroll}>
        <table className={cn(styles.table, styles.positions)} data-compared={compared || undefined}>
          {head}
          <tbody>
            {first.map((row) => (
              <PositionRow key={row.cusip} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      <PositionsMore
        rows={rest}
        label={t.tableRest.replace("{count}", String(rest.length))}
        compared={compared}
      />
    </details>
  );
}

function OptionsTable({
  options,
  tickerOf,
  known,
  locale,
  t,
}: {
  options: HoldingRecord[];
  tickerOf: (cusip: string) => string | null;
  known: Record<string, SymbolMeta>;
  locale: string;
  t: Labels;
}) {
  return (
    <Panel className={styles.tablePanel}>
      <PanelHeader title={t.optionsTitle} />
      <p className="border-t border-line px-4 py-3 text-small text-body sm:px-5">{t.optionsNote}</p>
      {/* "DEVAMI VAR" İŞARETİ VE KLAVYE (20 Ekim): gerekçe Kongre'nin
          işlem tablosunda (`CongressDetail` → `TradeTable`). */}
      <div className={styles.tableRule}>
        <ScrollEdges
          fixedStart
          className={styles.tableScroll}
          tabIndex={0}
          role="region"
          aria-label={t.optionsTitle}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{t.colCompany}</th>
                <th scope="col">{t.colType}</th>
                <th scope="col" className={styles.num}>{t.colShares}</th>
                <th scope="col" className={styles.num}>{t.colUnderlying}</th>
              </tr>
            </thead>
            <tbody>
              {options.map((option) => {
                const ticker = tickerOf(option.cusip);
                const meta = ticker ? known[ticker] : undefined;
                const position = { ticker, logoUrl: meta?.logoUrl ?? null, issuer: meta?.name ?? option.issuer };
                return (
                  <tr key={`${option.cusip}-${option.position}`}>
                    <th scope="row" className={styles.companyCell}>
                      {meta && ticker ? (
                        <Link href={`/hisse/${ticker}`} prefetch={false} className={styles.company}>
                          <CompanyInner position={position} />
                        </Link>
                      ) : (
                        <span className={styles.company}>
                          <CompanyInner position={position} />
                        </span>
                      )}
                    </th>
                    <td>
                      <span className={styles.moveChip} data-tone={option.position === "call" ? "up" : "down"}>
                        {option.position === "call" ? t.optionCall : t.optionPut}
                      </span>
                    </td>
                    <td className={cn("numeral", styles.num)}>{formatShares(option.amount, locale)}</td>
                    <td className={cn("numeral", styles.num)}>{formatMoneyCompact(option.value, locale)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollEdges>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------------------------
   Geçmiş
   -------------------------------------------------------------------------- */

function HistoryPanel({
  history,
  locale,
  t,
}: {
  history: FundDetailData["history"];
  locale: string;
  t: Labels;
}) {
  const peak = Math.max(...history.map((point) => point.longValue), 1);
  return (
    <Panel>
      <PanelHeader title={t.historyTitle} />
      <div className={styles.history}>
        <ol className={styles.historyBars} style={{ "--count": history.length } as CSSProperties}>
          {history.map((point, index) => (
            <li
              key={point.period}
              data-current={index === history.length - 1 || undefined}
              style={{ "--share": `${Math.max(2, (point.longValue / peak) * 100)}%` } as CSSProperties}
            >
              <span className={cn("numeral", styles.historyValue)}>{formatMoneyCompact(point.longValue, locale)}</span>
              {/* İKİ ÇUBUK, HER GENİŞLİKTE BİRİ (30 Eylül). Telefonda grafik
                  yatay bir listeye dönüyor (gerekçe Investors.module.css →
                  `.history`); hareket kancası çubuğun yönünü sunucudan gelen
                  `data-motion-draw`dan okuduğu için dikey (`bar`) ve yatay
                  (`line`) çubuk ayrı öğe, CSS görünmeyeni gizliyor. */}
              <span className={styles.historyTrack}>
                <i data-motion-draw="bar" data-axis="y" />
                <i data-motion-draw="line" data-axis="x" />
              </span>
              <span className={cn("numeral", styles.historyLabel)}>{quarterLabel(point.period, t)}</span>
              <small className="numeral">{plural(point.positionCount, t.positionsOne, t.positions).replace("{count}", String(point.positionCount))}</small>
            </li>
          ))}
        </ol>
        <p className={styles.historyNote}>{t.historyNote}</p>
      </div>
    </Panel>
  );
}
