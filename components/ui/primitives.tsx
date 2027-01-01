import { SectionTitle } from "@/components/brand/SectionArt";
import type { Section } from "@/components/brand/section-art";
import { Clock, MoonStars, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { logoSrc } from "@/lib/logos";
import { InkCanvas } from "@/components/ink/InkCanvas";
import type { InkSceneName } from "@/lib/ink/scenes";
import { LogoImage } from "./LogoImage";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { TabUnderline } from "./TabUnderline";
import { ScrollEdges } from "./ScrollEdges";
import { cn, shownDirection, directionWash, formatPercent, NO_VALUE } from "@/lib/utils";
import { displayZone, zoneDateKey, zoneTag } from "@/lib/session-clock";
import type { Locale } from "@/lib/i18n/config";

/* --------------------------------------------------------------------------
   Yüzey

   Gölge yok: kartlar zeminden saydamlık + tek hairline ile ayrılır. Panel
   içindeki satırlar da aynı hairline'ı üstlerinde taşır, kendi kutuları yok.
   -------------------------------------------------------------------------- */

export function Panel({
  className,
  children,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section className={cn("panel overflow-hidden", className)} {...props}>
      {children}
    </section>
  );
}

/**
 * Panel başlığı — sağda isteğe bağlı accent bağlantı.
 * Süs işareti yok; başlığı başlık yapan ağırlığı, kutusu değil.
 *
 * BAŞLIK PANELİN İŞİNE BAĞLI. Ana sayfada on bir panel vardı ve on biri de
 * aynı başlığı taşıyordu: 14 piksel kalın degrade mürekkep, sağında "Tümünü
 * Gör". Sayfa bu yüzden tek bir kutunun tekrarı gibi okunuyordu — göz
 * nereye bakacağını içerikten değil, sırayla ilerleyerek buluyordu.
 *
 * İki ton var ve ayrım rol ayrımı:
 *
 *   `title` — OKUNACAK ya da TARANACAK panel. Bir manşet, bir liste, bir
 *   kayıt. Başlık metnin parçası, o yüzden metin ağırlığında.
 *
 *   `plate` — BAKILACAK panel. Yan kolondaki gösterge tablosu: dünya
 *   piyasaları, tahvil, makro, takvim. Oradaki başlık okunacak bir şey
 *   değil, bir ETİKET — sayının ne olduğunu söylüyor ve kenara çekiliyor.
 *   Aynı `.plate` künyesi zaten blok etiketlerinde ve veri damgalarında
 *   kullanılıyor, yani yeni bir dil değil.
 */
export function PanelHeader({
  title,
  action,
  meta,
  tone = "title",
  className,
}: {
  title: string;
  /** Sağdaki bağlantı ya da filtre grubu. */
  action?: React.ReactNode;
  /** Başlığın sağındaki sessiz bilgi — "04:00 — 20:00 ET" gibi. Düğüm de
      alır: dar ekranda görünen ek parça gibi duyarlı künyeler için
      (örnek sirketler tablosunun telefon sıralama künyesi). */
  meta?: React.ReactNode;
  tone?: "title" | "plate";
  className?: string;
}) {
  return (
    /* SIĞMAYINCA SATIR ATLAR, KESMEZ.
       Başlık bir süre `truncate` taşıyordu ve üç öğeli bir başlıkta (başlık +
       künye + bağlantı) dar kaba girildiğinde sonuç şuydu: başlık
       "ABD TAHVİL FAİZ…" diye kesiliyor, künye "FRED ·" / "20.08.2026" diye
       ikiye bölünüyor, bağlantı "Tümünü" / "Gör" oluyordu. Ölçüldü: 360
       piksellik ekranda panel 324 piksel, içerik 357 istiyor.

       Kesmek yanlış çözümdü — başlığın adı bilgidir. Doğrusu satırın
       kırılmasına İZİN VERMEK ama kırılmayı kelime ortasından değil ÖĞE
       arasından yaptırmak: künye ve bağlantı tek grup hâlinde ikinci satıra
       iniyor, ikisi de kendi içinde bölünmüyor. Sığdığında hiçbir şey
       değişmiyor. */
    <div
      className={cn(
        /* Yatay pay TOKEN'DAN (1 Aralık 2026): `px-4 sm:px-5` ile aynı değer
           (16 / 20; kenar 1 ile metin 17 / 21'de), ama kutusuz bölümler ve
           kapaklar artık aynı hattı `--panel-inset`ten okuyor. */
        "flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-[calc(var(--panel-inset)-1px)]",
        /* Plaka başlık daha kısa: küçük bir etiketin çevresinde 16 piksel
           dolgu, kutuyu başlığın kendisinden büyük gösteriyor. Etiket 9
           Ekim'den beri 14 piksel (`text-read`) — 11'de okunmuyordu. */
        /* Tek satırlı panelin başlığı 44 px altına inmez. Meta ve
           aksiyonlar beraber sığmıyorsa önce grup, sonra içi kırılır. */
        "min-h-11 py-3",
        className,
      )}
    >
      {tone === "plate" ? (
        <h2 className="plate text-read">{title}</h2>
      ) : (
        /* 14 → 16 (9 Ekim, sahibinin isteği: "bazı başlıklar küçülmüş").
           Panel başlığı gövdeyle aynı puntodaydı ve ancak kalınlıkla
           ayrılıyordu; tablo satırlarının (13) bir piksel üstünde bir satır
           gibi okunuyordu.
           16 hâlâ sıkı degradenin sınırında (globals.css).
           DEGRADE KALDI (14 Kasım 2026). Görsel turda panel başlığını düz
           mürekkebe çevirmek denendi ve aynı gün geri alındı: 24 Eylül'de
           sahibi "başlıkların hepsi mavi degrade tonumuzda olsun" demişti
           ve tur yerleşik kararı geri almaz (`gorsel-tur` § 2). */
        /* 700 → 600 (19 Aralık 2026, mobil tur — kabuk; sahibinin sözü:
           "bazı kalın detayları iyileştirelim"). Ağırlık disiplini: kart ve
           bölüm başlığı 600, 700 yalnız ekranın tek kahraman sayısında.
           Bir ekranda 6–9 panel başlığı 700'de art arda kalın satır
           kümesi kuruyordu; başlığı degrade ve 17 piksel zaten ayırıyor. */
        <h2 className="display-ink display-ink-tight w-fit min-w-0 text-balance wrap-anywhere text-lead font-semibold tracking-[var(--track-title)]">
          {title}
        </h2>
      )}
      {/* BAĞLANTILI GRUP İNİNCE SAĞDA (30 Eylül). İkinci satıra düştüğünde
          sola yaslanıyordu: "14 şirketin 5 tanesi Tümünü Gör" başlığın
          altında solda, öteki panellerin "Tümünü Gör"ü sağ kenarda — aynı
          bağlantı iki yerde. Yalnızca KÜNYE taşıyan grup solda kalıyor:
          orada künye başlığın alt satırı gibi okunuyor ve sağa itilince
          ("30 Eylül Çarşamba · ~23:00 TR" Beklenen Hareket'te) başlıktan
          kopuk duruyordu. `ml-auto` tek satırda hiçbir şeyi değiştirmiyor. */}
      {(meta || action) && (
        <div className={cn("flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-1", action && "ml-auto justify-end")}>
          {meta && (
            <span className="min-w-0 text-pretty wrap-anywhere text-xs text-muted">{meta}</span>
          )}
          {action}
        </div>
      )}
    </div>
  );
}

/** Panel başlığındaki "Tümü →" tipi sessiz bağlantı. */
export function PanelLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      data-motion-action
      className={cn(
        /* -my-2 py-2: metnin kendisi 16px yüksekliğinde bir dokunma hedefi
           bırakıyordu. Dolgu tıklama alanını 32px'e çıkarır, negatif margin
           de satır yüksekliğini olduğu gibi bırakır — düzen kaymaz.

           32 PİKSEL SİTENİN KENDİ STANDARDININ ALTINDAYDI. Bu bağlantı on
           yediden fazla yerde kullanılıyor ve çoğunda bir panel başlığının
           sağ ucunda, yani parmağın en zor nişan aldığı yerde duruyor.
           `.tap-44` telefonda hedefi 44'e çıkarıyor; görünür ölçü ve düzen
           aynı kalıyor. Negatif margin'i büyütmek de aynı sayıyı verirdi ama
           hedefi başlığın kendi satırının üstüne taşırırdı.

           13/400 → 14/500 (1 Ocak 2027): başlığın karşısındaki eylem, panelin
           künyesiyle aynı punto ve ağırlıktaydı; bağlantı olduğu yalnız
           renginden okunuyordu. */
        "tap-44 -my-2 inline-flex min-h-8 items-center whitespace-nowrap py-2 text-small font-medium text-primary transition-colors hover:text-primary-hover",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/**
 * Sayfa başlığı — 34px/700, altında 14px açıklama.
 * Serif display rolü kaldırıldı: tek aile, ayrım ağırlıkla kuruluyor.
 *
 * ÜST KÜNYE YOK (9 Ekim 2026). Başlığın üstünde küçük bir künye satırı
 * duruyordu ("ABD Piyasası", "Kavramlar", "Mercek Altında"); aynı gün
 * 12'den 14 piksele büyütüldü ve sahibi bu kez satırın kendisini istemedi:
 * "hem okunmuyor hem kötü görünüyor". Künye başlığı tekrar ediyordu —
 * ekranın adı zaten başlıkta ve menüde. `eyebrow` prop'u bu yüzden yok;
 * aynı gün bölüm başlıklarının üstündeki `Kicker` ("Günün Özeti", "Son
 * Yazı") da kaldırıldı. Başlığa ait gerçek bir bilgi (tarih, kurum, kategori)
 * varsa başlığın ALTINA, açıklamanın yanına iner.
 */
export function PageHeader({
  section,
  title,
  subtitle,
  share,
  action,
  strip,
  className,
  embedded = false,
}: {
  section?: Section;
  title: string;
  subtitle?: React.ReactNode;
  /** Paylaşım başlık satırının sağında durur. */
  share?: React.ReactNode;
  action?: React.ReactNode;
  /**
   * Künye şeridi — başlık kartının İÇİNDE, saç teliyle ayrılmış son satır
   * (31 Ekim). Şirket sayfalarında logo + sembol + ad kartın altında,
   * sayfa zemininde ayrı bir satırdı ve "dışta kalmış" görünüyordu
   * (sahibinin itirazı, /bilancolar/SHAZ). Kimlik başlığa ait bilgi;
   * yeri başlığın kartı (CLAUDE.md "Ekran Düzeni" 2).
   */
  strip?: React.ReactNode;
  className?: string;
  embedded?: boolean;
}) {
  return (
    <header
      className={cn("page-heading page-masthead flex flex-wrap items-start justify-between gap-4", className)}
      data-embedded={embedded}
    >
      <div className={cn("min-w-0 page-heading-copy", share && "flex-1")}>
        <div className={share ? "page-title-row" : undefined}>
          <SectionTitle section={section}>
            <h1 className="display-ink w-fit text-heading font-bold tracking-[var(--track-display)] sm:text-display">
              {title}
            </h1>
          </SectionTitle>
          {share && <div className="page-title-actions">{share}</div>}
        </div>
        {subtitle && (
          <p className="mt-[7px] max-w-3xl text-sm leading-relaxed text-body">
            {subtitle}
          </p>
        )}
      </div>
      {action}
      {strip && <div className="page-masthead-strip">{strip}</div>}
    </header>
  );
}

/**
 * BOŞ HÜCRE — görünen `NO_VALUE`, ekran okuyucuya bir kelime.
 *
 * Yarım çizgi (lib/utils.ts → `NO_VALUE`) yalnızca görsel bir işaret:
 * ekran okuyucu onu ya hiç okumuyor ya "yarım çizgi" diye okuyor ve
 * tablonun ortasındaki boş hücre "eksi" gibi duyuluyordu. İşaret
 * `aria-hidden`, yanındaki gizli metin (`label`, ör. `t.common.noData`)
 * okunuyor. `aria-label` kullanılmıyor: rolü olmayan bir `span` üzerinde
 * ARIA onu tanımıyor, bazı okuyucular yok sayıyor.
 *
 * Yalnızca JSX hücresinde. Biçimlendiriciler (`formatPrice` vb.) dize
 * döndürdüğü için `NO_VALUE`i düz basar; bir tablonun boş hücresi bu
 * bileşene sarılır. Bir grubun TAMAMI boşsa işaret değil cümle basılır.
 */
export function EmptyValue({ label, className }: { label: string; className?: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true">{NO_VALUE}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * Yüzde okuması — sayı büyük, işaret küçük ve DOĞRU TARAFTA.
 *
 * İŞARETİN YERİ DİLE BAĞLI: Türkçede sayıdan önce (%4,19), İngilizcede sonra
 * (4.19%). Bu iki yerde elden yazılıyordu ve biri yanlıştı — /piyasalar
 * tahvil şeridi işareti koşulsuz SONA koyuyor, yani Türkçe ekranda "4,19 %"
 * basıyordu; ana sayfadaki aynı sayı "%4,19" diyordu. Aynı panel, iki imla.
 *
 * `formatPercentPlain` işareti zaten doğru yere koyuyor ama tek bir dizge
 * döndürüyor; buradaki iki yer işareti sayıdan küçük ve soluk basmak
 * istiyor, o yüzden ayrı düğümler gerekiyor. Kural artık tek yerde.
 */
export function PercentReading({
  value,
  locale,
  className,
  signClassName,
}: {
  value: number | null | undefined;
  locale: Locale;
  className?: string;
  /** İşaretin puntosu/rengi — çağıran ölçüye göre veriyor. */
  signClassName?: string;
}) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className={className}>{NO_VALUE}</span>;
  }
  const number = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  const sign = <span className={signClassName}>%</span>;
  return (
    <span className={className}>
      {locale === "tr" ? (
        <>
          {sign}
          {number}
        </>
      ) : (
        <>
          {number}
          {sign}
        </>
      )}
    </span>
  );
}

/* --------------------------------------------------------------------------
   Değişim rozeti — yön rengi ve işareti tek yerden gelir.
   Renk tek başına anlam taşımaz: ▲/▼ işareti daima var.
   -------------------------------------------------------------------------- */

export function ChangePill({
  changePct,
  locale,
  size = "md",
  className,
}: {
  changePct: number | null | undefined;
  locale: Locale;
  /** `lg`: hapın kendisi kartın cevabıysa (kahraman fiyatın yanı, uç tema). */
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const label = Number.isFinite(changePct) ? formatPercent(changePct, locale) : NO_VALUE;
  // Görünen değer sıfıra yuvarlanınca renk ve ok da nötrleşir.
  const direction = shownDirection(changePct);

  return (
    <span
      className={cn(
        /* TEK ÖLÇÜ (10 Kasım, tutarlılık denetimi): değişim hapı ekranlarda
           600/700 ağırlık ve 6/8 dolguyla dört ayrı biçimdeydi.
           700 → 600 (19 Aralık 2026, mobil tur — kabuk): hap hemen hep
           kalın bir fiyatın yanında duruyor; ikisi birden 700 olunca satırda
           iki kalın öğe yarışıyordu. Yönü renk ve ok taşıyor. */
        "numeral inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold",
        directionWash(direction),
        size === "sm" ? "px-2 py-0.5 text-tiny" : size === "md" ? "px-2.5 py-0.5 text-small" : "px-3 py-1 text-lead leading-none",
        className,
      )}
    >
      {direction !== "flat" && (
        /* OK GLİFİ 12'NİN ALTINA İNMEZ (10 Kasım, telefon turu): 0,85em
           12 piksellik hapta 10,2 pikseldi (ölçüldü 390; /makro 9,6,
           haberler 9,36 aynı gün aynı tabana çekildi). */
        <span aria-hidden className="text-[max(0.85em,13px)] leading-none">
          {direction === "up" ? "▲" : "▼"}
        </span>
      )}
      {label}
    </span>
  );
}

/* --------------------------------------------------------------------------
   Bilanço zamanlama çipi

   GÜNÜN YERİ İKONLA, RENKLE DEĞİL (30 Ekim). Açılış öncesi `up` yeşili,
   kapanış sonrası mavi tint taşıyordu. Ana sayfada aynı sütunda "AL"
   görüş hapının yeşiliyle alt alta durunca "Açılış Öncesi" bir yükseliş
   yargısı gibi okunuyordu — yeşil bu sitede YÖN demek (CLAUDE.md "renk
   anlam taşır"). Çip artık nötr zeminde; taranabilirliği ikon taşıyor:
   gün doğumu (açılış öncesi), ay (kapanış sonrası), saat (seans içi).
   -------------------------------------------------------------------------- */

export type TimingTone = "pre" | "post" | "neutral";

const TIMING_ICON = { pre: SunHorizon, post: MoonStars, neutral: Clock } as const;

export function TimingChip({
  tone,
  children,
  size = "md",
  wide = false,
  className,
}: {
  tone: TimingTone;
  children: React.ReactNode;
  size?: "sm" | "md";
  /**
   * Sabit genişlik — çipler ALT ALTA dizildiğinde.
   *
   * Listelerde her satırın çipi kendi metnine göre genişliyordu ve satırın
   * sağ ucunda "Kapanış Sonrası" ile "Açılış Öncesi" farklı yerde bitiyordu:
   * sekiz satırlık bir listede sağ kenar tırtıklı bir merdiven çiziyordu.
   * Ölçü en uzun etikete göre (`Kapanış Sonrası`) ve metin ortalanıyor.
   * Yan yana duran çiplerde (kart üstü) İSTENMEZ — orada çip kendi metni
   * kadar yer kaplamalı.
   */
  wide?: boolean;
  className?: string;
}) {
  const TimingIcon = TIMING_ICON[tone];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-sunken font-semibold text-body ring-1 ring-line ring-inset",
        size === "sm" ? "px-2.5 py-[3px] text-nano" : "px-2.5 py-[3px] text-tiny",
        wide && "min-w-[7rem] justify-center",
        className,
      )}
    >
      <TimingIcon aria-hidden weight="bold" className="size-[1.15em] shrink-0 text-muted" />
      {children}
    </span>
  );
}

/* --------------------------------------------------------------------------
   Sekme şeridi — alt çizgili gezinme

   İKİ ŞERİT İKİ AYRI DİL KONUŞUYORDU. `EarningsTabs` ve `AdminTabs` aynı
   deseni çiziyor ama hiçbir ölçüsü tutmuyordu: yükseklik 44'e karşı 40
   (ikincisi dokunma eşiğinin altında), aralık 0.5'e karşı 1, aktif sekmenin
   işareti birinde MÜREKKEP RENGİ (accent) öbüründe AĞIRLIK (koyu + yarı
   kalın). Yani "hangi sekmedeyim" sorusunun cevabı iki ekranda iki farklı
   şeye bakılarak veriliyordu.

   Tek kural: aktif = accent kenar + accent mürekkep + kalın, pasif = gövde
   mürekkebi. Yükseklik her yerde 44.
   -------------------------------------------------------------------------- */

export function TabBar({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    /* Dar ekranda sekmeler kırılmak yerine kayar. KAP İLE İÇERİK AYRI
       ELEMAN: `min-w-max` ile `overflow-x-auto` aynı elemandaydı ve
       `min-w-max` kabın KENDİSİNİ içerik kadar genişletiyordu — kap hiçbir
       zaman içerikten dar olmadığı için kaydırma da hiç doğmuyordu. Taşma
       sayfaya çıkıyor, sayfa gövdesi yatay kaydırmaya kilitli olduğu için
       (globals.css) son sekmeler dar ekranda tamamen erişilemez kalıyordu.

       DIŞARIDAN GELEN `className` KABA GİDİYOR, listeye değil. Bir dönem
       `ul`e veriliyordu ve dört çağrı yerinin dördü de düzen boşluğu için
       negatif ÜST marj geçiyor (`-mt-1` / `-mt-2`). O marj listeyi kabın
       içerik kutusunun yukarısına çekiyor, kabın boyu da o kadar kısalıyordu;
       `overflow-x: auto` yazıldığında `overflow-y` de `auto` hesaplandığı için
       kap dikeyde KIRPIYOR ve yukarı taşan bant kaydırmayla geri
       getirilemiyor. Ölçüldü: `/bilancolar` 390 pikselde sekmenin kendisi 44
       piksel ama kabı 36 — üst 8 piksel erişilemez, yani aşağıdaki yorumun
       söz verdiği 44 piksellik dokunma hedefi fiilen 36'ya iniyordu (öteki
       iki bilanço sekmesinde 40). Marj artık kabın kendisine biniyor.

       ALT ÇİZGİ DE KAPTA. `ul`de dururken çizgi listeyle birlikte KAYIYORDU:
       sona kadar kaydırıldığında sağda kabın dolgusu kadar bir bant çizgisiz
       kalıyor, başa dönüldüğünde de aynı boşluk solda açılıyordu. */
    /* KESİLEN SEKME GÖRÜNÜR (14 Ekim). Çubuk gizliydi ("no-scrollbar") ve
       kenarda "devamı var" işareti yoktu: 360 piksellik telefonda dördüncü
       sekmenin varlığını hiçbir şey söylemiyordu (hafta/page.tsx ölçümü:
       dört sekme 360'ta 8 piksel taşıyor). `ScrollEdges` kesilen ucu
       solduruyor — CLAUDE.md "Kaydırma saklanmaz". */
    <nav aria-label={label} className={className}>
      <ScrollEdges className="no-scrollbar -mx-4 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-0.5">{children}</ul>
      </ScrollEdges>
    </nav>
  );
}

export function TabItem({
  href,
  active,
  children,
  underlineId,
  scroll,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  /** Verilirse aktif çizgi sekmeden sekmeye kayar (bkz. TabUnderline).
      Verilmezse eski davranış: statik `border-b-2`. */
  underlineId?: string;
  /** `false`: sekme aynı ekranın bir görünümü, sayfa başa atlamasın
      (FilterChip notu; ilk kullanan `/claude/[symbol]`, 25 Ekim). */
  scroll?: boolean;
}) {
  const kayan = underlineId !== undefined;
  return (
    <li>
      <Link
        href={href}
        scroll={scroll}
        aria-current={active ? "page" : undefined}
        className={cn(
          /* -mb-px: alt çizgi çubuğun hairline'ının üstüne otursun, altına
             inip 1px kalınlık farkı yaratmasın. */
          "-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3.5 text-base transition-colors sm:px-[18px]",
          kayan && "relative",
          active
            /* Seçili 700 → 600 (19 Aralık 2026): renk ve alt çizgi seçimi
               söylüyor; kalınlık sıçraması sekmeyi genişletiyordu. */
            ? cn("font-semibold text-primary", kayan ? "border-transparent" : "border-primary")
            : "border-transparent font-medium text-body hover:text-strong",
        )}
      >
        {children}
        {kayan && active && <TabUnderline layoutId={underlineId} />}
      </Link>
    </li>
  );
}

/* --------------------------------------------------------------------------
   Şirket logosu karosu

   TEK YERDE, ÇÜNKÜ ON İKİ YERDE FARKLIYDI. Doğru davranan bir karo vardı ama
   `StoryVisual.tsx`e özeldi ve dışa açılmamıştı; aynı karo on iki ayrı yerde
   elden yazılmıştı — 22/26/30/32/44/56 piksel, 6/7/9/11/13 piksel yarıçap,
   bir yerde tam yuvarlak. Aynı logo bir ekranda köşeli, öbüründe yuvarlak
   görünüyordu.

   DAHA KÖTÜSÜ ÇERÇEVE. CLAUDE.md'deki kural açık: "görselin etrafında
   çerçeve ve iç dolgu yok — kenarlık ve dolgu, resmi kutunun ortasında duran
   ayrı bir nesne gibi gösteriyor; görsel kutunun kendisi olmalı". Altı çağrı
   yeri bunu çiğniyordu (biri hem `border` hem `p-1` taşıyordu). Karo artık
   kuralı kendi taşıyor: `overflow-hidden` + kendi köşe yarıçapı, kenarlık
   yok.

   Logo yoksa sembolün ilk iki harfine düşer — o düşüş de her yerde ayrı
   yazılıyordu, artık karonun kendi içinde.
   -------------------------------------------------------------------------- */

const LOGO_TILE_SIZE = {
  xs: { box: "size-[22px] rounded-xs", px: 22 },
  sm: { box: "size-[26px] rounded-sm", px: 26 },
  md: { box: "size-8 rounded-md", px: 32 },
  lg: { box: "size-11 rounded-lg", px: 44 },
  xl: { box: "size-14 rounded-lg", px: 56 },
  /* Kimlikli sayfa başlığı (`DirectoryHeader` → `lead`): 56 px, 56 puntoluk
     başlık + künye bloğunun (≈90 px) yanında küçük kalıyordu (10 Ekim). */
  "2xl": { box: "size-[72px] rounded-xl", px: 72 },
} as const;

export type LogoTileSize = keyof typeof LOGO_TILE_SIZE;

export function LogoTile({
  symbol,
  logoUrl,
  size = "md",
  className,
  card,
}: {
  symbol: string;
  logoUrl?: string | null;
  size?: LogoTileSize;
  className?: string;
  /**
   * Şirket kartı (components/ui/CompanyCard.tsx): `true` sembolün kendi
   * kaydını, dize bir yüzeye özgü anahtarı (`cardKey`) açar. Karo yalnızca
   * `data-cc` özniteliğini taşıyor; kartın verisini sayfadaki
   * `CompanyCards` bırakıyor.
   */
  card?: boolean | string;
}) {
  const step = LOGO_TILE_SIZE[size];
  const cardAttr = card ? (typeof card === "string" ? card : symbol) : undefined;
  /* LOGO DEPODAYSA VERİTABANI SATIRINA BAĞLI DEĞİL.
     `logoUrl` çağrı yerlerine `symbols.logo_url`dan geliyor ve o satır
     yoksa null oluyordu: sembol tabloda değilse, günlük senkron onu henüz
     eklemediyse ya da sorgu düştüyse ekranda iki harf duruyordu — oysa
     `public/logos/MU.webp` deponun içinde, o anda servis edilebilir
     durumda. `logoSrc` zaten "önce depodan" diyor; eksik olan, çağrı
     yerinin bu kararı yalnızca bir veri tabanı satırı geldiğinde
     sorabilmesiydi. Artık son söz burada: harf yerine dosya. */
  const source = logoUrl ?? logoSrc(symbol, null);

  /* Harf karosu İKİ DURUMDA birden çiziliyor: logo hiç yokken ve adres
     varken görsel düşerken. İkincisini ancak tarayıcı bilebiliyor, o yüzden
     karo `LogoImage`e yedek olarak geçiyor — gerekçesi o dosyada. */
  /* UÇUŞ KAYNAĞI. Her logo karosu kendi sembolünü taşıyor; içinde karo olan
     her hisse bağlantısı böylece kendiliğinden kaynak oluyor ve logo yeni
     sayfanın başlığına uçuyor (components/motion/Morph). Anahtar sembol:
     MU'nun karosu yalnızca MU sayfasındaki hedefle eşleşir. */
  const morph = `logo:${symbol}`;
  const letters = (
    <span
      aria-hidden
      data-morph={morph}
      data-cc={cardAttr}
      className={cn(
        "logo-letters numeral flex shrink-0 items-center justify-center font-bold tracking-[var(--track-title)] text-primary-ink",
        step.box,
        /* HARF 12 PİKSEL (10 Kasım, telefon turu). Küçük karolarda
           `text-micro` (8) idi: globals.css bunu "metin olmayan işaret"
           sayıyordu ama logosu olmayan şirketi satırda TANITAN tek şey bu
           iki harf (ölçüldü 390: yatırımcı kartlarında "SP", "IE" 8
           piksel). İki kalın harf 12 pikselde ≈ 16 piksel, 22'lik karoya
           sığıyor; sıkı harf aralığı geniş çiftler ("WM") için. */
        size === "xs" || size === "sm" ? "text-tiny tracking-[var(--track-display)]" : "text-tiny",
        className,
      )}
    >
      {symbol.slice(0, 2)}
    </span>
  );

  if (!source) return letters;

  return (
    <LogoImage
      src={source}
      px={step.px}
      boxClass={cn(
        "block shrink-0 overflow-hidden bg-logo-plate",
        step.box,
        className,
      )}
      fallback={letters}
      morph={morph}
      card={cardAttr}
    />
  );
}

/* --------------------------------------------------------------------------
   Veri tazeliği damgası — her veri kartının altında görünür
   -------------------------------------------------------------------------- */

export type DataStampLabels = {
  sourceCache: string;
  sourceSeed: string;
  updatedAt: string;
  mayBeStale: string;
  /** "15 dk gecikmeli" — yayını gecikmeli sağlayıcılarda damgaya eklenir. */
  delayed: string;
  /** Melez paket karışıksa: "Az İşlem Görenler 15 Dk Gecikmeli". */
  partlyDelayed: string;
  /** Damga bugünden DEĞİLSE kullanılan biçim — tarihi de taşır. */
  updatedOn: string;
};

/* Sağlayıcı adları çevrilmez — marka. "önbellek" ve "takvim" ise sözlükten
   geliyor: sabit tabloda dururken İngilizce sitede de Türkçe basılıyorlardı. */
const PROVIDER_LABEL: Record<string, string> = {
  alpaca: "Alpaca · SIP",
  /* "IEX Real-Time Price" IEX'in gösterim koşulundaki atıf metni — fiyatın
     yanında, çevrilmeden (eski adres iextrading.com/api-exhibit-a 404 veriyor; 25 Ekim'den beri iexexchange.io). */
  "alpaca-live": "Alpaca · IEX Real-Time Price",
  "alpaca-mixed": "Alpaca · IEX Real-Time Price",
  finnhub: "Finnhub",
  fred: "FRED",
  sec: "SEC EDGAR",
  house: "House Clerk",
  ark: "ARK Invest",
};

/* GECİKME DAMGAYA YAZILIYOR. Damgadaki saat verinin YAŞI değil, bizim onu
   ÇEKTİĞİMİZ an. Konsolide tape ücretsiz katmanda 15 dakika geriden
   yayımlandığı için "güncellendi 12:00" satırı, 11:45'in fiyatını 12:00'nin
   fiyatı gibi gösteriyordu — projenin "eski veriyi güncelmiş gibi gösterme"
   kuralının küçük ama gerçek bir ihlali. Gecikme sağlayıcının bir özelliği,
   o yüzden tablo burada. */
const DELAYED_PROVIDERS = new Set(["alpaca"]);

/* KENAR PAYI ÇAĞIRANDA (29 Kasım 2026, Görsel Tur 9b; `--panel-inset`).
   Damga 53 yerde basılıyor, çoğu panelin İÇİNDE ve orada panelin payını
   alıyor; sayfanın dibinde panelin DIŞINDA duranlar telefonda sayfa
   oluğunda (390'da x=18) kalıyor, panellerin metin hattı ise 35. Ortak
   pay buraya konmadı (panel içindekilerde pay ikiye katlanırdı); sayfa
   düzeyindeki çağrılar `className="px-(--panel-inset)"` taşıyor
   (`GuideHint` ile aynı kalıp). Ölçüldü (sahte veri, 390): on altı sayfa
   düzeyi damga 18 → 35; liste raporda. Yeni bir sayfa düzeyi damga da
   aynı sınıfı alır. 1 Aralık 2026: `max-sm:` öneki kalktı — pay her
   genişlikte (masaüstünde 21; gerekçe globals.css → "PANEL İÇ PAYI"). */
/** Sessiz damganın telefonda söyleyecek sözü yok mu (kabını da gizlemek için). */
export function quietStamp({ source, stale }: { source: string; stale?: boolean }): boolean {
  return !stale && source !== "alpaca-live" && source !== "alpaca-mixed";
}

export function DataStamp({
  source,
  at,
  stale,
  locale,
  labels,
  note,
  quiet = false,
  className,
}: {
  source: string;
  at?: Date | string | null;
  stale?: boolean;
  locale: Locale;
  /** Sözlüğün `data` bloğu — çağıran sunucu bileşeni onu zaten okuyor. */
  labels: DataStampLabels;
  note?: string;
  /** Telefonda susan damga (ana sayfa) — gerekçe aşağıda, "TELEFONDA SESSİZ". */
  quiet?: boolean;
  className?: string;
}) {
  /* Damga saati OKUYUCUNUN BİRİNCİL SAATİYLE basılır — sunucu UTC'de koşsa
     da okuyucunun duvar saatiyle örtüşür. Türkçede İstanbul, İngilizcede
     New York (`displayZone`, CLAUDE.md "Saat kuralı: TR önce").

     EN BİR DÖNEM İSTANBUL YAZIYORDU (23 Eylül). Damga dilden bağımsız
     "Europe/Istanbul" basıyordu; /en/hisse/NVDA'da başlık damgası "Updated
     11:40" derken hemen altındaki 1G ekseni 04:40'ta (New York) bitiyor,
     teknik kart "08:45 NY" yazıyordu — aynı ekranda iki saat dilimi,
     hangisinin hangisi olduğunu söyleyen yok. İngilizcede saat artık New
     York ve sonuna eksenle aynı künye ekleniyor ("Updated 04:40 NY").
     Türkçe çıktı bayt bayt aynı: dilim zaten İstanbul'du, künye eklenmiyor
     (TR okuyucunun duvar saati künyesiz yazılıyor, sitenin geri kalanı gibi).

     24 SAAT, İKİ DİLDE DE. `en-US` varsayılanı 12 saatlik biçim veriyor ve
     aynı ekranda sitenin geri kalanıyla (lib/session-clock.ts, iki dilde de
     24 saat) iki farklı saat biçimi yan yana duruyordu. */
  const zone = displayZone(locale);
  const stamp = at ? (typeof at === "string" ? new Date(at) : at) : null;
  const valid = stamp !== null && Number.isFinite(stamp.getTime());
  const clock = valid
    ? new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(stamp)
    : null;
  const time = clock && locale !== "tr" ? `${clock} ${zoneTag(locale).primary}` : clock;

  /* GÜN DEĞİŞTİYSE TARİH DE YAZILIR.
     Damga yalnızca saat basıyordu ve dünden kalmış bir kayıt ekranda
     "22:47 Güncellendi" diye, bugünmüş gibi duruyordu — okuyucunun
     bildirdiği "başka bir tarihin verisi geliyor" şikâyetinin görünen
     yüzü tam olarak bu. Damganın doğru anı TAŞIMASI bir kez düzeltilmişti
     (gerekçesi `quotesFromCache` başında) ama biçim onu geri gizliyordu:
     doğru sayı yanlış okunuyordu.

     Karşılaştırma DAMGANIN BASILDIĞI DİLİMİN TAKVİM GÜNÜYLE yapılıyor
     (Türkçede İstanbul, İngilizcede New York), sunucunun yerel günüyle
     değil: sunucu UTC'de koşuyor ve UTC ile karşılaştırmak, gece yarısı ile
     03:00 arasındaki her damgayı "dün" ilan ederdi. Gün anahtarı
     `zoneDateKey` ("YYYY-MM-DD"), yani dize karşılaştırması gün
     karşılaştırmasıdır. */
  const stampDate =
    valid && zoneDateKey(stamp, zone) !== zoneDateKey(new Date(), zone)
      ? new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
          timeZone: zone,
          day: "numeric",
          month: "long",
        }).format(stamp)
      : null;

  const delayed = DELAYED_PROVIDERS.has(source);
  const sourceLabel =
    PROVIDER_LABEL[source] ??
    (source === "cache"
      ? labels.sourceCache
      : source === "seed"
        ? labels.sourceSeed
        : source);

  /* TELEFONDA SESSİZ (22 Aralık 2026, sahibinin sözü: "Mobilde buralar
     karmaşık, Alpaca 15 dk gecikmeli kısımları falan da göz yoruyor, daha
     az açıklama olmalı"). Ana sayfada aynı künye altı panelde yineleniyordu.
     `quiet` damga < 640'ta kaynak, saat ve gecikmeyi basmaz; bilgi sayfanın
     dibinde bir kez duruyor (`today.sourceNote`). İki şey SUSMAZ: bayat
     veri uyarısı (Veri dürüstlüğü) ve IEX fiyatının atfı ("IEX Real-Time
     Price", IEX'in gösterim koşulu: fiyatın yanında). İkisi de yoksa damga
     telefonda hiç yer tutmaz. */
  const live = source === "alpaca-live" || source === "alpaca-mixed";
  const hush = quiet ? "max-sm:hidden" : undefined;

  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-tiny text-muted",
        quiet && quietStamp({ source, stale }) && "max-sm:hidden",
        className,
      )}
    >
      {quiet && live && <span className="sm:hidden">IEX Real-Time Price</span>}
      {/* TELEFONDA KAYNAK ADI DÜŞER (1 Ocak 2027). 390'da "Alpaca · SIP · 31
          Aralık 23:59 Güncellendi · 15 Dakika Gecikmeli" iki satıra sarıyor,
          ikinci satır yetim bir noktayla başlıyordu. Okura gereken yaş ve
          gecikme; kaynak yalnız ikisi de varken susar, IEX atfı hiç susmaz. */}
      <span className={hush ?? (time && delayed && !live ? "max-sm:hidden" : undefined)}>{sourceLabel}</span>
      {/* AYRAÇ ÖĞESİNE BAĞLI (28 Kasım, Tur 5): nokta ayrı bir flex öğesiydi,
          360'ta satır "… Güncellendi ·" diye noktada bitip sıradaki öğe alt
          satıra iniyordu. Her nokta kendinden sonraki öğeyle tek kutu; satır
          noktanın ÖNÜNDE kırılır. */}
      {time && (
        <span className={cn("inline-flex items-center gap-x-1.5", hush)}>
          <span aria-hidden className={delayed && !live ? "max-sm:hidden" : undefined}>·</span>
          {/* Cümle TEK PARÇA: sözcük sırası sözlükten geliyor. Parça parça
              birleştirilince İngilizcede "5:05 PM updated" çıkıyordu. */}
          <span className="numeral">
            {stampDate
              ? labels.updatedOn.replace("{date}", stampDate).replace("{time}", time)
              : labels.updatedAt.replace("{time}", time)}
          </span>
        </span>
      )}
      {delayed && (
        <span className={cn("inline-flex items-center gap-x-1.5", hush)}>
          <span aria-hidden>·</span>
          <span>{labels.delayed}</span>
        </span>
      )}
      {source === "alpaca-mixed" && (
        <span className={cn("inline-flex items-center gap-x-1.5", hush)}>
          <span aria-hidden>·</span>
          <span>{labels.partlyDelayed}</span>
        </span>
      )}
      {stale && (
        <span className="inline-flex items-center gap-x-1.5">
          <span aria-hidden className={live ? undefined : hush}>·</span>
          {/* `--impact-med` ZEMİN rengi (takvimdeki önem noktaları) ve metin
              olarak kullanılınca eşiğin altında kalıyor: 11 pikselde ölçüldü,
              3,99–4,21 — gereken 4,5. Pirinç tonunun METİN karşılığı zaten
              var ve tam bu yüzden eklenmişti; künye onu kullanıyor (5,2). */}
          <span className="text-brass-ink">{labels.mayBeStale}</span>
        </span>
      )}
      {note && (
        <span className={cn("inline-flex items-center gap-x-1.5", hush)}>
          <span aria-hidden>·</span>
          <span>{note}</span>
        </span>
      )}
    </p>
  );
}

