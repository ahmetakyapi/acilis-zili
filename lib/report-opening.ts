/**
 * Bilanço detayının açılışı ve okuma katlaması için saf yardımcılar
 * (19 Aralık 2026, Mobil Tur 3).
 *
 * 1. CÜMLEDEN KATLAMA. Gerekçe paragrafı ve bölüm gövdeleri CSS satır
 *    sınırıyla (dört satır + "…") kesiliyordu. Satır nerede biterse metin
 *    orada kopuyordu ve metin sayıyla dolu olduğu için kesik çoğu zaman bir
 *    sayının hemen arkasına düşüyordu: "piyasa beklentisinin %1,6…",
 *    "%14…". Okur sayının yarısını mı gördüğünü bilemiyordu (sahibinin
 *    sözü: "bu niye 14'te kesilmiş"). Katlama artık cümle sınırında: görünen
 *    kısım tam cümlelerden oluşur, kalanı "Devamını Oku" ile açılır.
 *
 * 2. DURUM CÜMLESİ. Açılışta çeyreğin ne olduğunu söyleyen tek cümle,
 *    kayıttaki üç işaretten KODLA kurulur (model değil). Sayı yazmaz: aynı
 *    yüzdeler hemen altındaki ölçü kartlarında duruyor (28 Kasım'da kalkan
 *    `reportLede` sayıları üçüncü kez tekrar ettiği için kalkmıştı). Cümle
 *    yönü ve çelişkiyi söyler: "Kâr beklentiyi aştı, gelir hızla büyüyor;
 *    ama hisse ilk tepkide geriledi."
 */

/**
 * Cümle sonu: nokta/ünlem/soru + boşluk + büyük harf ya da tırnak.
 * Kalın biçimin kapanışı (`.**`) ve açılışı (`**Büyük`, `[Bağlantı`) da
 * sınırdır. Ondalık virgül ("%1,6") hiç eşleşmez. Sıra sayısı ve biçim aşağıda,
 * bölmeden SONRA birleştirilir (`splitSentences`).
 */
