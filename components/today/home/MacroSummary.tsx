import { Panel, PanelLink } from "@/components/ui/primitives";
import { formatMacroValue } from "@/components/macro/macro-format";
import { Sparkline } from "@/components/ui/Sparkline";
import { getMacroSummaryRows, MACRO_TRAIL } from "@/lib/data";
import { fedRange } from "@/lib/fomc-statement";
import type { FedTarget } from "@/lib/fed-target";
import { getFedTarget } from "@/lib/macro-data";
import { MACRO_SERIES } from "@/lib/providers/fred";
import { type Dictionary, type Locale } from "@/lib/i18n";
import {
  cn,
  formatEtDateMedium,
  formatPeriodLabel,
  NO_VALUE,
  unitLabel,
} from "@/lib/utils";

/* DÖRT SERİ AÇIKÇA SEÇİLİYOR — bir dönem `rows.slice(0, 4)` yazıyordu ve
   `getMacroRows` satırları SLUG'A GÖRE ALFABETİK döndürüyor. Yani panelin
   künyesi "dört ana seri" derken ekrana çıkanlar tesadüfen alfabenin ilk
   dördüydü: core-cpi, core-pce, cpi, fed-funds. Dördün üçü enflasyon ölçüsü,
   ikisi (TÜFE ve Çekirdek TÜFE) 2×2 ızgarada yan yana duran neredeyse aynı
   sayı, ve iş gücü tarafı ana sayfada HİÇ görünmüyordu — oysa aynı sayfanın
   gün şeridi istihdam raporunu yüksek etkili olay diye basıyor.

   Sıralama bir sunum niyeti taşımıyor; taşıdığını sanmak da seri listesine
   yeni bir slug eklendiği gün paneli sessizce değiştirirdi. Seçim artık
   editoryal: enflasyondan bir ölçü, fiyat tercihinden bir ölçü, iş gücünden
   bir ölçü, politikadan bir ölçü. Kalıp TODAY_YIELDS ile aynı.

   20 Ekim'den beri panel yalnız bu dört seriyi ve basılan alanları soruyor
   (`getMacroSummaryRows`, gerekçe orada); gösterim sırası yine aşağıdaki
   `map`ten, sorgunun sırası önemsiz. */
const MACRO_HOME_SLUGS = [
  "cpi",
  "core-pce",
  "unemployment",
  "fed-funds",
] as const;

/**
 * Makro özeti — dört ana seri, 23px sayı ve yön oklu önceki değer.
 *
 * Ok rengi yalnızca YÖN söyler, yorum yapmaz: düşüş kırmızı, yükseliş accent
 * mavi. Yeşil kasten kullanılmıyor — enflasyonun düşmesi iyi, istihdamın
 * düşmesi kötüdür; hisse tarafındaki yeşil/kırmızı sözlüğü buraya taşınırsa
 * okuyucuya "bu iyi haber" demiş oluruz. Etiket metni nötr gri kalır.
 */