/* --------------------------------------------------------------------------
   Boş ve hatalı durumlar — ikisi de yön verir, özür dilemez
   -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  hint,
  action,
  className,
  compact = false,
  titleAs: TitleTag = "p",
  scene,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
  /**
   * Dar dolgu — bir panelin İÇİNDEKİ tek satırlık boş durum için.
   *
   * Varsayılan dolgu (40 piksel alt, 40 üst) tam ekran boş durumlar için
   * yazılmıştı ve orada doğru. Ama ana sayfanın iki kolonlu ızgarasında
   * aynı kutu, tek cümlelik bir "bugün veri yok" mesajı için 100 piksel
   * harcıyordu — ölçüldü, içeriğin kendisi 20 piksel. Bilanço açıklayan
   * şirketin olmadığı bir günde yan yana iki panel birden böyle duruyor ve
   * sayfa boşluklarla dolu görünüyor.
   *
   * Mesaj bir ÇAĞRI taşıyorsa (düğme, bağlantı) dar dolgu kullanılmaz:
   * orada boşluk mesajın kendisinin bir parçası.
   */
  compact?: boolean;
  /**
   * Başlığın etiketi. Varsayılan `p` — boş durumların çoğu bir listenin
   * içinde ve sayfanın kendi `h1`i zaten var.
   *
   * SEGMENT 404'LERİ İÇİN `h1`. Üç dinamik rota (`/hisse/[symbol]`,
   * `/haberler/[id]`, `/mercek/[slug]`) bulunamayan kaydı yalnızca bu
   * bileşenle çiziyor ve sayfanın başka hiçbir başlığı yok: sonuç, tarayıcı
   * anahat listesinde ve ekran okuyucuda başlıksız bir sayfaydı. Aynı durum
   * genel 404'te tam bir ekran alıyor. Metnin sayfaya özgü kalması bilinçli
   * (gerekçeleri o dosyalarda); eksik olan yalnızca başlık düzeyiydi.
   */
  titleAs?: "p" | "h1";
  /**
   * Mürekkep sahnesi — yalnızca SAYFANIN boş durumunda (bir listenin ya da
   * kaydın tamamen yok olduğu yer). Panel içindeki tek satırlık boşluklara
   * konmaz: orada bir çizim, mesajın kendisinden büyük bir olay olurdu.
   * `compact` ile birlikte verilirse yok sayılır.
   */
  scene?: InkSceneName;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 px-4 text-center",
        compact ? "py-6" : "py-10",
        scene && !compact && "pt-6",
        TitleTag === "h1" && "empty-page",
        className,
      )}
    >
      {scene && !compact && (
        <InkCanvas scene={scene} className="mb-1 h-24 w-40" />
      )}
      <TitleTag className="text-sm text-body">{title}</TitleTag>
      {hint && <p className="max-w-sm text-xs text-muted">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function DataError({
  message,
  hint,
  className,
}: {
  message: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("px-4 py-8 text-center", className)}>
      <p className="text-sm text-body">{message}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Etki seviyesi göstergesi — yükselen üç çubuk, dolu olan kadar önemli
   -------------------------------------------------------------------------- */

/**
 * ÜÇ NOKTADAN YÜKSELEN ÜÇ ÇUBUĞA (6 Kasım, sahibinin ekran görüntüsü:
 * "etki noktaları siyah ve sıkışık"). Üç eş boy 6 piksellik nokta yan yana
 * 2 piksel aralıkla duruyordu: yüksek önemde üçü de en koyu mürekkepte ve
 * göz onu bir "siyah leke" olarak okuyordu; düzey ancak noktalar sayılarak
 * çıkıyordu. Şimdi sinyal göstergesi biçimi: 6 / 9 / 12 piksel yükselen
 * çubuklar, dolu olan kadar önemli — düzey BOYDAN okunuyor (sayılmıyor),
 * renk ikinci taşıyıcı (`--impact-*`, mürekkep koyuluğu; kırmızı düşüş
 * demek, 31 Ekim kararı globals.css'te). Boş çubuk `--line-strong`idi.
 * Ad değişmedi: çağıran ekranlar aynı API ile yeni biçimi alıyor.
 *
 * BOŞ ÇUBUK BİR TON SOLDU (6 Kasım, inceleme). Koyu temada `--line-strong`
 * (beyaz %20, #111b29 üstünde ~#414954) ile `--impact-low` (#4c5d72)
 * neredeyse aynı tondaydı: "Düşük" tek dolu çubuk değil, üç eş çubuk gibi
 * okunuyordu. Boş çubuk artık `--line` (beyaz %10, ~#29323e — dolu
 * çubuktan belirgin koyu). `--line-soft` denendi ama açık temada %6'lık
 * çubuk kuyu zemininde (`--surface-sunken`) kayboluyor ve üç basamaklı
 * çerçeve okunmuyordu. Düzey adı her durumda `sr-only` (ve `title`):
 * çubuklar `aria-hidden`.
 */
export function ImpactDots({
  importance,
  label,
  className,
}: {
  importance: string;
  label: string;
  className?: string;
}) {
  const filled = importance === "high" ? 3 : importance === "medium" ? 2 : 1;
  const color =
    importance === "high"
      ? "bg-impact-high"
      : importance === "medium"
        ? "bg-impact-med"
        : "bg-impact-low";
  const heights = ["h-1.5", "h-[9px]", "h-3"];

  return (
    <span className={cn("inline-flex h-3 flex-none items-end gap-[2px]", className)} title={label}>
      <span className="sr-only">{label}</span>
      {heights.map((height, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "w-[3px] rounded-[1px]",
            height,
            i < filled ? color : "bg-line",
          )}
        />
      ))}
    </span>
  );
}

