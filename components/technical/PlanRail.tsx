import type { VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import { openPlan, riskReward, type OpenSide } from "@/lib/technical";
import { formatPercentPlain, formatPrice } from "@/lib/utils";
import { LevelTrack, type TrackSegment } from "./LevelTrack";
import { openSideKey, openWhyText } from "./open-plan";
import styles from "./TechnicalPlan.module.css";

/** `abs`/`pct` null: fiyat seviyede, bacak yalnız adını söylüyor. */
type Leg = { key: string; name: string; tone: TrackSegment["tone"]; abs: number | null; pct: number | null; side: "start" | "end" };

/**
 * Plan rayı — liste kartında planın TEK çizimi (23 Eylül).
 *
 * Kartta alt alta iki yatay çizim vardı: risk şeridi (oran, çapa, ölçekli
 * çubuk, iki bacak) ve seviye çizgisi. Çubuğun kırmızı ve yeşil bacakları
 * tam olarak çizgideki çentiklerin ARASINDAKİ parçalardı, yani aynı
 * geometri iki kez basılıyordu ve CSS kaydı ikisinin "tek bir bileşik çizim
 * gibi" okunduğunu kabul edip araya 16 piksel koymuştu. Bedeli 1440'ta plan
 * satırının 212 pikselinden 112'si, 320'de risk bloğu tek başına 99 piksel
 * (ölçüldü). Artık üç satır, tek çizim: künye, ray, bacaklar.
 *
 * Risk şeridinin dört kararı burada yaşamaya devam ediyor:
 *   · ORAN VE ÇAPA. Yüzdeler bölgenin tepesinden ölçülüyor ama hemen üstte
 *     "Son Fiyat 928,88 $" duruyor ve okuyucu yüzdeyi ondan sanıyordu —
 *     aradaki fark MU'da on iki dolardı. Çapa adıyla yazılı.
 *   · HAM TUTAR. "%3,0" soyut, "27,84 $" değil; hisse fiyatını bilmeyen
 *     okuyucu yüzdeyi paraya çeviremiyor. İkisi yan yana.
 *   · ÖLÇEK. "1 : 0,3" bir sayı olarak okunmuyordu, iki bacağın GENİŞLİĞİ
 *     okunuyor. Bacaklar artık rayın kendi fiyat ekseninde, yani uzunlukları
 *     tutarlarla orantılı ve seviyelerle aynı yerde.
 *   · Çizim yalnızca görsel; sayıların tamamı bacak satırında.
 *   10 Kasım (gece): bacaklar rayda artık yön renkli iki çizgi olarak
 *   BOYANMIYOR — ray atlas diline geçti (tabandan fiyata tek kalın çubuk,
 *   adlı çentikler; gerekçe LevelTrack → "ATLAS DİLİ"). `segments` yalnız
 *   ölçeği kuruyor; bacakların adı, tutarı ve yüzdesi alttaki satırda
 *   aynen duruyor ve uzunlukları adlı çentiklerin (Stop, Bölge, Hedef 1)
 *   arasından okunuyor.
 *
 * SAT VE BÖLGESİZ TUT DA BACAK ALIYOR. SAT kartında risk şeridi yoktu ve
 * ızgaranın paylaşılan satırı komşu AL/TUT kartlarına göre açıldığı için
 * kartın içinde 46 ve 47 piksellik iki boş cep kalıyordu (1440, ONDS,
 * ölçüldü). Boşluk esnetilmez, doldurulur: fiyattan en yakın satış
 * seviyesine ("Tepkiye") ve en yakın desteğe ("Desteğe") uzaklık. İkisi de
 * mevcut sayılardan; oran YOK, çünkü bu bir alım planı değil. Seviye fiyatın
 * yanlış tarafına düşmüşse (tepki seviyesi geçilmiş, destek kırılmış) bacak
 * bir dönem hiç basılmıyordu ("susmak"); 31 Ekim'den beri adıyla söylüyor
 * ("Direncin Üstünde", "Desteğin Altında") — gerekçe aşağıda, dalın içinde.
 */
export function PlanRail({
  verdict,
  price,
  snapshotPrice,
  entryLow,
  entryHigh,
  stop,
  targets,
  supports,
  resistances,
  locale,
  t,
}: {
  verdict: VerdictKey;
  price: number | null;
  /** Analiz anındaki fiyat; yalnızca canlı fiyattan farklıysa verilir. */
  snapshotPrice: number | null;
  entryLow: number | null;
  entryHigh: number | null;
  stop: number | null;
  targets: readonly number[];
  supports: readonly number[];
  resistances: readonly number[];
  locale: Locale;
  t: Dictionary;
}) {
  const money = (value: number) => formatPrice(value, locale, { currency: true });
  const hasEntry = entryLow !== null && entryHigh !== null;
  const rr = hasEntry ? riskReward(entryHigh, stop, targets) : null;

  let segments: TrackSegment[] = [];
  let legs: Leg[] = [];
  let head: React.ReactNode = null;

  if (rr && stop !== null) {
    const firstTarget = rr.anchor + rr.rewardAbs;
    segments = [
      { from: rr.anchor, to: stop, tone: "down" },
      { from: rr.anchor, to: firstTarget, tone: "up" },
    ];
    legs = [
      { key: "risk", name: t.technical.riskLeg, tone: "down", abs: rr.riskAbs, pct: rr.riskPct, side: "start" },
      { key: "reward", name: t.technical.rewardLeg, tone: "up", abs: rr.rewardAbs, pct: rr.rewardPct, side: "end" },
    ];
    head = (
      <>
        <span>{t.technical.riskReward}</span>
        <b className="numeral">{t.technical.riskRewardValue.replace("{n}", formatPrice(rr.ratio, locale, { digits: 1 }))}</b>
        {/* Çapanın sayısı dar rayda düşüyor (CSS, `.riskAnchorValue`):
            320'de künye iki satıra sarıyordu ve düşen sayı bir satır
            yukarıda alım aralığının üst ucu olarak zaten yazılı. Ad
            kalıyor — yüzdenin nereden ölçüldüğü söylenmeden eksik.
            Noktadan önceki boşluk bölünmez: künye sarınca ikinci satır
            noktayla başlamasın (sayfa künyesiyle aynı karar, page.tsx). */}
        <span className={styles.riskAnchor}>
          {t.technical.riskAnchorLabel}
          <span className={styles.riskAnchorValue}>{"\u00A0· "}{money(rr.anchor)}</span>
        </span>
      </>
    );
  } else if (!hasEntry && price !== null && price > 0) {
    /* Fiyattan seviyeye — hücrelerle AYNI kaynak (`openPlan`): yukarıda
       satış tarafı (SAT'ta tepki seviyesi, TUT'ta hedef ya da direnç),
       aşağıda en yakın destek.

       GEÇİLMİŞ SEVİYE SUSMUYOR, SÖYLÜYOR (31 Ekim). Eski kural "seviye
       fiyatın yanlış tarafına düştüyse bacak basılmaz"dı ve bir tuzağı
       vardı: direnç fiyatın kuruş üstündeyken bacak "Dirence 0,09 $ ·
       %0,0" diye basılıyor, kuruş altına inince sessizce kayboluyordu.
       Artık üç hâl: seviyeye doğru (tutar ve yüzde), seviyede ("Dirençte",
       sayı yok — %0,0 bir ölçü gibi okunuyordu) ve geçilmiş ("Direncin
       Üstünde" ve geçilen seviyeden uzaklık, yön renginde; çizgi geçilen
       seviyeden fiyata). */
    const open = openPlan(verdict, price, { entryLow, entryHigh, targets, supports, resistances });
    const mode = verdict === "sell" ? "sell" : "hold";
    const op = t.technical.openPlan;
    const legOf = (side: OpenSide | null, key: "above" | "support"): void => {
      if (!side) return;
      const sk = openSideKey(side, mode);
      const towardTone: TrackSegment["tone"] = key === "above" && verdict === "sell" ? "down" : "flat";
      if (side.state === "at") {
        legs.push({ key, name: op.at[sk], tone: "flat", abs: null, pct: null, side: key === "above" ? "end" : "start" });
        return;
      }
      const beyond = side.state === "beyond";
      const tone: TrackSegment["tone"] = beyond ? (key === "above" ? "up" : "down") : towardTone;
      segments.push({ from: beyond ? side.level : price, to: beyond ? price : side.level, tone });
      legs.push({
        key,
        name: beyond ? op.legBeyond[sk] : op.legToward[sk],
        tone,
        abs: Math.abs(side.level - price),
        pct: side.pct,
        side: key === "above" ? "end" : "start",
      });
    };
    legOf(open?.buy ?? null, "support");
    legOf(open?.sell ?? null, "above");
    /* KÜNYE NEDEN CÜMLESİ (31 Ekim). "Fiyata Uzaklık" künyesi bacakların
       adı zaten söylediği şeyi tekrarlıyordu ("Desteğe", "Dirence");
       yerine planın neden olmadığını söyleyen tek cümle geçti — kartta
       ayrı bir satır açmadan (gerekçe `PlanStrip` → `showWhy`). */
    if (open) head = <span className={styles.railWhy}>{openWhyText(open, t)}</span>;
  }

  return (
    <div className={styles.rail} data-has-legs={legs.length > 0 || undefined}>
      {head && <p className={styles.riskHead}>{head}</p>}
      <LevelTrack
        price={price}
        entryLow={entryLow}
        entryHigh={entryHigh}
        stop={stop}
        targets={targets}
        supports={supports}
        resistances={resistances}
        verdict={verdict}
        segments={segments}
        snapshotPrice={snapshotPrice}
        /* Çentiklerin adı rayın altında (10 Kasım gece; gerekçe LevelTrack
           → "ATLAS DİLİ"). */
        names={{
          stop: t.technical.stop,
          zone: t.technical.railZone,
          target: t.technical.target,
          sell: t.technical.railSell,
          support: t.technical.support,
          resistance: t.technical.resistance,
        }}
      />
      {legs.length > 0 && (
        <p className={styles.riskLegs}>
          {legs.map((leg) => (
            <span key={leg.key} data-leg={leg.key} data-tone={leg.tone} data-side={leg.side}>
              <span className={styles.riskName}>{leg.name}</span>
              {leg.abs !== null && <b className="numeral">{money(leg.abs)}</b>}
              {leg.abs !== null && leg.pct !== null && <span className={styles.planSep} aria-hidden>·</span>}
              {leg.pct !== null && <span className="numeral">{formatPercentPlain(leg.pct, locale, 1)}</span>}
            </span>
          ))}
        </p>
      )}
      {rr && rr.ratio < 0.95 && <p className={styles.riskWarn}>{t.technical.riskOverReward}</p>}
    </div>
  );
}
