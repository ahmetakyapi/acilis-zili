import { allocationSlices, pricedCount } from "./allocation";
import { Suspense } from "react";
import { ChartPieSlice } from "@phosphor-icons/react/dist/ssr";
import { GuideHint } from "@/components/article/GuideHint";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import directory from "@/components/motion/DirectoryExperience.module.css";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import { ExportToTaxButton } from "@/components/portfolio/PortfolioClient";
import { HeroMoreActions } from "@/components/portfolio/HeroMoreActions";
import styles from "@/components/portfolio/Portfolio.module.css";
import {
  AddPositionButton,
  EmptyChoices,
  BulkUpdateButton,
  ImportButton,
  PortfolioWorkbench,
} from "@/components/portfolio/PortfolioWorkbench";
import { PortfolioScanPanel } from "@/components/portfolio/PortfolioScan";
import { PortfolioAsk } from "@/components/portfolio/PortfolioAsk";
import { EarningsDesk } from "@/components/portfolio/EarningsDesk";
import { getAdmin } from "@/lib/admin";
import { portfolioQuestionQuota, portfolioStarterQuestions } from "@/lib/portfolio-question";
import { PORTFOLIO_QUESTION_DAILY_LIMIT } from "@/lib/portfolio-question-core";
import { PrivacyToggle } from "@/components/portfolio/PrivacyToggle";
import { getPrivacy } from "@/lib/privacy-server";
import { PortfolioTechnical, type TechnicalHolding } from "@/components/portfolio/PortfolioTechnical";
import { PositionsTable, type PositionRow } from "@/components/portfolio/PositionsTable";
import { RealizedPanel } from "@/components/portfolio/RealizedPanel";
import { ReturnTimeline, ReturnTimelineSkeleton } from "@/components/portfolio/ReturnTimeline";
import { getPortfolioSales, loadRealized } from "@/lib/portfolio-sales-data";
import { getSymbolNames } from "@/lib/data";
import {
  AllocationRing,
  AllocationRingSkeleton,
  REST_ACCENT,
  SectorStrip,
  shareAccents,
  TotalsBand,
} from "@/components/portfolio/PortfolioVisuals";
import { ButtonLink, DataStamp, EmptyState, Panel, PanelHeader, PanelLink, PanelSkeleton } from "@/components/ui/primitives";
import { companyMajorSector } from "@/lib/company-sector";
import { formatIsoDate, formatRate, TCMB_MIN_DATE } from "@/lib/fx";
import { getI18n, type Dictionary, type Locale } from "@/lib/i18n";
import { formatPrice } from "@/lib/utils";
import { Money } from "@/components/portfolio/Money";
import { dayName, orderPositions, sectorWeights } from "@/lib/portfolio";
import { getPortfolioOrder, MAX_POSITIONS } from "@/lib/portfolio-data";
import { loadPortfolio } from "@/lib/portfolio-snapshot";
import { istanbulToday } from "@/lib/providers/fx-history";
import { getTechnicalBoard } from "@/lib/technical-data";

/**
 * PORTFÖY — "neyim var ve lirada ne kazandırdı".
 *
 * Takip listesi fiyat gösteriyor; adet ve maliyet olmadan TL kâr/zarar
 * kurulamıyor. Burada her pozisyonun TL maliyeti ALIŞ GÜNÜNÜN TCMB döviz
 * alış kuruyla, bugünkü değeri BUGÜNÜN kuruyla — vergi hesaplayıcısıyla aynı
 * taraf ve aynı kaynak (`lib/portfolio.ts`, `lib/fx.ts`).
 *
 * Ekran sırası kurala göre: kapak (sağında dağılım halkası) → getiri
 * (toplam, dolar/lira kartları, lira getirisinin çözümlemesi; 1280'den
 * itibaren yanında Alıştan Bugüne) → pozisyon
 * listesi (telefonda kart, geniş ekranda hizalı satır) → teknik plan (yalnızca kapsamdaki
 * pozisyonlar) → sektör şeridi → ekleme paneli → künyeler
 * panelin içinde → damga → rehber.
 *
 * İLK BAYT VERİYİ BEKLEMİYOR. Sayfa bir dönem pozisyonları, kotasyonları
 * ve iki kur okumasını bitirip ancak ondan sonra ilk baytı gönderiyordu
 * (soğuk önbellekte 785 ms, 28 Eylül ölçümü). Kapak ve ekleme paneli veriye
 * bağlı değil; halka ve gövde Suspense içinde akıyor ve ikisi aynı
 * `loadPortfolio` çağrısını paylaşıyor.
 *
 * TABLO YOKSA ÇÖKMÜYOR: `portfolio_positions` migration'la geliyor ve
 * migration'lar deploy'da uygulanmıyor; okuma düşerse sayfa "şu an
 * açılamıyor" der (`lib/portfolio-data.ts`).
 */
