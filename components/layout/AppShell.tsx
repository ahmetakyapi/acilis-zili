"use client";

import { Suspense, useEffect } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { usePathname } from "next/navigation";
import { CONTENT_FRAME } from "./frame";
import { BellMark, BrandWord } from "@/components/brand/BellMark";
import type { Locale } from "@/lib/i18n/config";
import { stripLocale, withLocale } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";
import { DrawGate } from "@/components/motion/DrawGate";
import { MorphRecorder } from "@/components/motion/Morph";
import { ChangelogBadge } from "@/components/changelog/ChangelogBadge";
import { MastheadNav, type ChangelogNavLabels, type MastheadMoreItem, type MastheadStripItem } from "./MastheadNav";
import type { MoreGroup } from "./nav-items";
import { RouteProgress } from "./RouteProgress";
import { NAV_ITEMS, isActive } from "./nav-items";
import shell from "./AppShell.module.css";
import tabs from "./TabBar.module.css";

/** Alt çubukta "Piyasa" sekmesini yakan ekranlar. */
const MARKET_FAMILY = ["/hisse", "/sirketler", "/teknik-analiz", "/temalar", "/karsilastir", "/makro", "/yatirimcilar"] as const;

export type ShellLabels = {
  brandName: string;
  nav: Record<string, string>;
  navShort: Record<string, string>;
  /** Masaüstü şeridinin sekmeleri, dizi sırasıyla. */
  strip: MastheadStripItem[];
  /** "Daha Fazla" panelinin sabit satırları. */
  moreItems: MastheadMoreItem[];
  more: string;
  /** Panel gruplarının başlıkları. */
  moreGroups: Record<MoreGroup, string>;
  /** Hisseyi Bil satırının künyesi: "Bulmaca #{n}" (sayı istemcide). */
  puzzleNumber: string;
  /** Yenilikler — panelin dibindeki satır ve "Yeni" rozeti (25 Ekim). */
  changelog: ChangelogNavLabels;
  mainNav: string;
  bottomNav: string;
  skipToContent: string;
  loading: string;
  loaderPhases?: readonly string[];
};

type AppShellProps = {
  labels: ShellLabels;
  /** Sunucunun çözdüğü dil — bağlantılar bununla önek alır (aşağıda). */
  locale: Locale;
  searchTrigger: React.ReactNode;
  /** İki başlığın da sağ ucu: hesap + tema + dil tek panelde. */
  accountMenu: React.ReactNode;
  ticker: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
};

/* --------------------------------------------------------------------------
   Kabuk — masaüstünde masthead, mobilde başlık + alt sekme çubuğu.

   Kenar çubuğu kaldırıldı: yeni tasarımda gezinme sayfanın üstünde yatay
   duruyor ve içerik tam genişliği alıyor.

   GÜVENLİ ALAN. Sayfa artık `viewport-fit=auto` ile açılıyor: görünüm alanı
   çentiğin ve sistem çubuklarının altına UZANMIYOR (gerekçe app/layout.tsx
   içinde — iOS 26'nın cam sistem çubuğu, altında kalan başlığın yazısını
   bulanıklaştırıyordu). Yani `env(safe-area-inset-*)` değerleri çoğu cihazda
   artık 0 dönüyor.

   Dolgular YİNE DE `env()` ile yazılı ve hepsi `max(...)` taban değer
   taşıyor: env 0 olduğunda tasarımın kendi boşluğu duruyor, karar geri
   alınırsa (cover'a dönülürse) katmanlar güvenli alanı yeniden kendileri
   taşıyor. Her sabit/yapışkan katman kendi güvenli alanını kendi taşır.
   -------------------------------------------------------------------------- */

/**
 * Yatay güvenli alan — telefon yan çevrildiğinde çentik SOL kenardan içeri
 * girer ve ilk sekme/marka onun altında kalır. `max()` kullanılıyor çünkü
 * çentiksiz cihazda env değeri 0'dır ve tasarımın kendi dolgusu korunmalı.
 */
