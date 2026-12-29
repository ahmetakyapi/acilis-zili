import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { PAREN_STOPLIST } from "./autolink";

/**
 * Kendi punto adlarımız — `--text-*` tokenlarının ölçü olanları.
 *
 * BUNLARI twMerge'E TANITMAK ZORUNLUYUZ. Birleştirici `text-xs`, `text-sm`
 * gibi KENDİ bildiği adları punto sayıyor; tanımadığı `text-small` ise
 * RENK varsayıyor. Bizim renk tokenlarımız da aynı önekle yazıldığı için
 * (`text-body`, `text-strong`, `text-muted`) ikisi tek gruba düşüyor ve
 * çakışma kuralı gereği SONUNCUSU kazanıyordu:
 *
 *     cn("text-small font-semibold", "text-body")  →  "font-semibold text-body"
 *
 * Yani punto sınıfı sessizce siliniyor ve eleman gövdeden miras kalan 16px
 * ile çiziliyordu. Ekranda görülen buydu: sektör çipleri, analiz şeridindeki
 * karar rozetleri, takvim künyeleri — hepsi olmaları gerekenden büyüktü ve
 * kodda doğru sınıf yazılı olduğu için sorun görünmüyordu.
 *
 * Renkler listede YOK, olmamalı: tanımadığı `text-*` adını twMerge zaten
 * renk sayıyor, yani eski davranış onlarda doğruydu.
 */
const TEXT_SIZES = [
  "micro",
  "nano",
  "tiny",
  "small",
  "base",
  "read",
  "lead",
  "title",
  "heading",
  "subdisplay",
  "display",
  "hero",
] as const;

const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: [...TEXT_SIZES] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Ölçü künyelerini Title Case'e çeker — TÜRKÇE DOĞRU biçimde.
 *
 * `text-transform: capitalize` ve `String.toUpperCase()` bu iş için YASAK
 * (bkz. CLAUDE.md): ikisi de `i → I` üretir, oysa Türkçede `i → İ`. Burada
 * dönüşüm `toLocaleUpperCase("tr-TR")` ile yapılıyor ve yalnızca ilk harfe
 * dokunuluyor — kelimenin geri kalanı olduğu gibi kalıyor, böylece "NAND"
 * ya da "FAVÖK" bozulmuyor.
 *
 * NEREDE KULLANILIR: yalnızca ÖLÇÜ KÜNYELERİ — metrik kartının ve grafik
 * künyesinin değer altındaki tek satırlık etiketi. Bunları ajan yazıyor ve
 * kayıttan kayda yazımı değişiyor ("Çeyreklik daralma" / "Rekor · Öngörü");
 * aynı kartın içinde iki ayrı imla duruyordu. Rutin promptu da artık Title
 * Case istiyor, bu katman onu garantiye alıyor.
 *
 * NEREDE KULLANILMAZ: paragraflar, özet, detaylı değerlendirme, güçlü
 * yönler/riskler maddeleri. Onlar cümledir ve cümle düzeni korunur.
 *
 * Sayı, işaret ve kısaltma taşıyan parçalara dokunulmaz: "%372", "▲",
 * "8,97", "Mr", "EPS" olduğu gibi geçer.
 */
const TITLE_SMALL_WORDS: Record<string, ReadonlySet<string>> = {
  tr: new Set(["ve", "ile", "için", "de", "da", "ki", "mi", "mı", "mu", "mü", "idi", "ise", "ya", "veya"]),
  en: new Set(["a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "vs", "with", "at", "by"]),
};

export function titleCaseLabel(text: string, locale: string): string {
  const small = TITLE_SMALL_WORDS[locale === "tr" ? "tr" : "en"];
  const upperLocale = locale === "tr" ? "tr-TR" : "en-US";
  return text
    .split(/(\s+)/)
    .map((token, index) => {
      if (!token.trim()) return token;
      // Rakam ya da harf olmayan bir şey taşıyorsa yazarın yazdığı gibi kalır.
      if (/[\d%$·▲▼~/]/.test(token)) return token;
      // Zaten büyük harfli kısaltma.
      if (token === token.toLocaleUpperCase(upperLocale)) return token;
      const word = index === 0 ? token : token;
      if (index > 0 && small.has(word.toLocaleLowerCase(upperLocale))) {
        return word.toLocaleLowerCase(upperLocale);
      }
      return word.charAt(0).toLocaleUpperCase(upperLocale) + word.slice(1);
    })
    .join("");
}

/**
 * SAYI İLE BİRİMİ AYNI SATIRDA TUTAR.
 *
 * Kart künyelerinin ve ölçü etiketlerinin metnini rutin yazıyor ve o metin
 * düz boşluklarla geliyor: "▲ %13 Yıllık · Beklenti 6,69 Mr $". Dar bir
 * kartta satır sonu tam oraya denk geldiğinde dolar işareti TEK BAŞINA alt
 * satıra düşüyor (ölçüldü: bilanço kapağında 390 pikselde) — okuyan göz
 * için bu bir yazım hatası gibi duruyor, üstelik kartın boyunu bir satır
 * uzatıp yanındakiyle hizasını bozuyor.
 *
 * Sitenin kendi biçimlendiricileri bunu zaten çözmüştü (`MONEY_GAP`,
 * `SIGN_GAP` — ikisi de bölünmez boşluk); bu yardımcı aynı kuralı DIŞARIDAN
 * gelen metne uyguluyor. Yalnızca tanıdığı birimleri bağlıyor: sayı +
 * kısaltma ve simge + para işareti. Tanımadığı hiçbir boşluğa dokunmuyor,
 * yani cümlenin kırılma noktaları yerinde kalıyor.
 */
const TIE_UNIT = /(\d)\s+(T|Mr|Mn|Bin|B|M|K|TL|USD|EUR|mlr|mn|bin|puan|pts|bps|kat|adet|gün|ay|yıl|hafta|saat|sa|dk|sn|x)(?=$|[\s.,;:·)\]!?])/gi;
const TIE_MONEY = /(\S)\s+([$€₺])(?=$|[\s.,;:·)\]!?])/g;

export function tieFigures(text: string): string {
  return spaceRanges(text.replace(TIE_UNIT, "$1\u00A0$2").replace(TIE_MONEY, "$1\u00A0$2"));
}

/**
 * ARALIK TİRESİNE NEFES (30 Eylül, sahibinin bildirimi).
 *
 * Rutinin yazdığı aralıklar bitişik geliyor: "50,6–51,9 Mr $". Manşet
 * puntosunda (Mercek'in "Rakamlarla" bloğu, 32 punto) tire iki sayının
 * arasında kayboluyor ve değer tek bir uzun sayı gibi okunuyordu. İki
 * sayı arasındaki tireye iki yandan ince boşluk: öncesi BÖLÜNMEZ (tire
 * satır başına düşmesin), sonrası bölünebilir (dar kartta aralık tirenin
 * ardından kırılabilsin). Yalnızca rakam–rakam arasındaki tireye dokunur;
 * eksi işareti ("−5"), "10-K" ya da kelime arası tire etkilenmez.
 */
const RANGE_DASH = /([\d%])\s*([–—-])\s*(?=[%$€₺]?\d)/g;

export function spaceRanges(text: string): string {
  return text.replace(RANGE_DASH, (_, left: string, dash: string) => `${left}\u202F${dash === "-" ? "–" : dash}\u2009`);
}

/**
 * Yalnızca para simgesini bağlar, sayı ile birimi AYIRMAZ.
 *
 * Manşet sayılar için: "18,60 Mr $" dar bir kartta sığmıyor (ölçüldü,
 * 768'de metrik kartı 160 piksel) ve tamamı bağlanırsa satır hiç
 * kırılamıyor — `overflow-wrap:anywhere` devreye girip sayıyı rastgele bir
 * yerden ("18,60 M" / "r $") kesiyor. Tek başına dolar işaretinin alt
 * satıra düşmesi de kabul edilemez. Ortası doğru: kırılma NOKTASI sayı ile
 * birimin arası olsun, birim ile simge birlikte insin — "18,60" / "Mr $".
 */
