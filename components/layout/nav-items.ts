import {
  Aperture,
  Bank,
  Bell,
  ChatsCircle,
  Briefcase,
  ChartBar,
  ChartBarHorizontal,
  ChartPieSlice,
  BookOpen,
  Buildings,
  CalendarBlank,
  ChartLine,
  ChartLineUp,
  DotsNine,
  EnvelopeSimple,
  Funnel,
  FunnelSimple,
  Gauge,
  Heart,
  House,
  ListDashes,
  Receipt,
  SquaresFour,
  TextAa,
  Newspaper,
  FileText,
  Invoice,
  Percent,
  Palette,
  PuzzlePiece,
  Scroll,
  Sparkle,
  TrendUp,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import { stripLocale } from "@/lib/i18n/routing";
import type { Dictionary } from "@/lib/i18n";

export type MoreGroup = "tools" | "daily" | "market" | "mine" | "learn";

/**
 * Gruplar KULLANICININ NİYETİNE göre (25 Ekim, sahibinin isteği: "çok daha
 * iyi, daha mantıklı ve görsel"). Eski altı grup ekranın TÜRÜNE göreydi
 * (Analiz Araçları, Portföy ve Maliyet, Piyasa Verisi, Öğren, Oku, Her
 * Gün) ve iki sütunun satır satır hizası için gruplar dengeleniyordu:
 * Olasılıklar "Piyasa Verisi"ne değil "Her Gün"e, Hisseyi Bil "Öğren"e
 * girmişti; "Her Gün" bandında üçüncü satır tek başına kalıyordu. Panel 736
 * piksel genişlik, ~860 piksel boydu ve 900 piksellik ekranda taşıyordu.
 *
 * İKİNCİ TUR (25 Ekim, sahibinin isteği: "daha kompakt; tekli Yenilikler
 * başka yere; sağ sol dengesiz uzamasın"). Sütunlar 4/5/3/3 satırdı ve
 * ipuçları iki satıra kırılıyordu. Şimdi dört sütun EŞİT DÖRT SATIR:
 * Ünlü Yatırımcılar "Piyasa"dan "Portföy ve Yatırım"a (eski adı "Portföy ve
 * Maliyet"), Yenilikler dipteki tek satırdan "Öğren ve Oku"ya; bütün
 * ipuçları tek satır. Risk Masası'nın kapılı satırı erişimi olana Portföy
 * sütununun beşincisi. Sınama `tests/nav-items.test.ts`.
 *
 * Beş niyet:
 * - "tools"  Araçlar — bir hisseyi sına, evreni süz, yan yana koy. Panelin
 *            ÜSTÜNDE üç büyük karo (11 Ekim kararı: Hisse Seçimi "mantıklı,
 *            güzel bir yere").
 * - "daily"  Her Gün — her gün yenilenen parçalar: poster, grafik,
 *            bulmaca, bülten.
 * - "market" Piyasa — veriye bakılan ekranlar: makro, takvim, olasılıklar,
 *            haberler. Şeritten taşan sekmeler buraya,
 *            grubun başına iner (yalnız büyütülmüş yazıda).
 * - "mine"   Portföy ve Yatırım — kendi hesabın, getiriden düşenler ve
 *            ünlü yatırımcıların portföyleri.
 * - "learn"  Öğren ve Oku — rehber, sözlük, topluluk, yenilikler.
 *
 * Geniş ekranda araçlar bandının altında dört sütun (MastheadNav); /menu
 * aynı sırayı ve başlıkları kullanır (`menuGroupOf`). Satır sırası grubun
 * içinde dizi sırası.
 */
export const MORE_GROUPS: readonly MoreGroup[] = ["tools", "daily", "market", "mine", "learn"];

/** Masthead şeridinde taşma önceliği — 1 en son taşar. */
type StripRank = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Phosphor, duotone ağırlık — `/dist/ssr` girişi context kullanmaz, o yüzden
 * Server Component'lerde de çalışır. `fill` daima currentColor.
 */
type NavItem = {
  href: string;
  label: (t: Dictionary) => string;
  icon: typeof Bell;
  /** Mobil alt çubukta görünsün mü — orada beş yer var. */
  inBottomBar: boolean;
  /**
   * Alt çubuğun kendi ikonu (19 Aralık 2026, telefon turu 3; sahibinin
   * sözü: "alttaki footerdaki logolar daha görsel, daha iyi olmalı").
   * Çubukta ikon 22 piksel ve seçiliyken marka karosunun içinde dolu
   * çiziliyor; menü ve masthead ikonları (`icon`) değişmesin diye ayrı
   * alan. Seçim: Piyasa eksenli çizgi grafik (ok değil: dolu ağırlıkta ok
   * tek başına bir yön imi gibi okunuyordu), Bilanço gelir tablosu
   * (`Invoice`: satırlı rapor), Mercek objektif (`Aperture`: adın kendisi),
   * Menü dokuz nokta (bütün bölümler; `ListDashes` bir liste satırına
   * benziyordu).
   */
  tabIcon?: typeof Bell;
  /** Alt çubukta kısaltılmış etiket kullanılır (Piyasalar → Piyasa). */
  shortLabel?: (t: Dictionary) => string;
  /**
   * Masaüstü şeridinde sekme. `label` verilirse şeritte o yazılır (Teknik'in
   * EN adı şeride sığmıyor); taşıp "Daha Fazla"ya indiğinde tam ad döner.
   */
  strip?: { rank: StripRank; label?: (t: Dictionary) => string };
  /**
   * Masaüstünde "Daha Fazla" panelinin sabit satırı ve grubu. Panel 28
   * Eylül'den beri sütunlu (tek sütunda on satır 900 piksellik bir liste
   * oluyordu); 25 Ekim'den beri araçlar bandı ve dört niyet sütunu
   * (MORE_GROUPS).
   */
  more?: MoreGroup;
  /** Paneldeki ikinci satır — /menu ile aynı sözlük anahtarı. */
  hint?: (t: Dictionary) => string;
  /**
   * Şerit sekmesinin telefondaki /menu grubu. Telefonda şerit yok; sekme
   * anlamca ait olduğu grupta durur (Piyasalar → Piyasa, Teknik → Araçlar).
   */
  menu?: MoreGroup;
  /**
   * Kişiye özel ekran (25 Ekim, Risk Masası): öğe yalnız erişimi olana
   * basılır. Kabuk ve /menu bu alanı `gatedVisible` ile süzer; erişimi
   * olmayan için bağlantı hiç yok (ekranın varlığı sızmasın).
   */
  gate?: "risk";
};

/** Kapılı öğe görünür mü — erişim kümesi sunucuda okunur. */
export function gatedVisible(item: NavItem, access: { risk: boolean }): boolean {
  return item.gate ? access[item.gate] : true;
}

/** /menu'de satırın grubu: panel satırıysa paneldeki grup, sekmeyse `menu`. */
export function menuGroupOf(item: NavItem): MoreGroup | undefined {
  return item.more ?? item.menu;
}

/**
 * Mobil alt çubuk beş sekme: Bugün · Piyasa · Bilanço · Mercek · Menü.
 *
 * VERİ MODELİ ÇUBUĞUN KENDİSİ. Favoriler bir dönem burada `inBottomBar`
 * işaretliydi ve AppShell o yuvayı basarken sessizce Mercek'e çeviriyordu:
 * model bir şey, ekran başka bir şey söylüyordu. Yuvanın neden Mercek olduğu
 * AppShell'deki yorumda; işaret artık doğrudan Mercek'te.
 *
 * Takvim buradan çıkarıldı — bugünün takvimi ve haftaya bakış zaten Bugün
 * ekranının iki bölümü, sekmenin taşıdığı ek bilgi azdı. Yerine gelen Menü
 * sekmesi ürünün TAMAMINI açıyor: masthead'de duran her ekran, okuma
 * bölümleri, hesap ve yasal sayfalar. Mobilde artık ulaşılamayan ekran yok.
 *
 * Bugün de çıkarıldı: mobil başlıktaki logo her ekranda oraya götürüyor,
 * yani sekme ikinci bir kapıydı. Dört sekme 390px'de beşten rahat.
 *
 * Şirketler dizini mobilde sekme değil — 500+ satırlık listeyi kimse
 * kaydırmaz, üstteki aramadan ve Menü'den erişiliyor.
 */
/**
 * MASAÜSTÜ: TEK ŞERİT, YEDİ SEKME VE "DAHA FAZLA".
 *
 * Masthead sırası kullanıcının kararı: geniş resimden (Piyasalar) tekil
 * şirkete (Şirketler), oradan makro çerçeveye, bilançoya, teknik görüşe ve
 * takvim odaklı ekranlara. Bugün şeritte yok — logo zaten oraya götürüyor.
 *
 * Eski düzen üç ayrı mekanizmaydı: `inMasthead` sekmeleri, 1280 altında
 * gizlenen `wideOnly` Rehber ve geri kalanı toplayan bir "Menü" hapı. Hangi
 * ekranın nerede durduğu genişliğe ve oturuma göre değişiyordu; Teknik
 * Analiz de hiçbir genişlikte şeride sığmadığı için yalnızca o hapın
 * içindeydi ve okuyucu sayfayı hiç bulamıyordu.
 *
 * ŞİMDİ İKİ LİSTE VAR VE KESİŞMİYOR: `strip` sekmeleri ve `more` satırları.
 * Favoriler hesap panelinde (mobildeki karar), tema ve dil de orada; Menü
 * satırı mobil dizin olarak kalıyor. Kesişmezlik `tests/nav-items.test.ts`te
 * sınanıyor.
 *
 * TAŞMA ÖNCELİĞİ (`strip.rank`, 1 en son taşar): 1-3 mobil alt çubuğun üç
 * içerik yuvası, 4 Teknik (kullanıcının isteği), 5-7 kod içi kayıtların
 * "ikinci kapı" dediği ekranlar. Varsayılan yazı boyunda HİÇBİR masaüstü
 * genişliğinde taşma olmuyor; öncelik yalnızca büyütülmüş yazıda devreye
 * giriyor (usePriorityStrip).
 *
 * SIĞMA ÖLÇÜSÜ (25 Ekim, yeniden alındı) — üretim derlemesi, 16px kök;
 * şerit hücresinin genişliğinden sekmeler (aralıkları dahil) ve "Daha
 * Fazla" düşülünce kalan pay. Eski tablo "kullanıcı adı başlıkta yazılmadığı
 * için misafir ve oturumlu aynı" diyordu; bildirim zili (36 + 8 piksel)
 * yalnız oturumluya basılıyor ve 1280'de oturumlu TR'de Şirketler
 * "Daha Fazla"ya iniyordu (pay −37). Çözüm 1280–1439 bandında: arama
 * kutusu 212 piksel, kısayol kapağı gizli, ızgara aralığı 16 (globals.css →
 * "OTURUMLU 1280'DE ŞİRKETLER KAYBOLUYORDU").
 *
 *                       1024   1100   1279   1280   1366   1440   1536
 *     misafir    TR       75    147    315     60    144    118    114
 *     misafir    EN       82    153    322     70    154    128    124
 *     oturumlu   TR       31    103    271     16    100     74     70
 *     oturumlu   EN       38    109    278     26    110     84     80
 *
 * 1 Aralık 2026: bildirim zili 36 → 40 (masaüstü; başlıktaki arama ve
 * avatarla aynı boy) — oturumlu satırlar 4 piksel daralır (1280 TR 16 →
 * 12). Ölçümde (sahte veri, oturumlu 1280 TR) hiçbir sekme inmedi.
 *
 * Hiçbir hücrede sekme inmiyor. Pay `usePriorityStrip`in kullandığı ölçü:
 * kanca 25 Ekim'e kadar sekme aralığını (`gap`) saymıyordu; payı 32
 * pikselden az eksi olan şerit son sekmeyi kırpılan ikinci satıra atıp
 * panele de indirmiyordu (gerekçe kancada).
 *
 * 1280'deki düşüş bilinçli: arama orada 40'lık kareden 212'lik (1440'tan
 * itibaren 256'lık) alana açılıyor. Eski düzende 1024 EN'de 7 piksel kalıyor, oturumlu 1280/1536
 * EN'de sekmeler arama kutusunun ALTINA 58/70 piksel biniyordu ve sayfa
 * taşmadığı için hiçbir taşma taraması bunu görmüyordu.
 *
 * Büyütülmüş yazıda (20 ve 24px kök; 1024, 1280, 1440; TR ve EN) hiçbir
 * sekme araçlara binmiyor, gizlenen her sekme panelin ilk grubunda duruyor
 * ve sayfa yatay taşmıyor. 20px'te Şirketler ve Takvim (1280'de Makro da),
 * 24px'te bunlara ek olarak Makro ve Teknik panele iniyor.
 */
/* 21 Eylül: yeni sade headerda beş ana hedef var. Makro ve Takvim,
   açıklamalı Daha Fazla paneline taşındı; Teknik Analiz doğrudan kalır.
   Yukarıdaki yedi sekmeli ölçümler önceki düzenin karar kaydıdır. */
export const NAV_ITEMS: NavItem[] = [
  {
    /* ALT ÇUBUĞUN İLK SEKMESİ (1 Ocak 2027; sahibinin isteği: "Apple, Google
       gibi büyük şirketlerin tasarım kalıplarına uygun olsun"). iOS ve
       Material'da ana ekran sekme çubuğunun ilk öğesidir; bizde yalnız
       logodan dönülüyordu ve ana sayfada hiçbir sekme yanmıyordu. Eski itiraz
       "beş sekme 390px'de sıkışık"tı: etiket 14 → 13 ve kenar payı 4 → 2
       piksel, 360'ta sekme 67 × 56 piksel (ölçüm TabBar.module.css). */
    href: "/",
    label: (t) => t.nav.today,
    icon: Bell,
    inBottomBar: true,
    tabIcon: House,
  },
  {
    href: "/piyasalar",
    label: (t) => t.nav.markets,
    icon: TrendUp,
    inBottomBar: true,
    tabIcon: ChartLine,
    shortLabel: (t) => t.nav.marketsShort,
    strip: { rank: 1 },
    menu: "market",
    hint: (t) => t.menu.hintMarkets,
  },
  {
    /* PİYASALAR'IN HEMEN ARKASINDA (26 Eylül, sahibinin isteği). Bir dönem
       hiçbir genişlikte sığmıyordu ve yalnızca "Menü" hapının içindeydi;
       tek şeride inen düzen yer açtı ve Bilançolar ile Takvim arasına
       oturdu. Şimdi dizide ikinci: başlıkta, menüde ve alt bilgide
       Piyasalar'dan sonra geliyor. Sığma önceliği (`rank`) değişmedi —
       dar ekranda hangi sekmenin önce "Daha Fazla"ya ineceği ayrı bir karar.
       Şeritteki ad `nav.technical` — TR "Teknik Analiz", EN "Technicals";
       İngilizce tam ad ("Technical Analysis") 1024'te aralığı daraltıyordu. */
    href: "/teknik-analiz",
    label: (t) => t.technical.title,
    icon: ChartLineUp,
    inBottomBar: false,
    strip: { rank: 4, label: (t) => t.nav.technical },
    menu: "tools",
    hint: (t) => t.menu.hintTechnical,
  },
  {
    href: "/sirketler",
    label: (t) => t.nav.companies,
    icon: Buildings,
    inBottomBar: false,
    /* Taşma sırasında İLK iner (6): 500+ satırlık dizin bir başvuru
       ekranı ve aramadan da açılıyor; Temalar (5) her gün bakılan ekran. */
    strip: { rank: 6 },
    menu: "market",
    hint: (t) => t.menu.hintCompanies,
  },
  {
    /* PORTFÖY "DAHA FAZLA"DA, "Portföy ve Maliyet"in başında (4 Ekim, sahibinin
       isteği: "yalnız profil kısmında görünmesin"). Favoriler'in hesap
       panelinde kalma gerekçesi (misafire duvar gösteren sekme) burada da
       geçerli, ama portföy teknik planla birlikte her gün bakılan bir ekran
       oldu ve okuyucu onu hesap menüsünde aramıyordu. Misafir tıklarsa
       giriş sayfası `devam=/portfoy` ile geri getiriyor. Hesap panelindeki
       satır da duruyor. */
    href: "/portfoy",
    label: (t) => t.lira.portfolio.title,
    icon: Briefcase,
    inBottomBar: false,
    more: "mine",
    hint: (t) => t.menu.hintPortfolio,
  },
  {
    href: "/makro",
    label: (t) => t.nav.macro,
    icon: Percent,
    inBottomBar: false,
    more: "market",
    hint: (t) => t.menu.hintMacro,
  },
  {
    href: "/bilancolar",
    label: (t) => t.nav.earnings,
    icon: FileText,
    inBottomBar: true,
    tabIcon: Invoice,
    shortLabel: (t) => t.nav.earningsShort,
    strip: { rank: 2 },
    menu: "market",
    hint: (t) => t.menu.hintEarnings,
  },
  {
    href: "/takvim",
    label: (t) => t.nav.calendar,
    icon: CalendarBlank,
    inBottomBar: false,
    more: "market",
    hint: (t) => t.menu.hintCalendar,
  },
  {
    /* HER GENİŞLİKTE ŞERİTTE. Bir süre `wideOnly` idi ve 1280px altındaki
       ekranlarda — yani tipik dizüstünde — sitenin kendi yazdığı tek içerik
       türü gezinmede hiç görünmüyordu; oysa yanındaki sekmelerin hepsi
       sağlayıcıdan gelen veriyi gösteriyor. */
    href: "/mercek",
    label: (t) => t.nav.stories,
    icon: Scroll,
    inBottomBar: true,
    tabIcon: Aperture,
    strip: { rank: 3 },
    menu: "learn",
    hint: (t) => t.menu.hintStories,
  },
  {
    /* ŞERİTTE, MERCEK'İN ARDINDA (28 Eylül, sahibinin isteği). Bir gün
       "Daha Fazla"daydı; ana sayfaya tema bandı gelince her gün bakılan bir
       ekran oldu. Şeritte kısa ad ("Temalar"), taşıp panele inerse tam ad.
       Sığma ölçüsü aşağıda, nav-items başındaki tablonun altında. */
    href: "/temalar",
    label: (t) => t.themes.eyebrow,
    icon: SquaresFour,
    inBottomBar: false,
    strip: { rank: 5, label: (t) => t.nav.themes },
    menu: "market",
    hint: (t) => t.menu.hintThemes,
  },
  {
    /* OLASILIKLAR (25 Ekim) — "Piyasa"da, Takvim'in ardında: Fed kararı
       ve seçim için piyasanın fiyatladığı olasılık bir piyasa verisi. İlk
       gün "Her Gün" bandına konmuştu; yalnız iki sütunun satır hizası
       öyle istiyordu (gerekçe MORE_GROUPS, 25 Ekim yeniden kuruluş). */
    href: "/olasiliklar",
    label: (t) => t.probabilities.title,
    icon: ChartPieSlice,
    inBottomBar: false,
    more: "market",
    hint: (t) => t.probabilities.menuHint,
  },
  {
    /* 11 Ekim: Daha Fazla'nın üst bandında, ilk kart ("tools", gerekçe
       MORE_GROUPS'ta). 3 Ekim'den beri "Veri ve Araçlar"ın altıncı
       satırıydı. Şeritte değil: şerit ölçüsü (yukarıda) 1280'de 58 piksel
       bırakıyor, sekme sığmıyor. */
    href: "/hisse-secimi",
    label: (t) => t.screening.title,
    icon: Funnel,
    inBottomBar: false,
    more: "tools",
    hint: (t) => t.menu.hintScreening,
  },
  {
    /* HİSSE TARAYICI (15 Ekim) — araçlar bandında Hisse Seçimi'nin yanı:
       biri tek hisseyi kurallarla sınıyor, öteki evreni ölçülerle süzüyor. */
    href: "/tarama",
    label: (t) => t.screener.title,
    icon: FunnelSimple,
    inBottomBar: false,
    more: "tools",
    hint: (t) => t.menu.hintScreener,
  },
  {
    href: "/karsilastir",
    label: (t) => t.compare.title,
    icon: ChartBar,
    inBottomBar: false,
    more: "tools",
    hint: (t) => t.menu.hintCompare,
  },
  {
    /* DAHA FAZLA'DA. Bir dönem yalnızca 1280 üstünde sekmeydi: aynı ekran
       dizüstünde menüde, masaüstünde şeritte duruyordu. Durağan bir
       müfredat, her gün değişmiyor ve ana sayfadan da açılıyor. */
    href: "/rehber",
    label: (t) => t.nav.guide,
    icon: BookOpen,
    inBottomBar: false,
    more: "learn",
    hint: (t) => t.menu.hintGuide,
  },
  {
    href: "/sozluk",
    label: (t) => t.glossary.title,
    icon: TextAa,
    inBottomBar: false,
    more: "learn",
    hint: (t) => t.menu.hintGlossary,
  },
  {
    /* ARACI KURUM KARŞILAŞTIRMASI (24 Ekim) — "Portföy ve Yatırım"da,
       Portföy'ün ardında: komisyon da vergi gibi getiriden düşen bir maliyet. */
    href: "/araci-kurumlar",
    /* Panelde kısa ad (25 Ekim): sayfa başlığı sütunda iki satıra kırılıyordu. */
    label: (t) => t.nav.brokers,
    icon: Bank,
    inBottomBar: false,
    more: "mine",
    hint: (t) => t.brokers.menuHint,
  },
  {
    href: "/vergi",
    /* MENÜDE ARACIN ADI (28 Eylül). "Yurt Dışı Hisse Vergisi" bir konu
       başlığı gibi okunuyordu ve aynı ad rehber yazısında da var; bu satır
       bir hesaplayıcıya açılıyor. Sayfanın kendi başlığı değişmedi. */
    label: (t) => t.nav.taxTool,
    icon: Receipt,
    inBottomBar: false,
    more: "mine",
    hint: (t) => t.menu.hintTax,
  },
  {
    /* 25 Ekim (ikinci tur): "Portföy ve Yatırım"da, Vergi'nin ardında —
       ünlü yatırımcının portföyü okurun kendi portföyüyle aynı soruya
       bakıyor ve dört sütun eşit dört satır oldu (gerekçe MORE_GROUPS).
       29 Eylül: panelde Karşılaştır'ın ÜSTÜNDE (sahibinin isteği). 28 Eylül:
       ünlü yatırımcılar "Daha Fazla"da, temaların yanında. Şerit
       ölçüsü (yukarıda) beş sekmeye göre alındı ve boşluk yok; ekran çeyrekte
       bir değişen bir başvuru ekranı, günlük değil. */
    href: "/yatirimcilar",
    label: (t) => t.investors.eyebrow,
    icon: UsersThree,
    inBottomBar: false,
    more: "mine",
    hint: (t) => t.menu.hintInvestors,
  },
  {
    /* RİSK MASASI (25 Ekim) — KAPILI. Varsayılan kapalı; yönetici ve
       yöneticinin Üyeler ekranından erişim açtığı hesaplar görür
       (lib/risk/store.ts). ARAÇLAR BANDINDA DÖRDÜNCÜ KARO (25 Ekim,
       sahibinin isteği): Portföy sütununun beşinci satırıydı, sütun
       ötekilerden uzun kalıyordu. Erişimi olanda bant dört karo, olmayanda
       eski üç karo; sütunlar her iki durumda eşit dört satır. */
    href: "/risk-masasi",
    label: (t) => t.riskDesk.nav.label,
    icon: Gauge,
    inBottomBar: false,
    more: "tools",
    hint: (t) => t.riskDesk.nav.hint,
    gate: "risk",
  },
  {
    /* TOPLULUK (15 Ekim) — "Öğren ve Oku"da: üyelerin yazdığı, moderasyondan
       geçmiş yazılar. Şeritte değil; akış dolup her gün bakılan bir ekran
       olursa sıra yeniden tartılır (Temalar'ın izlediği yol). */
    href: "/topluluk",
    label: (t) => t.community.feed.title,
    icon: ChatsCircle,
    inBottomBar: false,
    more: "learn",
    hint: (t) => t.menu.hintCommunity,
  },
  {
    /* Haberler "Piyasa"da (25 Ekim): okuyucu habere piyasada ne olduğunu
       anlamak için bakıyor, okuma listesi olarak değil. */
    href: "/haberler",
    label: (t) => t.nav.news,
    icon: Newspaper,
    inBottomBar: false,
    more: "market",
    hint: (t) => t.menu.hintNews,
  },
  {
    /* GÜNÜN POSTERİ ve GÜNÜN GRAFİĞİ (24 Ekim) — "Her Gün"ün başında:
       ikisi de her seansın sonunda yenilenen tek parça. */
    href: "/seans-silueti",
    label: (t) => t.daySignature.poster.title,
    icon: Palette,
    inBottomBar: false,
    more: "daily",
    hint: (t) => t.daySignature.archive.menuHint,
  },
  {
    href: "/gunun-grafigi",
    label: (t) => t.dailyChart.title,
    icon: ChartBarHorizontal,
    inBottomBar: false,
    more: "daily",
    hint: (t) => t.dailyChart.menuHint,
  },
  {
    /* HİSSEYİ BİL (24 Ekim) — "Her Gün"de (25 Ekim; önce "Öğren"deydi):
       her gün TR gece yarısı yeni bir hisse; okuyucu ona günlük bir parça
       olarak dönüyor. Panelde yanında bugünün bulmaca numarası. */
    href: "/bulmaca",
    label: (t) => t.stockPuzzle.title,
    icon: PuzzlePiece,
    inBottomBar: false,
    more: "daily",
    hint: (t) => t.stockPuzzle.menuHint,
  },
  {
    /* Masaüstünde yalnızca alt bilgide duruyordu. "Her Gün"de (25 Ekim):
       bülten her seansın sabahı ve akşamı yazılıyor. */
    href: "/bulten",
    label: (t) => t.footer.briefArchive,
    icon: EnvelopeSimple,
    inBottomBar: false,
    more: "daily",
    hint: (t) => t.menu.hintBrief,
  },
  {
    /* ŞERİTTE DEĞİL, HESAP PANELİNDE — mobildeki karar. Misafir için sayfa
       doğrudan /giris'e atıyor; şeritte duran bir sekme o okuyucuya içerik
       değil bir duvar gösteriyordu. */
    href: "/favoriler",
    label: (t) => t.nav.watchlist,
    icon: Heart,
    inBottomBar: false,
    hint: (t) => t.menu.hintWatchlist,
  },
  {
    /* YENİLİKLER — "Öğren ve Oku"nun DÖRDÜNCÜ SATIRI (25 Ekim, ikinci tur;
       sahibinin isteği: "alttaki tekli Yenilikler kısmı başka yere
       taşınsın"). Panelin dibinde tam genişlik tek satır sağ ile solu
       dengesiz uzatıyordu; "Yeni" hapı artık satırın içinde, /menu'de de
       aynı grupta. Eski kayıt:
       YENİLİKLER (25 Ekim) — ŞERİTTE DE PANEL GRUPLARINDA DA DEĞİL.
       Sitenin kendisi hakkında bir sayfa, bir ekran grubu değil; panelin EN DİBİNDE, hairline altında tam genişlikte tek
       satır (MastheadNav), /menu'de de en altta "Site" bölümünde. Okurun
       görmediği giriş varsa "Daha Fazla" ve Menü sekmesinde nokta,
       satırda "Yeni" hapı (components/changelog/ChangelogBadge.tsx). */
    href: "/yenilikler",
    label: (t) => t.changelog.title,
    icon: Sparkle,
    inBottomBar: false,
    more: "learn",
    hint: (t) => t.changelog.menuHint,
  },
  {
    href: "/menu",
    label: (t) => t.nav.menu,
    icon: ListDashes,
    inBottomBar: true,
    tabIcon: DotsNine,
  },
];

/**
 * Aktif sekme — KARŞILAŞTIRMA DİLDEN ARINDIRILMIŞ yolla yapılır.
 *
 * `usePathname()` tarayıcının adresini veriyor, yani `/en/piyasalar`. Gezinme
 * hedefleri ise dilsiz yazılıyor (`/piyasalar`). İkisi ham hâlde
 * karşılaştırılınca İngilizce tarafta HİÇBİR sekme aktif görünmüyordu —
 * `startsWith` yalnızca "/" ile eşleşiyor ve vurgu "Menü"ye düşüyordu.
 *
 * Şerit, "Daha Fazla" paneli ve mobil alt çubuk ÜÇÜ DE buradan okur. Eski
 * "Menü" açılır listesi bir dönem kendi `startsWith` kopyasını taşıdı ve "/"
 * hedefli "Bugün"ü her sayfada aktif saydı: düğme hiç sönmüyor, "Bugün" her
 * sayfada `aria-current="page"` taşıyordu (ölçüldü, 1024–1920).
 */
/**
 * Kendi sekmesi olmayan ekranların ait olduğu sekme (28 Eylül). Hisse
 * sayfası Şirketler dizininin detayı; masaüstünde orada hiçbir sekme
 * yanmıyordu ve okuyucu şeride göre "hiçbir yerde" oluyordu.
 */
const ACTIVE_ALIASES: Record<string, readonly string[]> = {
  "/sirketler": ["/hisse"],
};

/**
 * KESİM SINIRINDA EŞLEŞME (29 Kasım). Düz `startsWith` "/hisse" takma adını
 * "/hisse-secimi"ye de uyduruyordu: Hisse Seçimi açıkken şeritte Şirketler
 * VE "Daha Fazla" aynı anda işaretliydi (iki konum çizgisi, sahte veride
 * 1440 ekran görüntüsünde görüldü). Önek ancak yolun tamamıysa ya da
 * ardından "/" geliyorsa sayılır.
 */
function underPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function isActive(pathname: string, href: string): boolean {
  const path = stripLocale(pathname);
  if (href === "/") return path === "/";
  return underPrefix(path, href) || (ACTIVE_ALIASES[href] ?? []).some((alias) => underPrefix(path, alias));
}
