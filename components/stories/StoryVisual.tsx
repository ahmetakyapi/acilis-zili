import { LogoImage } from "@/components/ui/LogoImage";
import { ChangePill } from "@/components/ui/primitives";
import { ScaleBar } from "@/components/markets/CompareScale";
import { scaleRatios } from "@/lib/compare";
import styles from "./StoryVisual.module.css";
import { cn, directionOf, directionText, formatPercent, formatPrice, formatEtDateCompact } from "@/lib/utils";
import type { StoryClose } from "@/lib/story-market";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

/**
 * Mercek yazılarının görsel kimliği.
 *
 * GÖRSEL NEREDEN GELİYOR. Bu yazıların stok fotoğrafı yok ve olmamalı: haber
 * fotoğrafı telifli, üstelik dekoratif bir görsel okuyucuya olayla ilgili
 * hiçbir şey söylemiyor. Elimizde telifi bizde olan iki gerçek görsel var ve
 * ikisi de yazının KENDİSİYLE ilgili:
 *
 *   1. Yazının kahramanı şirketlerin logoları — sağlayıcının şirket
 *      profilinden geliyor, zaten veritabanında (`symbols.logo_url`) ve
 *      next/image için tanımlı (next.config.ts → remotePatterns).
 *   2. O şirketin OLAY GÜNÜNDEN BUGÜNE getirisi — tek bir sayı. Bir süre
 *      burada bir aylık fiyat eğrisi çiziliyordu; kartta veri değil gürültü
 *      oluyordu ve arşivde sorulan soruyu da cevaplamıyordu. Kıvrım yerine
 *      rakam: "olay oldu, o günden beri ne oldu".
 *
 * Ölçü hep aynı dilde: gradient yüzey + hairline, gölge yok. Tek gölge marka
 * karosunun; logolar onu taklit etmez.
 */

/** Bir şirketin plakadaki satırı. */
export type CastMember = {
  symbol: string;
  name?: string | null;
  logoUrl?: string | null;
  /** Olayın gününden bugüne getiri; hesaplanamıyorsa null. */
  sinceEvent: number | null;
  lastClose?: StoryClose | null;
};

/**
 * Logo karosu — çerçevesiz, kutuyu tümüyle dolduran görsel.
 * Logo yoksa sembolün kendisi accent dolgulu bir karoya oturur.
 *
 * `data-cc`: sitenin ortak şirket kartı (components/ui/CompanyCard). Karo
 * yalnızca özniteliği taşıyor; kaydı sayfa bırakıyorsa kart açılıyor
 * (/mercek listesi bırakıyor), bırakmıyorsa hiçbir şey olmuyor.
 */
function LogoTile({
  symbol,
  logoUrl,
  size,
  radius,
}: {
  symbol: string;
  logoUrl?: string | null;
  size: number;
  radius: number;
}) {
  /* HARF 12'NİN ALTINA İNMEZ (10 Kasım, telefon turu). Punto karoya
     orantılıydı (34 piksellik karoda 8,84: şirket sayfasındaki "SPY",
     "QQQ" karoları, ölçüldü 390). Şimdi taban 12; sembol karoya sığmıyorsa
     (kalın 12 piksel ≈ 7,6 piksel/harf, 6 piksel pay) punto değil HARF
     azalır: sitenin ortak karosu gibi ilk iki harf. */
  const fits = Math.floor((size - 6) / 7.6);
  const letters = (
    <span
      aria-hidden
      data-cc={symbol}
      className="numeral flex shrink-0 items-center justify-center bg-primary-wash font-bold text-primary-ink"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        fontSize: Math.max(12, size * (symbol.length > 4 ? 0.2 : 0.26)),
      }}
    >
      {symbol.length > fits ? symbol.slice(0, 2) : symbol}
    </span>
  );
  if (!logoUrl) return letters;
  /* DÜŞEN LOGO HARF KAROSUNA DÖNÜYOR (30 Eylül). Bu kopya `next/image`i
     doğrudan çiziyordu ve yedeği yoktu: adresi olan ama yüklenmeyen logo
     (/mercek'te RKT, telefonda görüldü) tarayıcının kırık-görsel simgesi
     olarak duruyordu. Sitenin ortak dalı (`LogoImage`) düşüşü yakalayıp
     harf karosunu basıyor — gerekçesi o dosyada. */
  return (
    <span className="block shrink-0 overflow-hidden" style={{ width: size, height: size, borderRadius: radius }}>
      <LogoImage src={logoUrl} px={size} boxClass="block size-full overflow-hidden bg-logo-plate" card={symbol} fallback={letters} />
    </span>
  );
}

