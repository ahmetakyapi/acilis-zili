import { withFirstSession } from "@/lib/first-session";
import { PageShare } from "@/components/article/PageShare";
import { QueryTransition } from "@/components/layout/QueryTransition";
import { redirect } from "next/navigation";
import { GuideHint } from "@/components/article/GuideHint";
import { auth } from "@/auth";
import { isSecondaryShareClass } from "@/db/seed/indices";
import { DataError, EmptyState, Panel, PanelHeader, Segment, SegmentItem } from "@/components/ui/primitives";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import { EarningsHorizon } from "@/components/earnings/horizon/EarningsHorizon";
import { EarningsMonth } from "@/components/earnings/month/EarningsMonth";
import { WeekAgenda } from "@/components/earnings/agenda/WeekAgenda";
import styles from "@/components/motion/DirectoryExperience.module.css";
import takvim from "./takvim.module.css";
import { cn } from "@/lib/utils";
import { EarningsCalendar } from "@/components/earnings/EarningsCalendar";
import { EarningsTabs } from "@/components/earnings/EarningsTabs";
import { RecentAnalysesStrip } from "@/components/earnings/RecentAnalysesStrip";
import {
  getAnalyses,
  getAnalysisBadges,
  getEarningsBetweenResult,
  getHolidays,
  getSymbolNames,
  getUserSymbols,
} from "@/lib/data";
import { getVoteBoard } from "@/lib/earnings-vote-data";
import { currentWeekStart, parseWeekParam } from "@/lib/earnings-week";
import { HORIZON_NAV_WEEKS } from "@/lib/earnings-horizon";
import { getEarningsWeek } from "@/lib/earnings-week-data";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { displayZone, zoneDateKey } from "@/lib/session-clock";
import { getI18n } from "@/lib/i18n";

import { pageMetadata } from "@/lib/page-meta";

/* Paylaşım künyesi. Sayfa kendi başlığını vermediğinde Next kökteki
   varsayılanı miras alıyor ve her bölüm linki aynı metinle
   paylaşılıyordu. OG kartının kısa cümlesi ayrı duruyor (kartta). */
export const generateMetadata = pageMetadata({
  path: "/bilancolar",
  /* ARAMA NİYETİ (25 Ekim). Search Console'da sayfanın sorguları
     "bugün gelen bilançolar" (24 gösterim, sıra 56), "şirket bilançoları",
     "yeni açıklanan bilançolar"; başlık yalnız "Bilançolar" diyordu.
     Başlık ekranın gerçekten gösterdiğini söylüyor: bugünden başlayan
     haftalık takvim, açılış öncesi / kapanış sonrası penceresi ve
     beklentiler. Ekrandaki h1 değişmedi. */
  tr: {
    title: "Bilanço Takvimi: Bugün ve Bu Hafta Gelen Bilançolar",
    description:
      "ABD'de bugün ve bu hafta bilanço açıklayan şirketler: açılış öncesi mi kapanış sonrası mı, gelir ve hisse başına kâr beklentileriyle.",
  },
  en: {
    title: "Earnings Calendar: Who Reports Today and This Week",
    description:
      "US companies reporting earnings today and this week: before the open or after the close, with revenue and EPS estimates.",
  },
});

/**
 * Bilançolar · Takvim sekmesi.
 *
 * Kapak (sekmeler + Hafta/Ay anahtarı), görünümün ana görseli (Hafta:
 * ufuk / telefon ajandası, Ay: ay ızgarası; gerekçe aşağıda "GÖRÜNÜME GÖRE
 * TEK ANA GÖRSEL") ve gün gün liste. Liste mantığı
 * `components/earnings/EarningsCalendar.tsx` içinde, takip sekmesiyle
 * paylaşılıyor.
 */

/** Hafta/Ay segmenti — mockup'taki iki seçenek. */
const RANGES = {
  hafta: 6,
  ay: 29,
} as const;
type RangeKey = keyof typeof RANGES;

/** Takvimin üstündeki "Son Yazılan Analizler" şeridinin kart sayısı. */
const RECENT_ANALYSES = 8;

/** İki pazartesi arasındaki hafta sayısı (UTC günleri; yaz saati etkilemez). */
function weeksBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (7 * 86_400_000));
}

