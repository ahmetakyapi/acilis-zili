import type { Block } from "@/components/article/parse-blocks";
import { directionOf, formatPercent, MONEY_GAP, SIGN_GAP, type Direction } from "@/lib/utils";

/* ==========================================================================
   Mercek rakamlarının ortak yazımı — saf, React'siz (22 Aralık 2026)

   Sahibinin sözü (22 Aralık 2026): "yüzde değeri yazmıyor, anlaşılmıyor,
   değerleri iyi durmuyor, daha iyi hâle getirelim". Canlı /mercek'te üç
   kusur aynı kökten geliyordu: rutinin yazdığı rakam olduğu gibi basılıyor,
   sitenin kendi biçimlendirdiği rakamın yanında başka imlayla duruyordu.

   1. Öncesi-sonrası bloğunda değerler yüzdeyse (%52 → %81) hap göreli
      değişimi ("+%55,77") yazıyordu; okur farkı (29 puan) arıyor. Şerit de
      büyük değere göre ölçekleniyordu, %81 dolu çizildi. Yüzde PAYDIR:
      ölçek 0–100, fark puan (`shiftChange`, `shiftScale`).
   2. Aynı kartta "$83" ve "859,81 $", "-%3" ve "−%8,16" (`normalizeFigure`):
      sitenin kuralı `withCurrency` (TR'de simge sonda, EN'de başta) ve
      `formatPercent` (eksi U+2212 + dar bölünmez boşluk).
   3. "331-0" satır sonunda "331-" / "0" diye kırılıyordu (`tieScores`).

   Testler: tests/story-figures.test.ts.
   ========================================================================== */

type ShiftBlock = Extract<Block, { kind: "shift" }>;
type StatsBlock = Extract<Block, { kind: "stats" }>;

export type ShiftChange = { unit: "pct" | "pts"; value: number };

/** Öncesi-sonrasının değişimi: değerler yüzdeyse puan, değilse göreli yüzde. */
export function shiftChange(block: Pick<ShiftBlock, "deltaPct" | "deltaPoints">): ShiftChange | null {
  if (block.deltaPoints !== null && block.deltaPoints !== undefined && Number.isFinite(block.deltaPoints)) {
    return { unit: "pts", value: block.deltaPoints };
  }
  if (block.deltaPct !== null && Number.isFinite(block.deltaPct)) return { unit: "pct", value: block.deltaPct };
  return null;
}

/** Değişimin yönü — rengi ve oku taşıyan tek kaynak. */
export function shiftTone(block: Pick<ShiftBlock, "deltaPct" | "deltaPoints">): Direction {
  return directionOf(shiftChange(block)?.value ?? null);
}

/**
 * Şeritlerin ölçeği — iki değerin çizimi kaçta kaç dolar.
 *
 * YÜZDE 0–100 ÖLÇEĞİNDE. Bir pay ölçeğini kendisi koyar: %81 tam dolu
 * çizilirse "hepsi" gibi okunur. Değer 100'ü aşıyorsa (büyüme oranı,
 * "%264") ölçek o değere uzar. Öteki birimlerde ölçek iki değerin büyüğü.
 * Çizilemiyorsa (birimler farklı, sayı yok) null.
 */
export function shiftScale(block: ShiftBlock): number | null {
  const from = block.from.value;
  const to = block.to.value;
  if (from === null || to === null) return null;
  const peak = Math.max(Math.abs(from), Math.abs(to));
  if (block.deltaPoints !== null && block.deltaPoints !== undefined) return Math.max(100, peak);
  if (block.deltaPct === null) return null;
  return peak || 1;
}

/** Puan farkı — +29 → "+29 Puan" / "+29 Pts". Ondalık yalnız gerekiyorsa. */
export function formatPoints(value: number, locale: string): string {
  const rounded = Math.round(value * 100) / 100;
  const digits = Number.isInteger(rounded) ? 0 : Number.isInteger(rounded * 10) ? 1 : 2;
  const body = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(rounded));
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  const unit = locale === "tr" ? "Puan" : "Pts";
  return `${sign ? `${sign}${SIGN_GAP}` : ""}${body}${MONEY_GAP}${unit}`;
}

/** Değişimin yazısı — puan ya da yüzde, sitenin imlasıyla. */
export function formatShiftChange(change: ShiftChange, locale: string, digits = 2): string {
  return change.unit === "pts" ? formatPoints(change.value, locale) : formatPercent(change.value, locale, digits);
}

/* --------------------------------------------------------------------------
   Rutinin yazdığı rakamın imlası
   -------------------------------------------------------------------------- */

const MONEY_LEAD = /^([+\-−]?)\s*\$\s*(\d[\d.,]*)(?:\s*(T|Mr|Mn|Bin|B|M|K))?$/;
const MONEY_TAIL = /^([+\-−]?)\s*(\d[\d.,]*)(?:\s*(T|Mr|Mn|Bin|B|M|K))?\s*\$$/;
const SIGNED = /^([+\-−])\s*(?=[%$\d])/;

