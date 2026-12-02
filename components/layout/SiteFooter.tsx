import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Database,
  GithubLogo,
  Rss,
  ShieldCheck,
  TelegramLogo,
  TrendUp,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import { BellMark } from "@/components/brand/BellMark";
import { getI18n } from "@/lib/i18n";
import { emailConfigured } from "@/lib/email";
import { CONTACT_EMAIL, TELEGRAM_URL } from "@/lib/site";
import { ButtonLink } from "@/components/ui/primitives";
import styles from "./SiteFooter.module.css";

/**
 * Sayfa altı — künye ve bölüm dizini.
 *
 * Masthead'de yedi sekme ve "Daha Fazla" var; burası ekranların hepsini
 * tek bakışta sıralayan ikinci dizin, KVKK ve RSS de yalnızca burada. Mobilde
 * Menü sekmesinin altında aynı bağlantılar var, yani hiçbir ekran yalnızca
 * tek yoldan erişilebilir değil.
 *
 * 1 ARALIK 2026: KENDİ MODÜLÜNE GEÇTİ, DÖRT KAT OLDU (sahibinin sözü: "hem
 * header'ı hem footer'ı çok daha görsel ve iyi hale getirelim"). Önceki hâl
 * (ekran görüntüsüyle ölçüldü, 1440 açık tema): künye kartı 190 piksel,
 * yanındaki dizin 400 piksel boyundu, kartın altında ~210 piksel ölü alan
 * kalıyordu; üst çizgide marka degradesi vardı (degrade yalnız marka
 * karosunda, arayuz.md); "Yatırım Tavsiyesi Değildir" en dipte 12 piksellik
 * gri bir sözcüktü; dizin bağlantıları üzerine gelince 2 piksel kayıyordu
 * (hareket.md: kayma yalnız bağlantı okunda). Şimdi:
 *   1. Künye kartı dizinin boyunca uzanır; dibinde ikonlu yasal satır ve
 *      takip yolları (Telegram, RSS) — ölü alan işle doluyor.
 *   2. Dizin sütun başlıkları ikonlu ve okunur (13/600, eski 12'lik `.plate`).
 *   3. Veri kaynakları satırı (her sayfada; ana sayfa kendi dibinde aynı
 *      satırı bastığı için orada gizli — AppShell.tsx, `data-footer-sources`).
 *   4. Yasal satır: telif, KVKK, Hakkında, Yenilikler, İletişim; sağda imza.
 * Stil eski `UtilityExperience.module.css` → `.footer*` sınıflarındaydı;
 * o sınıflar artık kullanılmıyor (ortak dosya, ana oturuma bildirildi).
 *
 * 2 ARALIK 2026: TEK BANT (sahibinin sözü: "burayı da daha iyi, daha görsel
 * ele alalım; biraz kopuk duruyor birbirinden"). 1 Aralık hâlinde dört parça
 * dört ayrı zeminde duruyordu: kenarlıklı beyaz künye kartı, sayfa zemininde
 * kartsız dizin, kartın dışında kaynak satırı, en altta yasal satır; kartın
 * dibi ile dizinin dibi arasında sahte veride 1440'ta ~115 piksel (canlıda
 * Telegram çipiyle ~200) boş bant vardı. Şimdi:
 *   1. Alt bilginin TAMAMI tek tonlu yüzey (`--premium-surface`, üstten
 *      ışıklı kenar, `--radius-feature`); künye artık kart değil, bandın
 *      sol bloğu.
 *   2. Marka satırı ile sütun başlıkları AYNI başlık hattında (aynı yükseklik,
 *      aynı saç teli) — bant üstten bir cetvelle okunuyor.
 *   3. Haftanın Özeti + RSS (+ Telegram) tek "takip et" öbeği: gömük tonda
 *      bir karo, dibi dizinin son satırıyla aynı hatta (`margin-top: auto`).
 *   4. Yasal uyarı ve veri kaynakları bandın dibinde tek satır; yasal satır
 *      onun altında. İkisi saç teliyle ayrılıyor, ayrı zemin yok.
 * Ölçüm SiteFooter.module.css başında.
 */

const GITHUB_URL = "https://github.com/ahmetakyapi";