export async function PortfolioScreen({ userId, preset = null, openAdd = false }: { userId: string; preset?: string | null; openAdd?: boolean }) {
  /* Satış tablosu var mı — Sat düğmeleri ve pencere ona bağlı. Tek küçük
     sorgu; kotasyon ve kur okumalarını (ilk baytı geciktiren asıl iş)
     beklemiyor. Aynı okuma `cache()`li, gövde onu yeniden kullanıyor. */
  const [{ locale, t }, sales, presetNames, privacy] = await Promise.all([
    getI18n(),
    getPortfolioSales(userId),
    preset ? getSymbolNames([preset]) : Promise.resolve(null),
    getPrivacy(),
  ]);
  const presetPick = preset
    ? { symbol: preset, name: presetNames?.[preset]?.name ?? null, logo: presetNames?.[preset]?.logoUrl ?? null }
    : null;
  const L = t.lira.portfolio;
  const today = istanbulToday();

  /* İŞ MASASI SAYFANIN TAMAMINI SARIYOR: kahramandaki düğmeler, boş durum
     ve tablo aynı pencereyi açıyor (components/portfolio/PortfolioWorkbench).
     İçindeki ağacın çoğu hâlâ sunucuda çiziliyor. */
  return (
    <MotionExperience className={directory.page}>
      <ScrollProgress />
      <PortfolioWorkbench labels={L} locale={locale} today={today} minDate={TCMB_MIN_DATE} maxPositions={MAX_POSITIONS} sales={sales.available ? t.portfolioSales : null} bulk={t.portfolioBulk} preset={presetPick} openAdd={openAdd}>
        <DirectoryHeader section="/portfoy"
          title={L.title}
          description={L.subtitle}
          visual={
            <Suspense fallback={<AllocationRingSkeleton title={L.allocationTitle} />}>
              <HeroAllocation userId={userId} locale={locale} t={t} />
            </Suspense>
          }
        >
          {/* Birincil eylem tek dolu düğme; geri kalanı "Diğer" menüsünde
              (gerekçe ve ölçüm components/portfolio/HeroMoreActions.tsx).
              Portföy Analizi geniş ekranda satırda, telefonda menüde: aynı
              bağlantının iki kopyası, ekranda hep yalnız biri görünür. */}
          <div className={styles.heroActions}>
            <AddPositionButton />
            {/* TUTARLARI GİZLE (10 Kasım, sahibinin isteği: "tutarlar
                gizlensin, yüzdelikler gözüksün"). Başlıkta, birincil
                eylemin yanında: ekran paylaşılmadan, ekran görüntüsü
                alınmadan önce tek dokunuş. Sözleşme lib/privacy.ts. */}
            <PrivacyToggle initial={privacy} labels={{ hide: L.hideAmounts, show: L.showAmounts }} />
            {/* Portföy analizi (24 Ekim) — ayrı rota, gerekçe
                components/portfolio/analysis/AnalysisScreen.tsx. */}
            <ButtonLink href="/portfoy/analiz" variant="ghost" className={styles.inlineOnlyWide}>
              <ChartPieSlice size={16} weight="duotone" aria-hidden />
              {t.portfolioAnalysis.openFromPortfolio}
            </ButtonLink>
            <HeroMoreActions label={L.moreActions}>
              <ButtonLink href="/portfoy/analiz" variant="ghost" className={styles.moreOnlyNarrow}>
                <ChartPieSlice size={16} weight="duotone" aria-hidden />
                {t.portfolioAnalysis.openFromPortfolio}
              </ButtonLink>
              <ImportButton />
              {/* Toplu güncelleme (3 Aralık 2026): aracı kurum listesinden
                  portföye; İçe Aktar ile aynı pencere kalıbı. */}
              <BulkUpdateButton />
              {/* Yedek, aynı düğmenin devre dışı hâli: pozisyonlar inince
                  yerinde etkinleşiyor, satır kaymıyor. Aktarım sözleşmesi
                  (`TAX_HANDOFF_KEY`, sessionStorage) değişmedi. */}
              <Suspense fallback={<ExportToTaxButton label={L.exportToTax} positions={[]} />}>
                <HeroExport userId={userId} label={L.exportToTax} />
              </Suspense>
            </HeroMoreActions>
          </div>
        </DirectoryHeader>

        <Suspense
          /* İSKELET GERÇEK GÖVDENİN ÖLÇÜSÜNDE (25 Ekim): iki kısa iskelet
             1440x900'de "Bunu Anlamak için" şeridini ve alt bilgiyi ilk
             ekrana çekiyordu; gövde inince ikisi aşağı itiliyordu (CLS
             0,06–0,17, ölçüldü). Getiri paneli (~488), Alıştan Bugüne
             (kendi iskeleti) ve pozisyonlar ekranın altına taşacak boyda:
             gövde inerken görünen alanda kayan öğe kalmıyor. */
          fallback={
            <>
              {/* İskelet de çiftte: geniş ekranda gövdeyle aynı iki kolon. */}
              <div className={styles.returnsPair}>
                <PanelSkeleton rows={2} className={styles.returnsSkeleton} />
                <ReturnTimelineSkeleton title={t.personalVisuals.timeline.title} />
              </div>
              <PanelSkeleton rows={4} className="min-h-svh" />
            </>
          }
        >
          <PortfolioBody userId={userId} locale={locale} t={t} />
        </Suspense>

        <GuideHint
          label={t.guide.contextLabel}
          locale={locale}
          slugs={["kur-riski", "cesitlendirme"]}
          className="pt-1"
        />
      </PortfolioWorkbench>
    </MotionExperience>
  );
}

