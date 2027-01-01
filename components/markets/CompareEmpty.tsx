import polish from "@/components/motion/UtilityExperience.module.css";
/* `LocaleLink`: çıplak `next/link` /en/karsilastir'da hazır set adreslerini
   öneksiz basıyordu (halka arz takvimindeki hatanın aynısı). */
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { LogoTile, Panel } from "@/components/ui/primitives";
import { seriesColorOf } from "@/lib/chart-series";
import { compareHref } from "@/lib/compare";
import { getSymbolNames } from "@/lib/data";
import type { Dictionary } from "@/lib/i18n";

/**
 * Karşılaştırmanın BOŞ EKRANI.
 *
 * Eski hâli tek bir panelin içinde ortalanmış iki satır yazı, bir arama
 * kutusu ve altında üç düz çipti. Ekran ürünün en görsel sayfasına açılan
 * kapı ama kendisi bir form gibi duruyordu: hazır setler yalnızca metindi
 * ("Yarı İletken · NVDA · AMD · AVGO · MU"), yani okuyucu bir seti seçmeden
 * önce ne alacağını göremiyordu.
 *
 * Üç şey değişti:
 *
 *   HAZIR SETLER KART OLDU. Her kart dört şirketin GERÇEK logosunu taşıyor —
 *   bu ekranın elindeki tek meşru görsel kaynağı o (`symbols.logo_url`,
 *   depoda "fotoğraf yok" kuralının belgeli istisnası). Logolar renk ve
 *   biçim getiriyor, üstelik uydurma bir şey göstermeden: ekranda tek bir
 *   sayı yok, çünkü seçim yapılmadan önce gösterilecek dürüst bir sayı da
 *   yok.
 *
 *   HER SETİN NİYE BİR ARADA OLDUĞU YAZIYOR. "Yarı İletken" başlığı setin
 *   ADINI söylüyordu ama sorusunu değil. Tek satırlık künye, kartı bir
 *   etiketten bir öneriye çeviriyor.
 *
 *   RENK ANAHTARI ÖNDEN VERİLİYOR. Logonun altındaki ince ray, o sembolün
 *   grafikte alacağı seri rengi. Okuyucu karşılaştırmaya girdiğinde renkler
 *   ona yabancı olmuyor.
 *
 * MALİYET: tek bir veritabanı sorgusu (`getSymbolNames`, on iki sembol, tek
 * `inArray`). Sağlayıcıya gidilmiyor — boş ekranda canlı fiyat göstermek
 * ekranı yavaşlatır ve seçim yapmaya yardımı olmaz.
 */

/* Yalnız DÜZ METİN anahtarları: ad alanında artık iç içe bir sözlük de var
   (`note`, Claude Karşılaştırma Notu) ve bir nesne düğüm olarak basılamaz. */
type CompareTextKey = {
  [K in keyof Dictionary["compare"]]: Dictionary["compare"][K] extends string ? K : never;
}[keyof Dictionary["compare"]];

export type ComparePreset = {
  labelKey: CompareTextKey;
  noteKey: CompareTextKey;
  symbols: string[];
};

