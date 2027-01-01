import { Suspense } from "react";
import { getPortfolioPositions } from "@/lib/portfolio-data";
import { adsUnit } from "@/lib/company-card";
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
import { ChangePill, Skeleton, TimingChip } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import { watchlistItems, watchlists } from "@/lib/schema";
import { getStatus, getSymbolNames } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getCompanyProfile, getDisplayQuote } from "@/lib/providers";
import { companySector } from "@/lib/company-sector";
import { fundMetaOf } from "@/db/seed/symbols";
import { datedPrice } from "@/components/stock/quote-session";
import { isSessionTrade, quoteBasis } from "@/lib/market-hours";
import { sessionQuote } from "@/lib/technical";
import { lastTradeOf } from "@/lib/last-trade";
import { cn, formatPrice, sharePriceDigits } from "@/lib/utils";
import quote from "./quote.module.css";
import reading from "@/components/stock/ChartReading.module.css";

export function StockBreadcrumb({
  symbol,
  locale,
  t,
  children,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(styles.breadcrumb, quote.crumb)}>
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
      <span aria-hidden className={cn(styles.breadcrumbSlash, quote.crumbSymbol)}>/</span>
      <span className={cn("numeral text-xs font-semibold text-strong", quote.crumbSymbol)}>{symbol}</span>
      {children ?? <span className={styles.pageLabel}>{t.stock.experienceEyebrow}</span>}
      <Suspense fallback={<div className={quote.actions} />}>
        <StockActions symbol={symbol} locale={locale} t={t} />
      </Suspense>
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

/**
 * EYLEMLER GEZİNME SATIRINDA (1 Ocak 2027, sahibinin sözü: "çok karışık
 * duruyor"). Favori, alarm, portföy ve paylaş kimliğin altında gri bir hap
 * satırıydı (telefonda 48 piksel + aralık) ve fiyatla grafiği aşağı
 * itiyordu. Artık sayfanın en üst satırının sağ ucunda, zeminsiz dört ikon
 * (44 × 44): bir uygulamanın gezinme çubuğu gibi, kapakta yer tutmuyor.
 * 25 Ekim "KOMPAKT KAPAK", 28 Kasım "TEK RAY" ve 19 Aralık "EYLEMLER 44
 * PİKSEL" yerleşimlerinin yerine geçer; eylemlerin kendisi aynı.
 */
async function StockActions({ symbol, locale, t }: { symbol: string; locale: Locale; t: Dictionary }) {
  const status = await getStatus();
  /* ÜYE OKUMALARI OTURUMA BAĞLI, KOTASYONA DEĞİL (20 Ekim). Üçü yalnız
     kullanıcı kimliğini istiyor; oturum çözülür çözülmez sağlayıcı
     çağrılarıyla birlikte başlıyorlar. Kotasyonu isteyen tek adım
     (`settleAlerts`) aşağıda. Üçü de hatayı kendisi yutuyor. */
  const sessionP = auth();
  const memberP = sessionP.then((current) => {
    const userId = current?.user?.id;
    return userId
      ? Promise.all([isOnWatchlist(userId, symbol), getUserAlerts(userId), getUserPercentAlerts(userId), getPortfolioPositions(userId)])
      : null;
  });
  const [quoteResult, profileResult, session, member] = await Promise.all([
    getDisplayQuote(symbol, status),
    getCompanyProfile(symbol),
    sessionP,
    memberP,
  ]);
  const held = heldQuantity(member?.[3], symbol);
  const heldLabel = heldText(held, locale, t);
  const profileName = profileResult.ok ? profileResult.data?.name : null;
  const fund = fundMetaOf(symbol);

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

  return (
    <div className={quote.actions}>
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
        title={`${symbol} · ${profileName || fund?.name || symbol}`}
        locale={locale}
        t={t}
        compact
        align="right"
      />
    </div>
  );
}

/** Üyenin elindeki adet; okunamıyorsa 0. */
function heldQuantity(positions: Awaited<ReturnType<typeof getPortfolioPositions>> | undefined, symbol: string): number {
  return positions?.ok ? positions.positions.reduce((sum, row) => (row.symbol === symbol ? sum + row.quantity : sum), 0) : 0;
}

function heldText(held: number, locale: Locale, t: Dictionary): string {
  return t.stock.inPortfolio.replace(
    "{n}",
    new Intl.NumberFormat(locale === "en" ? "en-US" : "tr-TR", { maximumFractionDigits: 4 }).format(held),
  );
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
  /* Claude kartının sorguları kotasyonla aynı anda (gerekçe
     ClaudeEntryChip.tsx → `preloadClaudeEntry`). */
  preloadClaudeEntry(symbol);
  const status = await getStatus();
  const heldP = auth().then(async (current) => {
    const userId = current?.user?.id;
    return userId ? heldQuantity(await getPortfolioPositions(userId), symbol) : 0;
  });
  const [quoteResult, profileResult, held] = await Promise.all([getDisplayQuote(symbol, status), getCompanyProfile(symbol), heldP]);

  const profile = profileResult.ok ? profileResult.data : null;
  /* Künyedeki sektör, profil panelindekiyle ve /teknik-analiz dağılım balonuyla
     AYNI tercih sırasından geliyor (`companySector`): GICS varsa o, yoksa
     sağlayıcının serbest metinli alanı. */
  const unit = adsUnit(symbol, t, locale);
  const sector = companySector(symbol, profile?.industry, locale);
  // Fonlarda sağlayıcı profili boş döner — ad ve künye yerel kayıttan gelir.
  const fund = fundMetaOf(symbol);
  const identityLogo = logoSrc(symbol, profile?.logoUrl);
  const logoFallback = (
    <span aria-hidden className={cn(quote.logo, quote.logoFallback)}>
      {fund ? <ChartLineUp size={24} weight="duotone" /> : <span>{symbol.slice(0, 2)}</span>}
    </span>
  );

  /* SEANS DIŞINDAKİ FİYAT KENDİNİ SÖYLÜYOR. Konsolide tape'te açılış öncesi
     ve kapanış sonrası işlemler akıyor; büyük sayının "dünkü kapanış" mı,
     o dakikanın ön seans fiyatı mı olduğu tek künyede yazılı: çip işlem
     anını anlatır, tarih fiyatın gününü. 04.00 ET'de veri henüz
     gelmemişse son fiyatın yanına açılış öncesi çipi konmaz; gece hareketi
     türetilmez (`sessionQuote`). */
  const trade = quoteResult.ok ? sessionQuote(quoteResult.data, status) : null;
  const basis = quoteBasis(trade, status);
  const offSession = quoteResult.ok && !quoteResult.stale && status.session !== "closed" && (basis === "pre-market" || basis === "after-hours");
  const pre = <TimingChip tone="pre" size="sm">{t.market.preMarket}</TimingChip>;
  const post = <TimingChip tone="post" size="sm">{t.market.afterHours}</TimingChip>;
  const label = trade?.after
    ? datedPrice(trade, status, locale, t.stockHero.sessionClose)
    : trade && (status.session === "closed" || basis === "lastClose" || (quoteResult.ok && quoteResult.stale))
      ? datedPrice(trade, status, locale, t.market.lastPrice)
      : offSession
        ? basis === "pre-market" ? pre : post
        : t.stockHero.today;

  return (
    <header className={quote.header}>
      {/* `data-morph-stage`: logo uçarak gelirken ad ve künye bekliyor,
          inince yanından açılıyor (components/motion/Morph). */}
      <div data-motion-reveal data-morph-stage className={quote.identity}>
        {/* Kimlikte de ortak logo yolu: yerel WebP öncelikli, görsel
            yüklenemezse aynı ölçüde sembol karosu. Uçuş hedefi tek.
            Önceki çerçevesiz logo kararı korunuyor: resim kutuyu doldurur,
            iç dolgu ve kenarlık yok; şeffaf logoların koyu harfleri gece
            temasında kaybolmasın diye resmin zemini her iki temada beyaz. */}
        <MorphTarget morphKey={`logo:${symbol}`} className={quote.mark}>
          {identityLogo ? (
            <LogoImage key={identityLogo} src={identityLogo} px={96} boxClass={quote.logo} fallback={logoFallback} />
          ) : logoFallback}
        </MorphTarget>
        <div className={quote.copy}>
          {/* SIRA: AD → SEMBOL · SEKTÖR (25 Ekim). Ad kimliğin kendisi;
              sembol ve sektör tek sessiz satır. Fonda sektörün yerini
              izlediği sepet alıyor. */}
          <h1 data-ink="solid" className={quote.name}>
            {profile?.name || fund?.name || symbol}
          </h1>
          <p className={quote.kunye}>
            <span className={cn("numeral", quote.symbol)}>{symbol}</span>
            {fund ? (
              <span className={quote.sector}>{locale === "tr" ? fund.labelTr : fund.labelEn}</span>
            ) : sector ? (
              <span className={quote.sector}>{sector}</span>
            ) : null}
            {unit && <span>{unit}</span>}
            {held > 0 && (
              <Link href="/portfoy" rel="nofollow" prefetch={false} className={cn("tap-44", quote.held)}>
                {heldText(held, locale, t)}
              </Link>
            )}
          </p>
        </div>
      </div>

      {quoteResult.ok ? (
        /* SATIR İSTEMCİ YAPRAĞI (`HeaderReadout`): canlı yoklama fiyatı
           tazeler. Sunucunun sayıları ve künyesi yine burada hesaplanıyor. */
        <HeaderReadout
          price={quoteResult.data.price}
          change={trade?.change ?? null}
          changePct={trade?.changePct ?? null}
          locale={locale}
          label={label}
          after={trade?.after}
          status={status}
          source={quoteResult.source}
          staleLabel={quoteResult.stale ? t.data.mayBeStale : undefined}
          labels={{
            pre,
            post,
            close: trade?.after ? datedPrice(trade, status, locale, t.stockHero.sessionClose) : t.stockHero.sessionClose,
            today: t.stockHero.today,
          }}
        />
      ) : (
        <p className="text-sm text-muted">{t.data.failed}</p>
      )}
    </header>
  );
}

/**
 * Hisse başlığının yer tutucusu — gerçek başlığın SATIRLARIYLA aynı.
 *
 * İskelet gerçeğin altında kalınca fark sayfanın EN ÜSTÜNDE açılıyor ve
 * altındaki her şeyi itiyordu (mobil CLS 0,185–0,244 ölçülmüştü). Kimlik 44,
 * fiyat satırı ve künye gerçeğin sınıflarıyla aynı taban boylarında
 * (quote.module.css, components/stock/ChartReading.module.css).
 */
export function HeaderSkeleton() {
  return (
    <header className={quote.header}>
      <div className={quote.identity}>
        <Skeleton className={cn(quote.logo, "shrink-0")} />
        <div className={quote.copy}>
          <Skeleton className={quote.nameSkeleton} />
          <Skeleton className={quote.kunyeSkeleton} />
        </div>
      </div>
      <div className={reading.readout}>
        <div className={reading.line}>
          <Skeleton className={reading.skeletonPrice} />
        </div>
        <Skeleton className={reading.skeletonSub} />
      </div>
    </header>
  );
}
