/**
 * Metni ilk cümlesinden böler: `[ilk, kalan]`.
 *
 * Telefonda bilanço özetinin iki satır sınırı cümle SONUNA denk gelince
 * "… üzerinde.…" okunuyordu (22 Aralık 2026, sahibinin ekranı): nokta
 * metnin, üç nokta kırpmanın. Orada artık yalnız ilk cümle, tam basılıyor.
 *
 * Cümle sınırı: nokta/ünlem/soru + boşluk + büyük harf ya da rakam. "Inc.",
 * "Corp.", "U.S.", "J. M." ve "Nov. 30" gibi kısaltmaların, "1. Çeyrek" gibi
 * sıra sayılarının noktası sınır değildir ("2026." sınırdır);
 * çok kısa parça (< 25 karakter) tek başına cümle sayılmaz.
 */
const ABBREVIATION = /(?:^|[\s(])(?:\p{Lu}|Inc|Corp|Co|Ltd|Cos|Bros|Jr|Sr|vs|St|Mr|Ms|Dr|No|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|\d{1,2}|(?:\p{Lu}\.)+\p{Lu})\.$/u;

export function splitFirstSentence(text: string): [string, string] {
  const boundary = /[.!?](?=\s+[\p{Lu}\d“"])/gu;
  for (const match of text.matchAll(boundary)) {
    const end = match.index + 1;
    const head = text.slice(0, end);
    if (head.length < 25 || ABBREVIATION.test(head)) continue;
    return [head, text.slice(end).trimStart()];
  }
  return [text, ""];
}
