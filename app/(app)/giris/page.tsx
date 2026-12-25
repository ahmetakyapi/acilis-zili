import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signInAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthScene } from "@/components/auth/AuthScene";
import { getI18n } from "@/lib/i18n";
import { withLocale } from "@/lib/i18n/routing";
import { emailConfigured } from "@/lib/email";

import { pageMetadata } from "@/lib/page-meta";

/* KİŞİSEL/OTURUM SAYFASI — DİZİNE GİRMEZ. robots.txt'te `Disallow` vardı ama
   o yalnızca taramayı engelliyor, indekslemeyi değil; üstelik engellenen bir
   sayfanın `noindex` etiketi hiç okunamıyordu. Engel kaldırıldı, etiket
   buraya kondu. */
export const generateMetadata = pageMetadata({
  path: "/giris",
  robots: { index: false, follow: false },
  tr: { title: "Giriş Yap", description: "Takip listelerine dönmek için giriş yap." },
  en: { title: "Sign In", description: "Sign in to get back to your watchlists." },
});

export default async function SignInPage(props: PageProps<"/giris">) {
  const [{ t, locale }, search, session] = await Promise.all([getI18n(), props.searchParams, auth()]);
  /* Girmiş okuyucu ana sayfaya — proxy'de değil burada, gerçek oturumla
     (20 Ekim): çerezin varlığı yetmez, ölü çerez kalıcı (proxy.ts, 2. iş). */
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
        title={t.auth.signInTitle}
        subtitle={t.auth.signInSubtitle}
        action={signInAction}
        submitLabel={t.auth.submitSignIn}
        submittingLabel={t.common.submitting}
        fields={[
          {
            name: "username",
            label: t.auth.identifier,
            type: "text",
            placeholder: t.auth.identifierPlaceholder,
            autoComplete: "username",
            errorKey: "username",
          },
          {
            name: "password",
            label: t.auth.password,
            type: "password",
            placeholder: "••••••••",
            autoComplete: "current-password",
            errorKey: "password",
          },
        ]}
        /* Şifre sıfırlama — yalnızca e-posta servisi bağlıyken (lib/email.ts).
           `?sifre=yenilendi`: sıfırlama eylemi buraya yönlendiriyor. */
        forgot={emailConfigured() ? { href: "/sifremi-unuttum", label: t.passwordReset.forgot } : undefined}
        initialNotice={search.sifre === "yenilendi" ? t.passwordReset.done : undefined}
        altText={t.auth.noAccount}
        altHref="/kayit"
        altLinkLabel={t.nav.signUp}
      />
    </>
  );
}
