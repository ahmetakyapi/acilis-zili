import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import polish from "@/components/motion/UtilityExperience.module.css";
import styles from "./Settings.module.css";
import NextLink from "next/link";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { redirect } from "next/navigation";
import {
  BellRinging,
  EnvelopeSimple,
  IdentificationCard,
  Palette,
  SpeakerHigh,
  User,
  UserCircle,
  ShieldCheck,
  SignOut,
  SlidersHorizontal,
} from "@phosphor-icons/react/dist/ssr";
import { auth } from "@/auth";
import { SignOutForm } from "@/components/auth/SignOutForm";
import { DeleteAccount } from "@/components/auth/DeleteAccount";
import { ChangePassword } from "@/components/auth/ChangePassword";
import { AvatarPicker } from "@/components/auth/AvatarPicker";
import { DataExportLinks } from "@/components/auth/DataExportLinks";
import { ProfileSettings } from "@/components/auth/ProfileSettings";
import { getUserAvatar } from "@/lib/avatar-data";
import { getProfileSettings } from "@/lib/profile-data";
import { PROFILE_DEFAULTS } from "@/lib/profiles";
import { PushSettings } from "@/components/notifications/PushSettings";
import { EmailSettings } from "@/components/notifications/EmailSettings";
import { getEmailPrefs } from "@/lib/email-notify";
import { getNotificationPrefs } from "@/lib/notification-prefs";
import { getPushPrefs } from "@/lib/push-prefs";
import { getUserSubscriptions, pushPublicKey } from "@/lib/push";
import { PreferenceSettings } from "@/components/layout/preference-controls";
import { BellSoundToggle } from "@/components/sound/BellSoundToggle";
import { Panel, PanelHeader, PageHeader } from "@/components/ui/primitives";
import { getI18n, getTheme } from "@/lib/i18n";
import { pageMetadata } from "@/lib/page-meta";

/* Künye sabit Türkçeydi; sayfa zaten oturuma bağlı olduğu için dizine de
   girmemeli. */
