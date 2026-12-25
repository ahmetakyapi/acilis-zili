import { splitRatio, splitsAfter, type StockSplit } from "@/lib/portfolio-splits";

/**
 * ÇEYREK KÂRI VE HİSSE BÖLÜNMESİ (25 Aralık 2026).
 *
 * Finnhub'ın bilanço geçmişi bölünmeden önceki çeyrekleri kendisi çeviriyor,
 * ama bazen bir satırı atlıyor: SNDK'nin 8:1 bölünmesinden sonra üç çeyrek
 * çevrilmiş, 31 Aralık 2025 ham kalmıştı (6,20 $; doğrusu 0,775 $). Koşulsuz
 * bölmek yanlış: ölçülen 13 bölünmede satırların neredeyse hepsi çevrilmiş.
 *
 * KANIT SIRASI. Şirket kârı kuruşuna kadar açıklar; kuruştan ince bir sayı
 * (2,92625) ancak bölmeden çıkar, o satır çevrilmiştir. Tam kuruşlu satır iki
 * türlü de olabilir (KLAC 9,40 → 0,94), o yüzden bir yeni çeyrekle
 * karşılaştırılır: ondan belirgin büyük değilse olduğu gibi kalır, bölünme
 * oranına yakın bir katıysa bölünür, arada kalıyorsa BOŞ bırakılır. Yanlış
 * sayı yazmaktansa çeyrek eksik görünür. Birleşmelerde satıra dokunulmaz
 * (ölçülen beş birleşmede satırlar tutarlıydı).
 */
const SUSPICIOUS_JUMP = 1.5;
/** Küçük oranda (2:1, 3:1) mevsimlik sıçrama bölünmeye benzer, bölünmez. */
const MIN_PROVABLE_RATIO = 4;

type EpsRow = { period: string; epsEstimate: number | null; epsActual: number | null };

const wholeCents = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export function epsOnTodaysShares<R extends EpsRow>(rows: readonly R[], symbol: string, splits: readonly StockSplit[], today: string): R[] {
  let newer: number | null = null;
  return [...rows]
    .sort((a, b) => b.period.localeCompare(a.period))
    .map((row) => {
      const ratio = splitRatio(splitsAfter(splits, symbol, row.period, today));
      const actual = row.epsActual;
      let result = row;
      if (ratio > 1 && actual !== null && newer && wholeCents(actual)) {
        const jump = Math.abs(actual / newer);
        if (ratio >= MIN_PROVABLE_RATIO && jump >= ratio / SUSPICIOUS_JUMP) {
          result = { ...row, epsActual: actual / ratio, epsEstimate: row.epsEstimate === null ? null : row.epsEstimate / ratio };
        } else if (jump > SUSPICIOUS_JUMP) {
          result = { ...row, epsActual: null, epsEstimate: null };
        }
      }
      if (result.epsActual) newer = result.epsActual;
      return result;
    });
}