async function HeroAllocation({ userId, locale, t }: { userId: string; locale: Locale; t: Dictionary }) {
  const L = t.lira.portfolio;
  const data = await loadPortfolio(userId);
  // Kapsam eksikse halka yalnız fiyatı bilinen hisseleri ölçer. Hesap
  // hatasıyla veya fiyat gelmediğinde boş portföy çağrısı gösterilmez.
  if (!data.ok) return <p className={styles.allocationEmpty}>{L.unavailableTitle}</p>;
  const partial = data.views.some(({ valueUsd }) => valueUsd === null || !Number.isFinite(valueUsd) || valueUsd <= 0);
  const slices = allocationSlices(
    data.views.map((view) => ({
      symbol: view.symbol,
      logoUrl: data.names[view.symbol]?.logoUrl ?? null,
      valueUsd: view.valueUsd,
    })),
    L.otherSector,
  );
  return (
    <AllocationRing
      slices={slices}
      count={pricedCount(slices)}
      labels={{
        title: partial && slices.length > 0 ? L.pricedAllocation : L.allocationTitle,
        positions: L.positionsUnit,
        empty: data.positions.length ? L.noQuote : L.allocationEmpty,
      }}
      locale={locale}
    />
  );
}

async function HeroExport({ userId, label }: { userId: string; label: string }) {
  const [data, realized] = await Promise.all([loadPortfolio(userId), loadRealized(userId)]);
  /* Açık pozisyonlar alış, satılmış partiler alış + satış olarak gidiyor:
     hesaplayıcı satışı FIFO ile eşleştiriyor, portföy de satışı FIFO ile
     kaydettiği için iki ekranın kârı aynı partilerden kuruluyor. */
  const sold = realized.parts.map((part) => ({
    symbol: part.symbol,
    quantity: part.quantity,
    costUsd: part.costUsd,
    boughtAt: part.boughtAt,
    soldAt: part.soldAt,
    priceUsd: part.priceUsd,
  }));
  return (
    <ExportToTaxButton
      label={label}
      /* Satılmış partiler ÖNDE: hesaplayıcı aynı gün alınanlarda listenin
         sırasını izliyor ve satışın tükettiği parti önce girmişti. */
      positions={[
        ...sold,
        ...(data.ok
          ? data.positions.map((p) => ({
              symbol: p.symbol,
              quantity: p.quantity,
              costUsd: p.costUsd,
              boughtAt: p.boughtAt,
            }))
          : []),
      ]}
    />
  );
}

