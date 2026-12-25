import { withFirstSession } from "@/lib/first-session";
import { Suspense } from "react";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import styles from "@/components/motion/DirectoryExperience.module.css";
import { auth } from "@/auth";
import {
  ButtonLink,
  DataError,
  EmptyState,
  Panel,
  Segment,
  SegmentItem,
} from "@/components/ui/primitives";
import { AnalysisTable } from "@/components/earnings/AnalysisTable";
import { WatchEmpty } from "@/components/earnings/WatchEmpty";
import watchStyles from "@/components/earnings/WatchEarnings.module.css";
import { CalendarSubscribe } from "@/components/calendar/CalendarSubscribe";
import { FEED_MAX_SYMBOLS, feedUrls } from "@/lib/calendar-feed";
import { CompanyCards } from "@/components/ui/CompanyCards";
import { EarningsCalendar } from "@/components/earnings/EarningsCalendar";
import { EarningsTabs } from "@/components/earnings/EarningsTabs";
import {
  analysisTableLabels,
  toAnalysisRowView,
} from "@/lib/analysis";
import {
  getAnalyses,
  getAnalysisBadges,
  getEarningsBetweenResult,
  getHolidays,
  getSymbolNames,
  getUserSymbols,
} from "@/lib/data";
import { accuracyPercent } from "@/lib/earnings-vote";
import { getVoteAccuracy, getVoteBoard } from "@/lib/earnings-vote-data";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { displayZone, zoneDateKey } from "@/lib/session-clock";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/page-meta";
import { formatEtDateCompact, formatPercentPlain } from "@/lib/utils";

/* Künye yoktu. Sayfa okuyucunun KENDİ listesine bağlı, yani herkese aynı
   şeyi göstermiyor: dizine girmesi anlamsız, `robots` kapalı. Başlık yine
   de gerekli — sekmede ve paylaşımda ana sayfanın başlığı görünüyordu. */
export const generateMetadata = pageMetadata({
  path: "/bilancolar/takip",
  robots: { index: false, follow: false },
  tr: {
    title: "Takip Ettiklerim",
    description: "Takip listendeki şirketlerin bilanço takvimi ve analizleri.",
  },
  en: {
    title: "Following",
    description: "Earnings dates and analyses for the companies you follow.",
  },
});

/**
 * Bilançolar · Takip Ettiklerim sekmesi.
 *
 * Takvimin ve analizlerin favori listesine daraltılmış hâli — iki sekmeyi
 * ayrı ayrı filtrelemek yerine tek ekran.
 *
 * SIRA DEĞİŞTİ (21 Aralık 2026, bilanço sayfasının yeniden kurgusu): önce
 * YAKLAŞAN bilançolar, sonra yayımlanmış analizler. Sekme Takvim'in
 * yanında duruyor ve okur buraya "takip ettiklerimden kim, ne zaman
 * açıklıyor?" diye geliyor; geçmiş analizler Analizler sekmesinde de
 * "Takip" süzgeciyle var. Önceki sıra (analizler önde) aynı gerekçenin
 * tersiydi: "takvim zaten ileriye bakıyor".
 *
 * Giriş yapmamış okuyucu yönlendirilmiyor, çünkü bu bir sekme: çubuğa
 * tıklayan kişinin sayfadan atılması gezinmeyi kırıyor. Sekme açılıyor ve
 * ne olduğunu anlatıp girişe davet ediyor.
 */

const RANGES = { hafta: 6, ay: 29 } as const;
type RangeKey = keyof typeof RANGES;

