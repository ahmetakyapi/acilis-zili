import { getPortfolioPositions } from "@/lib/portfolio-data";
import { getKeyMetrics } from "@/lib/stock-metrics";
import { adsUnit } from "@/lib/company-card";
import { usdMarketCapInputs } from "@/lib/market-cap";
import { LogoImage } from "@/components/ui/LogoImage";
import { logoSrc } from "@/lib/logos";
import { MorphTarget } from "@/components/motion/Morph";
import Image from "next/image";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { ArrowLeft, Heart, ChartLineUp, BellSimpleRinging, Briefcase } from "@phosphor-icons/react/dist/ssr";
import { PageShare } from "@/components/article/PageShare";
import { preloadClaudeEntry } from "@/components/stock/ClaudeEntryChip";
import styles from "../stock.module.css";
import { FavoriteToggle } from "@/components/stock/FavoriteToggle";
import { PriceAlertButton } from "@/components/alerts/PriceAlertButton";
import { getUserPercentAlerts, type PercentAlert } from "@/lib/percent-alerts";
import { getUserAlerts } from "@/lib/price-alerts";
import { pushConfigured } from "@/lib/push";
import { settleAlerts } from "@/lib/alert-settle";
import { HeaderReadout } from "@/components/stock/ChartReadingContext";
import { ChangePill, DataStamp, Skeleton, TimingChip } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import { watchlistItems, watchlists } from "@/lib/schema";
import { getStatus, getSymbolNames, liveMarketCap } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getCompanyProfile, getDisplayQuote } from "@/lib/providers";
import { week52Band } from "./shared";
import { Week52Band } from "./Week52Band";
import { companySector } from "@/lib/company-sector";
import { fundMetaOf } from "@/db/seed/symbols";
import { datedPrice, feedNotice } from "@/components/stock/quote-session";
import { isSessionTrade, quoteBasis } from "@/lib/market-hours";
import { sessionQuote } from "@/lib/technical";
import { lastTradeOf } from "@/lib/last-trade";
import { AfterHoursLine } from "@/components/stock/AfterHoursLine";
import { cn, formatMoneyCompact, formatPrice, sharePriceDigits } from "@/lib/utils";
import { completedDailyBars } from "@/lib/stock-insights";
import { weekMoveFromBars } from "@/components/stock/week-move";
import { heroStatusLine } from "@/components/stock/stock-lines";
import hero from "./hero.module.css";

export function StockBreadcrumb({ symbol, t, children }: { symbol: string; t: Dictionary; children?: React.ReactNode }) {
  return (
    <div className={styles.breadcrumb}>
      {/* `tap-44`: bağlantı 18 piksel yüksekliğinde ve telefonda parmak ~44
          piksellik bir alana basıyor — künyedeki öteki geri bağlantıları
          (rehber, mercek) bu sınıfı zaten taşıyor, hisse sayfası atlanmıştı.
          Genişletme yalnızca DİKEY ve 13'er piksel; ölçüldü, en yakın
          dokunulabilir komşu yukarıda 34, aşağıda 40 piksel uzakta, yani
          `globals.css`teki "saran listede komşunun hedefini kapar" istisnası
          burada geçerli değil. */}
      <Link href="/sirketler" className={cn("tap-44", styles.backLink)}>
        <ArrowLeft size={15} weight="bold" />
        {t.nav.companies}
      </Link>
      <span aria-hidden className={styles.breadcrumbSlash}>/</span>
      <span className="numeral text-xs font-semibold text-strong">{symbol}</span>
      {children ?? <span className={styles.pageLabel}>{t.stock.experienceEyebrow}</span>}
    </div>
  );
}

/** Yapışkan menünün kimliği: logo, sembol, fiyat ve yüzde. */
export async function NavLead({ symbol, locale }: { symbol: string; locale: Locale }) {
  const status = await getStatus();
  const [quote, meta] = await Promise.all([getDisplayQuote(symbol, status), getSymbolNames([symbol])]);
  const logo = meta[symbol]?.logoUrl;
  return (
    <span className={styles.navLead}>
      {logo && (
        <span className={styles.navLeadLogo}>
          <Image src={logo} alt="" width={22} height={22} />
        </span>
      )}
      <span className={cn("numeral", styles.navLeadSymbol)}>{symbol}</span>
      {quote.ok && (
        <>
          <span className="numeral text-[14px] font-semibold text-strong">
            {formatPrice(quote.data.price, locale, { currency: true, digits: sharePriceDigits(quote.data.price) })}
          </span>
          {!quote.stale && !status.overnightOpen && isSessionTrade(quote.data.tradedAt, status) && (
            <ChangePill changePct={quote.data.changePct} locale={locale} size="sm" className={styles.navLeadPill} />
          )}
        </>
      )}
    </span>
  );
}