const SENTENCE_END = /([.!?…](?:\*\*)?["”’)]?)\s+(?=(?:\*\*)?["“‘(\[]?[A-ZÇĞİÖŞÜ])/gu;

/** Bir ya da iki basamaklı sıra sayısıyla biten parça ("… 3."): cümle sonu değil. */
const ORDINAL_TAIL = /(?:^|[\s(])\d{1,2}\.$/u;

/** Parçada açık kalan biçim: tek sayıda `**` ya da kapanmamış `[`. */
function openMarkup(text: string): boolean {
  const bold = text.split("**").length - 1;
  const open = (text.match(/\[/g) ?? []).length;
  const close = (text.match(/\]/g) ?? []).length;
  return bold % 2 === 1 || open > close;
}

/**
 * Metni cümlelere böler; ayırıcı boşluklar düşer, noktalama cümlede kalır.
 *
 * İKİ İSTİSNA (19 Aralık 2026, birleştirme incelemesi 9. bulgu):
 * - Büyük harfle devam eden sıra sayısı ("3. Çeyrekte") cümle sonu sayılmaz;
 *   eski yorum yalnız küçük harfi varsaymıştı. Yıl (dört basamak) kapsam
 *   dışı: "… 2025. Şirket …" gerçekten cümle sonu olabilir.
 * - Bölme noktası açık bir `**kalın**` ya da `[bağlantı](…)` içindeyse
 *   parça sonrakiyle birleşir: her parça ayrı `RichText`e gidiyor ve
 *   bölünen biçim görünen ve açılan kısımda çıplak `**` bırakıyordu.
 */
export function splitSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const raw = trimmed
    .replace(SENTENCE_END, "$1\u0000")
    .split("\u0000")
    .map((part) => part.trim())
    .filter(Boolean);
  const out: string[] = [];
  let carry = "";
  for (const part of raw) {
    carry = carry ? `${carry} ${part}` : part;
    if (ORDINAL_TAIL.test(carry) || openMarkup(carry)) continue;
    out.push(carry);
    carry = "";
  }
  if (carry) out.push(carry);
  return out;
}

/**
 * Bütçeye sığan tam cümleler `lead`, kalanı `rest`. En az bir cümle her
 * zaman görünür (uzun da olsa ortasından kesilmez). Metin bütçenin
 * `slack` katına kadar uzunsa hiç katlanmaz: bir iki satırlık kalanı
 * butonun arkasına saklamak butondan kısa bir içerik açtırır.
 */
export function foldAtSentence(
  text: string,
  budget: number,
  slack = 1.35,
): { lead: string; rest: string } {
  const clean = text.trim();
  if (clean.length <= budget * slack) return { lead: clean, rest: "" };
  const sentences = splitSentences(clean);
  let lead = sentences[0] ?? "";
  let used = 1;
  while (used < sentences.length && lead.length + 1 + sentences[used].length <= budget) {
    lead = `${lead} ${sentences[used]}`;
    used += 1;
  }
  return { lead, rest: sentences.slice(used).join(" ") };
}

export type StatusLabels = {
  eps: { up: string; down: string; flat: string };
  revenue: { fast: string; up: string; flat: string; down: string };
  reaction: { up: string; down: string; flat: string };
  /** Tepki öteki işaretlerin tersine gittiğinde araya giren bağlaç ("ama"). */
  but: string;
};

/** Sürprizde ve tepkide "yatay" sayılan bant (yüzde puan). */
const FLAT_BAND = 0.5;
/** Gelirde "yatay" bandı ve "hızlı büyüme" eşiği (yıllık yüzde). */
const REVENUE_FLAT = 3;
const REVENUE_FAST = 20;

const signOf = (value: number, band: number) => (value > band ? 1 : value < -band ? -1 : 0);

/**
 * Kayıttaki üç işaretten tek cümle. Alan yoksa o parça yazılmaz; hiçbiri
 * yoksa `null` (kapak cümlesiz açılır).
 */
export function reportStatusLine(
  input: {
    epsSurprisePct: number | null;
    revenueYoyPct: number | null;
    reactionPct: number | null;
  },
  labels: StatusLabels,
  locale: string,
): string | null {
  const parts: string[] = [];
  let tone = 0;
  if (input.epsSurprisePct !== null && Number.isFinite(input.epsSurprisePct)) {
    const sign = signOf(input.epsSurprisePct, FLAT_BAND);
    tone += sign;
    parts.push(sign > 0 ? labels.eps.up : sign < 0 ? labels.eps.down : labels.eps.flat);
  }
  if (input.revenueYoyPct !== null && Number.isFinite(input.revenueYoyPct)) {
    const value = input.revenueYoyPct;
    const sign = signOf(value, REVENUE_FLAT);
    tone += sign;
    parts.push(
      value >= REVENUE_FAST
        ? labels.revenue.fast
        : sign > 0
          ? labels.revenue.up
          : sign < 0
            ? labels.revenue.down
            : labels.revenue.flat,
    );
  }
  let sentence = parts.join(", ");
  if (input.reactionPct !== null && Number.isFinite(input.reactionPct)) {
    const sign = signOf(input.reactionPct, FLAT_BAND);
    const clause = sign > 0 ? labels.reaction.up : sign < 0 ? labels.reaction.down : labels.reaction.flat;
    const contrary = sentence !== "" && sign !== 0 && tone !== 0 && Math.sign(tone) !== sign;
    sentence = sentence === "" ? clause : `${sentence}${contrary ? `; ${labels.but} ` : "; "}${clause}`;
  }
  if (!sentence) return null;
  return `${sentence.charAt(0).toLocaleUpperCase(locale)}${sentence.slice(1)}.`;
}
