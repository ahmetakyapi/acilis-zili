import { Suspense } from "react";
import { MoonStars, Star, Sun, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { CompanyCards } from "@/components/ui/CompanyCards";
import { type TimingTone, LogoTile, Panel } from "@/components/ui/primitives";
import { AnalysisBadge } from "@/components/earnings/AnalysisBadge";
import { AddToCalendar } from "@/components/earnings/AddToCalendar";
import { DayMore, DayPlainRows } from "@/components/earnings/DayMore";
import { EarningsVote } from "@/components/earnings/vote/EarningsVote";
import type { AnalysisBadge as AnalysisBadgeData, SymbolMeta } from "@/lib/data";
import { earningsHref } from "@/lib/earnings-company";
import { dayBadge, fromToday, splitDay } from "@/lib/earnings-day-list";
import { boardFor, buildVoteView, type VoteView } from "@/lib/earnings-vote";
import type { VoteBoard } from "@/lib/earnings-vote-data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { closeMinutesFor, daysBetweenEt, SESSION_BOUNDS, todayEt, type MarketHoliday } from "@/lib/market-hours";
import { clockOf, timePair, zoneTag } from "@/lib/session-clock";
import { isSpotlight } from "@/lib/spotlight";
import { cn, formatEtDateLong, formatMoneyCompact, formatPrice, plural, currencyOption } from "@/lib/utils";
import { listLogoSrc } from "@/lib/logos";
import type { EarningsRow } from "@/lib/schema";
import styles from "./EarningsCalendar.module.css";

/**
 * Bilanço takviminin gün gün listesi. `/bilancolar` (Hafta ve Ay) tümünü,
 * `/bilancolar/takip` yalnız takip edilenleri basar; iki ayrı kopya olsaydı
 * biri düzeltilip öteki unutulurdu.
 *
 * BAŞTAN KURGU (21 Aralık 2026; sahibinin sözü: "Cok karisik ve hic gorsel
 * durmuyo iyilestirmemiz gerek bu kabul edilemez", "Gercekten bastan
 * refactor et … gorsel bie butunluge sahip olmali"). Önceki sürüm her günü
 * üç katmanda çiziyordu: 56 piksellik logolu iki "dev" kartı, dört mini
 * kart (alt ızgara, durum şeridi, piyasa değeri çubuğu ve sayfada bir kez
 * anlamını söyleyen künye) ve pencereye göre gruplu logosuz sembol çipleri
 * ("Saat Belirsiz 21 · HTD PDT DPG"). Aynı şirket üç ayrı biçimde
 * okunuyordu ve çipler hiçbir şey söylemiyordu. Şimdi her gün TEK panel:
 *   - başlık: tarih, Bugün/Yarın/Dün rozeti, sağda "N Bilanço";
 *   - tam satırlar (piyasa değeri ≥ 1 Mr $, en çok 8; seçim
 *     `lib/earnings-day-list.ts`): logo, sembol/ad, pencere, EPS
 *     Beklentisi, Gelir Beklentisi, Piyasa Değeri; satırlar saç teliyle
 *     ayrılır, sütunlar günün bütün satırlarında aynı x'te (alt ızgara);
 *   - kalanlar tek "Diğer N Şirket" açılırında sade satır (`DayMore`).
 * Eski katmanların ölçümleri ve gerekçeleri (10 Kasım–19 Aralık) git
 * geçmişinde; hâlâ geçerli kararlar aşağıda yerinde.
 */

export function timingOf(
  hour: string | null,
  t: Dictionary,
): { label: string; short: string; tone: TimingTone } {
  /* KISA HÂL GERÇEKTEN KISA: `short` sözlükteki kısa karşılık ("Kap.
     Sonrası"); dar yerde (telefon satırı, haftalık sekme) uzun etiketin
     kopyası yer yiyordu. */
  if (hour === "bmo")
    return {
      label: t.earnings.beforeOpen,
      short: t.earnings.beforeOpenShort,
      tone: "pre",
    };
  if (hour === "amc")
    return {
      label: t.earnings.afterClose,
      short: t.earnings.afterCloseShort,
      tone: "post",
    };
  if (hour === "dmh")
    return {
      label: t.earnings.duringMarket,
      short: t.earnings.duringMarket,
      tone: "neutral",
    };
  return {
    label: t.earnings.timeUnknown,
    short: t.earnings.timeUnknown,
    tone: "neutral",
  };
}

type CalendarProps = {
  rows: EarningsRow[];
  meta: Record<string, SymbolMeta>;
  watchSet: Set<string>;
  /** `SEMBOL:TARİH` → yayımlanmış analiz. Boşsa hiçbir rozet basılmaz. */
  badges: Record<string, AnalysisBadgeData>;
  today: string;
  locale: Locale;
  t: Dictionary;
  /**
   * "Beklentiyi Geçer mi?" oylaması (24 Ekim) — yalnızca oturum açık ve
   * tablo varken (`board.available`). Verilmezse satırlarda oy yok.
   */
  vote?: { board: VoteBoard; holidays: MarketHoliday[]; now: Date };
  /**
   * Borsa tatilleri — pencerenin zil saati o GÜNÜN kapanışından yazılır
   * (yarım günde 13:00 ET). Verilmezse olağan kapanış.
   */
  holidays?: readonly MarketHoliday[];
};

/**
 * Satırın oy görünümü: oy düğmesi YALNIZCA açıkken; kapanmış oylama ancak
 * okur oy verdiyse (kendi oyu ve dağılım) kalır. Okurun dokunmadığı kapalı
 * oylamanın yeri şirketin bilanço sayfası.
 */
function rowVote(row: EarningsRow, vote: CalendarProps["vote"]): VoteView | null {
  if (!vote?.board.available) return null;
  const view = buildVoteView({ row, holidays: vote.holidays, now: vote.now, ...boardFor(vote.board, row) });
  return view.phase === "open" || view.mine !== null ? view : null;
}

/** Günün listeye girdisi: satır + seçimin ihtiyacı olan alanlar. */
type DayItem = { row: EarningsRow; symbol: string; marketCap: number | null; pinned: boolean; hasEstimate: boolean };

function dayItems(rows: EarningsRow[], meta: Record<string, SymbolMeta>, watchSet: ReadonlySet<string>): DayItem[] {
  return rows.map((row) => ({
    row,
    symbol: row.symbol,
    marketCap: meta[row.symbol]?.marketCap ?? null,
    /* Adla seçilmiş (CRWV, ONDS: profili gelmemiş şirketin değeri null ve
       eşiği geçemiyor; `lib/spotlight.ts`) ve okurun takip ettiği şirket
       değer şartı olmadan tam satır alır; takip edilen küçük şirket
       katlamada kaybolmasın. */
    pinned: isSpotlight(row.symbol) || watchSet.has(row.symbol),
    hasEstimate: row.epsEstimate !== null || row.revenueEstimate !== null,
  }));
}

const EMPTY_SET: ReadonlySet<string> = new Set();
/** Tam satırı olmayan günde doğrudan basılan sade satır sayısı. */
const PLAIN_LEAD = 4;

export function EarningsCalendar({
  rows,
  meta,
  watchSet,
  badges,
  today,
  locale,
  t,
  vote,
  holidays = vote?.holidays ?? [],
}: CalendarProps) {
  const byDay = new Map<string, EarningsRow[]>();
  for (const row of rows) {
    const list = byDay.get(row.reportDate) ?? [];
    list.push(row);
    byDay.set(row.reportDate, list);
  }
  const days = fromToday([...byDay.entries()].map(([date, dayRows]) => ({
    date,
    total: dayRows.length,
    ...splitDay(dayItems(dayRows, meta, watchSet)),
  })), todayEt());

  /* ŞİRKET KARTI yalnız tam satırlarda (`data-cc`): tek kayıt, tek kotasyon
     turu; katlamadaki yüzlerce sembol karta girmez. */
  const carded = days.flatMap((day) => day.featured.map((item) => item.symbol));
  /* Takip sekmesinde her satır takipte: yıldız orada bilgi taşımaz. */
  const markWatched = rows.some((row) => !watchSet.has(row.symbol));

  return (
    <div className={styles.list}>
      <Suspense fallback={null}>
        <CompanyCards symbols={carded} names={meta} />
      </Suspense>
      {days.map((day) => (
        <DaySection
          key={day.date}
          date={day.date}
          total={day.total}
          featured={day.featured}
          rest={day.rest}
          today={today}
          meta={meta}
          watchSet={markWatched ? watchSet : EMPTY_SET}
          badges={badges}
          locale={locale}
          t={t}
          vote={vote}
          holidays={holidays}
        />
      ))}
    </div>
  );
}

const WHEN_ICON = { bmo: SunHorizon, amc: MoonStars, dmh: Sun } as const;

/** Takvim satırının `hour` alanı → pencere; saati duyurulmamışta `null`. */
function windowOf(hour: string | null): keyof typeof WHEN_ICON | null {
  const key = hour?.trim();
  return key === "bmo" || key === "amc" || key === "dmh" ? key : null;
}

/* PENCERE: ikon + adı + zilin saati. Yazılan saat bilançonun değil ZİLİN
   saati ve adı başında ("Kapanış 00:00 TR"; uydurma kesinlik yok, 29 Kasım
   kararı). Seans içinde saat yok. SAATİ BELİRSİZDE HİÇBİR ŞEY BASILMAZ
   (21 Aralık 2026): "Saat Belirsiz" yazısı günün yarısında tekrar ediyor
   ve bilgi taşımıyordu; hücre boş kalır, sütun hizası korunur. */
function When({
  hour,
  bells,
  locale,
  t,
}: {
  hour: string | null;
  bells: { open: string; close: string };
  locale: Locale;
  t: Dictionary;
}) {
  const window = windowOf(hour);
  if (!window) return <span className={styles.when} />;
  const timing = timingOf(window, t);
  const Icon = WHEN_ICON[window];
  const zone = zoneTag(locale).primary;
  const words = t.calendarVisuals.dayList;
  const bell = window === "bmo" ? bells.open : window === "amc" ? bells.close : null;
  const bellWord = window === "bmo" ? words.bellOpen : words.bellClose;
  return (
    <span className={styles.when} data-window={window}>
      <Icon aria-hidden weight="bold" className={styles.whenIcon} />
      <span className={styles.whenText}>
        <span className={styles.whenName}>
          <span className={styles.long}>{timing.label}</span>
          <span className={styles.short} aria-hidden>
            {timing.short}
          </span>
        </span>
        {bell && (
          <span className={cn("figure", styles.whenClock)}>
            <span className={styles.long}>
              {bellWord.replace("{time}", bell)} {zone}
            </span>
            <span className={styles.short} aria-hidden>
              {bell} {zone}
            </span>
          </span>
        )}
      </span>
    </span>
  );
}

type Figure = { key: "eps" | "revenue" | "cap"; label: string; short: string; value: string | null };

/** Satırın üç ölçüsü, sabit sırada: EPS, Gelir, Piyasa Değeri. */
function rowFigures(row: EarningsRow, m: SymbolMeta | undefined, locale: Locale, t: Dictionary): Figure[] {
  /* SIFIR GELİR YAZILMAZ (14 Kasım kararı): geliri olmayan şirkette
     (klinik aşamadaki biyoteknoloji) sağlayıcı 0 yazıyor; "0,00 $" okura
     bir şey söylemiyor. Eşik 1 birim: yuvarlama artığı da sıfır. */
  const revenue =
    row.revenueEstimate !== null && row.revenueEstimate !== undefined && Math.abs(row.revenueEstimate) >= 1
      ? /* Kod geçiliyor: sağlayıcının tahminleri şirketin ANA borsasının
           parasında (PDD CNY, AFYA BRL); dolar varsayılmaz. */
        formatMoneyCompact(row.revenueEstimate, locale, currencyOption(m?.currency))
      : null;
  const eps =
    row.epsEstimate !== null && row.epsEstimate !== undefined
      ? /* Kod boş ya da yoksa sayı işaretsiz: bilinmeyen para dolar sayılmaz
           (24 Aralık 2026, `currencyOption`). */
        formatPrice(row.epsEstimate, locale, { currency: currencyOption(m?.currency) })
      : null;
  const cap = m?.marketCap ? formatMoneyCompact(m.marketCap, locale) : null;
  return [
    { key: "eps", label: t.earnings.epsEstimate, short: "EPS", value: eps },
    { key: "revenue", label: t.earnings.revenueEstimate, short: t.earnings.revenueShort, value: revenue },
    { key: "cap", label: t.market.marketCap, short: t.earnings.marketCapShort, value: cap },
  ];
}

function DaySection({
  date,
  total,
  featured,
  rest,
  today,
  meta,
  watchSet,
  badges,
  locale,
  t,
  vote,
  holidays,
}: {
  date: string;
  total: number;
  featured: DayItem[];
  rest: DayItem[];
  today: string;
  meta: Record<string, SymbolMeta>;
  watchSet: ReadonlySet<string>;
  badges: Record<string, AnalysisBadgeData>;
  locale: Locale;
  t: Dictionary;
  vote: CalendarProps["vote"];
  holidays: readonly MarketHoliday[];
}) {
  /* Günün iki zili okurun birincil saatiyle; kapanış o günün kapanışı. */
  const bells = {
    open: timePair(date, clockOf(SESSION_BOUNDS.regularOpen), locale).primary,
    close: timePair(date, clockOf(closeMinutesFor(date, [...holidays])), locale).primary,
  };
  const away = daysBetweenEt(today, date);
  const badge = dayBadge(away);
  const words = t.calendarVisuals.dayList;
  const badgeText =
    badge === "today"
      ? t.calendar.today
      : badge === "tomorrow"
        ? t.calendar.tomorrow
        : badge === "yesterday"
          ? t.calendarVisuals.companyPage.lastYesterday
          : null;
  const [countBefore = "", countAfter = ""] = plural(total, words.reportOne, words.reportMany).split("{n}");
  const dateLabel = formatEtDateLong(date, locale);

  return (
    /* Kimlik `earnings-day-YYYY-MM-DD`: ufuk, Ay ızgarası, ana sayfanın
       bilanço tepsisi ve ajanda bu çapaya iner. */
    <Panel
      id={`earnings-day-${date}`}
      aria-label={dateLabel}
      className={styles.day}
      data-today={away === 0 || undefined}
      data-past={away < 0 || undefined}
    >
      {/* GÜN BAŞLIĞI: tarih (panel başlığı ölçüsü, degrade mürekkep),
          rozet yalnız Bugün/Yarın/Dün, sağda sayaç. Yapışkan başlık
          kalktı: gün artık en çok sekiz satır + tek açılır, kısa. */}
      <header className={styles.head}>
        <h2 className="display-ink display-ink-tight min-w-0 text-lead font-semibold tracking-[var(--track-title)]">{dateLabel}</h2>
        {/* Renk sözlüğü: mavi etkileşim/odak, "bugün" o tonda; öteki
            rozetler nötr (eski kırmızı rozet "düşüş" okunuyordu). */}
        {badgeText && (
          <span className={styles.badge} data-tone={badge === "today" ? "today" : undefined}>
            {badgeText}
          </span>
        )}
        <span className={cn("figure", styles.count)}>
          {countBefore}
          <b>{total}</b>
          {countAfter}
        </span>
      </header>

      <div className={styles.body}>
        <ul className={styles.rows}>
          {featured.map(({ row }) => (
            <DayRow
              key={row.id}
              row={row}
              m={meta[row.symbol]}
              watched={watchSet.has(row.symbol)}
              badge={badges[`${row.symbol}:${row.reportDate}`]}
              view={rowVote(row, vote)}
              bells={bells}
              upcoming={away >= 0}
              locale={locale}
              t={t}
            />
          ))}
        </ul>
        {(() => {
          const items = rest.map(({ row, marketCap }) => {
            const logo = listLogoSrc(row.symbol);
            return {
              symbol: row.symbol,
              name: meta[row.symbol]?.name ?? "",
              cap: marketCap ? formatMoneyCompact(marketCap, locale) : null,
              /* Yalnız logosu olanda alan var: yüzlerce sembollü günde
                 `logo: null` yükü taşınmasın (gerekçe `DayMore`). */
              ...(logo ? { logo } : {}),
              ...(watchSet.has(row.symbol) ? { watched: true } : {}),
            };
          });
          /* TAM SATIRSIZ GÜN (21 Aralık 2026, canlı inceleme): günün
             hepsi beklentisiz fonsa ilk birkaçı doğrudan sade satır, kalanı
             açılırda. Gün tek bir "Diğer N Şirket" düğmesine inmesin. */
          const plain = featured.length === 0 ? items.slice(0, PLAIN_LEAD) : [];
          const folded = items.slice(plain.length);
          return (
            <>
              {plain.length > 0 && <DayPlainRows items={plain} watchedLabel={t.dayRail.watchedNote} />}
              {folded.length > 0 && (
                <DayMore
                  label={plural(folded.length, words.othersOne, words.othersMany).replace("{n}", String(folded.length))}
                  watchedLabel={t.dayRail.watchedNote}
                  items={folded}
                />
              )}
            </>
          );
        })()}
      </div>
    </Panel>
  );
}

function DayRow({
  row,
  m,
  watched,
  badge,
  view,
  bells,
  upcoming,
  locale,
  t,
}: {
  row: EarningsRow;
  m: SymbolMeta | undefined;
  watched: boolean;
  badge: AnalysisBadgeData | undefined;
  view: VoteView | null;
  bells: { open: string; close: string };
  upcoming: boolean;
  locale: Locale;
  t: Dictionary;
}) {
  const figures = rowFigures(row, m, locale, t);
  /* Telefonda satırın sağında TEK değer: gelir beklentisi, yoksa piyasa
     değeri (ölçek); öteki ölçüler pencereyle birlikte ikinci satıra iner. */
  const lead = figures[1].value ? figures[1] : figures[2];
  return (
    <li className={styles.row}>
      {/* Satır bir <a> DEĞİL, yüzeyi kaplayan bir <a> taşıyan kutu: analiz
          rozeti, takvim düğmesi ve oy kendi denetimlerini taşıyor; iç içe
          bağlantı geçersiz HTML. Hedef şirketin BİLANÇO sayfası (24 Ekim:
          takvim "ne zaman" sorusu soruyor, cevabın tamamı orada). */}
      <Link
        href={earningsHref(row.symbol)}
        prefetch={false}
        aria-label={`${row.symbol} ${m?.name ?? ""}`}
        className={styles.rowLink}
        data-cc={row.symbol}
      />
      <span className={styles.who}>
        <LogoTile symbol={row.symbol} logoUrl={listLogoSrc(row.symbol)} size="md" />
        <span className={styles.whoText}>
          <span className={styles.symbolLine}>
            <span className={styles.symbol}>{row.symbol}</span>
            {watched && <Star weight="fill" className={styles.star} aria-label={t.dayRail.watchedNote} role="img" />}
            {badge && (
              <span className={styles.analysis}>
                {/* Sıkı kip: satırda küçük; tam hap ad sütununu yiyordu. */}
                <AnalysisBadge badge={badge} t={t} size="sm" compact />
              </span>
            )}
          </span>
          <span className={styles.name}>{m?.name ?? ""}</span>
        </span>
      </span>
      {/* Telefonda satırın sağındaki TEK değer (kopya, `aria-hidden`):
          ekran okuyucu aynı ölçüyü aşağıdaki sırasında duyar. */}
      <span aria-hidden className={styles.lead}>
        <span className={styles.figureLabel}>{lead.short}</span>
        <span className={cn("figure", styles.figureValue)}>{lead.value ?? "–"}</span>
      </span>
      {/* Telefonda ikinci sıra (adın hizasında), geniş ekranda
          `display: contents` ile satırın alt ızgara hücreleri. */}
      <span className={styles.meta}>
        <When hour={row.hour} bells={bells} locale={locale} t={t} />
        {figures.map((figure) => (
          <span
            key={figure.key}
            className={styles.figure}
            data-key={figure.key}
            data-lead={figure === lead || undefined}
            data-empty={figure.value ? undefined : ""}
          >
            <span className={styles.figureLabel}>
              <span className={styles.long}>{figure.label}</span>
              <span className={styles.short} aria-hidden>
                {figure.short}
              </span>
            </span>
            <span className={cn("figure", styles.figureValue)}>{figure.value ?? "–"}</span>
          </span>
        ))}
        <span className={styles.cal}>
          {upcoming && <AddToCalendar symbol={row.symbol} date={row.reportDate} label={t.earnings.addToCalendar} compact />}
        </span>
      </span>
      {/* OY satırın ALTINDA tek ince satır (21 Aralık 2026): gün başına
          blok değil, yalnız tam satırlarda ve geri planda. */}
      {view && (
        <span className={styles.vote}>
          <EarningsVote
            view={view}
            prompt
            signedIn
            labels={t.earningsSeason.vote}
            lock=""
            variant="card"
            signInHref="/giris"
            locale={locale}
          />
        </span>
      )}
    </li>
  );
}