/* --------------------------------------------------------------------------
   Butonlar
   -------------------------------------------------------------------------- */

/* Yarıçap TOKEN'DAN (`--radius-md` = 9px), elle yazılmış `rounded-md`
   değil: token değişirse buton da değişsin. */
/* BASINCA İÇE GÖÇER. Düğme hover'da renk değiştiriyordu ama basıldığı an
   hiçbir şey olmuyordu; dokunmatikte hover yok, yani telefonda tek geri
   bildirim sonraki ekrandı. %3'lük bir göçme parmağın altında "tık" diye
   okunuyor ve bırakınca 150 ms'de geri geliyor. Hareketi azaltan okuyucuda
   yalnızca renk.
   Ölçek `transform` değil `scale` özelliğiyle ve geçiş listesinde de
   `scale` yazılı: Tailwind v4 `scale-*`i bağımsız `scale` özelliğine
   derliyor, listede `transform` olsaydı basış hiç yumuşamazdı. %3 (0,97)
   bilinçli: dev-starter şablonu 0,98 kullanıyor ama bu sitenin butonları
   telefonda daha sık basılıyor ve %2 parmağın altında seçilmiyordu.
   `box-shadow` da listede: birincil butonun gölgesi basınca söner. */
const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-[color,background-color,border-color,box-shadow,scale] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-45 disabled:pointer-events-none";

