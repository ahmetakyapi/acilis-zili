import { Money } from "@/components/portfolio/Money";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { changeToneClass } from "@/components/technical/card-text";
import { PlanStatusPill } from "@/components/technical/PlanState";
import { PlanStrip } from "@/components/technical/PlanStrip";
import technical from "@/components/technical/TechnicalParts.module.css";
import { LogoTile, Panel, PanelHeader } from "@/components/ui/primitives";
import { verdictLabel, verdictOf, } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import { slotLabel, stanceChangeLabel, technicalHref } from "@/lib/technical";
import { planFacts } from "@/lib/technical-plan-status";
import { getTechnicalBoard } from "@/lib/technical-data";
import { cn, formatEtDateCompact, formatPercent, formatPercentPlain, formatPrice, NO_VALUE } from "@/lib/utils";

/** Boş değer "–" + text-muted (ortak ölçüler; em dash idi, 28 Kasım). */
const EMPTY = <span className="text-muted">{NO_VALUE}</span>;
import styles from "./Portfolio.module.css";
import { PortfolioTechnicalFold } from "./PortfolioTechnicalFold";

/**
 * KATLAMA EŞİKLERİ (29 Kasım, sahibinin sözü: "Teknik Plan'ı da katla").
 * Pozisyon kartlarındaki 6/4 mantığının aynısı, kart boyuna göre: ilk
 * bakışta yaklaşık BİR EKRAN plan açık kalır. Teknik Plan kartı pozisyon
 * kartından uzun (ölçüldü, sahte veri, beş plan: iki sütunda 348 piksel,
 * 390'da 394–428); iki sütunda (≥ 900) dört kart iki tam satır (~710
 * piksel, 900'lük ekran), tek sütunda iki kart (~820 piksel, 844'lük
 * telefon). Önce beş plan: panel 1440'ta 1.224, 390'da 2.333 piksel.
 * Dört eşiği çift: iki sütunda yarım satır açık kalmıyor. Sıra panonun
 * sırası (teknik analiz sayfasıyla aynı); pozisyon değeri burada yok.
 */
const FOLD_WIDE = 4;
const FOLD_NARROW = 2;

export type TechnicalHolding = {
  symbol: string;
  name: string | null;
  logoUrl: string | null;
  /** Lotların ağırlıklı ortalaması, hisse başına dolar. */
  avgCost: number;
  /** Pozisyon tablosunun fiyatı — aynı sayı iki yerde, aynı kaynak. */
  price: number | null;
};

/**
 * PORTFÖYÜN TEKNİK PLANI — "elimdekini nereden ekler, nereden satarım".
 *
 * Teknik analiz on beş sembol için günde üç kez alım bölgesi, satış
 * hedefleri ve stop yazıyor; okuyucunun portföyünde o sembollerden biri
 * varsa plan iki ekran ötedeydi. Panel yalnızca KESİŞİMİ basıyor: kapsam
 * dışı pozisyonu olan okuyucu boş bir "analiz yok" kutusu görmüyor, panel
 * hiç çizilmiyor.
 *
 * SEVİYELER YENİDEN YAZILMIYOR. Hücreler teknik analiz kartının kendi
 * şeridi (`PlanStrip` — Nereden Alınır / Nerede Satılır / Nerede
 * Vazgeçilir); görüşe göre değişen hücre kuralları da onunla geliyor (SAT'ta
 * alım hücresi yok). Panelin EKLEDİĞİ tek şey kişisel satır: ortalama
 * maliyet, ilk hedefe ve stopa uzaklık, stopun maliyete göre yeri. Bu
 * okuma teknik analiz sayfasında olamaz, çünkü orada maliyet yok.
 *
 * FİYAT TABLODAN. Uzaklıklar pozisyon tablosundaki fiyatla hesaplanıyor,
 * analizin fotoğrafındaki fiyatla değil: aynı ekranda iki farklı "şu anki
 * fiyat" duramaz (CLAUDE.md, veri dürüstlüğü 3). Fiyat yoksa uzaklık da
 * yazılmıyor.
 *
 * PANO AYNI ÇAĞRI. `getTechnicalBoard` istek içinde önbellekli ve beş
 * günden eski yayını zaten eliyor; bayat bir plan portföyde de görünmüyor.
 */
