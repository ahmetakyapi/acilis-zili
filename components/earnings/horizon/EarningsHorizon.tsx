import { DataError, Panel, PanelHeader } from "@/components/ui/primitives";
import { KarneStrip } from "@/components/earnings/KarneStrip";
import { dayLeaders, openingDay, reportWindow, selectedTile, WINDOWS, windowPreview, type ReportWindow } from "./selection";
import { HorizonWeekNav } from "./HorizonWeekNav";
import { analysisHref } from "@/lib/analysis";
import type { AnalysisBadge } from "@/lib/data";
import { earningsHref } from "@/lib/earnings-company";
import type { KarneMark } from "@/lib/earnings-horizon";
import { dayResult, peakCell, peakDay, tileScale, tileTierOf } from "@/lib/earnings-horizon";
import { loadHorizonKarne } from "@/lib/earnings-horizon-data";
import { currentWeekStart, dayLabel, epsSurprise, laneOf, WEEK_MAX_NAMES, weekRangeLabel, type ScheduleRow, type WeekLane } from "@/lib/earnings-week";
import type { EarningsWeek } from "@/lib/earnings-week-data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { SESSION_BOUNDS } from "@/lib/market-hours";
import { clockOf, timePair, zoneTag } from "@/lib/session-clock";
import { etDateParts, formatMoneyCompact, formatPrice } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import { HorizonGrid, LaneIcon, type HorizonDay, type HorizonLane, type HorizonTile } from "./HorizonGrid";
import styles from "./EarningsHorizon.module.css";

/**
 * HAFTANIN BİLANÇO UFKU — Bilançolar'ın zirvesi (25 Ekim).
 *
 * NEDEN: takvim sekmesi bir kart duvarıydı. Gün başına 927 piksel (1440,
 * ölçüldü), her kartta üç yalın sayı ve oy düğmeleri; "bu hafta neyi
 * izlemeliyim" sorusunun cevabı kartlar tek tek okunarak çıkıyordu. Kapakta
 * duran yoğunluk grafiği (kaç bilanço) ve "Öne Çıkanlar" (en büyük üç
 * şirket) cevabın iki yarısını iki ayrı panelde veriyordu.
 *
 * Ufuk ikisini tek görselde birleştiriyor: sütunlar gün, satırlar pencere
 * (açılış öncesi / kapanış sonrası), her hücrede o pencerede açıklayan
 * kayda değer şirketler (`getEarningsWeek` → haftalık sekmenin seçimi,
 * aynı kaynak). Kartlar büyükten küçüğe, büyük şirket çerçeveli
 * (`tileTierOf`; kart turunda boy tekleşti), altındaki dört parçalı şerit
 * (31 Ekim'e dek dört kare) son dört çeyreğin beklenti karnesi (hisse sayfasındaki "3/4
 * Çeyrekte Aşıldı" dili, aynı kaynak — `loadHorizonKarne`). Gün başlığında
 * günün TÜM açıklayanlarının sayısı ve yoğunluk çizgisi: kapaktaki eski
 * grafiğin bilgisi burada. Tepede veriden tek cümle (`horizonLead`).
 *
 * Ayrıntı karonun üstüne gelince ya da dokununca alttaki okuma satırında:
 * gelir ve EPS beklentisi, piyasa değeri, karne cümlesi, bilanço sayfası
 * bağlantısı. Karo bir düğme (klavyede odakla seçiliyor); ayrıntıyı balon
 * yerine satıra koymak telefonda ekran dışına taşan balonu ortadan
 * kaldırıyor. Kart listesi ve oylama ızgaranın altında, değişmeden.
 *
 * Hafta HAFTALIK SEKMENİN haftası (`currentWeekStart`): iş günü içinde bu
 * hafta, hafta sonu gelecek hafta. Takvimin "Hafta/Ay" anahtarı listeyi
 * yönetiyor; ufuk her zaman bir iş haftası.
 *
 * HAFTA HAFTA GEZİNME (8 Kasım, sahibinin isteği: "buradaki şeyleri hafta
 * hafta gezebilelim"). Başlığın sağında önceki/sonraki hafta okları ve
 * aralık; adres `?hafta=YYYY-MM-DD` (Haftalık sekmenin parametresiyle aynı
 * ad ve aynı ayrıştırıcı, `parseWeekParam`), bağlantılar `scroll={false}`.
 * Seçilen hafta sunucuda okunuyor — karne, karolar ve cümle aynı kaynaktan.
 * Kayda değer şirketi olmayan haftada panel düşmüyor (geri dönüş okları
 * kaybolurdu): başlık + gezinme + tek satırlık boş durum. Gezinme
 * `HORIZON_NAV_WEEKS` hafta ile sınırlı: takvim verisi ileride seyreliyor
 * ve sonsuz `?hafta=` zinciri tarayıcılara boş sayfa üretiyordu.
 */
