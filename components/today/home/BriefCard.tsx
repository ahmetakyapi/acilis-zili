import { BriefBody } from "@/components/today/BriefBody";
import { BriefFigures, BriefLedger, ledgerRefs } from "@/components/today/BriefLedger";
import { LedgerLinker } from "@/components/today/LedgerLinker";
import { getBriefLedger } from "@/lib/brief-ledger-data";
import { BriefSwitch, type BriefView } from "@/components/today/BriefSwitch";
import {
  BRIEF_PUBLISH,
  briefPublishTime,
  getEarningsBetween,
  getEventsBetween,
  getHolidays,
  getLatestBriefResult,
  weekAnchor,
} from "@/lib/data";
import { MAX_CARD_STOCKS, ledgerWindow } from "@/lib/brief-ledger";
import { briefReleases } from "@/lib/home-figures";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { formatEtDateLong, formatEtDateCompact } from "@/lib/utils";
import { TR_ZONE, displayZone } from "@/lib/session-clock";

/**
 * Günün özeti — düz beyaz belge ve accent çerçeve (degradesi bir dönem
 * kalktı, gerekçe BriefSwitch'te). Bu kartın öne çıkması bilinçli: günü tek
 * paragrafta okumak ürünün vaadi.
 *
 * Kart iki metin taşıyor: günlük ve haftalık bülten. İkisi de burada
 * çekiliyor, sekme geçişi istemcide oluyor (BriefSwitch).
 *
 * "Bugünün kaydı" yerine "en son kayıt" okunuyor. Günlük bülten 16:00'da
 * yazıldığı için gün içinde saatlerce boş duran bir kutu vardı; artık dünkü
 * metin duruyor ve üstünde tarihini söyleyen bir uyarı var.
 */
/* ÖZET, BİLANÇO LİSTESİ KISAYSA UZUYOR. Sol kolonun boyu büyük ölçüde iki
   panele bağlı: günün özeti ve bugün bilanço açıklayanlar. İkincisi o günün
   takvimine bakıyor ve boş bir günde 113 piksele düşüyor (ölçüldü, iki
   satır) — o gün sol kolon sağdan 197 piksel kısa kalıyor ve `FillColumn`
   kapatacak yalnızca bir gizli satır buluyor.

   Kısa günde özetin katlanma noktası iki paragraf aşağı iniyor. Sayı
   ölçümden: açık dört paragraf 308 piksel tutuyor, yani paragraf başına
   ortalama 77 — iki paragraf açığın çoğunu kapatıyor, kalanı doldurma
   mekanizmasına kalıyor. Paragraf boyları 44 ile 132 piksel arasında
   değiştiği için hedef tam tutturulmuyor; amaç eşitlemek değil, uçurumu
   kapatmak.

   SAYIM BEDAVA: `getEarningsBetween` `cache()` sarmalı ve aynı istek içinde
   `EarningsToday` de aynı sorguyu soruyor — sağlayıcıya bir kez gidiliyor. */
const KISA_BILANCO_ESIGI = 3;
const OZET_TABAN_SATIR = 4;
const OZET_EK_SATIR = 4;
/* GENİŞ EKRAN ÖNİZLEMESİ (28 Kasım, görsel tur 3; gerekçe BriefBody →
   `widePreview`). Okunur karakter bütçesi: giriş paragrafı (tipik
   220–320) ve ilk iki madde açık, gerisi "Tümünü Gör"de. Yukarıdaki "kısa
   günde uzama" kararı yine `openLines` ile duruyor ama tek listeli günlük
   bültende hiç devreye girmiyordu (liste bütün kalıyor); kolonların dengesi
   artık `FillColumn`ın yedek satırlarında. */
const BRIEF_WIDE_PREVIEW = 700;