async function PortfolioBody({
  userId,
  locale,
  t,
}: {
  userId: string;
  locale: Locale;
  t: Dictionary;
}) {
  const L = t.lira.portfolio;
  /* Pozisyona bağlı olmayan iki okuma BAŞTA başlatılır (20 Ekim): elle
     sıra ve teknik pano (`PortfolioTechnical`ın kendi Suspense'i yok).
     Kotasyon ve kurdan sonra sırayla soruluyorlardı; ana gövde üç Neon
     gidiş-dönüşü geç akıyordu. İkisi de `cache()`li ve hatayı kendisi
     yutuyor — erken çağrı aynı sözü paylaşır, reddedilmiş söz kalmaz. */
  const orderPromise = getPortfolioOrder(userId);
  void getTechnicalBoard();
  const data = await loadPortfolio(userId);

  if (!data.ok) {
    return (
      <Panel>
        <EmptyState title={L.unavailableTitle} hint={L.unavailableBody} scene="mishap" />
      </Panel>
    );
  }

  /* Boş portföyün İKİ yolu yan yana: elle ekle ya da ekstreden getir.
     Eskiden boş durumun altında beş alanlı form açık geliyordu ve ekstresi
     olan okuyucu satır satır yazmak zorundaydı. */
  const realized = await loadRealized(userId);
  /* Satışların logoları — pozisyonu kalmamış sembol de olabilir. */
  const realizedNames =
    realized.views.length > 0 ? await getSymbolNames([...new Set(realized.views.map((view) => view.symbol))]) : {};

  if (data.positions.length === 0) {
    /* Bütün pozisyonlar satıldıysa da gerçekleşen kâr görünmeli: boş
       durum erken dönüyordu ve satışlar ekrandan kayboluyordu. */
    return (
      <>
        <Panel>
          <EmptyState title={L.emptyTitle} hint={L.emptyBody} scene="ledger" />
          <EmptyChoices />
        </Panel>
        {realized.views.length > 0 && <RealizedPanel data={realized} names={realizedNames} locale={locale} t={t} />}
      </>
    );
  }

  const { views, totals, names, buyRate, todayFx, todayRate, quotesResult, days, day, dayBasis, sessionDate, dayIsToday } = data;
  const basisLabel =
    dayBasis === "session"
      ? t.companyCard.session
      : dayBasis === "pre-market"
        ? t.companyCard.preMarket
        : dayBasis === "after-hours"
          ? t.companyCard.afterHours
          : dayBasis === "sessionClose"
            ? t.companyCard.sessionClose
            : null;
  /* Fiyatı olmayan pozisyon toplamlara girmez; hangisi olduğu ve dışarıda
     kalan maliyet yazılır (24 Aralık 2026 denetimi). */
  const unpricedViews = views.filter((view) => view.valueUsd === null);
  const unpriced = [...new Set(unpricedViews.map((view) => view.symbol))];
  const [unpricedBefore, unpricedAfter] = L.unpricedNote.replace("{symbols}", unpriced.join(", ")).split("{cost}");
  const unpricedCost = unpricedViews.reduce((sum, view) => sum + view.costTotalUsd, 0);
  const weights = sectorWeights(
    views.map((view) => ({
      /* Dağılımda tek sınıflandırma: GICS ana sektörü (gerekçe companyMajorSector). */
      sector: companyMajorSector(view.symbol, names[view.symbol]?.industry, locale) ?? L.otherSector,
      valueUsd: view.valueUsd,
    })),
  );
  const maxValue = Math.max(0, ...views.map((view) => view.valueUsd ?? 0));
  const byId = new Map(data.positions.map((p) => [p.id, p]));

  /* Tablonun satırları: hesap burada (sunucuda) bitiyor, istemciye yalnızca
     sonuç gidiyor. */
  /* Kartın rengi halkadaki dilimin rengi; getiri çubukları tek ölçekte
     (dolar ve lira yüzdelerinin en büyük mutlak değeri). */
  const accents = shareAccents(
    allocationSlices(
      views.map((view) => ({ symbol: view.symbol, logoUrl: names[view.symbol]?.logoUrl ?? null, valueUsd: view.valueUsd })),
      L.otherSector,
    ),
  );
  const returnScale = Math.max(
    0,
    ...views.flatMap((view) => [view.pnlUsdPct, view.pnlTlPct].map((pct) => (pct === null ? 0 : Math.abs(pct)))),
  );
  const rows: PositionRow[] = views.map((view, seq) => ({
    id: view.id,
    seq,
    symbol: view.symbol,
    quantity: view.quantity,
    costUsd: view.costUsd,
    boughtAt: view.boughtAt,
    note: byId.get(view.id)?.note ?? null,
    name: names[view.symbol]?.name ?? null,
    logoUrl: names[view.symbol]?.logoUrl ?? null,
    price: view.price,
    valueUsd: view.valueUsd,
    pnlUsd: view.pnlUsd,
    pnlUsdPct: view.pnlUsdPct,
    costTl: view.costTl,
    valueTl: view.valueTl,
    pnlTl: view.pnlTl,
    pnlTlPct: view.pnlTlPct,
    share: view.valueUsd !== null && totals.valueUsd > 0 ? (view.valueUsd / totals.valueUsd) * 100 : null,
    ratio: maxValue > 0 ? (view.valueUsd ?? 0) / maxValue : 0,
    rate: buyRate.get(view.boughtAt) ?? null,
    fxTl:
      view.pnlTl !== null && view.pnlUsd !== null && todayRate !== null
        ? Math.round((view.pnlTl - view.pnlUsd * todayRate) * 100) / 100
        : null,
    accent: accents.get(view.symbol) ?? REST_ACCENT,
    returnScale,
    dayChangeUsd: days.get(view.id)?.changeUsd ?? null,
    dayChangePct: days.get(view.id)?.changePct ?? null,
    dayLabel: basisLabel,
  }));
  /* Varsayılan en ağır pozisyon üstte (halkanın lejantıyla aynı sıra);
     okuyucu elle sıra verdiyse o sıra (`orderPositions`, lib/portfolio.ts). */
  const savedOrder = await orderPromise;
  const orderedRows = orderPositions(rows, savedOrder);
  const askOwner = (await getAdmin())?.userId === userId;

  /* Teknik plan için sembol başına tek satır: aynı hissenin lotları
     birleşiyor, maliyet adetle ağırlıklı. Fiyat tablonun fiyatı. */
  const holdingMap = new Map<string, TechnicalHolding & { quantity: number; costTotal: number }>();
  for (const view of views) {
    const current = holdingMap.get(view.symbol);
    const quantity = (current?.quantity ?? 0) + view.quantity;
    const costTotal = (current?.costTotal ?? 0) + view.costTotalUsd;
    holdingMap.set(view.symbol, {
      symbol: view.symbol,
      name: names[view.symbol]?.name ?? null,
      logoUrl: names[view.symbol]?.logoUrl ?? null,
      price: view.price,
      quantity,
      costTotal,
      avgCost: quantity > 0 ? costTotal / quantity : view.costUsd,
    });
  }

  return (
    <>
      {/* GETİRİ VE ALIŞTAN BUGÜNE YAN YANA (25 Ekim, sahibinin isteği:
          "Alıştan Bugüne ile Getiri'yi yan yana koyalım; böyle alttaki
          hisseler daha üstte çıkar"). 1280'den itibaren iki kolon, aralık
          gap-5; telefonda ve dar ekranda sıra aynı, alt alta. Kolonlarda tek
          panel var, yani kolonun dibi panelin dibi: ızgara satırı iki paneli
          eşit geriyor, iki panelin künye şeridi `mt-auto` ile aynı hatta
          iniyor. Alıştan Bugüne çizilemezse (`null`) Getiri tam genişliğe
          yayılıyor (`:only-child`). Ölçüm Portfolio.module.css →
          `.returnsPair`. */}
      <div className={styles.returnsPair}>
        <Panel className="flex flex-col">
          {/* GÜNÜN DEĞİŞİMİ ARTIK GETİRİNİN KAHRAMANI (28 Kasım, Görsel Tur
              7): başlığın sağındaki 12 piksellik künyeydi; ana sayfa
              kartıyla aynı kurguya indi (TotalsBand → `today`). Hangi
              seansı anlattığı adıyla yazılı; hiçbir pozisyon
              kanıtlanmıyorsa (bayat paket, önceki seans) kahraman toplam
              değer. */}
          <PanelHeader title={L.returnsTitle} />
          <TotalsBand
            totals={totals}
            todayRate={todayRate}
            today={basisLabel && day.covered > 0 ? { name: dayName(sessionDate, dayIsToday, locale, L.todayLabel), basis: basisLabel, changeUsd: day.changeUsd, changePct: day.changePct } : null}
            locale={locale}
            labels={L}
          />
        </Panel>

        {/* ALIŞTAN BUGÜNE (25 Ekim): Getiri paneli bugünü söylüyor, bu çizgi
            farkın NE ZAMAN açıldığını — aynı günlerde SPY'a karşı, yalnız
            yüzde. Ana görsel olarak ölçülerin hemen altında; barlar ayrı
            istek olduğu için kendi Suspense'inde, iskelet aynı boyda. */}
        <Suspense fallback={<ReturnTimelineSkeleton title={t.personalVisuals.timeline.title} />}>
          <ReturnTimeline userId={userId} quoteKey="portfolio" locale={locale} t={t} />
        </Suspense>
      </div>

      {/* `overflow-clip`, `hidden` DEĞİL: sıra şeridi düzenlemede başlığın
          altına yapışıyor ve `overflow: hidden` paneli bir kaydırma kabına
          çevirip yapışkanlığı öldürüyordu. `clip` köşeleri yine kırpıyor. */}
      <Panel className="overflow-clip">
        <PanelHeader title={L.positionsTitle} action={<AddPositionButton variant="ghost" />} />
        <PositionsTable rows={orderedRows} manual={savedOrder !== null && savedOrder.length > 0} />
        {/* Künyeler PANELİN İÇİNDE, hairline ile — yeni kutu açılmıyor. */}
        <div className="flex flex-col gap-1.5 border-t border-line px-4 py-3 text-small leading-relaxed text-muted sm:px-5">
          <p className="numeral">
            {todayFx?.ok
              ? L.todayRate
                  .replace("{rate}", formatRate(todayFx.data.buying, locale))
                  .replace("{date}", formatIsoDate(todayFx.data.bulletinDate, locale, "long"))
              : L.fxMissing}
          </p>
          {quotesResult?.ok && quotesResult.stale && <p>{L.staleNote}</p>}
          {unpriced.length > 0 && (
            <p>
              {/* Tutar `Money` içinde: gizleme açıkken bu da gizlenir. */}
              {unpricedBefore}
              <Money>{formatPrice(unpricedCost, locale, { currency: true })}</Money>
              {unpricedAfter}
            </p>
          )}
          {basisLabel && day.covered > 0 && day.soldExcluded.length > 0 && (
            <p>{t.portfolioDay.soldExcluded.replace("{symbols}", day.soldExcluded.join(", "))}</p>
          )}
          {basisLabel && day.covered > 0 && !day.salesKnown && <p>{t.portfolioDay.salesUnknown}</p>}
          {basisLabel && day.excluded > 0 && day.covered > 0 && (
            <p>{t.portfolioDay.excluded.replace("{n}", String(day.excluded))}</p>
          )}
          <p>{L.exportHint}</p>
          <p>{L.notAdvice}</p>
        </div>
      </Panel>

      {/* Claude'un günlük portföy taraması (10 Kasım; 18 Ekim'in kısa
          okumasının yerine) — metin, ölçülerin altında (ekran düzeni 5). Son
          seansın kapanışından; canlı kâr/zarar taramada yok
          (lib/portfolio-scan.ts). Ana sayfa kartındaki "Taramanın Tamamı"
          buraya iner (`#tarama`). */}
      <PortfolioScanPanel locale={locale} labels={t.portfolioScan} />

      {/* BİLANÇO MASASI (11 Kasım) — portföydeki hisselerin bilanço öncesi
          brifi ve sonrası notu (lib/portfolio-earnings-desk*.ts). Yaklaşan
          ya da yeni açıklanan bilanço yoksa hiçbir şey basmaz. */}
      <EarningsDesk locale={locale} labels={t.earningsDesk} />

      {/* PORTFÖYÜNE SOR (11 Kasım) — okur kendi portföyüne düz cümleyle soru
          sorar; senaryo hesabını sunucu yapar, Claude yalnız anlatır
          (lib/portfolio-question*.ts). Taramanın hemen ardında: önce günün
          okuması, sonra okurun kendi sorusu. Site sahibinde açık görüş. */}
      <PortfolioAsk
        locale={locale}
        labels={t.portfolioAsk}
        remaining={portfolioQuestionQuota.left(userId)}
        limit={PORTFOLIO_QUESTION_DAILY_LIMIT}
        owner={askOwner}
        /* Hazır sorular portföyün bugünkü durumundan (14 Kasım): tek
           pozisyonda kıyas sorusu, bilançosu yaklaşan yokken bilanço sorusu
           basılmaz (lib/portfolio-question-suggest.ts). */
        starters={await portfolioStarterQuestions(
          views.map((view) => ({ symbol: view.symbol, valueUsd: view.valueUsd })),
          weights.length,
          askOwner,
          t.portfolioAsk.starters,
        )}
      />

      <RealizedPanel data={realized} open={unpriced.length === 0 ? { pnlUsd: totals.pnlUsd, pnlTl: totals.pnlTl } : null} names={realizedNames} locale={locale} t={t} />

      {/* Teknik analizi yapılan pozisyonların planı — kesişim yoksa panel
          hiç çizilmiyor (components/portfolio/PortfolioTechnical.tsx). */}
      <PortfolioTechnical holdings={[...holdingMap.values()]} locale={locale} t={t} />

      {weights.length > 0 && (
        <Panel>
          <PanelHeader
            title={L.sectorTitle}
            /* Telefonda künye yok (29 Kasım, Görsel Tur 9): bağlantıyla
               birlikte ikinci satıra inip sağa itiliyordu ve başlıktan kopuk,
               x=70'te ortada yüzüyordu (390, ölçüldü). Şeridin kendisi
               dolar ağırlığı; künye ≥ 640'ta başlığın yanında kalıyor. */
            meta={<span className="max-sm:hidden">{L.sectorHint}</span>}
            action={<PanelLink href="/portfoy/analiz#sektorler">{t.portfolioAnalysis.compareLink}</PanelLink>}
          />
          <SectorStrip weights={weights} locale={locale} />
        </Panel>
      )}

      {quotesResult?.ok && (
        <DataStamp
          className="px-(--panel-inset)"
          labels={t.data}
          source={quotesResult.source}
          at={quotesResult.fetchedAt}
          stale={quotesResult.stale}
          locale={locale}
        />
      )}
    </>
  );
}
