import { PageShare } from "@/components/article/PageShare";
import { QueryTransition } from "@/components/layout/QueryTransition";
import { redirect } from "next/navigation";
import { GuideHint } from "@/components/article/GuideHint";
import { auth } from "@/auth";
import { isSecondaryShareClass } from "@/db/seed/indices";
import { DataError, EmptyState, Panel, PanelHeader, Segment, SegmentItem } from "@/components/ui/primitives";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import { EarningsActivity } from "@/components/earnings/EarningsActivity";
import { EarningsHorizon } from "@/components/earnings/horizon/EarningsHorizon";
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
 * Ekranın kendisi mockup 4d'den beri değişmedi; katman mantığı artık
 * `components/earnings/EarningsCalendar.tsx` içinde ve takip sekmesiyle
 * paylaşılıyor. Buraya eklenen tek şey sekme çubuğu ve satırlara düşen
 * analiz rozetleri.
 */

/** Hafta/Ay segmenti — mockup'taki iki seçenek. */
const RANGES = {
  hafta: 6,
  ay: 29,
} as const;
type RangeKey = keyof typeof RANGES;

/** Takvimin üstündeki "son yazılan analizler" şeridinin çip sayısı. */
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
     tur, yani ufuk ilk baytı geciktirmiyor. Karne sağlayıcıdan ve
     beklenmiyor (`EarningsHorizon` → `loadHorizonKarne`). */
  /* Gün kartlarının adları yalnız takvime bağlı. Haftanın kendi adları
     ya da analizler dönünceye dek ikinci turu bekletme. Analiz şeridi
     şirket adını kendi kaydından, logosunu yerel depodan alıyor. */
  const calendarRequest = getEarningsBetweenResult(rangeStart, rangeEnd);
  const [calendar, userSymbols, badges, recent, voteBoard, holidays, week, meta] = await Promise.all([
    calendarRequest,
    userId ? getUserSymbols(userId) : Promise.resolve([]),
    getAnalysisBadges(null, locale, { from: rangeStart, to: rangeEnd }),
    getAnalyses(locale, { limit: RECENT_ANALYSES }),
    userId ? getVoteBoard(userId, rangeStart, rangeEnd) : Promise.resolve(null),
    /* TATİLLER HERKESE (10 Kasım): baş kartın seans şeridi kapanış zilini o
       günün kapanışından yazıyor (yarım gün). Yeni tur değil: `getHolidays`
       `cache()` sarılı ve aşağıdaki `getEarningsWeek` zaten çağırıyor. */
    getHolidays(),
    getEarningsWeek(horizonMonday, locale),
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

  /* Aralık anahtarı İKİ YERDE ve aynı düğüm iki kez çiziliyor — markup
     kopyalanmıyor. Sayfanın altındaki gerekçe aşağıda. */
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
    /* ≥1600'DE BÖLÜM ARALIĞI 16 (25 Ekim, doğrulama turu): gerekçe ve
       ölçüm aşağıdaki "SEKME ÇUBUĞU KAPAĞIN İÇİNDE" yorumunda. */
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
        /* 390 px'de iki satır olan sıralama notu ufkun "Nasıl Okunur"
           alanında. Hafta, ay, sekme ve paylaşım burada kalır. */
        /* ANAHTAR BAŞLIĞIN SAĞ ÜSTÜNDE. Açıklamanın altında kendi satırında
           duruyordu; ekranın tek denetimi ve ekran düzeni kuralı onu üst
           künyenin sağına koyuyor. Telefonda başlık kartı 68 piksel
           kısalıyor. */
        control={anahtar}
        tabs={<EarningsTabs active="calendar" t={t} inHeader />}
      />

      {/* SEKME ÇUBUĞU KAPAĞIN İÇİNDE (25 Ekim, ikinci tur). Kapakla sekme
          kartı tek kompakt bantta birleşti (`DirectoryHeader` → `tabs`) ve
          ufuk sıkılaştı (gerekçe `EarningsHorizon.module.css` başında).
          Ölçüldü (TR/EN, açık/koyu): kapak + sekme 156 + 24 + 60 → 114
          piksellik bant; ufuk ızgarası 1280×800'de 457–1150 → 312–746,
          1440×900'de 460–1011 → 317–751 (iki pencere beş gün ilk ekranda);
          390'da ızgara 603 → 488. 1920×1080'de takvim listesinin üst kenarı
          y=1034 (ilk ekranın alt sınırı piyasa şeridiyle 1043).

          ≥1600 SIKILAŞTIRMASI (25 Ekim, doğrulama turu). 1920×1080'de ilk
          gün başlığı ("26 Ekim Pazartesi") TR 1048–1090, EN 1066–1108 —
          ilk ekranın dışında. Bölüm aralığı 24 → 16, analiz şeridi 74 → 62,
          okuma satırının karnesi iki sütun ve künye tek tavansız satır
          (`EarningsHorizon.module.css` sonu). Ölçüldü (TR/EN, açık/koyu):
          başlık 979–1021, 22 piksel payla ilk ekranda. 1440 ve 1280 aynı
          (şerit 971 / 966, ufuk tamamı ilk ekranda), 390 değişmedi.

          MOBİL TURU (25 Ekim, sahibinin iPhone ekranları). Telefonda
          kapak açıklaması tek satır ve anahtar dar (`takvim.module.css`),
          tepe cümlesi kısa ("Bu hafta 963 bilanço var; …", iki satır),
          gün seçici karoları 88 → 62 piksel, okuma şeridi sıkı
          (`EarningsHorizon.module.css`). Ölçüldü (TR/EN, açık/koyu, ilk
          ekran 390×844'te 765): kapak 85–245 → 85–220; cümle üç satır →
          iki (390: 319–392 → 294–339); Açılış Öncesi 491–605 → 417–532,
          Kapanış Sonrası 605–720 → 532–647; 360×780'de Kapanış Sonrası
          605–794 → 529–717 (ilk karo sırası ilk ekranda). Masaüstü
          değişmedi. Yatay taşma 0, CLS 0.

          KART TURU (25 Ekim, üçüncü tur; gerekçe
          `EarningsHorizon.module.css` başında). Ufuk paneli (TR/EN,
          açık/koyu, üst–alt kenar): 1280×800'de 231–942 → 231–820 ve
          okuma şeridi 756–852 → 709–761 (ilk ekranın sınırı 763: şerit
          artık tam görünüyor); 1440×900'de 236–947 → 236–843, künye dahil
          tamamı ilk ekranda; 768'de 597 → 473; 390'da 976 → 729 (EN 764).
          Satırlar 155 / 155 / 68 → 143 / 143 / 49 (1280), 152 / 152 / 49
          (1440); yatay taşma 0, CLS 0.

          TAŞMA TURU (31 Ekim; gerekçe `HorizonGrid.tsx` başında ve
          `RecentAnalysesStrip.module.css`). Ölçüldü (TR, açık/koyu, 1440):
          eksen 104 → 127 piksel (`max-content`), hap taşması 23 → 0;
          kartlar 50×68 + 104×44 iki biçim → tek biçim 49×71; ufuk paneli
          468 → 509 (saati belirsiz satırı 52 → 87). Analiz şeridi: kayan
          1010'luk kap (içerik 1991, SNDK yarım) → 1270'lik ızgarada dört
          tam çip; 1024'te üç, 390'da kaydırma. 390/1024/1440'ta yatay
          taşma ve kutudan taşan öğe 0.

          KOMPAKT TUR (29 Kasım, sahibinin sözü, canlı 1440: "çok karışık
          duruyor; logosuz şirketlere çok yer vermeyelim; daha görselliğe
          önem vermemiz lazım; böyle kompakt durması da önemli"). Ufukta ve
          gün listesinde kart/karo yalnız logolu (listede de büyük)
          şirkete; "+N" küçük hap; oy tek satır segment. Gerekçeler
          `EarningsHorizon.tsx`, `EarningsCalendar.tsx`, `EarningsVote.tsx`.
          Ölçüldü (sahte veri, hafta sonu, oturumlu, TR): sayfa boyu 1440'ta
          5055 → 4059, 1024'te 6549 → 5373, 768'de 7353 → 6162, 390'da
          9870 → 8445, 360'ta 10153 → 8904; ufuk ızgarası 1440'ta 535 → 388.

          TELEFONDA TEK BAKIŞ (29 Kasım, Tur 9; sahibinin sözü, 390 ekran
          görüntüsüyle: "Burası bana çok karmaşık geliyor"). Gün listesinde
          saat karosu (çip + nokta izi + "~00:00 TR" yerine), telefonda mini
          kart da baş satır düzeninde, "Diğer Açıklayanlar" pencere başına
          tek satır, oy hafif segment, kart iç payı panellerle aynı (16).
          Gerekçeler `EarningsCalendar.tsx` ("SAAT KAROSU", "ÖLÇÜLER TEK
          LİSTE"), `AlsoReporting.tsx`, `EarningsVote.module.css`; ölçüm
          `EarningsCalendar.module.css` sonunda (390'da 8445 → 8389).

          Önceki tur: SEKME ÇUBUĞU BAŞLIĞIN HEMEN ALTINDA. Kapak yoğunluk
          grafiğini ve öne çıkanları da taşıyordu: telefonda 735 piksel ve
          sekme çubuğu y=836'da, yani dört görünüm arasındaki geçiş ilk
          ekranda hiç görünmüyordu (1280'de 462). İkisi kapaktan çıkıp
          sekmenin altına, kendi `PanelHeader`lı panellerine indi; kapak
          yalnız başlık, tek denetim ve açıklama. Ölçüldü (TR, açık/koyu):
          390'da kapak 199, sekme 836 → 300; 1280'de sekme 462 → 265. */}

      {/* HAFTANIN BİLANÇO UFKU SEKMENİN ALTINDA (25 Ekim). Burada iki
          panel vardı: takvim yoğunluğu (gün başına bilanço sayısı) ve
          "Takvimde Öne Çıkanlar" (en büyük üç şirket). İkisi tek görselde:
          günler × pencere ızgarası, karo alanı piyasa değeri, gün başlığında
          günün tüm açıklayanlarının sayısı ve yoğunluk çizgisi (gerekçe
          `components/earnings/horizon/EarningsHorizon.tsx`). Kart listesi
          ve oylama ızgaranın altında, değişmeden. Sekme çubuğu yine
          başlığın hemen altında. */}
      {/* TELEFONDA HAFTALIK AJANDA (19 Aralık 2026, mobil tur 3; sahibinin
          sözü: "bir bakışta haftayı anlayamıyoruz, kayınca deneyim kötü").
          < 768'de ufuk ızgarası ve gün gün liste yerine tek akış: gün şeridi
          + seçili günün tam listesi (gerekçe `WeekAgenda.tsx`). Geniş
          ekranda ufuk ve liste değişmedi; ikisi CSS ile ayrılır
          (`takvim.module.css` → `.wide`, `.phone`). Ajanda haftanın tam
          takvimini zaten okunan `week`ten alır, yeni sorgu yok.
          Ölçüldü (sahte veri, 19 Aralık hafta sonu → 21–25 Aralık, TR,
          açık/koyu): sayfa boyu 390'da 8042 → 2859, 360'ta 2895; kapak
          114 → 102; gün şeridi y=319, beş karo ilk ekranda (390'da 64,
          360'ta 58 piksel, karoda taşma 0); yatay taşma 0; 1440 aynı
          (4263, ufuk + liste). */}
      <div className={takvim.wide}>
        <EarningsHorizon
          week={week}
          today={today}
          readerToday={readerToday}
          watchSet={new Set(userSymbols)}
          badges={badges}
          listedDays={new Set(rows.map((row) => row.reportDate))}
          extraQuery={range === "ay" ? "aralik=ay" : ""}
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
        extraQuery={range === "ay" ? "aralik=ay" : ""}
        locale={locale}
        t={t}
      />

      {/* AYLIK GÖRÜNÜMDE YOĞUNLUK ŞERİDİ KALIYOR. Ufuk bir iş haftası;
          "Ay" seçen okuyucunun sorusu dört haftanın hangisinin kalabalık
          olduğu ve o cevabı yalnız haftalara toplanmış yoğunluk grafiği
          veriyor. Haftalık görünümde ufkun gün başlıkları aynı sayıyı
          taşıdığı için orada basılmıyor. */}
      {range === "ay" && rows.length > 0 && (
        <EarningsActivity rows={rows} from={rangeStart} to={rangeEnd} locale={locale} t={t} />
      )}

      {/* ARALIK ANAHTARI TELEFONDA LİSTENİN BAŞINDA (19 Aralık 2026, mobil
          tur). 390'da başlık kartında "Hafta / Ay" hapı ile hemen altındaki
          "Takvim · Haftalık · Analizler · Takip" sekmeleri iki ayrı gezinme
          dili gibi üst üste duruyordu; üstelik anahtar ufku değil yalnız
          aşağıdaki listeyi yönetiyor. Telefonda kapakta yalnız sekmeler
          (`takvim.module.css`), anahtar yönettiği listenin tepesinde,
          künyesiyle. 640 ve üstünde kapaktaki yeri değişmedi. Liste boşken
          de basılır (inceleme bulgusu, 19 Aralık): kapaktaki anahtar
          telefonda gizli; boş ya da hatalı bir haftada aralığı değiştirecek
          başka denetim kalmıyordu. */}
      {/* Ajandalı telefonda haftalık liste ajandanın kendisi: anahtar ve
          liste yalnız "Ay" seçiliyken (19 Aralık 2026, mobil tur 3). Hafta
          görünümünde anahtar listenin sonundaki satırda kalır. */}
      <div className={takvim.listHead} data-range={range}>
        <span>{t.earnings.rangeLabel}</span>
        {anahtar}
      </div>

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

      {/* ARALIK ANAHTARI LİSTENİN ALTINDA DA. Haftalık listeyi sonuna kadar
          okuyan okuyucunun bir sonraki adımı aylık görünüm ama anahtar
          sayfanın en üstündeydi: devam etmek için ekranlarca yukarı
          kaydırmak gerekiyordu. Aynı düğüm burada da çiziliyor.

          Anahtar `scroll={false}` taşıyor (SegmentItem'ın kendi kararı), yani
          aralık değişince sayfa başa fırlamıyor: haftalık listenin sonundaki
          okuyucu aylık listede aşağı yukarı aynı tarihte kalıyor ve
          devamı altında açılıyor.

          Yalnızca liste DOLUYKEN çiziliyor — boş bir sayfada iki anahtar
          arasında sekiz piksel kalırdı. */}
      {rows.length > 0 && (
        <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4", takvim.listEnd)}>
          <p className="text-small text-muted">
            {range === "hafta"
              ? t.earnings.endOfWeekList
              : t.earnings.endOfMonthList}
          </p>
          {anahtar}
        </div>
      )}

      {/* HAFTALIK ARTIK KENDİ SEKMESİ (29 Eylül). Burada tek satırlık bir
          "Haftalık Takvim Görseli" bağlantısı vardı; haftalık sayfa o zaman
          sekme değil, takvimin paylaşılacak bir çıktısıydı. Sekme çubuğu
          artık aynı yere gidiyor ve bağlantı ikinci bir kapı olarak kalırdı:
          kaldırıldı, liste bir satır yukarı çıktı. */}
      {/* Son yazılanlar sekmeye tıklanmadan görünür. Ufukla günlerin
          arasında olunca 390 px'de ilk gün 1.689 px'e itiliyordu. Takvim
          tek akış, geçmiş bilançoların analizleri listenin sonunda. */}
      <RecentAnalysesStrip rows={recent} t={t} locale={locale} />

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
