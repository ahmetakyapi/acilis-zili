import { ScoreRing } from "@/components/earnings/ScoreRing";
import styles from "@/components/earnings/EarningsReport.module.css";
import { verdictLabel, verdictTextClass, type VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { EarningsAnalysisRow } from "@/lib/schema";
import { cn, formatPercentPlain, SIGN_GAP } from "@/lib/utils";
import { PLATE_LABEL, type Upside } from "./shared";
import { SentenceFold } from "./SentenceFold";

/** Telefonda görünen gerekçenin bütçesi: 390'da 3-5 satır, tam cümle. */
const HEADLINE_BUDGET = 170;

/**
 * Genel Görüş şeridi — skor, karar, iki cümlelik gerekçe ve analist hedefi
 * tek satırda. Sayfanın en üstünde duruyor çünkü okuyucunun ilk sorusu bu;
 * altındaki her şey bu satırın gerekçesi.
 *
 * TELEFONDA KAPAĞIN İKİNCİ BANDI (24 Eylül). Sayfa başındaki not ("mobilde
 * karne en üste çıkar") uygulanmamıştı: 390×844'te halka 789'da, sabit
 * sekme çubuğu 764'te başlıyordu — görüş ilk ekranda hiç görünmüyordu.
 * 640'ın altında şerit kimliğin hemen altında: solda 56 piksellik halka ve
 * karar, sağda hedef; gerekçe dört satıra kırpılıp "Devamını Oku" ile
 * açılıyor. Geniş ekranda sonuçlar yine önde (CSS `order`), orada ilk
 * ekrana ikisi de sığıyor.
 * DEĞİŞTİ (19 Aralık 2026, Mobil Tur 3): telefonda şerit artık ölçülerin
 * ve "şu an"ın altında (sıra EarningsReport.module.css → "AÇILIŞ"); görüş
 * ilk ekranda kimlik satırındaki hapla. Gerekçe dört satırla değil tam
 * cümleyle katlanıyor (aşağıda, `SentenceFold`).
 *
 * Potansiyelin hangi fiyattan ölçüldüğü artık rozetin altında yazılı ve
 * fiyat hedefin üstündeyse rozet "Hedefin Üzerinde" diyor — gerekçe sayfa
 * gövdesindeki `upside` hesabında.
 */
export function VerdictStrip({
  row,
  verdict,
  upside,
  targetText,
  locale,
  t,
}: {
  row: EarningsAnalysisRow;
  verdict: VerdictKey;
  upside: Upside | null;
  targetText: string | null;
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <section className={styles.verdictPanel} aria-labelledby="report-verdict" data-has-target={targetText !== null}>
      <div className={styles.verdictScore}>
      {/* `roll`: kapak halkası ilk ekranda — sayı halkayla birlikte oturur. */}
      {/* GÖRÜŞ RENGİ (25 Ekim son düzeltme, site geneli renk kararı).
          Görüş turunda halka ve karar mürekkebe çekilmişti; sahibi
          ekranların renksiz kalmasını istemedi ("renkli olabilir, dengesini
          tutturalım"). Artık sitenin her yerindeki üçlü: halka çizim tonu
          (`--verdict-*`, yön yeşilinden yumuşak), kelime metin tonu
          (`verdictTextClass`). Teknik, Claude ve Analizlerim ile aynı. */}
      <ScoreRing score={row.score} verdict={verdict} size={80} roll />
      <div className={styles.verdictDecision}>
        {/* Etiket, manşet değil — sayfanın üç başlık düzeyinden en küçüğü
            (`.plate`): bölüm başlığı, panel başlığı, etiket. 11 piksellik
            başlık genel `main h2` degradesini alıyordu (globals.css,
            `data-ink` notu); `.plate` o kuralın dışında. */}
        <h2 id="report-verdict" className="plate text-nano text-body">
          {t.analysis.verdictLabel}
        </h2>
        <span
          className={cn(
            styles.verdictWord,
            "text-subdisplay font-semibold leading-none tracking-[var(--track-title)]",
            verdictTextClass(verdict),
          )}
        >
          {verdictLabel(verdict, t)}
        </span>
      </div>
      </div>
      {/* ÖLÇÜ SINIRI. Paragraf hüküm bloğunun ortasında ve `flex-1` ile
          kalan yerin tamamını alıyordu: ölçüldü, 1440 pikselde satır başına
          127 karakter — okunabilir aralığın (45-75) çok üstünde ve göz satır
          sonunda yerini kaybediyor. Sınır modülde (`.verdictHeadline`);
          76ch bir dönem yetmedi — Schibsted'in "0"ı geniş olduğu için 709
          piksele, 93 karaktere çözülüyordu. */}
      {/* CÜMLEDEN KATLAMA (19 Aralık 2026, Mobil Tur 3). Telefonda gerekçe
          dört satırda `line-clamp` ile kesiliyordu ve kesik çoğu zaman bir
          sayının arkasına düşüyordu ("…%1,6…"; sahibinin sözü "bu niye
          14'te kesilmiş"). Görünen kısım artık tam cümleler, kalanı
          "Devamını Oku" ile yerinde; geniş ekranda metin tam
          (`SentenceFold`, `phoneOnly`). İstemci bileşeni `ClampedHeadline`
          bu yüzden kalktı: ölçüm ve yükseklik animasyonu gerekmiyor. */}
      <div className={styles.headlineBlock}>
        <SentenceFold
          id="report-verdict-more"
          paragraphs={[row.headline]}
          budget={HEADLINE_BUDGET}
          phoneOnly
          lang={row.locale}
          moreLabel={t.analysis.readMore}
          lessLabel={t.analysis.readLess}
          paragraphClassName={styles.verdictHeadline}
        />
      </div>
      {targetText !== null && (
        /* Analist hedefi bir ara BEYAZ bir kutuya alınmıştı: serbest akışta
           şeridin sağ ucunda yetim duruyordu, kutu ona yüzey veriyordu. Ama
           kutu bu kez tinted şeridin üstünde parlak bir yama gibi okundu —
           şeridin parçası olmak yerine üstüne yapıştırılmış duruyordu.
           Çözüm kutu değil AYRAÇ: hedef bloğu kendi sol çizgisini taşıyor
           ve ölçü kendi yüzeyi olmadan şeridin bir parçası olarak duruyor.

           İKİ KÜNYE, İKİ DAYANAK. Hedef kaydın, yani bilanço günü
           analistlerin ortalaması; potansiyel ise hangi fiyattan ölçüldüyse
           onu yazıyor. İkisi farklı anlara ait ve ikisi de adıyla. */
        <div className={styles.verdictTarget}>
          <span className={cn(PLATE_LABEL, "text-muted")}>
            {row.analystCount
              ? t.analysis.analystTargetCount.replace(
                  "{count}",
                  String(row.analystCount),
                )
              : t.analysis.analystTarget}
          </span>
          <span className={cn(styles.targetValue, "figure font-semibold leading-none tracking-[var(--track-display)] text-strong")}>
            {targetText}
          </span>
          <span className="text-nano text-muted">{t.analysis.asOfReport}</span>
          {upside !== null && (
            <span className="flex flex-col items-start gap-1">
              <span
                className={cn(
                  "figure inline-flex items-baseline gap-1 rounded-md px-2 py-[3px] text-tiny font-semibold",
                  upside.pct >= 0
                    ? "bg-up-wash text-up"
                    : "bg-down-wash text-down",
                )}
              >
                {/* Ok burada ayrı bir flex düğümü değil, dizeye bitişik
                    duruyor — aradaki dar boşluk bu yüzden `gap-*` ile değil
                    SIGN_GAP ile veriliyor. */}
                {upside.pct >= 0 ? "▲" : "▼"}
                {SIGN_GAP}
                {formatPercentPlain(upside.pct, locale, 1)}{" "}
                {upside.pct >= 0 ? t.analysis.upsidePotential : t.analysis.aboveTarget}
              </span>
              <span className="text-nano text-muted">
                {upside.basis === "today"
                  ? t.analysis.upsideFromToday
                  : t.analysis.upsideFromReport}
              </span>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