export function tieCurrency(text: string): string {
  return text.replace(TIE_MONEY, "$1\u00A0$2");
}

/**
 * UZUN BİR METNİ OKUNABİLİR PARAGRAFLARA BÖLER.
 *
 * Teknik analizin değerlendirme metnini rutin TEK blok olarak yazıyor ve
 * telefonda sonuç on üç satırlık kesintisiz bir duvardı (ölçüldü, 390):
 * okuyucu nerede kaldığını kaybediyor, sayı yoğun cümleler birbirine
 * giriyordu. Metne dokunulmuyor — yalnızca CÜMLE SINIRLARINDAN gruplanıp
 * ayrı paragraflar olarak basılıyor.
 *
 * Kırılma noktası: nokta/ünlem/soru işaretinden sonra BOŞLUK ve ardından
 * büyük harf ya da rakam. Ondalık ayraç bu yüzden güvende — "1.581,86"da
 * noktadan sonra boşluk yok. Kısa metin hiç bölünmüyor; sondaki tek
 * cümlelik artık, öncekine katılıyor ki yetim bir satır kalmasın.
 */
export function proseParagraphs(
  text: string,
  { min = 200, max = 380 }: { min?: number; max?: number } = {},
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  /* Yazar kendisi boş satırla bölmüşse ona dokunulmuyor. */
  const written = trimmed.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  if (written.length > 1) return written;
  if (trimmed.length <= max) return [trimmed];

  const sentences = trimmed.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9"“(])/u);
  const paragraphs: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    current = current ? `${current} ${sentence}` : sentence;
    if (current.length >= min) {
      paragraphs.push(current);
      current = "";
    }
  }
  if (current) {
    if (paragraphs.length > 0 && current.length < min / 2) {
      paragraphs[paragraphs.length - 1] = `${paragraphs[paragraphs.length - 1]} ${current}`;
    } else {
      paragraphs.push(current);
    }
  }
  return paragraphs;
}

/** Piyasa yönü — renk ve işaret kararları hep bunun üzerinden verilir. */
export type Direction = "up" | "down" | "flat";

export function directionOf(change: number | null | undefined): Direction {
  if (change === null || change === undefined || Number.isNaN(change)) return "flat";
  if (change > 0) return "up";
  if (change < 0) return "down";
  return "flat";
}

/**
 * Yön, GÖRÜNEN sayıdan: `digits` haneye yuvarlanınca sıfır kalan değişim
 * nötrdür. Ham sayıdan alınınca +0,004 "%0,00" yazılıp yeşil boyanıyordu.
 */
export function shownDirection(change: number | null | undefined, digits = 2): Direction {
  if (!Number.isFinite(change)) return "flat";
  return /[1-9]/.test(formatPercent(change, "en", digits)) ? directionOf(change) : "flat";
}

const DIRECTION_TEXT: Record<Direction, string> = {
  up: "text-up",
  down: "text-down",
  flat: "text-muted",
};

const DIRECTION_WASH: Record<Direction, string> = {
  up: "bg-up-wash text-up",
  down: "bg-down-wash text-down",
  flat: "bg-surface-sunken text-muted",
};

export function directionText(d: Direction) {
  return DIRECTION_TEXT[d];
}

export function directionWash(d: Direction) {
  return DIRECTION_WASH[d];
}

/** 1234.5 → "1.234,50" (tr) / "1,234.50" (en) */
/**
 * F/K — fiyat ÷ hisse başı kâr (TTM).
 *
 * SAĞLAYICININ HAZIR `peTTM` DEĞERİ KULLANILMIYOR ve gerekçesi ölçüldü:
 * Finnhub o oranı kendi tarafında, geriden gelen bir fiyatla hesaplıyor.
 * 8 Ağustos 2026'da bakıldığında SNDK için `peTTM × epsTTM` çarpımı 1.144 $
 * veriyordu, oysa aynı anda kotasyon 1.212 $'dı — oran %5,6 eski fiyattan
 * geliyordu. MU'da
 * fark daha küçüktü ama aynı yöndeydi (867 $ / 878 $).
 *
 * Ekranda bunun bedeli şu: sayfanın üstünde "şu an 1.212 $" yazarken hemen
 * altındaki F/K başka bir fiyattan kuruluyor. Aynı sayfada iki fiyat, üstelik
 * hangisinin hangisi olduğu söylenmeden. Oranı burada kendimiz kurunca
 * bölen de bölünen de sayfanın gösterdiği sayı oluyor ve okuyucu isterse
 * çarpıp doğrulayabiliyor.
 *
 * Doğrulama: canlı fiyat ÷ epsTTM ile MU 19,87 · SNDK 16,63 çıkıyor; aynı
 * günün bağımsız tablosunda 19,80 ve 16,43. Kalan fark TTM penceresinin
 * kapanış çeyreğinden geliyor, fiyattan değil.
 *
 * Zarardaki şirkette (epsTtm ≤ 0) oran tanımsız — `null` döner, hücre hiç
 * basılmaz. Eksi bir F/K ekranda "ucuz" gibi okunuyor.
 */
export function peRatioOf(
  price: number | null | undefined,
  epsTtm: number | null | undefined,
): number | null {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    return null;
  }
  if (typeof epsTtm !== "number" || !Number.isFinite(epsTtm) || epsTtm <= 0) {
    return null;
  }
  return price / epsTtm;
}

/**
 * Basit hareketli ortalama — son `pencere` kapanışın aritmetik ortalaması.
 *
 * PENCERE DOLMADIYSA NULL. Yarım pencereyle hesaplanmış bir "200 günlük
 * ortalama" 200 günlük ortalama değildir; kısa geçmişli bir sembolde
 * (yeni halka arz, yeni eklenen sembol) sayı üretmek uydurma kesinlik olurdu.
 * Çağıran null'ı `NO_VALUE` olarak yazıyor.
 *
 * BARLAR GÜNLÜK OLMALI. `getChartBars(symbol, "1Y")` 254 bar döndürüyor
 * (ölçüldü) ve hepsi günlük; 200 günlük pencere oradan doluyor. "5Y" aralığı
 * TOPLULAŞTIRILMIŞ — 5 yıl için yalnızca 262 bar geliyor, yani barlar günlük
 * değil ve o aralıkla hesaplanan ortalama "200 gün" demek olmaz.
 *
 * Para birimi sorunu YOK: barlar da kotasyon da Alpaca'dan, ikisi de ABD
 * kotasyonu yani dolar. Finnhub metriklerindeki ana-borsa parası tuzağı
 * (bkz. `bandFiyatiKapsiyorMu`) buraya uğramıyor.
 */
export function hareketliOrtalama(
  closes: readonly number[],
  pencere: number,
): number | null {
  if (!Number.isInteger(pencere) || pencere <= 0) return null;
  if (closes.length < pencere) return null;
  const dilim = closes.slice(-pencere);
  let toplam = 0;
  for (const c of dilim) {
    if (typeof c !== "number" || !Number.isFinite(c)) return null;
    toplam += c;
  }
  return toplam / pencere;
}