const BUTTON_VARIANTS = {
  /* BASILABİLİR DOLGU (3 Kasım, işçilik turu): üstte ışık, altta gölge
     çizgisi, kıl halka ve dolgunun kendi mavisinde kısa düşüş
     (`--shadow-button`). Basınca düşüş kalkar, yalnız halka kalır: buton
     zemine iner. Gölge ışıma değil — kenardan içeri çekilmiş, 8 pikseli
     geçmiyor. */
  primary:
    "button-primary bg-primary text-on-primary shadow-(--shadow-button) hover:bg-primary-hover active:shadow-(--shadow-raised)",
  ghost:
    "border border-line bg-surface text-body hover:border-line-strong hover:text-strong",
  quiet: "text-body hover:bg-surface-elevated hover:text-strong",
  danger: "text-down hover:bg-down-wash",
} as const;

/* `lg` BASAMAĞI FORMLAR İÇİN. Aynı mavi buton sekiz yerde elden yazılmıştı ve
   hiçbiri birbirini tutmuyordu: beş farklı yükseklik, dört yarıçap, dört
   punto. Aynı ekranda iki farklı yarıçaplı buton yan yana gelebiliyor ve
   dokunma hedefi 36px ile 44px arasında değişiyordu. Form gönderme
   düğmelerinin girdi alanlarıyla aynı yükseklikte (44px) olması gerekiyor;
   o ölçü artık `md`nin yanında kendi basamağı. */
