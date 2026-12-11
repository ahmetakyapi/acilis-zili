import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_LOCALE,
  EMBED_THEME_HEADER,
  LOCALE_COOKIE,
  isLocale,
} from "@/lib/i18n/config";
import { EMBED_THEME_PARAM, embedThemeFromParam, isEmbedPath } from "@/lib/embed";
import { LOCALE_HEADER, splitLocale, withLocale } from "@/lib/i18n/routing";
import { getToken } from "next-auth/jwt";
import { HEAVY_LIMIT_PER_MINUTE, HEAVY_WINDOW_MS, heavyKind, isDocumentRequest } from "@/lib/bot-guard";
import { forwardedKey, rateLimit } from "@/lib/rate-limit";
import { PREVIEW_PARAM, PREVIEW_THEME_PARAM, isPreviewablePath } from "@/lib/preview";

/**
 * Next.js 16'da `middleware` yerini `proxy` aldı.
 *
 * İki iş yapıyor:
 *
 * 1. DİL ÖNEKİNİ ÇÖZER. `/en/piyasalar` isteği sunucuda `/piyasalar`
 *    sayfasına YENİDEN YAZILIR ve dil bir istek başlığıyla taşınır. Tarayıcının
 *    adresi `/en/...` olarak kalır — yani İngilizce içeriğin gerçek, paylaşılabilir
 *    ve dizine girebilir bir adresi olur. Gerekçenin tamamı `lib/i18n/routing.ts`'te.
 *
 * 2. OTURUM ÖN ELEMESİ. Yalnızca çerezin VARLIĞINA bakar — ucuz bir kapı.
 *    Gerçek doğrulama sayfa ve server action'larda `auth()` ile yapılır.
 *    Tek yönlü (20 Ekim): çerezi OLMAYANI korumalı sayfadan girişe yollar,
 *    çerezi OLANI giriş sayfalarından geri çevirmez. Geri çeviriyordu ve
 *    ölü çerez (şifre başka cihazda değişti, sıfırlandı, hesap silindi,
 *    AUTH_SECRET döndü) tarayıcıdan hiç silinmediği için (auth.ts →
 *    `session` notu) okuyucu 180 gün boyunca o cihazda giriş yapamıyordu:
 *    başlık "Giriş Yap" diyor, /giris ana sayfaya atıyordu. "Zaten girmiş"
 *    yönlendirmesi artık sayfada, gerçek `auth()` ile.
 *
 * 3. CİHAZ ÖNİZLEMESİ KAPISI (31 Ekim) — `?onizleme=1` yalnız yöneticide
 *    geçer; ayrıntı aşağıda `isAdminPreview` ve `lib/preview.ts`.
 */

/** Dil çerezinin ömrü — `components/layout/preference-controls.tsx` →
    `writePreference` ile aynı (tercih eylemleri 20 Ekim'de kalktı). */
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const PROTECTED = ["/favoriler", "/ayarlar", "/portfoy"];

/* `/admin` BİLEREK BU LİSTEDE DEĞİL. Buradaki koruma girişe yönlendiriyor ve
   "giriş yap, sonra /admin'e devam edeceksin" demek, olmayan bir kapının VAR
   olduğunu söylemek olurdu. Panelin kapısı `app/admin/layout.tsx` içinde ve
   yetkisiz herkese — giriş yapmışa da yapmamışa da — 404 döndürüyor. */

function hasSessionCookie(request: NextRequest): boolean {
  return (
    request.cookies.has("authjs.session-token") ||
    request.cookies.has("__Secure-authjs.session-token")
  );
}

/**
 * Gömülü parçanın teması — `?tema=` başlığa çevrilir, sayfa `getTheme()`
 * ile okur. Başlık İSTEMCİDEN GELSE BİLE SİLİNİYOR: yalnızca bu fonksiyon
 * yazabilmeli, yoksa herhangi bir sayfanın teması dışarıdan bir başlıkla
 * değiştirilebilirdi (zararsız ama sözleşme dışı).
 */