/**
 * Sağlayıcının hisse başı ölçüleri BU menkul kıymete mi ait?
 *
 * BRK.B'de değildi. Finnhub metrik ucu B sınıfı için A SINIFININ rakamlarını
 * döndürüyor ve ekranda şunlar duruyordu: 506 dolarlık bir hisse için
 * "F/K 0,01", "Hisse Başına Kâr 59.668,81 $" ve "52 Hafta Bandı
 * 698.000 – 806.102 $". Üç sayı da sayfanın en üstündeki fiyatla açıkça
 * çelişiyordu; okuyucunun elinde onları düzeltecek hiçbir ipucu yoktu.
 *
 * TEST 52 HAFTA BANDI: canlı fiyat o bandın içinde olmalı. Band günlük
 * güncelleniyor ve gün içi hareket onu bir miktar aşabildiği için sınırlar
 * gevşek tutuldu (%30). Ölçüldü — 70 sembolün 69'unda fiyat bandın içinde,
 * tek aykırı BRK.B ve orada band fiyatın 1379 KATI. Yani eşik sınırda bir
 * karar değil: iki kat bile yanlış pozitif vermezdi.
 *
 * Para birimi farkı bu testi TETİKLEMEZ: ADR'de fiyat dolar, band ana
 * borsanın parası ve ikisi birbirini tutmaz (TSM'de band fiyatın ~6 katı).
 * Bu yüzden çağıran, testi yalnızca para birimi AYNIYKEN uyguluyor; ADR'nin
 * kendi çözümü ayrı ve zaten yazılı (`homeCurrency` dalı).
 */
export function bandFiyatiKapsiyorMu(
  price: number | null | undefined,
  low52: number | null | undefined,
  high52: number | null | undefined,
): boolean {
  if (
    typeof price !== "number" ||
    typeof low52 !== "number" ||
    typeof high52 !== "number" ||
    !Number.isFinite(price) ||
    !Number.isFinite(low52) ||
    !Number.isFinite(high52) ||
    price <= 0 ||
    low52 <= 0
  ) {
    /* Ölçülerden biri yoksa test YAPILAMAZ — "başarısız" değil "bilinmiyor".
       Çağıran bu durumda ölçüleri gizlemiyor; elde olanı gösteriyor. */
    return true;
  }
  return price >= low52 * 0.7 && price <= high52 * 1.3;
}

/**
 * Sayı ile para simgesi arasındaki BÖLÜNMEZ boşluk (U+00A0).
 * Türkçe yazımda simge sayıdan sonra ve arada boşlukla durur; satır sonunda
 * ayrılmamalı, yoksa dolar işareti tek başına bir alt satıra düşüyor.
 */
export const MONEY_GAP = "\u00A0";

/**
 * DEĞER YOK İŞARETİ — tek bir yarım çizgi (en dash, U+2013).
 *
 * Sitenin boş hücresi uzun çizgiydi (em dash, "—") ve dokuz biçimlendirici
 * ile doksana yakın elden yazılmış dize onu basıyordu: /hisse/NVDA'da yedi,
 * /bilancolar/adbe'de yedi hücre (23 Eylül taraması). Sahibin ekosistem
 * kuralı ve tasarım becerisinin §9.G maddesi uzun çizgiyi görünür metinde
 * tümüyle yasaklıyor.
 *
 * Tire (-) KULLANILAMAZ: sayı sütununda tek başına duran bir tire "eksi"
 * gibi okunuyor ve sitenin eksi işareti zaten ayrı bir karakter (U+2212,
 * `SIGN_GAP` notu). Yarım çizgi burada bir AYRAÇ değil, tablo geleneğindeki
 * "değer yok" işareti; tek başına, hiçbir şeyi birbirine bağlamadan durur.
 * İki şeyi ayırmak için kullanılmaz: ayraç virgül, iki nokta ya da `·`.
 *
 * Ekran okuyucu için anlam çağıranda: boş hücre `aria-label` ile "Veri
 * Yok" diyorsa o etiket korunur; işaret yalnızca görsel. Bir grubun
 * TAMAMI boşsa işaret değil cümle basılır (`t.common.noData`).
 */
export const NO_VALUE = "\u2013";

/**
 * DOLAR İŞARETİNİN YERİ DİLE BAĞLI — Türkçede sayıdan SONRA (507,12 $),
 * İngilizcede ÖNCE ($507.12).
 *
 * Site iki dilde de öne yazıyordu. Yanlış olduğu, yüzde işaretinde olduğu
 * gibi, kendi ürettiğimiz sayı ile yazılan metnin yan yana düştüğü yerde
 * görüldü: bilanço analizinde ajanın yazdığı ölçü kartları "9,12 Mr $"
 * derken hemen üstündeki künye "$403 Mr" diyordu — aynı ekranda iki imla.
 * İngilizce kayıtlarda ajan da öne yazıyor ("$9.12B"), yani dile bağlı kural
 * her iki tarafta da metinle uyuşuyor.
 */
/**
 * Kayıttaki para kodu → biçimlendiricinin seçeneği (24 Aralık 2026).
 *
 * BİLİNMEYEN PARA DOLAR DEĞİLDİR. Ekranlar `currency || true` yazıyordu ve
 * profili doğrulanamayan şirkette tutar `$` ile çıkıyordu: canlıda TSM'nin
 * 33,60 TWD'lik beklentisi "33,60 $" okunuyordu. Kod yoksa sayı işaretsiz.
 */
export function currencyOption(code: string | null | undefined): string | false {
  return code?.trim() || false;
}

export function withCurrency(
  body: string,
  locale: string,
  /**
   * ISO para birimi kodu. Verilmezse ya da USD ise dolar simgesi kullanılır.
   *
   * DOLAR VARSAYILAMAZ. Finnhub'ın metrik ve profil uçları sayıları şirketin
   * ANA BORSASININ para biriminde veriyor; site ise hepsini `$` ile basıyordu.
   * /hisse/TSM'de başlıkta ADR fiyatı "419,55 $" dururken hemen altındaki
   * tabloda "52 Hafta En Yüksek 2.535,00 $" yazıyordu — okuyucu, fiyatı
   * 52 haftalık en düşüğünün üçte biri olan bir hisse görüyordu. Sayı yanlış
   * değildi, para birimi yanlıştı (2.535 TWD).
   *
   * Kod bilinmiyorsa simge yerine kodun kendisi yazılır; "TWD" demek "$"
   * demekten hem doğru hem de okuyucuya daha çok şey söylüyor.
   */
  code?: string | null,
): string {
  if (!code || code === "USD") {
    return locale === "tr" ? `${body}${MONEY_GAP}$` : `$${body}`;
  }
  return `${body}${MONEY_GAP}${code}`;
}

/**
 * Intl BİÇİMLENDİRİCİLERİ BİR KEZ KURULUR (20 Ekim). Buradaki her sayı ve
 * tarih yardımcısı her çağrıda yeni bir `Intl.NumberFormat` /
 * `DateTimeFormat` kuruyordu: Node 22'de kurmak ~35 / ~80 µs, hazırını
 * kullanmak ~0,7 µs. Ölçüm (Node 22): /sirketler'in 60 satırlık tablosunun
 * biçimlendirmesi 9,6 → 2,2 ms, 100 tarih künyesi 7,5 → 0,25 ms — her SSR'da,
 * tek VPS'in tek iş parçacığında, istemci tablolarında bir kez daha.
 * Seçenekler dil × hane sayısıyla sınırlı, anahtar ikisinden kurulur; çıktı
 * bayt bayt aynı (eski sürümle 630 bin karşılaştırma, fark 0;
 * tests/format-cache.test.ts). Desen lib/session-clock.ts'in KEYS/CLOCKS'u.
 */
const intlTag = (locale: string) => (locale === "tr" ? "tr-TR" : "en-US");

const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>();

