import { Fragment, type ReactNode } from "react";
import { RichText } from "@/components/earnings/RichText";
import { BRIEF_PHONE_LEDE_CHARS, briefPhoneCut, briefPreviewCut, headingOf, splitBriefLinks } from "@/lib/brief";
import { splitLedgerRefs, type LedgerRef } from "@/lib/brief-ledger";
import { cn } from "@/lib/utils";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import styles from "./BriefBody.module.css";
import ledgerStyles from "./BriefLedger.module.css";

/**
 * Günlük bülten gövdesi için mini biçimlendirici — tam markdown değil,
 * brifingin kullandığı alt küme: **kalın**, "- " madde imi, boş satır
 * paragraf arası. Maddeler mockup'taki gibi numaralanır (01, 02, 03).
 *
 * İki yerde kullanılıyor: ana sayfadaki özet kartı (`collapsible`, ilk blok
 * açık gerisi katlı — 376px'lik kolonu metrelerce uzatmasın) ve bülten
 * arşivi (tamamı açık, orada okumaya gelinmiş).
 *
 * BÖLÜM BAŞLIKLARI
 * ----------------
 * Haftalık bülten gövdeyi ikiye ayırıyor: "Geçen Hafta ne oldu" ve "Bu Hafta
 * ne var". Bu ayrımın görsel bir karşılığı olmadan iki bölüm tek bir metin
 * yığınına dönüşüyor ve haftalık bültenin bütün kurgusu kayboluyordu.
 *
 * İki yazım da başlık sayılır:
 *   `## Geçen Hafta`      — standart markdown
 *   `**Geçen Hafta**`     — TAMAMI kalın olan tek satırlık paragraf
 *
 * İkincisi bilinçli: rutin uzun süre başlık desteği olmadığı için bu deseni
 * kullandı ve yazılmış arşiv kayıtları öyle duruyor. Kalın bir satırın tek
 * başına paragraf olması zaten "başlık" demektir; öyle de gösteriliyor.
 * Madde numaralandırması her başlıkta SIFIRLANIR — "Bu Hafta" bölümünün ilk
 * maddesi 07 değil 01 olmalı.
 */

/** Bölüm başlığının çapası — dizindeki bağlantı buraya gider. */
function sectionId(n: number) {
  return `bolum-${n}`;
}

/** Son başlıktan bu yana kaç madde var — katlanan kısım oradan devam eder. */
function bulletsSinceLastHeading(lines: string[]): number {
  let count = 0;
  for (const line of lines) {
    if (headingOf(line)) count = 0;
    else if (line.trim().startsWith("- ")) count++;
  }
  return count;
}

/* Başlık tanıma ve satır içi işaretleme temizliği `lib/brief.ts` içine
   taşındı: RSS beslemesi de aynı kuralı uyguluyor (öğe açıklaması gövdenin
   ilk satırını ham alıyordu ve okuyucularda "## Geçen Hafta" görünüyordu).
   İki ayrı kopya er geç birbirinden ayrı düşer. */

/* İTALİK DE TANINIYOR (30 Eylül, sahibinin ekran görüntüsü). Rutin çeviri
   alıntılarını `*"acele etmeye gerek yok"*` diye italik yazıyor ve kart
   yıldızları olduğu gibi basıyordu. Tek yıldız yalnızca kelimeye bitişikse
   italik sayılıyor ("5 * 3" gibi bir çarpma dokunulmadan kalır). */
const INLINE_MARK = /(\*\*[^*]+\*\*|(?<![\w*])\*(?=\S)[^*]+?(?<=\S)\*(?![\w*]))/g;

/* KAYIT DEFTERİ BAĞI (25 Ekim). Bant basıldıysa metindeki endeks, ölçü ve
   hisse geçişleri (ardındaki yüzdeyle) bandın öğesine bağlanıyor: üstüne
   gelince ya da dokununca bandın özeti açılıyor (`LedgerLinker`). Bağ düz
   bir `span` — sayfa sunucuda çiziliyor, olaylar kapta yakalanıyor. */