function withEmbedTheme(
  request: NextRequest,
  path: string,
  headers: Headers,
  preview = false,
): Headers {
  headers.delete(EMBED_THEME_HEADER);
  /* Cihaz önizlemesi de temayı adresten alır (31 Ekim): çerçeve yöneticinin
     çerezini paylaşıyor ve tema seçicisi çerezi yazsaydı yöneticinin kendi
     teması da değişirdi. Değerler aynı (`?tema=acik|koyu`). */
  if (!isEmbedPath(path) && !preview) return headers;
  const param = preview ? PREVIEW_THEME_PARAM : EMBED_THEME_PARAM;
  const theme = embedThemeFromParam(request.nextUrl.searchParams.get(param));
  if (theme) headers.set(EMBED_THEME_HEADER, theme);
  return headers;
}

/**
 * CİHAZ ÖNİZLEMESİ KAPISI (31 Ekim) — `?onizleme=1` yalnız yöneticide geçer.
 *
 * Parametre next.config.ts'te çerçeve yasağını AYNI KÖKE daraltıyor
 * (`frame-ancestors 'self'`); tehdit modeli `lib/preview.ts` başında. Bu
 * kapı derinlik katı: yönetici olmayan isteği parametresiz adrese
 * yönlendiriyor, o adres DENY ile döner. Yönetim ve API yolları
 * (`isPreviewablePath`) yönetici için de geçmez.
 *
 * YALNIZ ÇEREZİN JWT'Sİ ÇÖZÜLÜYOR, veritabanına gidilmiyor: proxy her
 * istekte koşuyor ve bu yol yalnız parametreli istekte açılıyor. Token'daki
 * rol görünüm içindir, yetki değil (auth.ts → `jwt`) — burada açılan şey de
 * yetki değil, herkese açık bir sayfanın aynı kökte çerçevelenebilmesi.
 * Yönetim ekranlarının kapısı veritabanına bakan `lib/admin.ts`te kalıyor.
 */