export async function PortfolioTechnical({
  holdings,
  locale,
  t,
}: {
  holdings: TechnicalHolding[];
  locale: Locale;
  t: Dictionary;
}) {
  const held = new Map(holdings.map((holding) => [holding.symbol, holding]));
  const board = await getTechnicalBoard();
  const entries = board.filter((entry) => held.has(entry.row.symbol));
  if (entries.length === 0) return null;

  const P = t.portfolioTechnical;
  const money = (value: number) => formatPrice(value, locale, { currency: true });
  const pct = (value: number) => formatPercent(value, locale, 1);

  return (
    <Panel>
      {/* Katlıyken başlık sayacı yok, sayıyı anahtar söylüyor (arayuz.md →
          Yoğunluk ve tekrar). İki sütunda katlanacak kart yoksa (3–4 plan)
          sayaç yalnız orada görünür; tek sütunda o zaman da katlı. */}
      <PanelHeader
        title={P.title}
        meta={
          entries.length > FOLD_WIDE ? undefined : (
            <span className={entries.length > FOLD_NARROW ? styles.techMetaWide : undefined}>
              {entries.length === 1 ? P.metaOne : P.meta.replace("{n}", String(entries.length))}
            </span>
          )
        }
      />
      <p className="px-4 pb-1 text-small leading-relaxed text-muted sm:px-5">{P.intro}</p>
      <PortfolioTechnicalFold
        moreWide={Math.max(0, entries.length - FOLD_WIDE)}
        moreNarrow={Math.max(0, entries.length - FOLD_NARROW)}
        more={P.showMore}
        less={P.showFewer}
      >
        {entries.map(({ row, previousStance }, index) => {
          const holding = held.get(row.symbol)!;
          const verdict = verdictOf(row.stance);
          const change = stanceChangeLabel(verdict, previousStance, t);
          const price = holding.price;
          /* Etiket Teknik Analiz sayfasıyla AYNI hesaptan (`planFacts`). */
          const plan = planFacts(verdict, price, row);

          /* İlk satış seviyesi: fiyatın ÜSTÜNDEKİ ilk hedef; SAT'ta hedef
             yoksa direnç — PlanStrip'in "Tepkide Satış" hücresiyle aynı
             liste, aynı sıra. */
          const sellLevels = verdict === "sell" && row.targets.length === 0 ? row.resistances : row.targets;
          const sorted = [...sellLevels].sort((a, b) => a - b);
          const nextUp = price !== null ? sorted.find((level) => level > price) : undefined;
          const toTarget = price !== null && nextUp !== undefined ? ((nextUp - price) / price) * 100 : null;
          const pnl = price !== null && holding.avgCost > 0 ? ((price - holding.avgCost) / holding.avgCost) * 100 : null;
          const toStop = price !== null && row.stop !== null && price >= row.stop ? ((row.stop - price) / price) * 100 : null;

          return (
            <li
              key={row.symbol}
              className={styles.techCard}
              data-verdict={verdict}
              data-fold={index >= FOLD_WIDE ? "all" : index >= FOLD_NARROW ? "narrow" : undefined}
            >
              <div className={styles.techHead}>
                <LogoTile symbol={row.symbol} logoUrl={holding.logoUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-strong">{row.symbol}</p>
                  {holding.name && <p className="truncate text-small text-muted">{holding.name}</p>}
                </div>
                <div className={styles.techStance}>
                  <VerdictPill verdict={verdict} label={verdictLabel(verdict, t)} size="custom" className={technical.stancePill} />
                  {change && <span className={cn(technical.change, changeToneClass(verdict))}>{change}</span>}
                </div>
              </div>

              {plan.kind !== "noBuy" && plan.kind !== "noData" && (
                <PlanStatusPill kind={plan.kind} t={t} className={technical.planSlot} />
              )}

              <PlanStrip
                verdict={verdict}
                entryLow={row.entryLow}
                entryHigh={row.entryHigh}
                stop={row.stop}
                targets={row.targets}
                supports={row.supports}
                resistances={row.resistances}
                price={price}
                locale={locale}
                t={t}
              />

              {/* Kişisel satır — fiyat, maliyet ve uzaklıklar. Ölçüler aynı
                  hatta biter (alt ızgara), birimler sayıdan kopmaz.
                  Şu anki fiyat 4 Ekim'de eklendi (sahibinin isteği): uzaklıklar
                  ona göre hesaplanıyordu ama sayının kendisi kartta yoktu,
                  okuyucu "%5,5 neyin %5,5'i" diye tabloya dönüyordu. Kaynak
                  pozisyon tablosunun fiyatı — aynı ekranda tek fiyat. */}
              <dl className={styles.techMine}>
                <div>
                  <dt>{P.price}</dt>
                  <dd className="numeral">{price !== null ? money(price) : EMPTY}</dd>
                  {/* KÂR/ZARAR YÜZDESİ fiyatın hemen altında (4 Ekim, sahibinin
                      isteği): fiyat ile maliyet yan yana duruyordu ama
                      aradaki farkı okuyucu kafadan hesaplıyordu. Aynı fiyat,
                      aynı maliyet; renk yalnızca işaretten. */}
                  {pnl !== null && (
                    <dd className={cn("numeral", styles.techPnl)} data-tone={pnl > 0 ? "up" : pnl < 0 ? "down" : undefined}>
                      {(pnl >= 0 ? P.pnlUp : P.pnlDown).replace("{pct}", formatPercentPlain(pnl, locale, 1))}
                    </dd>
                  )}
                </div>
                <div>
                  <dt>{P.avgCost}</dt>
                  {/* Ortalama maliyet okurun parası: tutar gizlemesine girer. */}
                  <dd className="numeral"><Money>{money(holding.avgCost)}</Money></dd>
                </div>
                <div>
                  <dt>{verdict === "sell" ? P.toSellLevel : P.toTarget}</dt>
                  <dd className="numeral" data-tone={toTarget !== null ? "up" : undefined}>
                    {toTarget !== null ? pct(toTarget) : nextUp === undefined && sorted.length > 0 && price !== null ? P.targetsPassed : EMPTY}
                  </dd>
                </div>
                <div>
                  <dt>{P.toStop}</dt>
                  <dd className="numeral" data-tone={toStop !== null || plan.kind === "belowStop" ? "down" : undefined}>
                    {toStop !== null ? pct(toStop) : plan.kind === "belowStop" ? P.belowStop : EMPTY}
                  </dd>
                </div>
              </dl>
              {row.stop !== null && (
                <p className="text-small text-muted">
                  {P.stopVsCost.replace("{dir}", row.stop >= holding.avgCost ? P.stopAboveCost : P.stopBelowCost)}
                </p>
              )}

              <div className={styles.techFoot}>
                <span>
                  {slotLabel(row.slot, t)} · {formatEtDateCompact(row.sessionDate, locale)}
                </span>
                <Link href={technicalHref(row.symbol)} className={styles.techLink}>
                  {t.technical.readAnalysis}
                  <ArrowUpRight size={13} weight="bold" aria-hidden />
                </Link>
              </div>
            </li>
          );
        })}
      </PortfolioTechnicalFold>
      <p className="border-t border-line px-4 py-3 text-small leading-relaxed text-muted sm:px-5">{P.note}</p>
    </Panel>
  );
}
