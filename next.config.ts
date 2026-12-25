import type { NextConfig } from "next";
import { PREVIEW_PARAM } from "./lib/preview";
import { legacyRedirects } from "./lib/route-redirects";

/**
 * Güvenlik başlıkları.
 *
 * Hiçbiri yoktu; önce "kırılma riski sıfıra yakın, faydası somut" küme geldi.
 *
 * KAYNAK SINIRI (25 Aralık 2026). `script-src`te `'unsafe-inline'` DURUYOR:
 * Next'in önyükleme script'i ve tema betiği satır içi; nonce her sayfayı
 * dinamik yapardı (statik ve ISR sayfalar önbellekten düşer). Yani bu CSP
 * satır içi enjeksiyonu DURDURMAZ, o iş metnin kaçışında. Kapattığı:
 * dış alan adından betik yüklemek, verinin `fetch` ile dışarı gitmesi,
 * formun başka siteye gönderilmesi, `<base>` ile adres kaydırma, eklenti.
 * Görsel kaynağı `https:`: haber ve logo görselleri sayısız alan adından.
 * `wasm-unsafe-eval` + `blob:` worker: tarayıcıdaki PDF okuması (vergi).
 * `unsafe-eval` yalnız `next dev`de (React hata yığını).
 *
 * frame-ancestors CSP olarak da veriliyor çünkü X-Frame-Options'ın aksine
 * modern tarayıcılarda önceliği var; ikisi birlikte duruyor, eski
 * tarayıcılar hâlâ X-Frame-Options okuyor.
 */
