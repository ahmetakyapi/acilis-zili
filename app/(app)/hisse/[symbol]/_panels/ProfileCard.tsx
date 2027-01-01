import { usdMarketCapInputs } from "@/lib/market-cap";
import { isSessionTrade } from "@/lib/market-hours";
import styles from "../stock.module.css";
import { exchangeLabel } from "@/components/stock/exchange-label";
import { DataError, DataStamp, LogoTile, PanelHeader } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import { getStatus, getCompanies, getSymbolNames, liveMarketCap } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getCompanyProfile, getDisplayQuote } from "@/lib/providers";
import { NDX_MEMBERS, SPX_MEMBERS, primaryOnly } from "@/db/seed/indices";
import { describeSymbol } from "@/db/seed/descriptions";
import { cn, formatMoneyCompact, formatEtDateMedium, safeExternalUrl } from "@/lib/utils";
import { splitIntro } from "@/components/stock/stock-lines";
import hero from "./hero.module.css";
import company from "./company.module.css";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { PlayOnView } from "@/components/motion/PlayOnView";
import { CompanyFacts, type CompanyFactRow } from "./StockSummary";

/** Sıra sayacı değerin ardından dönsün. */
const RANK_ROLL_DELAY_MS = 220;

/** Sıra yazımı: TR "2.", EN "#2" ("1." İngilizcede yarım kalmış bir sayı gibi okunuyordu). */
const ordinal = (n: number, locale: Locale) => (locale === "en" ? `#${n.toLocaleString(locale)}` : `${n.toLocaleString(locale)}.`);