/** Sabit ondalıklı sayı biçimi: `digits` hem alt hem üst sınır. */
function numberFormat(locale: string, digits: number): Intl.NumberFormat {
  const key = `${intlTag(locale)}|${digits}`;
  let format = NUMBER_FORMATS.get(key);
  if (!format) {
    format = new Intl.NumberFormat(intlTag(locale), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    NUMBER_FORMATS.set(key, format);
  }
  return format;
}

/** Hisse FİYATININ ondalığı: 1 doların altında dört, yoksa "0,00" yazar.
 * Kâr ve değişim gibi tutarlara uygulanmaz. */
export function sharePriceDigits(price: number | null | undefined): number {
  return typeof price === "number" && Math.abs(price) < 1 ? 4 : 2;
}

/**
 * EKSİ İŞARETİ SİMGENİN ÖNÜNDE — "−$0.19" / "−0,19 $", "$-0.19" değil.
 *
 * İşaret sayının parçası olarak biçimlendirilip başına dolar konunca ortaya
 * "$-0,19" çıkıyordu: zarar açıklayan şirketlerin hisse başı kârı analiz
 * tablosunda böyle yazılıyordu ve dolarla tire yan yana bir kısa çizgi gibi
 * okunuyor, sayının negatif olduğu bir bakışta seçilmiyordu. Sitenin yüzde
 * biçimi aynı sorunu çoktan çözmüştü (`−%0,37`); para birimi de aynı işareti
 * (U+2212) ve aynı dar boşluğu kullanıyor.
 */
export function formatPrice(
  value: number | null | undefined,
  locale: string,
  /** `currency: true` dolar demek; ISO kodu verilirse o para birimi yazılır. */
  opts: { currency?: boolean | string; digits?: number } = {},
) {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  const { currency = false, digits = 2 } = opts;
  const nf = numberFormat(locale, digits);
  if (!currency) return nf.format(value);
  const body = withCurrency(
    nf.format(Math.abs(value)),
    locale,
    typeof currency === "string" ? currency : null,
  );
  return value < 0 ? `−${SIGN_GAP}${body}` : body;
}

/**
 * Yüzde işaretinin yeri DİLE bağlı: Türkçede sayıdan önce (%372, −%0,37),
 * İngilizcede sonra (372%, −0.37%).
 *
 * Site uzun süre iki dilde de sonuna yazıyordu. Yanlış olduğu bilanço
 * sayfasında görünür oldu: ajanın yazdığı serbest metinler kurala uyup
 * "%372" derken, bizim biçimlendirdiğimiz aynı sayı yan hücrede "372%"
 * çıkıyordu. Aynı kartta iki yazım.
 */
/**
 * İşaretle sayı arasındaki dar boşluk — U+202F (dar bağlantısız boşluk).
 *
 * "+%2.902" ve "≈187,53" gibi dizelerde işaret sayıya yapışık duruyordu ve
 * ikisi tek bir simge gibi okunuyordu. Normal boşluk kullanılamaz: satır
 * sonuna denk geldiğinde işaret üst satırda, sayı alt satırda kalır ve
 * "−" tek başına bir tire gibi görünür. U+202F hem dar hem bölünmez.
 *
 * Yönü ▲/▼ ile veren yerlerde ok ayrı bir düğümde durur ve boşluğu
 * `gap-*` verir; bu sabit yalnızca dizeye gömülü işaretler içindir.
 */
export const SIGN_GAP = " ";

function withPercent(formatted: string, locale: string, sign = "") {
  const lead = sign ? `${sign}${SIGN_GAP}` : "";
  return locale === "tr" ? `${lead}%${formatted}` : `${lead}${formatted}%`;
}

/**
 * METİN İÇİN yüzde (18 Ekim): işaret sayıya bitişik ("+%38,7"). Ekran
 * figüründeki ince SIGN_GAP, Claude notlarının girdisinde kalınca model onu
 * düz boşluğa çeviriyordu ("+ %38,68" — canlıda karşılaştırma notunda
 * görüldü). Claude'a giden her yüzde bundan geçer; posta da (emailPercent).
 */
export function formatPercentText(value: number, locale: string, digits = 2): string {
  return formatPercent(value, locale, digits).replace(new RegExp(`^([+\u2212])${SIGN_GAP}`, "u"), "$1");
}

/**
 * Değişim yüzdesi — işaret her zaman gösterilir.
 *
 * `digits` fiyat değişimi için 2'de kalır ama bilanço büyümeleri üç haneli
 * olabiliyor ve "+372,00%" ondalıkları gürültü; oralarda 0–1 hane isteniyor.
 */
export function formatPercent(
  value: number | null | undefined,
  locale: string,
  digits = 2,
) {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  const formatted = numberFormat(locale, digits).format(Math.abs(value));
  /* SIFIRA YUVARLANAN DEĞER İŞARETSİZ (26 Kasım, görsel tur: gün satırında
     "−%0,0" basılıyordu). İşaret, yazılan rakamın anlattığı yönü söyler;
     ekranda sıfır yazıyorsa yön yoktur. */
  const sign = !/[1-9]/.test(formatted) ? "" : value > 0 ? "+" : value < 0 ? "−" : "";
  return withPercent(formatted, locale, sign);
}

/** Düzey yüzdesi (marj): artıya işaret yok, EKSİ yazılır. `formatPercentPlain`
 * mutlak değer alır; karşılaştırmada zarardaki şirketin marjı artı duruyordu. */
export function formatLevelPercent(value: number, locale: string, digits = 1): string {
  /* Sıfıra yuvarlanan eksi işaretsiz ("−%0,0" yazılmaz; `formatPercent` kuralı). */
  const plain = formatPercentPlain(value, locale, digits);
  return `${value < 0 && /[1-9]/.test(plain) ? "−" : ""}${plain}`;
}

/**
 * İşARETSİZ yüzde — 372 → "%372" / "372%".
 *
 * Yanında zaten ▲/▼ oku duran değerler için. `formatPercent` işareti her
 * zaman basıyor ve ok ile birleşince "▲ +372%" gibi iki kez yön bildiren bir
 * dize çıkıyordu.
 */
export function formatPercentPlain(
  value: number | null | undefined,
  locale: string,
  digits = 1,
) {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  const formatted = numberFormat(locale, digits).format(Math.abs(value));
  return withPercent(formatted, locale);
}

/** Mutlak değişim — 2.41 → "+2,41" */
export function formatChange(value: number | null | undefined, locale: string) {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  const formatted = numberFormat(locale, 2).format(Math.abs(value));
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return sign ? `${sign}${SIGN_GAP}${formatted}` : formatted;
}

/**
 * Piyasa değeri — 3210000000 → "3,21 Mr", 1e12 → "1,00 T"
 *
 * ÜÇ ANLAMLI HANE, ondalık sayısı sabit değil. `maximumFractionDigits: 2`
 * yeterli görünüyordu ama sütun hâlinde okununca dağılıyordu: tam trilyonluk
 * bir şirket "1 T", yanındaki "1,11 T" yazıyor ve ikisi aynı ölçekte
 * olmadıkları izlenimini veriyordu. Ondalık hane artık büyüklüğe göre
 * seçiliyor — 1–9 arası iki, 10–99 arası bir, 100'den büyükte sıfır:
 *
 *   1,00 T · 4,32 T · 875 Mr · 54,3 Mr · 3,21 Mr · 612 Mn
 *
 * HER YERE İKİ ONDALIK KOYULMADI çünkü "875,00 Mr" olmayan bir kesinlik
 * iddia ediyor: sayı hisse adedi × fiyattan geliyor ve son iki hanesi
 * gün içinde zaten oynuyor. Üç anlamlı hane hem sütunu hizalı tutuyor hem
 * de sayının gerçekten taşıdığı bilgiyi yazıyor.
 */
/**
 * Kısaltılmış dolar tutarı — "$403 Mr", "−$1,20 Mr".
 *
 * SİMGE HER YERDE AYNI YERDE. Aynı büyüklük sitede iki farklı biçimde
 * yazılıyordu: piyasalar ve şirketler dizininde "$70,4 Mr", bilanço
 * analizinde ve hisse künyesinde "70,4 Mr $". Aynı şirketin piyasa değeri
 * iki ekranda iki imlayla duruyordu. Simge önde, çünkü fiyatlar da öyle
 * yazılıyor (`formatPrice` → "$507,12") ve iki biçim arasında seçim
 * yapılacaksa sayının başındaki simge sitenin geri kalanıyla uyuyor.
 *
 * Eksi işareti — para birimi kuralının aynısı — simgenin ÖNÜNDE.
 */
export function formatMoneyCompact(
  value: number | null | undefined,
  locale: string,
  /**
   * ISO para birimi kodu — verilmezse dolar. `formatPrice` ile aynı gerekçe:
   * sağlayıcının bilanço tahminleri de şirketin ana borsasının parasında
   * geliyor ve dolar sanılıyordu. /hisse/TSM'de "Gelir Beklentisi 1,47 T $"
   * yazıyordu — bir çeyrekte bir buçuk trilyon dolar; sayı TWD idi.
   */
  code?: string | null | false,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  const compact = formatCompact(Math.abs(value), locale);
  /* `false`: para birimi bilinmiyor, işaret basılmaz (`currencyOption`). */
  const body = code === false || code === "" ? compact : withCurrency(compact, locale, code);
  return value < 0 ? `−${SIGN_GAP}${body}` : body;
}

export function formatCompact(
  value: number | null | undefined,
  locale: string,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  const abs = Math.abs(value);
  const units =
    locale === "tr"
      ? [
          { v: 1e12, s: "T" },
          { v: 1e9, s: "Mr" },
          { v: 1e6, s: "Mn" },
          /* "Bin", "B" DEĞİL. Kısaltma Türkçede doğru ama bu site ABD
             borsasını anlatıyor ve okuduğu her kaynakta "B" milyar demek:
             aynı takvim ekranında milyarlar "Mr" ile yazılırken bir hücrede
             "428 B $" görmek, 428 bin dolarlık geliri 428 milyar gibi
             okutuyordu. Yazılı hâli kısaltmanın bütün belirsizliğini
             kaldırıyor ve iki karakter uzun. */
          { v: 1e3, s: "Bin" },
        ]
      : [
          { v: 1e12, s: "T" },
          { v: 1e9, s: "B" },
          { v: 1e6, s: "M" },
          { v: 1e3, s: "K" },
        ];
  /** 1–9 → 2 hane, 10–99 → 1, 100+ → 0. Toplam her zaman üç anlamlı hane. */
  const digitsFor = (scaled: number) => {
    const size = Math.abs(scaled);
    if (size >= 100) return 0;
    if (size >= 10) return 1;
    return 2;
  };
  const nf = (digits: number) => numberFormat(locale, digits);

  for (let i = 0; i < units.length; i += 1) {
    if (abs < units[i]!.v) continue;
    let unit = units[i]!;
    let scaled = value / unit.v;
    /* Yuvarlama üst birime taşabilir: 999.996 Mr, sıfır ondalıkla "1.000 Mr"
       olurdu — doğrusu "1,00 T". Taşma varsa bir üst birime geçilir. */
    if (i > 0 && Math.abs(Number(scaled.toFixed(digitsFor(scaled)))) >= 1000) {
      unit = units[i - 1]!;
      scaled = value / unit.v;
    }
    /* BİRİM SAYIDAN KOPMAZ. Aradaki boşluk düz bir boşluktu ve dar bir
       hücrede satır tam oradan kırılıyordu: karşılaştırma tablosunda 58
       piksellik sütunda "4,43" bir satırda, "T $" ötekinde duruyor ve satır
       ötekilerden 19 piksel uzuyordu (ölçüldü). `MONEY_GAP` bu depoda zaten
       para simgesi için kullanılıyor; birim kısaltması da aynı kuralın
       içinde — ikisi tek bir okuma. */
    return `${nf(digitsFor(scaled)).format(scaled)}${MONEY_GAP}${unit.s}`;
  }
  return nf(digitsFor(value)).format(value);
}

/** Hacim — tam sayı, binlik ayraçlı */
export function formatVolume(value: number | null | undefined, locale: string) {
  if (value === null || value === undefined || Number.isNaN(value)) return NO_VALUE;
  /* Eski `{ maximumFractionDigits: 0 }` ile aynı biçim: alt sınır verilmeyince
     0'a iner (ECMA-402), yani `numberFormat(locale, 0)`. */
  return numberFormat(locale, 0).format(value);
}

/** "az önce" / "3 dk önce" — veri tazeliği damgası için. */
export function timeAgo(date: Date | string, locale: string): string {
  const then = typeof date === "string" ? new Date(date) : date;
  const seconds = Math.floor((Date.now() - then.getTime()) / 1000);

  if (seconds < 45) return locale === "tr" ? "az önce" : "just now";
  const rtf = new Intl.RelativeTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    numeric: "auto",
  });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, secondsInUnit] of units) {
    if (seconds >= secondsInUnit) {
      return rtf.format(-Math.floor(seconds / secondsInUnit), unit);
    }
  }
  return rtf.format(-seconds, "second");
}