/**
 * Tek bir rakamı sitenin imlasına çeker; tanımadığı biçime dokunmaz.
 *
 * - Para: TR'de "83 $", "1,2 Mr $"; EN'de "$83", "$1.2B" (`withCurrency`).
 * - İşaret: eksi U+2212, işaretle sayı arasında dar bölünmez boşluk
 *   (`formatPercent` ile aynı: "−%3", "+%0,66").
 *
 * Yalnız TÜM metin tek bir rakamsa çalışır: "12-16 Kasım", "~2 Mr $",
 * "10-K" gibi metinler olduğu gibi kalır.
 */
export function normalizeFigure(text: string, locale: string): string {
  const trimmed = text.trim();
  const money = MONEY_LEAD.exec(trimmed) ?? MONEY_TAIL.exec(trimmed);
  if (money) {
    const [, rawSign, number, unit] = money;
    const sign = rawSign === "-" || rawSign === "−" ? "−" : rawSign;
    const body = unit ? `${number}${MONEY_GAP}${unit}` : number;
    const lead = sign ? `${sign}${SIGN_GAP}` : "";
    return locale === "tr" ? `${lead}${body}${MONEY_GAP}$` : `${lead}$${body}`;
  }
  return trimmed.replace(SIGNED, (_, sign: string) => `${sign === "-" ? "−" : sign}${SIGN_GAP}`);
}

/** Satır sonunda kopmasın: "331-0", "52-48" (rakam-tire-rakam). Arada
    görünmez kelime bağlayıcı (U+2060): tirenin iki yanında kırılma yok,
    font bir glif istemiyor (U+2011 bölünmez tire fontta yok, yedek fonta
    düşüyordu). */
export function tieScores(text: string): string {
  return text.replace(/(\d)-(?=\d)/g, "$1\u2060-\u2060");
}

/* --------------------------------------------------------------------------
   Öne çıkan rakamlar
   -------------------------------------------------------------------------- */

/** Defterde zaten görünen bir şirketin hareketi: sembol, adı ve kartta
    yazılan yüzde(ler)i (olaydan bugüne, kapanış günü). */
export type ShownMove = { symbol: string; name?: string | null; pcts: readonly (number | null | undefined)[] };

/** Kartta zaten yazılı olanlar — defter bunları ikinci kez basmaz. */
export type ShownFigures = {
  /** İmza çiziminin yazdığı değerler (`signatureFigures`). */
  values?: readonly string[];
  /** Kadroda yüzdesi yazılan şirketler. */
  moves?: readonly ShownMove[];
};

/** Karşılaştırma için yazı: boşluklar (dar, bölünmez, kelime bağlayıcı)
    düşer, eksi tek imla, küçük harf. */
function figureKey(text: string): string {
  return text.replace(/[\s\u00a0\u202f\u2009\u2060]/g, "").replace(/[−–]/g, "-").toLocaleLowerCase("tr");
}

const PCT_LEAD = /^([+\-−]?)%(\d[\d.,]*)$/;
const PCT_TAIL = /^([+\-−]?)(\d[\d.,]*)%$/;

/** "%6,45", "+%81", "−6.45%" → { value, signed, decimals }; yüzde değilse null. */
export function parsePercentFigure(text: string): { value: number; signed: boolean; decimals: number } | null {
  const key = figureKey(text);
  const match = PCT_LEAD.exec(key) ?? PCT_TAIL.exec(key);
  if (!match) return null;
  const [, sign, raw] = match;
  /* Virgül varsa ondalık virgül (TR: "1.234,5"), yoksa nokta ondalık. */
  const plain = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const value = Number(plain);
  if (!Number.isFinite(value)) return null;
  const decimals = plain.includes(".") ? plain.split(".")[1].length : 0;
  return { value: sign === "-" ? -value : value, signed: sign !== "", decimals };
}

/** İmza çiziminin kartta yazdığı değerler (öncesi-sonrasının iki ucu,
    çubukların değerleri). Akış ve grafik rakam yazmıyor. */
export function signatureFigures(block: Block | null | undefined): string[] {
  if (!block) return [];
  switch (block.kind) {
    case "shift":
      return [block.from.display, block.to.display];
    case "bars":
    case "share":
      return block.items.map((item) => item.display);
    case "stats":
      return block.items.map((item) => item.value);
    default:
      return [];
  }
}

