import type { CSSProperties } from "react";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { EmptyState, Panel, PanelHeader, PanelLink } from "@/components/ui/primitives";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  MOMENTUM_MA_DAYS,
  SAFE_HAVEN_DAYS,
  SENTIMENT_BANDS,
  sentimentBand,
  type SentimentKey,
} from "@/lib/sentiment";
import { getSentiment } from "@/lib/sentiment-data";
import { clampPulse, pulseReading, pulseTone, type PulseSide } from "@/lib/home-visuals";
import { NO_VALUE } from "@/lib/utils";
import styles from "./HomePulse.module.css";

/* ==========================================================================
   Piyasa Nabzı — ANA SAYFA RAYININ KENDİ PANELİ (14 Kasım, görsel tur)
   ========================================================================== */

/**
 * Ana sayfanın sağ rayındaki kompakt Piyasa Nabzı.
 *
 * NEDEN AYRI BİLEŞEN. Ray, /piyasalar panelinin `compact` hâlini
 * (`components/markets/SentimentPulse.tsx`) basıyordu. O kalıp 350 piksellik
 * rayda yay + puan + okumayı 160 piksellik sola yaslı bir sütuna diziyor,
 * sağında 150 piksel ölü alan bırakıyordu (canlı, 1440: yay 1062–1220, panel
 * içeriği 1051–1359); gösterge satırlarında açıklama 130 piksellik sütunda
 * üç-dört satıra kırılıyor, puan 120 piksellik noktalı bir rayla okunuyordu
 * (panel 690 piksel). Piyasalar ekranının dosyasını bu turda başka bir ajan
 * taşıyor; ray kendi görünümünü burada kuruyor, VERİ AYNI: `getSentiment`
 * (istek içinde `cache()`li — /piyasalar ile aynı anahtar, yeni sağlayıcı
 * turu yok) ve bant kuralı `lib/sentiment.ts`.
 *
 * DÜZEN:
 *   1. OKUMA TEK HİZALI BLOK: yay solda (puan yayın içinde, panelin en büyük
 *      puntosu), sağında bandın adı ve tek cümlelik anlamı. Blok içerik
 *      genişliğinin tamamını kullanır; ölü alan yok.
 *   2. GÖSTERGELER ORTAK EKSENDE (19 Aralık 2026'da değişti): tek Korku —
 *      İştah ekseni, her göstergede imin içinde puan, adın karşısında taraf.
 *      14 Kasım'daki "50 çentiğinden açılan çubuk" kalktı; gerekçe aşağıda,
 *      listenin üstündeki yorumda. Bu bir "nokta bulutu" değil: satır başına
 *      tek im, sayıyı taşıyan, ekseni başlıkta adlandırılmış (sahibinin bu
 *      turdaki önerisi: "Korku ◄──●──► İştah ekseni, noktanın yeri").
 * Ölçüm HomePulse.module.css başında.
 */
export async function HomePulse({ locale, t }: { locale: Locale; t: Dictionary }) {
  const snapshot = await getSentiment();
  return <HomePulseView locale={locale} t={t} snapshot={snapshot} />;
}

const SCORE_MAX = 100;
/* Yay: 200 × 108 görüş kutusu, yarıçap 88, kalınlık 8 (132 piksellik
   çizimde ~5 piksel: ortak şerit ölçüsü). */
const ARC = { cx: 100, cy: 100, r: 88, stroke: 8 } as const;
const ARC_GAP = 4;

function at(score: number) {
  const angle = Math.PI * (1 - score / SCORE_MAX);
  return { x: ARC.cx + ARC.r * Math.cos(angle), y: ARC.cy - ARC.r * Math.sin(angle) };
}
function arc(from: number, to: number) {
  const start = at(from);
  const end = at(to);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${ARC.r} ${ARC.r} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}
const BANDS = SENTIMENT_BANDS.map((band, index) => {
  const from = index === 0 ? 0 : SENTIMENT_BANDS[index - 1].max;
  const to = Math.min(SCORE_MAX, band.max);
  return { key: band.key, tone: band.tone, path: arc(from + (from === 0 ? 0 : ARC_GAP / 2), to - (to === SCORE_MAX ? 0 : ARC_GAP / 2)) };
});