/**
 * Kullanıcı adını tek bir biçime indirger — TÜRKÇE "İ" DAHİL.
 *
 * Düz `toLowerCase()` yetmiyor: Türkçe klavyede yazılan büyük "İ"yi JS
 * "i̇" yapıyor, yani "i" harfinin arkasına ayrı bir birleşen nokta
 * ekliyor. Sonuç iki yerde birden kırılıyordu — kayıtta `^[a-z0-9_]{3,20}$`
 * doğrulaması patlıyor ve kullanıcı "kullanıcı adı biçimi" hatası alıyor,
 * girişte ise ad eşleşmeyip "hatalı kullanıcı adı veya şifre" dönüyor.
 * Mobilde ilk harf kendiliğinden büyüdüğü için bu yol kazara değil, TİPİK
 * akış.
 *
 * `İ → I` ve `ı → i` eşlemeleri küçültmeden ÖNCE yapılıyor: sonra yapılsa
 * "İ" zaten bozulmuş oluyor. NFKC normalizasyonu ayrı yazılmış birleşen
 * noktayı da tek koda topluyor.
 */
/**
 * Sayıya göre tekil/çoğul biçim seçer.
 *
 * Dört etiket İngilizcede yalnızca çoğul yazılmıştı ve tek şirketin bilanço
 * açıkladığı gün — takvimde sık — başlık "1 companies" yazıyordu; arama tek
 * analiz döndürünce "1 analyses" çıkıyordu. Türkçe tarafta sorun yok, orada
 * sayıdan sonra çoğul eki gelmiyor: iki değer de aynı yazılıyor ve bu
 * fonksiyon hangisini seçerse seçsin sonuç değişmiyor.
 *
 * Sözlükte `eventOne`/`eventMany` çifti bu iş için zaten vardı; desen
 * yalnızca dört yere uygulanmamıştı.
 */
export function plural(count: number, one: string, many: string): string {
  return Math.abs(count) === 1 ? one : many;
}

export function normalizeUsername(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/İ/g, "I")
    .replace(/ı/g, "i")
    .toLowerCase()
    .trim();
}

