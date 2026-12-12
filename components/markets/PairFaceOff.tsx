import { sessionPrice } from "@/lib/market-cap";
import type { CSSProperties } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { LogoTile, Panel, PanelHeader } from "@/components/ui/primitives";
import { comparePairsOf, type ComparePair } from "@/content/compare-pairs";
import { peersOf } from "@/db/seed/indices";
import { compareHref } from "@/lib/compare";
import { shortCompanyName } from "@/lib/seo-titles";
import { seriesColorOf } from "@/lib/chart-series";
import { getStatus, getSymbolNames, liveMarketCap } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { getDisplayQuotes } from "@/lib/providers";
import { industryLabel } from "@/lib/sectors";
import { cn, directionOf, directionText, formatMoneyCompact, formatPercent, formatPercentPlain } from "@/lib/utils";
import styles from "./PairFaceOff.module.css";

/**
 * Çift sayfasının "karşı karşıya" kahramanı — `/karsilastir/[pair]`.
 *
 * Tahtanın (`CompareBoard`) üstünde, başlığın hemen altında: iki şirketin
 * logosu, adı, alt sektörü ve bugünkü hareketi; ortada piyasa değerlerinin
 * paylaştırıldığı tek bir çubuk; altında "neden bu ikisi" paragrafı.
 * Paragraf eskiden tablonun altında ayrı bir paneldeydi ve sayfanın ilk
 * ekranında çiftin NEDEN çift olduğu yazmıyordu.
 *
 * YENİ BİR VERİ TURU YOK. `getSymbolNames` ve `getDisplayQuotes` istek içinde
 * sıralı sembol anahtarıyla önbellekli ve tahta aynı listeyi soruyor; bu
 * bileşen aynı paketi okuyor (CLAUDE.md "Veri dürüstlüğü" 3: şeritteki
 * günlük yüzde ile tablodaki aynı kaynaktan). Piyasa değeri de tablonun
 * kuralıyla canlı hesaplanıyor (`liveMarketCap`).
 *
 * RENKLER GRAFİĞİN RENKLERİ (`seriesColorOf`): sol şirket grafikte hangi
 * renkteyse çubukta da o. Yön rengi yalnızca günlük yüzdede.
 *
 * Piyasa değeri iki tarafta da bilinmiyorsa (fonlar: SPY, QQQ) çubuk hiç
 * basılmıyor — olmayan bir oranı varmış gibi göstermezdi.
 */
