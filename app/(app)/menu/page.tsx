import { isSection, sectionImage } from "@/components/brand/section-art";
import Image from "next/image";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import polish from "@/components/motion/UtilityExperience.module.css";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import {
  Bell,
  ArrowUpRight,
  PencilSimpleLine,
  BellRinging,
  Gear,
  Heart,
  ShieldCheck,
  SignIn,
  SignOut,
} from "@phosphor-icons/react/dist/ssr";
import { auth } from "@/auth";
import { ChangelogBadge } from "@/components/changelog/ChangelogBadge";
import { LATEST_CHANGE_DATE } from "@/lib/changelog";
import { AvatarTile } from "@/components/brand/AvatarIcon";
import { getUserAvatar } from "@/lib/avatar-data";
import { SignOutForm } from "@/components/auth/SignOutForm";
import { foldForSearch } from "@/lib/search-fold";
import { MenuDirectory } from "./MenuDirectory";
import { Panel, ButtonLink } from "@/components/ui/primitives";
import own from "./menu.module.css";
import { getI18n, getTheme, type Dictionary } from "@/lib/i18n";
import { PreferenceSettings } from "@/components/layout/preference-controls";
import { MORE_GROUPS, NAV_ITEMS, gatedVisible, menuGroupOf, type MoreGroup } from "@/components/layout/nav-items";
import { hasRiskMenu } from "@/lib/risk/store";
import { puzzleDayKey, puzzleNumber } from "@/lib/stock-puzzle";
import { withLocale } from "@/lib/i18n/routing";
import { pageMetadata } from "@/lib/page-meta";

/**
 * Menü — mobilde ürünün tam dizini.
 *
 * Alt çubukta dört yer var, ürünün on bir ekranı. Diğerlerine eskiden yalnızca
 * masaüstü masthead'inden ya da ana sayfadaki kartlardan ulaşılabiliyordu; bu
 * sayfa o boşluğu kapatıyor. Masaüstünde de çalışır ama oraya bir sekme
 * koymadık — masthead zaten aynı işi yapıyor.
 *
 * Bölümler ürünün kendi mantığıyla ayrılıyor: önce ölçüm ekranları, sonra
 * okunacak metin, sonra kişisel olan. Her satır tek dokunuşluk bir hedef
 * (min 52px) — sekme çubuğundan sonra en çok kullanılacak ekran burası.
 */

/* Dizine girmez ama bağlantıları İZLENİR: sayfanın kendi içeriği yok, bütün
   değeri gösterdiği ekranlarda. */
export const generateMetadata = pageMetadata({
  path: "/menu",
  robots: { index: false, follow: true },
  tr: {
    title: "Menü",
    description:
      "Bütün ekranlar tek listede.",
  },
  en: {
    title: "Menu",
    description:
      "Every screen in one list.",
  },
});

/** Vurgulu karolar: Claude analizinin iki odağı (Teknik Analiz, Hisse Seçimi). */
const FEATURED = new Set(["/teknik-analiz", "/hisse-secimi"]);

type Entry = {
  href: string;
  icon: typeof Bell;
  title: string;
  hint: string;
  /** Yenilikler karosu: okurun görmediği giriş varsa "Yeni" hapı. */
  changelog?: boolean;
  /** Adın yanındaki canlı künye ("Bulmaca #2"). */
  live?: string;
};

/** Grup başlığının sözlük anahtarı — panelle aynı (`app/(app)/layout.tsx`). */
const GROUP_TITLE = {
  tools: "moreGroupTools",
  daily: "moreGroupDaily",
  market: "moreGroupMarket",
  mine: "moreGroupMine",
  learn: "moreGroupLearn",
} as const satisfies Record<MoreGroup, keyof Dictionary["nav"]>;