/**
 * Okuyucunun yazdığı sayı — fiyat hedefi ya da yüzde eşiği (16 Ekim).
 *
 * Site fiyatı dilin biçimiyle basıyor (TR "1.477,21", EN "1,477.21") ve
 * okuyucu da öyle yazıyor. Eski okuyucu virgülü noktaya çevirip geçiyordu:
 * Türkçe "1.500" 1,5 okunuyor, SNDK'ye kurulan 1.500 dolarlık alarm 1,50
 * dolara yazılıyordu (asla tetiklenmez ya da hemen tetiklenir). Kural:
 * - Dilin binlik kalıbı TAM uyuyorsa (TR `1.500` / `1.500,25`, EN `5,100` /
 *   `5,100.75`) gruplar silinir.
 * - Binlik grup SIFIRLA BAŞLAMAZ (24 Aralık 2026): `0.500` 500 okunuyor,
 *   yarım dolarlık alarm 500 dolara kuruluyordu. İlk grubu sıfır olan sayı
 *   ondalıktır (aynı kural `lib/decimal-input.ts` → `parseAmount`).
 * - Tek ayırıcı + 1–2 ya da 4+ hane ondalıktır, iki dilde de: `245,50`,
 *   `245.50`, `2,25` — eski davranış korunuyor.
 * - Geri kalan karışık biçim REDDEDİLİR (null): yanlış okumaktansa sormak.
 * `$`, `%` ve boşluk yok sayılır.
 */