export default async function WatchedEarningsPage(
  props: PageProps<"/bilancolar/takip">,
) {
  const search = await props.searchParams;
  const range: RangeKey = search.aralik === "ay" ? "ay" : "hafta";

  const [{ locale, t }, session] = await Promise.all([getI18n(), auth()]);
  // Sorgu işlem günüyle, Bugün ve Yarın rozetleri okurun günüyle.
  const now = new Date();
  const today = todayEt(now);
  const readerToday = zoneDateKey(now, displayZone(locale));
  const W = t.analysisVisuals.watch;

  if (!session?.user?.id) {
    return (
      <MotionExperience className={styles.page}>
        <ScrollProgress />
        <DirectoryHeader
          section="/bilancolar"
          title={t.analysis.title}
          description={t.directory.analysisDescription}
          tabs={<EarningsTabs active="watchlist" t={t} inHeader />}
        />
        {/* BOŞ DURUM TEK CÜMLE + YOL (21 Aralık 2026). Panelin h2'si
            (25 Ekim kuralı) artık boş durumun kendi başlığı; sekmenin ne
            yaptığını söylüyor, giriş ve Şirketler'e iki yol veriyor. */}
        <WatchEmpty
          title={W.signedOutTitle}
          hint={W.hint}
          actions={
            <>
              <ButtonLink href="/giris?devam=/bilancolar/takip" variant="primary" size="sm">
                {t.nav.signIn}
              </ButtonLink>
              <ButtonLink href="/sirketler" size="sm">
                {W.browse}
              </ButtonLink>
            </>
          }
        />
      </MotionExperience>
    );
  }

  const userSymbols = await getUserSymbols(session.user.id);
  const watchSet = new Set(userSymbols);
  /* Değişkene çıkarıldı: aralığın bitiş günü başlıktaki künyede de yazıyor. */
  const rangeEnd = addEtDays(today, RANGES[range]);

  /* Oy tahtası ve yılın isabeti aynı turda (24 Ekim): ikisi de takvimi
     beklemiyor. İsabet künyesi kapağın ölçü ızgarasına üçüncü ölçü olarak
     giriyor — "okurun bu yılki bilanço tahmin karnesi" bu sekmenin
     kişisel sorusu. Tablo yoksa ya da hiç puanlanmış oy yoksa basılmıyor. */
  const year = Number(today.slice(0, 4));
  const [analyses, calendar, badges, voteBoard, holidays, record] = await Promise.all([
    userSymbols.length > 0
      ? getAnalyses(locale, { limit: 20, symbols: userSymbols }).then(withFirstSession)
      : Promise.resolve([]),
    getEarningsBetweenResult(today, rangeEnd),
    /* Aralık VERİLMİYOR: bu ekranda rozet hem takvim satırlarına hem de
       geçmiş analiz listesine bağlanıyor, ikincisi takvim penceresinin
       dışında kalıyor. Sembol sayısı zaten takip listesiyle sınırlı.
       TAKİP LİSTESİYLE, TAKVİMİN SEMBOLLERİYLE DEĞİL (20 Ekim): iki liste
       de takip listesinin alt kümesi, yani rozet sorgusu onları beklemeden
       aynı turda koşuyor — bir Neon turu (~120 ms) ilk bayttan düştü. */
    getAnalysisBadges(userSymbols, locale),
    getVoteBoard(session.user.id, today, rangeEnd),
    getHolidays(),
    getVoteAccuracy(session.user.id, year),
  ]);
  const accuracy = record.available ? record.accuracy : null;
  const accuracyPct = accuracy ? accuracyPercent(accuracy) : null;

  const rows = calendar.ok ? calendar.rows.filter((row) => watchSet.has(row.symbol)) : [];
  const symbolList = [
    ...new Set([...rows.map((r) => r.symbol), ...analyses.map((r) => r.symbol)]),
  ];
  const meta = await getSymbolNames(symbolList);

  const analysisRows = analyses.map((analysis) =>
    toAnalysisRowView(analysis, meta[analysis.symbol], locale, t),
  );

  const rangeHref = (key: RangeKey) =>
    key === "ay" ? "/bilancolar/takip?aralik=ay" : "/bilancolar/takip";

  return (
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      {/* KAPAĞIN SAĞI BOŞTU. Bilançolar ekranının öteki iki sekmesi
          `visual` yuvasını dolduruyor (takvimde öne çıkanlar, analizlerde
          görüş dağılımı); bu sekme boş bırakıyordu ve aynı ekranın üç
          görünümünden biri yarım duruyordu. Üç sayı da sayfada zaten
          hesaplı, yeni sorgu yok. */}
      <DirectoryHeader
        section="/bilancolar"
        title={t.analysis.title}
        description={t.directory.analysisDescription}
        tabs={<EarningsTabs active="watchlist" t={t} inHeader />}
        /* Anahtar takvim sekmesiyle aynı yerde: başlığın sağ üstünde. */
        control={
          <Segment>
            {(["hafta", "ay"] as const).map((key) => (
              <SegmentItem
                key={key}
                href={rangeHref(key)}
                active={range === key}
              >
                {key === "hafta" ? t.earnings.rangeWeek : t.earnings.rangeMonth}
              </SegmentItem>
            ))}
          </Segment>
        }
        visual={
          <dl className={styles.metrics}>
            <div>
              <dt>{t.directory.followedCompanies}</dt>
              <dd className="numeral">{userSymbols.length}</dd>
            </div>
            {calendar.ok && (
              <div>
                <dt>{t.directory.scheduledReports}</dt>
                <dd className="numeral">{rows.length}</dd>
              </div>
            )}
            {/* İSABET KÜNYESİ (24 Ekim) — puanlanmış oy varsa. Sayı kesir
                ("7/10"); yüzde ancak beş puanlanmış oyda (gerekçe
                `ACCURACY_MIN_FOR_PERCENT`). Bekleyen oylar sayının
                dışında; sayısı şirketin bilanço sayfasındaki künyede. */}
            {accuracy && accuracy.scored > 0 && (
              <div>
                <dt>{t.earningsSeason.vote.accuracy.replace("{year}", String(year))}</dt>
                <dd className="numeral">
                  {t.earningsSeason.vote.accuracyValue
                    .replace("{correct}", String(accuracy.correct))
                    .replace("{scored}", String(accuracy.scored))}
                  {accuracyPct !== null && (
                    <span className="text-small text-muted"> · {formatPercentPlain(accuracyPct, locale, 0)}</span>
                  )}
                </dd>
              </div>
            )}
            {/* ÜÇÜNCÜ ÖLÇÜ KALDIRILDI. `analyses` bir LİSTE ve tavanı yirmi:
                yirmiden fazla analizi olan bir takip listesinde sayı yirmide
                donup kalırdı ve kapakta bir TOPLAM gibi okunurdu. Gerçek
                toplamı veren bir sayım yok; olmayan bir sayıyı göstermektense
                iki ölçüyle kalmak doğru. */}
          </dl>
        }
      >
        {
          /* Aralık künyesi takvim sekmesindekiyle aynı — iki ekran aynı
             segmenti kullanıyor, biri söyleyip öteki susmamalı. */
          <p className={`${styles.calendarRange} figure`}>
            {formatEtDateCompact(today, locale)} –{" "}
            {formatEtDateCompact(rangeEnd, locale)}
          </p>
        }
      </DirectoryHeader>

      {userSymbols.length === 0 ? (
        <WatchEmpty
          title={W.emptyTitle}
          hint={W.hint}
          actions={
            <ButtonLink href="/sirketler" variant="primary" size="sm">
              {W.browse}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <section className={watchStyles.section}>
            <div className={watchStyles.sectionHead}>
              <h2 className={watchStyles.sectionTitle}>{W.upcomingTitle}</h2>
            </div>
            {!calendar.ok ? (
              <Panel>
                <DataError message={t.earningsWeek.errorTitle} hint={t.common.noDataHint} />
              </Panel>
            ) : rows.length === 0 ? (
              /* Panel içi tek satırlık boşluk: sahne yok (arayuz.md). */
              <Panel>
                <EmptyState compact title={W.noUpcoming} />
              </Panel>
            ) : (
              <EarningsCalendar
                rows={rows}
                meta={meta}
                watchSet={watchSet}
                badges={badges}
                today={readerToday}
                locale={locale}
                t={t}
                vote={voteBoard.available ? { board: voteBoard, holidays, now: new Date() } : undefined}
                holidays={holidays}
              />
            )}
            {/* TAKVİM ABONELİĞİ (14 Kasım 2026): okurun takip listesindeki
                sembollerle kurulmuş bilanço akışı. Takvim bölümünün dibinde,
                seçili aralıkta bilanço olmasa da basılıyor — abonelik
                ekrandaki haftayı değil önümüzdeki ayları taşır. Akış
                herkese açık ve adresle tanımlı (belirteç yok), liste
                adreste; tavanı aşan listede ilk kırk sembol alınır ve ipucu
                bunu söyler (`lib/calendar-feed.ts`). Bileşen
                `components/calendar/`ta: iki ekranın ortağı. */}
            <CalendarSubscribe
              {...feedUrls({ kind: "bilanco", locale, symbols: userSymbols })}
              labels={{ subscribe: t.calendarFeed.subscribe, copy: t.calendarFeed.copy, copied: t.calendarFeed.copied }}
              hint={
                userSymbols.length > FEED_MAX_SYMBOLS
                  ? t.calendarFeed.earningsHintCapped.replaceAll("{max}", String(FEED_MAX_SYMBOLS))
                  : t.calendarFeed.earningsHint
              }
            />
          </section>

          {/* Analiz yoksa bölüm HİÇ basılmıyor: "henüz analiz yok" kutusu
              her takip listesinde, her gün aynı vaadi tekrarlıyordu; yaklaşan
              bilanço açıklanınca analizi bu listeye kendiliğinden düşer. */}
          {analyses.length > 0 && (
            <section className={watchStyles.section}>
              <AnalysisTable
                rows={analysisRows}
                labels={analysisTableLabels(t)}
                heading={<h2 className={watchStyles.sectionTitle}>{W.analysesTitle}</h2>}
              />
              {/* Tablo her satırda `data-cc` basıyor; kaydı Analizler
                  sekmesi bırakıyordu, bu sekme bırakmıyordu ve aynı tablo
                  burada kart açmıyordu (28 Eylül denetimi). Kotasyonu kart
                  kendisi soruyor, akışla iniyor. */}
              <Suspense fallback={null}>
                <CompanyCards symbols={analysisRows.map((row) => row.symbol)} />
              </Suspense>
            </section>
          )}
        </>
      )}
    </MotionExperience>
  );
}
