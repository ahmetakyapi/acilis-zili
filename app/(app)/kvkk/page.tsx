import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import polish from "@/components/motion/UtilityExperience.module.css";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ArticleBody } from "@/components/article/ArticleBody";
import { LEGAL_UPDATED, disclaimerMd, privacyMd } from "@/content/legal";
import { getI18n } from "@/lib/i18n";
import { formatEtDateLong } from "@/lib/utils";
import { pageMetadata } from "@/lib/page-meta";
import { CONTACT_EMAIL } from "@/lib/site";
import styles from "./kvkk.module.css";

/**
 * KVKK aydınlatma metni ve sorumluluk reddi.
 *
 * Tek sayfada iki metin: gizlilik ve sorumluluk reddi. Ayrı sayfalara
 * bölmedik çünkü ikisi de aynı soruyu cevaplıyor — "bu siteye ne kadar
 * güvenebilirim". Metin sütunu rehber yazılarıyla aynı genişlikte (720px);
 * yasal metnin okunmaz olmasının teknik bir sebebi yok.
 */

export const generateMetadata = pageMetadata({
  path: "/kvkk",
  tr: {
    title: "KVKK ve Gizlilik",
    description:
      "Açılış Zili'nde hangi kişisel veri neden işleniyor, nereye gidiyor ve hangi haklara sahipsin.",
  },
  en: {
    title: "Privacy",
    description:
      "What personal data Açılış Zili processes, why, where it goes and what rights you have.",
  },
});

export default async function PrivacyPage() {
  const { locale, t } = await getI18n();

  return (
    <MotionExperience>
    <ScrollProgress />
    <article className={`${polish.legal} mx-auto flex w-full flex-col gap-7`}>
      <header className="flex flex-col gap-3">
        <h1 className="display-ink w-fit text-subdisplay font-bold leading-[1.12] tracking-[var(--track-display)] sm:text-display">
          {t.legal.privacyTitle}
        </h1>
        <p className="numeral text-small text-muted">
          {t.legal.updatedAt} {formatEtDateLong(LEGAL_UPDATED, locale)}
        </p>
      </header>

      <hr className="border-t border-line" aria-hidden />

      <div className={styles.body}>
        <ArticleBody markdown={privacyMd(locale)} locale={locale} />
      </div>

      <hr className="mt-4 border-t border-line" aria-hidden />

      <section className="flex flex-col gap-7">
        <header className="flex flex-col gap-3">
          <h2 className="display-ink w-fit text-heading font-semibold leading-[1.14] tracking-[var(--track-display)] sm:text-subdisplay">
            {t.legal.disclaimerTitle}
          </h2>
        </header>
        <div className={styles.body}>
          <ArticleBody markdown={disclaimerMd(locale)} locale={locale} />
        </div>
      </section>

      {/* İki bağlantı 18 piksellik metin kutularıydı — dokunma hedefi
          turlarında atlanmış son yer. `.tap-44` burada da yanlış araç:
          kap SARIYOR ve görünmez genişletme alt satırdaki bağlantıyı
          kapardı (aynı ölçüm kaynak künyelerinde yapıldı). Doğru araç
          gerçek yükseklik; dikey aralık da ona göre. */}
      <footer className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-5 text-small">
        <Link
          href="/ayarlar"
          className="inline-flex min-h-11 items-center font-semibold text-primary sm:min-h-8"
        >
          {t.legal.manageAccount}
        </Link>
        {/* Başvuru kanalı e-posta (15 Ekim); GitHub metinde ikinci yol. */}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex min-h-11 items-center font-semibold text-primary sm:min-h-8"
        >
          {t.legal.contact} · {CONTACT_EMAIL}
        </a>
      </footer>
    </article>
    </MotionExperience>
  );
}