export async function ProfileCard({
  symbol,
  locale,
  t,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  /* Piyasa değeri CANLI hesaplanıyor: `profile.marketCap` profilin çekildiği
     anın fotoğrafı ve o profil ~29 günde bir tazeleniyor, yani künyedeki sayı
     `/piyasalar` ve bilanço analizindekinden farklı olabiliyordu — aynı
     şirket, iki ekran, iki değer. Kural tek yerde: lib/data.ts →
     liveMarketCap. Fiyat alınamazsa kayıtlı değere düşülür. */
  const status = await getStatus();
  const [result, meta, quoteForCap, directory] = await Promise.all([
    getCompanyProfile(symbol),
    getSymbolNames([symbol]),
    getDisplayQuote(symbol, status),
    /* Dizindeki sıra için — sembol tablosu beş dakika önbellekte
       (lib/data.ts → loadSymbolTable), yeni bir tur yok. */
    getCompanies(),
  ]);
  if (!result.ok) {
    return (
      <>
        <PanelHeader title={t.stock.profile} />
        <DataError message={t.data.failed} hint={t.data.failedHint} />
        {/* Künye yerel okumalardan; sağlayıcı düşse de basılır. */}
        <div className={styles.profileBody}>
          <CompanyFacts symbol={symbol} locale={locale} t={t} />
        </div>
      </>
    );
  }
  const profile = result.data;
  /* YEDEK YALNIZCA DOLAR CİNSİNDEYSE. Buradaki `?? profile.marketCap`
     sağlayıcının ham alanına düşüyordu ve o alan şirketin ANA BORSASININ
     para biriminde geliyor — Finnhub'ın kendi belgesi de öyle diyor, bizim
     yorum "milyon dolar" yazıyordu ve yanlıştı. USD dışı bir ADR'de sayı
     dolar işaretiyle basılıyordu: /hisse/SKHY künyesinde "Piyasa Değeri
     1.233 T $", /hisse/TSM'de "61,6 T $" (Apple 4,55 T $ iken).
     `SymbolMeta` bu ayrımı zaten yapıyor (USD dışında null); yedeğin de
     aynı kuralı tanıması gerekiyordu. Bilinmiyorsa tire basılır — uydurma
     bir dolar değerinden iyidir. */
  // Meta zaten normalize. Yalnız ham profil aynı birim denetiminden
  // bir kez geçer. USD etiketi tek başına adedin kanıtı olamaz.
  const input = !result.stale ? usdMarketCapInputs(profile) : null;
  const price = quoteForCap.ok && !quoteForCap.stale && isSessionTrade(quoteForCap.data.tradedAt, status)
    ? quoteForCap.data.price : null;
  const liveCapValue = liveMarketCap(meta[symbol], price);
  const marketCap = liveCapValue ?? liveMarketCap(input, price);
  /* DİZİNDEKİ SIRA (24 Eylül). Piyasa değeri kartta tek başına bir sayıydı
     ve sağ yarısı boştu: "4,97 T $" büyük mü, küçük mü, okuyucu kendi
     bilgisiyle tamamlamak zorundaydı. Sıra ve en büyük şirkete oranı o
     sayıyı ölçeğe oturtuyor. Bu şirketin değeri CANLI (yukarıda), ötekiler
     sembol tablosunun önbellek fiyatından — en fazla birkaç dakika geride;
     sıra o farktan ancak sınırdaki iki şirket arasında oynayabilir. Şirket
     dizinde yoksa (ikinci sınıf pay, dolar dışı ADR) blok basılmıyor. */
  const listed = primaryOnly(directory).filter(
    (row) => row.marketCap !== null && row.marketCap > 0,
  );
  /* SIRA BİR ENDEKSTE (28 Eylül). "Dizindeki Sırası · 998 Şirket İçinde"
     okuyucunun tanıdığı bir liste değildi — sitenin kendi takip dizini.
     Şirket S&P 500'deyse sıra S&P 500 içinde, değilse Nasdaq 100 içinde,
     ikisinde de değilse takip edilen şirketler içinde; etiket hangisi
     olduğunu adıyla söylüyor. Sıra yine piyasa değerine göre. */
  const rankPool = SPX_MEMBERS.some((m) => m.symbol === symbol)
    ? { name: "S&P 500", symbols: new Set(SPX_MEMBERS.map((m) => m.symbol)) }
    : NDX_MEMBERS.some((m) => m.symbol === symbol)
      ? { name: "Nasdaq 100", symbols: new Set(NDX_MEMBERS.map((m) => m.symbol)) }
      : null;
  const pool = rankPool ? listed.filter((row) => rankPool.symbols.has(row.symbol)) : listed;
  /* SIRA TEK KULVARDA (1 Ocak 2027, sahibinin sözü: "çok karışık duruyor").
     30 Eylül'ün sütun merdiveni, kopuk ekseni ve "105 Kat Büyütülmüş"
     merceği okurdan iki ölçeği çözmesini istiyordu; telefonda altı logo ile
     yedi çubuğun hangisi bu şirket, seçilmiyordu. Sorunun kendisi tek:
     "kaçıncı, yanında kim var?" Şimdi bir kulvar (solda son sıra, sağda 1.),
     üstünde şirketin logosu, altında bir üst ve bir alt komşu farklarıyla. */
  const logoOf = new Map(listed.map((row) => [row.symbol, row.logoUrl] as const));
  const standing = (() => {
    if (marketCap === null || !pool.some((row) => row.symbol === symbol)) return null;
    const ranked = [...pool.filter((row) => row.symbol !== symbol), { symbol, marketCap }].sort(
      (a, b) => (b.marketCap as number) - (a.marketCap as number),
    );
    /* Eşit değerli şirketler varsa sıra kesin büyükler + 1; komşular
       dizideki gerçek yerden. */
    const rank = 1 + ranked.filter((row) => (row.marketCap as number) > marketCap).length;
    const index = ranked.findIndex((row) => row.symbol === symbol);
    const neighbour = (at: number, dir: "above" | "below") => {
      const row = ranked[at];
      if (!row) return null;
      return { dir, rank: at + 1, symbol: row.symbol, logoUrl: logoOf.get(row.symbol) ?? null, gap: Math.abs((row.marketCap as number) - marketCap) };
    };
    return {
      rank,
      total: ranked.length,
      neighbours: [neighbour(index - 1, "above"), neighbour(index + 1, "below")].filter((row) => row !== null),
    };
  })();
  const about = await describeSymbol(symbol, locale);
  const websiteHref = safeExternalUrl(profile.weburl);

  /* Ülke adı — kod tanınmazsa `of()` girdiyi aynen geri veriyor, o durumda
     "US" gibi ham bir kod basmak yerine satırı hiç açmıyoruz. */
  const ulkeAdi = (() => {
    const kod = profile.country?.trim();
    if (!kod || kod.length !== 2) return null;
    try {
      const ad = new Intl.DisplayNames([locale === "tr" ? "tr" : "en"], {
        type: "region",
        style: "short",
      }).of(kod.toUpperCase());
      return ad && ad !== kod.toUpperCase() ? ad : null;
    } catch {
      return null;
    }
  })();

  /* KÜNYE SATIRLARI. SEKTÖR YOK: kimlikte, adın altında yazılı. Değeri
     olmayan satır basılmaz ("–" duvarı yok). Alt sektör, sonraki bilanço ve
     endeksle birlikte TEK listede (`CompanyFacts`; 1 Ocak 2027: aynı kartta
     düz künye + üç karo + logo bandı üç ayrı dildi). Ülke kısa adıyla
     ("ABD"): uzun ad yarım sütunda iki satıra kırılıyordu. */
  const exchange = exchangeLabel(profile.exchange, locale);
  const rows: CompanyFactRow[] = [
    ...(exchange ? [{ label: t.stock.exchange, value: exchange }] : []),
    ...(ulkeAdi ? [{ label: t.stock.country, value: ulkeAdi }] : []),
    ...(profile.ipoDate
      ? [{ label: t.stock.ipoDate, value: <span className="numeral">{formatEtDateMedium(profile.ipoDate, locale)}</span> }]
      : []),
    /* Adres sağlayıcıdan geliyor; şeması süzülmeden href'e konmaz. YALNIZCA
       ALAN ADI (30 Eylül): yol bir kimlik bilgisi değil, bağlantı yine tam
       adrese gidiyor. */
    ...(websiteHref
      ? [{
          label: t.stock.website,
          value: (
            <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="tap-44 text-primary hover:text-primary-hover">
              {new URL(websiteHref).hostname.replace(/^www\./, "")}
            </a>
          ),
        }]
      : []),
  ];
  /* KÜNYE BAŞLIĞIN SAĞINDA. "Finnhub · 22 Eylül 21:52 Güncellendi" kartın
     dibinde tek başına bir satır tutuyordu; başlık satırının sağı ise
     boştu. Aynı damga orada, satır harcamadan. */
  return (
    <>
    <PanelHeader
      title={t.stock.profile}
      action={
        <DataStamp
          labels={t.data}
          source={result.source}
          at={result.fetchedAt}
          stale={result.stale}
          locale={locale}
          className={styles.headerStamp}
        />
      }
    />
    <div className={styles.profileBody} data-short={standing ? undefined : ""}>
      {/* KARTIN KAHRAMANI PİYASA DEĞERİ (24 Eylül; 1 Ocak 2027'de kapaktan
          kalktı, sayfada yalnız burada). Yanında sırası, altında kulvarı. */}
      {marketCap !== null && (
        <div className={company.cap}>
          <dl className={company.figures}>
            <div>
              <dt>{t.market.marketCap}</dt>
              <dd className="numeral"><RollingFigure value={formatMoneyCompact(marketCap, locale)} /></dd>
            </div>
            {standing && (
              <div>
                <dt>{(rankPool ? t.stockHero.rankIn.replace("{index}", rankPool.name) : t.stockHero.rankTracked)}</dt>
                <dd className="numeral">
                  <RollingFigure value={ordinal(standing.rank, locale)} delayMs={RANK_ROLL_DELAY_MS} />
                </dd>
              </div>
            )}
          </dl>
          {standing && standing.total > 1 && (
            <>
              <PlayOnView className={company.scale}>
                <div aria-hidden className={company.axis} style={{ "--p": 1 - (standing.rank - 1) / (standing.total - 1) } as React.CSSProperties}>
                  <i className={company.lane} />
                  <i className={company.fill} />
                  <span className={company.travel}>
                    <LogoTile symbol={symbol} logoUrl={meta[symbol]?.logoUrl ?? null} size="sm" className={company.pin} />
                  </span>
                </div>
                <p aria-hidden className={cn("numeral", company.ends)}>
                  <span>{ordinal(standing.total, locale)}</span>
                  <span>{ordinal(1, locale)}</span>
                </p>
              </PlayOnView>
              <ul className={company.neighbours}>
                {standing.neighbours.map((row) => (
                  <li key={row.symbol}>
                    <Link href={`/hisse/${row.symbol}`} prefetch={false} className="tap-44">
                      <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="sm" />
                      <span>
                        <b>{ordinal(row.rank, locale)} {row.symbol}</b>
                        <span className="numeral">
                          {(row.dir === "above" ? t.stockHero.gapAhead : t.stockHero.gapBehind).replace("{value}", formatMoneyCompact(row.gap, locale))}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {/* Şirket ne iş yapar — sektör satırından önce düz cümleyle anlatılır */}
      {/* KISA GİRİŞ, DEVAMI AÇILIR (19 Aralık 2026, mobil turu 3; brif: "Şirket
          Özeti ... kısa giriş, devamı açılır"). Telefonda dört-beş satırlık
          paragraf profil kartını uzatıyordu; ilk cümle görünür, kalanı yerinde
          açılır (`splitIntro`, saf ve testli). Tek cümlelik tanıtım bölünmez. */}
      {about && (() => {
        const intro = splitIntro(about);
        return intro.rest ? (
          <details className={cn(company.about, hero.aboutFold)}>
            <summary>
              <span>{intro.lead}</span>{" "}
              <span className={hero.aboutMore}>{t.stockHero.readMore}</span>
            </summary>
            <p>{intro.rest}</p>
          </details>
        ) : (
          <p className={company.about}>{about}</p>
        );
      })()}
      <CompanyFacts symbol={symbol} locale={locale} t={t} rows={rows} />
    </div>
    </>
  );
}