/* ==========================================================================
   Başlık: fiyat + favori yıldızı
   ========================================================================== */

async function isOnWatchlist(userId: string, symbol: string): Promise<boolean> {
  try {
    const rows = await db
      .select({ id: watchlistItems.id })
      .from(watchlistItems)
      .innerJoin(watchlists, eq(watchlistItems.watchlistId, watchlists.id))
      .where(and(eq(watchlists.userId, userId), eq(watchlistItems.symbol, symbol)))
      .limit(1);
    return rows.length > 0;
  } catch {
    // veri yoksa yıldız pasif kalır
    return false;
  }
}

export async function StockHeader({
  symbol,
  locale,
  t,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  /* Künye şeridindeki Claude çipinin sorguları kotasyonla aynı anda
     (gerekçe ClaudeEntryChip.tsx → `preloadClaudeEntry`). */
  preloadClaudeEntry(symbol);
  const status = await getStatus();
  /* ÜYE OKUMALARI OTURUMA BAĞLI, KOTASYONA DEĞİL (20 Ekim). Favori ve
     alarm sorguları sağlayıcı turunun BİTMESİNİ bekliyordu, sonra kendi
     aralarında da sıralı koşuyordu: giriş yapmış okuyucu, sitenin asıl
     kitlesi, fiyatı anonimden iki Neon turu sonra görüyordu. Üçü yalnız
     kullanıcı kimliğini istiyor; oturum çözülür çözülmez sağlayıcı
     çağrılarıyla birlikte başlıyorlar. Kotasyonu isteyen tek adım
     (`settleAlerts`) aşağıda kalıyor. Üçü de hatayı kendisi yutuyor. */
  const sessionP = auth();
  const memberP = sessionP.then((current) => {
    const userId = current?.user?.id;
    return userId
      ? Promise.all([isOnWatchlist(userId, symbol), getUserAlerts(userId), getUserPercentAlerts(userId), getPortfolioPositions(userId)])
      : null;
  });
  /* HAFTALIK DEĞİŞİM (19 Aralık 2026, sahibinin isteği: "haftalık değişimi
     de gösterebiliriz"). Son beş TAMAMLANMIŞ seansın kapanıştan kapanışa
     değişimi — Son 5 Seans panelinin hesabıyla aynı (`weekMoveFromBars`,
     aynı istek-içi bar çağrıları; yeni sağlayıcı turu yok). Bar yoksa ya da
     bayatsa satır basılmaz: yüzde seansını kanıtlamalı. */
  const weekP = Promise.all([completedDailyBars(symbol), completedDailyBars("SPY")])
    .then(([bars, spy]) => weekMoveFromBars(symbol, bars, spy))
    .catch(() => null);
  const [quoteResult, profileResult, session, metricsForBand, names, member, week] = await Promise.all([
    getDisplayQuote(symbol, status),
    getCompanyProfile(symbol),
    sessionP,
    /* 52 hafta bandı — profil kartıyla AYNI çağrılar (altı saat ve istek
       içi önbellekli), yeni tur yok; gerekçe Week52Band.tsx. */
    getKeyMetrics(symbol),
    getSymbolNames([symbol]),
    memberP,
    weekP,
  ]);
  const band = week52Band(
    metricsForBand.ok ? metricsForBand.data : null,
    quoteResult.ok ? quoteResult.data.price : null,
  );

  const positions = member?.[3];
  const held = positions?.ok ? positions.positions.reduce((sum, row) => (row.symbol === symbol ? sum + row.quantity : sum), 0) : 0;
  const heldLabel = t.stock.inPortfolio.replace(
    "{n}",
    new Intl.NumberFormat(locale === "en" ? "en-US" : "tr-TR", { maximumFractionDigits: 4 }).format(held),
  );

  const profile = profileResult.ok ? profileResult.data : null;
  /* Künyedeki sektör, profil panelindekiyle ve /teknik-analiz dağılım balonuyla
     AYNI tercih sırasından geliyor (`companySector`): GICS varsa o, yoksa
     sağlayıcının serbest metinli alanı. */
  const unit = adsUnit(symbol, t, locale);
  const kunyeSektor = companySector(symbol, profile?.industry, locale);
  // Fonlarda sağlayıcı profili boş döner — ad ve künye yerel kayıttan gelir.
  const fund = fundMetaOf(symbol);
  const identityLogo = logoSrc(symbol, profile?.logoUrl);
  const logoFallback = (
    <span aria-hidden className={cn(styles.companyLogo, styles.companyFallback)}>
      {fund ? <ChartLineUp size={40} weight="duotone" /> : <span>{symbol.slice(0, 2)}</span>}
    </span>
  );

  const isFavorite = member?.[0] ?? false;

  /* FİYAT ALARMLARI — bu sembolünkiler, başlığın kotasyonuyla
     değerlendiriliyor (aynı sayı, aynı kaynak: veri dürüstlüğü 3). Tablo
     yoksa (`available: false`) düğme hiç basılmıyor. */
  let alertsAvailable = false;
  let symbolAlerts: Awaited<ReturnType<typeof getUserAlerts>>["alerts"] = [];
  /* Yüzde alarmları (15 Ekim): yalnızca gösterim — değerlendirme sunucu
     taramasında (gerekçe lib/schema.ts → percentAlerts). */
  let percentAvailable = false;
  let symbolPercentAlerts: PercentAlert[] = [];
  if (member && session?.user?.id) {
    const [, { available, alerts }, pct] = member;
    alertsAvailable = available;
    const own = alerts.filter((alert) => alert.symbol === symbol);
    symbolAlerts = quoteResult.ok
      ? await settleAlerts(session.user.id, own, { [symbol]: quoteResult.data }, status, !quoteResult.stale)
      : own;
    percentAvailable = pct.available;
    symbolPercentAlerts = pct.alerts.filter((alert) => alert.symbol === symbol);
  }

  /* SEANS DIŞINDAKİ FİYAT KENDİNİ SÖYLÜYOR.
     Konsolide tape'e geçtikten sonra açılış öncesi ve kapanış
     sonrası işlemler akıyor (eski IEX beslemesinde hiç akmıyordu),
     yani buradaki sayı artık "dünkü kapanış" değil o dakikanın ön
     seans fiyatı. Ama ekranda bunu söyleyen hiçbir şey yoktu:
     okuyucu seans dışı bir baskıyı normal seans fiyatı sanıyordu.
     Yanındaki önceki kapanış da yüzdenin neye göre hesaplandığını
     görünür kılıyor — aradaki fark elle doğrulanabiliyor. */
  /* 10 Kasım: önceki kapanış HER seansta yazılıyor (yüzdenin dayanağı seans
     içinde de o; satır seansa göre açılıp kapanınca blok ve iskeleti iki
     ayrı boydaydı). Seans hapı yalnız seans dışında ve sitenin ortak zaman
     çipi (`TimingChip`: gün doğumu / ay ikonu). Önce mavi dolgulu, noktalı,
     bu sayfaya özel bir haptı; takvim ve bilanço ekranlarındaki "Açılış
     Öncesi" çipiyle aynı şeyi başka biçimde söylüyordu. */
  // Seans çipi işlem anını anlatır. 04.00 ET'de veri henüz gelmemişse
  // son fiyatın yanına açılış öncesi çipi konmaz. Gece boyunca fiyatın
  // hangi güne ait olduğunu açıkça göster, gece hareketi türetme.
  const quote = quoteResult.ok ? sessionQuote(quoteResult.data, status) : null;
  const basis = quoteBasis(quote, status);
  const offSession = quoteResult.ok && !quoteResult.stale && status.session !== "closed" && (basis === "pre-market" || basis === "after-hours");
  const priceLabel = quote?.after
    ? datedPrice(quote, status, locale, t.stockHero.sessionClose)
    : quote && (status.session === "closed" || basis === "lastClose" || (quoteResult.ok && quoteResult.stale))
    ? datedPrice(quote, status, locale, t.market.lastPrice)
    : null;
  const sessionNote =
    quote && (priceLabel || offSession || quote.prevClose !== null) ? (
      <p className={styles.sessionLine}>
        {priceLabel && <span>{priceLabel}</span>}
        {offSession && (
          <TimingChip tone={basis === "pre-market" ? "pre" : "post"} size="sm">
            {basis === "pre-market" ? t.market.preMarket : t.market.afterHours}
          </TimingChip>
        )}
        {quote.prevClose !== null && (
          <span className={styles.prevClose}>
            {t.market.prevClose}{" "}
            <b className="numeral">{formatPrice(quote.prevClose, locale, { currency: true, digits: sharePriceDigits(quote.prevClose) })}</b>
          </span>
        )}
        {quote.after && (
          <AfterHoursLine after={quote.after} chip={<TimingChip tone="post" size="sm">{t.market.afterHours}</TimingChip>} locale={locale} />
        )}
      </p>
    ) : null;

  /* KARŞILAMA KÜNYESİ (19 Aralık 2026, mobil turu 3; sahibinin sözü:
     "hissenin fiyatı, değeri falan da yazmalı ... çok daha karmaşıklıktan
     uzak, daha anlaşılabilir"). Fiyatın altında TEK İNCE SATIR: haftalık
     değişim, piyasa değeri ve sektör; altında veriden kodla kurulan kısa bir
     durum cümlesi (`heroStatusLine`). Claude çipi ve araştırma şeridi
     kahramandan çıktı: analiz aşağıda kendi kartında (page.tsx).
     Piyasa değeri Şirket Profili kartıyla AYNI kuraldan (`liveMarketCap`,
     yalnız seans içi fiyatla canlı; yoksa kayıtlı değer). Fonda yok: sepetin
     piyasa değeri yok, sektörü künyesinde.
     SEKTÖR AYNI KAYNAKTAN (eski künye notu buraya taşındı). Künye
     sağlayıcının serbest metinli alanını yazıyordu, otuz piksel aşağıdaki
     profil paneli ise GICS sınıflandırmasını: /hisse/CSCO'da künye
     "İletişim", panel "Bilgi Teknolojileri" diyordu. Tercih sırası
     panelinkiyle birebir (`companySector`). BORSA ADI KÜNYEDE YOK: 390
     pikselde sektörü kırpıyordu ve Şirket Profili kartında kendi satırında
     zaten var. */
  const livePrice =
    quoteResult.ok && !quoteResult.stale && isSessionTrade(quoteResult.data.tradedAt, status) ? quoteResult.data.price : null;
  /* Yedek Şirket Profili kartındakiyle aynı: sembol tablosunda yoksa (yeni
     halka arz, sahte ANT) bayat olmayan profilin dolar girdileri. */
  const marketCap = fund
    ? null
    : liveMarketCap(names[symbol], livePrice) ??
      liveMarketCap(profileResult.ok && !profileResult.stale ? usdMarketCapInputs(profileResult.data) : null, livePrice);
  /* CÜMLE TEKRAR ETMEZ (19 Aralık 2026, birleştirme incelemesi). Haftalık
     yüzde hemen üstteki "5 Seans" hapında, 52 haftalık uzaklık hemen alttaki
     şeridin cümlesinde (`Week52Band` → `week52Line`) yazılı. Cümle artık
     yalnız piyasaya göre farkı söylüyor (`weekInPill`); 52 haftalık konum
     hiç verilmiyor: rayda olan bant onu kendi cümlesiyle yazıyor, rayda
     olmayan bant (yerel para birimli ADR) dolar fiyatla kıyaslanamaz. */
  const statusLine = heroStatusLine(
    {
      weekPct: week?.changePct ?? null,
      marketWeekPct: week?.marketPct ?? null,
      fromHighPct: null,
      fromLowPct: null,
    },
    t.stockHero,
    locale,
    { weekInPill: Boolean(week) },
  );
  const facts =
    !fund && (week || marketCap !== null || kunyeSektor || statusLine) ? (
      <div className={hero.facts}>
        {week && (
          <p className={hero.week}>
            <span>{t.stockHero.week}</span>
            <ChangePill changePct={week.changePct} locale={locale} size="sm" />
          </p>
        )}
        <p className={hero.meta}>
          {marketCap !== null && (
            <span className={hero.item}>
              {t.market.marketCap} <span className={cn("numeral", hero.value)}>{formatMoneyCompact(marketCap, locale)}</span>
            </span>
          )}
          {kunyeSektor && <span className={hero.sector}>{kunyeSektor}</span>}
        </p>
        {statusLine && <p className={hero.status}>{statusLine}</p>}
      </div>
    ) : null;

  return (
    <header className={styles.stockHeader}>
      {/* `data-morph-stage`: logo uçarak gelirken ad ve künye bekliyor,
          inince yanından açılıyor (components/motion/Morph). */}
      <div data-motion-reveal data-morph-stage className={styles.identity}>
        {/* Kimlikte de ortak logo yolu: yerel WebP öncelikli, görsel
            yüklenemezse aynı ölçüde sembol karosu. Uçuş hedefi tek.
            Önceki çerçevesiz logo kararı korunuyor: resim kutuyu doldurur,
            iç dolgu ve kenarlık yok; şeffaf logoların koyu harfleri gece
            temasında kaybolmasın diye resmin zemini her iki temada beyaz. */}
        <MorphTarget morphKey={`logo:${symbol}`} className={styles.identityMark}>
          {identityLogo ? (
            <LogoImage key={identityLogo} src={identityLogo} px={96} boxClass={styles.companyLogo} fallback={logoFallback} />
          ) : logoFallback}
        </MorphTarget>
        <div className={styles.identityCopy}>
          {/* SIRA: SEMBOL → AD → KÜNYE (28 Eylül; 25 Ekim'de AD → SEMBOL · KÜNYE, eylemler sağda).
              Önce künye (borsa · sektör) geliyordu, altında ad ve onun
              yanında sembol ile kalp. Telefonda üçü de sığmıyordu: künye iki
              satıra kırılıyor, 24 puntoluk ad satırı dolduruyor, sembol ve
              kalp üçüncü satıra düşüyordu — kalp adın yanında bir eylem
              olmaktan çıkıp havada asılı bir ikona dönüşüyordu.
              Yeni sıra kimliği yukarı alıyor: sembol ve kalp aynı satırda ve
              her zaman birlikte (ikisi de kısa, hiçbir genişlikte
              ayrılmıyorlar), altında tam ad, en altta künye tek satırda
              kırpılıyor. Künye bir etiket, başlık değil — en alta düşmesi
              okuma sırasını da düzeltiyor. */}
          <h1 data-ink="solid" className={styles.companyName}>
            {profile?.name || fund?.name || symbol}
          </h1>
          {/* KÜNYE: SEMBOL · SEKTÖR TEK SATIRDA (25 Ekim, kompakt kapak).
              Sembol eylem satırının başındaydı ve adın ÜSTÜNDE ayrı bir 36
              piksellik satır açıyordu; artık adın altında, sektörle aynı
              satırda küçük bir rozet. */}
          <p className={styles.identitySub}>
            <span className={cn("numeral", styles.symbol)}>{symbol}</span>
            {unit && <span className="text-small font-semibold text-primary-ink">{unit}</span>}
            {held > 0 && (
              <Link href="/portfoy" rel="nofollow" prefetch={false} className="tap-44 text-small font-semibold text-primary-ink hover:underline">
                {heldLabel}
              </Link>
            )}
          </p>
          {fund && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-tiny leading-tight text-muted">
              <span className="font-semibold text-soft">
                {locale === "tr" ? fund.labelTr : fund.labelEn}
              </span>
              <span aria-hidden>·</span>
              <span>{locale === "tr" ? fund.tracksTr : fund.tracksEn}</span>
            </p>
          )}
        </div>
        {/* EYLEMLER ADIN SAĞINDA (25 Ekim, kompakt kapak; sahibinin isteği:
            "bazı alanları daha kompakt"). Favori, alarm, portföy ve paylaş
            adın üstünde kendi satırındaydı; artık kimlik satırının sağ
            ucunda küçük ikonlu düğmeler, yazıları yalnız 1280 ve üstünde.
            Telefonda kimliğin altında, Claude ve araştırma şeridiyle AYNI
            satırda (`identityTools`). Ölçüm stock.module.css → "KOMPAKT
            KAPAK". */}
        <div className={styles.identityTools}>
          <div className={styles.identityMeta}>
            {session?.user ? (
              /* Kalp KENDİ istemci bileşeninde: tıklamanın karşılığını
                 anında vermesi gerekiyor (bkz. FavoriteToggle). */
              <FavoriteToggle
                symbol={symbol}
                isFavorite={isFavorite}
                addLabel={t.stock.addToWatchlist}
                removeLabel={t.stock.removeFromWatchlist}
                fullLabel={t.watchlist.heartFull}
                text={[t.stock.addToWatchlist, t.stock.inWatchlist]}
              />
            ) : (
              /* GİRİŞ YAPMAMIŞA DA GÖRÜNÜYOR. Düğme tamamen gizliydi: ürünün
                 hesap açma gerekçesi tam olarak takip listesi ama bu vaat,
                 dönüşüm ihtimalinin en yüksek olduğu yerde — okuyucu bir
                 şirketin sayfasındayken — hiç gösterilmiyordu. `devam`
                 parametresi `safeRedirectTarget` ile doğrulanıyor, giriş
                 sonrası okuyucu aynı hisseye dönüyor. */
              <Link
                href={`/giris?devam=${encodeURIComponent(`/hisse/${symbol}`)}`}
                rel="nofollow"
                aria-label={t.stock.addToWatchlist}
                title={t.stock.addToWatchlist}
                data-labeled=""
                className="tap-44 inline-flex size-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface-elevated hover:text-soft"
              >
                <Heart weight="duotone" size={17} />
                <span data-action-text>{t.stock.addToWatchlist}</span>
              </Link>
            )}
            {/* ALARM KALBİN YANINDA — aynı ölçü. Girişsiz okuyucuya da
                görünüyor ve onu girişe, sonra bu hisseye geri götürüyor
                (kalbin gerekçesiyle aynı). */}
            {session?.user ? (
              alertsAvailable && (
                <PriceAlertButton
                  symbol={symbol}
                  price={quoteResult.ok && !quoteResult.stale ? lastTradeOf(quoteResult.data).price : null}
                  alerts={symbolAlerts}
                  percentAlerts={symbolPercentAlerts}
                  percentAvailable={percentAvailable}
                  note={pushConfigured() ? t.notifications.alarmNote : t.priceAlerts.note}
                  locale={locale}
                  labels={t.priceAlerts}
                  withText
                />
              )
            ) : (
              <Link
                href={`/giris?devam=${encodeURIComponent(`/hisse/${symbol}`)}`}
                rel="nofollow"
                aria-label={t.priceAlerts.loginHint}
                title={t.priceAlerts.loginHint}
                data-labeled=""
                className="tap-44 inline-flex size-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface-elevated hover:text-soft"
              >
                <BellSimpleRinging weight="duotone" size={17} />
                <span data-action-text>{t.priceAlerts.button}</span>
              </Link>
            )}
            {/* NOFOLLOW (22 Ekim): giriş ve portföy bağlantıları her hissede
                AYRI bir `noindex` adres üretiyordu (`/giris?devam=/hisse/X`,
                `/portfoy?ekle=X`, iki dilde) ve Search Console'un "noindex"
                listesini yüzlerce kişisel ekranla dolduruyordu. Sayfalar yine
                `noindex`; bağlantı artık taranmaya çağırmıyor. */}
            {/* PORTFÖYE EKLE (9 Ekim) — ekleme penceresini bu sembol seçili
                açıyor (`/portfoy?ekle=`); girişsiz okuyucu girişten sonra
                aynı pencereye dönüyor (portfoy/page.tsx). Ad görünür yazıyı
                bölmeden İÇERİYOR (20 Ekim, WCAG 2.5.3): İngilizce ad "Add
                NVDA to Portfolio" idi ve sesli komutla "Add to Portfolio"
                denince düğme bulunmuyordu; sözlükte sembol sona alındı. */}
            {/* Pozisyonu olan üyeye "ekle" değil elindeki adet (25 Aralık
                2026): sayfa, portföydeki hisseyi bilmiyordu. */}
            {held > 0 ? (
              <Link
                href="/portfoy"
                rel="nofollow"
                aria-label={heldLabel}
                title={heldLabel}
                data-labeled=""
                className="tap-44 inline-flex size-8 items-center justify-center rounded-sm text-primary-ink transition-colors hover:bg-surface-elevated"
              >
                <Briefcase weight="fill" size={17} />
                <span data-action-text>{heldLabel}</span>
              </Link>
            ) : (
              <Link
                href={`/portfoy?ekle=${symbol}`}
                rel="nofollow"
                aria-label={t.lira.portfolio.addFromStock.replace("{symbol}", symbol)}
                title={t.lira.portfolio.addFromStock.replace("{symbol}", symbol)}
                data-labeled=""
                className="tap-44 inline-flex size-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface-elevated hover:text-soft"
              >
                <Briefcase weight="duotone" size={17} />
                <span data-action-text>{t.stock.addToPortfolio}</span>
              </Link>
            )}
            {/* PAYLAŞ KALBİN YANINDA (30 Eylül, sahibinin isteği: "böyle
                ekranlara hep paylaş"). Aynı simge ölçüsü (32, dokunma 44);
                telefonda işletim sisteminin paylaşım sayfası açılıyor. */}
            <PageShare
              path={`/hisse/${symbol}`}
              title={`${symbol} · ${profile?.name || fund?.name || symbol}`}
              locale={locale}
              t={t}
              compact
            />
          </div>
        </div>
      </div>

      {quoteResult.ok ? (
        <div className={cn(styles.priceBlock, band && styles.priceBlockWithBand)}>
          {/* FİYAT VE DEĞİŞİM AYNI SATIRDA. Değişim satırı fiyatın altına
              iniyordu ve telefonda başlık dört satıra çıkıyordu; oysa ikisi
              tek bir okuma — "şu fiyat, şu kadar değişmiş". Sığmadığında
              kendiliğinden alt satıra iniyor (`flex-wrap`), sığdığında yan
              yana duruyorlar. `items-baseline`: 28 puntoluk fiyat ile 13
              puntoluk değişim taban çizgisinde hizalı.
              SATIR İSTEMCİ YAPRAĞI (`HeaderReadout`): grafikte bir nokta
              okunurken burası o barın kapanışını yazıyor — gerekçe
              components/stock/ChartReadingContext.tsx. Canlı sayılar ve
              damga yine burada, sunucuda hesaplanıyor. */}
          <HeaderReadout
            price={quoteResult.data.price}
            change={quote?.change ?? null}
            changePct={quote?.changePct ?? null}
            locale={locale}
            classes={{ line: styles.priceLine, price: cn("tote", styles.livePrice), change: styles.priceChange, aside: styles.priceAside }}
            session={sessionNote}
            liveSession={{
              status,
              pre: <TimingChip tone="pre" size="sm">{t.market.preMarket}</TimingChip>,
              post: <TimingChip tone="post" size="sm">{t.market.afterHours}</TimingChip>,
              close: quote?.after && priceLabel ? priceLabel : t.stockHero.sessionClose,
              previous: t.market.prevClose,
              line: styles.sessionLine,
              value: styles.prevClose,
            }}
            stampLabels={t.data}
            stamp={
              <DataStamp
                labels={t.data}
                source={quoteResult.source}
                at={quoteResult.fetchedAt}
                stale={quoteResult.stale}
                note={feedNotice(status, locale, t) ?? undefined}
                locale={locale}
                className="m-0 justify-start"
              />
            }
          />
          {facts}
          {band && (
            <Week52Band
              band={band}
              price={quoteResult.data.price}
              locale={locale}
              t={t}
              className={styles.headerBand}
            />
          )}
        </div>
      ) : (
        /* Hata dalı GERÇEK bloğun silüetinde (14 Ekim): `text-right`
           kimliğin fiyatın solunda durduğu eski iki sütunlu başlıktan
           kalmaydı — çerçevesiz, sağa yaslı tek satır, kıl çizgisiz.
           `priceBlock` sarmalı üst çizgiyi ve girişi (stock.module.css
           `.priceBlock::before`) korur; yükseklik iskeletin ayırdığı yere
           yaklaşır. */
        <div className={styles.priceBlock}>
          <p className="text-sm text-muted">{t.data.failed}</p>
        </div>
      )}
    </header>
  );
}