export function parseDecimalInput(raw: string, locale: "tr" | "en"): number | null {
  const s = raw.trim().replace(/[\s$%\u00a0]/g, "");
  if (!s) return null;
  let normalized: string | null = null;
  const grouped = locale === "tr" ? /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/ : /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/;
  if (grouped.test(s)) {
    normalized = locale === "tr" ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (/^\d+([.,]\d+)?$/.test(s)) {
    normalized = s.replace(",", ".");
  }
  if (normalized === null) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function isValidSymbol(symbol: string): boolean {
  return /^[A-Z][A-Z.-]{0,9}$/.test(symbol);
}

/**
 * Postgres `uuid` sütununa gidecek kimlik biçimde doğru mu (11 Aralık 2026
 * güvenlik taraması). Formdan gelen kimlik doğrudan `eq(uuidSütun, id)`e
 * veriliyordu: "abc" gibi bir değer sorguyu `invalid input syntax for type
 * uuid` ile düşürüyor, eylem 500 dönüyor ve hata yönetimin hata tablosuna
 * yazılıyordu. Biçimsiz kimlik veritabanına hiç gitmez.
 */
export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

/**
 * Dışarıya açılan bağlantıları süzer — yalnızca http(s) geçer.
 *
 * `href` değerlerinin hepsi bizim yazdığımız metinden gelmiyor: haber ve
 * şirket sitesi adresleri sağlayıcıdan, mercek yazılarının kaynak listesi
 * ise /api/mercek ucundan geliyor. Zod'un `.url()` doğrulaması bu iş için
 * yeterli değil — `new URL()` tabanlı olduğu için `javascript:alert(1)` de
 * geçerli bir URL sayılıyor ve `<a href>` içine konduğunda tıklandığında
 * çalışan bir betiğe dönüşüyor.
 *
 * Gerçekleşme ihtimali düşük (uçlar secret'la korunuyor, sağlayıcılar
 * güvenilir) ama bedeli tek satır ve React'in JSX kaçışı bu vektörü
 * kapatmıyor — href öznitelikleri kaçışın kapsamı dışında.
 *
 * Geçmeyen adres null döner; çağıran taraf bağlantıyı düz metne düşürür.
 */
export function safeExternalUrl(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : null;
  } catch {
    // Göreli ya da bozuk adres — dış bağlantı olarak kullanılamaz.
    return null;
  }
}

/* --------------------------------------------------------------------------
   Tarih ve çift saat gösterimi
   Kaynaklar ET (New York) yayınlar; kullanıcı Türkiye'de okur. Tarihler
   Türkiye alışkanlığına göre ("6 Ağustos Perşembe"), saatler ET · TR çifti
   olarak gösterilir.
   -------------------------------------------------------------------------- */

const DATE_FORMATS = new Map<string, Intl.DateTimeFormat>();

/**
 * Tarih biçimi bir kez kurulur — gerekçe `numberFormat` üzerinde (20 Ekim).
 * Anahtar etiket + seçeneklerin kendisi: her çağıran sabit bir seçenek
 * nesnesi veriyor, iki ayrı yerin aynı seçeneği aynı biçimi paylaşır.
 */
function dateFormat(tag: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${tag}|${JSON.stringify(options)}`;
  let format = DATE_FORMATS.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(tag, options);
    DATE_FORMATS.set(key, format);
  }
  return format;
}

/** "2026-08-06" → "6 Ağustos Perşembe" / "Thursday, August 6" */
export function formatEtDateLong(dateStr: string, locale: string): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  if (locale === "tr") {
    const day = dateFormat("tr-TR", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(date);
    const weekday = dateFormat("tr-TR", {
      weekday: "long",
      timeZone: "UTC",
    }).format(date);
    return `${day} ${weekday}`;
  }
  return dateFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** "2026-08-06" → "06.08.2026" / "08/06/2026" */
export function formatEtDateShort(dateStr: string, locale: string): string {
  const [y, m, d] = dateStr.split("-");
  return locale === "tr" ? `${d}.${m}.${y}` : `${m}/${d}/${y}`;
}

/**
 * "2026-08-06" → "6 Ağu" / "Aug 6"
 *
 * Dar sütunlarda tam tarih ("06.08.2026") komşu sütuna taşıyordu; yıl zaten
 * her satırda aynı ve bilgi taşımıyor. Yılı gerçekten gereken yerlerde
 * `formatEtDateShort` duruyor.
 */
/**
 * "Güncel Olmayabilir" işareti — gerekirse tarihiyle.
 *
 * `DataStamp` bir panelin altına sığıyor ama her yere sığmıyor: uzun bir
 * tablonun başlığı, bir çipin künyesi ve alt şeridin grup başlığı tek satırlık
 * bir metin istiyor. Bu üç yer de aynı cümleyi kendi içinde kuruyordu.
 *
 * TARİH YALNIZCA BUGÜN DEĞİLSE yazılıyor — damganın kuralının aynısı
 * (gerekçesi sözlükteki `updatedOn` üzerinde): bugünse fazladan bir kelime,
 * dünse iddianın kendisi. Gün karşılaştırması İSTANBUL takvimiyle yapılıyor,
 * sunucunun yerel günüyle değil; sunucu UTC'de koşuyor ve gece yarısı ile
 * 03:00 arasındaki her damgayı "dün" ilan ederdi.
 */
export function staleMark(
  label: string,
  at: Date | null | undefined,
  locale: string,
  now: Date = new Date(),
): string {
  if (!at || !Number.isFinite(at.getTime())) return label;
  const day = (value: Date) =>
    dateFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(value);
  if (day(at) === day(now)) return label;
  const date = dateFormat(intlTag(locale), {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
  }).format(at);
  return `${label} · ${date}`;
}

/**
 * "2026-09-21" → "21 Eyl 2026" / "Sep 21, 2026"
 *
 * Yılı GEREKEN okunur tarih: halka arz, endeks kompozisyonu, geçmiş
 * bilanço satırları. Kamuya açık ekranlarda "21.09.2026" gibi rakamsal
 * tarihler "22 Eylül Salı" biçimiyle yan yana duruyordu (23 Eylül
 * taraması: ana sayfa, piyasalar, hisse, bülten); tek kural: yıl
 * gerekmiyorsa `formatEtDateCompact`, gerekiyorsa bu. Rakamsal
 * `formatEtDateShort` yalnızca yönetim panelinin yoğun tablolarında.
 */
export function formatEtDateMedium(dateStr: string, locale: string): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  return dateFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatEtDateCompact(dateStr: string, locale: string): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  return dateFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Tarih karosunun iki parçası — büyük gün numarası ve altında kısa ay
 * ("24" · "Eyl"). Takvim şeridi, sıradaki açıklama kartı ve yaklaşan
 * bilançolar aynı karoyu çiziyor; üç ayrı Intl kurulumu yerine tek yer.
 * `formatEtDateCompact` ile aynı çapa: öğlen UTC, saat dilimi kayması yok.
 */
export function etDateParts(dateStr: string, locale: string): { day: string; month: string } {
  const parts = dateFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatToParts(new Date(`${dateStr}T12:00:00Z`));
  return {
    day: parts.find((part) => part.type === "day")?.value ?? "",
    month: parts.find((part) => part.type === "month")?.value.replace(/\.$/, "") ?? "",
  };
}

/**
 * Göreli gün: "Bugün" · "Yarın" · "3 Gün Sonra".
 *
 * Takvim sayfasının kendi içinde duruyordu; yaklaşan bilançolar ve ana
 * sayfanın zil künyesi de aynı rozeti basmaya başlayınca buraya taşındı —
 * üç ekranda üç ayrı yazım olmasın. Negatif uzaklık için çağıran karar
 * verir; burada geçmiş gün yazılmaz.
 */
export function relativeDayLabel(
  away: number,
  labels: { today: string; tomorrow: string; daysAway: string },
): string {
  if (away <= 0) return labels.today;
  if (away === 1) return labels.tomorrow;
  return `${away} ${labels.daysAway}`;
}

/**
 * Haber gerçekten bu şirketle mi ilgili?
 *
 * `news.symbols` alanı her zaman haberin KONUSUNU söylemiyor: günlük senkron,
 * en büyük şirketlerin haber uçlarını tek tek geziyor ve sağlayıcı sembol
 * döndürmediğinde kaydı çekildiği sembolle damgalıyor. Sonuç: "Palantir, AMD,
 * Coherent, SpaceX…" başlıklı genel bir piyasa yazısı MU etiketiyle
 * duruyor. Künyeye Micron logosu koyduğumuz anda bu sessiz bir yanlıştan
 * görünür bir yanlışa dönüştü.
 *
 * Bu yüzden logo, ancak şirket BAŞLIKTA gerçekten geçiyorsa gösterilir:
 * sembolün kendisi ya da şirket adının ilk kelimesi ("Micron Technology Inc"
 * → "micron"). Geçmiyorsa nötr sembol karosu kalır — eksik bilgi, yanlış
 * bilgiden iyidir.
 *
 * EŞLEŞME SIKI (20 Ekim). Sembol küçük harfe indirilip `\b` ile, ad düz
 * `includes` ile aranıyordu ve ikisi de neredeyse her başlıkta tutuyordu:
 * "Stocks rally on Fed…" ON, "why it matters now" NOW, "don't" T, "precious
 * metals" META, "deliver relief" LLY ("eli"), "Texas heat wave" TXN; adı
 * "The Goldman Sachs Group" olan GS'nin ilk kelimesi "the" idi. Kural artık:
 * - Sembol BÜYÜK HARFLE ve tek başına geçer ("NVDA", "NVDA's"). `$SYM` her
 *   zaman sayılır; çıplak biçim tek harfli sembolde ("Is Nvidia A Buy?") ve
 *   `PAREN_STOPLIST` kısaltmalarında (AI, IT, ON, NOW…) sayılmaz —
 *   lib/autolink.ts'in kuralı.
 * - Ad kelime sınırıyla aranır ("Meta'nın" tutar, "metals" tutmaz); baştaki
 *   "The" atlanır. İlk kelime genel bir sözcükse (`GENERIC_NAME_WORDS`) ilk
 *   iki kelime istenir, araya bağlaç giriyorsa üç: "texas instruments",
 *   "bank of america". Adın o kadar kelimesi yoksa ("Dow") ad eşleşme
 *   üretmez, yalnız sembol kalır.
 * - MARKA İSTİSNASI (20 Ekim). Liste genişleyince Visa, Target, Travelers,
 *   Progressive, Block ve Strategy'nin adı da hiç eşleşmez oldu: "Visa
 *   Inc." iki kelime istiyordu ve başlık "Visa beats…" diyor. V tek harf
 *   olduğu için Visa yalnız "$V" ile tanınıyor, hisse sayfasındaki "adı
 *   geçen önce" haber sırası da Visa'da çalışmıyordu. Kurumsal son ekler
 *   ve parantezli künyeler atılınca ("Inc.", "Companies (The)",
 *   "(MicroStrategy)") geriye TEK kelime kalan ve `BRAND_NAMES`te duran
 *   adlar o kelimeyle eşleşir — ama yalnız özel ad yazımıyla ("Visa",
 *   "VISA"): "student visa", "price target", "holiday travelers" küçük
 *   harfle geçen genel sözcük. Başlık düzeninde ("Analyst Lifts Price
 *   Target…") büyük harf ayırt etmediği için bilinen kalıp ayrıca silinir
 *   (`generic`). Tek kelimesi marka olmayan ad ("Dow Inc.") eski kuralda
 *   kalır: "Dow jumps" endeks haberidir. İkinci kelimesi gerçek ad olan
 *   ("State Street") hep iki kelime ister — "state" de "street" de tek
 *   başına eşleşmez.
 *
 * Liste `db/seed/indices.ts` → `ALL_MEMBERS` adlarının ilk kelimeleri
 * taranarak genişletildi (20 Ekim): ilk liste "price target" → TGT, "trade
 * talks" → TTD, "S&P 500" → SPGI, "best stocks" → BBY, "Dow jumps" → DOW,
 * "Federal Reserve" → FRT eşleşmelerini bırakıyordu. İlk kelimesini başka
 * bir üyeyle paylaşanlar da burada (Charles River / Charles Schwab, Johnson
 * Controls / Johnson & Johnson): tek kelime yanlış şirketin logosunu basıyordu.
 * "s&p" bölmeden tek parça çıkar, `&` kaçışsız kalır → "s&p global".
 */
export const GENERIC_NAME_WORDS: ReadonlySet<string> = new Set([
  "advanced", "air", "american", "applied", "bank", "best", "block",
  "booking", "capital", "carrier", "charles", "constellation", "delta",
  "digital", "dollar", "dow", "equity", "expand", "extra", "fair", "federal",
  "fidelity", "first", "gen", "general", "global", "home", "host", "international",
  "iron", "johnson", "live", "monster", "morgan", "news", "northern", "old",
  "principal", "progressive", "public", "quest", "regions", "republic",
  "rocket", "royal", "s&p", "southern", "southwest", "state", "steel",
  "strategy", "super", "taiwan", "target", "texas", "trade", "travelers",
  "union", "united", "universal", "visa", "waste", "wells", "west", "western",
  "williams",
]);
const NAME_JOINERS: ReadonlySet<string> = new Set(["of", "&", "and"]);
/** Adın sonundaki künye — marka denetiminde atılır ("Visa Inc." → visa). */
const CORPORATE_SUFFIXES: ReadonlySet<string> = new Set([
  "co", "companies", "company", "corp", "corporation", "group", "holdings",
  "inc", "llc", "ltd", "plc",
]);
/** İlk kelimesi `GENERIC_NAME_WORDS`te olup gündelik adı o tek kelime olan
    şirketler: özel ad yazımıyla eşleşir (gerekçe yukarıda, "MARKA
    İSTİSNASI"). `generic`: büyük harfle de yazılan bilinen genel kalıp. */
const BRAND_NAMES: ReadonlyMap<string, { proper: string; generic?: RegExp }> = new Map([
  ["block", { proper: "Block" }],
  ["progressive", { proper: "Progressive" }],
  ["strategy", { proper: "Strategy" }],
  ["target", { proper: "Target", generic: /price\s+target|target\s+prices?/gi }],
  ["travelers", { proper: "Travelers" }],
  ["visa", { proper: "Visa" }],
]);
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function headlineMentions(
  headline: string,
  symbol: string,
  name?: string | null,
): boolean {
  const ticker = escapeRegExp(symbol.toUpperCase());
  if (new RegExp(`(?<![A-Za-z0-9])\\$${ticker}(?![A-Za-z0-9])`).test(headline)) return true;
  if (
    symbol.length >= 2 &&
    !PAREN_STOPLIST.has(symbol.toUpperCase()) &&
    new RegExp(`(?<![A-Za-z0-9$])${ticker}(?![A-Za-z0-9])`).test(headline)
  ) {
    return true;
  }

  // Şirket adının ilk kelimesi — "Inc", "Corp" gibi son ekler eşleşme üretmez.
  const words = (name ?? "").trim().toLowerCase().split(/[\s,.]+/).filter(Boolean);
  if (words[0] === "the") words.shift();
  const first = words[0];
  if (!first || first.length < 3) return false;
  const core = [...words];
  while (core.length > 1 && (CORPORATE_SUFFIXES.has(core.at(-1)!) || core.at(-1)!.startsWith("("))) core.pop();
  const brand = core.length === 1 ? BRAND_NAMES.get(first) : undefined;
  if (brand) {
    const text = brand.generic ? headline.replace(brand.generic, " ") : headline;
    const forms = [brand.proper, brand.proper.toUpperCase()].map(escapeRegExp).join("|");
    return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${forms})(?![\\p{L}\\p{M}\\p{N}])`, "u").test(text);
  }
  const take = !GENERIC_NAME_WORDS.has(first) ? 1 : NAME_JOINERS.has(words[1] ?? "") ? 3 : 2;
  if (words.length < take) return false;
  const phrase = words.slice(0, take).map(escapeRegExp).join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${phrase}(?![\\p{L}\\p{M}\\p{N}])`, "u").test(
    headline.toLowerCase(),
  );
}


/**
 * FRED serisinin dönem künyesi: "2026-06" → "Haziran 2026".
 *
 * NEDEN PAYLAŞILAN: makro ekranı bu künyeyi sayının yanına koyuyordu ama ana
 * sayfadaki Makro Özeti paneli koymuyordu — aynı sayı orada 23 puntoyla ve
 * TARİHSİZ duruyordu. TÜFE ve istihdam haftalar geriden yayımlanır; okuyucu
 * büyük puntolu bir sayıyı bugünün verisi sanıyordu. Projenin "eski veriyi
 * damgasız gösterme" kuralı tam olarak bunu yasaklıyor.
 */
export function formatPeriodLabel(
  period: string | null,
  locale: string,
): string {
  if (!period) return NO_VALUE;
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  return dateFormat(intlTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${match[1]}-${match[2]}-15T12:00:00Z`));
}