export default async function EarningsPage(props: PageProps<"/bilancolar">) {
  const search = await props.searchParams;
  const range: RangeKey = search.aralik === "ay" ? "ay" : "hafta";

  /* Favori filtresi artık kendi sekmesi. Eski bağlantılar (paylaşılmış URL,
     yer imi) ölmesin diye parametre oraya yönlendiriliyor. */
  if (search.f === "favoriler") {
    redirect(range === "ay" ? "/bilancolar/takip?aralik=ay" : "/bilancolar/takip");
  }

  // İki bağımsız okuma tek turda (28 Kasım, performans denetimi).
  const [{ locale, t }, session] = await Promise.all([getI18n(), auth()]);
  // Sorgu işlem günüyle, Bugün ve Yarın rozetleri okurun günüyle.
  const now = new Date();
  const today = todayEt(now);
  const readerToday = zoneDateKey(now, displayZone(locale));
  /* UFKUN HAFTASI ADRESTEN (8 Kasım, sahibinin isteği: "hafta hafta
     gezebilelim"). `?hafta=` Haftalık sekmeyle aynı parametre ve aynı
     ayrıştırıcı; sınır dışındaki tarih (`HORIZON_NAV_WEEKS`) varsayılana
     düşer. İlk sürümde yalnız ufuk değişiyor, altındaki liste ve oylama
     bugünden başlıyordu. 13 Aralık'ta beş gün birden açılınca listenin
     de gezilen haftaya ait olması gerekiyor, yoksa okur aşağı kaydırınca
     başka bir haftaya düşüyor. */
  const thisMonday = currentWeekStart(today);
  const askedWeek = typeof search.hafta === "string" ? parseWeekParam(search.hafta) : null;
  const horizonMonday =
    askedWeek && Math.abs(weeksBetween(thisMonday, askedWeek)) <= HORIZON_NAV_WEEKS
      ? askedWeek
      : thisMonday;

  /* İki sorgu BİRBİRİNE BAĞLI DEĞİL ama sıralı bekleniyordu: takvim
     dönmeden takip listesi istenmiyordu ve sayfada Suspense sınırı da
     olmadığı için iki ardışık Neon turu doğrudan ilk bayta biniyordu.

     DÖRT OKUMA TEK TURDA (20 Ekim). Aynı zincir iki tur daha taşıyordu:
     rozetler takvimin sembol listesini bekliyordu (oysa aralık verilince
     sembol süzgeci gereksiz — `getAnalysisBadges` künyesi) ve şeridin
     `getAnalyses`i ancak sayfa gövdesi döndükten sonra başlıyordu (şerit
     kendi verisini çeken bir sunucu bileşeniydi). Neon'a her tur ~120 ms;
     kritik yol üç turdan bire indi. Adlar önbellekli tablodan, tek listeyle. */
  // Hafta sonu ufuk gelecek pazartesiye geçer. Bugünün ve pazarın
  // açıklamalarını kaybetmeden önümüzdeki beş iş gününün tamamını al.
  const rangeStart = horizonMonday === thisMonday && today < thisMonday ? today : horizonMonday;
  const rangeEnd = addEtDays(rangeStart, RANGES[range]);
  /* OY TAHTASI AYNI TURDA (24 Ekim). Okurun oyları ve dağılımlar takvimin
     satırlarını beklemiyor: oy satırı kendi rapor tarihini taşıyor, aralık
     yetiyor (`getVoteBoard`). Yalnız oturum açıkken; kartta oy butonu
     üyeye özel. Tablo yoksa `available: false` ve kartlar eski hâliyle. */
  const userId = session?.user?.id ?? null;
  /* UFKUN HAFTASI AYNI TURDA (25 Ekim). Haftalık sekmenin okuması
     (`getEarningsWeek`: takvim + tatiller, ardından adlar) kendi iki
     turunu bu dalda koşuyor; sayfanın kritik yolu (takvim → adlar) da iki
     tur, yani ufuk ilk baytı geciktirmiyor. Ufuk 21 Aralık 2026'dan beri
     karne istemiyor (sağlayıcı çağrısı yok; gerekçe `EarningsHorizon.tsx`).
     Ufuk ve telefon ajandası yalnız "Hafta"da çizildiği için (aşağıda)
     "Ay"da bu okuma hiç yapılmıyor (21 Aralık 2026). */
  /* Gün kartlarının adları yalnız takvime bağlı. Haftanın kendi adları
     ya da analizler dönünceye dek ikinci turu bekletme. Analiz şeridi
     şirket adını kendi kaydından, logosunu yerel depodan alıyor. */
  const calendarRequest = getEarningsBetweenResult(rangeStart, rangeEnd);
  const [calendar, userSymbols, badges, recent, voteBoard, holidays, week, meta] = await Promise.all([
    calendarRequest,
    userId ? getUserSymbols(userId) : Promise.resolve([]),
    getAnalysisBadges(null, locale, { from: rangeStart, to: rangeEnd }),
    getAnalyses(locale, { limit: RECENT_ANALYSES }).then(withFirstSession),
    userId ? getVoteBoard(userId, rangeStart, rangeEnd) : Promise.resolve(null),
    /* TATİLLER HERKESE (10 Kasım): baş kartın seans şeridi kapanış zilini o
       günün kapanışından yazıyor (yarım gün). Yeni tur değil: `getHolidays`
       `cache()` sarılı; Hafta görünümünde `getEarningsWeek` de aynısını
       çağırıyor. Ay ızgarası tatil hücresini buradan tarar. */
    getHolidays(),
    range === "hafta" ? getEarningsWeek(horizonMonday, locale) : Promise.resolve(null),
    calendarRequest.then((result) => getSymbolNames(result.ok ? result.rows.map((row) => row.symbol) : [])),
  ]);

  // Gün bağlantısı ve hedefi aynı şirketleri sayar. Ufukta ikinci pay
  // sınıfı (GOOG, BRK.A…) elendiği için günlük listede de aynı süzgeç var.
  const rows = calendar.ok ? calendar.rows.filter((row) => !isSecondaryShareClass(row.symbol)) : [];

  // Görselde gezilen haftayı, alttaki listenin aralığı değişince de koru.
  const rangeHref = (key: RangeKey) => {
    const params = new URLSearchParams();
    if (horizonMonday !== thisMonday) params.set("hafta", horizonMonday);
    if (key === "ay") params.set("aralik", "ay");
    return params.size ? `/bilancolar?${params}` : "/bilancolar";
  };

  /* ARALIK ANAHTARI TEK YERDE: kapağın sağında, telefonda da başlık
     satırında (1 Ocak 2027, `takvim.module.css`). 21 Aralık 2026'ya dek listenin başında (telefon) ve
     sonunda da çiziliyordu; üç ayrı denetim sahibinin "gereksiz detaylar"
     sözüne giriyordu. `SegmentItem` `scroll={false}` taşır: aralık
     değişince sayfa başa fırlamaz. */
  const anahtar = (
    <Segment>
      {(["hafta", "ay"] as const).map((key) => (
        <SegmentItem key={key} href={rangeHref(key)} active={range === key}>
          {key === "hafta" ? t.earnings.rangeWeek : t.earnings.rangeMonth}
        </SegmentItem>
      ))}
    </Segment>
  );

  return (
    /* ≥1600'DE BÖLÜM ARALIĞI 16 (25 Ekim, doğrulama turu): 1920×1080'de
       listenin ilk gün başlığı ilk ekranın dışındaydı; aralık 24 → 16. */
    <MotionExperience className={cn(styles.page, "min-[100rem]:[--page-section-gap:16px]")}>
      <ScrollProgress />
      {/* BAŞLIK BÖLÜMÜN ADI, SEKME GÖRÜNÜMÜN ADI. Burada "Bilanço Takvimi"
          yazıyordu ve hemen altındaki sekme çubuğunda "Takvim" duruyordu —
          aynı şey iki kez. Öteki iki sekmede ise başlık "Bilançolar" idi,
          yani okuyucu sekme değiştirdiğinde ekrandaki başlık değişiyor ama
          hangi görünümde olduğunu söylemiyordu. Üçü de artık bölüm adını
          taşıyor; alt başlık bu sekmenin ne gösterdiğini anlatmaya devam
          ediyor. */}
      <DirectoryHeader
        section="/bilancolar"
        className={takvim.head}
        shareInTitle
        share={<PageShare compactOnMobile align="right" path="/bilancolar" title={t.analysis.title} locale={locale} t={t} />}
        title={t.analysis.title}
        /* ANAHTAR BAŞLIĞIN SAĞ ÜSTÜNDE. Açıklamanın altında kendi satırında
           duruyordu; ekranın tek denetimi ve ekran düzeni kuralı onu üst
           künyenin sağına koyuyor. */
        control={anahtar}
        tabs={<EarningsTabs active="calendar" t={t} inHeader />}
      />

      {/* SON ANALİZLER TAKVİMİN ÜSTÜNDE (1 Ocak 2027, sahibinin isteği: "Bu
          ekranda son bilanço analizleri de yazsın"). Eski yeri listenin
          sonuydu, çünkü ufukla günlerin arasındayken 390'da ilk günü 1.689
          piksele itiyordu; sonuç, sahibinin şeridi hiç görmemesi oldu.
          Şimdi kapağın hemen altında ve telefonda tek sıra kayan kart (boyu
          ≤ 170): kapak da kısaldığı için haftanın günleri 390×844'te yine
          ilk ekranda. Hafta ve Ay görünümünde aynı yerde. */}
      <RecentAnalysesStrip rows={recent} t={t} locale={locale} />

      {/* SEKME ÇUBUĞU KAPAĞIN İÇİNDE (25 Ekim). Kapak, sekmeler ve Hafta/Ay
          anahtarı tek kompakt bant (`DirectoryHeader` → `tabs`, `control`);
          görünümler arası geçiş ilk ekranda kalır. 25 Ekim–29 Kasım arası
          ufuk ve gün listesi ölçüm günlükleri (1280/1440/1920 ilk ekran,
          390 mobil, kompakt tur) artık var olmayan düzenlere ait; git
          geçmişinde. Geçerli gerekçeler bileşenlerinin başında.

          GÖRÜNÜME GÖRE TEK ANA GÖRSEL (21 Aralık 2026, sahibinin sözü:
          "Buralar falan da cok kotu aylik da haftalik da falan hepsi tekrar
          kurgulanmali"):
            - Hafta: geniş ekranda Haftanın Bilanço Ufku
              (`components/earnings/horizon/`), < 768'de telefon ajandası
              (`WeekAgenda`, 19 Aralık 2026 mobil tur 3: "bir bakışta haftayı
              anlayamıyoruz"); ajanda haftanın listesinin kendisi olduğundan
              telefonda gün listesi gizli (`takvim.module.css`).
            - Ay: ufuk ve ajanda BASILMAZ; yerine her genişlikte Ayın Bilanço
              Takvimi ızgarası (`components/earnings/month/`), altında gün
              gün liste. Takvim Yoğunluğu çubukları (`EarningsActivity`,
              hafta toplamı) kalktı: hangi GÜNÜN kalabalık olduğunu ve o gün
              kimin açıkladığını söylemiyordu. */}
      {range === "hafta" && week && (
        <>
          <div className={takvim.wide}>
            <EarningsHorizon
              week={week}
              today={today}
              readerToday={readerToday}
              listedDays={new Set(rows.map((row) => row.reportDate))}
              locale={locale}
              t={t}
            />
          </div>
          <WeekAgenda
            className={takvim.phone}
            week={week}
            today={today}
            readerToday={readerToday}
            watchSet={new Set(userSymbols)}
            badges={badges}
            locale={locale}
            t={t}
          />
        </>
      )}
      {range === "ay" && rows.length > 0 && (
        <EarningsMonth
          rows={rows}
          meta={meta}
          holidays={holidays}
          from={rangeStart}
          to={rangeEnd}
          readerToday={readerToday}
          locale={locale}
          t={t}
        />
      )}

      <div className={takvim.list} data-range={range}>
      <QueryTransition label={t.common.loading}>
      {!calendar.ok ? (
        <Panel>
          <PanelHeader title={t.earnings.tabCalendar} />
          <DataError message={t.earningsWeek.errorTitle} hint={t.common.noDataHint} />
        </Panel>
      ) : rows.length === 0 ? (
        <Panel>
          <EmptyState title={t.earnings.empty} scene="chart" />
        </Panel>
      ) : (
        <EarningsCalendar
          rows={rows}
          meta={meta}
          watchSet={new Set(userSymbols)}
          badges={badges}
          today={readerToday}
          locale={locale}
          t={t}
          vote={voteBoard?.available ? { board: voteBoard, holidays, now: new Date() } : undefined}
          holidays={holidays}
        />
      )}

      </QueryTransition>
      </div>

      {/* HAFTALIK ARTIK KENDİ SEKMESİ (29 Eylül). Burada tek satırlık bir
          "Haftalık Takvim Görseli" bağlantısı vardı; haftalık sayfa o zaman
          sekme değil, takvimin paylaşılacak bir çıktısıydı. Sekme çubuğu
          artık aynı yere gidiyor ve bağlantı ikinci bir kapı olarak kalırdı:
          kaldırıldı, liste bir satır yukarı çıktı. */}
      <GuideHint
        headerArt="bilancolar"
        label={t.guide.contextLabel}
        locale={locale}
        slugs={["bilanco", "degerleme"]}
        className="pt-1"
      />
    </MotionExperience>
  );
}
