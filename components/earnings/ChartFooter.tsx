import { cn, tieFigures, titleCaseLabel } from "@/lib/utils";
import styles from "@/components/earnings/EarningsReport.module.css";

/**
 * Grafik kartlarının altındaki üçlü mini künye.
 *
 * Karnede olan ama sayfada olmayan parça buydu: sütunların altında yıllık
 * büyüme ve segment payları, öngörü kartının altında faaliyet gideri ve
 * hisse sayısı. Grafiği tamamlayan bağlam — onsuz kart "işte bir grafik"
 * diyor, onunla birlikte bir sayfa oluyor.
 *
 * Hairline ile ayrılıyor ve `mt-auto` ile kartın TABANINA yapışıyor: yan
 * yana duran iki kart farklı yükseklikte içerik taşıyor, künyeler aynı
 * hizada olmazsa satır tırtıklı görünüyor.
 *
 * Sayılar grafik kartının geri kalanıyla aynı ailede (`.numeral`); mono
 * `.figure` metrik kartlarına ayrılmış durumda.
 */
export type FooterStat = {
  label: string;
  value: string;
  note?: string | null;
  tone?: string | null;
};

/** Değer bir DEĞİŞİM mi — ok ya da işaretle başlıyor mu. */
const SIGNED_VALUE = /^\s*[▲▼+−-]/;

export function ChartFooter({
  stats,
  locale,
  className,
}: {
  stats: FooterStat[];
  /** Not satırı Title Case'e çekilirken gerekiyor: Türkçede i → İ. */
  locale: string;
  className?: string;
}) {
  if (stats.length === 0) return null;
  return (
    <dl
      className={cn(
        "mt-auto grid gap-x-3 gap-y-2.5 border-t border-line pt-3",
        styles.chartFooter,
        /* Üçlü künye telefonda ALT ALTA: 390 pikselde üç sütun etiketleri
           kırpıyor ("Serbest Nakit Akı...") ve değerler satır ortasından
           kırılıyordu. Kırpılmış bir etiket hiç etiket olmamasından kötü. */
        stats.length >= 3
          ? /* Telefonda üçü alt alta ve aralarında AYRAÇ var: ayraçsızken
               üç ölçü gevşek bir liste gibi akıyor, hangi değerin hangi
               etikete ait olduğu ancak dikkatle okunuyordu. Hairline
               sitenin geri kalanıyla aynı dil. Üçlü sıraya geçince
               ayraç kalkıyor, orada sütunlar zaten ayırıyor. */
            "grid-cols-1 divide-y divide-line-soft sm:grid-cols-3 sm:divide-y-0"
          : "grid-cols-2",
        className,
      )}
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={cn(
            "min-w-0",
            /* TELEFONDA SATIR (28 Kasım, Tur 3): etiket üstte, değer altta
               üç ölçü 390'da ~210 piksel tutuyordu. Künye rayının telefon
               kalıbı (`FactRail`): solda ad, sağda değer, tek satır; etiket
               yine kırpılmaz, değer sağa yaslı. */
            /* KÜNYE DEĞERİN ALTINDA (19 Aralık 2026, Mobil Tur; sahibinin
               isteği "bazı kelimeler kesiliyor gibi"). Telefon satırında
               etiket, değer ve künye yan yanaydı: "Yıllık Gelir Büyümesi
               Öngörüsü" iki satıra kırılıyor, `truncate` onu 360'ta
               kesiyor, künye değere yapışıyordu ("%75 %61'den", aralık 6
               piksel). Artık iki sütunlu küçük bir ızgara: solda etiket,
               sağda değer; künye İKİNCİ satırda, iki sütunu kaplayıp sağa
               yaslı. Künye değerin sütununu genişletmediği için etiket
               390'da tek satır kalıyor (`dd` `contents`: değer ve künye
               ızgaranın hücreleri). Satırlar `dl`nin ayraçlarıyla ayrık. */
            stats.length >= 3 &&
              "py-2.5 first:pt-0 last:pb-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-baseline max-sm:gap-x-4 max-sm:gap-y-0.5 sm:py-0",
          )}
        >
          <dt className="min-w-0 text-small text-body [text-wrap:pretty]">
            {stat.label}
          </dt>
          {/* Değerin KENDİSİ tona boyanıyor, karnedeki gibi: "▲ %372"
              yeşil, "▼ %32" kırmızı. Renk yalnız kalmasın diye ok işareti
              değerin metnine ait — ton yoksa nötr koyu yazı.
              YALNIZCA İŞARETLİ DEĞİŞİMDE (24 Eylül). Kayıt `tone`u düzey
              değerlerine de veriyordu ve "4,65 Mr $", "%77 · 24,4 Mn $",
              "10 Adet" yeşil basılıyordu: yeşil burada yukarı demek, bir
              düzey yukarı gitmez. Ok ya da işaretle (▲ ▼ + −) başlamayan
              değer tonu ne olursa olsun koyu. */}
          <dd
            className={cn(
              /* Geniş ekranda da künye değerin ALTINDA (19 Aralık): yan yana
                 sığan künye değerin yanında, sığmayan altında duruyordu ve
                 üç sütun üç ayrı düzende okunuyordu. */
              "numeral mt-px flex flex-col items-start gap-0.5 text-read font-semibold",
              stats.length >= 3 && "max-sm:contents",
              SIGNED_VALUE.test(stat.value) && stat.tone === "up"
                ? "text-up"
                : SIGNED_VALUE.test(stat.value) && stat.tone === "down"
                  ? "text-down"
                  : "text-strong",
            )}
          >
            {/* Birim sayıdan kopmuyor: 1024'te "26,58–26,63 Mr" satır
                sonunda kalıp "$" alt satıra tek başına iniyordu. */}
            <span className={cn(stats.length >= 3 && "max-sm:text-right")}>{tieFigures(stat.value)}</span>
            {stat.note && (
              <span
                className={cn(
                  "text-tiny font-normal tracking-normal text-muted",
                  stats.length >= 3 && "max-sm:col-span-2 max-sm:justify-self-end max-sm:text-right",
                )}
              >
                {titleCaseLabel(stat.note, locale)}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