/** Çerçeve dışındaki güvenlik başlıkları — gömülü parçalar da taşıyor. */
const BASE_SECURITY_HEADERS = [
  // Tarayıcı içerik türünü tahmin etmesin — MIME karışıklığı saldırısı.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Dış bağlantılara tam adres sızmasın; site içinde tam yol kalsın.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Kullanılmayan güçlü API'ler kapalı: site hiçbirini istemiyor.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  // Bir yıl boyunca yalnızca HTTPS. Vercel zaten yönlendiriyor; bu, ilk
  // isteğin de şifreli olmasını garantiler.
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const DEV = process.env.NODE_ENV === "development";
const SOURCE_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${DEV ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  `connect-src 'self'${DEV ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");
const csp = (ancestors: string) => ({
  key: "Content-Security-Policy",
  value: `${SOURCE_POLICY}; frame-ancestors ${ancestors}`,
});

const SECURITY_HEADERS = [
  // Tıklama hırsızlığı: site başka bir sayfanın içine gömülemez.
  { key: "X-Frame-Options", value: "DENY" },
  csp("'none'"),
  ...BASE_SECURITY_HEADERS,
];

/**
 * CİHAZ ÖNİZLEMESİ (`?onizleme=1`, 31 Ekim) — yönetimin `/admin/onizleme`
 * ekranı sitenin sayfasını kendi çerçevesinde çiziyor. Yasak KALKMIYOR,
 * AYNI KÖKE daralıyor: `frame-ancestors 'self'` + `X-Frame-Options:
 * SAMEORIGIN`. Tıklama hırsızlığının saldırganı başka bir kökende oturur;
 * parametreyi kendisi eklese de tarayıcı onun çerçevesini reddeder. Yani
 * parametre bir YETKİ değil, yalnız "bu istek aynı kökten çerçevelenebilir"
 * işareti. Yönetici olmayan isteği proxy parametresiz adrese yönlendiriyor
 * (DENY'e geri düşer), `/admin` ve `/api` yolları hiçbir koşulda
 * gevşemiyor — tehdit modeli ve üç kat `lib/preview.ts` başında.
 *
 * İKİ KURAL TEK ANAHTARIN `missing`/`has` ÇİFTİ: her istek tam birini alıyor,
 * arada başlıksız kalan istek yok. Kurala `sec-fetch-*` gibi ikinci bir koşul
 * EKLENMEDİ, bilerek: `missing` "hiçbiri yoksa" demek ve iki koşullu bir çift
 * arada hiç başlık almayan bir istek kümesi bırakırdı (Next `matchHas`:
 * `has.every && !missing.some`).
 */
const PREVIEW_HEADERS = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  csp("'self'"),
  ...BASE_SECURITY_HEADERS,
];
const PREVIEW_QUERY = [{ type: "query" as const, key: PREVIEW_PARAM }];

/**
 * GÖMÜLÜ PARÇALAR (`/gomulu/*`) — çerçeve yasağının TEK istisnası.
 *
 * Geri sayım ve haftanın bilançoları başka sitelere `<iframe>` ile
 * konabilsin diye var; `frame-ancestors 'none'` onları her yerde boş bir
 * kutuya çeviriyordu. Yasak GEVŞETİLMİYOR, bu yollarda DEĞİŞTİRİLİYOR:
 *
 * - Tıklama hırsızlığının riski, çerçevenin içinde okuyucunun farkında
 *   olmadan tetikleyebileceği bir EYLEM olması (hesap silme, takip
 *   listesine ekleme, form gönderme). Bu sayfalarda hiçbiri yok: oturum
 *   okunmuyor, form yok, sunucu eylemi yok; tek etkileşim yeni sekmede
 *   açılan bir kaynak bağlantısı. Çerçevelenecek bir yetki yok.
 * - Üçüncü taraf çerçevede çerezler zaten gitmiyor (SameSite=Lax), yani
 *   parça giriş yapmış okuyucunun oturumuyla da çizilemiyor.
 * - `X-Frame-Options` bu yollarda HİÇ gönderilmiyor: başlığın "her yere
 *   izin ver" değeri yok, DENY kalırsa CSP'yi tanımayan eski tarayıcılar
 *   parçayı yine boş gösterirdi. Modern tarayıcılar CSP'nin
 *   `frame-ancestors *` değerini okuyor.
 *
 * Sitenin geri kalanı DENY'de kalıyor: istisna yol düzeyinde ve genel
 * kuralın kaynak deseni bu yolları dışarıda bırakıyor (aşağıda). İki
 * kuralın aynı başlığı yazıp birbirini ezmesine güvenilmedi: Next'te
 * sonraki kural kazanıyor ama sıra değişirse sessizce açık kalırdı.
 */
const EMBED_HEADERS = [
  csp("*"),
  ...BASE_SECURITY_HEADERS,
];

/** `/gomulu` ve `/en/gomulu` DIŞINDAKİ her yol (kök `/` dahil). */
const NOT_EMBED_SOURCE = "/:path((?!gomulu(?:/|$)|en/gomulu(?:/|$)).*)";
const EMBED_SOURCES = ["/gomulu/:path*", "/en/gomulu/:path*"];

/**
 * DİZİNE GİRMEYECEK YOLLAR — başlıkla, sayfanın künyesinden BAĞIMSIZ.
 *
 * Kişisel ekranlar (`/favoriler`, `/ayarlar`, gelecek `/portfoy`) ve
 * panel künyelerinde zaten `noindex` taşıyor; ama künye sayfa dosyasının
 * içinde ve yeni bir rota onu unutabiliyor. `X-Robots-Tag` aynı sözü yol
 * düzeyinde veriyor: `/portfoy` başka bir iş paketiyle gelecek ve o gün
 * burada zaten kapalı olacak. Gömülü parçalar da burada: başka sitelerin
 * içinde çizilen kısa kutular, kendi başına bir arama sonucu değil.
 *
 * `robots.txt`e YAZILMIYOR — gerekçesi `app/robots.ts` başında: `Disallow`
 * taramayı engeller ve arama motoru bu başlığı hiç okuyamaz.
 */
const NOINDEX_PATHS = ["/gomulu", "/portfoy", "/favoriler", "/ayarlar", "/analizlerim", "/claude", "/yazilarim", "/zil-raporu", "/bildirimler", "/admin"];
const NOINDEX_SOURCES = NOINDEX_PATHS.flatMap((path) => [
  path,
  `${path}/:path*`,
  `/en${path}`,
  `/en${path}/:path*`,
]);

const nextConfig: NextConfig = {
  /* `x-powered-by: Next.js` başlığı basılmaz (14 Kasım): çerçeve sürümünü
     meraklısına ilan etmenin okura faydası yok. */
  poweredByHeader: false,
  /* Kongre bildirimlerinin PDF'i sunucuda okunuyor (lib/providers/
     house-ptr.ts). pdf.js Node'da çalışanını kendi dosyasından dinamik
     içe aktarıyor; sunucu paketine girerse o yol kırılıyor. Paket
     node_modules'tan olduğu gibi yükleniyor. Vergi hesaplayıcının
     tarayıcıdaki PDF okuması bundan etkilenmiyor. */
  serverExternalPackages: ["pdfjs-dist"],
  /* SIKIŞTIRMA CADDY'DE (20 Ekim). Varsayılan `true`da `next start` her
     yanıtı — HTML, RSC, `/_next/static` parçaları — tek Node sürecinde,
     önbelleksiz ve yalnız gzip ile sıkıştırıyordu; Caddy'nin `encode zstd
     gzip`i (deploy/Caddyfile, sitenin TEK bloğu, bütün yollar) zaten
     `Content-Encoding` taşıyan yanıta dokunmadığı için zstd hiç
     kullanılmıyordu. Next'in belgesi de vekil sıkıştırıyorsa kapatmayı
     söylüyor (compress.md). Vercel bu ayarı yok sayıyor. Vekilsiz
     `next start` (yerel, duman testi) artık sıkıştırmasız döner. */
  compress: false,
  /* ESKİ ADRESLER KALICI YÖNLENİR (11 Kasım): `/gun` → `/seans-silueti`,
     `/teknik` → `/teknik-analiz`, `/tema` → `/temalar`, `/u` → `/uye`,
     `/raporum` → `/zil-raporu`, `/risk` → `/risk-masasi`; `/en` önekli
     hâlleri, alt yollar ve sorgu dahil, tek 308. Bu katmanda, çünkü
     yapılandırma yönlendirmesi proxy'den (dil önekinin yeniden yazılması)
     ÖNCE koşuyor — gerekçe ve tablo lib/route-redirects.ts başında. */
  async redirects() {
    return legacyRedirects();
  },
  async headers() {
    return [
      { source: NOT_EMBED_SOURCE, missing: PREVIEW_QUERY, headers: SECURITY_HEADERS },
      { source: NOT_EMBED_SOURCE, has: PREVIEW_QUERY, headers: PREVIEW_HEADERS },
      ...EMBED_SOURCES.map((source) => ({ source, headers: EMBED_HEADERS })),
      ...NOINDEX_SOURCES.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
      {
        // API yanıtları hiçbir katmanda önbelleğe alınmasın: fiyatın ya da
        // yetkili bir ucun eski kopyasının servis edilmesi kabul edilemez.
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        /* LOGOLAR TARAYICIDA KALIR.
           `public/` altındaki her dosya Next'in varsayılanıyla
           `public, max-age=0` dönüyordu: 1,4 KB'lık bir logo bile HER
           gezinmede yeniden isteniyor. Endeks bileşenleri tablosunda altmış
           logo var, yani sayfa her açıldığında altmış koşullu istek — ve
           telefonda (5G, yüksek gecikme, tembel yükleme) bunların bir kısmı
           düşüyor. Düşen istek ekranda kırık görsel simgesi olarak duruyor;
           okuyucunun gördüğü "bazı şirketlerin logosu yok" oluyor
           (ölçüldü: dosyalar 200 dönüyor, bayt bayt doğru).

           Dosyalar içerik adresli DEĞİL (`/logos/NVDA.webp` sabit bir ad),
           o yüzden `immutable` değil bir haftalık tazelik + bir aylık
           `stale-while-revalidate`: logo değişirse (`npm run build:logos`)
           okuyucu en geç bir hafta içinde yenisini alır, o zamana kadar da
           hiçbir istek atmaz. Logolar yılda birkaç kez değişiyor, bir
           haftalık gecikme bedeli yok. */
        source: "/logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        /* Yatırımcı portreleri aynı profilde (15 Ekim taraması): sabit adlı,
           nadiren değişen 16 webp (~325 KB) varsayılan `max-age=0` ile her
           gezinmede yeniden isteniyordu — yukarıda logolar için ölçülen
           arızanın (mobilde düşen istek = kırık görsel) birebir aynısı. */
        source: "/investors/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        /* E-POSTA GÖRSELLERİ VE FONTU (16 Ekim) — posta istemcisi siteden
           farklı bir kökende çalışıyor ve web fontu tarayıcı motorlarında
           CORS'a tabi: başlıksız `@font-face` engellenip sessizce sistem
           fontuna düşebilir. Dosyalar
           herkese açık ve sırsız, `*` güvenli. Önbellek logolarla aynı
           profil (sabit ad, nadiren değişir — lib/email-layout.ts). */
        source: "/email/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        /* PWA ikonları da (icon-192/512 + maskable) aynı varsayılana
           düşüyordu; adları sabit, içerik `build:favicon` ile yılda birkaç
           kez değişir. Bildirim rozeti (badge-96, 16 Ekim) aynı aile. */
        source: "/:icon(icon-192.png|icon-512.png|icon-maskable-192.png|icon-maskable-512.png|badge-96.png)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
    ];
  },
  // Ana dizinde başka bir lockfile var; kökü açıkça bu projeye sabitle.
  turbopack: {
    root: __dirname,
  },
  /**
   * Görsel optimizasyonu — dönüşüm sayısı için ayarlandı.
   *
   * Sitedeki TEK görsel kaynağı şirket logoları: 671 sembol, hepsi
   * `static2.finnhub.io`, hepsi 1000×1000 PNG ve 30-83 KB. Vercel ücretsiz
   * kotası bir ayda doldu (3.748 dönüşüm) ve sebebi ölçüldü.
   *
   * `unoptimized` ÇÖZÜM DEĞİL, ilk akla gelen o olsa da: Vercel'in belgesi
   * "10 KB altındaki görselleri optimize etme" diyor ama bizimkiler 30-83 KB
   * ve ekranda 22-64 piksellik yuvalarda duruyor. Optimizasyonu kapatmak,
   * 26 piksellik bir hücreye 60 KB'lık bir PNG yollamak demek — telefonda
   * altmış logolu bir listede 3,6 MB.
   *
   * İki gerçek sebep vardı:
   *
   * 1) ÖNBELLEK ÖMRÜ. Finnhub logoları `cache-control: no-store` ile
   *    yayınlıyor; Next bunu `Math.max(minimumCacheTTL, üstKaynak)` ile
   *    tabanlıyor, yani ömrü belirleyen tek şey bizim değerimiz. Varsayılan
   *    4 saat: aynı logo ayda 180 kez yeniden dönüştürülüyordu. Logolar
   *    yıllarca değişmiyor — 31 güne çekildi.
   *
   * 2) GENİŞLİK SAYISI. Çağrı yerleri 16'dan 64'e onbir ayrı `width`
   *    kullanıyor ve Next her biri için 1x + 2x istiyor; varsayılan
   *    `imageSizes` ile bu 32, 48, 64, 96, 128 olmak üzere BEŞ ayrı
   *    genişliğe çıkıyordu. Her (logo × genişlik) çifti ayrı bir dönüşüm.
   *    Liste ikiye indirildi: artık hangi `width` yazılırsa yazılsın yalnızca
   *    64 ve 128 üretilebiliyor. 64 tek kat ekranları, 128 retinada en büyük
   *    yuvayı (64 piksel) karşılıyor.
   *
   *    Kural çağrı yerlerinde değil BURADA duruyor, bilerek: on altı ayrı
   *    dosyadaki `width` değerlerini hizalamak bir kereliğine çözerdi,
   *    liste ise yarın yazılacak on yedinciyi de bağlıyor.
   *
   * Beklenen sonuç: dönüşüm sayısı trafikle değil KATALOG BÜYÜKLÜĞÜYLE
   * sınırlanıyor — 671 logo × 2 genişlik = ayda en çok 1.342, üstelik
   * bunun için bütün katalogun görüntülenmiş olması gerekiyor.
   *
   * `formats` ve `qualities` varsayılanda bırakıldı: ikisi de zaten TEK
   * değer taşıyor (`image/webp`, 75) ve Vercel'in "birden fazlaysa birini
   * kaldır" önerisi bizde karşılıksız.
   */
  images: {
    /* İYİLEŞTİRİCİ TAMAMEN KAPALI.
       Yukarıdaki ayarlar (31 günlük önbellek, iki genişlik) dönüşüm sayısını
       düşürüyordu ama kotaya bağlı kalmaya devam ediyordu — ve kota dolunca
       iyileştirici HTTP 402 döndü, büyük şirketlerin logoları ekranda kırık
       göründü. Kapalıyken `next/image` düz bir `<img>` basıyor; hiçbir kod
       yolu bir daha dönüşüm faturalayamaz.

       Boyut küçültme kaybolmuyor, YERE DEĞİŞTİRDİ: logolar `public/logos/`
       altında 128 piksellik webp olarak duruyor (ortalama 1,4 KB) ve
       `scripts/build-logos.mjs` tarafından bir kez üretiliyor. */
    unoptimized: true,
    /* Manifeste girmemiş yeni bir sembolün logosu hâlâ kaynaktan gelebilir;
       `unoptimized` ile proxy'lenmiyor ama izin listesi yerinde kalsın. */
    remotePatterns: [
      { protocol: "https", hostname: "static2.finnhub.io" },
      { protocol: "https", hostname: "static.finnhub.io" },
    ],
  },
  experimental: {
    turbopackFileSystemCacheForDev: true,
    /* CSS ROTAYA GÖRE GRUPLANIR (14 Kasım performans denetimi). Varsayılan
       birleştirme her sayfaya 1,0-1,24 MB (183-223 kB aktarım) boyamayı
       engelleyen CSS indiriyordu, kapsama %16-21; yavaş 4G'de ilk boyamayı
       CSS belirliyordu (`/teknik-analiz`: TTFB 631 → CSS bitti 4.109 → FCP
       4.564 ms). `graph` (yalnız Turbopack) rotanın kullanmadığı modülleri
       ortak parçadan ayırır, karşılığında birkaç istek daha yapar. */
    /* `requestCost` 20000 (varsayılan) → 8000 (14 Kasım, ölçüldü): 20
       rotada CSS toplamı 1.233 → 1.194 kB gzip, hisse sayfası 126 → 108 kB;
       karşılığında +15 istek (en çok 34, HTTP/2). 50000 tersine 1.346 kB
       verdi. Ölçüm yöntemi ve tablo: performans turu raporu (14 Kasım). */
    cssChunking: { type: "graph", requestCost: 8000 },
    /* RSC ÖZET DOĞRULAMASI KAPALI (14 Kasım; canlıda ölçüldü). Next, RSC
       isteğinin `_rsc` özeti tutmayınca "doğru özetli adrese" 307 veriyor
       (CDN önbellek zehirlenmesine karşı). Bu sitede o yönlendirme dil
       önekini DÜŞÜRÜYOR: `proxy.ts` `/en/x`i öneksiz yola gerçek bir iç
       HTTP isteğiyle yeniden yazıyor ve iç sunucu yalnız öneksiz adresi
       biliyor. `/en/giris` → `/giris?_rsc` → (dil çerezi) `/en/giris` →
       … İngilizce sayfalarda oturum isteyen her bağlantı (ön yükleme
       dahil) 14+ tur atıp ERR_TOO_MANY_REDIRECTS veriyordu. Proxy bu
       turu kıramaz: çerçeve RSC başlıklarını ve `_rsc`yi proxy'ye
       göstermeden önce siliyor (`next/dist/server/web/adapter.js`).
       Korumanın hedefi olan ortak önbellek burada yok: HTML ve RSC
       `no-store`, önde CDN yok (Caddy doğrudan). ÖNE CDN KONURSA bu satır
       yeniden düşünülmeli. Yeniden üretme: `next start -H 127.0.0.1` +
       `curl -H "RSC: 1" -H "Cookie: az-locale=en" /en/favoriler -L`. */
    validateRSCRequestHeaders: false,
    /* Yirmi yedi dosya ikonları `@phosphor-icons/react/dist/ssr` barrel'ından
       çekiyor ve o giriş noktası binden fazla ikonu tek tek yeniden dışa
       aktarıyor. Üretim demeti ağaç sarsmayla temizleniyor (paket
       `sideEffects: false` taşıyor) ama her derlemede ve her dev sayfa
       açılışında bu modül grafiği çözümleniyordu. Next'in varsayılan
       listesinde lucide ve heroicons var, Phosphor yok. Çağrı yerlerinde
       değişiklik gerekmiyor; derleyici tek tek alt yollara çeviriyor. */
    optimizePackageImports: ["@phosphor-icons/react"],
  },
};

export default nextConfig;