export const generateMetadata = pageMetadata({
  path: "/ayarlar",
  robots: { index: false, follow: false },
  tr: {
    title: "Ayarlar",
    description: "Hesap, dil ve tema tercihlerin.",
  },
  en: {
    title: "Settings",
    description: "Your account, language and theme preferences.",
  },
});

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/giris?devam=/ayarlar");

  const [{ locale, t }, theme, avatar, push, profile, prefs, emailPrefs, pushKinds] = await Promise.all([
    getI18n(),
    getTheme(),
    session.user.id ? getUserAvatar(session.user.id) : Promise.resolve(null),
    session.user.id ? getUserSubscriptions(session.user.id) : Promise.resolve({ available: false, subscriptions: [] }),
    session.user.id ? getProfileSettings(session.user.id) : Promise.resolve(null),
    session.user.id
      ? getNotificationPrefs(session.user.id)
      : Promise.resolve({ available: false, earningsReminder: false }),
    session.user.id
      ? getEmailPrefs(session.user.id)
      : Promise.resolve({ available: false, alerts: false, weekly: false, confirmed: false, pending: false }),
    session.user.id ? getPushPrefs(session.user.id) : Promise.resolve(null),
  ]);
  const username = session.user.name ?? "";
  const initials = username.slice(0, 2).toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US");

  // Hesap silme dizinde öne çıkmaz. Koşullu panellerin bağlantısı da
  // panelle birlikte gelir. Dışarıdan kullanılan iki çapa değişmez.
  const links = [
    { id: "hesap", title: t.settings.account, Icon: User },
    { id: "ikon", title: t.settings.avatarTitle, Icon: UserCircle },
    { id: "profil", title: t.profile.settings.title, Icon: IdentificationCard },
    { id: "gorunum", title: t.settings.appearance, Icon: Palette },
    { id: "ses", title: t.daySignature.sound.panelTitle, Icon: SpeakerHigh },
    ...(push.available ? [{ id: "bildirimler", title: t.notifications.title, Icon: BellRinging }] : []),
    ...(emailPrefs.available ? [{ id: "e-posta", title: t.emailNotify.settings.title, Icon: EnvelopeSimple }] : []),
    { id: "veriler", title: t.settings.privacyTitle, Icon: ShieldCheck },
  ];

  return (
    <MotionExperience className={`${polish.page} ${styles.shell} mx-auto w-full`}>
      <ScrollProgress />
      <PageHeader title={t.settings.title} />
      <nav className={styles.menu} aria-label={t.settings.title}>
        {links.map(({ id, title, Icon }) => (
          <a key={id} href={`#${id}`}>
            <Icon aria-hidden size={19} weight="duotone" />
            {title}
          </a>
        ))}
      </nav>

      <div className={`${polish.settings} ${styles.panels}`}>

      <Panel id="hesap">
        <PanelHeader title={t.settings.account} />
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{t.auth.username}</dt>
              <dd className="font-medium text-strong">{username}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{t.auth.email}</dt>
              <dd className="text-body">{session.user.email}</dd>
            </div>
          </dl>

          {/* ŞİFRE DEĞİŞTİRME (9 Ekim) — hesabın kendi panelinde, çıkışın üstünde. */}
          <div className="border-t border-line-soft pt-3">
            <ChangePassword labels={t.passwordChange} />
          </div>

          {/* Zeminsiz çıkış butonu metni panelin hattında, telefonda 44
              piksel (29 Kasım, Görsel Tur 9): dolgu 12 olduğu için ikon x=49'da
              başlıyordu, öteki metinler x=35'te; boy 40'tı (390, `olc.mjs`). */}
          <SignOutForm className="border-t border-line-soft pt-3">
            <button
              type="submit"
              className="-ml-3 inline-flex h-11 items-center gap-2 rounded-(--radius-md) px-3 text-sm font-medium text-body transition-colors hover:bg-surface-elevated hover:text-strong sm:h-10"
            >
              <SignOut weight="duotone" size={16} />
              {t.nav.signOut}
            </button>
          </SignOutForm>

        </div>
      </Panel>

      {/* PROFİL KAROSU (26 Eylül). Hesap başlıkta baş harflerle duruyordu;
          okuyucu artık sitenin kendi çizdiği on altı ikondan birini ve
          yedi renkten birini seçiyor (components/brand/AvatarIcon.tsx).
          Seçim hesabın kendisinde saklanıyor, yani her cihazda aynı. */}
      <Panel id="ikon">
        <PanelHeader title={t.settings.avatarTitle} />
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
          <p className="text-small leading-relaxed text-body">{t.settings.avatarHint}</p>
          <AvatarPicker
            initial={avatar ?? { icon: null, color: "blue" }}
            /* Baş harfler KODDA büyütülüyor: CSS `uppercase` Türkçe `i`yi
               `I` yapıyor, `İ` değil. */
            initials={initials}
            username={username}
            labels={{
              initials: t.settings.avatarInitials,
              icon: t.settings.avatarIconLabel,
              color: t.settings.avatarColorLabel,
              saved: t.settings.avatarSaved,
              failed: t.settings.avatarFailed,
              names: t.settings.avatarNames,
              colors: t.settings.avatarColors,
            }}
          />
        </div>
      </Panel>

      {/* HERKESE AÇIK PROFİL (15 Ekim) — varsayılan gizli; satır yoksa
          varsayılanlar basılır ve ilk kayıt satırı açar. Görünürlük KVKK'da
          açık rıza olarak sayılı (content/legal.ts); tablo yokken kaydetme
          "şu an kaydedilemiyor" der (app/actions/profile.ts). */}
      <Panel id="profil">
        <PanelHeader title={t.profile.settings.title} />
        <div className="px-4 py-4 sm:px-5">
          <ProfileSettings
            initial={profile ?? PROFILE_DEFAULTS}
            username={username}
            labels={t.profile.settings}
          />
        </div>
      </Panel>

      {/* GÖRÜNÜM. Künye "dil ve tema tercihlerin" diyordu ve ikisi de yalnızca
          başlıktaki avatarın altındaki panelde duruyordu; tercihi arayan
          okuyucu ayarlara geliyor ve bulamıyordu. Denetimler hesap
          menüsüyle AYNI kod (components/layout/preference-controls.tsx). */}
      <Panel id="gorunum">
        <PanelHeader title={t.settings.appearance} />
        <div className="px-4 py-4 sm:px-5">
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
        </div>
      </Panel>

      {/* SES (24 Ekim) — zil sesi, varsayılan kapalı. Tercih tarayıcıda
          (oturumsuz okuyucu hesap menüsünden açıyor); gerekçe
          components/sound/bell-sound.ts. */}
      <Panel id="ses">
        <PanelHeader title={t.daySignature.sound.panelTitle} />
        <div className="px-4 py-4 sm:px-5">
          <BellSoundToggle labels={t.daySignature.sound} />
        </div>
      </Panel>

      {/* BİLDİRİMLER (9 Ekim) — fiyat alarmının telefona ulaşan yolu.
          Tablo yoksa (migration 0028 uygulanmamış) panel hiç basılmıyor;
          anahtar yoksa basılıyor ama "bu sunucuda kapalı" diyor. Çapa
          `#bildirimler`: alarm sayfasındaki ipucu buraya bağlanıyor. */}
      {push.available && (
        <Panel id="bildirimler">
          <PanelHeader title={t.notifications.title} />
          <div className="px-4 py-4 sm:px-5">
            <PushSettings
              publicKey={pushPublicKey()}
              devices={push.subscriptions.length}
              earnings={prefs.available ? { enabled: prefs.earningsReminder } : null}
              kinds={pushKinds?.available ? pushKinds.prefs : null}
              kindLabels={t.pushPrefs}
              labels={t.notifications}
            />
          </div>
        </Panel>
      )}

      {/* E-POSTA BİLDİRİMLERİ (16 Ekim) — alarm postası ve pazar özeti.
          E-posta servisi kapalıysa ya da tablo yoksa (migration 0036) panel
          basılmaz. Çapa `#e-posta`: postaların altındaki "E-posta
          Tercihleri" bağlantısı buraya iner. */}
      {emailPrefs.available && (
        <Panel id="e-posta">
          <PanelHeader title={t.emailNotify.settings.title} />
          <div className="px-4 py-4 sm:px-5">
            <EmailSettings email={session.user.email ?? ""} initial={emailPrefs} labels={t.emailNotify.settings} />
          </div>
        </Panel>
      )}

      {/* Yönetim paneli — yalnızca yetkili hesapta. Menüde de var ama oraya
          ulaşmak için başlıktaki avatarı açmak gerekiyor; ayarlar sayfası
          hesapla ilgili her şeyin toplandığı yer ve panel de hesabın bir
          yetkisi. Etiket sözlüğe girmiyor: panelin kendisi yalnızca Türkçe
          (gerekçe components/admin/AdminUI.tsx'te). */}
      {session.user.role === "admin" && (
        <Panel>
          <PanelHeader title="Yönetim" />
          <div className="px-4 py-4 sm:px-5">
            {/* Dil öneksiz: panel yalnızca Türkçe. `/en/admin` de açılır (proxy
                öneki düşürüyor) ama panelin kendi bağlantıları öneksiz ve
                okuyucu ilk tıklamada Türkçe adrese geçerdi. */}
            <NextLink
              href="/admin"
              className="inline-flex min-h-11 w-fit items-center gap-2 text-base font-semibold text-primary transition-colors hover:text-primary-hover sm:min-h-10"
            >
              <SlidersHorizontal weight="duotone" size={16} />
              Yönetim Paneline Git
            </NextLink>
          </div>
        </Panel>
      )}

      <Panel id="veriler">
        <PanelHeader title={t.settings.privacyTitle} />
        <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
          <p className="text-base leading-relaxed text-body">
            {t.settings.privacyHint}
          </p>
          <Link
            href="/kvkk"
            className="tap-44 inline-flex w-fit items-center gap-2 text-base font-semibold text-primary transition-colors hover:text-primary-hover"
          >
            <ShieldCheck weight="duotone" size={16} />
            {t.settings.privacyLink}
          </Link>

          {/* VERİLERİMİ İNDİR (28 Eylül) — gerekçe ve yerleşim bileşende. */}
          <DataExportLinks
            labels={{ title: t.dataExport.title, hint: t.dataExport.hint, json: t.dataExport.json, csv: t.dataExport.csv }}
          />
        </div>
      </Panel>

      {/* HESAP SİLME KENDİ BÖLGESİNDE, SAYFANIN DİBİNDE.
          Hesap panelinin içinde, "Çıkış Yap" düğmesinin hemen altında
          duruyordu: ikisi de hesapla ilgili bir eylem, alt alta, aynı
          kartta — okuyucu çıkış yapmak isterken silmeye basmaktan
          korkuyordu. Üstelik silme düğmesi bir kademe KÜÇÜKTÜ (`sm`), yani
          daha tehlikeli olan eylem daha zor nişan alınıyordu.
          Geri alınamayan eylem, geri alınabilir olanla aynı kutuda
          durmamalı: kendi paneli, sayfanın en altında ve tam ölçüde. */}
      <Panel className="border-down/30">
        <PanelHeader title={t.settings.deleteTitle} />
        <div className="px-4 py-4 sm:px-5">
          <DeleteAccount
            username={username}
            labels={{
              hint: t.settings.deleteHint,
              open: t.settings.deleteOpen,
              confirmLabel: t.settings.deleteConfirmLabel,
              confirmHint: t.settings.deleteConfirmHint,
              passwordLabel: t.auth.password,
              submit: t.settings.deleteSubmit,
              cancel: t.common.cancel,
              warning: t.settings.deleteWarning,
            }}
          />
        </div>
      </Panel>

      </div>
    </MotionExperience>
  );
}