export default async function MenuPage() {
  const { t, locale } = await getI18n();
  const theme = await getTheme();
  const session = await auth();
  const username = session?.user?.name ?? null;
  const avatar = session?.user?.id ? await getUserAvatar(session.user.id) : null;
  /* Kapılı satırlar (Risk Masası) yalnız erişimi olana — kabukla aynı okuma. */
  const access = { risk: session?.user?.id ? await hasRiskMenu(session.user.id, session.user.role) : false };

  /* GRUPLAR MASAÜSTÜNÜN "DAHA FAZLA" PANELİYLE AYNI — ARTIK AYNI KAYNAKTAN
     (25 Ekim). 25 Ekim sabahı başlıklar eşitlenmişti ama liste yine elle
     yazılıydı: panel yeniden kurulunca iki liste ayrı düşecekti. Gruplar,
     sıraları ve satırların ikon/ad/ipucu artık `NAV_ITEMS`ten:
     `menuGroupOf` panel satırının grubunu, şerit sekmesinin `menu`
     alanını okuyor (telefonda şerit yok; Piyasalar "Piyasa"da, Teknik
     "Araçlar"da, Mercek "Öğren ve Oku"da). Grup sırası `MORE_GROUPS`:
     Araçlar, Her Gün, Piyasa, Portföy ve Yatırım, Öğren ve Oku (Yenilikler
     dahil); sonda Hesap.

     Araçlar EN ÜSTTE (11 Ekim, sahibinin isteği: Hisse Seçimi "mantıklı,
     güzel bir yere"): Piyasalar ve Bilançolar zaten alt çubukta, menüyü
     açan okuyucu çoğunlukla çubukta olmayanı arıyor. */
  const puzzle = t.stockPuzzle.number.replace("{n}", String(puzzleNumber(puzzleDayKey())));
  const groups: { title: string; entries: Entry[] }[] = [
    ...MORE_GROUPS.map((group) => ({
      title: t.nav[GROUP_TITLE[group]],
      entries: NAV_ITEMS.filter((item) => menuGroupOf(item) === group && gatedVisible(item, access)).map((item) => ({
        href: item.href,
        icon: item.icon,
        title: item.label(t),
        hint: item.hint?.(t) ?? "",
        /* Panelle aynı canlı künye: bugünün bulmaca numarası (saf hesap). */
        live: item.href === "/bulmaca" ? puzzle : undefined,
        /* YENİLİKLER "Öğren ve Oku"da (25 Ekim, ikinci tur — panelle aynı
           gruplama; eskiden en altta kendi "Site" bölümündeydi). Alt
           çubuktaki Menü sekmesinin noktası bu satırın "Yeni" hapına
           çağırıyor. */
        changelog: item.href === "/yenilikler" || undefined,
      })),
    })),
    {
      title: t.menu.groupAccount,
      entries: [
        { href: "/favoriler", icon: Heart, title: t.nav.watchlist, hint: t.menu.hintWatchlist },
        { href: "/yazilarim", icon: PencilSimpleLine, title: t.community.mine.title, hint: t.menu.hintMyPosts },
        { href: "/zil-raporu", icon: BellRinging, title: t.bellReport.title, hint: t.menu.hintReport },
        { href: "/ayarlar", icon: Gear, title: t.nav.settings, hint: t.menu.hintSettings },
        { href: "/kvkk", icon: ShieldCheck, title: t.footer.privacy, hint: t.menu.hintPrivacy },
      ],
    },
  ];

  return (
    <MotionExperience className={`${polish.page} ${polish.menu}`}>
      <ScrollProgress />
      {/* KARO IZGARASI, LİSTE DEĞİL (29 Eylül, sahibinin isteği: "görsel
          revizyon, çok daha kullanışlı"). On dokuz satırlık liste telefonda
          ~1.250 piksel kaydırılıyordu ve her satır aynı ağırlıktaydı: bir
          ekranı bulmak için satırları tek tek okumak gerekiyordu. Karolarda
          göz önce ikonu ve adı yakalıyor, iki sütun listeyi yarıya indiriyor.
          İpucu satırı kalıyor (iki satıra kadar) — ekranın NE olduğunu
          söyleyen tek yer o. Grup başlıkları kutu değil, düz h2.

          The server-resolved locale also owns these destinations. An /en/menu
          visit without a preference cookie previously linked back to Turkish. */}
      <MenuDirectory
        title={t.menu.title}
        labels={t.menu.filter}
        locale={locale}
        groups={groups.map(group => ({
          title: group.title,
          entries: group.entries.map(entry => {
            const Icon = entry.icon;
            const art = isSection(entry.href) ? sectionImage(entry.href) : null;
            return {
              href: entry.href,
              keywords: foldForSearch([group.title, entry.title, entry.hint, entry.href].join(" "), locale),
              tile: (
                <Link
                  href={withLocale(entry.href, locale)}
                  prefetch={false}
                  data-featured={FEATURED.has(entry.href) || undefined}
                  className={`${polish.menuTile} ${own.tile}`}
                >
                  <span className={art ? own.art : polish.menuIcon} aria-hidden>
                    {art ? (
                      <Image {...art} alt="" sizes="52px" loading="lazy" fetchPriority="low" />
                    ) : <Icon weight="duotone" size={20} />}
                  </span>
                  <span className={polish.menuTileText}>
                    <b>
                      {entry.title}
                      {entry.live && <span className={polish.menuLive}>{entry.live}</span>}
                      {entry.changelog && (
                        <ChangelogBadge
                          latest={LATEST_CHANGE_DATE}
                          label={t.changelog.badge}
                          variant="pill"
                          className="ml-2 align-[2px]"
                        />
                      )}
                    </b>
                    <small>{entry.hint}</small>
                  </span>
                  <ArrowUpRight className={polish.menuArrow} size={15} weight="bold" aria-hidden />
                </Link>
              ),
            };
          }),
        }))}
      >
        {/* Oturum kartı en üstte: mobilde giriş ve çıkış başka hiçbir yerde tek
            dokunuşta değil. */}
        <Panel className="flex items-center gap-3.5 p-4 sm:p-5">
          {avatar ? (
            <AvatarTile
              icon={avatar.icon}
              color={avatar.color}
              initials={username?.slice(0, 2).toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US")}
              className="size-11 rounded-lg text-base"
            />
          ) : (
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-wash text-base font-bold text-primary-ink"
          >
            {/* Baş harfler KODDA büyütülüyor, CSS `uppercase` ile değil:
                tarayıcı Türkçe `i`yi `I` yapıyor, `İ` değil. */}
            {username ? (
              username.slice(0, 2).toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US")
            ) : (
              <SignIn size={20} weight="duotone" />
            )}
          </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-read font-semibold text-strong">
              {username ?? t.menu.guestTitle}
            </span>
            <span className="mt-0.5 block text-small leading-snug text-muted">
              {username ? t.menu.signedInHint : t.menu.guestHint}
            </span>
          </span>
          {username ? (
            <SignOutForm>
              <button
                type="submit"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-small font-semibold text-body transition-colors hover:border-line-strong hover:text-strong"
              >
                <SignOut weight="duotone" size={15} />
                {t.nav.signOut}
              </button>
            </SignOutForm>
          ) : (
            <ButtonLink href={withLocale("/giris", locale)} variant="primary" className="shrink-0">
              {t.nav.signIn}
            </ButtonLink>
          )}
        </Panel>
      </MenuDirectory>

      {/* GÖRÜNÜM BLOĞU (19 Aralık 2026, mobil tur — kabuk; sahibinin tercihi:
          telefonda başlıkta yalnız logo ve hesap, dil ile tema menünün
          İÇİNDE). Tema ve dil telefonda yalnız başlıktaki hesap dairesinin
          açılır panelindeydi; Menü sekmesine "ayarlar burada olur" diye gelen
          okur onları bulamıyordu. Aynı iki denetim (`PreferenceSettings`,
          /ayarlar'ın Görünüm paneli) dizinin sonunda, grup başlığı diliyle.
          Aramada süzülen bir dizin değil, sabit bir blok: arama sürerken
          de yerinde. */}
      <section aria-labelledby="menu-gorunum" className={own.appearance}>
        <h2 id="menu-gorunum" className={`${polish.menuGroupTitle} ${own.groupTitle}`}>
          {t.settings.appearance}
        </h2>
        <Panel className="p-4 sm:p-5">
          <PreferenceSettings
            initialTheme={theme}
            initialLocale={locale}
            labels={{
              theme: t.settings.theme,
              themeLight: t.settings.themeLight,
              themeDark: t.settings.themeDark,
              language: t.settings.language,
            }}
          />
        </Panel>
      </section>

      {/* GitHub bandı burada YOK — sayfanın hemen altındaki alt bilgi zaten
          aynı bandı taşıyor ve iki kez göstermek gereksiz tekrar oluyordu. */}
    </MotionExperience>
  );
}