/**
 * Kartın marka şeridi — yazının KADROSU, tek şirket değil.
 *
 * Önce tek bir büyük logo ve onun getirisi duruyordu; yazı tek bir firmayla
 * ilgiliymiş gibi okunuyordu, oysa bu metinler çoğu zaman bir zinciri
 * anlatıyor (Micron, SanDisk, Western Digital…). Şerit artık logoları yan
 * yana diziyor ve altında sembolleri sayıyor; sağdaki rakam ilk şirketin
 * olay gününden bugüne getirisi.
 */
export function StoryBrands({
  cast,
  total,
  locale,
  max = 4,
  labels,
}: {
  cast: CastMember[];
  /** Yazıda geçen toplam sembol sayısı — şeride sığmayanlar sayıyla söylenir. */
  total: number;
  locale: Locale;
  max?: number;
  labels: Dictionary["stories"];
}) {
  /* "+1" YERİNE LOGO (28 Eylül): yazıda tek bir şirket artıyorsa çip onun
     logosuna dönüşüyor — çip 34 piksellik bir karo, logo aynı yeri alıyor
     ve şerit büyümüyor. Çağıran kadroyu bunun için `max + 1` uzunlukta
     veriyor; "+N" yalnızca N ≥ 2 iken. */
  const shown = cast.slice(0, total === max + 1 ? max + 1 : max);
  if (shown.length === 0) return null;
  const rest = total - shown.length;
  const lead = shown[0];
  const tone = directionOf(lead.sinceEvent);

  return (
    /* GÖMÜK KUTU, DEGRADESİZ (5 Kasım 2026). Şerit kartın tepesinde
       kenardan kenara mavi degradeli bir banttı; kart artık başlıkla
       açılıyor ve kadro metnin ALTINDA, gövdenin içinde gömük bir kutu
       (Mercek arşivindeki kartla aynı dil: `MercekIndex.module.css` →
       `.cardBand`). Degrade de kalktı — veri şeridi degradenin üç yerinden
       biri değil (CLAUDE.md, görsel dil). */
    <div className={`${styles.brands} flex items-center gap-3 rounded-(--radius-lg) border border-line-soft bg-surface-sunken px-4 py-3`}>
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex items-center gap-1.5">
          {shown.map((member) => (
            <LogoTile
              key={member.symbol}
              symbol={member.symbol}
              logoUrl={member.logoUrl}
              size={34}
              radius={10}
            />
          ))}
          {rest > 0 && (
            <span className="numeral flex size-[34px] shrink-0 items-center justify-center rounded-md bg-surface-elevated text-tiny font-bold text-muted">
              +{rest}
            </span>
          )}
        </span>
        <span className="numeral truncate text-tiny font-semibold tracking-[0.02em] text-body">
          {shown.map((member) => member.symbol).join(" · ")}
        </span>
      </span>

      {(lead.sinceEvent !== null || lead.lastClose) && (
        /* 21 September: a group of logos does not identify the first
           company's return. Restore attribution at readable type size. */
        <span className={styles.brandReading}>
          <span className={styles.readingCaption}>{lead.symbol} · {lead.sinceEvent !== null ? labels.sinceEvent : labels.lastClose}</span>
          <span
            className={cn(
              "numeral block text-read font-bold leading-none",
              directionText(tone),
            )}
          >
            {lead.sinceEvent !== null ? formatPercent(lead.sinceEvent, locale) : formatPrice(lead.lastClose?.price, locale, { currency: true })}
          </span>
          {lead.sinceEvent === null && lead.lastClose && <span className={styles.readingDate}>{formatEtDateCompact(lead.lastClose.date, locale)}</span>}
          {/* İKİ KÜNYE SATIRI KALKTI. İkisi de 8 punto — mobil okunabilirlik
              tabanının altında — ve ikisi de tekrar: sembol hemen soldaki
              şeritte ve logo karosunda zaten yazılı (üstelik hisse sayfasında
              bu kapak her zaman sayfanın kendi sembolünü gösteriyor), tarih
              ise 54 piksel aşağıda gövdenin ilk satırında okunaklı puntoyla
              duruyor. Kapak 88 pikselden 62'ye indi. */}
        </span>
      )}
    </div>
  );
}

