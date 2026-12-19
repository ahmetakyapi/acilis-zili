import { OpeningScene } from "@/components/brand/OpeningScene";
import type { Metadata } from "next";
import { GuideHint } from "@/components/article/GuideHint";
import { PageShare } from "@/components/article/PageShare";
import { AnswerFacts, type AnswerFact } from "@/components/answers/AnswerFacts";
import { AnswerLinks } from "@/components/answers/AnswerLinks";
import { SessionBand, SessionTransition, type SessionBandSegment } from "@/components/answers/SessionBand";
import { activeSession, phaseKey, sessionRows } from "@/components/calendar/session-band";
import styles from "@/components/answers/Answers.module.css";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import polish from "@/components/motion/UtilityExperience.module.css";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { SessionRefresh } from "@/components/today/SessionRefresh";
import { DataStamp, PageHeader, Panel, PanelHeader, PanelLink } from "@/components/ui/primitives";
import { getHolidays, getStatus } from "@/lib/data";
import { getI18n, type Dictionary, type Locale } from "@/lib/i18n";
import {
  clockShifts,
  dayAnswer,
  fill,
  holidayName,
  holidayRows,
  longDate,
  regularHours,
  seasonHours,
  shiftRows,
  weekdayName,
  type DayAnswer,
} from "@/lib/market-answers";
import {
  AFTER_HOURS_MINUTES,
  OVERNIGHT_FIRST_SESSION,
  daysBetweenEt,
  marketPhase,
  todayEt,
} from "@/lib/market-hours";
import { TR_ZONE, displayZone, nextZoneMidnight } from "@/lib/session-clock";
import { pageAlternates } from "@/lib/site";

const PATH = "/abd-borsasi-saatleri";
const DASH = "–";

/* Künye açıklaması saatleri HESAPLAR: "yazın 16:30–23:00, kışın 17:30–00:00"
   cümlesindeki dört saat o yılın ABD saat değişikliği günlerinden çıkar
   (`seasonHours`); sabit yazılsaydı ABD kuralı değiştiği gün arama sonucu
   yanlış saat gösterirdi. `pageMetadata` sabit metin aldığı için künye
   burada elle kuruluyor; canonical ve hreflang yine `pageAlternates`ten. */
export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const L = t.marketHours;
  const season = seasonHours(Number(todayEt().slice(0, 4)));
  const range = (hours: { open: { tr: string }; close: { tr: string } }) =>
    `${hours.open.tr}${DASH}${hours.close.tr}`;
  const description = season
    ? fill(L.metaDescription, { summer: range(season.summer), winter: range(season.winter) })
    : fill(L.metaDescriptionSingle, {
        hours: range(dayAnswer(new Date(), await getHolidays(), locale).next),
      });
  return {
    title: L.metaTitle,
    description,
    alternates: pageAlternates(PATH, locale),
  };
}

/** İlk cümle: günün dalı + o günün saatleri. Saatler yer tutucudan. */
function answerSentence(answer: DayAnswer, L: Dictionary["marketHours"], locale: Locale, active: ReturnType<typeof activeSession>): string {
  const next = fill(
    answer.next.dayOffset === 0 ? L.nextToday : answer.next.dayOffset === 1 ? L.nextTomorrow : L.nextDate,
    {
      date: longDate(answer.next.date, locale, { year: false, weekday: true }),
      open: answer.next.open.tr,
      openNy: answer.next.open.ny,
    },
  );
  if (active?.key === "overnight") return fill(L.activeNight, { next });
  if (active?.key === "pause") return fill(L.activePause, { next });
  if (active?.key === "after" && answer.kind !== "afterHours") return fill(L.activeAfter, { next });
  const sentence = fill(L.answer[answer.kind], {
    open: answer.today?.open.tr ?? "",
    close: answer.today?.close.tr ?? "",
    openNy: answer.today?.open.ny ?? "",
    closeNy: answer.today?.close.ny ?? "",
    holiday: answer.holiday ? holidayName(answer.holiday, locale) : "",
    next,
  });
  return answer.today && answer.halfDay ? `${sentence}${L.answerHalfDay}` : sentence;
}

