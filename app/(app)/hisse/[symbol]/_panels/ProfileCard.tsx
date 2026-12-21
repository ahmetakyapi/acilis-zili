import { usdMarketCapInputs } from "@/lib/market-cap";
import { isSessionTrade } from "@/lib/market-hours";
import styles from "../stock.module.css";
import cover from "./cover.module.css";
import { exchangeLabel } from "@/components/stock/exchange-label";
import { DataError, DataStamp, LogoTile, PanelHeader } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import { getStatus, getCompanies, getSymbolNames, liveMarketCap } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getCompanyProfile, getDisplayQuote } from "@/lib/providers";
import { NDX_MEMBERS, SPX_MEMBERS, primaryOnly } from "@/db/seed/indices";
import { getKeyMetrics } from "@/lib/providers/finnhub";
import { describeSymbol } from "@/db/seed/descriptions";
import { cn, formatMoneyCompact, formatEtDateMedium, formatPercentPlain, NO_VALUE, safeExternalUrl } from "@/lib/utils";
import { week52Band } from "./shared";
import { Week52Band } from "./Week52Band";
import { splitIntro } from "@/components/stock/stock-lines";
import hero from "./hero.module.css";
import { CompanyFacts } from "./StockSummary";
import { isTechnicalSymbol } from "@/lib/technical";

/* MERDİVEN YEDİ SÜTUN (29 Kasım 2026, Görsel Tur 7; sahibinin sözü: "burayı
   da bir tık daha iyileştirebiliriz"). On iki sütun + altında on iki logo
   vardı: 1440'ta logo 22 piksele, 390'da ~18'e iniyor ve sıra "kalabalık bir
   logo bandı" gibi okunuyordu. Merdiven (30 Eylül kararı) duruyor; pencere
   yediye indi: kopuk pencerede en büyük iki sıra + şirketin iki yanındaki
   ikişer komşu (2 + 5), tek parçada ilk yedi. Kazanılan genişlik logoya
   gitti (cover.module.css → "LOGOLU SIRA"). */