export async function CompareEmpty({
  presets,
  t,
}: {
  presets: readonly ComparePreset[];
  t: Dictionary;
}) {
  const names = await getSymbolNames(presets.flatMap((preset) => preset.symbols));

  return (
    <div className="flex flex-col gap-5">
      {/* Kendi setini kurma kutusu sayfa kapağının sağında (karsilastir/
          page.tsx); burada yalnızca hazır setler ve okuma notu. */}
      {/* ---- Hazır setler ---- */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="plate text-read">
            {t.compare.presets}
          </h2>
          <p className="text-tiny text-muted">{t.compare.presetsHint}</p>
        </div>

        {/* Dört kart: telefonda tek sütun, tablette iki, geniş ekranda dört.
            Üç kartken ara kırılım yoktu — iki sütunda üçüncü kart yalnız
            kalıp ızgarayı tırtıklı bitiriyordu. Dörtte o sorun yok, iki
            sütun tam oturuyor. */}
        <div className={`${polish.presets} grid gap-3 sm:grid-cols-2 xl:grid-cols-4`} data-motion-stagger>
          {presets.map((preset) => (
            <Link
              key={preset.labelKey}
              href={compareHref(preset.symbols)}
              /* ÖN YÜKLEME YOK (25 Ekim). Dört kart görünür görünmez dört
                 `?semboller=` ön yüklemesi açıyordu ve Next'in istemcisi
                 yanıtların gövdesini hiç okumuyordu: istekler sunucuda
                 bitmiş olsa da tarayıcıda açık kalıyor, sayfa 60 saniyede
                 ağ sessizliğine ulaşmıyordu (ölçüldü, 30 sn sonra dördü de
                 bekliyor). Karşılaştırma bağlantılarının geri kalanı zaten
                 böyle (CompareLive, tema sayfası); tıklama sunucuya gider,
                 bekleme gezinme çubuğunda görünür. */
              prefetch={false}
              className={`${polish.preset} group flex flex-col gap-4 border border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--line-focus)`}
            >
              <div className="flex items-start gap-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold leading-tight text-strong">
                    {t.compare[preset.labelKey]}
                  </p>
                  <p className="mt-1.5 text-tiny leading-relaxed text-muted">
                    {t.compare[preset.noteKey]}
                  </p>
                </div>
                <ArrowRight
                  aria-hidden
                  weight="bold"
                  size={13}
                  className="mt-1 shrink-0 text-muted transition-colors group-hover:text-primary"
                />
              </div>

              {/* Logolar dört eşit sütunda. Kart içinde ikinci bir kutu yok:
                  ayrım tek hairline ve bir ton basamağı.

                  LOGOSU OLMAYAN SEMBOL KENDİ ADINI TAŞIYOR. `LogoTile`ın
                  yedeği sembolün ilk iki harfini basıyor ve bu, altında zaten
                  tam sembolün yazdığı bir kartta kırık görünüyordu: endeks
                  fonları setinin dördü de logosuz ve kart "SP · QQ · DI · IW"
                  diyordu — sağlayıcı ETF'lere logo vermiyor, eksik olan veri
                  değil, gösterim biçimiydi. Etiket o durumda tekrar
                  edilmiyor; künye rayla birlikte alt hizada kalsın diye
                  yükseklik sabit. */}
              {/* 10 Kasım: `mt-auto` — kartlar eş boy, künyesi iki satır olan kartta
                  logo sırası üç satırlıdan 19 piksel yukarıda bitiyor ve altında
                  boş bant kalıyordu; sıra artık dört kartta aynı hatta. */}
              <ul className="mt-auto grid grid-cols-4 gap-2 border-t border-line-soft pt-3.5">
                {preset.symbols.map((symbol) => {
                  const logoUrl = names[symbol]?.logoUrl;
                  return (
                    <li
                      key={symbol}
                      className="flex min-h-[62px] min-w-0 flex-col items-center justify-between gap-1.5"
                    >
                      {logoUrl ? (
                        <>
                          <LogoTile
                            symbol={symbol}
                            logoUrl={logoUrl}
                            size="md"
                          />
                          <span className="numeral w-full truncate text-center text-nano font-bold text-strong">
                            {symbol}
                          </span>
                        </>
                      ) : (
                        <span className="numeral flex min-h-8 w-full flex-1 items-center justify-center rounded-(--radius-sm) bg-primary-wash px-1 text-tiny font-bold tracking-[var(--track-title)] text-primary-ink">
                          {symbol}
                        </span>
                      )}
                      {/* Grafikte alacağı seri rengi — anahtar önden
                          veriliyor. Eşleme gerçek ekranla AYNI fonksiyondan
                          (`seriesColorOf`); indise bakan bir kopya, ileride
                          sıralama değişirse önizlemeyi sessizce yalancı
                          yapardı. */}
                      <span
                        aria-hidden
                        className="h-[3px] w-4 shrink-0 rounded-full"
                        style={{
                          background: seriesColorOf(preset.symbols, symbol),
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            </Link>
          ))}
        </div>
      </section>

      {/* ---- Nasıl okunur ----
          Üç cümle, üç kutu DEĞİL: tek panel, hairline'la bölünmüş üç sütun.
          Ekranın en altında duruyor çünkü seçim yapmaya hazır olan okuyucu
          buraya hiç bakmadan yukarıdan çıkıyor. */}
      <section className="flex flex-col gap-3">
        <h2 className="plate text-read">
          {t.compare.howTitle}
        </h2>
        <Panel>
          <div className="grid divide-y divide-line-soft sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {(
              [
                [t.compare.howScale, t.compare.howScaleText],
                [t.compare.howRange, t.compare.howRangeText],
                [t.compare.howGroups, t.compare.howGroupsText],
              ] as const
            ).map(([title, text]) => (
              <div
                key={title}
                className="flex flex-col gap-1.5 px-4 py-4 sm:px-5"
              >
                <p className="text-base font-semibold leading-tight text-strong">
                  {title}
                </p>
                <p className="text-tiny leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </Panel>
      </section>
    </div>
  );
}