export async function MacroSummary({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [rows, target] = await Promise.all([getMacroSummaryRows(MACRO_HOME_SLUGS), getFedTarget().catch(() => null)]);
  if (rows.length === 0) return null;

  /* Listede olmayan bir slug sessizce atlanır; tohumlama eksikse panel
     üç ölçüyle çıkar, boş bir hücre basmaz. */
  const shown = MACRO_HOME_SLUGS.map((slug) =>
    rows.find((row) => row.slug === slug),
  ).filter((row) => row !== undefined);
  if (shown.length === 0) return null;
  /* HİÇBİRİNİN DEĞERİ YOKSA PANEL HİÇ BASILMIYOR. Satırlar veritabanında
     tohumla açılıyor ve değerleri FRED senkronu dolduruyor; senkron hiç
     koşmamışsa dört başlık, dört tire ve dört "Veri yok" satırı 208 piksel
     yer kaplıyor (390'da ölçüldü) ve tek söylediği şey hiçbir şey
     bilmediğimiz. Aynı kural tahvil kartında zaten var (`YieldCard`,
     `values.every(...)`): bir ölçü panelinin boş hâli, boş bir ölçü paneli
     değil, hiç panel olmamasıdır. Tek tek boş kalan satır duruyor — orada
     "bilinmiyor" bir bilgi, çünkü yanındaki satırda bir sayı var. */
  if (shown.every((row) => row.latestValue === null)) return null;

  const trailLength = Math.min(MACRO_TRAIL, Math.max(0, ...shown.map((row) => row.trail?.length ?? 0)));

  return (
    <Panel className="px-4 py-4 sm:px-5">
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        {/* Ölçü `PanelHeader` ile aynı (10 Kasım, ikinci tur): başlık 14
            pikseldi, komşu on iki panelin başlığı 16 (ölçüldü); elden
            yazılan başlık kalıbın puntosunu ve harf aralığını taşıyor. */}
        {/* Tam boy başlık — yan kolonun tamamı gibi (26 Eylül'e kadar plaka). Gerekçe PanelHeader'da;
            bu panel kendi başlığını elden yazıyor (ölçü ızgarası bir
            `PanelHeader` düzeni değil), o yüzden sınıf burada tekrarlanıyor. */}
        <h2 className="display-ink display-ink-tight w-fit text-lead font-semibold tracking-[var(--track-title)]">
          {t.today.macroSummary}
        </h2>
        <PanelLink href="/makro">{t.common.showAll}</PanelLink>
      </div>
      {/* TELEFONDA İKİ SERİ (10 Kasım gecesi): TÜFE ve politika faizi —
          enflasyon ve Fed'in cevabı, makronun manşet çifti. Panel telefonda
          arka planın içinde (page.tsx) ve dört seri 365 piksel tutuyordu
          (390, ölçüldü); Çekirdek PCE ile işsizlik "Tümünü Gör"de
          (/makro). `display:none`: odak ve ekran okuyucu sırasına girmiyor. */}
      <div className="grid grid-cols-2 gap-4 max-md:[&>div:nth-child(2)]:hidden max-md:[&>div:nth-child(3)]:hidden">
        {shown.map((row) => {
          if (row.slug === "fed-funds" && target) return <FedTargetCell key={row.seriesId} target={target} locale={locale} t={t} />;
          const definition = MACRO_SERIES.find((entry) => entry.seriesId === row.seriesId);
          const title = definition ? (locale === "tr" ? definition.titleTr : definition.titleEn) : locale === "tr" ? row.titleTr : row.titleEn;
          const latest = row.latestValue;
          const prev = row.prevValue;
          const delta =
            latest !== null && prev !== null ? latest - prev : null;
          /* Yüzde işaretinin yeri DİLE bağlı: Türkçede sayıdan önce (%2,57),
             İngilizcede sonra (2.57%). Burada dize sonuna elle "%" ekleniyordu
             ve panel iki dilde de "2,57%" basıyordu — sitenin geri kalanı
             `formatPercentPlain` ile doğru yazarken bu panel kuralı
             çiğniyordu (bkz. lib/utils.ts → withPercent). */
          const isPct = row.unit === "%";
          /* Yüzde OLMAYAN seri (istihdam, bin kişi) `digits: 0` ister.
             `formatPrice`in varsayılanı 2 ve /makro aynı seriyi 0 ile
             yazıyor: seçim düzeltilip `payrolls` panele girdiği anda bu
             panel "147,00", /makro "147" diyecekti. Aynı sayının iki ekranda
             farklı görünmesi bu depoda bir kez düzeltilmiş bir hata.

             BİRİM DE YAZILIYOR — aynı hatanın ikinci yarısıydı. Basamak
             sayısı hizalanmıştı ama birim düşüyordu: PAYEMS burada ve
             /makro'da birimsiz "-23", ekonomik takvimde ise "-23 bin"
             görünüyordu. Etiket kararı lib/utils.ts → `unitLabel`. */
          const birim = unitLabel(row.unit, locale);
          /* /makro ile AYNI biçimlendirici (28 Eylül). Buradaki kopya
             `formatPercentPlain` kullanıyordu ve o fonksiyon mutlak değer
             yazıyor: eksiye düşen bir yüzde (deflasyonda TÜFE) panelde artı
             görünecekti. Aynı sayı iki ekranda aynı kuraldan basılsın. */
          const show = (value: number) =>
            formatMacroValue(value, { locale, percent: isPct, digits: definition?.digits ?? (isPct ? 2 : 0), unit: birim });
          return (
            <div key={row.seriesId}>
              <p className="truncate text-tiny text-muted">
                {title}
              </p>
              <p className="tote mt-0.5 text-title font-semibold">
                {latest !== null ? show(latest) : NO_VALUE}
              </p>
              {/* DÖNEM KÜNYESİ. Sayı 23 puntoyla basılıyor ama hangi aya ait
                  olduğu yazmıyordu; TÜFE ve istihdam haftalar geriden
                  yayımlanır ve okuyucu bunu bugünün verisi sanıyordu. Makro
                  ekranı aynı sayının yanına bu künyeyi zaten koyuyor. */}
              {row.periodLabel && (
                <p className="text-tiny text-muted">
                  {formatPeriodLabel(row.periodLabel, locale)}
                </p>
              )}
              {/* KIVILCIM (25 Ekim): sayı tek başına "yükseliyor mu, tepede
                  mi" demiyordu. Son iki yılın aylık gözlemi, /makro'nun mini
                  çizgileriyle aynı dil (marka mavisi, yön rengi yok: makroda
                  yükselmek iyi haber demek değil). İki noktadan azsa basılmaz. */}
              {row.trail && row.trail.length > 1 && (
                <Sparkline
                  points={row.trail.map((point) => ({ value: point.value }))}
                  width={120}
                  height={28}
                  title={t.macroVisual.sparkTitle.replace("{title}", title).replace("{n}", String(row.trail.length))}
                  className="mt-1.5 h-7 w-full"
                />
              )}
              <p className="numeral text-tiny text-muted">
                {delta === null ? (
                  t.common.noData
                ) : delta === 0 ? (
                  t.macro.unchanged
                ) : (
                  <>
                    <span
                      aria-hidden
                      className={cn(
                        "font-semibold",
                        // Ok yalnız yön: sitenin yön renkleri (25 Ekim, /makro ile aynı kural).
                        delta > 0 ? "text-up" : "text-down",
                      )}
                    >
                      {delta > 0 ? "▲" : "▼"}
                    </span>{" "}
                    {t.macro.previous} {show(prev!)}
                  </>
                )}
              </p>
            </div>
          );
        })}
      </div>
      {/* Künyedeki sayı gerçekten basılan en uzun çizgi (tavan MACRO_TRAIL). */}
      {trailLength > 1 && (
        <p className="mt-3 border-t border-line-soft pt-2 text-tiny text-muted max-sm:hidden">
          {t.macroVisual.sparkNote.replace("{n}", String(trailLength))}
        </p>
      )}
    </Panel>
  );
}

/**
 * POLİTİKA FAİZİ = HEDEF ARALIK (25 Aralık 2026). Hücre aylık ortalamayı
 * (FEDFUNDS) "Fed Politika Faizi" diye basıyordu: Fed 9 Aralık'ta faizi
 * %4,00–4,25'e çıkardıktan sonra ana sayfa hâlâ "%3,88, Değişmedi" diyordu.
 * Aralık ve bir önceki aralık /makro'nun FOMC kartıyla aynı kaynaktan
 * (`getFedTarget`); o gelmezse aylık ortalama kendi adıyla basılır.
 */
function FedTargetCell({ target, locale, t }: { target: FedTarget; locale: Locale; t: Dictionary }) {
  const up = target.previous && target.upper > target.previous.upper;
  return (
    <div>
      <p className="truncate text-tiny text-muted">{t.macroVisual.fedTargetTitle}</p>
      <p className="tote mt-0.5 whitespace-nowrap text-title font-semibold">{fedRange(target, locale)}</p>
      {target.since && (
        <p className="text-tiny text-muted">
          {t.macroVisual.fedTargetSince.replace("{date}", formatEtDateMedium(target.since, locale))}
        </p>
      )}
      {target.trail.length > 1 && (
        <Sparkline
          points={target.trail.slice(-MACRO_TRAIL).map((point) => ({ value: point.value }))}
          width={120}
          height={28}
          title={t.macroVisual.sparkTitle.replace("{title}", t.macroVisual.fedTargetTitle).replace("{n}", String(Math.min(MACRO_TRAIL, target.trail.length)))}
          className="mt-1.5 h-7 w-full"
        />
      )}
      {target.previous && (
        <p className="numeral text-tiny text-muted">
          <span aria-hidden className={cn("font-semibold", up ? "text-up" : "text-down")}>{up ? "▲" : "▼"}</span>{" "}
          {t.macro.previous} {fedRange(target.previous, locale)}
        </p>
      )}
    </div>
  );
}