/* `md` telefonda zaten 44 (`min-h-11`); `sm` ve `icon` ise 32 ve 36
   pikselde kalıyordu ve ikisi de gerçek eylem taşıyor — boş durumdaki
   "Giriş Yap", panel köşelerindeki ikon düğmeleri. `.tap-44` görünür ölçüyü
   değiştirmeden hedefi açıyor: bir buton ölçüsü tipografik bir karar, hedef
   ise ergonomik; ikisi aynı sayı olmak zorunda değil. */
const BUTTON_SIZES = {
  sm: "tap-44 h-8 px-3 text-xs",
  md: "h-10 px-4 text-base min-h-11 sm:min-h-0 sm:h-10",
  lg: "h-11 px-4 text-read",
  icon: "tap-44 size-9 p-0",
} as const;

/**
 * Buton görünümünün sınıf dizesi — `<button>`/`<Link>` OLMAYAN yerler için.
 *
 * Dış bağlantılar (`<a target="_blank">`) ve atlama bağlantısı gibi birkaç
 * yer bileşeni kullanamıyor ama görünüm aynı olmalı. Sınıfları elle yeniden
 * yazmak yerine aynı kaynaktan alıyorlar.
 */
export function buttonClass(options?: {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
}) {
  return cn(
    BUTTON_BASE,
    BUTTON_VARIANTS[options?.variant ?? "primary"],
    BUTTON_SIZES[options?.size ?? "md"],
    options?.className,
  );
}

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "ghost",
  size = "md",
  className,
  ...props
}: React.ComponentProps<typeof Link> & {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
}) {
  return (
    <Link
      className={cn(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

/* --------------------------------------------------------------------------
   Filtre çipi ve segment — mockup'ta panel başlıklarında ve sayfa üstünde
   -------------------------------------------------------------------------- */

/* SAYFA BAŞA ATLAMASIN. Bu bağlantılar bir gezinme değil, aynı sayfanın
   filtresi: App Router varsayılan olarak her gezinmede en üste kaydırıyor ve
   tablonun ortasında sıralamayı değiştiren okuyucu kendini sayfanın başında
   buluyordu. `scroll={false}` konumu olduğu yerde bırakır. Aynı gerekçe
   SegmentItem ve sayfalardaki sıralama başlıkları için de geçerli. */
export function FilterChip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        /* Telefonda 44px, masaüstünde 32px: çipler 32px yüksekliğindeydi ve
           dokunma eşiğinin altında kalıyordu — sektör süzgeci gibi yan yana
           dizilen çiplerde yanlış çipe basmak kolaydı. İmleç hassas olduğu
           için geniş ekranda ölçü değişmiyor, çip şeridi orada aynı
           sıkılıkta kalıyor. */
        /* `shrink-0` (10 Kasım): `min-w-11` esnek kabın otomatik taban genişliğini
           (içerik) 44 ile değiştirdi; çipler kaydırma şeridinde 44 piksele
           büzülüp metni kenarından taşırıyordu (duman testi: "İyileştirme 79"
           +23 piksel). Çip içeriği kadar kalır, şerit kayar. */
        "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center whitespace-nowrap sm:min-w-0 rounded-full px-[11px] py-[5px] text-tiny transition-colors sm:min-h-8",
        active
          ? "bg-primary font-semibold text-on-primary"
          : "bg-surface-elevated text-body hover:text-strong",
      )}
    >
      {children}
    </Link>
  );
}