export async function SiteFooter() {
  const { t } = await getI18n();
  const digest = emailConfigured();

  const columns: { title: string; icon: typeof TrendUp; links: { href: string; label: string }[] }[] =
    [
      {
        title: t.footer.sectionMarket,
        icon: TrendUp,
        links: [
          { href: "/piyasalar", label: t.nav.markets },
          { href: "/sirketler", label: t.nav.companies },
          { href: "/tarama", label: t.screener.title },
          { href: "/makro", label: t.nav.macro },
          { href: "/bilancolar", label: t.nav.earnings },
          { href: "/teknik-analiz", label: t.technical.title },
          { href: "/takvim", label: t.nav.calendar },
          /* 14 Kasım SEO denetimi: iki cevap sayfası her sayfadan bir tık. */
          { href: "/abd-borsasi-saatleri", label: t.quickAnswers.hours },
          { href: "/abd-borsasi-tatil-gunleri", label: t.quickAnswers.holidays },
          { href: "/karsilastir", label: t.compare.title },
          { href: "/temalar", label: t.themes.eyebrow },
          { href: "/yatirimcilar", label: t.investors.eyebrow },
        ],
      },
      {
        title: t.footer.sectionRead,
        icon: BookOpenText,
        links: [
          { href: "/rehber", label: t.nav.guide },
          { href: "/mercek", label: t.nav.stories },
          { href: "/topluluk", label: t.community.feed.title },
          { href: "/haberler", label: t.nav.news },
          { href: "/bulten", label: t.footer.briefArchive },
          { href: "/sozluk", label: t.glossary.title },
          { href: "/vergi", label: t.nav.taxTool },
        ],
      },
      {
        title: t.footer.sectionAccount,
        icon: UserCircle,
        links: [
          { href: "/favoriler", label: t.nav.watchlist },
          { href: "/yazilarim", label: t.community.mine.title },
          { href: "/zil-raporu", label: t.bellReport.title },
          { href: "/portfoy", label: t.lira.portfolio.title },
          { href: "/ayarlar", label: t.nav.settings },
          { href: "/kvkk", label: t.footer.privacy },
        ],
      },
    ];

  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        {/* ---- Künye ----
             ESKİDEN künye tek başına sol sütunu tutuyordu ve altında 200
             piksellik boşluk vardı; sayfanın dibinde ayrıca "Açılış Zili"
             yazan dev, soluk bir ad duruyordu (17 Ekim, sahibinin itirazı:
             "çok kötü duruyor"). Dev ad kalktı; marka bloğu tonlu bir yüzey
             oldu ve boşluğu bir işle dolduruyor: pazar özetine abone olma
             yolu. Posta servisi kapalıysa (`emailConfigured`) çağrı hiç
             basılmaz — açılamayan bir postayı önermek tıklamayı yutmak.
             1 Aralık: kart dizinin boyunca uzanıyor, dibi yasal satır.
             2 Aralık: kart kalktı, blok bandın kendisinde; yasal uyarı
             bandın dibindeki kaynak satırına indi (aşağıda). */}
        <div data-ftr="brand" className={styles.brand}>
          {/* Marka bağlantısı en az 44 piksel; görünen işaret 36. Kabı
              sütun başlıklarıyla aynı cetvel (`.rule`, 2 Aralık). */}
          <div className={styles.rule}>
            <Link href="/" className={styles.brandLink}>
              <BellMark size={36} />
              <span className="display-ink display-ink-tight text-title font-bold tracking-[-0.03em]">
                {t.brand.name}
              </span>
            </Link>
          </div>
          <p className={styles.blurb}>{t.footer.blurb}</p>

          {/* TAKİP ET ÖBEĞİ (2 Aralık). Pazar özeti, RSS ve Telegram aynı
              soruya cevap veriyor ("buradan nasıl haberdar olurum") ama üç
              ayrı satırdaydı; artık tek gömük karoda, eylemler tek sırada.
              Telegram kanalı (24 Ekim) adres tanımlıysa; RSS eskiden "Okuma"
              sütununun dibinde düz bir bağlantıydı ve bir sayfa değil, bir
              abonelik yolu. Besleme XML döner: ön yükleme kapalı. Posta servisi
              kapalıysa (`data-bare`) karo çizilmez: tek RSS çipi koca gri bir
              karoda kırık bir boş durum gibi duruyordu (2 Aralık ölçümü). */}
          <div className={styles.follow} data-bare={digest ? undefined : true}>
            {digest ? (
              <div className={styles.followText}>
                <p className="text-read font-bold text-strong">{t.footer.digestTitle}</p>
                <p className="text-small leading-[19px] text-muted">{t.footer.digestHint}</p>
              </div>
            ) : null}
            <div className={styles.followActions}>
              {digest ? (
                <ButtonLink href="/ayarlar#e-posta" variant="primary" className={styles.cta}>
                  {t.footer.digestCta}
                  <ArrowRight weight="bold" size={14} aria-hidden className={styles.ctaArrow} />
                </ButtonLink>
              ) : null}
              <Link href="/feed.xml" prefetch={false} className={styles.chip}>
                <Rss weight="bold" size={15} aria-hidden />
                {t.footer.feed}
              </Link>
              {TELEGRAM_URL ? (
                <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={styles.chip}>
                  <TelegramLogo weight="fill" size={15} aria-hidden />
                  {t.telegram.channelLink}
                  <ArrowUpRight weight="bold" size={11} aria-hidden className={styles.chipArrow} />
                </a>
              ) : null}
            </div>
          </div>
        </div>

        {/* DİZİN TELEFONDA YOK (29 Kasım, Tur 9; sahibinin isteği: "her ekran
            mobilde çok iyi durmalı"). Telefonda alt çubuğun Menü sekmesi bu
            üç sütunun AYNISINI ikonlu ve açıklamalı veriyor ve her ekranda
            bir dokunuş uzakta; dizin her sayfanın dibine ~730 piksellik ikinci
            bir düz liste ekliyordu (390, canlı ana sayfa: 12.440 pikselin
            son 730'u). Bağlantılar DOM'da kalıyor (`hidden`, arama motoru
            izler); ≥ 640'ta değişen bir şey yok. Menü ekranında her
            genişlikte gizli (AppShell.tsx, `data-footer-dir`). */}
        <div data-footer-dir className={styles.directory}>
          {columns.map((column, index) => {
            /* HER YER İMİNİN ADI VAR. Üç sütun da adsız `<nav>` idi ve ekran
               okuyucunun yer imi listesinde yalnızca "navigation, navigation,
               navigation" görünüyordu (WCAG 1.3.1). Ad, ekranda duran sütun
               başlığından geliyor: ikisi hiçbir zaman ayrı düşemez. */
            const headingId = `footer-col-${index}`;
            const Icon = column.icon;
            return (
              <nav key={column.title} aria-labelledby={headingId} className={styles.column} data-wide={index === 0 || undefined}>
                <p id={headingId} className={`${styles.rule} ${styles.head}`}>
                  <Icon weight="duotone" size={16} aria-hidden />
                  {column.title}
                </p>
                {/* Piyasa on iki bağlantı: geniş ekranda kendi içinde iki
                    sütun (6 + 6), en uzun sütun Okuma'nın yedisi. */}
                <ul className={styles.links}>
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={styles.link}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </div>
      </div>

      {/* ---- Bandın dibi (2 Aralık): güven satırı + yasal satır ----
           Ayrı zemin ya da kart yok; bandın içinde saç teliyle ayrılıyor. */}
      <div className={styles.floor}>
        <div className={styles.meta}>
          {/* YASAL UYARI. 1 Aralık'ta kartın dibine çıkmıştı (en dipteki 12
              piksellik gri satırda kayboluyordu). 2 Aralık: bandın dibinde,
              kaynak satırıyla aynı hatta; ikisi birlikte "bu sayılara nasıl
              bakmalıyım" sorusunu cevaplıyor. İkonlu, 14/600, güçlü mürekkep. */}
          <p className={styles.disclaimer}>
            <ShieldCheck weight="duotone" size={17} aria-hidden />
            {t.footer.disclaimer}
          </p>

          {/* VERİ KAYNAKLARI (1 Aralık). Sayfaların veri damgası kaynağı tek tek
              söylüyor; burası bütün sitenin kaynak künyesi. Metin ana sayfanın
              dibindeki satırla AYNI anahtar (`today.sourceLine`) — orada zaten
              basıldığı için ana sayfada gizli (AppShell.tsx). Kaynakların uzun
              anlatısı Hakkında sayfasında; satır oraya gider. */}
          <Link href="/hakkinda" data-footer-sources className={styles.sources}>
            <Database weight="duotone" size={16} aria-hidden />
            <span>{t.today.sourceLine}</span>
          </Link>
        </div>

        {/* ---- Yasal satır + geliştirici imzası ----
             Telefonda bağlantılar iki sütunlu ızgara, her biri 44 piksel (10
             Kasım telefon turu: sarılan satırda görünmez alanlar üst üste
             biniyordu). Geniş ekranda tek satır, imza sağda. */}
        <div className={styles.base}>
          <ul className={styles.legal}>
            <li>
              <Link href="/kvkk" className={styles.legalLink}>
                {t.footer.privacy}
              </Link>
            </li>
            {/* Hakkında yasal satırda, KVKK'nın yanında: ikisi de "bu siteye ne
                kadar güvenebilirim" sorusunu cevaplıyor (kvkk/page.tsx başı). */}
            <li>
              <Link href="/hakkinda" className={styles.legalLink}>
                {t.about.footerLink}
              </Link>
            </li>
            {/* Yenilikler (25 Ekim): bir ekran değil, sitenin kendisi hakkında. */}
            <li>
              <Link href="/yenilikler" className={styles.legalLink}>
                {t.changelog.title}
              </Link>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={styles.legalLink}>
                {t.footer.contact}
              </a>
            </li>
          </ul>
          <span className={styles.copyright}>{t.footer.copyright}</span>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className={styles.sign}>
            <GithubLogo weight="fill" size={15} aria-hidden />
            {t.footer.builtBy}
          </a>
        </div>
      </div>
    </footer>
  );
}