const SAFE_X_18 =
  "pl-[max(env(safe-area-inset-left),18px)] pr-[max(env(safe-area-inset-right),18px)]";
const SAFE_X_12 =
  "pl-[max(env(safe-area-inset-left),12px)] pr-[max(env(safe-area-inset-right),12px)]";

/**
 * İçerik çerçevesi — main, alt bilgi ve masthead AYNI sabitten okur. Başlık
 * bir dönem tam genişlikte kendi dolgusunu taşıyordu ve 1400 pikselden geniş
 * ekranda logo içeriğin sol kenarından, hesap düğmesi sağ kenarından
 * kopuyordu: başlık sayfanın değil pencerenin hizasında duruyordu. Ölçüldü:
 * 1024-1920 arasında logo ve hesap düğmesi main'in iç kenarlarıyla 0 piksel
 * farkla hizalı.
 */
/* Sabitin kendisi ve geniş ekran gerekçesi `./frame.ts`te (25 Ekim):
   alt şerit de aynı eni okuyor. */

/** İçerik kanalı — 18/24/40px dolgu, çentik daha genişse o kazanır. */
const CONTENT_GUTTER = [
  "pl-[max(env(safe-area-inset-left),18px)] pr-[max(env(safe-area-inset-right),18px)]",
  "sm:pl-[max(env(safe-area-inset-left),24px)] sm:pr-[max(env(safe-area-inset-right),24px)]",
  "xl:pl-[max(env(safe-area-inset-left),40px)] xl:pr-[max(env(safe-area-inset-right),40px)]",
].join(" ");