/** İki–üç seçenekli segment — Hafta/Ay, 1G/1H/1A gibi. */
/**
 * Aralık anahtarı — RAY + HAP.
 *
 * Eskiden kenarlıklı bir kutuydu ve seçili öğe o kutunun bir ucunu köşesine
 * kadar dolduruyordu: denetim, iki hücreli minik bir tablo gibi duruyordu ve
 * seçilinin köşeleri kabın köşelerine yapışıyordu. Şimdi denetim bir RAY
 * (`bg-surface-elevated`, tam yuvarlak) ve seçili öğe o rayın içinde yüzen
 * bir hap. Aynı dil sekmelerde ve tema anahtarında da var; kutuyu bırakmak
 * denetimi kart olmaktan çıkarıp denetim yapıyor.
 */
export function Segment({
  children,
  label,
}: {
  children: React.ReactNode;
  /** Ekran okuyucuya denetimin adı — "Grafik Aralığı" gibi. */
  label?: string;
}) {
  return (
    <span
      role={label ? "group" : undefined}
      aria-label={label}
      /* Ray içe OYULUR (`--shadow-well`), seçili hap ondan bir basamak
         yükselir (`--shadow-raised`): denetim iki derinlikle okunuyor —
         işçilik turu, 3 Kasım. */
      className="inline-flex gap-0.5 rounded-full bg-surface-elevated p-[3px] text-small shadow-(--shadow-well)"
    >
      {children}
    </span>
  );
}

