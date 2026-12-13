import type { VerdictKey } from "@/lib/analysis";
import { openPlan, type OpenSide } from "@/lib/technical";

/* Yeni kapsama giren şirketin profili ilk yayına yetişmeyebilir.
   Kimlikten fiyat, görüş veya piyasa değeri çıkarılmaz. */
const companyNames = new Map([
  ["ANT", "Anthropic"], ["DELL", "Dell Technologies"], ["LLY", "Eli Lilly"],
  ["SOFI", "SoFi Technologies"], ["NVDA", "NVIDIA"], ["META", "Meta Platforms"],
]);

export function technicalCompanyName(symbol: string, name?: string | null): string {
  const label = name?.trim();
  if (symbol === "LLY" && /^Lilly \(Eli\)/i.test(label ?? "")) return "Eli Lilly";
  if (label && label.toUpperCase() !== symbol) return label;
  return companyNames.get(symbol) ?? "";
}

/** Ortak damga yalnız değişim yüzdelerinin tamamı aynı değeri taşıyorsa
 * yazılır. Eksik fiyat (bekleyen) ile sıfır değişim farklı durumlardır. */
export function sharedPriceBasis(entries: readonly { price?: { changePct: number | null; basis?: string } }[]) {
  let common: string | null = null;
  for (const { price } of entries) {
    if (price?.changePct == null) continue;
    if (!price.basis || (common && common !== price.basis)) return null;
    common = price.basis;
  }
  return common;
}

export type SliceKey = VerdictKey | "pending";

/** Payda yalnızca görüş yazılmış hisselerle sınırlı değil. Bekleyen
 *  semboller de takipte, fakat üç görüşün hiçbirine katılmıyor. */
export function stanceSlices(counts: Record<SliceKey, number>) {
  const keys = ["buy", "hold", "sell", "pending"] as const;
  const total = keys.reduce((sum, key) => sum + counts[key], 0);
  const point = (fraction: number) => {
    const angle = fraction * 2 * Math.PI;
    return `${(60 + 49 * Math.sin(angle)).toFixed(5)} ${(60 - 49 * Math.cos(angle)).toFixed(5)}`;
  };
  let before = 0;
  return keys.map((key) => {
    const count = counts[key];
    const start = total ? before / total : 0;
    before += count;
    const share = total ? count / total : 0;
    /* İki yarım yay tek görüşlü bir günde de tam daire çizer. Sıfır
       dilime görünür alan ayırmak payları değiştirirdi. */
    const arc = share > 0
      ? `M ${point(start)} A 49 49 0 0 1 ${point(start + share / 2)} A 49 49 0 0 1 ${point(start + share)}`
      : null;
    return { key, count, share, arc };
  });
}

type PlanInput = Parameters<typeof openPlan>[2] & { stop: number | null };
type Comparison = {
  kind: "zone" | "stop" | "target" | "support" | "resistance" | "sellLevel";
  value: number;
  high?: number;
  state?: OpenSide["state"];
};
const positive = (price: number | null): price is number => price !== null && Number.isFinite(price) && price > 0;

/** Her satırda başlangıç aynı kotasyon. Fiyattan seviyeye hareketi
 *  gösterir. Planın üstünde/altında etiketi ise başka soruyu yanıtlar,
 *  bölgeyi baz alır (`planPosition`). */
export function compareLevels(verdict: VerdictKey, price: number | null, row: PlanInput) {
  const base = positive(price) ? price : null;
  const open = openPlan(verdict, base, row);
  const rows: Comparison[] = [];
  if (open) {
    /* SAT'ın tepki seviyesini alım hedefi gibi göstermiyoruz. Geçilmiş
       seviye ve bir sonraki geçerli seviye ayrımını ortak hesap yapar. */
    for (const side of [open.sell, open.buy]) {
      if (!side) continue;
      const kind = open.verdict === "sell" && side.kind === "target" ? "sellLevel" : side.kind;
      rows.push({ kind, value: side.level, state: side.state });
    }
  } else {
    const first = row.targets.find(positive);
    if (first !== undefined) {
      const state = base !== null && base >= first ? (base === first ? "at" : "beyond") : undefined;
      rows.push({ kind: "target", value: first, state });
    }
    if (positive(row.entryLow) && positive(row.entryHigh) && row.entryLow <= row.entryHigh) {
      rows.push({ kind: "zone", value: row.entryLow, high: row.entryHigh });
    }
    if (positive(row.stop)) rows.push({ kind: "stop", value: row.stop });
  }
  const distances = rows.map((level) => {
    const edge = base === null ? null : Math.min(level.high ?? level.value, Math.max(level.value, base));
    const dollars = base !== null && edge !== null ? edge - base : null;
    const pct = base !== null && dollars !== null ? 100 * dollars / base : null;
    return { ...level, dollars, pct };
  });
  const span = Math.max(0, ...distances.map(({ pct }) => Math.abs(pct ?? 0)));
  return distances.map((level) => ({
    ...level,
    /* Aynı kartta iki yön aynı ölçekte. Küçük değere yapay alt sınır
       koyma, eksik kotasyon ve sıfır uzaklık birbirinden ayrılmalı. */
    fraction: level.pct === null ? null : span > 0 ? Math.abs(level.pct) / span : 0,
  }));
}