function ledgerText(text: string, keyPrefix: string, refs?: readonly LedgerRef[]): ReactNode {
  if (!refs || refs.length === 0) return text;
  return splitLedgerRefs(text, refs).map((piece, i) =>
    typeof piece === "string" ? (
      piece
    ) : (
      <span key={`${keyPrefix}-r${i}`} data-ledger-ref={piece.key} className={ledgerStyles.ref}>
        {piece.text}
      </span>
    ),
  );
}

/* SİTE İÇİ BAĞLANTI (1 Ocak 2027). Rutin Mercek yazısına bağlantı verince
   okur "[Mercek yazımızda](/mercek/…)" dizesini görüyordu (canlı, 1 Ocak
   bülteni). Bağlantı analiz metinleriyle aynı parçadan geçer: adres orada
   süzülür, güvensizse yalnız metni kalır. */
function linkRefs(text: string, keyPrefix: string, refs?: readonly LedgerRef[]): ReactNode {
  const pieces = splitBriefLinks(text);
  if (pieces.length < 2 && !text.startsWith("[")) return ledgerText(text, keyPrefix, refs);
  return pieces.map((piece, i) =>
    /^\[[^\]]+\]\(/.test(piece) ? <RichText key={`${keyPrefix}-l${i}`} text={piece} />
      : <Fragment key={`${keyPrefix}-l${i}`}>{ledgerText(piece, `${keyPrefix}-l${i}`, refs)}</Fragment>);
}

function renderInline(text: string, keyPrefix: string, refs?: readonly LedgerRef[]) {
  return text.split(INLINE_MARK).map((part, i) =>
    part.startsWith("*") && !part.startsWith("**") && part.endsWith("*") && part.length > 2 ? (
      <em key={`${keyPrefix}-${i}`} className="italic">
        {linkRefs(part.slice(1, -1), `${keyPrefix}-${i}`, refs)}
      </em>
    ) : part.startsWith("**") && part.endsWith("**") ? (
      /* ALT BAŞLIK AĞIRLIKLA AYRIŞIYOR, PUNTOYLA DEĞİL. Bülten
         paragrafları "Haftanın asıl sınavı cuma günü Wyoming'de:" gibi
         kalın bir giriş ibaresiyle açılıyor ve bu ibare işlevi gereği bir
         alt başlık. Ama paragrafın İÇİNDE, aynı satırda devam ediyor:
         puntosu büyütülseydi ilk satırın taban çizgisi bozulur, metin
         basamaklı görünürdü. Ayrım bu yüzden ağırlıkla kuruluyor (600, gövde
         400; 19 Aralık 2026'ya dek 700 — arayuz.md ağırlık kuralı);
         gövde de bir basamak büyüdüğü için ibare zaten daha iri. */
      <strong key={`${keyPrefix}-${i}`} className="font-semibold text-strong">
        {linkRefs(part.slice(2, -2), `${keyPrefix}-${i}`, refs)}
      </strong>
    ) : (
      <span key={`${keyPrefix}-${i}`}>{linkRefs(part, `${keyPrefix}-${i}`, refs)}</span>
    ),
  );
}

