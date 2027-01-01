import type { Metadata, Viewport } from "next";
import { Google_Sans_Flex } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { headers } from "next/headers";
import { InkSplashScript } from "@/components/ink/InkSplash";
import { SiteJsonLd } from "@/components/seo/JsonLd";
import { ExpandInPlace } from "@/components/layout/ExpandInPlace";
import { LocaleProvider } from "@/components/layout/LocaleProvider";
import { getI18n, getTheme } from "@/lib/i18n";
import { getPrivacy } from "@/lib/privacy-server";
import { LOCALES } from "@/lib/i18n/config";
import { ogLocale } from "@/lib/page-meta";
import { INDEXABLE, SITE_URL } from "@/lib/site";
import { THEME_PALETTE } from "@/lib/theme-palette";
import "./globals.css";
import "@/components/iso/iso.css";
import "@/components/iso/bridge.css";

/**
 * Tuzak: next/font `variable` adı @theme token adıyla aynı olursa CSS'te
 * dairesel referans oluşur ve sessizce çöker. Bu yüzden `-face` soneki.
 */
/**
 * Tek aile — Google Sans Flex (1 Ocak 2027). Her rol bu ailenin ağırlık
 * basamaklarıyla ayrışır; ikinci bir aile ve ayrı bir mono yüklenmez.
 *
 * Öncesinde Schibsted Grotesk vardı. Sahibinin sözü: "çok karışık duruyor,
 * bazı şeyler fontlardan dolayı da olabilir … google apple design systemleri
 * gibi". Inter ile birlikte canlı ekranda yan yana denendi: haber kökenli
 * dar grotesk sayı yoğun kartta rakamları birbirine yaklaştırıyordu; bu
 * ailenin rakamları açık, genişliği eskisine en yakın (satırlar yeniden
 * kırılmıyor).
 *
 * `opsz` ekseni ŞART: 13 piksellik künye açık, 44 piksellik sayı sıkı
 * çiziliyor; elle harf aralığının işini o görüyor (globals.css →
 * `--track-display`). `weight` verilmiyor: aile değişken, tek dosya.
 *
 * `tnum` kökte KAPALI kalır (globals.css → "Sayısal okumalar"); hiza
 * sütunların sağa yaslanmasıyla kurulur.
 *
 * Tuzak (yukarıdaki not): `variable` adı @theme token adıyla aynı olamaz.
 */
const bodyFace = Google_Sans_Flex({
  axes: ["opsz"],
  // Yedek yüz elle yazıldı (globals.css → "Body Fallback"): next/font bu ailenin ölçüsünü bilmiyor.
  adjustFontFallback: false,
  variable: "--font-body-face",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/**
 * Kök künye DİLE GÖRE üretilir.
 *
 * Sabit bir nesne dili okuyamıyordu: başlık şablonu ("%s · Açılış Zili"),
 * açıklama ve `openGraph.locale` her istemcide Türkçeydi. İngilizce bir
 * sayfanın sekmesinde "Markets · Açılış Zili" yazıyor, paylaşım kartı
 * `tr_TR` diyordu. Şablon artık markanın o dildeki adını kullanıyor.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const brand = t.brand.name;

  return {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${brand} · ${t.brand.marketTagline}`,
    template: `%s · ${brand}`,
  },
  description: t.brand.description,
  applicationName: brand,
  appleWebApp: {
    capable: true,
    title: brand,
    /* DURUM ÇUBUĞU "default" — "black-translucent" DEĞİL.
       Translucent stil, web içeriğini durum çubuğunun ALTINA uzatır. iOS 26
       ile sistem çubukları cam: altlarında kalanı bulanıklaştırıyorlar. Yani
       ekranın en üstüne yapışan başlığımız kalıcı olarak o camın altında
       kalıyor ve içindeki yazı bulanık okunuyordu — sayfanın gerisi keskinken.
       Üç ayrı CSS düzeltmesi (buzlu camı kaldırmak, zemini opak yapmak,
       degrade maskeli metni sökmek) bu yüzden hiçbir şeyi değiştirmedi:
       bulanıklık bizim katmanımızda değil, işletim sisteminin katmanındaydı.
       `default` ile içerik durum çubuğunun ALTINDAN başlar; sistemin
       bulanıklaştıracağı bir şeyimiz kalmıyor. */
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  /* Burada BAŞLIK VE AÇIKLAMA YOK — bilerek.
     İkisi sabit yazılıyken her sayfanın paylaşım künyesi aynı çıkıyordu:
     WhatsApp'a bir bilanço analizi linki atınca da "Zil çalmadan önce
     bugünü gör" görünüyordu, çünkü alt sayfalar yalnızca `title` ve
     `description` veriyor, `openGraph.*` vermiyor ve Next üst katmandakini
     miras alıyor. Boş bırakılınca Next og:title'ı sayfanın kendi
     başlığından, og:description'ı kendi açıklamasından türetiyor. */
  openGraph: {
    type: "website",
    siteName: brand,
    locale: ogLocale(locale),
    /* Öteki dilin kartı da var: arayüz sözlükten geldiği için kök künyeyi
       miras alan her sayfa iki dilde de var. Çevirisi eksik olabilen yazılar
       kendi `openGraph`ını veriyor (`articleOpenGraph`, yalnız var olan dil). */
    alternateLocale: LOCALES.filter((l) => l !== locale).map(ogLocale),
  },
  twitter: { card: "summary_large_image" },
  /* Uzun süre `index: false` idi ve bu bir geliştirme kalıntısıydı: site
     canlı ve rehber yazılarının amacı zaten okunmak. Anahtar tek yerde —
     lib/site.ts → INDEXABLE.

     ÖNİZLEME SINIRLARI AÇIK (11 Aralık 2026, SEO planı). Etiket yalnız
     `index, follow` diyorken Google arama sonucunda ve Discover'da küçük
     görsel kullanabiliyordu; Discover büyük kart için açık izin istiyor
     (`max-image-preview:large`, belgelenmiş koşul). Paylaşım görselleri
     zaten 1200×630 (`lib/og-image.ts`). Metin ve video önizlemesine sınır
     konmuyor (-1). Kendi `robots`ını veren sayfa (noindex olanlar) bu
     bloğu miras almıyor; o sayfalarda önizlemenin anlamı da yok. */
  robots: INDEXABLE
    ? {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      }
    : { index: false, follow: false },
  /* `types` ile besleme keşfedilebilir oluyor: okuyucular sayfayı bu
     etiketten buluyor, adresi elle yazmak zorunda kalmıyorlar.

     CANONICAL BURADA YOK, bilerek. Bir süre `canonical: "/"` yazıyordu ve
     alt sayfalar `alternates` vermediği için Next bu değeri onlara MİRAS
     bırakıyordu: her hisse, her analiz, her rehber yazısı arama motoruna
     "asıl adresim ana sayfa" diyordu. Yani sitenin tamamı tek bir sayfa
     olarak dizine giriyor, alt sayfaların hiçbiri kendi başına
     sıralanmıyordu — sitemap'te listelenmiş olmalarına rağmen.

     Ana sayfanın kendi canonical'ı `app/(app)/page.tsx` içinde duruyor;
     bir sayfanın canonical'ı ancak o sayfada yazılabilir. */
  alternates: {
    types: { "application/rss+xml": "/feed.xml" },
  },
  };
}

