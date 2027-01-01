"use client";

import { EASE_BRAND_POINTS, exitOf } from "@/lib/motion";

import { useCallback, useEffect, useRef, useState } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import {
  CaretRight,
  MoonStars,
  Sun,
  ChartLineUp,
  Gear,
  Heart,
  Briefcase,
  SignIn,
  SignOut,
  SlidersHorizontal,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import { withLocale } from "@/lib/i18n/routing";
import { BellSoundToggle } from "@/components/sound/BellSoundToggle";
import type { Locale, Theme } from "@/lib/i18n/config";
import {
  LocaleSegment,
  ThemeChoice,
  useLocalePreference,
  useThemePreference,
} from "@/components/layout/preference-controls";
import { ButtonLink } from "@/components/ui/primitives";
import { AvatarTile } from "@/components/brand/AvatarIcon";
import type { Avatar } from "@/lib/avatars";
import { cn } from "@/lib/utils";
import { SignOutForm } from "@/components/auth/SignOutForm";

/* --------------------------------------------------------------------------
   Hesap menüsü — İKİ başlığın da sağ ucu.

   Telefonda başlıkta üç ayrı düğme duruyordu: arama, tema, dil. Üçü de aynı
   ağırlıkta ve hangisinin ne yaptığı ancak ikonuna bakıp tahmin edilerek
   anlaşılıyordu; okuyucunun HESABI ise hiçbir yerde görünmüyordu. Dağılım
   tek soruya göre kuruldu: bu düğme İÇERİĞİ mi değiştiriyor yoksa ORTAMI mı?
   Arama içeriktir, başlıkta kalır. Hesap, tema ve dil ortamdır — üçü de bu
   menünün altında.

   MASAÜSTÜ DE AYNI BÖLÜŞÜMÜ ALDI. Masthead'in sağında bir dönem beş ayrı
   denetim duruyordu: arama, tek ikonlu tema düğmesi, TR/EN segmenti,
   oturum çipi ya da Giriş düğmesi — beş kontrol boyu (30-40px), dört köşe
   yarıçapı. Tek ikonlu tema düğmesi telefonda neden kaldırıldıysa orada da
   aynı soruyu cevaplayamıyordu: güneş şu anki temayı mı gösteriyor, basınca
   geleceği mi? Şimdi iki başlık da aynı iki kareyi taşıyor; masaüstünde 36,
   telefonda 44 piksel. Aynı öğe iki başlıkta basıldığı için İKİ örnek var:
   ikisi de temayı aşağıdaki kaynaktan okuyor, biri değiştirince öteki de
   güncelleniyor.

   PANEL İKİ KEZ YENİDEN YAZILDI, ikisinin de gerekçesi burada:

   (1) İlk hâl 248 piksel genişliğinde bir kutuydu; içinde tam boy bir
       birincil düğme ve iki ikonlu segment vardı. 44 piksellik bir avatarın
       altından açılan panel ekranın üçte birini kaplıyordu.
   (2) Karşılık olarak her şey satıra indirildi ve 216 piksele daraltıldı.
       Bu sefer panel bir sistem menüsü gibi duruyordu: dört gri satır, hiç
       hiyerarşi yok, hangisinin önemli olduğu okunmuyor.

   Şimdiki düzen ÜÇ BÖLGE: kimlik başlığı, gezinme satırları, tercihler.
   Bölgeler ayraç çizgisiyle değil ZEMİNLE ayrılıyor — başlık çok soluk bir
   degrade taşıyor, satırlar düz zeminde, tercihler bir kademe çökük blokta.
   Göz üç bölgeyi tek bakışta ayırıyor ve hiçbir yerde çizgi saymıyor.

   TEMA SEÇİMİ İKİ KÜÇÜK ÖNİZLEME. "Açık/Koyu" yazan iki metin düğmesi
   doğruydu ama sönüktü; oysa seçilen şey görsel bir şey ve karşılığı
   gösterilebilir. İki minik sayfa maketi, seçili olan accent çerçeveyle.

   -------------------------------------------------------------------------- */

type AccountMenuLabels = {
  account: string;
  settings: string;
  portfolio: string;
  signIn: string;
  signUp: string;
  theme: string;
  themeLight: string;
  themeDark: string;
  language: string;
  /** Giriş yapılmamış kimlik satırının adı — "Misafir". */
  guest: string;
  /** Hesabın ne kazandırdığını söyleyen tek satır. */
  guestHint: string;
  watchlist: string;
  analyses: string;
  /** Çıkış satırı (25 Aralık 2026) — `t.nav.signOut`. */
  signOut: string;
  /** Yöneticinin kimlik künyesi — "Yönetici"; üyede `account`. */
  adminRole: string;
};

export function AccountMenu({
  signedIn,
  username,
  avatar = null,
  isAdmin = false,
  analyses = false,
  initialTheme,
  initialLocale,
  labels,
  soundLabel,
  className,
}: {
  signedIn: boolean;
  username: string | null;
  /** Seçilen profil karosu; yoksa baş harfler (Ayarlar → Profil İkonu). */
  avatar?: Avatar | null;
  /** Yönetim satırı yalnızca yöneticide çizilir — panelin kapısı ayrıca
      veritabanına soruyor, bu yalnızca görünürlük kararı. */
  isAdmin?: boolean;
  /** Claude analizi açık hesap: "Analizlerim" satırı (erişim ayrıca sayfada doğrulanır). */
  analyses?: boolean;
  initialTheme: Theme;
  initialLocale: Locale;
  labels: AccountMenuLabels;
  /** Zil sesi anahtarının adı (24 Ekim) — tercihler bölgesinin son
      satırı; misafirin Ayarlar sayfası olmadığı için burada da
      (components/sound/BellSoundToggle.tsx). Verilmezse satır yok.
      Yalnız ad: menüdeki satır ipucusuz. */
  soundLabel?: string;
  className?: string;
}) {
  /* Açıklık, açıldığı ADRESE bağlı tutuluyor: `openedAt === pathname`.
     Basit bir boolean + "gezinince kapat" effect'i aynı işi görüyordu ama
     effect içinde setState çağırmak bir tur fazladan çizim demek — burada
     kapanış türetiliyor, adres değiştiği anda panel kendiliğinden düşüyor. */
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const pathname = usePathname();
  const open = openedAt !== null && openedAt === pathname;
  const { theme, pickTheme } = useThemePreference(initialTheme);
  const { pickLocale: switchLocale } = useLocalePreference(initialLocale);

  /* ODAK TETİKLEYİCİYE GERİ DÖNER. Panel kapanınca odak hiçbir yere
     konmuyordu: Escape'e basan ya da perdeye tıklayan klavye kullanıcısı
     `<body>`de kalıyor ve Tab'a devam ettiğinde sayfanın en başından
     sıralanıyordu — oysa bulunduğu yer masthead'in sağ ucuydu.
     `aria-haspopup="dialog"` açan düğmenin kuralı bu.

     DİL DEĞİŞİMİNDE ODAK GERİ KONMUYOR: orada tam sayfa gezinmesi var
     (gerekçe aşağıda) ve gidecek olan belgeye odak vermek anlamsız. */
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = useCallback((odagiGeriVer = true) => {
    setOpenedAt(null);
    if (odagiGeriVer) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const pickLocale = (next: Locale) => {
    if (next === initialLocale) return;
    // Panel hemen kapanır: dil geçişi arkada sürerken açık kalan menü, yeni
    // dilde yeniden çizilip gözün önünde kendi kendine değişiyordu.
    close(false);
    switchLocale(next);
  };

  /* Baş harfler KODDA ve dile göre büyütülüyor: düğme bir süre CSS
     `uppercase` taşıyordu ve tarayıcı Türkçe `i`yi `I` yapıyordu, `İ` değil
     ("ilker" → "IL"). */
  const themeAction = theme === "dark" ? labels.themeLight : labels.themeDark;
  const initials = (username ?? "")
    .slice(0, 2)
    .toLocaleUpperCase(initialLocale === "tr" ? "tr-TR" : "en-US");

  return (
    /* Masaüstünde kök başlığın tam boyunu alıyor: panelin `top` değeri
       düğmenin değil başlığın altından ölçülüyor ve panel hairline'ın 8
       piksel altına iniyor — "Daha Fazla" paneliyle aynı üst çizgi. */
    <div
      className={cn("relative flex items-center gap-2 lg:h-full", className)}
      /* Odak panelden çıkınca panel kapanır, yoksa klavye altındaki
         görünmeyen öğelerde geziyordu. Hedefsiz kayıp (boş yere basmak,
         pencere değişmek) sayılmaz. */
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (open && next && !event.currentTarget.contains(next)) close(false);
      }}
    >
      {/* Alan varsa doğrudan geçiş. Dar başlıkta iki yazılı seçenek daima
          hesap panelinde. İkon uygulanacak temayı gösterir. */}
      <button
        className="masthead-theme"
        type="button"
        title={themeAction}
        aria-label={`${labels.theme} · ${themeAction}`}
        onClick={event => pickTheme(theme === "dark" ? "light" : "dark", event)}
      >
        {theme === "dark" ? <Sun size={20} weight="duotone" aria-hidden /> : <MoonStars size={20} weight="duotone" aria-hidden />}
      </button>
      {/* AVATAR, kutu değil. Önce arama düğmesiyle aynı kenarlıklı kareydi ve
          içinde jenerik bir kullanıcı ikonu + aşağı ok duruyordu: üç ayrı
          şekil 44 pikselin içine sıkışıyor, hiçbiri "hesap" demiyordu. */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close() : setOpenedAt(pathname))}
        aria-expanded={open}
        /* `menu` DEĞİL `dialog`: aşağıdaki panel bir menü değil, içinde
           kimlik başlığı, iki tema düğmesi ve iki dil düğmesi olan küçük bir
           panel. ARIA'da `menu`nün çocukları yalnızca menuitem türleri
           olabilir; başka içerik olduğunda ekran okuyucu öğe sayısını yanlış
           duyuruyor ve ok tuşu yönetimi bekliyordu. */
        aria-haspopup="dialog"
        aria-label={labels.account}
        /* DÜĞME ARAMA DÜĞMESİYLE AYNI DİLİ KONUŞUYOR. Yanındaki arama
           kutusu 44 piksellik yumuşak köşeli bir kare, hairline kenarlıklı
           ve dolgusuz; hesap ise 34 piksellik DOLU bir daireydi. İki farklı
           biçim, iki farklı ağırlık, yan yana.

           Giriş yapılmamışken düğme bir kimlik değil bir DAVET: arama gibi
           dolgusuz ve sakin duruyor. Giriş yapılmışken kimlik var, o yüzden
           dolu accent kutu ve baş harfler — fark artık rastgele değil,
           durumu anlatıyor. Masaüstünde 36 piksel ve 9'luk köşe: başlığın
           yarıçapları yalnızca 9 (kontroller) ve 16 (katmanlar). */
        /* DAİRE, ARAMAYLA EŞ (23 Eylül). Giriş yapılmamışken düğme gri
           dolgulu bir kareydi ve devre dışı bir kontrol gibi okunuyordu;
           şimdi aramanın haplı yüzeyinde bir daire. Giriş yapılmışken dolu
           accent ve baş harfler, çevresinde tonla kurulmuş bir halka
           (globals.css → `.masthead-account`) — durum farkı korunuyor. */
        data-signed-in={signedIn || undefined}
        className={cn(
          "masthead-account inline-flex size-11 items-center justify-center rounded-full border text-small font-bold tracking-[0.02em] transition-colors",
          open && "ring-2 ring-primary/35",
        )}
      >
        {signedIn && avatar ? (
          /* İkon düğmenin tamamını dolduruyor; halka `.masthead-account`
             üzerinde kalıyor. */
          <AvatarTile icon={avatar.icon} color={avatar.color} initials={initials} className="size-full rounded-full text-small" />
        ) : signedIn ? (
          <span aria-hidden>{initials || "?"}</span>
        ) : (
          <UserCircle weight="duotone" size={21} aria-hidden />
        )}
      </button>

      {/* ÇIKIŞ DA ANİMASYONLU. `AnimatePresence` kaldırılan çocuğu çıkış
          animasyonu bitene kadar ağaçta tutar — CSS keyframe yalnızca girişi
          yapabiliyordu, panel kapanırken pat diye yok oluyordu. İki çocuk da
          AYRI anahtarlı motion öğesi: fragment `exit` almaz. Karartma
          saydam, yalnızca kapanış sırasında tıklamayı yakalamak için tutuluyor.
          Giriş eğrisi eski `account-menu-in` ile aynı (−4px, ölçek .97, 160 ms);
          Motion `reducedMotion="user"` ile dönüşümleri kapatır, opaklık kalır. */}
      <AnimatePresence>
        {open && (
          <motion.span
            key="account-scrim"
            aria-hidden
            onClick={() => close()}
            className="fixed inset-0 z-10 cursor-default"
            initial={false}
            exit={{ opacity: 0 }}
          />
        )}
        {open && (
          <motion.div
            key="account-panel"
            role="dialog"
            /* Boş yere basmak odağı panelde tutar, dışarı kaçırıp kapatmaz. */
            tabIndex={-1}
            aria-label={labels.account}
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            /* Çıkış girişin %55'i ve ease-in (lib/motion → exitOf): kapanan panel hızlanarak gider. */
            exit={{ opacity: 0, y: -4, scale: 0.97, transition: exitOf(0.16) }}
            transition={{ duration: 0.16, ease: EASE_BRAND_POINTS }}
            style={{ transformOrigin: "top right" }}
            /* Zemin `--overlay-surface`, `--surface-solid` DEĞİL: ikincisi koyu
               temada saydam (beyazın %4,5'i) çünkü sayfa üstündeki kartlar için
               tasarlandı — panelin arkasından sayfa başlığı okunuyordu. */
            className="outline-none absolute right-0 top-[calc(100%+9px)] z-20 w-[268px] overflow-hidden rounded-xl border border-line bg-overlay-surface shadow-(--shadow-floating)"
          >
            {/* ===== 1 · Kimlik ===== */}
            <div className="relative flex items-center gap-3 px-4 py-4">
              {/* Bölgeyi zeminden ayıran soluk TON, bir düğme gibi görünmeden.
                  1 Aralık 2026: eskiden `primary-wash`ten saydama degradeydi;
                  degrade yalnız marka karosunda ve display başlıkta
                  (arayuz.md → Degrade), derinlik tonla. Kimliğin altındaki
                  saç teli bölgeyi gezinmeden ayırıyor. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 border-b border-line-soft bg-primary-tint"
              />
              {signedIn && avatar ? (
                <AvatarTile icon={avatar.icon} color={avatar.color} initials={initials} className="relative size-11 rounded-lg text-base" />
              ) : (
              <span
                aria-hidden
                className={cn(
                  /* Panelin künyesi düğmeyle AYNI biçim: düğme yumuşak
                     köşeli kare, künye daireydi ve panel açıldığında iki
                     ayrı şey gibi duruyordu. */
                  "relative flex size-11 shrink-0 items-center justify-center rounded-lg text-base font-bold",
                  signedIn
                    ? "bg-primary text-on-primary"
                    : "border border-line bg-surface-solid text-muted",
                )}
              >
                {signedIn ? initials || "?" : <UserCircle weight="duotone" size={22} />}
              </span>
              )}
              <span className="relative min-w-0 flex-1">
                <span className="block truncate text-read font-semibold tracking-[var(--track-title)] text-strong">
                  {signedIn ? (username ?? labels.account) : labels.guest}
                </span>
                <span className="mt-0.5 block text-tiny leading-[16px] text-muted">
                  {signedIn ? (isAdmin ? labels.adminRole : labels.account) : labels.guestHint}
                </span>
              </span>
            </div>

            {/* ===== 2 · Gezinme ===== */}
            <div className="flex flex-col px-2 pb-2">
              {signedIn ? (
                <>
                  <MenuRow
                    href={withLocale("/favoriler", initialLocale)}
                    icon={Heart}
                    label={labels.watchlist}
                  />
                  {analyses && (
                    <MenuRow
                      href={withLocale("/analizlerim", initialLocale)}
                      icon={ChartLineUp}
                      label={labels.analyses}
                    />
                  )}
                  <MenuRow
                    href={withLocale("/portfoy", initialLocale)}
                    icon={Briefcase}
                    label={labels.portfolio}
                  />
                  <MenuRow
                    href={withLocale("/ayarlar", initialLocale)}
                    icon={Gear}
                    label={labels.settings}
                  />
                  {/* Panel yalnızca Türkçe (gerekçe: components/admin/AdminUI.tsx),
                      etiketi de öyle — sözlüğe girmiyor. */}
                  {isAdmin && (
                    <MenuRow
                      href={withLocale("/admin", initialLocale)}
                      icon={SlidersHorizontal}
                      label="Yönetim Paneli"
                    />
                  )}
                  {/* ÇIKIŞ MENÜDE (25 Aralık 2026, sahibinin sözü: "Çıkış yap
                      falan da belirgin değil"). Çıkışın tek yolu Ayarlar'ın
                      Hesap bölümüydü; hesap menüsünde yoktu. Gezinmenin
                      sonunda, saç teliyle ayrılmış kendi satırı: sayfa açmadığı
                      için oksuz, eylem olduğu için ikonu düşüş tonunda. Aynı
                      form Ayarlar ve Menü'deki çıkışın kendisi (bu cihazın
                      bildirim aboneliği de düşer). */}
                  <SignOutForm className="mt-1 border-t border-line-soft pt-1">
                    <button
                      type="submit"
                      className="group flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left transition-colors hover:bg-surface"
                    >
                      <span
                        aria-hidden
                        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-down-wash text-down"
                      >
                        <SignOut weight="duotone" size={16} />
                      </span>
                      <span className="flex-1 text-base font-medium text-strong">{labels.signOut}</span>
                    </button>
                  </SignOutForm>
                </>
              ) : (
                /* ÜST PAY (19 Aralık 2026, mobil tur — kabuk): misafirde
                   birincil düğme kimlik bölgesinin saç teline 2 piksel
                   mesafeyle yapışıyordu (390 ekran görüntüsü); üye
                   satırları kendi dolgusunu taşıdığı için yalnız bu dal.
                   Kayıt Ol 40 → 44 piksel (dokunma hedefi), ağırlık 600 →
                   500: birincil eylemin yanında ikinci kalın öğe olmasın. */
                <div className="flex flex-col gap-2 px-1 pb-1 pt-3">
                  {/* Giriş TEK birincil eylem. İki eşit ağırlıklı düğme
                      konduğunda hangisine basılacağı kararı okuyucuya
                      kalıyordu; kayıt olmak isteyen ikinci satırı zaten
                      okuyor. */}
                  <ButtonLink
                    href={withLocale("/giris", initialLocale)}
                    variant="primary"
                    className="w-full"
                  >
                    <SignIn weight="bold" size={15} aria-hidden />
                    {labels.signIn}
                  </ButtonLink>
                  <Link
                    href={withLocale("/kayit", initialLocale)}
                    className="flex min-h-11 items-center justify-center rounded-md border border-line text-small font-medium text-body transition-colors hover:border-line-strong hover:text-strong"
                  >
                    {labels.signUp}
                  </Link>
                </div>
              )}
            </div>

            {/* ===== 3 · Tercihler =====
                Çökük zemin bölgeyi ayırıyor; sayılacak ayraç çizgisi yok. */}
            <div className="flex flex-col gap-3 border-t border-line-soft bg-surface px-4 py-3.5">
              <div className="flex flex-col gap-2">
                <span className="plate text-nano">
                  {labels.theme}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: "light", text: labels.themeLight },
                      { key: "dark", text: labels.themeDark },
                    ] as const
                  ).map(({ key, text }) => (
                    <ThemeChoice
                      key={key}
                      variant={key}
                      label={text}
                      active={theme === key}
                      onClick={(event) => pickTheme(key, event)}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="plate text-nano">
                  {labels.language}
                </span>
                <LocaleSegment current={initialLocale} onPick={pickLocale} />
              </div>
              {soundLabel && <BellSoundToggle compact labels={{ title: soundLabel }} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Gezinme satırı — ikon, ad, ok. Yalnızca giriş yapmış kullanıcıda. */
function MenuRow({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof Gear;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-11 items-center gap-3 rounded-md px-2 transition-colors hover:bg-surface"
    >
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-wash text-primary-ink"
      >
        <Icon weight="duotone" size={16} />
      </span>
      {/* 600 → 500 (19 Aralık 2026): liste satırı etiketi; ağırlık disiplini. */}
      <span className="flex-1 text-base font-medium text-strong">
        {label}
      </span>
      <CaretRight
        weight="bold"
        size={13}
        aria-hidden
        className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}