/**
 * /abd-borsasi-saatleri — "ABD BORSASI KAÇTA AÇILIYOR, ŞU AN AÇIK MI"
 * (14 Kasım 2026, SEO denetimi).
 *
 * Soru her gün aranıyor ve sitede kendi adresi yoktu: cevap ana sayfanın
 * geri sayımında, rehber yazısının ortasında ve seans rozetinde dağınıktı.
 * Bu sayfa soruyu tek adreste, İLK CÜMLEDE, sunucuda hesaplanmış güncel
 * değerle yanıtlıyor (alıntılanabilir cevap; kalıp `/bilancolar/[symbol]`):
 * `h1`in altındaki cümle günün dalını söyler (hafta sonu, tatil, yarım gün,
 * ön seans, açık, kapandı), ham HTML'de durur.
 *
 * SAAT TEK KAYNAK (`.claude/rules/veri-ve-onbellek.md` → "Saat: TR Önce").
 * Dosyada tek bir saat yazılı değil; hepsi `lib/market-answers.ts` →
 * `lib/session-clock.ts` / `lib/market-hours.ts` zincirinden, günün
 * tarihiyle. Yaz saati geçiş GÜNLERİ de hesaplanıyor (`clockShifts`).
 *
 * BU SAYFADA BİRİNCİL SAAT İKİ DİLDE DE TÜRKİYE. Sitenin geri kalanında
 * İngilizce arayüz New York saatini öne alır (`zoneTag`); buranın sorusu
 * ise adıyla "Türkiye saatiyle" ve İngilizce başlık da "in Türkiye Time".
 * Sütunlar adlarıyla yazıldığı için ("Türkiye Saati", "New York Saati")
 * hangi saatin hangisi olduğu künyesiz de açık.
 *
 * "BUGÜN" OKUYUCUNUN GÜNÜ, New York'un değil — gerekçe `dayAnswer`.
 *
 * Ekran sırası (`.claude/rules/arayuz.md`): başlık (ilk cümle) → ölçü
 * ızgarası (açılış, kapanış, şu an) → seans şeridi ve tablosu → yaz saati
 * geçişleri → yarım günler → Sık Sorulanlar → DataStamp → GuideHint.
 * Ana görsel seans şeridi; `SessionRail` neden kullanılmadı:
 * `components/answers/SessionBand.tsx`.
 *
 * DİNAMİK: dil ve günün durumu istek anında okunur. Açık kalan sekme
 * seans sınırında ve okuyucunun gece yarısında kendini tazeler
 * (`SessionRefresh`, yalnız içe aktarıldı).
 *
 * ÖLÇÜM (yerel, sahte sağlayıcı, 14 Kasım cumartesi; TR ve EN, açık ve koyu):
 * 390 ve 1440'ta yatay taşma 0, tek `h1`, üç tablo kabında
 * scrollWidth − clientWidth 0.
 */