type BandKey = (typeof SENTIMENT_BANDS)[number]["key"];

/** Saf görünüm — veri `HomePulse`ta (`olcum` skill'i). */
export function HomePulseView({
  t,
  snapshot,
}: {
  locale: Locale;
  t: Dictionary;
  snapshot: Awaited<ReturnType<typeof getSentiment>>;
}) {
  const x = t.marketExtras;
  const header = <PanelHeader title={x.pulseTitle} action={<PanelLink href="/piyasalar#piyasa-nabzi">{x.pulseDetails}</PanelLink>} />;
  if (snapshot.readings.length === 0) {
    return (
      <Panel className="min-w-0">
        {header}
        <EmptyState compact title={t.common.noData} hint={t.common.noDataHint} />
      </Panel>
    );
  }
  const overall = snapshot.overall;
  const rounded = overall !== null ? Math.round(overall) : null;
  /* Bant da yazılan sayıdan: 54,6 yayda "55" yazıp "Nötr" demesin. */
  const band = rounded !== null ? sentimentBand(rounded) : null;
  const bandNames: Record<BandKey, string> = {
    extremeFear: x.bandExtremeFear, fear: x.bandFear, neutral: x.bandNeutral, greed: x.bandGreed, extremeGreed: x.bandExtremeGreed,
  };
  const bandNotes: Record<BandKey, string> = {
    extremeFear: x.bandNoteExtremeFear, fear: x.bandNoteFear, neutral: x.bandNoteNeutral, greed: x.bandNoteGreed, extremeGreed: x.bandNoteExtremeGreed,
  };
  const names: Record<SentimentKey, string> = {
    vix: x.pulseVix, momentum: x.pulseMomentum, breadth: x.pulseBreadth, credit: x.pulseCredit, safeHaven: x.pulseSafeHaven,
  };
  const hints: Record<SentimentKey, string> = {
    vix: x.hintVix,
    momentum: x.hintMomentum.replace("{days}", String(MOMENTUM_MA_DAYS)),
    breadth: x.hintBreadth,
    credit: x.hintCredit,
    safeHaven: x.hintSafeHaven.replace("{days}", String(SAFE_HAVEN_DAYS)),
  };
  const marker = overall !== null ? at(overall) : null;
  const gaugeLabel =
    rounded !== null && band
      ? x.gaugeAria.replace("{score}", String(rounded)).replace("{band}", bandNames[band.key])
      : x.pulseInsufficient;
  const P = t.homeVisuals.pulse;
  const sideNames: Record<PulseSide, string> = { fear: P.sideFear, neutral: P.sideNeutral, appetite: P.sideAppetite };
  const shortSides: Record<PulseSide, string> = { fear: P.axisFear, neutral: P.sideNeutral, appetite: P.axisAppetite };
  return (
    /* Panel bir KAP: tablette (768–1279, tam genişlik) okuma solda,
       göstergeler sağda (HomePulse.module.css → "GENİŞ KAP"). */
    <Panel className={styles.panel}>
      {header}
      <div className={styles.body}>
        <div className={styles.reading}>
          <div className={styles.gauge}>
            <svg viewBox="0 0 200 108" role="img" aria-label={gaugeLabel}>
              {BANDS.map((item) => (
                <path
                  key={item.key}
                  d={item.path}
                  fill="none"
                  strokeWidth={ARC.stroke}
                  strokeLinecap="round"
                  data-tone={item.tone}
                  data-band={item.key}
                  data-active={band === null || band.key === item.key || undefined}
                  /* Bantlar görünüme girince uçtan uca çizilir
                     (MotionExperience `arc`); JS yoksa tam çizili. */
                  pathLength={1}
                  data-motion-draw="arc"
                  style={{ strokeDasharray: 1 }}
                />
              ))}
              {marker && <circle cx={marker.x} cy={marker.y} r={ARC.stroke / 2 + 3} className={`spark-dot ${styles.marker}`} />}
            </svg>
            <strong className="numeral" aria-hidden="true">{rounded ?? NO_VALUE}</strong>
            {/* YAYIN UÇLARINDA 0 VE 100 (19 Aralık 2026, telefon turu 3).
                Ölçek "0 Korku · 100 İştah" künyesiyle okunuyordu: sahibi
                puanın neyin üzerinden olduğunu sordu. Uçlar artık sayının
                kendisini taşıyor; künye satırı kalktı. */}
            <span className={styles.arcEnds} aria-hidden="true">
              <span>0</span>
              <span>{SCORE_MAX}</span>
            </span>
          </div>
          <div className={styles.verdict}>
            <b data-tone={band?.tone ?? "flat"}>{band ? bandNames[band.key] : x.pulseInsufficientShort}</b>
            {band && <p>{bandNotes[band.key]}</p>}
          </div>
        </div>
        {/* KORKU ◄ ● ► İŞTAH (19 Aralık 2026, telefon turu 3; sahibinin
            sözü: "buradaki yazılar anlaşılabilir değil"). Eski satır ad +
            renkli puan + 50'den açılan yarım çubuktu; üç soru cevapsızdı:
            "VIX 100" puan mı VIX'in kendisi mi, renk neye göre (54 yeşil,
            42 kırmızı), ortadan başlayan çubuk ne. Şimdi:
            - Listenin tepesinde TEK eksen: solda Korku, sağda İştah, ortada
              50. Lejant cümlesi yok; uçların adı ve yerleşim anlatıyor.
            - Her göstergede aynı eksende yuvarlak im ve imin İÇİNDE puan:
              sayı bir konumdur, VIX seviyesi değil (ham değer /piyasalar
              ayrıntısında, kendi birimiyle).
            - Adın karşısında tarafın adı ("İştah Tarafında"); renk tarafın
              rengi ve kuralı yaydaki bantlarla aynı (lib/home-visuals.ts →
              `pulseSide`; 45 altı korku, 55 ve üstü iştah, arası ortada).
            - Kulvarın sol yarısı korku, sağ yarısı iştah tonunda.
            Açıklama cümlesi görünmez (ekran okuyucu ve `title`). */}
        <div className={styles.readings}>
          {/* 1 OCAK 2027: GÖSTERGELER TEK SATIR, TELEFONDA KATLI. "Korku · 50 ·
              İştah" eksen başlığı yayın altındaki 0–100 ölçeğini ikinci kez
              kuruyordu ve ilk bakışta kalabalıktı; uçların adı artık her
              satırın sağında tek sözcük ("Korku" / "İştah"), kulvarın iki
              tonu yerinde. Cevap yaydaki puan ve bandın adı: telefonda beş
              göstergenin hepsi katlamada, geniş ekranda açık. */}
          <FoldToggle id="nabiz-gostergeleri" phone hiddenCount={snapshot.readings.length} more={P.showReadings} less={P.hideReadings}>
          <ul className={styles.list} data-draw>
            {snapshot.readings.map((reading, index) => {
              /* İmdeki sayı ile tarafın adı aynı yuvarlanmış puandan
                 (`pulseReading`): 54,6 "55" yazıp "Ortada" demesin. */
              const score = clampPulse(reading.score);
              const { shown, side } = pulseReading(score);
              const tone = pulseTone(side);
              return (
                <li key={reading.key} title={hints[reading.key]} data-fold="">
                  <span className={styles.sr}>
                    {P.readingAria
                      .replace("{name}", names[reading.key])
                      .replace("{score}", String(shown))
                      .replace("{side}", sideNames[side])}
                  </span>
                  <span className={styles.name} aria-hidden="true">{names[reading.key]}</span>
                  <span className={styles.side} data-tone={tone} aria-hidden="true">{shortSides[side]}</span>
                  <span
                    className={styles.track}
                    aria-hidden="true"
                    style={{ "--s": score, "--i": index } as CSSProperties}
                  >
                    <i className={styles.knob} data-tone={tone}>
                      <span className="numeral">{shown}</span>
                    </i>
                  </span>
                  <small className={styles.sr}>{hints[reading.key]}</small>
                </li>
              );
            })}
          </ul>
          </FoldToggle>
        </div>
      </div>
    </Panel>
  );
}
