import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signUpAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthScene } from "@/components/auth/AuthScene";
import { getI18n } from "@/lib/i18n";
import { withLocale } from "@/lib/i18n/routing";

import { pageMetadata } from "@/lib/page-meta";

/* KİŞİSEL/OTURUM SAYFASI — DİZİNE GİRMEZ. robots.txt'te `Disallow` vardı ama
   o yalnızca taramayı engelliyor, indekslemeyi değil; üstelik engellenen bir
   sayfanın `noindex` etiketi hiç okunamıyordu. Engel kaldırıldı, etiket
   buraya kondu. */
export const generateMetadata = pageMetadata({
  path: "/kayit",
  robots: { index: false, follow: false },
  tr: { title: "Hesap Oluştur", description: "Kendi takip listeni kurmak için hesap aç." },
  en: { title: "Create Account", description: "Create an account to build your own watchlist." },
});

export default async function SignUpPage(props: PageProps<"/kayit">) {
  const [{ t, locale }, search, session] = await Promise.all([getI18n(), props.searchParams, auth()]);
  /* Girmiş okuyucu ana sayfaya — gerekçe giris/page.tsx (20 Ekim). */
  if (session?.user) redirect(withLocale("/", locale));
  const continueTo =
    typeof search.devam === "string" ? search.devam : undefined;

  return (
    <>
      <AuthForm
        showPasswordLabel={t.auth.showPassword}
        hidePasswordLabel={t.auth.hidePassword}
        continueTo={continueTo}
        scene={<AuthScene />}
        pitchBody={t.auth.pitchBody}
        features={[
          t.auth.featureLists,
          t.auth.featureAlerts,
          t.auth.featureBrief,
          t.auth.featureFree,
        ]}
        privacyNote={t.auth.privacyNote}
        title={t.auth.signUpTitle}
        subtitle={t.auth.signUpSubtitle}
        action={signUpAction}
        submitLabel={t.auth.submitSignUp}
        submittingLabel={t.common.submitting}
        fields={[
          {
            name: "username",
            label: t.auth.username,
            type: "text",
            placeholder: t.auth.usernamePlaceholder,
            autoComplete: "username",
            errorKey: "username",
          },
          {
            name: "email",
            label: t.auth.email,
            type: "email",
            placeholder: t.auth.emailPlaceholder,
            autoComplete: "email",
            errorKey: "email",
          },
          {
            name: "password",
            label: t.auth.password,
            type: "password",
            placeholder: t.auth.passwordPlaceholder,
            autoComplete: "new-password",
            errorKey: "password",
          },
          {
            name: "passwordConfirm",
            label: t.auth.passwordConfirm,
            type: "password",
            placeholder: "••••••••",
            autoComplete: "new-password",
            errorKey: "passwordConfirm",
          },
        ]}
        altText={t.auth.hasAccount}
        altHref="/giris"
        altLinkLabel={t.nav.signIn}
      />
    </>
  );
}
