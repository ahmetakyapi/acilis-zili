import { adviceMatches } from "@/lib/advice-guard";
import { ungroundedNumbers } from "@/lib/ai-grounding";

/**
 * TAKİP SORULARININ ORTAK SÜZGECİ (2 Aralık 2026, sahibinin isteği:
 * "mantıklı diğer sorular soran… chat kısmı çok daha iyi ve tutarlı olsun").
 *
 * İki sohbet (Danışmanla Konuş ve Bu Hisseye Sor) yanıtın sonunda modelin
 * önerdiği iki üç devam sorusunu çip olarak basar. Danışman sohbetinde
 * süzgeç (sayı + tavsiye) vardı ama TEKRAR süzgeci yoktu: model üçüncü
 * turda ilk turda sorulmuş soruyu ("NVDA'nın grafiği ne gösteriyor?")
 * yeniden öneriyordu; hisse sohbetinde modelin önerisi hiç yoktu, takip
 * soruları yalnız sabit konu havuzundan seçiliyordu.
 *
 * KURAL — soru basılır ancak:
 * - kısa (`maxChars`) ve boş değilse;
 * - girdide karşılığı olmayan sayı taşımıyorsa (soru da okura basılan metin;
 *   `ungroundedNumbers`, lib/ai-grounding.ts);
 * - üyede tavsiye kalıbı taşımıyorsa (lib/advice-guard.ts; sahipte serbest);
 * - sohbette SORULMUŞ bir soruyla ve listedeki bir öncekiyle aynı ya da
 *   neredeyse aynı değilse (`isRepeat`: büyük/küçük harf, noktalama ve
 *   sözcük sırası yok sayılır; sözcüklerin en az %80'i ortaksa tekrar).
 * "Hazır soru ancak yanıtlanabilirse" kuralı (.claude/rules/site-ici-claude.md)
 * model önerisinde istemle sağlanır ("yalnız girdinin yanıtlayabileceği");
 * Bu Hisseye Sor'da boş kalan yer, veriye bağlı konu havuzundan dolar
 * (lib/stock-question-suggest.ts → `pickFollowUps`).
 *
 * Saf modül; testi tests/chat-follow-ups.test.ts.
 */

export const MAX_FOLLOW_UPS = 3;
export const FOLLOW_UP_MAX_CHARS = 90;
const REPEAT_OVERLAP = 0.8;

type Locale = "tr" | "en";

/** Karşılaştırma biçimi: dile göre küçük harf, harf ve rakam dışı atılır. */
export function foldQuestion(text: string, locale: Locale): string[] {
  return text
    .toLocaleLowerCase(locale === "en" ? "en-US" : "tr-TR")
    .replace(/[^\p{L}\p{N}%]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** İki soru aynı mı ya da neredeyse aynı mı (sözcük kümesi örtüşmesi). */
export function isRepeat(a: string, b: string, locale: Locale): boolean {
  const x = new Set(foldQuestion(a, locale));
  const y = new Set(foldQuestion(b, locale));
  if (x.size === 0 || y.size === 0) return false;
  let shared = 0;
  for (const word of x) if (y.has(word)) shared += 1;
  return shared / Math.max(x.size, y.size) >= REPEAT_OVERLAP;
}

export function filterFollowUps(
  items: readonly string[],
  options: { grounding: string; locale: Locale; adviceAllowed: boolean; asked?: readonly string[]; max?: number; maxChars?: number },
): string[] {
  const max = options.max ?? MAX_FOLLOW_UPS;
  const maxChars = options.maxChars ?? FOLLOW_UP_MAX_CHARS;
  const asked = options.asked ?? [];
  const out: string[] = [];
  for (const raw of items) {
    const q = raw.trim().replace(/\s+/g, " ");
    if (!q || q.length > maxChars) continue;
    if (ungroundedNumbers(q, options.grounding).length) continue;
    if (!options.adviceAllowed && adviceMatches(q, options.locale).length) continue;
    if ([...asked, ...out].some((prior) => isRepeat(prior, q, options.locale))) continue;
    out.push(q);
    if (out.length >= max) break;
  }
  return out;
}