async function isAdminPreview(request: NextRequest, path: string): Promise<boolean> {
  if (!isPreviewablePath(path)) return false;
  const secure = request.cookies.has("__Secure-authjs.session-token");
  if (!secure && !request.cookies.has("authjs.session-token")) return false;
  const secret = process.env.AUTH_SECRET;
  if (!secret) return false;
  try {
    const token = await getToken({ req: request, secret, secureCookie: secure });
    return token?.role === "admin";
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { locale, path } = splitLocale(request.nextUrl.pathname);
  const signedIn = hasSessionCookie(request);

  /* AĞIR SAYFALARA IP BAŞINA SINIR (28 Kasım; gerekçe lib/bot-guard.ts).
     Oturumlu okur, GET dışı istekler (giriş formunun kendi sınırı var) ve
     önceden yükleme / sayfa içi gezinme (`isDocumentRequest`) muaf; aşan
     istek gövdesiz değil kısa bir metinle 429 alır. */
  const heavy = heavyKind(path);
  if (heavy && !signedIn && (request.method === "GET" || request.method === "HEAD") && isDocumentRequest(request.headers)) {
    const verdict = rateLimit(forwardedKey(`heavy:${heavy}`, request.headers.get("x-forwarded-for")), HEAVY_LIMIT_PER_MINUTE, HEAVY_WINDOW_MS);
    if (!verdict.allowed) {
      return new NextResponse("Çok fazla istek. Lütfen bir dakika sonra yeniden deneyin. / Too many requests.", {
        status: 429,
        headers: { "retry-after": "60", "cache-control": "no-store", "x-robots-tag": "noindex", "content-type": "text/plain; charset=utf-8" },
      });
    }
  }

  /* Önizleme isteği önce kapıdan geçer; geçemeyen parametresiz adrese gider
     ve sitenin olağan DENY'ini alır. Geçen istek dil çerezine DOKUNMAZ
     (aşağıda): çerçevedeki TR/EN seçimi yöneticinin kendi dil tercihini
     değiştirmesin, TR çerçevesi de yöneticinin `en` çereziyle `/en`e
     yönlenmesin. */
  let preview = false;
  if (request.nextUrl.searchParams.has(PREVIEW_PARAM)) {
    preview = await isAdminPreview(request, path);
    if (!preview) {
      const url = request.nextUrl.clone();
      url.searchParams.delete(PREVIEW_PARAM);
      return NextResponse.redirect(url);
    }
  }

  /* Yönlendirmeler DİLİ KORUR: `/en/favoriler`den girişe atılan okuyucu
     `/en/giris`e gider, Türkçeye düşmez. */
  const prefix = locale ? `/${locale}` : "";

  if (!signedIn && PROTECTED.some((route) => path.startsWith(route))) {
    const url = new URL(`${prefix}/giris`, request.url);
    /* SORGU DA TAŞINIR (20 Ekim): misafirin "Portföye Ekle"si
       `/portfoy?ekle=NVDA`; `devam` yalnız yolu taşıyınca giriş sonrası
       sembol kayboluyordu. Değeri yine `safeRedirectTarget` doğruluyor. */
    url.searchParams.set("devam", `${prefix}${path}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }

  if (!locale) {
    /* BU İSTEK PROXY'NİN KENDİ İÇ YENİDEN-YAZMA ÇAĞRISI OLABİLİR — önce onu ele.
     *
     * Next 16'da bir REWRITE'ı tamamlamak, aşağıdaki bloğun yaptığı gibi
     * hedefe gerçek bir iç HTTP isteği atmak demek (bkz. satır ~90'daki not).
     * O iç istek ÖNEKSİZ bir yola gidiyor (`/en/piyasalar` → `/piyasalar`) ve
     * ORİJİNAL İSTEĞİN ÇEREZLERİNİ AYNEN TAŞIYOR — ve bu istek de proxy'den
     * BİR DAHA geçiyor. `proxy()` onu sanki gerçek bir tarayıcı önekSİZ bir
     * sayfa istemiş gibi görüyor: `locale` burada null, çerezde `az-locale=en`
     * varsa alttaki blok onu `/en/piyasalar`e YÖNLENDİRİYORDU — yani Next'in
     * kendi iç çağrısı bir 307 ile dönüyor ve bu, YENİDEN YAZMANIN SONUCU
     * olarak dış isteğe aynen yansıyor: tarayıcı `/en/piyasalar` istiyor,
     * `/en/piyasalar`e yönlendirilen bir yanıt alıyor — kendi isteğine geri
     * dönen bir döngü. Sonucu ERR_TOO_MANY_REDIRECTS: `az-locale` çerezi bir
     * kez `en` yazıldıktan sonra (ilk `/en` ziyaretinde proxy'nin kendisi
     * yazıyor, aşağıya bak) o oturumdaki HER `/en/*` sayfası bu döngüye
     * giriyordu — yerelde doğrulandı.
     *
     * Ayırt edici işaret: bu iç isteğin başlıklarında `LOCALE_HEADER` zaten
     * VAR, çünkü REWRITE onu birkaç satır aşağıda kendisi ekliyor. Gerçek bir
     * tarayıcı bu başlığı hiçbir zaman göndermez — yalnızca bu fonksiyonun
     * kendisi yazar. Var olması bu isteğin plumbing olduğunu, bir kullanıcı
     * gezinmesi olmadığını kanıtlar; aşağıdaki çerez yönlendirmesini es geç. */
    if (request.headers.has(LOCALE_HEADER)) {
      /* Tema başlığı burada da YENİDEN HESAPLANIR (14 Kasım güvenlik
         denetimi). Bu dal dokunmadan geçiriyordu ve "başlığı yalnız bu
         fonksiyon yazar" sözleşmesi (`withEmbedTheme`) deliniyordu: öneksiz
         bir yola `x-az-locale` + `x-az-embed-theme` ile gelen istemci temayı
         başlıkla seçebiliyordu. Gerçek iç çağrıda sonuç değişmez: adres
         (dolayısıyla `?tema=`) aynen taşınır, başlık aynı değere yeniden
         yazılır; yol parça ya da önizleme değilse silinir. */
      if (preview || isEmbedPath(path) || request.headers.has(EMBED_THEME_HEADER)) {
        return NextResponse.next({
          request: { headers: withEmbedTheme(request, path, new Headers(request.headers), preview) },
        });
      }
      return NextResponse.next();
    }

    /* ÖNEK YOKSA ÇEREZE BAKILIR — ve varsayılan dışı bir tercih varsa okuyucu
       kendi dilinin ADRESİNE yönlendirilir.

       Bunun sebebi tutarlılık: adres tek gerçek kaynak olmalı. Çerez sayfayı
       İngilizce çizip adres önekSİZ kalsaydı, o sayfadaki her bağlantı, her
       canonical ve `usePathname()`e bakan her istemci bileşeni "burası
       Türkçe" derdi. Yönlendirmeyle önek geri geliyor ve site içi gezinme
       önek düşürse bile kendini düzeltiyor.

       Çerezin rolü artık tek: "geçen sefer İngilizce seçmiştim" demek. */
    const preferred = request.cookies.get(LOCALE_COOKIE)?.value;
    if (!preview && isLocale(preferred) && preferred !== DEFAULT_LOCALE) {
      const url = request.nextUrl.clone();
      url.pathname = withLocale(path, preferred);
      return NextResponse.redirect(url);
    }
    /* Başlık yalnızca gerektiğinde yeniden yazılıyor: parça yolunda ya da
       istemci başlığı kendisi göndermişse (silmek için). Öteki her istek
       eskisi gibi dokunulmadan geçiyor. */
    if (preview || isEmbedPath(path) || request.headers.has(EMBED_THEME_HEADER)) {
      return NextResponse.next({
        request: { headers: withEmbedTheme(request, path, new Headers(request.headers), preview) },
      });
    }
    return NextResponse.next();
  }

  /* Önek varsa sayfa dosyası önekSİZ yolda duruyor: istek oraya yazılıyor ve
     dil başlıkla taşınıyor. Başlık İSTEĞE ekleniyor (yanıta değil): sayfa onu
     `headers()` ile okuyor, tarayıcıya hiç gitmiyor. */
  const headers = withEmbedTheme(request, path, new Headers(request.headers), preview);
  headers.set(LOCALE_HEADER, locale);

  const url = request.nextUrl.clone();
  url.pathname = path;

  /* TERS VEKİL ARKASINDA PROTOKOLÜ ZORLA `http:` YAP.
   *
   * Next 16'da `proxy` artık Node.js çalışma zamanında koşuyor ve bir
   * YENİDEN YAZMAYI tamamlamak için bu URL'ye gerçek bir iç HTTP çağrısı
   * yapıyor (eski Edge middleware'de bu yalnızca yönlendirme meta verisiydi,
   * ağ turu yoktu). `request.nextUrl` ters vekilin gönderdiği
   * `X-Forwarded-Proto: https` başlığını yansıtıyor — TARAYICI için doğru
   * ama SUNUCUNUN KENDİSİ (`next start -H 127.0.0.1 -p 3000`, Caddy TLS'i
   * burada sonlandırıyor) o portta düz HTTP dinliyor. Sonuç: iç çağrı
   * `https://localhost:3000/...`e gidiyor ve `EPROTO: wrong version number`
   * ile düşüyor — HER dil önekli istek (bkz. `/en`, `/en/piyasalar`) 500
   * veriyordu, önek taşımayan istekler bu yeniden yazmadan hiç geçmediği
   * için etkilenmiyordu. Bilinen, açık bir Next.js hatası:
   * https://github.com/vercel/next.js/issues/87071
   *
   * Yalnızca bu değişkenin protokolü değişiyor — tarayıcıya giden yanıtta,
   * çerezlerde ya da başka bir yerde okunan `X-Forwarded-Proto` etkilenmiyor;
   * bu obje sadece Next'in iç yeniden-yazma hedefi. */
  url.protocol = "http:";

  const response = NextResponse.rewrite(url, { request: { headers } });

  /* ÖNEKLİ ADRESE GELMEK DE BİR DİL SEÇİMİDİR — çerez burada yazılıyor.
     Yukarıdaki not "site içi gezinme önek düşürse bile kendini düzeltiyor"
     diyor ve bu, ÇEREZİ OLAN okuyucu için doğru. Çerezi olmayan için değildi:
     arama sonucundan ya da paylaşılan bir bağlantıdan `/en/...` açan okuyucu,
     önek taşımayan ilk bağlantıya bastığı anda sessizce Türkçeye düşüyordu.
     Ölçüldü — İngilizce sayfalarda önek taşımayan bağlantı sayısı sayfa
     başına 37 ile 96 arasında, yani düşüş neredeyse kaçınılmazdı.

     Çerez yalnızca EKSİKSE ya da FARKLIYSA yazılıyor: her istekte
     `Set-Cookie` göndermek yanıtı önbelleklenemez hâle getirirdi.

     BESLEME BU KORUMANIN DIŞINDA KALIYORDU. Koşul çerezi olmayan istemciyi
     korumuyor — `undefined !== "en"` her seferinde doğru, yani /en/feed.xml'e
     gelen HER yanıt `Set-Cookie` taşıyordu ve besleme hiçbir zaman kenar
     önbelleğine girmiyordu. Bir RSS istemcisi çerez taşımaz ve zaten çereze
     ihtiyacı yok: beslemenin dili adresin kendisinde. Yazmayı orada atlamak
     hem yanıtı önbelleklenebilir kılıyor hem de anlamsız bir çerezi
     göndermiyor. */
  if (
    !preview &&
    path !== "/feed.xml" &&
    request.cookies.get(LOCALE_COOKIE)?.value !== locale
  ) {
    response.cookies.set(LOCALE_COOKIE, locale, {
      maxAge: LOCALE_COOKIE_MAX_AGE,
      path: "/",
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  /* Dil öneki HER rotada geçerli olduğu için eşleşme geniş; statik dosyalar,
     görsel iyileştirici ve Next'in kendi varlıkları dışarıda tutuluyor.

     `api/`, `robots.txt`, `sitemap.xml` ve `manifest.webmanifest` DE dışarıda.
     Next 16'da `proxy` Edge'de değil Node.js çalışma zamanında koşuyor, yani
     her çalışması bir fonksiyon çağrısı; bu dört yol ise dili hiç
     kullanmıyor (`robots.ts`, `sitemap.ts` ve `manifest.ts` dosyalarında
     `getLocale` çağrısı yok, denetlendi).

     API için bu bir davranış değişikliği DEĞİL. İstemciden atılan çağrıların
     hepsi öneksiz (`/api/olcum`, `/api/search`, `/api/chart/...`), yani
     `LOCALE_HEADER` o uçlara zaten ulaşmıyordu. Dili okuyan iki uç var
     (`/api/search`, `/api/takvim`) ve ikisi de `getLocale()` kullanıyor;
     o fonksiyon başlık yoksa ÇEREZE düşüyor ve düşmeye devam ediyor.

     Kazanç bunun da ötesinde: yukarıdaki çerez yönlendirmesi, İngilizce
     tercihli okuyucunun `/api/search` çağrısına 307 dönüp onu
     `/en/api/search`e yolluyordu — ölçüldü. Her arama tuşuna basışta bir
     gidiş-dönüş ve iki fonksiyon çalıştırması boşa gidiyordu.

     `feed.xml` LİSTEDE YOK, bilerek: o gerçekten `LOCALE_HEADER` okuyor
     (route.ts:62) ve `/en/feed.xml` İngilizce yayın vermeye devam etmeli. */
  matcher: [
    /* `sw.js` (9 Ekim): bildirim service worker'ı kökten, dil önekisiz
       sunulmalı — kayıt kapsamı dosyanın yolundan geliyor.
       `email/` (16 Ekim): postanın GIF'i ve fontu. Uzantı listesinde `.gif`
       ve `.woff2` yok; `az-locale=en` çerezli bir istemcide görsel önce
       `/en/email/...`e yönleniyordu (fazladan tur, posta görseli için hiç
       anlamı olmayan bir dil kararı).
       IndexNow anahtar dosyası (8 Kasım, `lib/indexnow.ts`): kökte 32 hex
       karakterlik `.txt`; Bing onu doğrularken dil yönlendirmesine
       düşmesin.
       `news-sitemap.xml` (11 Aralık): Google Haberler haritası — `sitemap.xml`
       ile aynı gerekçe; dili okumuyor, iki dilin kaydını tek dosyada taşıyor. */
    "/((?!api/|robots\\.txt|[0-9a-f]+\\.txt$|sitemap\\.xml|news-sitemap\\.xml|sw\\.js|manifest\\.webmanifest|_next/static|_next/image|favicon.ico|icon.svg|apple-icon|logos/|email/|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)",
  ],
};