export function EarningsHorizon({
  week,
  today,
  readerToday,
  watchSet,
  badges,
  listedDays,
  extraQuery = "",
  locale,
  t,
  karne: karneOverride,
}: {
  /** Karne sözü dışarıdan (ölçüm önizlemesi sahte veriyle basar — `olcum`
      skill'i: yükleyici ile çizim ayrı). Verilmezse sağlayıcıdan. */
  karne?: Promise<Record<string, KarneMark[]>>;
  week: EarningsWeek;
  /** Hafta bağlantılarına eklenen öteki parametreler ("aralik=ay"). */
  extraQuery?: string;
  /** ET takvim günü. */
  today: string;
  readerToday: string;
  /** Aynı sayfadaki listenin kapsadığı günler: "+N" çipi o günün
      bölümüne (`#earnings-day-…`) iner. Liste alınamazsa Haftalık
      sekmenin gün gün takvimine gider. */
  listedDays?: ReadonlySet<string>;
  watchSet: ReadonlySet<string>;
  /** `SEMBOL:TARİH` → yayımlanmış analiz. */
  badges: Record<string, AnalysisBadge>;
  locale: Locale;
  t: Dictionary;
}) {
  const h = t.calendarVisuals.horizon;
  const w = t.earningsExtra.week;
  const thisMonday = currentWeekStart(today);
  const range = weekRangeLabel(week.monday, locale);
  const nav = (
    <HorizonWeekNav
      monday={week.monday}
      thisMonday={thisMonday}
      range={range}
      extraQuery={extraQuery}
      labels={{ prev: w.prevWeek, next: w.nextWeek, thisWeek: w.thisWeek, nav: h.weekNav }}
    />
  );
  /* SESSİZ HAFTA (10 Kasım, veriye göre ızgara turu). Kayda değer şirketi
     olmayan haftada panel ya hiç basılmıyordu (varsayılan hafta) ya da 240
     piksellik çukur bir kutunun ortasında tek gri cümle duruyordu: "kart +
     ortalanmış veri yok yazısı" kalıbı. Şimdi hafta yine ÇİZİLİYOR: beş
     günün başlığı (yoğunluk ölçeri ve günün sayısı; sayı o günün tam
     listesine bağlantı) tek sıra, karo yok, boş hücre de yok. Takvim
     OKUNAMADIYSA boşluk iddiası basılmaz: eski davranış (varsayılan haftada
     panel yok, gezilen haftada tek satır). Varsayılan haftada takvim de
     boşsa (hiç açıklayan yok) panel yine basılmaz. */
  if (week.failed || (week.picked === 0 && week.total === 0 && week.monday === thisMonday)) {
    if (week.monday === thisMonday) return null;
    return (
      <Panel className={styles.panel}>
        <PanelHeader title={h.title} action={nav} />
        <DataError message={t.earningsWeek.errorTitle} hint={t.earningsWeek.errorHint} />
      </Panel>
    );
  }
  const laneTitle: Record<ReportWindow, string> = { bmo: w.beforeOpen, dmh: t.earnings.duringMarket, amc: w.afterClose, other: w.otherTime };

  const picked: ScheduleRow[] = week.days.flatMap((day) => [...day.bmo, ...day.amc, ...day.other]);
  const weekMax = Math.max(0, ...picked.map((row) => row.marketCap ?? 0));
  const totals = new Map(week.schedule.map((day) => [day.date, day.total]));
  const peakTotal = Math.max(1, ...week.schedule.map((day) => day.total));

  const tile = (row: ScheduleRow, closeClock: string): HorizonTile => {
    const lane = reportWindow(row.hour);
    const label = dayLabel(row.reportDate, locale);
    const currency = row.currency || true;
    const surprise = epsSurprise(row.epsActual, row.epsEstimate);
    const badge = badges[`${row.symbol}:${row.reportDate}`];
    return {
      symbol: row.symbol,
      name: row.name ?? row.symbol,
      /* Liste yuvası: yalnız depodaki logo, yoksa harf karosu (gerekçe
         `listLogoSrc`, lib/logos.ts). */
      logoUrl: listLogoSrc(row.symbol),
      scale: tileScale(row.marketCap, weekMax),
      tier: tileTierOf(tileScale(row.marketCap, weekMax)),
      capText: row.marketCap !== null ? formatMoneyCompact(row.marketCap, locale) : null,
      revenueText: row.revenueEstimate !== null ? formatMoneyCompact(row.revenueEstimate, locale, row.currency) : null,
      epsText: row.epsEstimate !== null ? formatPrice(row.epsEstimate, locale, { currency }) : null,
      /* Açıklanmışsa gerçekleşen EPS ve yönü (beklentiye göre). */
      epsActualText: row.epsActual !== null ? formatPrice(row.epsActual, locale, { currency }) : null,
      surprise: surprise?.direction ?? null,
      whenText: `${label.weekday} ${label.day}`,
      capShare: row.marketCap !== null && drawnMax > 0 ? Math.min(1, row.marketCap / drawnMax) : null,
      lane,
      laneText: laneTitle[lane],
      /* Pencereyi sınırlayan zil okuma bandında (gün özeti şeridi kalktı,
         21 Aralık): açılış öncesi → açılış, kapanış sonrası → o günün
         kapanışı (yarım gün kendi saatiyle). */
      clockText: lane === "bmo" ? openBellText : lane === "amc" ? closeClock : null,
      watched: watchSet.has(row.symbol),
      href: earningsHref(row.symbol),
      analysisHref: badge ? analysisHref(badge.symbol, badge.period) : null,
      label: h.tileLabel
        .replace("{symbol}", row.symbol)
        .replace("{name}", row.name ?? row.symbol)
        .replace("{day}", label.weekday)
        .replace("{window}", laneTitle[lane]),
    };
  };

  /* IZGARA VERİNİN ŞEKLİNDE (10 Kasım — kural `horizonShape`). Gün, en
     kalabalık penceresi kadar karo sütunu alır; karosuz gün sütun almaz.
     Hücrenin yuva tavanı o günün sütunu × sıra (`shapeSlots`): sığmayan
     küçükler "+N" çipinde. Kapalı gün (tam tatil) karo taşımaz. */
  /* SAYI İLE ÇİZİM AYNI ŞEYİ SÖYLER (24 Kasım, görsel denetim: pazartesi
     "133 Şirket" yazıp 5 logo gösteriyor, Açılış Öncesi satırı bomboş
     duruyordu; 8 şirketli cuma hiç logosuz). Karolar yine seçilmiş
     şirketlerden (`week.days`), ama pencerenin "+N"i artık o penceredeki
     TÜM şirketlerden (`week.schedule`: adla listelenen + kalanlar) sayılır;
     karosu olmayan pencere de "+N" çipini basar. Seçilmiş şirketi hiç
     olmayan açık güne piyasa değeri en büyük iki şirket karo olarak girer
     (`DAY_LEADERS`, selection.ts). */
  /* KARO YALNIZ LOGOLU ŞİRKETE (29 Kasım, sahibinin sözü, canlı 1440:
     "çok karışık duruyor; logosuz şirketlere çok yer vermeyelim; daha
     görselliğe önem vermemiz lazım; böyle kompakt durması da önemli").
     Canlıda (30 Kasım haftası) CRDO, ZS ve BBW harf karosuyla logolu
     şirketler kadar yer kaplıyor, "+2", "+11", "+36" ise karo boyunda
     BOŞ kutulardı. Şimdi hücrede yalnız depoda logosu olan şirket karo
     (`listLogoSrc`, liste yuvasının tek kaynağı); logosuzlar pencerenin
     "+N" çipine sayılır (çip zaten penceredeki TÜM şirketleri sayıyor,
     aşağıda). Kayda değer seçimi değişmedi (`getEarningsWeek`, Haftalık
     sekmeyle ortak); yalnız ÇİZİM süzülüyor.
     21 Aralık 2026: logolu şirket yetmeyen günde boş yuva logosuz en
     büyükle dolar, aynı satır kalıbında (`dayLeaders`); çıplak sembol
     satırı (salı "EPAC", çarşamba "MLEC") sahibinin ekranında boş ve
     anlaşılmaz duruyordu. Logolu şirket hâlâ önce gelir. */
  const hasLogo = (row: ScheduleRow) => listLogoSrc(row.symbol) !== null;
  const scheduleByDate = new Map(week.schedule.map((day) => [day.date, day]));
  const fullLanes = (date: string): Record<WeekLane, ScheduleRow[]> => {
    const entry = scheduleByDate.get(date);
    const lanesOf: Record<WeekLane, ScheduleRow[]> = { bmo: [], amc: [], other: [] };
    if (!entry) return lanesOf;
    for (const row of entry.listed) lanesOf[laneOf(row.hour)].push(row);
    for (const lane of ["bmo", "amc", "other"] as const) lanesOf[lane].push(...entry.rest[lane]);
    return lanesOf;
  };
  /* 21 Aralık 2026: sütunun şirketleri `dayLeaders` ile (gerekçe
     selection.ts). Logolu şirket yoksa logosuz en büyükler aynı satır
     kalıbında çizilir; çıplak sembol satırı kalktı. */
  const leaderRows = new Map(week.days.map((day) => {
    if (day.closed) return [day.date, [] as ScheduleRow[]];
    const full = fullLanes(day.date);
    return [day.date, dayLeaders([...day.bmo, ...day.amc, ...day.other], [...full.bmo, ...full.amc, ...full.other], hasLogo)];
  }));
  /* Piyasa değeri ölçeği çizilen satırların en büyüğüne göre, DOĞRUSAL:
     çubuk büyüklüktür (arayuz.md), karekök ölçek (`tileScale`) yalnız
     seçim sırası için. */
  const drawnMax = Math.max(0, ...[...leaderRows.values()].flat().map((row) => row.marketCap ?? 0));
  /* "+N" ÇİPİ KENDİ YUVASINDA, KÜÇÜK (29 Kasım). Çip hücrenin yuva
     tavanına sayılmıyordu: üç karolu hücrede dördüncü yuvaya düşüp alt
     satıra kırılıyor ve satırı iki karo boyuna çıkarıyordu (canlı, salı
     kapanış sonrası "+9", perşembe saati belirsiz "+36"). Şimdi günün
     sütun ihtiyacı çipi de sayar (karosu olan günde, sığmayanı olan her
     pencerede +1 yuva), çip o yuvada küçük bir hap; karosu hiç olmayan
     gün yine ince şerit (sayısı başlıkta bağlantı). */
  /* (1 Aralık: `laneTotal` — çipin yuva ihtiyacı — dengeli şekilde kalktı; aşağıda.) */
  /* DENGELİ GÜNLER (1 Aralık 2026, sahibinin sözü: "burayı da çok daha
     görsel ve iyi seviyeye getirelim… kolay anlaşılabilsin ve haftanın
     ufkunu versin"). `horizonShape` günü karo ihtiyacı kadar genişletiyordu
     (yukarıdaki 10 Kasım kuralı); 1440'ta sütunlar 290 / 145 / 92 piksel,
     134 bilançolu pazartesi ile 6 bilançolu cuma genişlikleriyle başka bir
     şey, sayılarıyla başka bir şey söylüyordu. Şimdi beş gün eşit
     (`balancedShape`, her gün üç karo sütunu); haftanın yoğunluğu gün
     başlığındaki kalın yatay şeritte ve büyük sayıda. Karosuz gün ince
     şerit değil, öteki günlerle aynı sütun: pencerelerinde o günün
     açıklayanlarının sembolleri yazılı (`names`), "+N" kartı listeye iner. */
  /* 1 Aralık: dengeli şekilde ihtiyaç YALNIZ karo sayısı. Çip de
         sayıldığında üç karolu tek bir hücre (+N ile dört yuva) bütün
         haftayı iki sıraya çıkarıyor, ikinci sıralarda yalnız "+N" kartı
         duruyordu (1440: panel 595 → 755). Şimdi sığmayan hücrede son
         karonun yerini "+N" kartı alır (`cut`). */
  const peakDate = peakDay(week.schedule);
  /* Şerit adları ve saatleri ilk açık günden: ABD saat değişimi pazar günü,
     bir iş haftasının saatleri beş günde aynı (WeekBoard'un kuralı). Tek
     istisna YARIM GÜN: kapanış erkene kayar, o günün kapanış sonrası
     hücresi kendi saatini yazar (`amcNote`) — eksendeki saat o gün iki
     saat yanlış olurdu (veri dürüstlüğü 1). */
  const open = week.days.find((day) => !day.closed) ?? week.days[0];
  /* PENCERE SAATİ ZİLLE, TİLDESİZ (29 Kasım, Tur 9; sahibinin sözü,
     telefondan: "Burası bana çok karmaşık geliyor"). Şerit başında "~16:00"
     ve "~00:00" duruyordu: biri açılış öncesinin TİPİK saati (08:00 ET,
     `BMO_TYPICAL_MINUTES`), öteki kapanış zili; okur tildeyi ve hangisinin
     ne olduğunu çözmek zorundaydı. Gün listesinin saat karosuyla
     (`EarningsCalendar` → `WhenTile`) aynı dil: pencerenin adı + o pencereyi
     sınırlayan ZİLİN saati sözle ("Açılış 17:30 TR", "Kapanış 00:00 TR").
     Zil saati kesin (seans sınırı); bilançonun dakikası yine yazılmıyor,
     uydurma kesinlik yok (veri dürüstlüğü 1). */
  const tags = zoneTag(locale);
  const bells = t.calendarVisuals.dayList;
  const bellText = (pattern: string, time: string) => `${pattern.replace("{time}", time)} ${tags.primary}`;
  const openBell = timePair(open.date, clockOf(SESSION_BOUNDS.regularOpen), locale);
  const openBellText = bellText(bells.bellOpen, openBell.primary);
  const days: HorizonDay[] = week.days.map((day) => {
    const full = day.closed ? null : fullLanes(day.date);
    /* BEŞ GÜN BİRLİKTE (13 Aralık). Pencere başına ayrı karo sıraları
       seyrek haftada boşluk bırakıyordu. Sonraki sürümde tek güne inince
       de öteki dört günün ayrıntısı görünmüyordu. Bu yüzden her gün
       piyasa değeri en yüksek iki logolu şirketle açılır. Seans dökümü
       ve günün sayacı bu iki örnekle sınırlanmaz, tüm takvimden gelir.
       Sağlayıcıdan yalnız ekrandaki şirketlerin karnesi istenir. */
    const closeClock = bellText(bells.bellClose, day.amcClock.primary);
    const leaders = (leaderRows.get(day.date) ?? []).map((row) => tile(row, closeClock));
    const lanesShown: HorizonDay["lanes"] = { bmo: [], dmh: [], amc: [], other: [] };
    for (const company of leaders) lanesShown[company.lane].push(company);
    const label = dayLabel(day.date, locale);
    const parts = etDateParts(day.date, locale);
    const total = totals.get(day.date) ?? 0;
    /* KAROSUZ PENCERE KONUŞUR (1 Aralık): yalnız "+3" hapı duran hücre
       boş görünüyordu. Karoya giremeyenlerin en büyük üçünün sembolü
       hücrede yazılı (piyasa değeri bilinmeyen sona); eldeki veri, yeni
       çağrı yok. */
    const reports = full ? [...full.bmo, ...full.amc, ...full.other] : [];
    const preview = (key: ReportWindow) => windowPreview(reports, key, lanesShown[key]);
    /* GÜNÜN SONUCU (1 Aralık): geçmiş ve bugünkü günde açıklananların kaçı
       beklentiyi aştı — gün şeridi bu oranla bölünür. Tüm açıklayanlardan
       (`fullLanes`), yalnız karolardan değil. */
    const result = dayResult(reports.map((row) => epsSurprise(row.epsActual, row.epsEstimate)?.direction ?? null));
    return {
      result,
      preview: { bmo: preview("bmo"), dmh: preview("dmh"), amc: preview("amc"), other: preview("other") },
      resultText:
        result.reported > 0
          ? {
              beat: h.resultBeat.replace("{count}", String(result.beat)),
              miss: h.resultMiss.replace("{count}", String(result.miss)),
              label: h.resultLabel.replace("{beat}", String(result.beat)).replace("{miss}", String(result.miss)),
            }
          : null,
      date: day.date,
      weekday: label.weekday,
      short: label.short,
      count: total,
      dayNumber: parts.day,
      month: parts.month,
      state: day.date === readerToday ? "today" : day.date < readerToday ? "past" : "ahead",
      closed: day.closed !== null,
      countText: h.countCompanies.replace("{count}", String(total)),
      density: total / peakTotal,
      peak: day.date === peakDate && day.closed === null,
      /* Günün gerçek kapanışı her iki saat diliminde de aynı işlem
         gününden gelir. Yarım günde haftanın normal zilini kullanma. */
      close: closeClock,
      closeAlt: `${day.amcClock.secondary} ${tags.secondary}`,
      lanes: lanesShown,
      /* Gezilen haftanın listesi de aynı sayfada. Yedek bağlantı ancak
         o günün listesi yüklenemeyince Haftalık sekmeye geçer. */
      moreHref:
        listedDays?.has(day.date)
          ? `#earnings-day-${day.date}`
          : `/bilancolar/hafta${week.monday === thisMonday ? "" : `?hafta=${week.monday}`}#week-schedule-${day.date}`,
    };
  });

  const lanes: HorizonLane[] = WINDOWS
    /* Haftada hiç dolmayan pencerenin SATIRI basılmaz (eskiden yalnız
       "saati belirsiz" düşüyordu): yalnız kapanış sonrası açıklanan haftada
       boş bir "Açılış Öncesi" satırı beş hücrelik gri alandı. */
    /* 24 Kasım: karosu olmasa da "+N"i olan pencere de satırını alır. */
    .filter((key) => days.some((day) => !day.closed && day.preview[key].count > 0))
    .map((key) => {
      const clock = key === "bmo" ? openBell : null;
      return {
        key,
        title: laneTitle[key],
        clock: clock ? bellText(bells.bellOpen, clock.primary) : null,
        clockAlt: clock ? `${clock.secondary} ${tags.secondary}` : null,
      };
    });

  const peak = peakCell(picked);
  /* AÇILIŞTA BUGÜN (27 Ekim, sahibinin isteği: "ilk açılırken o gün
     hangileri varsa o gözüksün"). Açık gün haftanın zirvesiydi: salı
     sabahı telefon çarşambayı açıyor, bugün açıklayanlar bir dokunuş
     uzaktaydı. Sıra: bugün (piyasa açık ve kayda değer şirket varsa) →
     önümüzdeki ilk dolu gün (hafta sonu bakılan gelecek hafta pazartesiye
     açılır) → zirve. Seçili karo o günün en büyüğü; geniş ekranda da aynı
     karo seçili ki okuma şeridi bugünü anlatsın. */
  const openDay = openingDay(days, readerToday, peak?.date);
  const initial = selectedTile(openDay ?? undefined)?.symbol ?? null;
  /* Karne yalnız ÇİZİLEN karolar için: "+N"e düşenler okuma satırına
     gelemiyor ve sağlayıcı kotası (Finnhub) boşa harcanmasın. */
  const karne = karneOverride ?? loadHorizonKarne(days.flatMap((day) => WINDOWS.flatMap((key) => day.lanes[key].map((tile) => tile.symbol))));

  return (
    <Panel className={styles.panel} data-motion-reveal>
      <PanelHeader title={h.title} action={nav} />
      {/* TEPE CÜMLESİ YALNIZ BOŞ HAFTADA (21 Aralık 2026, sahibinin sözü:
          "gereksiz detaylar var"). "Bu hafta 33 bilanço var. Günlerin
          altında tüm şirketleri görebilirsin." sütunların zaten çizdiği
          sayıyı ve bağlantıyı yineliyordu; zirve günü sütunda rozetle
          okunuyor. Cümle (`horizonLead`) yalnız ekranda başka söz kalmayan
          boş haftada. */}
      {week.total === 0 && <p className={styles.lead}>{h.emptyWeek}</p>}
      {/* `key` hafta: gezinmede seçim durumu (karo, telefonun açık günü)
          önceki haftadan taşınmasın; yeni hafta kısa bir girişle oturur. */}
      <HorizonGrid
        key={week.monday}
        monday={week.monday}
        days={days}
        lanes={lanes}
        karne={karne}
        initial={initial}
        initialDay={openDay?.date ?? null}
        labels={{
          revenueEstimate: t.earnings.revenueEstimate,
          epsEstimate: t.earnings.epsEstimate,
          marketCap: h.marketCap,
          reported: t.earnings.epsActual,
          beatRecord: t.earnings.beatRecord,
          beatRecordLine: t.earnings.beatRecordLine,
          peak: h.peak,
          peakLabel: h.peakLabel,
          beatRecordAll: t.earnings.beatRecordAll,
          beatRecordNone: t.earnings.beatRecordNone,
          beatCount: t.earnings.epsBeatCount,
          noKarne: h.noKarne,
          companyPage: h.companyPage,
          analysis: h.analysis,
          marketClosed: h.marketClosed,
          emptyDay: h.emptyDay,
          today: t.calendar.today,
          pickDay: h.pickDay,
          more: h.more,
          moreUnit: h.moreUnit,
          list: t.common.showAll,
          dayList: h.dayList,
          dayAll: h.dayAll,
          closedShort: h.closedShort,
        }}
      />
      {/* KÜNYE TEK SATIR + KATLI AYRINTI (25 Ekim, kart turu): lejant
          görsel olarak tek satırda, uzun paragraflar "Nasıl Okunur"
          katlamasında (`<details>`, JS'siz). */}
      {/* LEJANT ÇİZİMİN KENDİSİ (21 Aralık 2026). "Günün Bilanço Sayısı"
          örneği kalktı: sayı artık şeridin hemen yanında, şerit kendini
          anlatıyor. Sütun başlığındaki seans ikonları (gün özeti şeridinin
          yerine geldi) burada bir kez adlandırılır; karne anahtarı aynı
          satırda, "Son dört çeyrek" notu katlamaya indi. */}
      {days.some((day) => WINDOWS.some((key) => day.lanes[key].length)) && (
      <div className={styles.foot}>
        <p className={styles.legend}>
          {lanes.map((lane) => (
            <span key={lane.key} className={`${styles.legendItem} ${styles.legendLane}`}>
              <LaneIcon lane={lane.key} />
              {lane.title}
            </span>
          ))}
          {lanes.length > 0 && <span aria-hidden className={`${styles.legendRule} ${styles.legendLane}`} />}
          <span className={styles.legendItem}>
            <KarneStrip marks={["beat"]} size="key" />
            {h.legendBeat}
          </span>
          <span className={styles.legendItem}>
            <KarneStrip marks={["miss"]} size="key" />
            {h.legendMiss}
          </span>
          <span className={styles.legendItem}>
            <KarneStrip marks={["none"]} size="key" />
            {h.legendNone}
          </span>
        </p>
        <details className={styles.how}>
          <summary>{h.howTitle}</summary>
          <p>{h.caption} {h.legendNote}.</p>
          <p>{t.earnings.subtitleLong}</p>
          <p>{w.noteSelection.replace("{max}", String(WEEK_MAX_NAMES))}</p>
        </details>
      </div>
      )}
    </Panel>
  );
}