export async function PairFaceOff({
  pair,
  locale,
  t,
}: {
  pair: ComparePair;
  locale: Locale;
  t: Dictionary;
}) {
  const symbols = [...pair.symbols];
  const status = await getStatus();
  const [names, quotesResult] = await Promise.all([getSymbolNames(symbols), getDisplayQuotes(symbols, status)]);
  const quotes = quotesResult.ok ? quotesResult.data : {};

  const sides = symbols.map((symbol, index) => {
    const meta = names[symbol];
    const quote = quotes[symbol];
    const price = sessionPrice(quote, status, !quotesResult.ok || quotesResult.stale);
    return {
      symbol,
      label: pair.names[index] ?? symbol,
      name: meta?.name ?? null,
      logoUrl: meta?.logoUrl ?? null,
      industry: industryLabel(meta?.industry, locale),
      cap: liveMarketCap(meta, price),
      changePct: price !== null ? quote?.changePct ?? null : null,
      color: seriesColorOf(symbols, symbol),
    };
  });
  const caps = sides.map((side) => side.cap);
  const capTotal = caps.every((cap): cap is number => cap !== null && cap > 0)
    ? caps.reduce((sum, cap) => sum + cap, 0)
    : null;
  const [left, right] = sides;
  const twoSided = sides.length === 2;

  return (
    <Panel className={styles.panel}>
      <PanelHeader title={t.pairs.introTitle} />
      <div className={styles.stage} data-two={twoSided || undefined}>
        {sides.map((side, index) => (
          <div
            key={side.symbol}
            className={styles.side}
            data-side={twoSided ? (index === 0 ? "left" : "right") : undefined}
            style={{ "--i": index, "--series": side.color } as CSSProperties}
          >
            <Link href={`/hisse/${side.symbol}`} prefetch={false} className={styles.identity}>
              <LogoTile symbol={side.symbol} logoUrl={side.logoUrl} size="xl" className={styles.logo} />
              <span className={styles.identityText}>
                <span className={styles.symbol}>{side.symbol}</span>
                <span className={styles.name}>{side.name ?? side.label}</span>
              </span>
            </Link>
            <dl className={styles.facts}>
              {side.industry && (
                <div>
                  <dt>{t.stock.industry}</dt>
                  <dd>{side.industry}</dd>
                </div>
              )}
              {side.cap !== null && (
                <div>
                  <dt>{t.market.marketCap}</dt>
                  <dd className="figure">{formatMoneyCompact(side.cap, locale)}</dd>
                </div>
              )}
              <div>
                <dt>{t.compare.dayChange}</dt>
                <dd className={cn("figure", directionText(directionOf(side.changePct)))}>
                  {formatPercent(side.changePct, locale)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
        {twoSided && (
          <span className={styles.versus} aria-hidden>
            {t.pairs.versus}
          </span>
        )}
      </div>

      {twoSided && capTotal !== null && left.cap !== null && right.cap !== null && (
        <div className={styles.balance}>
          <p className={styles.balanceTitle}>{t.pairs.capShare}</p>
          <span className={styles.balanceBar} aria-hidden>
            <span className="bar-fill" style={{ flexGrow: left.cap, background: left.color } as CSSProperties} />
            <span className="bar-fill" style={{ flexGrow: right.cap, background: right.color } as CSSProperties} />
          </span>
          <p className={styles.balanceLegend}>
            <span className="figure">
              {left.symbol} {formatPercentPlain((left.cap / capTotal) * 100, locale, 0)}
            </span>
            <span className="figure">
              {right.symbol} {formatPercentPlain((right.cap / capTotal) * 100, locale, 0)}
            </span>
          </p>
        </div>
      )}

      <p className={styles.intro}>{locale === "en" ? pair.introEn : pair.introTr}</p>
    </Panel>
  );
}

/**
 * Öteki çiftler — logolu geçiş kartları.
 *
 * Çiplerle dizili bir ad listesiydi; artık her çift kendi iki logosuyla
 * bir kart: okuyucu "peki şu ikisi" sorusunu adı okumadan tanıyor. Logo
 * sembolün depo dosyasından (`logoSrc`), yani burada bir veri turu yok.
 * İç bağlantı ağının bu ucu burası: bu adresler başka hiçbir yerden
 * bağlanmıyor.
 *
 * 14 Kasım 2026 (SEO denetimi ikinci tur): yukarıdaki cümle sorunun
 * kendisiydi — yirmi çift sayfası yalnız birbirine bağlıydı. Aynı kartlar
 * artık `/karsilastir` dizininde ("Hazır Çiftler", boş durumda ve seçim
 * varken) ve hisse sayfasında (`PairLinks`: sembolün üyesi olduğu çiftler,
 * "Nvidia ve AMD Karşılaştırması") da basılıyor. `title` başlığı, `label`
 * kartın metnini değiştirir; `wide` uzun metinli kartı geniş ve iki
 * satırlı yapar (hisse sayfasında bir-üç kart).
 */
export function OtherPairs({
  pairs,
  joiner,
  t,
  title = t.pairs.others,
  label,
  wide = false,
}: {
  /** `href` verilen kart küratörlü çift değil, hazır `?semboller=` adresi (24 Kasım). */
  pairs: readonly (Pick<ComparePair, "slug" | "symbols" | "names"> & { href?: string })[];
  joiner: string;
  t: Dictionary;
  title?: string;
  /** Kart metni; verilmezse yalnız adlar ("Nvidia ve AMD"). */
  label?: (names: string) => string;
  wide?: boolean;
}) {
  /* TELEFONDA İLK ALTI ÇİFT (29 Kasım, Görsel Tur 9; `arayuz.md` → "Uzun
     liste ilk 5–10 satır + yerinde açılan katlama"). Yirmi çift 390'da
     ~1.280 piksellik tek sütundu; kalan on dört kart JS'siz katlamada
     (`FoldToggle phone`), sunucuda yine basılı (iç bağlantı ağı korunur).
     640+ ızgara olduğu gibi. */
  const hidden = Math.max(0, pairs.length - PHONE_PAIRS);
  const foldId = `pairs-fold-${title.toLocaleLowerCase("tr-TR").replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <Panel>
      <PanelHeader title={title} />
      <nav aria-label={title} className={styles.others}>
        <FoldToggle
          id={foldId}
          phone
          hiddenCount={hidden}
          more={t.pairs.othersMore.replace("{n}", String(hidden))}
          less={t.pairs.othersLess}
        >
        <ul className={styles.otherGrid} data-wide={wide ? "" : undefined}>
          {pairs.map((entry, index) => (
            <li key={entry.slug} data-fold={index >= PHONE_PAIRS ? "" : undefined}>
              <Link href={entry.href ?? `/karsilastir/${entry.slug}`} prefetch={false} className={styles.other}>
                <span className={styles.otherLogos} aria-hidden>
                  {entry.symbols.slice(0, 2).map((symbol) => (
                    <LogoTile key={symbol} symbol={symbol} size="md" className={styles.otherLogo} />
                  ))}
                </span>
                <span className={styles.otherName}>{label ? label(entry.names.join(joiner)) : entry.names.join(joiner)}</span>
                <ArrowRight size={14} weight="bold" aria-hidden className={styles.otherArrow} />
              </Link>
            </li>
          ))}
        </ul>
        </FoldToggle>
      </nav>
    </Panel>
  );
}

/** Telefonda katlanmadan görünen çift sayısı (gerekçe `OtherPairs`). */
const PHONE_PAIRS = 6;

/** Hisse sayfasında panelin kart tavanı: geniş kartta 1440'ta bir satır üç kart. */
const PAIR_CARDS = 3;

/**
 * Hisse (ve fon) sayfasında: sembol küratörlü bir çiftin üyesiyse o çiftin
 * sayfasına bağlantı (14 Kasım 2026). Üye değilse HİÇBİR ŞEY basılmaz.
 *
 * SEKTÖR EŞLERİYLE DOLAR (24 Kasım, görsel denetim: NVDA'da panel
 * 1320 × 133 ve içinde tek 421 piksellik kart, %68'i boş). `fill` verilince
 * kart sayısı `PAIR_CARDS`a, aynı alt sektörün piyasa değeri en büyük
 * şirketleriyle tamamlanır; bu kartlar hazır `/karsilastir?semboller=`
 * adresine gider. Eşler Benzer Şirketler panelinin listesi (`peersOf`) ve
 * künyesi aynı önbellekli okuma. Küratörlü çifti olmayan hissede panel
 * yine basılmaz: o hissede Benzer Şirketler'in "Karşılaştır" bağlantısı var.
 */
export async function PairLinks({ symbol, t, fill = false }: { symbol: string; t: Dictionary; fill?: boolean }) {
  const pairs = comparePairsOf(symbol);
  if (pairs.length === 0) return null;
  const cards: (Pick<ComparePair, "slug" | "symbols" | "names"> & { href?: string })[] = [...pairs];
  if (fill && cards.length < PAIR_CARDS) {
    const peers = peersOf(symbol);
    const taken = new Set(pairs.flatMap((pair) => pair.symbols));
    const meta = peers.length ? await getSymbolNames([symbol, ...peers.map((peer) => peer.symbol)]).catch(() => null) : null;
    if (meta) {
      /* Sayfanın şirketi küratörlü kartla AYNI yazımda ("Nvidia", "NVIDIA" değil). */
      const curated = pairs[0]!.names[pairs[0]!.symbols.indexOf(symbol)];
      const self = curated ?? (shortCompanyName(meta[symbol]?.name) || symbol);
      const extra = peers
        .filter((peer) => !taken.has(peer.symbol) && meta[peer.symbol]?.marketCap)
        .sort((a, b) => (meta[b.symbol]?.marketCap ?? 0) - (meta[a.symbol]?.marketCap ?? 0))
        .slice(0, PAIR_CARDS - cards.length);
      for (const peer of extra) {
        cards.push({
          slug: `${symbol}-${peer.symbol}`.toLowerCase(),
          symbols: [symbol, peer.symbol],
          names: [self, shortCompanyName(meta[peer.symbol]?.name) || peer.symbol],
          href: compareHref([symbol, peer.symbol]),
        });
      }
    }
  }
  return (
    <OtherPairs
      pairs={cards}
      joiner={t.pairs.joiner}
      t={t}
      title={t.pairs.forSymbol}
      label={(names) => t.pairs.metaTitle.replace("{names}", names)}
      wide
    />
  );
}
