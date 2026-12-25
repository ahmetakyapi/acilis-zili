/**
 * HOŞGÖRÜLÜ ŞİRKET EŞLEŞMESİ (25 Aralık 2026). Arama sembol ve adı ham
 * `ilike` ile karşılaştırıyordu: "vısa", "jp morgan", "brk b" ve "nvida" boş
 * dönüyordu. Burada iki metin de aynı biçime iner (aksansız, noktalı i, boşluk
 * ve noktalama atılmış). Tek harf farkı ANCAK başka hiçbir şey bulunamayınca
 * denenir; yoksa doğru yazanın listesine benzer adlar karışırdı.
 *
 * Saf modül; kullanan `app/api/search/route.ts`.
 */

export type MatchRow = { symbol: string; name: string; marketCap: number | null };

/** Yerel tabloda olmayan ama adıyla aranan ABD'de işlem gören kâğıtlar. */
export const EXTRA_LISTINGS: readonly { symbol: string; name: string; terms: readonly string[] }[] = [
  { symbol: "GLD", name: "SPDR Gold Shares", terms: ["altin", "gold"] },
  { symbol: "SLV", name: "iShares Silver Trust", terms: ["gumus", "silver"] },
  { symbol: "USO", name: "United States Oil Fund", terms: ["petrol"] },
  { symbol: "VT", name: "Vanguard Total World Stock ETF", terms: [] },
  { symbol: "TKC", name: "Turkcell Iletisim Hizmetleri", terms: ["turkcell"] },
  { symbol: "HEPS", name: "D-Market (Hepsiburada)", terms: ["hepsiburada"] },
];

export function compactText(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Bir ekleme, silme, değişme ya da komşu yer değiştirme kadar uzak mı. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  );
}

const byCap = (a: MatchRow, b: MatchRow) => (b.marketCap ?? -1) - (a.marketCap ?? -1);

/** Adıyla ya da sembolüyle hoşgörülü eşleşenler, en iyisi başta. Üç harften kısa sorgu boş döner. */
export function matchCompanies<T extends MatchRow>(rows: readonly T[], query: string, limit = 8): T[] {
  const key = compactText(query);
  if (key.length < 3) return [];
  const tiers: [T[], T[], T[]] = [[], [], []];
  for (const row of rows) {
    const symbol = compactText(row.symbol);
    const name = compactText(row.name);
    if (symbol === key) tiers[0].push(row);
    else if (name.startsWith(key)) tiers[1].push(row);
    else if (name.includes(key)) tiers[2].push(row);
  }
  const found = tiers.flatMap((tier) => tier.sort(byCap));
  if (found.length > 0) return found.slice(0, limit);
  /* Kısa sorguda tek harf farkı her şeye benzer ("appl", "aple"). */
  if (key.length < 5) return [];
  return rows
    .filter((row) => withinOneEdit(key, compactText(row.name.split(/\s+/)[0] ?? "")))
    .sort(byCap)
    .slice(0, 3);
}

/** Sorguyla birebir aynı sembolü başa alır; gerisinin sırası değişmez. */
export function exactFirst<T extends { symbol: string }>(hits: readonly T[], query: string): T[] {
  const key = compactText(query);
  const index = hits.findIndex((hit) => compactText(hit.symbol) === key);
  return index <= 0 ? [...hits] : [hits[index]!, ...hits.slice(0, index), ...hits.slice(index + 1)];
}