/**
 * Hisse başlığının yer tutucusu — gerçek başlığın SARMA DÜZENİYLE aynı.
 *
 * Burada iki blok yan yana sabitti ve iskelet 60 piksel kaplıyordu; gerçek
 * başlık ise dar ekranda fiyat bloğunu alt satıra indirdiği için 167 piksel
 * (320 pikselde 203). Aradaki 107 piksel sayfanın EN ÜSTÜNDE açılıyor ve
 * altındaki her şeyi itiyordu — hisse sayfasının mobil CLS'i 0,185–0,244
 * çıkıyordu, Google'ın "kötü" eşiğinin iki katı.
 *
 * Yükseklik yazılmıyor: aynı `flex-wrap` ve aynı `w-full sm:w-auto` kuralı
 * kullanıldığı için iskelet de gerçek başlıkla aynı genişlikte sarıyor ve
 * içerik değiştikçe onunla birlikte kayıyor.
 */
export function HeaderSkeleton({
  band = false,
  fund = false,
}: {
  /** Fonun künye satırı ("S&P 500 · S&P 500 endeksi · ABD"): kimliğin
      üçüncü satırı, 17 piksel (10 Kasım; yedek iki satırdı ve fon
      sayfasında başlık akışla 17 piksel uzuyordu — ölçüldü, SPY 1440:
      yedek 161,8 / gerçek 178,8). */
  fund?: boolean;
  /** 52 hafta çiziminin yeri (≥1100) — fonda değil, şirkette basılıyor. */
  band?: boolean;
}) {
  return (
    <header className={styles.stockHeader}>
      <div className={styles.identity}>
        <Skeleton className={cn(styles.companyLogo, "shrink-0")} />
        <div className={styles.identityCopy}>
          {/* Gerçeğin satırları (25 Ekim, kompakt kapak): ad, altında sembol ·
              sektör; eylemler sağda (telefonda alt satırda, kısa yol
              şeridiyle). Sınıflar stock.module.css "KOMPAKT KAPAK" notunda. */}
          <Skeleton className={styles.identityNameSkeleton} />
          <Skeleton className={cn("w-40 max-w-full", styles.sectorSkeleton)} />
          {fund && <Skeleton className="mt-0.5 h-[15px] w-48 max-w-full" />}
        </div>
        <div className={styles.identityTools}>
          <Skeleton className={styles.identityMetaSkeleton} />
        </div>
      </div>
      {/* FİYAT BLOĞU GERÇEĞİN ÖLÇÜLERİYLE (24 Eylül). Yedek 64 + 30 + 28
          piksellik üç blok basıyordu; gerçek blok fiyat satırı (puntosu
          kadar, `line-height:1`) + seans dışında hap satırı + künye. 1440'ta
          122'ye karşı 108, 768'de ise 127'ye karşı 96 piksel: akış gelince
          grafik 31 piksel yukarı kayıyordu (CLS 0,019). Fiyatın yeri artık
          aynı sınıfla (`livePrice`, 1em), hap satırı yalnızca seans
          dışındaysa — sunucu seansı zaten biliyor.
          10 Kasım: seans satırı artık her seansta var (önceki kapanış), yedek
          seansa bakmıyor. ≥640'ta satır fiyatın yanındaki yığının içinde
          (boy fiyatınki); telefonda kendi satırında, `sessionSkeleton` yalnız
          orada yer tutuyor. */}
      <div className={cn(styles.priceBlock, band && styles.priceBlockWithBand)}>
        <div className={cn(styles.priceLine, styles.priceLineSkeleton)}>
          <span className={cn("skeleton block w-52", styles.livePrice, styles.priceSkeleton)} />
          <Skeleton className={styles.sessionSkeleton} />
        </div>
        <Skeleton className={cn("mt-2 w-48", styles.stampSkeleton)} />
        {/* Karşılama künyesinin yeri (19 Aralık 2026): ince satır + cümle. */}
        {!fund && <Skeleton className={hero.factsSkeleton} />}
        {band && <Skeleton className={cn(styles.headerBand, styles.bandSkeleton)} />}
      </div>
    </header>
  );
}