/** Merdivenin sütun sayısı; kopuk pencerede de aynı (2 + 5). */
const LADDER_SIZE = 7;
/** Kopuk pencerede baştan gösterilen sıra sayısı. */
const LADDER_HEAD = 2;
/** Kopuk pencerede şirketin iki yanındaki komşu sayısı. */
const LADDER_SIDE = 2;
/** Tek parça pencerede şirketten sonra en az bu kadar komşu görünsün. */
const LADDER_TAIL = 2;
/** Sıfıra yakın bir sütun yine de çizgi olarak görünsün (yüzde). */
const LADDER_MIN_SHARE = 3;
/** Yakın plan en az bu kadar büyütüyorsa açılır. */
const LENS_MIN_ZOOM = 3;
/** Mercekteki en uzun sütun kabın bu oranı; üstte ×N etiketine yer kalıyor. */
const LENS_HEADROOM = 0.72;
/** Endeks payı küçük şirkette de okunur kalsın (0,04 → iki basamak). */
const SHARE_DIGITS_SMALL = 2;
const SHARE_DIGITS_LARGE = 1;
const SHARE_SMALL_BELOW = 1;
/** Sıra sayacı değerin ardından dönsün. */
const RANK_ROLL_DELAY_MS = 220;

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
  const [result, meta, quoteForCap, metricsForBand, directory] = await Promise.all([
    getCompanyProfile(symbol),
    getSymbolNames([symbol]),
    getDisplayQuote(symbol, status),
    /* 52 hafta bandı — Anahtar Metrikler ile aynı çağrı, `finnhubFetch`
       altı saat önbellekli: yeni tur yok. */
    getKeyMetrics(symbol),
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
          <CompanyFacts symbol={symbol} locale={locale} t={t} compact={isTechnicalSymbol(symbol)} />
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
  const band = week52Band(
    metricsForBand.ok ? metricsForBand.data : null,
    quoteForCap.ok ? quoteForCap.data.price : null,
    meta[symbol]?.currency ?? null,
  );
  // Meta zaten normalize. Yalnız ham profil aynı birim denetiminden
  // bir kez geçer. USD etiketi tek başına adedin kanıtı olamaz.
  const input = !result.stale ? usdMarketCapInputs(profile) : null;
  const price = quoteForCap.ok && !quoteForCap.stale && isSessionTrade(quoteForCap.data.tradedAt, status)
    ? quoteForCap.data.price : null;
  const liveCapValue = liveMarketCap(meta[symbol], price);
  const marketCap = liveCapValue ?? liveMarketCap(input, price);
  const shares = liveCapValue === null ? input?.shareOutstanding : meta[symbol]?.shareOutstanding;
  const liveCap = !!shares && price !== null && marketCap === shares * price;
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
  /* Merdivenin logoları (28 Kasım 2026) — aynı dizin satırından, yeni tur yok. */
  const logoOf = new Map(listed.map((row) => [row.symbol, row.logoUrl] as const));
  const rankInfo = (() => {
    if (marketCap === null || !pool.some((row) => row.symbol === symbol)) return null;
    const others = pool.filter((row) => row.symbol !== symbol);
    const rank = 1 + others.filter((row) => (row.marketCap as number) > marketCap).length;
    const leader = others.reduce<(typeof others)[number] | null>(
      (best, row) => (best === null || (row.marketCap as number) > (best.marketCap as number) ? row : best),
      null,
    );
    const leaderCap = leader ? Math.max(leader.marketCap as number, marketCap) : marketCap;
    /* MERDİVEN (30 Eylül, sahibinin isteği: "görsel olarak zirve"). Tek
       çubuk yalnızca en büyüğe oranı söylüyordu; sıranın NEREDE olduğu —
       önünde kimler var, arkasında kim — yine okunarak çıkıyordu. Merdiven
       aynı ölçeği sütunlara açıyor: ilk sıralar ve şirketin komşuları, boy
       en büyüğe oran (sıfırdan, yani uzunluk dürüst). Şirketten sonra en az
       LADDER_TAIL komşu sığıyorsa pencere tek parça (ilk LADDER_SIZE sıra);
       sığmıyorsa ilk LADDER_HEAD sıra, bir boşluk işareti ve şirketin iki
       yanındaki LADDER_SIDE komşu. Eşik önce LADDER_HEAD + LADDER_SIDE idi
       ve 9. sıradaki MU kopuk çiziliyordu — ilk on ikinin içindeki bir
       şirketi bölmenin anlamı yok. Sütun sayısı her durumda aynı, kart zıplamıyor. */
    const ranked = [...others, { symbol, marketCap }].sort(
      (a, b) => (b.marketCap as number) - (a.marketCap as number),
    );
    /* Eşit değerli şirketler varsa `rank` (kesin büyükler + 1) ile dizideki
       yer ayrışabilir; pencere dizideki gerçek yerden kuruluyor. */
    const selfIndex = ranked.findIndex((row) => row.symbol === symbol);
    const windowOf = (from: number, to: number) =>
      ranked.slice(Math.max(0, from), Math.min(ranked.length, to));
    const contiguous = selfIndex < LADDER_SIZE - LADDER_TAIL;
    const toBar = (row: (typeof ranked)[number], scale: number) => ({
      symbol: row.symbol,
      value: row.marketCap as number,
      share: (row.marketCap as number) / scale,
      self: row.symbol === symbol,
      logoUrl: logoOf.get(row.symbol) ?? (row.symbol === symbol ? (meta[symbol]?.logoUrl ?? null) : null),
    });
    /* YAKIN PLAN (1 Ekim). Kopuk pencerede komşular en büyüğe oranla
       çiziliyordu ve 43. sıradaki SNDK'da sekiz sütunun hepsi taban
       çizgisine yapışıktı (sahibinin ekran görüntüsü): "nerede duruyor"
       sorusunun cevabı tam da okunamayan kısımdaydı. Komşu kesimi artık
       KENDİ ölçeğinde, ayrı tonlu bir mercekte ve büyütme oranı üstünde
       yazılı (×N) — ölçek kırılması saklanmıyor, adıyla söyleniyor.
       Büyütme LENS_MIN_ZOOM'un altındaysa mercek açılmıyor: iki kat
       büyütme okumayı değiştirmiyor, yalnızca bir kural daha ekliyor. */
    const neighbours = contiguous
      ? []
      : windowOf(selfIndex - LADDER_SIDE, selfIndex + LADDER_SIDE + 1);
    const lensMax = Math.max(0, ...neighbours.map((row) => row.marketCap as number));
    const lensZoom = lensMax > 0 ? leaderCap / (lensMax / LENS_HEADROOM) : 1;
    const lens = !contiguous && lensZoom >= LENS_MIN_ZOOM ? lensZoom : null;
    const ladder = contiguous
      ? [windowOf(0, LADDER_SIZE).map((row) => toBar(row, leaderCap))]
      : [
          windowOf(0, LADDER_HEAD).map((row) => toBar(row, leaderCap)),
          neighbours.map((row) => toBar(row, lens ? leaderCap / lens : leaderCap)),
        ];
    /* KOMŞULAR (1 Ekim). Sıra tek başına "9." diyor; bir üstteki şirketle
       arada ne kadar değer olduğunu söylemiyordu — sıranın ne kadar
       sağlam olduğu tam o farkta. Bir üst ve bir alt, farklarıyla. */
    const neighbourAt = (index: number) => {
      const row = ranked[index];
      if (!row || index === selfIndex) return null;
      return { rank: index + 1, symbol: row.symbol, gap: Math.abs((row.marketCap as number) - marketCap) };
    };
    /* ENDEKS TOPLAMINDAKİ PAY — havuzun piyasa değerleri toplamına oran.
       Endeksin resmî ağırlığı DEĞİL (o serbest dolaşıma göre düzeltiliyor);
       etiket "toplamdaki pay" diyor, "ağırlık" demiyor. */
    const poolTotal = ranked.reduce((sum, row) => sum + (row.marketCap as number), 0);
    return {
      rank,
      total: pool.length,
      leader: rank === 1 ? null : leader,
      share: marketCap / leaderCap,
      ladder,
      lens,
      above: neighbourAt(selfIndex - 1),
      below: neighbourAt(selfIndex + 1),
      poolShare: poolTotal > 0 ? (marketCap / poolTotal) * 100 : null,
    };
  })();
  /* DİP VE ZİRVEDEN UZAKLIK (1 Ekim). "Bant İçinde %73" fiyatın yerini
     söylüyor ama iki ucun ne kadar uzakta olduğunu söylemiyordu; SNDK'da
     dip 94 $, fiyat 1.735 $ — yüzde bin yedi yüzlük bir yol, bant
     konumunda görünmüyor. Yüzdeler uca göre: dipten yükseliş dibe,
     zirveden düşüş zirveye oran (bir yatırımcının "zirveden %26 aşağıda"
     cümlesinin anlamı bu). Yalnızca ray çizildiğinde (dolar cinsinden
     fiyat banda aitse); ADR'de fiyat ile uçlar farklı para biriminde. */
  const bandPrice = quoteForCap.ok ? quoteForCap.data.price : null;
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
      }).of(kod.toUpperCase());
      return ad && ad !== kod.toUpperCase() ? ad : null;
    } catch {
      return null;
    }
  })();

  const rows: [string, React.ReactNode][] = [
    /* SEKTÖR SATIRI YOK — kimlik künyesinde, bu kartın hemen SOLUNDA duruyor.
       İkisi AYNI tercih zincirinden besleniyor (GICS varsa o, yoksa
       sağlayıcının serbest metinli alanı; StockHeader'daki `kunyeSektor`
       yorumu da bunu yazıyor), yani üretilen dize garantili aynı. Kimlik
       grafiğin içine girmeden önce başlık sayfanın en üstünde ayrı bir
       satırdı ve tekrar göze batmıyordu; şimdi iki panel yan yana ve aynı
       cümle iki kez okunuyor. Değeri boşsa ikisi de boş — "Sektör: —"
       basmanın da bir faydası olmuyordu.
       ALT SEKTÖR KALIYOR: daha dar bir sınıflandırma ve künyede yok. */
    /* ALT SEKTÖR DE KALKTI (30 Eylül). Şirket Özeti bu kartın hemen
       altında, tam genişlikte duruyor ve sektörü, alt sektörü, sonraki
       bilançoyu zaten taşıyor; profil aynı üç bilgiyi ikinci kez basıyordu
       (sahibinin ekran görüntüsü: iki panelde "Yarı İletkenler", iki
       panelde "30 Eylül"). Profil artık yalnızca özette OLMAYANI taşıyor:
       ülke, borsa, halka arz, web sitesi.
       21 Aralık 2026: Şirket Özeti paneli kalktı, künyesi bu kartın İÇİNDE
       (`CompanyFacts`, düz künyenin altında); kural aynı — aynı bilgi tek yerde. */
    /* ÜLKE — sağlayıcı ISO-2 kodu veriyor ("US", "TW", "NL") ve çeviri
       `Intl.DisplayNames` ile yapılıyor: yeni bir ülke sözlüğü kurmaya gerek
       yok, kural tarayıcının ve Node'un kendisinde. Satır ADR'lerde asıl
       işini görüyor — TSM "Tayvan", ASML "Hollanda" — ve o sembollerde
       zaten para birimi notu duran kartın hemen yanında duruyor.
       Kod tanınmazsa `of()` girdiyi aynen döndürüyor; o zaman ham kod
       basmak yerine satır hiç yazılmıyor. */
    ...(ulkeAdi ? ([[t.stock.country, ulkeAdi]] as [string, React.ReactNode][]) : []),
    [t.stock.exchange, exchangeLabel(profile.exchange, locale) ?? NO_VALUE],
    /* DEĞER YOKSA SATIR DA YOK. Koruma bilinçli (dolar dışı para biriminde
       null döner, gerekçe yukarıda) ama sonucu hep "—" olan bir satır yer
       kaplayıp hiçbir şey söylemiyordu — üstelik tam da ADR'lerde, kartın
       en havadar olduğu yerde. Boş satır sildikçe kalanlar gerçek bilgi
       taşıyor; aynı desen `ulkeAdi` ve alt sektörde de var. */
    /* Piyasa değeri artık listenin üstündeki büyük okumada; aynı kaynağı
       iki defa basmamak için bu satır oraya taşındı. */
    [
      t.stock.ipoDate,
      profile.ipoDate ? (
        <span className="numeral">
          {formatEtDateMedium(profile.ipoDate, locale)}
        </span>
      ) : (
        NO_VALUE
      ),
    ],
    /* SIRADAKİ BİLANÇO BİR SATIR, BİR KART DEĞİL. Yaklaşan bilanço kartı
       ilk ekrandan Bilançolar bölümüne taşınmıştı (ilk ekranın boyunu
       uzatıyordu); ama tarihin kendisi şirket künyesinin bir satırı ve
       profil kartının altında boşluk bırakan yere tam oturuyor. Satır
       bölüme bağlanıyor — ayrıntı orada. Tarih yoksa satır da yok. */
    /* SIRADAKİ BİLANÇO SATIRI DA KALKTI (30 Eylül) — aynı gerekçe: Şirket
       Özeti'nde tarih ve pencere duruyor, bölüme bağlantı da artık orada
       (StockSummary). */
  ];
  /* SATIRIN İKONU (26 Eylül) ve KÜNYE KAROLARI (30 Eylül) KALKTI (28 Kasım
     2026, görsel tur 3). Karolar ikonlu dört kutuydu, sonra kenarlıklı bir
     levha: grafik panelinin yanındaki kartın içinde ikinci bir kart
     (sahibinin sözü: "bazı ekranlarda çok bilgi yoğunluğu var… minimal
     estetik dokunuşlar"). Künye artık DÜZ meta satırı: soluk etiket, güçlü
     değer, aynı satırda yan yana; sığmayan alt satıra sarar. Kutu, ikon,
     iç kenarlık yok — üstteki kıl çizgi bloğu açıklamadan ayırıyor.
     Ölçüm cover.module.css → "DÜZ KÜNYE". */
  const fact = (label: string, value: React.ReactNode, key = label) => (
    <div key={key} className={cover.metaItem}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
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
    <div className={styles.profileBody}>
      {/* TEK BÜYÜK OKUMA: PİYASA DEĞERİ (24 Eylül). Kartın tepesinde "Son
          Fiyat", yüzdesi ve kotasyon damgası duruyordu — solundaki başlığın
          birebir kopyası, aynı panelin 400 piksel yanında. Kopyası gitti;
          kalan tek sayı başlığın söylemediği şey. Künye onun neyle
          hesaplandığını söylüyor (lib/data.ts → liveMarketCap). Arka
          plandaki sembol filigranı ve yörünge halkaları da gitti: derinlik
          tonla kuruluyor, süsle değil (tema § 1). */}
      {/* ÜST BANT YENİDEN (30 Eylül, sahibinin isteği: "daha okunabilir,
          daha premium, çok karmaşık"). Sıra sağ sütunda dar bir bloğun
          içindeydi: "9." yanında iki satıra kırılan bir künye, altında
          neyi ölçtüğü yazmayan 180 piksellik bir çubuk ve onun altında
          bir cümle daha. Şimdi iki büyük sayı yan yana (değer | sıra), her
          birinin tek satır künyesi var; ÖLÇEK ikisinin altında tam
          genişlikte: çubuğun tamamı endeksin en büyüğü, dolu kısım bu
          şirket. Solda şirketin sembolü, sağda en büyük şirket — çubuk
          ne ölçtüğünü iki ucunda kendisi söylüyor. */}
      {marketCap !== null && (
        <div className={styles.capHero}>
          <dl className={styles.capFigures} data-has-rank={rankInfo !== null || undefined}>
            <div>
              <dt>{t.market.marketCap}</dt>
              <dd className={cn("numeral", styles.capBig)}>
                {/* KİLOMETRE SAYACI (30 Eylül). `display-ink` burada KULLANILAMIYOR:
                    şeritler `transform` taşıyor ve degrade maskesinin dışına
                    düşüp görünmez oluyor (globals.css → TUZAK). Dönen sayı
                    duran degradeden daha çok şey söylüyor. */}
                <RollingFigure value={formatMoneyCompact(marketCap, locale)} />
              </dd>
              {liveCap && <dd className={styles.capNote}>{t.stock.capLiveNote}</dd>}
              {rankInfo?.poolShare != null && (
                <dd className={cn("numeral", styles.capNote, styles.capShare)}>
                  {/* Yüzde önündeki kelimeye bölünmez boşlukla bağlı: dar
                      sütunda "%1,7" tek başına alt satıra düşüyordu (390'da
                      ölçüldü). EN kalıbında yüzde başta, bağ "of"a. */}
                  {(rankPool
                    ? t.stock.capIndexShare.replace("{index}", rankPool.name)
                    : t.stock.capTrackedShare
                  )
                    .replace(" {value}", "\u00a0{value}")
                    .replace("{value} ", "{value}\u00a0")
                    .replace(
                    "{value}",
                    formatPercentPlain(
                      rankInfo.poolShare,
                      locale,
                      rankInfo.poolShare < SHARE_SMALL_BELOW ? SHARE_DIGITS_SMALL : SHARE_DIGITS_LARGE,
                    ),
                  )}
                </dd>
              )}
            </div>
            {rankInfo && (
              <div className={styles.capRankCell}>
                <dt>{t.stock.capRank}</dt>
                <dd className={cn("numeral", styles.capBig)}>
                  <RollingFigure value={`${rankInfo.rank.toLocaleString(locale)}.`} delayMs={RANK_ROLL_DELAY_MS} />
                </dd>
                <dd className={cn("numeral", styles.capNote)}>
                  {(rankPool ? t.stock.capRankOfIndex.replace("{index}", rankPool.name) : t.stock.capRankOf).replace(
                    "{n}",
                    rankInfo.total.toLocaleString(locale),
                  )}
                </dd>
              </div>
            )}
          </dl>
          {rankInfo && (
            <div className={styles.capScale}>
              {/* Ölçek: en büyük şirkete oran — bir büyüklük, yargı değil
                  (CLAUDE.md "Karşılaştırılan her büyüklük bir de ÇİZGİ").
                  Sayılar iki uçta metin olarak yazılı; çubuk yalnızca çizim. */}
              {/* Tek çubuk merdivene açıldı (gerekçe `rankInfo` içinde).
                  Sayılar metinde; sütunlar yalnızca çizim, fareyle üzerine
                  gelen için `title` adı ve değeri söylüyor. */}
              <span aria-hidden className={styles.capLadder}>
                {rankInfo.ladder.map((segment, si) => (
                  <span
                    key={si}
                    className={styles.capLadderRun}
                    data-gap={si > 0 || undefined}
                    data-lens={si > 0 && rankInfo.lens ? t.stock.capLens.replace("{n}", Math.round(rankInfo.lens).toLocaleString(locale)) : undefined}
                    data-motion-stagger
                  >
                    {segment.map((bar, bi) => (
                      <i
                        key={bar.symbol}
                        data-self={bar.self || undefined}
                        data-motion-draw="bar"
                        title={`${bar.symbol} · ${formatMoneyCompact(bar.value, locale)}`}
                        style={
                          {
                            height: `${Math.max(LADDER_MIN_SHARE, Math.min(100, bar.share * 100)).toFixed(1)}%`,
                            "--i": si * LADDER_HEAD + bi,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </span>
                ))}
              </span>
              {/* SEMBOLLER SÜTUNLARIN ALTINDA — aynı esnek ölçüyle hizalı ikinci bir
                  sıra. Dar kapta (telefon) sembol sütuna sığmıyor; orada
                  gizleniyor ve alttaki künye (şirket · en büyük) okumayı
                  taşıyor. */}
              {/* LOGOLU SIRA (28 Kasım 2026, görsel tur 3 — sahibinin sözü:
                  "logolar gözükmeye devam etsin"). Sütunların altındaki
                  semboller 12 pikselde sığmadığı için BİR ATLAYARAK
                  yazılıyordu (10 Kasım): on iki sütunun altısı adsızdı ve
                  telefonda sıra tümden gizliydi. Merdiven (30 Eylül kararı,
                  "görsel olarak zirve") aynen; her sütunun altında artık o
                  şirketin LOGOSU — 22 piksel, sütun daralırsa sütun kadar.
                  On ikisi de görünür, telefonda da. Ad ve değer sütunun
                  `title`ında; çizim `aria-hidden`, sıra metinde. */}
              <span aria-hidden className={cn(styles.capLadderNames, cover.ladderLogos)}>
                {rankInfo.ladder.map((segment, si) => (
                  <span key={si} className={styles.capLadderRun} data-gap={si > 0 || undefined} data-lens-names={si > 0 && rankInfo.lens ? true : undefined}>
                    {segment.map((bar) => (
                      <b key={bar.symbol} data-self={bar.self || undefined} title={bar.symbol}>
                        <LogoTile symbol={bar.symbol} logoUrl={bar.logoUrl} size="md" className={cover.ladderLogo} />
                      </b>
                    ))}
                  </span>
                ))}
              </span>
              {/* ZİRVEDEKİ ŞİRKETTE UÇ KÜNYESİ YOK (29 Kasım 2026, Görsel Tur 7).
                  Sıra "1." büyük puntoyla, altında "S&P 500'deki 499 Şirket
                  İçinde" yazılıyken merdivenin altında bir kez daha "S&P
                  500'ün En Büyüğü" basılıyordu: aynı bilgi iki satırda. Lider
                  başkaysa künye yeni bir şey söylüyor (kim, ne kadar) ve kalıyor. */}
              {rankInfo.leader && (
                <span className={styles.capEnds}>
                  <span className={cn("numeral", styles.capSelf)}>{symbol}</span>
                  <span className="numeral">
                    {t.stock.capLeader
                      .replace("{symbol}", rankInfo.leader.symbol)
                      .replace("{value}", formatMoneyCompact(rankInfo.leader.marketCap, locale))}
                  </span>
                </span>
              )}
              {(rankInfo.above || rankInfo.below) && (
                <span className={styles.capNeighbours}>
                  {rankInfo.above && (
                    <span className="numeral" data-dir="above">
                      {t.stock.capAbove
                        .replace("{rank}", rankInfo.above.rank.toLocaleString(locale))
                        .replace("{symbol}", rankInfo.above.symbol)
                        .replace("{value}", formatMoneyCompact(rankInfo.above.gap, locale))}
                    </span>
                  )}
                  {rankInfo.below && (
                    <span className="numeral" data-dir="below">
                      {t.stock.capBelow
                        .replace("{rank}", rankInfo.below.rank.toLocaleString(locale))
                        .replace("{symbol}", rankInfo.below.symbol)
                        .replace("{value}", formatMoneyCompact(rankInfo.below.gap, locale))}
                    </span>
                  )}
                </span>
              )}
            </div>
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
          <details className={cn(styles.about, hero.aboutFold)}>
            <summary>
              <span>{intro.lead}</span>{" "}
              <span className={hero.aboutMore}>{t.stockHero.readMore}</span>
            </summary>
            <p>{intro.rest}</p>
          </details>
        ) : (
          <p className={styles.about}>{about}</p>
        );
      })()}
      {/* Satırlar artan yere yayılır: kart grafiğin boyuna gerildiğinde
          altta ölü boşluk yerine nefes alan bir liste kalıyor. İçerik
          kartı zaten dolduruyorsa `justify-between`in etkisi olmuyor. */}
      {/* `justify-between` KALKTI — artan yer ARALIKLARA gidiyordu.
          CLAUDE.md "Düzen" bölümü bunu açıkça yasaklıyor: aralık kendi
          ölçüsü olmaktan çıkıp komşu kolonun boyuna bağlanıyor. Burada tam
          o oluyordu: kart grafik panelinin boyuna geriliyor ve 37 piksellik
          satırların ARASI 54 piksele açılıyordu. Kimlik grafiğin içine
          girince panel doksan piksel uzadı ve kusur gözle görülür hâle
          geldi — sebebi birleştirme değil, birleştirmenin ortaya çıkardığı
          bu satırdı.
          Artan yer artık satırların İÇİNE gidiyor (`flex-1`), ayıraçlar eşit
          aralıkta kalıyor; emsali aynı sayfadaki Anahtar Metrikler kartı. */}
      {/* KÜNYE IZGARASI (28 Eylül). Satırlar tam genişlikte etiket-değer
          listesiydi: altı satır × 42 piksel, her birinin solunda ikon
          karosu, arasında kıl çizgi — bir form gibi okunuyordu ve kolonun
          yarısı iki uç arasındaki boşluktu. Künye artık iki sütunlu bir
          ızgara: etiket küçük ve üstte, değer altında ve güçlü. Aynı bilgi
          üç satıra iniyor (tek sayıda kalırsa sonuncusu iki sütunu kaplıyor,
          boş hücre yok); ikonlar etiketin önünde, karo değil. Satır
          sırası ve koşulları aynı. */}
      <dl className={cover.metaList}>
        {rows.map(([label, value]) => fact(label, value))}
        {/* Adres sağlayıcıdan geliyor; şeması süzülmeden href'e konmaz. */}
        {websiteHref &&
          fact(
            t.stock.website,
            <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="tap-44 text-primary hover:text-primary-hover">
              {/* KIRPILMIYOR, SARIYOR: ızgaranın yarım hücresinde
                  "coca-colacompany.com" üç nokta ile kesiliyordu
                  (1440'ta ölçüldü); adres bölünmeden okunmalı. Sondaki
                  eğik çizgi de gidiyor: "nvidia.com/" bir yolun başı
                  gibi okunuyordu. */}
              {/* YALNIZCA ALAN ADI (30 Eylül). ASTS'nin adresi
                  "ast-science.com/spacemobile" künye levhasının yarım
                  hücresinde üç satıra kırılıyordu; yol bir kimlik bilgisi
                  değil. Bağlantı yine tam adrese gidiyor. */}
              {new URL(websiteHref).hostname.replace(/^www\./, "")}
            </a>,
          )}
      </dl>
      {/* ŞİRKET KÜNYESİ KARTIN İÇİNDE (21 Aralık 2026; gerekçe StockSummary.tsx →
          `CompanyFacts`). Kartın alt yarısı boş kalıyordu (ALAB, 1440, sahibinin
          ekran görüntüsü) ve tam genişlikteki Şirket Özeti paneli 1900 piksellik
          şeritte üç seyrek sütundu. Sıra satırı endeksi zaten adıyla söylüyorsa
          o endeks çiplerden düşer (`namedIndex`). Teknik kartlı sembolde sağ
          kolon zaten uzun; blok sıkı kalır (`compact`). */}
      <CompanyFacts
        symbol={symbol}
        locale={locale}
        t={t}
        namedIndex={rankInfo && rankPool ? rankPool.name : null}
        compact={isTechnicalSymbol(symbol)}
      />
      {/* 52 HAFTA BANDI PROFİLİN SONUNDA (24 Eylül). Anahtar Metrikler'de
          ayrı bir bloktu; profil kartı ise grafiğin yanında içeriğinden
          erken bitiyordu (1440'ta AAPL 141, ASTS 251, TSM 295 piksel
          kuyruk). Band şirketin künyesi kadar kalıcı bir okuma: fiyatın
          yılın neresinde durduğu. Uçlar metin olarak yazılı; ray yalnızca
          çizim (`aria-hidden`). ADR'de uçlar ana borsanın parasında ve ray
          yok (`week52Band`). */}
      {/* BANT OKUNUR KILINDI (28 Eylül). Uçlar tek bir "93,54 $ – 2.354,39 $"
          dizesi olarak başlığın sağındaydı, konum yüzdesi etiketin yanında
          soluk bir ekti; ray ise altta sayısız bir çizgi. Şimdi konum
          başlıkta bir rozet, uçlar rayın İKİ UCUNUN ALTINDA kendi adlarıyla
          (en düşük solda, en yüksek sağda): göz sayıyı çizginin ucunda
          buluyor. Ray yine yalnızca çizim, her sayı metinde. ADR'de ray
          yok; uçlar aynı satırda metin olarak kalıyor. */}
      {/* Geniş ekranda (≥1100) bant grafiğin başlığında, fiyatın yanında
          (Week52Band.tsx); burada yalnız dar ekranda görünür. */}
      {band && (
        <Week52Band
          band={band}
          price={bandPrice}
          locale={locale}
          t={t}
          className={cn(styles.profileBand, styles.profileBandNarrow)}
        />
      )}
    </div>
    </>
  );
}