/**
 * Manşetin kadro paneli — yazıda geçen şirketler, her biri kendi getirisiyle.
 *
 * Manşette yer var ve orada tek bir logo göstermek israftı: bu yazıların
 * anlattığı olay çoğu zaman birkaç şirketi birlikte vuruyor ve "sonra ne
 * oldu" sorusunun cevabı şirket şirket değişiyor. Panel bunu tabloya
 * çeviriyor — logo, sembol, ad ve olaydan bugüne getiri. Kartlardaki şerit
 * bunun sıkıştırılmış hâli.
 */
export function StoryCast({
  cast,
  total,
  title,
  sinceLabel,
  closeLabel,
  closeOnLabel,
  moreLabel,
  restSymbols = [],
  dense = false,
  locale,
}: {
  cast: CastMember[];
  total: number;
  title: string;
  sinceLabel: string;
  closeLabel: string;
  /** "{date} Kapanışı" — ölçünün hangi kapanışa kadar sayıldığı. */
  closeOnLabel: string;
  /** "+{count} şirket daha" — şablon. */
  moreLabel: string;
  /** Tabloya girmeyen sembollerin hepsi; "+N" satırı onları adıyla sayar. */
  restSymbols?: readonly string[];
  /**
   * İki sütunlu kadro (≥1024; 1 Aralık 2026). Manşetin veri sütununda
   * kahraman çizimin altında: üç satırlık liste sütunu metinden 120-170
   * piksel uzatıyordu (sahte veri 1440: akış + beş şirket 121, dört rakam
   * + altı şirket 168); hücreler yan yana, ad ve değer hücrenin içinde.
   * Telefonda ve tablette liste kalır.
   */
  dense?: boolean;
  locale: Locale;
}) {
  const shown = cast.slice(0, 3);
  if (shown.length === 0) return null;
  const rest = total - shown.length;
  /* ORTAK KAPANIŞ GÜNÜ, KAPANIŞI OLANLAR ARASINDA (10 Kasım 2026). Koşul
     üç satırın da aynı günü taşımasını istiyordu; kapanışı HİÇ olmayan tek
     bir şirket (canlıda SFTBY: sağlayıcıda barı yok) ortaklığı bozuyor ve
     öteki iki satırın her biri kendi "Son Kapanış" + "9 Kas" künyesini
     basıyordu (aynı iki satır üç kez, başlıkta bir, satırlarda iki). Artık
     kapanışı olan satırlar aynı gündeyse künye bir kez, başlıkta; kapanışı
     olmayan satır "–" basar (ortak boş değer kalıbı). */
  const closes = shown.filter((member) => member.lastClose);
  const sharedCloseDate =
    closes.length > 0 &&
    shown.every((member) => member.sinceEvent === null) &&
    closes.every((member) => member.lastClose?.date === closes[0].lastClose?.date)
      ? closes[0].lastClose?.date ?? null
      : null;
  /* Künyenin ikinci satırı ölçünün BİTTİĞİ gün ("22 Eyl Kapanışı"). Olay
     tarihi burada "21.09.2026" diye, sayının hangi güne kadar olduğunu
     söylemeden duruyordu; yazı sayfasının künyesi zaten kapanışı yazıyor. */
  const sinceClose = shown.reduce<string | null>(
    (latest, member) =>
      member.sinceEvent !== null && member.lastClose && (!latest || member.lastClose.date > latest)
        ? member.lastClose.date
        : latest,
    null,
  );
  /* GETİRİLER BİR DE ÇİZGİ OLARAK (18 Ekim). Manşet kadrosu iki-üç şirketin
     olaydan bugüne getirisini yan yana basıyor; "hangisi daha çok etkilendi"
     sorusu rakamları basamak basamak okuyarak cevaplanıyordu. Ölçek çizgisi
     karşılaştırma ekranındakinin aynısı (`ScaleBar`, `scaleRatios`): renk
     yalnız işaretten, eksi varsa sıfır ortada, karşılaştıracak ikinci sayı
     yoksa hiç basılmıyor. Son kapanış satırına çizgi YOK — farklı hisselerin
     fiyatı karşılaştırılabilir bir büyüklük değil (CLAUDE.md, ekran düzeni). */
  const scale = scaleRatios(shown.map((member) => member.sinceEvent));

  return (
    /* KUTUSUZ (1 Aralık 2026, sahibinin sözü: "bütünlük sağlamıyor, biraz
       kopuk gibi duruyor"). Kadro manşetin gömük veri sütununda beyaz,
       kenarlıklı ikinci bir kutuydu — kutu içinde kutu. Artık sütunun
       yüzeyinde düz satırlar, hairline ile ayrılıyor; derinliği sütunun
       tonu veriyor (MercekIndex.tsx → LeadStory). Logo 40 → 44, sembol 14
       → 16 (ana font, 700): şirket satırı logodan ve sembolden okunuyor. */
    <div className={styles.cast} data-dense={dense ? "" : undefined}>
      {/* Sağdaki künye, ALTINDAKİ SAYI SÜTUNUYLA aynı hizada durur: iki
          satıra kırılıp sola yaslandığında rakamlarla ilgisiz bir metin gibi
          okunuyordu. Sol başlık kırılır, sağdaki tek satır kalır. */}
      {/* Künyeler `text-nano`: `text-micro` (8px) metin için kullanılmaz
          (globals.css). Görünen punto modülden geliyor (11px, katmansız
          `.castHeader` kuralı yardımcı sınıfı eziyor); sınıf yalnızca
          yanlış bir şey söylemesin diye düzeltildi. */}
      {/* KÜNYE TEK SATIR (29 Kasım 2026, sahibinin sözü: "daha kompakt").
          Sağ künye iki satırdı ("Son Kapanış" / "27 Kas") ve başlık satırını
          50 piksele çıkarıyordu; ölçü ve günü artık aynı satırda, nokta
          ayraçlı. Sol başlık kırılabilir, sağdaki tek satır kalır. */}
      <div className={styles.castHeader}>
        <span className="plate min-w-0 text-nano">
          {title}
        </span>
        <span className="numeral shrink-0 whitespace-nowrap text-right text-nano text-muted">
          {shown.every(member => member.sinceEvent === null) ? closeLabel : sinceLabel}
          {(sharedCloseDate || sinceClose) && (
            <>
              <span aria-hidden className={styles.castDot}>·</span>
              <span className="text-body">
                {sharedCloseDate
                  ? formatEtDateCompact(sharedCloseDate, locale)
                  : closeOnLabel.replace("{date}", formatEtDateCompact(sinceClose!, locale))}
              </span>
            </>
          )}
        </span>
      </div>
      <ul data-motion-stagger>
        {shown.map((member, index) => {
          const tone = directionOf(member.sinceEvent);
          return (
            <li
              key={member.symbol}
              className={styles.castRow}
            >
              <LogoTile
                symbol={member.symbol}
                logoUrl={member.logoUrl}
                size={44}
                radius={10}
              />
              <span className="min-w-0 flex-1">
                <span className="numeral block text-small font-bold leading-tight text-strong">
                  {member.symbol}
                </span>
                {member.name && (
                  <span className="block truncate text-nano leading-tight text-muted">
                    {member.name}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "numeral shrink-0 text-base font-bold",
                  member.sinceEvent === null ? "text-strong" : directionText(tone),
                )}
              >
                {member.sinceEvent === null && member.lastClose ? (
                  <>{!sharedCloseDate && <small className={styles.readingCaption}>{closeLabel}</small>}
                    <span className={styles.castClose}>
                      {formatPrice(member.lastClose.price, locale, { currency: true })}
                      {/* Kapanış gününün değişimi (31 Ekim) — fiyatın yanında yön. */}
                      {member.lastClose.dayPct != null && (
                        <ChangePill changePct={member.lastClose.dayPct} locale={locale} size="sm" />
                      )}
                    </span>
                    {!sharedCloseDate && <small className={styles.readingDate}>{formatEtDateCompact(member.lastClose.date, locale)}</small>}
                  </>
                ) : member.sinceEvent === null ? (
                  <span className="text-muted">–</span>
                ) : (
                  formatPercent(member.sinceEvent, locale)
                )}
                {scale.ratios[index] != null && (
                  <ScaleBar
                    ratio={scale.ratios[index] ?? 0}
                    signed={scale.signed}
                    tone="signal"
                    className={dense ? styles.castScale : "w-[88px]"}
                  />
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {/* "+N ŞİRKET DAHA" ADLARIYLA (29 Kasım 2026). Satır yalnız bir sayı
          söylüyordu; kalan semboller yazının künyesinde zaten var
          (`story.symbols`), yeni sorgu yok. Liste kırpılmaz, sarar. */}
      {rest > 0 && (
        <p className={styles.castMore}>
          <span className="shrink-0">{moreLabel.replace("{count}", String(rest))}</span>
          {restSymbols.length > 0 && (
            <span className={cn("numeral", styles.castMoreList)}>{restSymbols.join(" · ")}</span>
          )}
        </p>
      )}
    </div>
  );
}