export function SegmentItem({
  href,
  active,
  children,
  label,
  prefetch,
  shallow,
  disabled,
  onClick,
  onPointerEnter,
  onFocus,
  current = "true",
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  /**
   * Seçili öğenin `aria-current` değeri.
   *
   * Varsayılan `"true"`: segment çoğunlukla AYNI SAYFANIN bir süzgeci
   * (aralık, dönem, dil) ve orada "page" demek yanlış olurdu — okuyucu
   * başka bir sayfaya geçmiyor. Ama segment AYRI SAYFALAR arasında
   * geziniyorsa (yönetimde Mercek | Bülten iki ayrı adres) doğru değer
   * `"page"`: ekran okuyucu seçili öğeyi "geçerli sayfa" diye duyurur,
   * sekme çubuğundaki `TabItem` ile aynı.
   */
  current?: "page" | "true";
  /**
   * Görünen kısaltmanın UZUN karşılığı — ekran okuyucu için.
   *
   * `aria-label` DEĞİL, `sr-only` bir ek. `aria-label` görünen metni EZİYOR
   * ve erişilebilir ad görünen etiketi içermek zorunda (WCAG 2.5.3): ekranda
   * "1A" yazarken adı "Son 1 Ay" olan bir düğmeyi sesle gezen kullanıcı
   * "bir A" diyerek çalıştıramıyor. Ek olarak yazılınca ad "1A Son 1 Ay"
   * oluyor — hem kısaltmayı içeriyor hem anlaşılır. ("YBB" tek başına harf
   * harf, "1A" ise "bir a" diye okunuyordu.)
   */
  label?: string;
  /** Sığ seçimde RSC ön yüklemesi boşa iş — kapatılabiliyor. */
  prefetch?: boolean;
  /**
   * Geçici olarak çalışmıyor — denetim bir şey bekliyor.
   *
   * Bağlantı `<a>` olduğu için `disabled` özniteliği yok; klavye ve yardımcı
   * teknolojiye durum `aria-disabled` ile söyleniyor, `tabIndex={-1}` odak
   * sırasından çıkarıyor. Görsel sönme çağıranda.
   */
  disabled?: boolean;
  /**
   * Tıklama İSTEMCİDE karşılanıyor, gezinme olmuyor.
   *
   * `RouteProgress` belgeyi YAKALAMA evresinde dinliyor, yani `onClick`
   * `preventDefault` çağırmadan önce gezinme çubuğunu yakıyor. Bu öznitelik
   * ona "burada gezinme yok" diyor. Adres yine de gerçek: JavaScript
   * çalışmazsa tıklama sunucu yoluna düşüyor.
   */
  shallow?: boolean;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  onPointerEnter?: React.PointerEventHandler<HTMLAnchorElement>;
  onFocus?: React.FocusEventHandler<HTMLAnchorElement>;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={prefetch}
      aria-current={active ? current : undefined}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      data-shallow={shallow ? "" : undefined}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onFocus={onFocus}
      className={cn(
        /* Dokunma hedefi 33px'ti. `FilterChip` bir denetimde 44px'e
           çıkarılmıştı ama aynı satırın öteki denetimi olan bu segment
           atlanmıştı — Hafta/Ay gibi en çok basılan seçicilerin hepsi bu.
           O düzeltme 40 pikselde YARIM kalmıştı: `FilterChip` `min-h-11`,
           bu `min-h-10`. Karşılaştırma ekranının birincil denetimi artık bu
           segment ve dar ekranda altı düğme yan yana duruyor. */
        /* `min-w-11` (10 Kasım, telefon turu): iki harfli etiket ("Ay", "1Y") 38×44 kalıyordu. */
        "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-4 py-[7px] transition-colors sm:min-h-8 sm:min-w-0",
        active
          ? "bg-primary font-semibold text-on-primary shadow-(--shadow-raised)"
          : "text-body hover:text-strong",
      )}
    >
      {children}
      {label && <span className="sr-only">{label}</span>}
    </Link>
  );
}