const GENERIC_NAME_WORDS = new Set(["bank", "first", "united", "american", "general", "global", "international", "national"]);

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Defter satırı karttaki bir değeri mi yineliyor (22 Aralık 2026). */
function repeatsShown(item: { value: string; note: string }, shown: ShownFigures): boolean {
  const key = figureKey(item.value);
  const pct = parsePercentFigure(item.value);
  for (const value of shown.values ?? []) {
    if (figureKey(value) === key) return true;
    const other = parsePercentFigure(value);
    if (pct && other && Math.abs(Math.abs(pct.value) - Math.abs(other.value)) < 1e-9
      && (!pct.signed || !other.signed || Math.sign(pct.value) === Math.sign(other.value))) return true;
  }
  if (!pct) return false;
  const note = item.note.toLocaleLowerCase("tr");
  for (const move of shown.moves ?? []) {
    /* Adın ilk kelimesi ("Vistra Corp." → "vistra"); 4 harften kısa ya da
       genel kelimeyse ad eşleşmesi yok, yalnız sembol. */
    const word = move.name?.trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{N}&-]/gu, "").toLocaleLowerCase("tr") ?? "";
    const firstWord = word.length >= 4 && !GENERIC_NAME_WORDS.has(word) ? word : "";
    const symbol = escapeRegExp(move.symbol);
    const named = new RegExp(`(^|[^A-Za-z0-9])${symbol}([^A-Za-z0-9]|$)`).test(item.note)
      || (firstWord !== "" && note.includes(firstWord));
    for (const raw of move.pcts) {
      if (raw === null || raw === undefined || !Number.isFinite(raw)) continue;
      const diff = pct.signed ? Math.abs(pct.value - raw) : Math.abs(Math.abs(pct.value) - Math.abs(raw));
      /* Adı geçiyorsa 0,05 puan içinde aynı hareket; adı geçmese de iki
         ondalığa kadar birebir aynı yüzde (6,45 ile 6,45) tesadüf değil. */
      if (named && diff <= 0.05 + 1e-9) return true;
      if (pct.decimals >= 2 && diff < 0.005) return true;
    }
  }
  return false;
}

/**
 * Kapağın ve geniş kartın "Sayılarla" defteri: yazının KENDİ `::: sayilar`
 * bloğu (uydurma yok). İmza zaten o bloksa tekrar basılmaz.
 *
 * KARTTA YAZILI RAKAM İKİNCİ KEZ YOK (22 Aralık 2026, ana oturumun canlı
 * 1440 incelemesi; sahibinin "yan taraflar boşsa zenginleşsin" isteğiyle
 * gelen defter aynı rakamı iki kez okutuyordu). Vistra manşetinde defter "%81"i (hemen
 * üstündeki öncesi-sonrası çiziminin ucu) ve "%6,45"i (kadroda VST'nin
 * yüzdesi) yineliyordu. `shown` verilirse: (1) imzanın yazdığı bir değerle
 * aynı yazılan (boşluk/eksi imlası farkı yok sayılır) ya da aynı yüzdeyi
 * taşıyan satır, (2) kadrodaki bir şirketin yazılı yüzdesiyle aynı hareket
 * (notunda sembolü ya da adı geçiyor ve fark ≤ 0,05 puan; ya da iki
 * ondalığa kadar birebir aynı yüzde) atlanır. Süzgeç kırpmadan ÖNCE: yerine
 * bloğun sıradaki rakamları gelir (en çok `max`).
 */
export function storyHighlights(
  signatureKind: string | null | undefined,
  stats: StatsBlock | null | undefined,
  max = 4,
  shown?: ShownFigures,
): StatsBlock | null {
  if (!stats || signatureKind === "stats") return null;
  const items = stats.items
    .filter((item) => item.value.trim() && item.note.trim())
    .filter((item) => !shown || !repeatsShown(item, shown))
    .slice(0, max);
  return items.length > 0 ? { ...stats, items } : null;
}

/* Ay adı, büyüklük ve para birimi ölçü birimi değil: rakamın parçası. */
const NOT_UNIT =
  /^(?:Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara|Jan|Feb|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Bin|Milyon|Milyar|Trilyon|Thousand|Million|Billion|Trillion|Dolar|Dollar|Euro|Lira)/u;
const UNIT_TAIL = /^([+−-]?[%$€]?\s?\d[\d.,]*(?:\s(?:Tr|Mr|Mn|T|B|M|Bin|Milyon|Milyar|Trilyon|Thousand|Million|Billion|Trillion))?)\s(\p{L}[\p{L}\d/²³ \u00A0]{2,})$/u;

/**
 * "12,6 Mn varil/gün" → sayı "12,6 Mn", birim "varil/gün". Büyüklük (Mn, Mr)
 * ve para simgesi sayıda kalır; aralık, tarih ya da birimsiz rakamda `null`.
 */
export function splitFigureUnit(text: string): { figure: string; unit: string } | null {
  const match = UNIT_TAIL.exec(text.trim());
  if (!match || NOT_UNIT.test(match[2])) return null;
  return { figure: match[1], unit: match[2] };
}