/**
 * Ekonomik olay değeri — `economic_events.actual` / `.forecast`.
 *
 * Sütun `text` ve içinde sağlayıcının yazdığı ham dize duruyor ("2.7", "129",
 * "3.1%"). İki yer bu değeri basıyordu ve ikisi farklı davranıyordu: takvim
 * ekranı ondalık ayracını yerelleştiriyor, ana sayfadaki Gün Şeridi ise dizeyi
 * olduğu gibi yazıyordu. Aynı TÜFE rakamı bir ekranda "2,7" ötekinde "2.7"
 * görünüyordu — okuyucu için iki farklı sayı.
 *
 * BİRİM KAYITTAN GELİYOR ve YAZILIYOR. Bir dönem yalnızca "%" tanınıyordu;
 * `unit` sütunundaki öteki değer olan "bin" hiç basılmıyordu ve tarım dışı
 * istihdam ekranda çıplak "57" ya da "−23" olarak duruyordu — okuyucu 57 bin
 * kişilik bir değişimi 57 kişi sanıyordu. Veritabanında 60 kayıt "bin", 32
 * kayıt "%" taşıyor, 17'sinde birim yok; birimi olmayanda hâlâ hiçbir şey
 * uydurulmuyor.
 *
 * Yalnızca dizge baştan sona sayıysa ondalık ayracı yerelleşir; "%" işareti
 * dile göre yerleşir, öteki birimler sayının ardına yazılır. Sayı olmayan
 * her şey olduğu gibi basılır.
 *
 * EKSİ İŞARETİ AYRI YAZILIR (20 Ekim). İşaretli sayı doğrudan biçimlenince
 * Intl düz tire basıyordu ve "%" onun da önüne geçiyordu: eksi bir GSYH
 * okuması "%-0,3", eksi bir istihdam değişimi "-23 bin" çıkıyordu; aynı
 * ekrandaki öteki yüzdeler "−%0,37" (U+2212 + SIGN_GAP, `formatPercent`).
 * Artık mutlak değer biçimlenir, işaret `formatPercent`'in kuralıyla başa
 * konur: "−%0,3", "−0.3%", "−23 bin".
 */
const PLAIN_NUMBER_VALUE = /^-?\d+(\.\d+)?$/;

export function formatEventValue(
  raw: string | null | undefined,
  unit: string | null | undefined,
  locale: string,
): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  /* Fed hedef aralığı "4.00-4.25" saklanır; dile göre "%4,00–4,25". */
  const range = unit === "%" ? /^(\d+\.\d{2})-(\d+\.\d{2})$/.exec(trimmed) : null;
  if (range) {
    const [low, high] = [range[1], range[2]].map((part) => formatPrice(Number(part), locale, { digits: 2 }));
    return withPercent(`${low}–${high}`, locale, "");
  }
  if (!PLAIN_NUMBER_VALUE.test(trimmed)) return trimmed;

  /* SAHTE HASSASİYET KIRPILIYOR. Sağlayıcı hesaplanmış serilerde tam
     duyarlık döndürüyor ("3.46353") ve ekranda "%3,46353" çıkıyordu; oysa
     kurumun açıkladığı rakam iki hanelidir ve kalan basamaklar bizim
     hesabımızın gürültüsü. Ham veride daha az hane varsa artırılmıyor —
     yalnızca tavan konuyor. */
  const rawDigits = trimmed.includes(".") ? trimmed.split(".")[1].length : 0;
  const digits = Math.min(rawDigits, 2);
  const value = Number(trimmed);
  const sign = value < 0 ? "−" : "";
  const shown = formatPrice(Math.abs(value), locale, { digits });
  if (unit === "%") return withPercent(shown, locale, sign);
  const lead = sign ? `${sign}${SIGN_GAP}` : "";
  const yazi = unitLabel(unit, locale);
  if (!yazi) return `${lead}${shown}`;
  return `${lead}${shown}${MONEY_GAP}${yazi}`;
}

/**
 * Birim etiketi — DİLE göre, yüzde HARİÇ.
 *
 * "bin" İngilizcede "K": kaynak dizesi Türkçe yazılı (FRED seri tanımları
 * `lib/providers/fred.ts`te `unit: "bin"` diyor) ama ekranın dili okuyucunun
 * dili. Tanımadığımız bir birim gelirse olduğu gibi geçer.
 *
 * AYRI FONKSİYON OLMASININ SEBEBİ: bu kural bir dönem yalnızca
 * `formatEventValue` içindeydi ve ekonomik takvim onu kullanıyordu. Makro
 * ekranları (`/makro` ve ana sayfanın makro paneli) ise biçimlendirmeyi elde
 * yapıp `%` DIŞINDAKİ her birimi düşürüyordu. Sonuç ölçüldü: PAYEMS serisi
 * (`unit: "bin"`) takvimde "-23 bin", makroda birimsiz "-23" görünüyordu —
 * aynı seri, üç ekran, iki farklı okuma. Birimsiz "-23", komşusundaki
 * "%3,30" ve "%4,10" kartlarının yanında yüzde ya da endeks seviyesi gibi de
 * okunabiliyordu. Kural artık tek yerde; üç ekran da buradan okuyor.
 */
export function unitLabel(
  unit: string | null | undefined,
  locale: string,
): string {
  const birim = unit?.trim();
  if (!birim || birim === "%") return "";
  return birim === "bin" && locale !== "tr" ? "K" : birim;
}