/** iPhone ve eski iPad kimlikleri. iPadOS 13+ kendini `Macintosh` diye
    tanıtıyor ve sunucuda Mac'ten ayrılamıyor; orada koruma globals.css'teki
    `pointer: coarse` → 16px kuralı. */
const IOS_UA = /iPhone|iPad|iPod/;

/**
 * Tarayıcı çubuğunun rengi — ÜRÜNÜN temasından, işletim sisteminden değil.
 *
 * `themeColor` iki değeri `prefers-color-scheme` medya sorgusuna bağlıyordu.
 * Oysa bu üründe tema next-themes değil `az-theme` çerezi + `data-theme` ile
 * belirleniyor ve varsayılan AÇIK. İşletim sistemi koyu ayarlı ama çerezi
 * olmayan ziyaretçi — yani mobilde ilk açılışların çoğu — açık temalı bir
 * sayfayı koyu bir tarayıcı çubuğuyla görüyordu: sayfanın üstünde ürünle
 * uyumsuz bir bant. Tersi de oluyordu.
 *
 * `--page-bg` için önce burada ikinci bir kopya vardı. Önizlemeyle
 * aynı kaynağı kullan, CSS eşliğini test denetliyor.
 */
export async function generateViewport(): Promise<Viewport> {
  const [theme, ua] = await Promise.all([getTheme(), headers().then((h) => h.get("user-agent") ?? "")]);
  return {
    width: "device-width",
    initialScale: 1,
    /* ODAKTA YAKINLAŞMA YOK — YALNIZCA iOS'TA (29 Eylül). iOS Safari 16
       pikselden küçük yazılı bir alana odaklanınca sayfayı büyütüyor ve
       klavye kapanınca geri küçültmüyor. Punto koruması globals.css'te
       duruyor (`pointer: coarse` → 16px) ama bir modül sınıfı, bir üçüncü
       taraf alanı ya da açılış animasyonu sırasında verilen odak onu
       atlatabiliyordu; portföy penceresinde tam bu yaşandı.
       `maximum-scale=1` iOS 10'dan beri iki parmakla yakınlaştırmayı
       KAPATMIYOR, yalnızca otomatik yakınlaşmayı kapatıyor. Android'de ise
       aynı değer iki parmağı da kilitler (erişilebilirlik kaybı) ve Android
       odakta zaten yakınlaşmıyor — o yüzden kural kullanıcı ajanına bağlı. */
    ...(IOS_UA.test(ua) ? { maximumScale: 1 } : {}),
    /* Android Chrome'da klavye yerleşimi küçültsün: alta sabitli levhalar
       (portföy penceresi) klavyenin arkasında kalmıyor. iOS bunu okumuyor,
       orada `visualViewport` ile çözülüyor (PortfolioSheet). */
    interactiveWidget: "resizes-content",
    /* `cover` KALDIRILDI — aynı gerekçe (bkz. `appleWebApp.statusBarStyle`).
       `viewport-fit=cover` görünüm alanını çentiğin ve sistem çubuklarının
       altına uzatıyordu; tarayıcıda da, ana ekrana eklenmiş hâlde de üst
       şeridimiz sistemin cam katmanının altında kalıyordu. Varsayılan
       (`auto`) ile sayfa güvenli alanın İÇİNDE kalıyor: sistem hiçbir yerde
       bizim pikselimizin üstüne çizmiyor.

       Bedeli: telefon yan çevrildiğinde sayfa çentiğin altına uzanmıyor, o
       şerit sayfa zemini rengiyle doluyor. Kenardan kenara görünüm hoştu ama
       başlığın okunaklılığının önüne geçemez.

       `env(safe-area-inset-*)` dolguları YERİNDE KALIYOR: hepsi `max(...)`
       ile taban değer taşıyor, yani env 0 döndüğünde tasarımın kendi
       boşluğu korunuyor ve karar geri alınırsa dolgular hazır. */
    viewportFit: "auto",
    themeColor: THEME_PALETTE[theme].page,
  };
}