export async function BriefCard({ locale, t }: { locale: Locale; t: Dictionary }) {
  const today = todayEt();
  const [dailyResult, weeklyResult, bugunBilanco] = await Promise.all([
    getLatestBriefResult(locale, "daily"),
    getLatestBriefResult(locale, "weekly"),
    getEarningsBetween(today, today),
  ]);
  const daily = dailyResult.ok ? dailyResult.row : null;
  const weekly = weeklyResult.ok ? weeklyResult.row : null;
  /* KAYIT DEFTERİ'NİN KÜÇÜK HÂLİ (25 Ekim görsel zirve): bülten
     sayfasındaki bantla aynı kaynak (`getBriefLedger`). Günlükte dört
     endeks 1 Ocak 2027'den beri çizilmiyor (gerekçe BriefLedger → card). Okunamazsa bant kalkar, metin kalır.
     ÖLÇÜLER DE GELDİ (6 Kasım, sahibinin sözü: "metin duvarı gibi").
     Kart artık bandın ölçülerini de (10 yıllık, VIX, dolar/TL) taşıyor
     (`detail: true`). GÜNLÜKTE HİSSELER DE VAR (2 Ocak 2027; 6 Kasım'dan
     beri yoktu, çünkü bir sembolün bar hatası endeksleri düşürüyordu; iki
     istek artık ayrı, lib/brief-ledger-data.ts → `getBriefLedger`).
     Haftalıkta yok: kartı dört endeksin haftası dolduruyor. Endeks barları ve ölçüler kendi önbelleklerinde,
     sayfa ile kart aynı sonucu okuyor.

     GÜNÜN VERİLERİ: bültenin anlattığı açıklamalar, takvimden — Bugünün
     Akışı'nın okuduğu aynı satırlar (CLAUDE.md "Veri dürüstlüğü" 3).
     Pencere seansın günü → bültenin günü, yayın saatine kadar (kural ve
     testi `lib/home-figures.ts`). Yalnız günlükte: haftalığın onlarca
     açıklaması kartta iki karoya sığmaz, bülten sayfası anlatıyor.
     PARALEL VE BAĞIMSIZ (6 Kasım, inceleme). Takvim sorgusu bandın
     penceresini bekliyordu: bant bitince sırayla başlıyor ve bant
     düşünce (sağlayıcı hatası) açıklamalar da kalkıyordu. Pencere
     (`ledgerWindow`, seans = bültenden önceki işlem günü) tatil
     listesinden önden hesaplanıyor; sorgu bantla paralel. Bant yoksa
     kart açıklamaları yalnız basar (`BriefFigures`).
     `getEventsBetween` ve `getHolidays` hatayı yutuyor (boş liste):
     düşen veritabanı sayfayı çökertmez, yalnız açıklamalar kalkar. */
  const dailyWindowP = daily
    ? getHolidays().then((holidays) => ledgerWindow(daily.briefDate, "daily", holidays))
    : Promise.resolve(null);
  const [dailyData, weeklyLedger, dailyReleases] = await Promise.all([
    daily ? getBriefLedger(daily.briefDate, "daily", daily.bodyMd, true) : null,
    weekly ? getBriefLedger(weekly.briefDate, "weekly", weekly.bodyMd, true, false) : null,
    dailyWindowP.then(async (window) =>
      daily && window
        ? briefReleases(await getEventsBetween(window.session, daily.briefDate), {
            from: window.session,
            briefDate: daily.briefDate,
            publishTimeEt: BRIEF_PUBLISH.daily.time,
          })
        : [],
    ),
  ]);
  /* Şerit de metindeki bağlar da aynı kesilmiş listeden: şeritte olmayan
     şirkete giden bağ dokununca hiçbir şey yapmıyordu. */
  const dailyLedger = dailyData && { ...dailyData, stocks: dailyData.stocks.slice(0, MAX_CARD_STOCKS) };
  const acikSatir =
    bugunBilanco.length < KISA_BILANCO_ESIGI
      ? OZET_TABAN_SATIR + OZET_EK_SATIR
      : OZET_TABAN_SATIR;

  const thisWeek = weekAnchor(today);

  const stampOf = (row: NonNullable<typeof daily>) => {
    const time = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
      timeZone: "Europe/Istanbul",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(row.generatedAt));
    /* Künye BAŞLIĞIN ALTINDA (BriefSwitch); "Yayımlandı" ile Title Case
       künye kalıbı ("20:04 Güncellendi"). */
    return (row.generatedBy === "claude" ? t.homeDesk.bylineClaude : t.homeDesk.byline).replace("{time}", time);
  };

  const weekRange = (anchor: string) =>
    t.brief.weeklyRange
      .replace("{start}", formatEtDateCompact(anchor, locale))
      .replace("{end}", formatEtDateCompact(addEtDays(anchor, 4), locale));

  const dailyView: BriefView | null = daily && {
    headline: daily.headline,
    stamp: stampOf(daily),
    dateLabel: formatEtDateLong(daily.briefDate, locale),
    dateShort: formatEtDateCompact(daily.briefDate, locale),
    current: daily.briefDate === today,
    staleNote:
      daily.briefDate === today
        ? null
        : t.today.briefStaleNote
            .replace("{date}", formatEtDateLong(daily.briefDate, locale))
            /* Saat bugünün tarihiyle ET'den çevriliyor (kışın 17:00, yazın
               16:00 TR) — gerekçe lib/data.ts → BRIEF_PUBLISH. */
            .replace("{time}", briefPublishTime(today, "daily", displayZone(locale))),
    langNote: daily.locale === locale ? null : t.brief.fallbackNote,
    archiveHref: "/bulten",
  };

  const weeklyView: BriefView | null = weekly && {
    headline: weekly.headline,
    stamp: stampOf(weekly),
    dateLabel: weekRange(weekly.briefDate),
    dateShort: weekRange(weekly.briefDate),
    current: weekly.briefDate === thisWeek,
    staleNote:
      weekly.briefDate === thisWeek
        ? null
        : t.today.briefWeeklyStaleNote
            .replace("{range}", weekRange(weekly.briefDate))
            .replace("{time}", briefPublishTime(thisWeek, "weekly", TR_ZONE)),
    langNote: weekly.locale === locale ? null : t.brief.fallbackNote,
    archiveHref: "/bulten?tur=haftalik",
  };

  return (
    <BriefSwitch
      daily={dailyView}
      weekly={weeklyView}
      /* Gövdeler BURADA çiziliyor: `BriefBody` ve iki bültenin ham metni
         sunucuda kalıyor, istemciye yalnızca çizilmiş ağaç gidiyor. */
      dailyBody={
        daily && (
          <LedgerLinker>
            {dailyLedger ? (
              <BriefLedger
                data={dailyLedger}
                locale={locale}
                t={t}
                variant="card"
                releases={dailyReleases}
              />
            ) : (
              /* Bant düştüyse açıklamalar yalnız (6 Kasım, inceleme). */
              <BriefFigures releases={dailyReleases} locale={locale} t={t} />
            )}
            <BriefBody
              size="card-wide"
              markdown={daily.bodyMd}
              moreLabel={t.compact.showAll}
              lessLabel={t.compact.showLess}
              openLines={acikSatir}
              /* Telefonda ikinci, kısa kesme — gerekçe ve ölçüm BriefBody. */
              phonePreview
              widePreview={BRIEF_WIDE_PREVIEW}
              refs={dailyLedger ? ledgerRefs(dailyLedger) : undefined}
            />
          </LedgerLinker>
        )
      }
      weeklyBody={
        weekly && (
          <LedgerLinker>
            {weeklyLedger && (
              <BriefLedger data={weeklyLedger} locale={locale} t={t} variant="card" />
            )}
            <BriefBody
              size="card-wide"
              openLines={acikSatir}
              /* Telefonda ikinci, kısa kesme — gerekçe ve ölçüm BriefBody. */
              phonePreview
              widePreview={BRIEF_WIDE_PREVIEW}
              markdown={weekly.bodyMd}
              moreLabel={t.compact.showAll}
              lessLabel={t.compact.showLess}
              refs={weeklyLedger ? ledgerRefs(weeklyLedger) : undefined}
            />
          </LedgerLinker>
        )
      }
      labels={{
        tabs: { daily: t.brief.periodDaily, weekly: t.brief.periodWeekly },
        titles: {
          daily: t.today.briefTitle,
          weekly: t.today.briefWeeklyTitle,
        },
        /* Okunamayan bülten "henüz yazılmadı" demez (lib/data.ts →
           `getLatestBriefResult`). */
        empty: {
          daily: dailyResult.ok ? t.today.briefEmpty : t.today.briefFailed,
          weekly: weeklyResult.ok ? t.today.briefWeeklyEmpty : t.today.briefFailed,
        },
        currentBadge: { daily: t.brief.today, weekly: t.brief.thisWeek },
        periodLabel: t.today.briefPeriod,
        archive: t.brief.archiveLink,
      }}
    />
  );
}