function BriefLines({
  lines,
  startNumber,
  size,
  phoneHideFrom,
  phoneOnlyBefore = 0,
  allowLede = startNumber === 1,
  refs,
}: {
  lines: string[];
  /** Kayıt Defteri bağları — yalnız bülten sayfası. */
  refs?: readonly LedgerRef[];
  startNumber: number;
  size: BriefSize;
  /** Bu sıradan itibaren satırlar telefonda (≤767) gizli — kesmenin
      açıkta kalan yarısı. */
  phoneHideFrom?: number;
  /** Bu sıradan ÖNCEKİ satırlar yalnızca telefonda — katlamanın başına
      eklenen, telefonda açıktan düşen satırlar. */
  phoneOnlyBefore?: number;
  /** Giriş stili basılabilir mi. Varsayılan eski kural (numara 1'den
      başlıyorsa); katlama telefon önekiyle çizilirken masaüstündeki
      değer açıkça veriliyor. */
  allowLede?: boolean;
}) {
  /* Madde numaraları render sırasında sayaç artırmadan, önceden türetilir.
     Her bölüm başlığında sayaç sıfırlanır: "Bu Hafta"nın ilk maddesi
     "Geçen Hafta"nın devamı değil, kendi listesinin başıdır. */
  const bulletNumberOf = new Map<number, number>();
  const headingNumberOf = new Map<number, number>();
  let counter = startNumber;
  lines.forEach((line, index) => {
    if (headingOf(line)) {
      headingNumberOf.set(index, headingNumberOf.size + 1);
      counter = 1;
      return;
    }
    if (line.trim().startsWith("- ")) {
      bulletNumberOf.set(index, counter++);
    }
  });

  /* OKUMA ÖLÇÜSÜ SINIRLI.
     Bülten sayfası (`size === "page"`) tam genişlikte akıyordu: ölçüldü,
     1280 pikselde satırlar ~117, 1440 pikselde ~134 karakter. Rahat okuma
     ölçüsü 50–75 karakter; 90'ın üstünde göz satır sonundan satır başına
     dönerken yerini kaybediyor ve bülten sitenin ASIL okuma yüzeyi.
     Ölçü `ch` ile veriliyor (punto değişirse birlikte değişiyor) ama `ch`
     RAKAM genişliğini ölçüyor ve ortalama harften geniş: 74ch denendiğinde
     gerçek satırlar 83–93 karakter çıktı, sayılarak doğrulandı. 62ch
     sitenin başka okuma yüzeylerinde kullanılan ölçüyle de aynı.
     Kart sürümünde (`size` başka) kolon zaten dar, sınıra gerek yok. */
  /* OKUMA ÖLÇÜSÜ VE PUNTO — İKİ YÜZEYDE DE.
     Bülten sayfası tam genişlikte akıyordu: ölçüldü, 1280 pikselde satırlar
     ~117, 1440 pikselde ~134 karakter. Rahat okuma ölçüsü 50–75 karakter;
     90'ın üstünde göz satır sonundan satır başına dönerken yerini kaybediyor
     ve bülten sitenin ASIL okuma yüzeyi. Ölçü `ch` ile veriliyor (punto
     değişirse birlikte değişiyor) ama `ch` RAKAM genişliğini ölçüyor ve
     ortalama harften geniş: 74ch denendiğinde gerçek satırlar 83–93 karakter
     çıktı, sayılarak doğrulandı.

     ÖLÇÜ SINIRI YOK — İKİ SÜRÜMDE DE DENENDİ, İKİSİ DE GERİ ALINDI.
     Paragrafa `max-w` verilince metin kabın sol yarısında kalıyor, sağ yarı
     boş duruyor ve blok yarım kalmış gibi okunuyor. Kabın kendisini
     daraltmak da (bülten sayfasında denendi) boşluğu panelin içinden
     sayfanın iki yanına taşımaktan başka bir şey yapmıyor. İki yüzey de
     tam genişlikte akıyor ve gövde kabı dolduruyor.
     Kazanç puntoda alındı: 13/20 denetim ve tablo basamağıydı, 14/22 (kart)
     ve 14/25 (sayfa) okuma basamağı. Gerekçesi bülten sayfasında da
     yazılı. */
  /* SAYFADA 18 PUNTO (23 Eylül). 14/25 bülten sayfasında tam genişlikte
     satır başına ~130 harf demekti. Panel artık 50rem'de tavan yapıyor
     (gerekçe bülten sayfasında) ve punto okuma sayfalarının basamağına
     çıktı: 18/30'da satır ~90 harf. Kart (ana sayfa) 14/22'de kalıyor.
     İlk paragraf sayfada GİRİŞ: bülten "dün ne oldu" ile açılıyor ve o
     cümle metnin kapısı (mercekteki lede ile aynı rol). */
  /* ANA SAYFA GENİŞ KART (`card-wide`, 24 Eylül). 1200 pikselden geniş
     ekranda bülten kartı iki sütun: solda 62ch'lik metin, sağda künye
     rayı (BriefSwitch). Kart 14/22'de tam genişlikte akarken 1440'ta
     satır başına 95–128 harf ölçülmüştü; 62ch'lik sütunda 15/25 punto
     satırı 60–78 harfe indiriyor. Daha dar ekranda kartla aynı. */
  const text =
    size === "page"
      ? "text-[1.125rem] leading-[1.68]"
      : size === "card-wide"
        ? "text-read leading-[22px] min-[1200px]:text-[0.9375rem] min-[1200px]:leading-[25px]"
        : "text-read leading-[22px]";
  /* KARTTA DA GİRİŞ VAR (26 Eylül). Ana sayfa kartı dokuz eş ağırlıklı
     paragraf basıyordu ve "metin duvarı" gibi okunuyordu (sahibinin
     bildirimi). Uzunluk bilerek (kısa günde sol kolonu dengeliyor, bkz.
     page.tsx → BriefCard), o yüzden değişen sunum: ilk paragraf giriş,
     sonrakiler bir zaman rayının üstünde (`styles.beat`). */
  /* Giriş aranırken telefona özgü önek sayılmıyor: masaüstünde katlamanın
     ilk satırı neyse (giriş stili dahil) öyle kalmalı. Önek satırları hiçbir
     zaman giriş değil — giriş telefonda da açıkta. */
  const ledeOffset = lines.slice(phoneOnlyBefore).findIndex((line) => !headingOf(line) && !line.trim().startsWith("- "));
  const ledeAt = ledeOffset < 0 ? -1 : ledeOffset + phoneOnlyBefore;
  /* Telefon kesmesinin iki yüzü (28 Eylül, gerekçe `BriefBody`): açıkta
     kalan kısmın kuyruğu telefonda gizli, katlamanın öneki yalnızca
     telefonda. `display:none` ekran okuyucudan da gizliyor; her genişlikte
     her satır bir kez okunur. */
  const phoneClass = (index: number) =>
    phoneHideFrom !== undefined && index >= phoneHideFrom
      ? "max-md:hidden"
      : index < phoneOnlyBefore
        ? "md:hidden"
        : phoneHideFrom !== undefined && index === phoneHideFrom - 1
          ? styles.phoneLast
          : undefined;

  return (
    <div
      className={cn(
        "flex flex-col",
        size !== "page" && styles.lines,
        size === "page" ? "mt-5 gap-4" : "mt-3.5 gap-2.5",
      )}
    >
      {lines.map((line, index) => {
        const trimmed = line.trim();

        const heading = headingOf(line);
        if (heading) {
          return (
            <h3
              key={index}
              id={size === "page" ? sectionId(headingNumberOf.get(index) ?? 0) : undefined}
              className={cn(
                size === "page" && "scroll-mt-24",
                phoneClass(index),
                "display-ink display-ink-tight w-fit font-semibold tracking-[var(--track-title)] text-strong",
                // İlk başlık üstten boşluk almaz; sonrakiler bölümleri ayırır.
                index > 0 && (size === "page" ? "mt-3" : "mt-1.5"),
                /* Kartta gövde 14, başlık 16. Sayfada gövde 18 punto ve
                   16'lık başlık gövdeden KÜÇÜK kalıyordu: ara başlık bir
                   basamak büyüyor (19/24, 25 Ekim). */
                size === "page" ? "text-title sm:text-heading" : "text-lead",
              )}
            >
              {heading}
            </h3>
          );
        }

        if (trimmed.startsWith("- ")) {
          return (
            <p key={index} className={cn(phoneClass(index), "flex gap-2.5 text-body", text)}>
              <span className="numeral shrink-0 font-semibold text-primary">
                {String(bulletNumberOf.get(index) ?? startNumber).padStart(2, "0")}
              </span>
              <span>{renderInline(trimmed.slice(2), String(index), refs)}</span>
            </p>
          );
        }
        if (index === ledeAt && allowLede) {
          return (
            <p
              key={index}
              className={cn(
                phoneClass(index),
                size !== "page" && styles.lede,
                size === "page"
                  ? "text-[1.3125rem] font-medium leading-[1.5] tracking-[var(--track-title)] text-strong max-sm:text-[1.1875rem]"
                  : /* Telefonda 15/23 (11 Kasım): 17/27'lik giriş 390'da yedi
                       satır, 189 piksel ölçüldü ve kartın en uzun bloğuydu;
                       gövdeden (14/22) bir basamak iri ve koyu kalıyor. */
                    "text-[1.0625rem] font-medium leading-[27px] tracking-[var(--track-title)] text-strong max-sm:text-[0.9375rem] max-sm:leading-[23px]",
              )}
            >
              {renderInline(trimmed, String(index), refs)}
            </p>
          );
        }
        return (
          <p key={index} className={cn(phoneClass(index), "text-body", text, size !== "page" && styles.beat)}>
            {renderInline(trimmed, String(index), refs)}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Katlanmadan önce açıkta kalan satır sayısı.
 *
 * ÖLÇÜ İKİ KEZ YANLIŞ KONDU. Önce "ilk paragraf + onu izleyen ilk üç madde"
 * idi; günlük bültende maddeler metnin SONUNDA olduğu için bu, sekiz
 * paragrafın tamamını açıkta bırakıyordu — ana sayfada özet kartı ekranın
 * yarısını kaplıyor, altındaki her şey katlamanın arkasına düşüyordu.
 *
 * Şimdi ölçü mutlak: manşetin altında üç paragraf. Kart bir GİRİŞ, metnin
 * kendisi değil; okumaya devam etmek isteyen düğmeye basıyor. Geriye tek
 * satır kalıyorsa hiç katlanmıyor (aşağıdaki kural) — bir paragrafı saklayan
 * katlama kendi düğmesi kadar yer tutuyor ve okuyucuya hiçbir şey
 * kazandırmıyor.
 *
 * İKİYDİ, ÜÇE ÇIKTI. İki paragraf günün özetini kesiyordu: bülten tipik
 * olarak "dün ne oldu" ile açılıp ikinci paragrafta mekanizmayı anlatıyor ve
 * üçüncüde günün ikinci başlığına geçiyor. İkide kesmek, okuyucuyu tek bir
 * hikâyenin ortasında bırakıyordu.
 *
 * SONRA DÖRDE. Kart ana kolona taşındı ve manşet manşet ölçüsüne çıktı; blok
 * artık sayfanın başyazısı gibi duruyor ama açıkta kalan metin o hissi
 * karşılamıyordu. Dördüncü paragraf tipik bültende günün ikinci başlığını
 * tamamlıyor. Beşe çıkarmak sınırı anlamsızlaştırırdı — kart hâlâ bir GİRİŞ,
 * metnin kendisi değil.
 */
const OPEN_LINES = 4;

type BriefSize = "card" | "card-wide" | "page";

export function BriefBody({
  markdown,
  moreLabel,
  lessLabel,
  collapsible = true,
  size = "card",
  openLines = OPEN_LINES,
  phonePreview = false,
  widePreview,
  refs,
  tocLabel,
}: {
  markdown: string;
  /** `collapsible` iken katlanmış bölümün açma etiketi. */
  moreLabel?: string;
  /** Açıkken düğmenin metni — kapatmanın da bir yolu olmalı. */
  lessLabel?: string;
  collapsible?: boolean;
  size?: BriefSize;
  /** Katlanmadan önce açık kalan satır sayısı. Ana sayfa bunu kolonların
      dengesine göre yükseltiyor — gerekçe `app/(app)/page.tsx` → BriefCard. */
  openLines?: number;
  /** Telefonda (≤767) daha kısa ikinci bir önizleme — ana sayfa kartı. */
  phonePreview?: boolean;
  /** Geniş ekranda da kısa önizleme: okunur karakter bütçesi (girişten
   *  sonra en az iki satır açık) — ana sayfa kartı, gerekçe aşağıda. */
  widePreview?: number;
  /** Kayıt Defteri bağları (`ledgerRefs`) — bant basıldıysa. */
  refs?: readonly LedgerRef[];
  /** Verilirse ve sayıda iki ya da daha çok ara başlık varsa bölüm dizini. */
  tocLabel?: string;
}) {
  const lines = markdown.split("\n").filter((line) => line.trim());

  if (!collapsible) {
    /* BÖLÜM DİZİNİ (25 Ekim). Haftalık sayı iki bölümlü ("Geçen Hafta",
       "Bu Hafta") ve sayfada ekranlarca uzun; ikinci bölüm kaydırmadan
       görünmüyordu. Dizin yalnız iki ve daha çok ara başlıkta: tek başlıklı
       bir dizin kendini tekrar eder. Ara başlık UYDURULMAZ — günlük sayı
       başlıksız yazılıyorsa dizin yok. */
    const headings = lines.map(headingOf).filter((heading): heading is string => Boolean(heading));
    return (
      <>
        {tocLabel && headings.length >= 2 && (
          <nav aria-label={tocLabel} className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-primary-faint py-2">
            <span className="text-tiny font-semibold text-muted">{tocLabel}</span>
            <ol className="flex flex-wrap gap-x-1 gap-y-1">
              {headings.map((heading, index) => (
                <li key={index}>
                  <a
                    href={`#${sectionId(index + 1)}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-small font-semibold text-primary transition-colors hover:bg-primary-tint hover:text-primary-hover sm:min-h-8"
                  >
                    <span className="numeral text-nano text-muted">{String(index + 1).padStart(2, "0")}</span>
                    {heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <BriefLines lines={lines} startNumber={1} size={size} refs={refs} />
      </>
    );
  }

  /* 7 Eylül: dört dolu satır, iki paragraf + listenin ilk iki maddesi
     demekti. Önizleme artık en az 900 karakter okutur ve liste/başlık
     sınırını tamamlar; openLines yalnızca asgari satır tercihi olarak kalır. */

  /* Geriye tek satır kalıyorsa hiç katlanmıyor. Bir paragrafı saklayan
     katlama, kendi düğmesi kadar yer tutuyor ve okuyucuya hiçbir şey
     kazandırmıyor — üstelik "arkada çok şey var" diye yanlış bir izlenim
     bırakıyor. Kural iki bülten türüne de aynı işliyor. */
  /* GENİŞ EKRANDA DA KISA ÖNİZLEME (28 Kasım, görsel tur 3). Masaüstü
     kesmesi "en az 900 karakter ve liste bütün kalır" diyordu; günlük
     bülten giriş + yedi maddelik TEK liste olduğunda kesme hiç
     düşmüyordu: kart 1440'ta 1.078 piksel, maddeler ~600 piksel metin ve
     sol kolon sağ raydan ~350 piksel aşağı sarkıyordu (canlı, 28 Kasım;
     sahte veride aynı). `widePreview` verilirse kesme girişin ardından ilk
     maddelerde (bütçe dolunca, en az iki satır); gerisi aynı "Tümünü Gör"
     katlamasında, bastığın yerde açılır. Tek satırlık kuyruk yine
     katlanmaz (aynı kural). Ölçüm BriefCard'daki çağrının yanında. */
  const fullCut = briefPreviewCut(lines, openLines);
  const wideCut = widePreview ? briefPhoneCut(lines, fullCut, widePreview, 2) : fullCut;
  /* Kısa kuyruk kendi katlamasını hak etmez (28 Kasım, inceleme): masaüstü
     kesmesindeki 240 harf kuralı geniş önizlemeye de uygulanır; yalnız
     "tek satır" denetimi iki kısa maddeyi "Tümünü Gör" arkasına saklıyordu. */
  const tailChars = lines
    .slice(wideCut)
    .reduce((sum, line) => sum + line.replace(/^\s*(?:##\s+|-\s+)/, "").replace(/\*\*/g, "").trim().length, 0);
  const cut = lines.length - wideCut <= 1 || tailChars < 240 ? fullCut : wideCut;
  /* TELEFONDA İKİNCİ KESME (28 Eylül). Masaüstü önizlemesi en az 900
     karakter; telefonun dar sütununda kart 390'da 1.058, 360'ta 1.080
     piksel ölçüldü ve sayfanın en uzun bloğuydu. Telefon kesmesi giriş +
     bir not (`briefPhoneCut`, kuralları ve gerçek 40 bültendeki ölçüm
     lib/brief.ts'te). Aradaki satırlar İKİ KEZ basılıyor: açıkta
     `max-md:hidden`, katlamanın başında `md:hidden`. Böylece:
       - masaüstünde DOM ve görünüm önceki gibi (gizli önek yer tutmuyor),
       - telefonda "Tümünü Gör" kesmenin tam devamını açıyor,
       - `<details>` yerli kaldığı için JavaScript kapalıyken de çalışıyor.
     Masaüstünde katlama yoksa (kısa bülten) ama telefonda varsa katlama
     yalnızca telefonda basılıyor (`md:hidden`). */
  /* TELEFONDA AÇIKTA YALNIZ GİRİŞ (11 Kasım, sahibinin isteği). Kart 390'da
     1.296 piksel ölçüldü (sahte veri, canlıda 1.279); giriş ve onu izleyen
     iki madde ~540 piksel tutuyordu. Kesme artık girişin hemen ardında
     (`afterLede = 0`, 160 karakterlik bütçe — kısa girişte bir satır daha);
     maddeler aynı "Tümünü Gör" katlamasında, bastığın yerde açılıyor
     (`ExpandInPlace`, `<details>` yerli: JS kapalıyken de açılır). Giriş
     telefonda 17/27 → 15/23 (`BriefLines`); kuyudaki endeks cümlesi
     telefonda yok (BriefLedger.module.css → `.miniStory`).
     ÖLÇÜM (sahte sağlayıcı, gerçek ana sayfa, iki tema, 390): kart
     1.296 → 871 piksel; "dünkü özet" uyarısı (54 + 12) olmayan günde
     ~805. Giriş 189 → 138, açıktaki iki madde 286 → 0, cümle 73 → 0.
     1024/1280/1440 değişmedi (853/959/892). Yatay taşma 0; JS kapalıyken
     kart aynı boyda, katlama yerli `<details>` ile açılıyor. */
  const phoneCut = phonePreview ? briefPhoneCut(lines, cut, BRIEF_PHONE_LEDE_CHARS, 0) : cut;
  const phoneSplit = phoneCut < cut;
  const foldFrom = phoneSplit ? phoneCut : cut;

  return (
    <>
      <BriefLines
        lines={lines.slice(0, cut)}
        startNumber={1}
        size={size}
        phoneHideFrom={phoneSplit ? phoneCut : undefined}
        refs={refs}
      />
      {foldFrom < lines.length && (
        /* Katlanan kısmın numarası, açıkta kalan kısmın SON BAŞLIĞINDAN
           sonraki madde sayısından devam eder; başlık yoksa baştan sayar. */
        /* `<details>` KALIYOR, istemci durumu değil: katlama JS gelmeden de
           çalışıyor ve kartın hidratlanmasını beklemiyor. Değişen tek şey
           tetikleyicinin görünümü — okla önlenmiş bir metin satırıydı,
           sayfanın en uzun metninin altında fark edilmiyordu. Bir dönem
           çerçeveli butondu; 1 Ocak 2027'den beri `FoldToggle`ın görünümü
           (mavi metin + chevron): yerinde açan denetim her yerde aynı. */
        <details className={cn(`group/brief ${styles.disclosure}`, cut >= lines.length && "md:hidden")}>
          <summary className={styles.toggle}>
            <span className="group-open/brief:hidden">{moreLabel}</span>
            <span className="hidden group-open/brief:inline">{lessLabel}</span>
            <CaretDown size={14} weight="bold" aria-hidden className={styles.toggleIcon} />
          </summary>
          <BriefLines
            lines={lines.slice(foldFrom)}
            startNumber={bulletsSinceLastHeading(lines.slice(0, foldFrom)) + 1}
            size={size}
            phoneOnlyBefore={cut - foldFrom}
            allowLede={bulletsSinceLastHeading(lines.slice(0, cut)) === 0}
            refs={refs}
          />
        </details>
      )}
    </>
  );
}