/**
 * Varsayılan tema açık: cookie yoksa sunucu light basar, script gerekmez.
 * <html suppressHydrationWarning> — hesap panelindeki tema seçimi
 * (AccountMenu) data-theme'i DOM'a yazar.
 */
/** Stil kapısı — gerekçe globals.css'in sonunda ("STİL KAPISI"). */
const STYLE_GATE = "body{visibility:hidden}";

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [{ locale }, theme, privacy] = await Promise.all([getI18n(), getTheme(), getPrivacy()]);

  return (
    <html
      lang={locale}
      data-theme={theme}
      /* TUTAR GİZLEME (10 Kasım): tema ile aynı desen — çerez sunucuda
         okunur, öznitelik ilk boyamada yerinde olur, tutar bir kare görünüp
         kapanmaz. Sözleşme `lib/privacy.ts`, maske globals.css → "TUTAR
         GİZLEME". `<html>` burada olduğu için (app) kabuğunda değil. */
      data-privacy={privacy ? "" : undefined}
      /* YUMUŞAK KAYDIRMA SİTE GENELİNDE, `:has()`SIZ. İki modül onu
         `html:has(.page)` ve `html:has(.sectionNav)` ile açıyordu; kökte
         duran `:has()` belgedeki HER DOM değişikliğinde yeniden
         değerlendiriliyor ve tüm belgenin stilini baştan hesaplatıyordu
         (ölçüm app/admin/layout.tsx'te). Bu öznitelik Next'in önerdiği yol:
         sayfa geçişinde yumuşak kaydırmayı kendisi kapatıyor, yani yeni
         sayfaya kayarak inilmiyor. Hareketi azaltan okuyucuda globals.css
         kuralı `auto`ya çeviriyor. */
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      /* `iso`: açıklayıcı figür kitinin (anatomy, components/iso) token kapsamı.
         Kit `.iso[data-theme="light"]` ile açık temaya geçer; tema bu öğede
         olduğu için hesap menüsündeki tema seçimi figürü de çevirir. */
      className={`iso ${bodyFace.variable} h-full`}
    >
      <body className="min-h-full antialiased">
        {/* Açılışın kararı boyamadan önce: içerik bir kare görünüp sonra
            örtülmesin. Gövdenin İLK çocuğu, ayrıştırılırken koşar.
            `next/script` + `beforeInteractive` kararı hidrasyonun hemen
            önüne itiyordu (20 Ekim); gerekçeler `InkSplash.tsx`te. */}
        <InkSplashScript />
        {/* Stil inmeden boyanan kare görünmesin: yalnız Next'in istemcide
            kurduğu 404 yolunda iş görüyor (gerekçe globals.css sonu). */}
        <style>{STYLE_GATE}</style>
        {/* Kuruluş + site künyesi; sayfa bazlı künyeler kendi rotalarında. */}
        <SiteJsonLd locale={locale} />
        {/* İstemci bağlantıları dili buradan da okur: sunucu çiziminde
            `/en` yeniden yazıldığı için adres önek taşımıyor (20 Ekim,
            gerekçe `components/layout/useLocaleHref.tsx`). */}
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
        {/* Katlama açılınca sayfa bastığın yerde kalsın — gerekçe bileşende. */}
        <ExpandInPlace />
        {/* Vercel Analytics YALNIZCA Vercel'de basılır. Başka bir barındırmada
            bileşen `/_vercel/insights/script.js` çekmeye çalışıyor, o adres
            orada yok ve script 404'le sessizce ölüyor — ekranda hiçbir belirti
            olmadan her sayfa yüklemesine boşa bir istek ekliyor.
            Sitenin KENDİ ölçümü buna bağlı değil: `lib/analytics.ts` +
            `page_views` her yerde çalışır, bu yalnızca ek bir katman. */}
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
