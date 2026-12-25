"use client";

import Image from "next/image";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { MotionExperience } from "@/components/motion/PremiumMotion";
import { InkCanvas } from "@/components/ink/InkCanvas";
import styles from "./AuthExperience.module.css";
import { useActionState, useEffect, useRef, useState } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import type { AuthFormState } from "@/app/actions/auth";
import type { InkSceneName } from "@/lib/ink/scenes";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { EASE_BRAND } from "@/lib/motion";

/**
 * Özellik satırlarının mürekkep glifleri — `features` dizisinin SIRASIYLA
 * (giriş ve kayıt sayfası aynı dört özelliği aynı sırada veriyor): takip
 * listesi, bilançolar, bülten, ücretsiz. "01-04" numara rozetlerinin yerine:
 * numara olmayan bir sırayı söylüyordu, işaret özelliğin kendisini söylüyor.
 * Listede karşılığı olmayan satır numarasını korur.
 */
const FEATURE_GLYPHS: readonly InkSceneName[] = ["glyphHeart", "glyphLedger", "glyphPress", "glyphFree"];
/** Glifler sırayla çiziliyor: bir öncekinin yarısı bitmişken sıradaki başlıyor. */
const GLYPH_STAGGER = 0.22;

type Field = {
  name: string;
  label: string;
  type: string;
  placeholder: string;
  autoComplete?: string;
  errorKey: AuthFormState["field"];
};

type AuthFormProps = {
  pitchTitle: string;
  pitchBody: string;
  features: string[];
  privacyNote: string;
  title: string;
  showPasswordLabel: string;
  hidePasswordLabel: string;
  subtitle: string;
  fields: Field[];
  submitLabel: string;
  /** Gönderim sürerken düğmede yazan metin. */
  submittingLabel: string;
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  altText: string;
  altHref: string;
  altLinkLabel: string;
  /** Giriş sonrası dönülecek yol — sunucu tarafında ayrıca doğrulanır. */
  continueTo?: string;
  /** Formla gönderilen sabit değerler (sıfırlama bağlantısının anahtarı). */
  hidden?: Record<string, string>;
  /** Sayfa açılırken gösterilen not — "şifren yenilendi" (giriş sayfası). */
  initialNotice?: string;
  /** Şifre alanının altındaki "Şifremi Unuttum" — e-posta bağlıysa. */
  forgot?: { href: string; label: string };
};

/**
 * Giriş/kayıt — mockup 4j'deki iki kolonlu bölünme: solda ürünün ne yaptığı,
 * sağda form. Marka işareti masthead'de zaten duruyor, kartın tepesinde
 * tekrarlanmaz.
 *
 * Mockup'ta görünen "Google ile devam et" ve "Beni hatırla" burada YOK —
 * kurulu değiller ve çalışmayan düğme çizmek tasarıma uymaktan daha kötü.
 * "Şifremi Unuttum" aynı kuralla geldi (9 Ekim): yalnızca e-posta servisi
 * bağlıyken (`forgot`, lib/email.ts) basılıyor.
 */
