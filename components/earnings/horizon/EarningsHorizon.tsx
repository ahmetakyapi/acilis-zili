import { Panel, PanelHeader } from "@/components/ui/primitives";
import { KarneStrip } from "@/components/earnings/KarneStrip";
import { HorizonWeekNav } from "./HorizonWeekNav";
import { analysisHref } from "@/lib/analysis";
import type { AnalysisBadge } from "@/lib/data";
import { earningsHref } from "@/lib/earnings-company";
import type { KarneMark } from "@/lib/earnings-horizon";
import { balancedShape, dayResult, horizonLead, horizonWhen, peakCell, peakDay, shapeSlots, tileScale, tileTierOf } from "@/lib/earnings-horizon";
import { loadHorizonKarne } from "@/lib/earnings-horizon-data";
import { currentWeekStart, dayLabel, epsSurprise, laneOf, WEEK_MAX_NAMES, weekRangeLabel, type ScheduleRow, type WeekLane } from "@/lib/earnings-week";
import type { EarningsWeek } from "@/lib/earnings-week-data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { SESSION_BOUNDS } from "@/lib/market-hours";
import { clockOf, timePair, zoneTag } from "@/lib/session-clock";
import { etDateParts, formatMoneyCompact, formatPrice } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import { HorizonGrid, type HorizonDay, type HorizonLane, type HorizonTile } from "./HorizonGrid";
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
  /** Aynı sayfadaki listenin kapsadığı günler: "+N" çipi o günün
      bölümüne (`#earnings-day-…`) iner; listede olmayan gün (haftanın
      geçmiş günleri) Haftalık sekmenin gün gün takvimine gider. */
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
        <p className={styles.emptyWeek}>{h.emptyWeek}</p>
      </Panel>
    );
  }
  const laneTitle: Record<WeekLane, string> = { bmo: w.beforeOpen, amc: w.afterClose, other: w.otherTime };

  const picked: ScheduleRow[] = week.days.flatMap((day) => [...day.bmo, ...day.amc, ...day.other]);
  const weekMax = Math.max(0, ...picked.map((row) => row.marketCap ?? 0));
  const totals = new Map(week.schedule.map((day) => [day.date, day.total]));
  const peakTotal = Math.max(1, ...week.schedule.map((day) => day.total));

  const tile = (row: ScheduleRow): HorizonTile => {
    const lane = laneOf(row.hour);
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
      lane,
      laneText: laneTitle[lane],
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
     olmayan açık güne piyasa değeri en büyük `FALLBACK_TILES` şirket karo
     olarak girer. */
  const FALLBACK_TILES = 2;
  /* KARO YALNIZ LOGOLU ŞİRKETE (29 Kasım, sahibinin sözü, canlı 1440:
     "çok karışık duruyor; logosuz şirketlere çok yer vermeyelim; daha
     görselliğe önem vermemiz lazım; böyle kompakt durması da önemli").
     Canlıda (30 Kasım haftası) CRDO, ZS ve BBW harf karosuyla logolu
     şirketler kadar yer kaplıyor, "+2", "+11", "+36" ise karo boyunda
     BOŞ kutulardı. Şimdi hücrede yalnız depoda logosu olan şirket karo
     (`listLogoSrc`, liste yuvasının tek kaynağı); logosuzlar pencerenin
     "+N" çipine sayılır (çip zaten penceredeki TÜM şirketleri sayıyor,
     aşağıda). Kayda değer seçimi değişmedi (`getEarningsWeek`, Haftalık
     sekmeyle ortak); yalnız ÇİZİM süzülüyor. */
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
  const sourceDays = week.days.map((day) => {
    if (day.closed) return day;
    const logoed = { ...day, bmo: day.bmo.filter(hasLogo), amc: day.amc.filter(hasLogo), other: day.other.filter(hasLogo) };
    if (logoed.bmo.length + logoed.amc.length + logoed.other.length > 0) return logoed;
    const full = fullLanes(day.date);
    const top = [...full.bmo, ...full.amc, ...full.other]
      .filter((row) => row.marketCap !== null && hasLogo(row))
      .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0))
      .slice(0, FALLBACK_TILES);
    return { ...day, bmo: top.filter((row) => laneOf(row.hour) === "bmo"), amc: top.filter((row) => laneOf(row.hour) === "amc"), other: top.filter((row) => laneOf(row.hour) === "other") };
  });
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
  const shape = balancedShape(
    sourceDays.map((day) => {
      if (day.closed || day.bmo.length + day.amc.length + day.other.length === 0) return { bmo: 0, amc: 0, other: 0 };
      /* 1 Aralık: dengeli şekilde ihtiyaç YALNIZ karo sayısı. Çip de
         sayıldığında üç karolu tek bir hücre (+N ile dört yuva) bütün
         haftayı iki sıraya çıkarıyor, ikinci sıralarda yalnız "+N" kartı
         duruyordu (1440: panel 595 → 755). Şimdi sığmayan hücrede son
         karonun yerini "+N" kartı alır (`cut`). */
      return { bmo: day.bmo.length, amc: day.amc.length, other: day.other.length };
    }),
  );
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
  const days: HorizonDay[] = sourceDays.map((day, dayIndex) => {
    const columns = shape.columns[dayIndex];
    const full = day.closed ? null : fullLanes(day.date);
    /* Yuvalar: karolar, sığmayan varsa son yuva çipin (yukarıda). */
    const cut = (rows: ScheduleRow[], lane: WeekLane) => {
      const slots = shapeSlots(columns, shape.rows, lane);
      const total = full ? Math.max(full[lane].length, rows.length) : rows.length;
      let shown = rows.slice(0, slots);
      if (total > shown.length && shown.length === slots) shown = rows.slice(0, Math.max(0, slots - 1));
      return { shown, more: total - shown.length };
    };
    const cap = (rows: ScheduleRow[], lane: WeekLane) => cut(rows, lane).shown.map(tile);
    /* Pencerenin "+N"i: penceredeki bütün şirketler eksi basılan karolar. */
    const moreOf = (rows: ScheduleRow[], lane: WeekLane) => cut(rows, lane).more;
    const label = dayLabel(day.date, locale);
    const parts = etDateParts(day.date, locale);
    const total = totals.get(day.date) ?? 0;
    const lanesShown = { bmo: cap(day.bmo, "bmo"), amc: cap(day.amc, "amc"), other: cap(day.other, "other") };
    const lanesMore = { bmo: moreOf(day.bmo, "bmo"), amc: moreOf(day.amc, "amc"), other: moreOf(day.other, "other") };
    /* KAROSUZ PENCERE KONUŞUR (1 Aralık): yalnız "+3" hapı duran hücre
       boş görünüyordu. Karoya giremeyenlerin en büyük üçünün sembolü
       hücrede yazılı (piyasa değeri bilinmeyen sona); eldeki veri, yeni
       çağrı yok. */
    const namesOf = (lane: WeekLane) => {
      if (!full) return [];
      const shownSet = new Set(lanesShown[lane].map((item) => item.symbol));
      return full[lane]
        .filter((row) => !shownSet.has(row.symbol))
        .sort((a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1))
        .slice(0, 3)
        .map((row) => row.symbol);
    };
    /* GÜNÜN SONUCU (1 Aralık): geçmiş ve bugünkü günde açıklananların kaçı
       beklentiyi aştı — gün şeridi bu oranla bölünür. Tüm açıklayanlardan
       (`fullLanes`), yalnız karolardan değil. */
    const result = dayResult(full ? [...full.bmo, ...full.amc, ...full.other].map((row) => epsSurprise(row.epsActual, row.epsEstimate)?.direction ?? null) : []);
    return {
      result,
      names: { bmo: namesOf("bmo"), amc: namesOf("amc"), other: namesOf("other") },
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
      state: day.date === today ? "today" : day.date < today ? "past" : "ahead",
      closed: day.closed !== null,
      countText: h.countCompanies.replace("{count}", String(total)),
      density: total / peakTotal,
      peak: day.date === peakDate && day.closed === null,
      columns,
      amcNote: !day.closed && day.amcClock.primary !== open.amcClock.primary ? bellText(bells.close, day.amcClock.primary) : null,
      lanes: lanesShown,
      more: lanesMore,
      /* Liste yalnız bugünden ileriyi kapsıyor; gezilen başka haftanın
         "+N"i Haftalık sekmede AYNI haftaya gider. */
      moreHref:
        week.monday === thisMonday && listedDays?.has(day.date)
          ? `#earnings-day-${day.date}`
          : `/bilancolar/hafta${week.monday === thisMonday ? "" : `?hafta=${week.monday}`}#week-schedule-${day.date}`,
      moreLabel: h.moreLabel.replace("{day}", label.weekday),
    };
  });

  const lanes: HorizonLane[] = (["bmo", "amc", "other"] as const)
    /* Haftada hiç dolmayan pencerenin SATIRI basılmaz (eskiden yalnız
       "saati belirsiz" düşüyordu): yalnız kapanış sonrası açıklanan haftada
       boş bir "Açılış Öncesi" satırı beş hücrelik gri alandı. */
    /* 24 Kasım: karosu olmasa da "+N"i olan pencere de satırını alır. */
    .filter((key) => days.some((day) => !day.closed && (day.lanes[key].length > 0 || day.more[key] > 0)))
    .map((key) => {
      const clock = key === "bmo" ? openBell : key === "amc" ? open.amcClock : null;
      return {
        key,
        title: laneTitle[key],
        tone: key === "bmo" ? "pre" : key === "amc" ? "post" : "neutral",
        clock: clock ? bellText(key === "bmo" ? bells.bellOpen : bells.bellClose, clock.primary) : null,
        clockAlt: clock ? `${clock.secondary} ${tags.secondary}` : null,
      };
    });

  const peak = peakCell(picked);
  const listFormat = new Intl.ListFormat(locale === "tr" ? "tr-TR" : "en-US", { type: "conjunction" });
  const numberFormat = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US");
  const lead = horizonLead({
    count: week.total,
    when: horizonWhen(week.monday, thisMonday, today),
    range,
    peak,
    weekday: peak ? dayLabel(peak.date, locale).weekday : null,
    words: h,
    listFormat: (items) => listFormat.format(items),
    formatCount: (value) => numberFormat.format(value),
  });
  /* AÇILIŞTA BUGÜN (27 Ekim, sahibinin isteği: "ilk açılırken o gün
     hangileri varsa o gözüksün"). Açık gün haftanın zirvesiydi: salı
     sabahı telefon çarşambayı açıyor, bugün açıklayanlar bir dokunuş
     uzaktaydı. Sıra: bugün (piyasa açık ve kayda değer şirket varsa) →
     önümüzdeki ilk dolu gün (hafta sonu bakılan gelecek hafta pazartesiye
     açılır) → zirve. Seçili karo o günün en büyüğü; geniş ekranda da aynı
     karo seçili ki okuma şeridi bugünü anlatsın. */
  const filled = (day: (typeof week.days)[number]) => day.closed === null && day.bmo.length + day.amc.length + day.other.length > 0;
  const openDay =
    week.days.find((day) => day.date === today && filled(day)) ??
    week.days.find((day) => day.date >= today && filled(day)) ??
    (peak ? week.days.find((day) => day.date === peak.date) : undefined) ??
    week.days.find(filled) ??
    null;
  const openTiles = days.find((day) => day.date === openDay?.date)?.lanes;
  const initial =
    (openTiles ? [...openTiles.bmo, ...openTiles.amc, ...openTiles.other].sort((a, b) => b.scale - a.scale)[0]?.symbol : undefined) ??
    peak?.symbols[0] ??
    picked[0]?.symbol ??
    null;
  /* Karne yalnız ÇİZİLEN karolar için: "+N"e düşenler okuma satırına
     gelemiyor ve sağlayıcı kotası (Finnhub) boşa harcanmasın. */
  const karne = karneOverride ?? loadHorizonKarne(days.flatMap((day) => [...day.lanes.bmo, ...day.lanes.amc, ...day.lanes.other].map((tile) => tile.symbol)));

  const quiet = week.picked === 0;
  return (
    <Panel className={styles.panel} data-motion-reveal>
      <PanelHeader title={h.title} action={nav} />
      <p className={styles.lead}>{week.total === 0 ? h.emptyWeek : quiet ? `${lead} ${h.quietWeek}` : lead}</p>
      {/* `key` hafta: gezinmede seçim durumu (karo, telefonun açık günü)
          önceki haftadan taşınmasın; yeni hafta kısa bir girişle oturur. */}
      <HorizonGrid
        key={week.monday}
        monday={week.monday}
        rows={shape.rows}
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
          karneLoading: h.karneLoading,
          companyPage: h.companyPage,
          analysis: h.analysis,
          marketClosed: h.marketClosed,
          emptyLane: h.emptyLane,
          emptyDay: h.emptyDay,
          today: t.calendar.today,
          hint: h.readoutHint,
          pickDay: h.pickDay,
          more: h.more,
          moreUnit: h.moreUnit,
          dayList: h.dayList,
        }}
      />
      {/* KÜNYE TEK SATIR + KATLI AYRINTI (25 Ekim, kart turu). Burada iki
          uzun paragraf vardı (büyük karo kuralı, seçim kuralı): 1440'ta 77,
          390'da 171 piksel ve ızgaranın asıl lejantı (kareler) cümlenin
          ortasında kalıyordu. Şimdi kare lejantı görsel olarak tek satırda;
          iki paragraf "Nasıl Okunur" katlamasında (`<details>`, JS'siz;
          açılınca `ExpandInPlace` bastığın yerde uzatıyor). */}
      {/* LEJANT İKİ ÇİZİM, İKİ ÖBEK (1 Aralık 2026). Ufukta artık iki
          çizim var: gün başlığının kalın şeridi (günün bilanço sayısı,
          açıklanan günde aşan/aşamayan payı) ve karonun dört parçalı
          karnesi. Öbekler dikey saç teliyle ayrılır; örnekler panelin
          çiziminin kendisi (aynı sınıflar), lejant ayrı bir dil uydurmaz. */}
      {!quiet && (
      <div className={styles.foot}>
        <p className={styles.legend}>
          <span className={styles.legendItem}>
            <span aria-hidden className={`value-lane ${styles.legendBar}`}>
              <i className="value-bar" style={{ left: 0, width: "100%" }} />
            </span>
            {h.legendDay}
          </span>
          {days.some((day) => day.result.reported > 0) && (
            <span className={styles.legendItem}>
              <span aria-hidden className={`value-lane ${styles.legendBar}`}>
                <i className="value-bar" data-tone="up" style={{ left: 0, width: "calc(55% - 1px)" }} />
                <i className="value-bar" data-tone="down" style={{ left: "calc(55% + 1px)", width: "calc(45% - 1px)" }} />
              </span>
              {h.legendResult}
            </span>
          )}
          <span aria-hidden className={styles.legendRule} />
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
          <span className={styles.legendNote}>{h.legendNote}</span>
        </p>
        <details className={styles.how}>
          <summary>{h.howTitle}</summary>
          <p>{h.caption}</p>
          <p>{w.noteSelection.replace("{max}", String(WEEK_MAX_NAMES))}</p>
        </details>
      </div>
      )}
    </Panel>
  );
}