export default async function MarketHoursPage() {
  const { locale, t } = await getI18n();
  const L = t.marketHours;
  const [holidays, status] = await Promise.all([getHolidays(), getStatus()]);
  const now = new Date();
  const answer = dayAnswer(now, holidays, locale);
  const phase = marketPhase(status);
  /* getHolidays kesintide boş dizi döndürüyor. Takvim yokken standart
     saatler yine bilinir, şu an işlem yapıldığı veya sıradaki seansın
     tarihi söylenemez. Takvim yılının sınırında da aynı kural geçerli. */
  const covered = holidays.some((row) => row.date.slice(0, 4) === phase.day.slice(0, 4));
  const active = covered ? activeSession(phase) : null;
  const current = active?.key;
  const next = phaseKey(phase.next);
  const names = {
    overnight: L.sessionOvernight,
    pre: L.sessionPre,
    regular: L.sessionRegular,
    after: L.sessionAfter,
    pause: L.sessionPause,
    closed: L.nextClosed,
  } satisfies Record<SessionBandSegment["key"] | "closed", string>;

  /* Takvimde "bugün" okuyucunun günü. Şeritte işlem sürüyorsa o işlem
     gününü, kapalıysa sıradaki seansı çiz. Örneğin Türkiye'de cumartesi
     01.00'de New York hâlâ cuma akşam seansında. */
  const day = phase.day;
  const shown = regularHours(day, holidays);
  const offset = daysBetweenEt(answer.dayDate, day);
  const shortDate = (date: string) => longDate(date, locale, { year: false });
  const dayLabel = offset === 0
    ? L.dayToday
    : offset === 1
      ? L.dayTomorrow
      : longDate(day, locale, { year: false, weekday: true });
  const closedForHoliday = !current && answer.kind === "holiday" && answer.holiday;
  const tableRows = sessionRows(day, holidays).filter((row) => covered || row.key !== "pause");
  const regular = tableRows.find((row) => row.key === "regular");
  const facts: AnswerFact[] = [
    {
      label: L.factState,
      value: current ? names[current] : L.state[answer.kind],
      sub: closedForHoliday ? holidayName(closedForHoliday, locale)
        : current ? fill(L.tradingDay, { date: shortDate(day) }) : shortDate(answer.dayDate),
    },
    {
      label: offset > 0 ? L.factNextOpen : L.factOpen,
      value: shown.open.tr,
      sub: `${dayLabel} · New York ${shown.open.ny}`,
    },
    {
      label: offset > 0 ? L.factNextClose : L.factClose,
      value: shown.close.tr,
      sub: `${shown.halfDay ? L.halfDayTag : shortDate(regular?.trEnd ?? day)} · New York ${shown.close.ny}`,
    },
  ];

  /* Seans pencereleri: `sessionWindows` "tr" ile çağrılınca birincil saat
     Türkiye, ikincil New York (bu sayfanın sırası, yukarıdaki not).
     Günlük ara da şeritte kendi süresiyle yer alır. Cuma ve tatil öncesi
     olmayan arayı merkez hesap zaten çıkarır. */
  /* 23x5 PANELİ (28 Kasım). Gece seansının saatleri o günün tarihiyle
     hesaplanıyor (yaz saatinde TR 04:00–11:00, kışın 05:00–12:00); geçişten
     önce "itibarıyla" cümlesi, sonra "işlem görüyor". Saatler ilk gece
     seansının günü için: geçişten önce bugünün saatiyle yanlış olabilirdi. */
  const overnightDay = day >= OVERNIGHT_FIRST_SESSION ? day : OVERNIGHT_FIRST_SESSION;
  const nightWindows = day === overnightDay ? tableRows : sessionRows(overnightDay, holidays);
  const night = nightWindows.find((window) => window.key === "overnight");
  const nightPause = nightWindows.find((window) => window.key === "pause");
  const split = (range: string | undefined) => (range ?? "").split(/[–-]/);
  const [nightOpen, nightClose] = split(night?.tr);
  const [nightOpenNy, nightCloseNy] = split(night?.ny);
  const [pauseFrom, pauseTo] = split(nightPause?.tr);
  const overnightLead = fill(
    todayEt(now) >= OVERNIGHT_FIRST_SESSION || status.overnightOpen ? L.overnightLeadLive : L.overnightLeadSoon,
    {
      date: longDate(OVERNIGHT_FIRST_SESSION, locale, { year: true, weekday: true }),
      open: nightOpen,
      close: nightClose,
      openNy: nightOpenNy,
      closeNy: nightCloseNy,
    },
  );

  /* Yaz saati: bu yıl ve gelecek yıl. Türkiye için aynı hesap boş dönerse
     "Türkiye uygulamıyor" cümlesi basılır — ezberden değil, veriden. */
  const year = Number(answer.dayDate.slice(0, 4));
  const shifts = shiftRows([year, year + 1], answer.dayDate);
  const trShifts = [year, year + 1].flatMap((y) => clockShifts(y, TR_ZONE));

  const halfDays = holidayRows(holidays, answer.dayDate).filter((row) => row.kind === "early" && !row.past);

  /* Tazeleme: seans anlatısının değiştiği ilk an ya da okuyucunun gece
     yarısı ("bugün" o an değişir), hangisi erkense. */
  const midnight = nextZoneMidnight(now.getTime(), displayZone(locale));
  const refreshAt = midnight < status.nextTransition ? midnight : status.nextTransition;

  return (
    <MotionExperience className={polish.page}>
      <ScrollProgress />
      <SessionRefresh atIso={refreshAt.toISOString()} />
      <BreadcrumbJsonLd locale={locale} items={[{ name: L.title, path: PATH }]} />
      <PageHeader
        action={<OpeningScene />}
        title={L.title}
        subtitle={covered ? answerSentence(answer, L, locale, active) : L.standardLead}
        share={<PageShare compactOnMobile align="right" path={PATH} title={L.title} locale={locale} t={t} />}
      />

      {covered && <AnswerFacts label={L.factsLabel} facts={facts} />}

      <Panel>
        <PanelHeader
          title={L.sessionsTitle}
          meta={!covered ? L.standardHours : shown.halfDay ? `${dayLabel} · ${L.halfDayTag}` : dayLabel}
        />
        {covered && (
          <SessionTransition title={L.nextPhase} name={names[next]} phase={next} at={phase.at} locale={locale} labels={L} />
        )}
        <SessionBand
          label={L.sessionsBandLabel}
          current={current}
          segments={tableRows.map((w) => ({ key: w.key, name: names[w.key], time: w.tr, minutes: w.minutes }))}
        />
        <table className={`${styles.table} ${styles.sessionTable}`}>
          <thead>
            <tr>
              <th scope="col">{L.colSession}</th>
              <th scope="col">{L.colTr}</th>
              <th scope="col">{L.colNy}</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((w) => (
              <tr key={w.key} aria-current={w.key === current ? "time" : undefined}>
                <td data-strong>{names[w.key]}</td>
                <td data-strong data-num className="numeral">
                  {w.tr}
                  {covered && w.trEnd !== day && (
                    <span className={styles.sessionDate}>
                      {w.trStart === w.trEnd ? shortDate(w.trEnd) : fill(L.endsOn, { date: shortDate(w.trEnd) })}
                    </span>
                  )}
                </td>
                <td data-num className="numeral">
                  {w.ny}
                  {covered && w.nyStart !== day && (
                    <span className={styles.sessionDate}>{fill(L.beginsOn, { date: shortDate(w.nyStart) })}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.note}>{L.sessionsNote}</p>
      </Panel>

      <Panel>
        <PanelHeader
          title={L.overnightTitle}
          action={
            <span className="flex flex-wrap gap-3 text-small font-semibold text-primary-ink">
              {/* Kaynak bağlantıları 20 px yüksekti (19 Aralık 2026, 390); telefonda 44. */}
              <a className="inline-flex min-h-11 items-center hover:underline sm:min-h-0" href="https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2026-77">Nasdaq</a>
              <a className="inline-flex min-h-11 items-center hover:underline sm:min-h-0" href="https://www.nyse.com/trade/equities/extended-hours-trading">NYSE Arca</a>
            </span>
          }
        />
        <p className={styles.prose}>{overnightLead}</p>
        <ul className={styles.notes}>
          {nightPause && <li>{fill(L.overnightPause, { pauseFrom, pauseTo })}</li>}
          {L.overnightPoints.map((point) => <li key={point}>{point}</li>)}
        </ul>
      </Panel>

      {shifts.length > 0 && (
        <Panel>
          <PanelHeader title={L.dstTitle} />
          <p className={styles.prose}>{trShifts.length === 0 ? L.dstLead : L.dstLeadGeneric}</p>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{L.colDate}</th>
                <th scope="col">{L.colShift}</th>
                <th scope="col">{L.colAfter}</th>
                <th scope="col" className="hidden sm:table-cell">{L.colLead}</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((shift) => (
                <tr key={shift.date} data-past={shift.past || undefined}>
                  <td data-strong data-num>
                    {longDate(shift.date, locale)}
                    {shift.past && <span className="sr-only"> ({L.passed})</span>}
                  </td>
                  <td>{shift.kind === "start" ? L.shiftStart : L.shiftEnd}</td>
                  <td data-strong data-num className="numeral">
                    {shift.open.tr}{DASH}{shift.close.tr}
                    {/* Telefonda düşen sütun bu hücrenin altına iner. */}
                    <span className={styles.subPhone}>{fill(L.leadHours, { n: shift.leadHours })}</span>
                  </td>
                  <td data-num className="hidden sm:table-cell">{fill(L.leadHours, { n: shift.leadHours })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      <Panel>
        <PanelHeader
          title={L.halfTitle}
          action={<PanelLink href="/abd-borsasi-tatil-gunleri">{L.allHolidays}</PanelLink>}
        />
        <p className={styles.prose}>
          {!covered ? t.marketHolidays.emptyTitle : halfDays.length > 0 ? fill(L.halfLead, { hours: AFTER_HOURS_MINUTES / 60 }) : L.halfEmpty}
        </p>
        {covered && halfDays.length > 0 && (
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{L.colHalfDay}</th>
                <th scope="col">{t.marketHolidays.colHoliday}</th>
                <th scope="col">{L.colHalfClose}</th>
              </tr>
            </thead>
            <tbody>
              {halfDays.map((row) => (
                <tr key={row.holiday.date}>
                  <td data-strong>
                    {longDate(row.holiday.date, locale)}
                    <span className={styles.sub}>{weekdayName(row.holiday.date, locale)}</span>
                  </td>
                  <td>{holidayName(row.holiday, locale)}</td>
                  <td data-strong data-num className="numeral">
                    {row.close?.tr}
                    <span className={styles.sub}>New York {row.close?.ny}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <AnswerLinks t={t} current={PATH} />

      <DataStamp className="px-(--panel-inset)" source={L.stampSource} note={L.stampNote} locale={locale} labels={t.data} />

      <GuideHint
        label={t.guide.contextLabel}
        locale={locale}
        slugs={["borsa-nasil-isler", "emir-tipleri"]}
        className="pt-1"
      />
    </MotionExperience>
  );
}