export function AuthForm({
  pitchTitle,
  pitchBody,
  features,
  privacyNote,
  title,
  showPasswordLabel,
  hidePasswordLabel,
  subtitle,
  fields,
  submitLabel,
  submittingLabel,
  action,
  altText,
  altHref,
  altLinkLabel,
  continueTo,
  hidden,
  initialNotice,
  forgot,
}: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, initialNotice ? { notice: initialNotice } : {});

  /* "HAYIR" SALLANMASI. Reddedilen bir denemede hata satırı ve kırmızı
     kenar tek karede beliriyordu; İKİNCİ yanlış denemede ise ekranda hiçbir
     şey değişmiyordu — mesaj zaten oradaydı ve okuyucu formun tepki verip
     vermediğini anlayamıyordu. Eylem her dönüşte YENİ bir durum nesnesi
     veriyor, yani metin aynı olsa da efekt koşuyor: alan hatasında yalnız o girdi, genel
     hatada kart kısa, sönen bir yatay sallanma yapıyor. İlk çizimde durum boş
     ({}), sallanma yok. Hareketi azaltan okuyucuda yok; hata satırı ve
     kenar rengi yine söylüyor. */
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    if (!state.error || !card) return;
    // Hatalı alana ve bağlı açıklamasına hareket kapalıyken de dön.
    const field = card.querySelector<HTMLInputElement>('input[aria-invalid="true"]');
    field?.focus();
    const target = field?.parentElement ?? card;
    if (typeof target.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const shake = target.animate(
      [
        { transform: "none" },
        { transform: "translate3d(-4px,0,0)" },
        { transform: "translate3d(3px,0,0)" },
        { transform: "translate3d(-2px,0,0)" },
        { transform: "translate3d(1px,0,0)" },
        { transform: "none" },
      ],
      { duration: 280, easing: EASE_BRAND },
    );
    return () => shake.cancel();
  }, [state]);
  /* YAZILAN SİLİNMEZ (25 Aralık 2026). React eylem dönünce formu
     `defaultValue`ya sıfırlıyor; şifre dışındaki alanlar burada tutulup geri
     veriliyor. Şifre bilerek boş döner. */
  const [kept, setKept] = useState<Record<string, string>>({});
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  return (
    <MotionExperience className={styles.layout}>
      {/* ---- TEK SÜTUN, FORM ORTADA (26 Eylül) ----
           İki sütunluydu: solda tanıtım, sağda form. Form kısa kaldığı için
           sağ üstte küçük bir kutu gibi duruyor, sayfanın ağırlığı sola
           kayıyordu (ekran görüntüsüyle bildirildi). Artık sırası: karşılama
           (zil, başlık, gün şeridi) → ORTADA form → formun altında özellik
           şeridi. Form her genişlikte ilk ekranda (1280×860'ta kartın dibi
           ~700 piksel, 390×844'te ~680); eski mobil kuralın ("Giriş Yap"a
           basan biri formu arıyor) istediği de buydu. */}
      <div className={styles.intro}>
        {/* KARŞILAMA: zil iki kez çalıp selam veriyor, yanında pirinç bir
            kalp — hesabın okuyucuya verdiği asıl şey takip listesi
            (lib/ink/scenes.ts → hello). */}
        {/* Karşılama filmi artık yalnız rota yüklenirken oynar. Form
            beklemeden görünür, gün şeridi tek hareketli çizimdir. */}
        <Image src="/art/acilis-zili.webp" width={80} height={80} alt="" unoptimized className={styles.scene} />
        {/* Başlık DEĞİL, künye cümlesi: sayfanın başlığı formun "Giriş
            Yap"ı (h1). Bu satır h2 iken belgede h1'den ÖNCE geliyordu ve
            anahat ters okunuyordu. Sayfa başlıklarının imzasıyla
            (title-rise) maskeden yükseliyor. */}
        <p className={cn("display-ink", styles.title)}>
          {pitchTitle}
        </p>
        {/* GÜN ŞERİDİ: başlığın söylediği anı çiziyor — kuru fırçayla bir
            seans şeridi, saat çentikleri ve açılış anına basılan pirinç zil
            (lib/ink/scenes.ts → dayStrip). */}
        <InkCanvas scene="dayStrip" seed={5} delay={0.45} className={styles.strip} />
      </div>

      <div ref={cardRef} className={styles.formCard}>
        {/* ELLE ÇİZİLMİŞ KENAR: kartın çerçevesi mürekkeple kendini çiziyor
            (lib/ink/scenes.ts → cardFrame). CSS kenarlığı altta soluk
            kalıyor; JavaScript yokken kart çerçevesiz olmuyor. */}
        <InkCanvas scene="cardFrame" seed={8} delay={0.25} className={styles.frame} />
        {/* The form action is the page heading, including the form-first mobile layout. */}
        <h1>
          {title}
        </h1>
        <p className="mt-2 text-base text-body">{subtitle}</p>

        <form
          action={formAction}
          className="mt-6 flex flex-col gap-4"
          onSubmit={(event) => {
            if (pending) return event.preventDefault();
            const data = new FormData(event.currentTarget);
            setKept(Object.fromEntries(fields.filter((f) => f.type !== "password").map((f) => [f.name, String(data.get(f.name) ?? "")])));
          }}
        >
          {/* Hedef gizli alanla taşınır; sunucu tarafı ayrıca doğrular —
              istemciden gelen bir yola körlemesine yönlendirmek yok. */}
          {continueTo && (
            <input type="hidden" name="devam" value={continueTo} />
          )}
          {hidden && Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {fields.map((field) => {
            const hasError = state.field === field.errorKey;
            return (
              <div key={field.name} className={styles.field}>
                <label htmlFor={`auth-${field.name}`}>
                  {field.label}
                </label>
                <div className={styles.inputWrap} data-password={field.type === "password"}>
                <input
                  id={`auth-${field.name}`}
                  name={field.name}
                  type={field.type === "password" && visiblePasswords[field.name] ? "text" : field.type}
                  defaultValue={field.type === "password" ? undefined : kept[field.name]}
                  required
                  placeholder={field.placeholder}
                  autoComplete={field.autoComplete}
                  /* Kullanıcı adı ve e-posta alanlarında OTOMATİK BÜYÜTME
                     KAPALI. Mobil klavye ilk harfi kendiliğinden büyütüyordu
                     ve Türkçe klavyede o harf "İ" olduğunda kayıt "kullanıcı
                     adı biçimi" hatası veriyor, giriş ise eşleşmiyordu
                     (normalizasyon lib/utils.ts'te; bu da aynı sorunun
                     kaynağını kesiyor). Şifre alanına dokunulmuyor —
                     orada büyük harf kullanıcının tercihidir. */
                  autoCapitalize={field.type === "password" ? undefined : "none"}
                  autoCorrect={field.type === "password" ? undefined : "off"}
                  aria-invalid={hasError || undefined}
                  /* Hata metni alana BAĞLANIYOR. Bağlanmadan önce ekran
                     okuyucu alana odaklandığında yalnızca etiketi duyuyor,
                     "şifre en az 8 karakter olmalı" satırını hiç görmüyordu. */
                  aria-describedby={hasError ? `${field.name}-hata` : undefined}
                  className={cn(
                    "h-11 rounded-md border bg-overlay-surface px-3.5 text-sm text-strong outline-none transition-shadow placeholder:text-muted focus:border-primary/50 focus:shadow-[0_0_0_3px_var(--primary-tint)]",
                    hasError ? "border-down" : "border-line-strong",
                  )}
                />
                {field.type === "password" && <button
                  type="button"
                  className={styles.visibility}
                  aria-label={visiblePasswords[field.name] ? hidePasswordLabel : showPasswordLabel}
                  aria-pressed={Boolean(visiblePasswords[field.name])}
                  aria-controls={`auth-${field.name}`}
                  onClick={() => setVisiblePasswords((current) => ({ ...current, [field.name]: !current[field.name] }))}
                >
                  {visiblePasswords[field.name] ? <EyeSlash size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>}
                </div>
                {hasError && (
                  <span id={`${field.name}-hata`} className={cn("text-xs text-down", styles.errorIn)}>
                    {state.error}
                  </span>
                )}
              </div>
            );
          })}

          {/* "Şifremi Unuttum" şifre alanının dibinde, sağda: aranan yer orası. */}
          {forgot && (
            <Link
              href={forgot.href}
              className="-mt-2 inline-flex min-h-11 items-center self-end text-small font-semibold text-primary hover:text-primary-hover"
            >
              {forgot.label}
            </Link>
          )}

          {state.notice && !state.error && (
            <p role="status" className={cn("rounded-md bg-up-wash px-3.5 py-2.5 text-sm leading-relaxed text-strong", styles.errorIn)}>
              {state.notice}
            </p>
          )}

          {state.field === "form" && state.error && (
            /* CANLI BÖLGE. Sunucu eylemi dönünce sayfa yeniden çizilmiyor,
               yalnızca bu satır beliriyordu: ekran okuyucu kullanıcısı "Giriş
               Yap"a bastıktan sonra hiçbir şey duymuyor, formun neden
               gönderilmediğini anlamıyordu. Aynı desen hesap silmede zaten
               doğru yazılmıştı. */
            <p
              role="alert"
              className={cn("rounded-md bg-down-wash px-3.5 py-2.5 text-sm text-down", styles.errorIn)}
            >
              {state.error}
            </p>
          )}

          {/* BEKLEME GÖRÜNÜYOR. Düğme yalnızca `disabled` oluyor ve
              soluklaşıyordu; metin değişmiyor, dönen bir gösterge yoktu.
              Kayıtta bcrypt 12 tur artı iki veritabanı sorgusu çalışıyor,
              yani bekleme yüzlerce milisaniye — kullanıcı formun donduğunu
              sanıp tekrar tıklıyor, tıklama engelli olduğu için hiçbir şey
              olmuyor ve "bozuk" hissi büyüyordu. */}
          <Button type="submit" aria-disabled={pending || undefined} size="lg" className="mt-2 aria-disabled:opacity-60">
            {pending && (
              <span
                aria-hidden
                className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            )}
            {pending ? submittingLabel : submitLabel}
          </Button>
        </form>

        <p className="mt-5 border-t border-line pt-4 text-base text-muted">
          {altText}{" "}
          {/* Cümle içinde ama dokunulabilir: 16px yüksekliğindeydi ve giriş
              ile kayıt arasında geçiş yapmanın TEK yolu bu bağlantı.
              `inline-flex` + dikey dolgu hedefi 40px'e çıkarıyor; negatif
              margin cümlenin satır yüksekliğini bozmuyor. */}
          {/* `devam` GEÇİŞTE KORUNUYOR. Hisse sayfasındaki kalbe basan
              misafir `/giris?devam=/hisse/NVDA`ye geliyor; hesabı yoksa
              "Kayıt Ol"a basıyordu ve parametre bu bağlantıda düşüyordu:
              kayıt sonrası NVDA'ya değil /favoriler'e iniyordu — sitenin
              ana dönüşüm yolu tam bu adımda kopuyordu. Hedef zaten sunucuda
              `safeRedirectTarget` ile doğrulanıyor. */}
          <Link
            href={continueTo ? `${altHref}?devam=${encodeURIComponent(continueTo)}` : altHref}
            className="-my-2 inline-flex min-h-11 items-center py-2 font-semibold text-primary hover:text-primary-hover"
          >
            {altLinkLabel}
          </Link>
        </p>
      </div>

      {/* ---- Formun altında: ürün ne veriyor ----
           Özellikler bir şerit: geniş ekranda dört sütun, tablette iki,
           telefonda liste. Her biri kendi mürekkep glifini sırayla çiziyor. */}
      <div className={styles.details}>
        <p className={styles.body}>{pitchBody}</p>
        <div className={styles.features} data-motion-stagger>
          {features.map((feature, index) => (
            <p key={feature} className={styles.feature}>
              {FEATURE_GLYPHS[index] ? (
                <InkCanvas
                  scene={FEATURE_GLYPHS[index]}
                  seed={index + 2}
                  delay={0.3 + index * GLYPH_STAGGER}
                  className={styles.glyph}
                />
              ) : (
                <span aria-hidden>{index + 1}</span>
              )}
              <span className="text-read text-body">{feature}</span>
            </p>
          ))}
        </div>
        <p className={styles.privacy}>{privacyNote}</p>
      </div>
    </MotionExperience>
  );
}