/* --------------------------------------------------------------------------
   Yükleme iskeleti
   -------------------------------------------------------------------------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

/** Tek liste satırının yer tutucusu — logo, iki satır yazı, bir ölçü. */
export function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
      <Skeleton className="size-[34px] shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-2.5 w-28" />
      </div>
      <Skeleton className="h-5 w-14 shrink-0 rounded-full" />
      <Skeleton className="hidden h-3 w-12 shrink-0 sm:block" />
      <Skeleton className="h-3 w-14 shrink-0" />
    </div>
  );
}

/**
 * Panel biçiminde yer tutucu — akışla gelen panellerin yerini tutar.
 *
 * YÜKSEKLİKLE DEĞİL YAPIYLA eşleşir, ve bu bilerek. Ana sayfadaki dokuz
 * Suspense sınırının yedeği elle yazılmış tek bir yükseklikti ve hepsi
 * eksik kalmıştı: ölçüldü, `WorldStrip` 112 piksel ayırıp 436 kaplıyor,
 * `StoriesSpotlight` 256 ayırıp mobilde 699 kaplıyordu. Panel akışla gelince
 * altındaki her şey aşağı sıçrıyordu — ana sayfanın mobil CLS'i 0,25, yani
 * Google'ın "kötü" eşiğinin iki buçuk katı.
 *
 * Elle yazılmış yükseklikler kısa vadede düzeltilebilirdi ama içerik her
 * değiştiğinde yeniden eskiyecekti. Aynı dolgu ve satır düzeniyle çizilen
 * yer tutucu, panelin kendisi büyüyüp küçüldükçe onunla birlikte kayıyor.
 */
export function PanelSkeleton({
  rows = 3,
  header = true,
  footer = false,
  className,
}: {
  /** Kaç liste satırı çizilecek — panelin gerçekte bastığı satır sayısı. */
  rows?: number;
  header?: boolean;
  /** Künye ya da veri damgası taşıyan paneller için alt şerit. */
  footer?: boolean;
  className?: string;
}) {
  return (
    <Panel className={className}>
      {header && (
        <div className="flex items-center justify-between px-4 py-4 sm:px-5">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-2.5 w-16" />
        </div>
      )}
      <div className="flex flex-col gap-px">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
      {footer && (
        <div className="px-4 py-3 sm:px-5">
          <Skeleton className="h-2.5 w-40" />
        </div>
      )}
    </Panel>
  );
}