export function AppShell({
  labels,
  locale,
  searchTrigger,
  accountMenu,
  ticker,
  footer,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  /* Kabuktaki bağlantılar dili taşır: en çok tıklanan yerler bunlar ve
     önekSİZ bir bağlantı proxy'de fazladan bir yönlendirmeye mal oluyor.

     DİL PROP'TAN, ADRESTEN DEĞİL. Bir dönem `useLocaleHref` ile adresten
     okunuyordu ama `/en/...` proxy'de yeniden yazılıyor ve sunucu çiziminde
     `usePathname()` yeniden yazılmış yolu (`/piyasalar`) veriyor: canlı /en
     HTML'inde kabuğun bütün bağlantıları öneksiz geliyordu (curl ile
     görüldü). Hidrasyon öznitelik farkını düzeltmediği için bağlantılar
     tarayıcıda da öyle kalıyordu.

     Bu düzeltme 20 Ekim'e kadar İŞLEMİYORDU: bağlantılar `LocaleLink`ten
     geçiyor ve o, dili sunucuda yine adresten okuyup `withLocale(href, "tr")`
     ile buradaki `/en` önekini siliyordu. Kanca artık önek yoksa kök düzenin
     dilini kullanıyor (`LocaleProvider`); `L` yine de kalıyor, kabuk dili
     zaten prop olarak taşıyor. */
  const L = (path: string) => withLocale(path, locale);

  /* Alt çubuk: Piyasa · Bilanço · Mercek · Menü.
     Giriş yapmamış kullanıcıda Favoriler sekmesi ÇIKMAZ SOKAKTI — sayfa onu
     doğrudan /giris'e atıyor, yani dört sekmeden biri o kullanıcı için içerik
     değil bir duvardı. Yuvaya bir süre "Giriş Yap" yazıldı ve bu daha da kötü
     çalıştı: gezinme çubuğunun ÜÇÜ ekran, BİRİ formdu; göz her sayfada oraya
     takılıyor ve sekme bir davet gibi durduğu için kapatılamıyordu.

     Yuvada bir süre TAKVİM durdu ve o da doğru seçim değildi: takvimin
     anlattığı iki şey (bugünün olayları, haftaya bakış) zaten ana sayfanın
     iki bölümü, yani sekme ikinci bir kapıydı. Şimdi orada MERCEK var —
     sitenin kendi yazdığı uzun metinler, başka hiçbir yerde olmayan içerik
     ve mobilde başka türlü yalnızca Menü'den açılıyordu. Giriş bağlantısı
     kaybolmuyor: başlıktaki hesap menüsünde, ait olduğu yerde duruyor.

     YUVA GİRİŞ DURUMUNA BAKMIYOR. Bir süre giriş yapan kullanıcıda
     Favoriler'e dönüyordu ama mobilde dört sekmenin biri kişisel bir listeye
     gidiyordu ve o liste zaten iki başlıktaki hesap panelinden ve Menü
     sekmesinden açılıyor. Mercek ise sitenin kendi yazdığı tek
     içerik türü ve mobilde başka türlü yalnızca Menü'nün altında kalıyordu:
     sekme onu herkes için görünür yapıyor. */
  const bottomItems = NAV_ITEMS.filter((item) => item.inBottomBar).map((item) => ({
    key: item.href,
    href: item.href,
    icon: item.tabIcon ?? item.icon,
    text: labels.navShort[item.href] ?? labels.nav[item.href],
  }));

  /**
   * Alt çubukta hangi sekme işaretli.
   *
   * Eskiden her sekme kendi yolunu tek başına sınıyordu ve Takvim, Rehber,
   * Mercek, Haberler ya da bir hisse sayfasındayken HİÇBİR sekme işaretli
   * kalmıyordu: dört sekme de sönük duruyor, okuyucu çubuğa göre "hiçbir
   * yerde" oluyordu. O ekranların tamamı mobilde Menü'nün altında yaşıyor,
   * dolayısıyla eşleşme bulunamadığında işaret Menü'ye düşer.
   *
   * Ana sayfa istisna: alt çubukta bilerek sekmesi yok (marka logosu zaten
   * oraya götürüyor), orada hiçbir şey işaretlenmez — yoksa ana sayfa
   * "Menü'deymişsin" gibi görünürdü.
   */
  const matchedBottom =
    bottomItems.find((item) => item.href !== "/menu" && isActive(pathname, item.href)) ??
    /* PİYASA AİLESİ (28 Eylül). Hisse, şirketler, teknik, temalar,
       karşılaştırma, makro ve yatırımcılar okuyucunun gözünde "Piyasa"
       sekmesinin altı; bir hisse sayfasında Menü'nün yanması "menüdesin"
       diyordu. Ailenin dışındakiler (rehber, sözlük, takvim…) Menü'ye
       düşmeye devam ediyor. */
    (MARKET_FAMILY.some((href) => isActive(pathname, href))
      ? bottomItems.find((item) => item.href === "/piyasalar")
      : undefined);
  /* Karşılaştırma DİLDEN ARINMIŞ yolla: İngilizce tarafta adres `/en`
     olduğu için ham eşitlik tutmuyor ve ana sayfada işaret "Menü"ye
     düşüyordu — okuyucu ana sayfadayken alt çubuk ona "menüdesin"
     diyordu. Aynı tuzağın masthead sürümü `isActive()` içinde yazılı. */
  const barePath = stripLocale(pathname);
  const activeBottomKey =
    barePath === "/" ? null : (matchedBottom?.key ?? "/menu");

  /* BOŞ DOKUNMA DİNLEYİCİSİ — iOS Safari'de `:active` bunsuz hiç çalışmıyor.
     Basma geri bildirimi (globals.css → "DOKUNMATİKTE BASMA İZİ") `:active`
     üstüne kurulu. Safari mobilde bu sözde sınıfı yalnızca sayfada bir
     dokunma dinleyicisi varsa uyguluyor; yoksa parmak basılıyken hiçbir
     kural eşleşmiyor ve geri bildirim iPhone'da hiç görünmüyor. Chrome
     Android'de böyle bir koşul yok, yani kusur yalnızca bir platformda ve
     tam da okuyucuların çoğunun bulunduğu yerde.

     Dinleyici bilerek boş ve `passive`: hiçbir şey yapmıyor, kaydırmayı
     engellemiyor, yalnızca Safari'nin koşulunu karşılıyor. */
  useEffect(() => {
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Gezinme göstergesi kabuğun EN ÜSTÜNDE: her rota bu kabuğun altında
          yaşıyor, tek bir yerde durması yeter. `useSearchParams` okuduğu için
          Suspense şart — yoksa altındaki bütün rotalar statik ön çizimden
          düşerdi. */}
      <Suspense fallback={null}>
        <RouteProgress label={labels.loading} phases={labels.loaderPhases} brand={labels.brandName} />
      </Suspense>
      {/* Kartla sayfa arası uçuşun kaydı — gerekçe components/motion/Morph. */}
      <MorphRecorder />
      {/* Aynı anda bekleyen her panel tek çizgiyi paylaşır. Kapsamı
          yalnız ana içerik olan CSS seçici, son parça gelince kendiliğinden
          kapanır. JS gelmeden de görünür. */}
      <span className="stream-progress" role="status"><span className="sr-only">{labels.loading}</span></span>
      <DrawGate />

      {/* Klavyeyle gezen biri her sayfada yedi sekmeyi geçmek zorunda
          kalmasın. Odaklanana kadar görünmez; odakta masthead'in üstüne
          oturur. */}
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-[calc(env(safe-area-inset-top)+12px)] focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2.5 focus:text-base focus:font-semibold focus:text-on-primary"
      >
        {labels.skipToContent}
      </a>

      {/* ---- Masaüstü masthead ----
           ÜÇ SÜTUN, TEK SATIR: marka · şerit · araçlar. Eski başlık altı
           ayrı parçaydı (künyeli marka, sekmeler, "Menü" hapı, tema, dil,
           oturum çipi ya da Giriş düğmesi) ve beş farklı kontrol boyu, dört
           farklı köşe yarıçapı taşıyordu. Şimdi sağda iki kare var ve
           ikisi de mobil başlıktaki AYNI iki bileşen: arama ve hesap paneli.
           Tema, dil, Favoriler ve giriş o panelde.

           Dikey dolgu yok: 63 içerik + 1 hairline = 64, `--app-bar-h`
           (29 Kasım: 69 → 64, gerekçe globals.css token bloğunda).
           Sekmeler başlığın tam boyunu kaplıyor ki konum işareti
           hairline'ın üstüne otursun. Üst güvenli alan masaüstünde 0 döner,
           tablette tam ekran (standalone) açıldığında değil. */}
      {/* Kaydırınca yoğunlaşma (1 Aralık 2026): `shell.masthead`, gerekçe
          AppShell.module.css başında. Boy değişmez. */}
      <header className={cn("premium-masthead chrome sticky top-0 z-30 hidden min-h-[var(--app-bar-h)] border-b pt-[env(safe-area-inset-top)] lg:flex", shell.masthead)}>
        <div
          className={cn(
            CONTENT_FRAME,
            CONTENT_GUTTER,
            "masthead-frame grid grid-cols-[auto_minmax(0,1fr)_auto] items-stretch gap-x-4 xl:gap-x-6",
          )}
        >
          {/* KÜNYE SATIRI YOK. "ABD Piyasa Takibi" 9,5 piksellik bir alt
              satırdı ve yalnızca 1536 üstünde görünüyordu: aynı başlık
              genişliğe göre iki farklı marka bloğu çiziyordu. Tanıtımı sayfa
              başlıkları ve arama motoru künyesi zaten yapıyor. */}
          <Link
            href={L("/")}
            aria-label={labels.brandName}
            aria-current={barePath === "/" ? "page" : undefined}
            className="masthead-brand flex items-center gap-2.5 self-center"
          >
            {/* LOGO BİR KADEME BÜYÜK (26 Eylül, sahibinin isteği): 38 → 44,
                ad 19 → 22 piksel. Başlık 64 piksel (29 Kasım'a dek 69);
                44'lük karo üst ve altta 9,5'er piksel nefes bırakıyor. */}
            <BellMark size={44} />
            {/* SEANS SATIRI YOK (29 Eylül) — gerekçe app/(app)/layout.tsx. */}
            <BrandWord name={labels.brandName} className="text-[1.375rem] leading-none" />
          </Link>

          <MastheadNav
            locale={locale}
            label={labels.mainNav}
            moreLabel={labels.more}
            strip={labels.strip}
            more={labels.moreItems}
            groups={labels.moreGroups}
            puzzleNumber={labels.puzzleNumber}
            changelog={labels.changelog}
          />

          <div className="flex h-full items-center gap-2">
            {searchTrigger}
            {accountMenu}
          </div>
        </div>
      </header>

      {/* ---- Mobil başlık ----
           Üst dolgu güvenli alanı taşır: çentikli telefonda başlık durum
           çubuğunun altından değil, altındaki güvenli bandın içinden başlar. */}
      <header
        className={cn(
          /* Üstte 14px. Kullanıcı "gerekirse
             üstten biraz boşluk bırak" dedi; sistem çubuğunun altına
             girmeyi bıraktıktan sonra da yazının tepeye yapışmaması için
             dört piksel daha ferahlık. */
          "premium-masthead app-bar chrome sticky top-0 z-30 flex items-center gap-2.5 border-b pb-2.5 pt-[calc(env(safe-area-inset-top)+14px)] lg:hidden",
          SAFE_X_18,
          shell.masthead,
        )}
      >
        {/* DOKUNMA HEDEFİ 44 (1 Aralık 2026). `-my-1 py-1` bağlantıyı 34
            piksel bırakıyordu (ölçüldü 390: 124×34); `min-h-11` + eksi
            dikey pay görünen başlığı aynı boyda tutuyor (çubuk 69). */}
        <Link
          href={L("/")}
          className="masthead-brand -my-[5px] flex min-h-11 items-center gap-2.5"
          aria-label={labels.brandName}
        >
          <BellMark size={36} />
          {/* DEGRADE MASKE YOK — METİN KESKİN OLSUN. `display-ink`
              `-webkit-background-clip: text` ile çiziyor: harfler bir maske
              hâline geliyor ve maskeli metin alt piksel yumuşatması ALAMIYOR,
              gri tonlamalı çiziliyor. Telefonda bu, çubuğun tamamının
              "hafif bulanık" okunmasının asıl sebebiydi — `backdrop-filter`
              kaldırıldıktan sonra da kalan buydu.

              Marka rengini bell işareti taşıyor (o bir SVG, maskeye ihtiyacı
              yok); yazı düz accent mürekkeple aynı kimliği veriyor. */}
          <BrandWord name={labels.brandName} className="text-lead leading-none" />
        </Link>
        {/* İki düğme, üç değil. Tema ve dil ayrı birer kutu olarak duruyordu;
            ikisi de "ortam" ayarı ve ikisi de tek bir ikonla ne yaptığını
            anlatmaya çalışıyordu (güneş mi şu anki tema mı, basınca gelecek
            olan mı?). İkisi de hesap menüsünün içine, adlarıyla yazılı
            seçenekler hâline geldi. Başlıkta içeriği değiştiren tek şey
            kalıyor: arama. Masaüstü başlık da artık aynı iki düğmeyi taşıyor. */}
        <div className="ml-auto flex items-center gap-2">
          {searchTrigger}
          {accountMenu}
        </div>
      </header>

      {/* Alt şerit sabit durduğu için içerik onun yüksekliği kadar boşluk
          bırakır; mobilde ayrıca sekme çubuğu var. */}
      <main
        id="icerik"
        /* ODAK GERÇEKTEN BURAYA GELİR. `tabIndex={-1}` olmadan atlama
           bağlantısı yalnızca adresi `#icerik` yapıyordu: tarayıcı
           odaklanamayan bir hedefe odağı taşımıyor, `document.activeElement`
           `<body>`de kalıyor ve bir sonraki Tab okuyucuyu yine üst çubuğun
           ilk bağlantısına götürüyordu — yani "İçeriğe Geç" hiçbir şeyi
           atlamıyordu (WCAG 2.4.1). Negatif değer: fare/Tab sırasına
           girmez, yalnızca programla odaklanılır.

           Odak halkası basılmıyor (`outline-none`): burası bir denetim
           değil, bir varış noktası; kutu boyunca çerçeve çizmek okuyucuya
           "buraya tıklanır" diyor. Konumun nereye geldiğini `scroll-padding`
           zaten garantiliyor (globals.css). */
        tabIndex={-1}
        className={cn(
          CONTENT_FRAME,
          "flex-1 pt-4 outline-none lg:pt-6",
          CONTENT_GUTTER,
        )}
      >
        {children}
      </main>

      {/* Alt bilgi ana akışın parçası; sabit şerit ve mobil sekme çubuğu
          kadar boşluk kendi altında bırakır.

          MENÜ EKRANINDA alt bilginin dizin sütunları gizleniyor: o sayfa
          zaten menünün kendisi ve aynı bağlantıları ikonlu, açıklamalı
          satırlar hâlinde veriyor. Altında bir kez daha düz liste olarak
          tekrarlanınca sayfa iki katına çıkıyor ve okuyucu aynı dizini
          ikinci kez tarıyordu. Marka künyesi ve yasal satır kalıyor —
          onlar tekrar değil. `SiteFooter` sunucu bileşeni olduğu için
          pathname'i göremiyor, karar burada veriliyor. */}
      <div
        className={cn(
          /* pb: telefonda yalnızca sekme çubuğunu (64px + güvenli alan)
             temizlemesi yeter — şerit artık orada basılmıyor, 128px'lik
             eski dolgu sayfanın dibinde ölü boşluk bırakıyordu. */
          CONTENT_FRAME,
          /* 19 Aralık 2026 (mobil tur — kabuk): `pb-24` (96) sabitti, çubuk
             ise güvenli alanla büyüyor (57 + max(env, 12) + 1 = 70). Ölçüldü
             390/360: alt bilginin dibi ile çubuğun tepesi arası 26 piksel;
             güvenli alan açılan cihazda (cover) bu pay sıfıra iniyordu. Dolgu
             artık çubuğun formülünü izliyor: her cihazda 32 (8'lik ritim). */
          "pb-[calc(max(env(safe-area-inset-bottom),12px)+90px)] pt-10 lg:pb-20",
          CONTENT_GUTTER,
          /* Telefonda dizin her ekranda gizli (SiteFooter.tsx, 29 Kasım);
             burada yalnız Menü ekranının geniş hâli. Seçici artık sütunların
             KABI: yalnız `nav` gizlenince boş ızgara 40 piksellik aralık
             bırakıyordu. */
          barePath === "/menu" && "[&_[data-footer-dir]]:hidden",
          /* Ana sayfa kaynak satırını kendi dibinde basıyor (aynı anahtar,
             `today.sourceLine`); alt bilgideki kopyası orada gizli
             (1 Aralık 2026, SiteFooter.tsx → "VERİ KAYNAKLARI"). 22 Aralık:
             telefonda tersi — sayfanın dibinde yalnız gecikme notu, kaynak
             satırı alt bilgide. `!`: modüldeki `.sources{display:flex}`
             katmansız olduğu için kural hiç işlemiyordu (iki kopya
             görünüyordu, ölçüldü). */
          barePath === "/" && "sm:[&_[data-footer-sources]]:hidden!",
        )}
      >
        {footer}
      </div>

      {ticker}

      {/* ---- Mobil alt gezinme — 4 sekme, dokunma hedefi min 64px ---- */}
      <nav
        className={cn(
          /* ALT DOLGU TABAN DEĞERLİ. `viewport-fit=auto`ya geçtikten sonra
             (bkz. app/layout.tsx durum çubuğu notu) `env(safe-area-inset-bottom)`
             her cihazda 0 dönüyor ve şerit ekranın en alt kenarına yapışıyordu:
             etiketler tam kenarda kalınca telefonda "kesilmiş" görünüyor —
             iOS'un alttaki yüzen araç çubuğu ve ev göstergesi tam o bandın
             üstünde duruyor. `max()` ile taban 16px: env geri gelirse
             (cover'a dönülürse) büyük olan kazanır. */
          /* 29 Kasım (Tur 9): taban 16 → 12. Etiketin altında yine 16
             piksel nefes var (bağlantının 4'lük alt dolgusu + 12); çubuk 80
             → 69 piksel. */
          /* 19 ARALIK 2026 (telefon turu 3): çubuğun görünümü kendi
             modülünde (`TabBar.module.css`; gerekçe ve ölçüm orada).
             globals.css'teki eski `.tab-bar` kuralları sınıf kalkınca
             ölmüştü, birleştirme incelemesinde silindi; yatay telefondaki
             sıkı dolgu modüle taşındı. */
          "chrome fixed inset-x-0 bottom-0 z-30 flex justify-between border-t pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden",
          tabs.bar,
          SAFE_X_12,
        )}
        aria-label={labels.bottomNav}
        data-tab-bar
      >
        {bottomItems.map((item) => {
          const active = item.key === activeBottomKey;
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={L(item.href)}
              /* ÖN YÜKLEME NİYETLE (24 Eylül, ölçüldü). Düz `prefetch` her sayfa
                 açılışında bütün sekmelerin TAM sunucu çizimini istiyordu:
                 masaüstünde beş, telefonda dört sayfa — okuyucu hiçbirini
                 açmasa da her ziyarette sunucu, veritabanı ve sağlayıcı o
                 sayfaları da çiziyordu. Artık görünürken yalnızca hafif ön
                 yükleme, tam yükleme fare üstüne geldiğinde ya da dokunuş
                 başladığında (tıklamadan 100-300 ms önce) — geçiş yine anlık. */
              prefetchOnIntent
              aria-current={active ? "page" : undefined}
              /* Yerleşim, renk ve ağırlık `TabBar.module.css`te. Dokunma
                 alanı sekmenin tamamı: 56 piksel boy (≥ 44). */
              className={tabs.link}
            >
              {/* SEÇİLİ SEKME MARKA KAROSUNDA (19 Aralık 2026, telefon turu
                  3). İkonun arkasında `--mark-gradient`li hap (logonun mavi
                  degradesi, iki temada aynı) ve içinde dolu, beyaz ikon;
                  seçili olmayan sekme çizgi ağırlıkta, gövde renginde.
                  Eskiden seçili sekme açık mavi wash hap + mavi dolu ikondu;
                  koyu temada wash neredeyse görünmüyordu. */}
              <span className={tabs.tile} aria-hidden="true">
                <Icon weight={active ? "fill" : "regular"} size={22} className={tabs.icon} />
              </span>
              <span className={tabs.label}>{item.text}</span>
              {/* Menü sekmesinde okunmamış yenilik noktası (25 Ekim): mobilde
                  Yenilikler yalnız /menu'den açılıyor. Nokta bağlantıya
                  göre mutlak, ikon karosunun (`tabs.tile`) sağ üst köşesinde. */}
              {item.href === "/menu" && (
                <ChangelogBadge
                  latest={labels.changelog.latest}
                  label={labels.changelog.badgeLabel}
                  variant="dot"
                  className="left-[calc(50%+12px)] top-[6px]"
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
