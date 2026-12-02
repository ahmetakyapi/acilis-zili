import type { Locale } from "@/lib/i18n/config";
import type { PlanLevel } from "@/lib/portfolio-scan-model";
import { formatPercentPlain, formatPrice } from "@/lib/utils";

/**
 * BÜTÇE VE KADEMELİ ALIM — SUNUCU HESABI (2 Aralık 2026, sahibinin
 * bildirimi). Soru: "39k dolar ile bu portföye ne ekleyebilirim sence
 * nvidia spacex tesla micron eklemeyi düşünüyorum kademeli olarak
 * hangilerini kaç aralığından anlamak lazım". Yanıt iki kez "doğrulanamadı"
 * düştü. KÖK NEDEN (ölçüldü, sahte veriyle `ungroundedNumbers`): model
 * bütçeyi bölüştürüp ("NVDA'ya 15.000 $"), seviye ("180 $ civarı") ve pay
 * ("%40'ını") YAZINCA bu sayıların hiçbiri girdide yoktu — bütçe, tutarlar,
 * portföyde olmayan hisselerin fiyatı ve seviyeleri. Sayı denetimi doğru
 * çalışıyordu; eksik olan sunucunun hesabıydı.
 *
 * KURAL (senaryo hesabıyla aynı, lib/portfolio-question-core.ts): MODEL
 * HESAP YAPMAZ. Bu modül sorudan bütçeyi ve aday hisseleri çıkarır, eldeki
 * veriden üç somut senaryo kurar (eşit, ağırlıklı, kademeli) ve hepsini
 * okurun dilinde BİÇİMLENMİŞ olarak girdiye koyar. Model yalnız bu
 * sayılardan seçer ve yorumlar; seviyeler yalnız sunucunun listesinden
 * (`planLevels` — sitenin teknik analizi, üç aylık bant).
 *
 * YALNIZ SİTE SAHİBİ: "hangisinden ne kadar" kişiye özel al/sat önerisidir;
 * blok yalnız sahibin oturumunda girdiye girer (lib/portfolio-question.ts).
 *
 * Saf modül; testi tests/portfolio-question-budget.test.ts.
 */

/* ---------------------------------------------------------------------------
   Bütçe ayrıştırıcısı

   PARA İŞARETİ ŞART. "2026", "%10", "3 kademe" bütçe değildir; sayı ancak
   bir para işaretiyle birlikte bütçe sayılır: çarpan ("k", "bin", "milyon",
   "thousand", "million", "m") ya da birim ("$", "USD", "dolar", "dollar",
   "TL", "₺", "lira", "TRY"). Türkçe ve İngilizce ayraçlar ikisi de okunur:
   "39.000" ve "39,000" otuz dokuz bin; "1,5 milyon" ve "1.5 million" bir
   buçuk milyon. Birden çok aday varsa EN BÜYÜĞÜ bütçedir ("39k ile, her
   birine 5k" sorusunda bütçe 39k). TL işareti varsa para birimi TRY;
   yoksa dolar (site ABD hisseleri için).
   --------------------------------------------------------------------------- */

export type Budget = { amount: number; currency: "USD" | "TRY"; source: string };

const MULTIPLIER: Record<string, number> = {
  k: 1e3, bin: 1e3, thousand: 1e3,
  m: 1e6, mn: 1e6, milyon: 1e6, million: 1e6,
};
const UNIT_USD = /^(?:\$|usd|dolar|dolarlık|dollar|dollars)$/iu;
const UNIT_TRY = /^(?:₺|tl|try|lira|liralık)$/iu;

/* Sayı + (çarpan)? + (birim)?, ya da birim + sayı + (çarpan)?. Sözcük
   sınırı Unicode harfleriyle ("39k'lık" eşleşir, "k3s" eşleşmez). */
const NUM = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?`;
const MULT = String.raw`k|bin|milyon|thousand|million|mn|m`;
const UNIT = String.raw`\$|usd|dolar(?:lık)?|dollars?|₺|tl|try|lira(?:lık)?`;
const AFTER = new RegExp(String.raw`(?<![\p{L}\p{N}%])(${NUM})\s?(${MULT})?(?![\p{L}\p{N}])\s?(${UNIT})?(?![\p{L}\p{N}])`, "giu");
const BEFORE = new RegExp(String.raw`(?<![\p{L}\p{N}])(\$|₺|usd|tl)\s?(${NUM})\s?(${MULT})?(?![\p{L}\p{N}])`, "giu");

/** "39.000" / "39,000" / "1,5" / "1.5" → sayı. Üç haneli gruplar binlik ayracıdır. */
export function parseAmountToken(raw: string): number | null {
  const s = raw.trim();
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  const grouped = /^(\d{1,3}(?:([.,])\d{3})+)([.,])(\d+)$/.exec(s);
  if (grouped && grouped[2] !== grouped[3]) return Number(`${grouped[1]!.replace(/[.,]/g, "")}.${grouped[4]}`);
  if (/^\d+(?:[.,]\d+)?$/.test(s)) return Number(s.replace(",", "."));
  return null;
}

export function parseBudget(question: string): Budget | null {
  const text = question.normalize("NFC");
  const found: Budget[] = [];
  const push = (numRaw: string, mult: string | undefined, unit: string | undefined, source: string) => {
    const base = parseAmountToken(numRaw);
    if (base === null || !(base > 0)) return;
    const m = mult ? MULTIPLIER[mult.toLocaleLowerCase("tr-TR")] ?? null : null;
    if (!m && !unit) return;
    const amount = base * (m ?? 1);
    /* Bir dolardan küçük ya da milyarı aşan "bütçe" ayrıştırma hatasıdır. */
    if (!(amount >= 1 && amount <= 1e9)) return;
    const currency = unit && UNIT_TRY.test(unit) ? "TRY" : "USD";
    found.push({ amount, currency, source: source.trim() });
  };
  for (const match of text.matchAll(AFTER)) {
    const unit = match[3];
    if (unit && !UNIT_USD.test(unit) && !UNIT_TRY.test(unit)) continue;
    push(match[1]!, match[2], unit, match[0]);
  }
  for (const match of text.matchAll(BEFORE)) push(match[2]!, match[3], match[1], match[0]);
  /* Birim cümlenin başka yerindeyse ("39k ile … TL olarak") para birimi TRY. */
  const tryAnywhere = /(?<![\p{L}])(?:tl|₺|lira)(?![\p{L}])/iu.test(text);
  if (found.length === 0) return null;
  const best = found.reduce((a, b) => (b.amount > a.amount ? b : a));
  return tryAnywhere && best.currency === "USD" && !/\$|usd|dolar|dollar/i.test(best.source) ? { ...best, currency: "TRY" } : best;
}

/* ---------------------------------------------------------------------------
   Aday hisseler: sembol ya da şirket adı

   Sıra: (1) arama takma adları (db/seed/aliases.ts — "spacex" → SPCX,
   "tesla" → TSLA); yalnız TAM anahtar, ön ek değil (aramadaki ön ek
   eşleşmesi burada "me" → META gibi yanlış aday üretir). (2) Şirket adının
   İLK anlamlı sözcüğü ("NVIDIA Corp" → "nvidia", "Micron Technology" →
   "micron"); yalnız tek şirkete düşen sözcükler (iki "American" → ikisi de
   düşer) ve genel sözcükler hariç. (3) Sembol: büyük yazılmış ve tabloda
   olan ("NVDA"), ya da küçük yazılmış ama dört harf ve üstü ("nvda");
   kısa küçük sözcükler ("mu", "ne", "on") sembol sayılmaz —
   `mentionedSymbols`deki gerekçe (lib/portfolio-question-core.ts).
   Türkçe ek kesme işaretinden sonra atılır ("nvidia'yı" → "nvidia").
   --------------------------------------------------------------------------- */

export type SymbolEntry = { symbol: string; name: string };

/** Büyük/küçük ve Türkçe ı/İ farkını siler: "NVIDIA" ve "Nvidia" aynı anahtar. */
export const nameKey = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/[^\p{L}\p{N}]/gu, "");

/* İlk sözcüğü aday olamayacak kadar genel ya da sık kullanılan sözcük olan adlar. */
const GENERIC_NAME_WORDS = new Set([
  "the", "american", "united", "general", "first", "global", "international", "national", "new", "royal", "advanced", "applied",
  "energy", "digital", "data", "real", "best", "live", "south", "north", "west", "east", "home", "bank", "target", "block", "match",
  "public", "service", "group", "holdings", "corp", "inc", "trust", "capital", "financial", "realty", "industries", "technologies",
  "communications", "health", "life", "air", "an", "a", "one", "us", "world", "pacific", "atlantic", "western", "eastern", "southern",
  "northern", "central", "standard", "marathon", "texas", "carrier", "fair", "ross", "dollar", "progressive", "regions", "principal",
  "booking", "intuitive", "constellation", "quanta", "insulet", "arch", "trade", "ally", "snap", "visa", "gap", "on", "bio",
]);

/* Küçük yazıldığında sembol sayılmayacak dört harf ve üstü yaygın sözcükler. */
const COMMON_WORDS = new Set([
  "daha", "için", "icin", "bana", "sence", "olur", "nasıl", "hangi", "kadar", "gibi", "şimdi", "simdi", "bunu", "buna", "şunu", "aralık",
  "what", "when", "with", "that", "this", "from", "into", "much", "many", "more", "most", "some", "each", "should", "would", "could",
  "hold", "sell", "safe", "real", "core", "plus", "life", "good", "well", "next", "open", "cash", "fast", "play", "rent", "nice", "beat",
  "save", "cost", "risk", "dolar", "bütçe", "butce", "hisse", "kademe", "kademeli", "portföy", "portfoy", "stock", "stocks", "money",
]);

/* Büyük yazılsa da sembol sayılmayan kısaltmalar (lib/portfolio-question-core.ts → NOT_SYMBOLS ile aynı gerekçe). */
const NOT_TICKERS = new Set(["ABD", "ETF", "TL", "USD", "TRY", "AI", "SPK", "EPS", "CEO", "BIST", "TCMB", "FED", "ET", "TR", "EN", "OK", "IPO", "PE"]);

/** Soruda geçen semboller, geçiş sırasıyla (tekrarsız). `aliases`: takma ad → semboller. */
export function resolveSymbols(
  question: string,
  table: readonly SymbolEntry[],
  aliases: Readonly<Record<string, readonly string[]>>,
  max = 6,
): string[] {
  const known = new Set(table.map((e) => e.symbol.toUpperCase()));
  const byFirstWord = new Map<string, string | null>();
  for (const entry of table) {
    const first = entry.name.split(/[\s,.()/&-]+/).find((w) => w.length > 0) ?? "";
    const key = nameKey(first);
    if (key.length < 4 || GENERIC_NAME_WORDS.has(key)) continue;
    const prior = byFirstWord.get(key);
    byFirstWord.set(key, prior === undefined || prior === entry.symbol ? entry.symbol : null);
  }
  const out: string[] = [];
  const add = (symbol: string | null | undefined) => {
    if (!symbol || out.includes(symbol) || out.length >= max) return;
    out.push(symbol);
  };
  const tokens = question.normalize("NFC").match(/\$?[\p{L}\p{N}][\p{L}\p{N}.-]*(?:['’][\p{L}]+)?/gu) ?? [];
  for (const raw of tokens) {
    const token = raw.replace(/^\$/, "").split(/['’]/)[0]!.replace(/[.-]+$/, "");
    if (!token || /^\d/.test(token)) continue;
    const key = nameKey(token);
    const alias = Object.hasOwn(aliases, key) ? aliases[key] : undefined;
    if (alias && key.length >= 3) {
      add(alias.find((s) => known.has(s)) ?? alias[0]);
      continue;
    }
    const upper = token.toUpperCase();
    const isUpper = token === upper && /\p{Lu}/u.test(token);
    if (known.has(upper) && !NOT_TICKERS.has(upper) && (isUpper ? upper.length >= 2 : upper.length >= 4 && !COMMON_WORDS.has(key) && /^[a-z.]+$/.test(token))) {
      add(upper);
      continue;
    }
    const named = byFirstWord.get(key);
    if (named) add(named);
  }
  return out;
}

/* ---------------------------------------------------------------------------
   Bölüştürme

   ÜÇ SENARYO, hepsi bütçenin TAMAMI (nakit tutma senaryosu modelin sözüdür,
   sayısı değil):
   - equal: eşit pay.
   - weighted: sitenin teknik görüşü ve bugünkü ağırlıkla eğik pay. Puan =
     görüş çarpanı (AL 1,5 · TUT 1 · SAT 0,5 · görüş yok 1) ÷ (1 + bugünkü
     ağırlık / 10). Portföyde zaten ağır olan hisse daha az, sitenin AL
     dediği daha çok alır. Kural girdide yazılı (`rule`), model "neden"i
     anlatabilsin.
   - staged: eşit payın kademeli alımı. Son kapanışın ALTINDAKİ sunucu
     seviyeleri (alım bölgesi, destek, stop, üç aylık dip), birbirinden en az
     %1,5 uzak, en çok iki tanesi: iki seviye → %40 son kapanışta, %30 + %30
     seviyelerde; tek seviye → %50 + %50; seviye yoksa → %50 şimdi, %50
     seviyesiz (zamana yayılır; model sayısız anlatır).

   Tutarlar 100 dolara yuvarlanır (en büyük kalan yöntemi; toplam bütçeye
   eşit kalır). Adet AŞAĞI yuvarlanır ("yaklaşık"): bütçeyi aşmasın.
   Sonra'daki ağırlıklar bütçenin tamamı yatırılınca (eşit ve ağırlıklı).
   --------------------------------------------------------------------------- */

export type Candidate = {
  symbol: string;
  close: number;
  sector: string | null;
  stance: "buy" | "hold" | "sell" | null;
  /** Bugünkü portföy ağırlığı, yüzde (portföyde yoksa 0). */
  weightNow: number;
  /** Sunucunun seviye listesi (`planLevels`). */
  levels: readonly PlanLevel[];
};

export type Holding = { symbol: string; value: number; sector: string | null };

export type AllocationRow = { symbol: string; amount: number; shares: number; weightAfter: number };
export type Stage = { share: number; amount: number; shares: number; level: PlanLevel | null };
export type Concentration = { largest: { symbol: string; weight: number }; top5Weight: number; effectivePositions: number; positionCount: number };

export type Allocation = {
  budgetUsd: number;
  equal: { rows: AllocationRow[]; after: Concentration };
  weighted: { rows: AllocationRow[]; after: Concentration };
  staged: { symbol: string; amount: number; stages: Stage[] }[];
  before: Concentration | null;
};

const STEP = 100;
const STANCE_FACTOR = { buy: 1.5, hold: 1, sell: 0.5 } as const;
const MIN_GAP = 0.015;
const BELOW_SOURCES = new Set(["entry", "support", "stop", "low3m"]);

export function concentrationOf(positions: readonly Holding[]): Concentration | null {
  const live = positions.filter((p) => p.value > 0);
  const total = live.reduce((sum, p) => sum + p.value, 0);
  if (!(total > 0)) return null;
  const weights = live.map((p) => ({ symbol: p.symbol, weight: (p.value / total) * 100 })).sort((a, b) => b.weight - a.weight);
  const hhi = weights.reduce((sum, p) => sum + (p.weight / 100) ** 2, 0);
  return {
    largest: weights[0]!,
    top5Weight: weights.slice(0, 5).reduce((sum, p) => sum + p.weight, 0),
    effectivePositions: hhi > 0 ? 1 / hhi : 0,
    positionCount: weights.length,
  };
}

/** Payları 100 dolara yuvarlar, toplamı bütçeye eşit tutar. */
export function roundedSplit(budget: number, shares: readonly number[]): number[] {
  const total = shares.reduce((a, b) => a + b, 0);
  if (!(total > 0) || shares.length === 0) return shares.map(() => 0);
  const step = budget >= STEP * shares.length * 5 ? STEP : 1;
  const exact = shares.map((s) => (s / total) * budget);
  const raw = exact.map((v) => Math.floor(v / step) * step);
  /* En büyük kalan yöntemi: artan basamaklar kesri en büyük satırlara; basamaktan küçük artık ilk satıra. */
  let steps = Math.floor((budget - raw.reduce((a, b) => a + b, 0)) / step + 1e-9);
  const order = exact.map((v, i) => ({ i, frac: v - raw[i]! })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (steps <= 0) break;
    raw[i] = raw[i]! + step;
    steps -= 1;
  }
  const rest = Math.round((budget - raw.reduce((a, b) => a + b, 0)) * 100) / 100;
  raw[0] = Math.round((raw[0]! + rest) * 100) / 100;
  return raw;
}

function rowsFor(amounts: readonly number[], candidates: readonly Candidate[], holdings: readonly Holding[]): { rows: AllocationRow[]; after: Concentration } {
  const next = new Map(holdings.map((h) => [h.symbol, { ...h }]));
  candidates.forEach((c, i) => {
    const prior = next.get(c.symbol);
    next.set(c.symbol, { symbol: c.symbol, value: (prior?.value ?? 0) + amounts[i]!, sector: prior?.sector ?? c.sector });
  });
  const list = [...next.values()];
  const total = list.reduce((sum, h) => sum + Math.max(0, h.value), 0);
  const rows = candidates.map((c, i) => ({
    symbol: c.symbol,
    amount: amounts[i]!,
    shares: c.close > 0 ? Math.floor(amounts[i]! / c.close) : 0,
    weightAfter: total > 0 ? ((next.get(c.symbol)?.value ?? 0) / total) * 100 : 0,
  }));
  return { rows, after: concentrationOf(list)! };
}

/** Son kapanışın altındaki en çok iki seviye, yukarıdan aşağı, aralarında en az %1,5. */
export function levelsBelow(close: number, levels: readonly PlanLevel[]): PlanLevel[] {
  const below = levels
    .filter((l) => BELOW_SOURCES.has(l.source) && l.value < close * (1 - MIN_GAP))
    .sort((a, b) => b.value - a.value);
  const out: PlanLevel[] = [];
  for (const level of below) {
    const prev = out[out.length - 1];
    if (prev && level.value > prev.value * (1 - MIN_GAP)) continue;
    out.push(level);
    if (out.length === 2) break;
  }
  return out;
}

export function stagesFor(amount: number, close: number, levels: readonly PlanLevel[]): Stage[] {
  const below = levelsBelow(close, levels);
  const plan: [number, PlanLevel | null][] =
    below.length >= 2 ? [[40, null], [30, below[0]!], [30, below[1]!]] : below.length === 1 ? [[50, null], [50, below[0]!]] : [[50, null], [50, null]];
  const amounts = roundedSplit(amount, plan.map(([share]) => share));
  return plan.map(([share, level], i) => {
    const price = level?.value ?? close;
    return { share, amount: amounts[i]!, shares: price > 0 ? Math.floor(amounts[i]! / price) : 0, level };
  });
}

/** Bütçe (dolar) aday hisselere üç senaryoda. Fiyatı bilinmeyen aday listeye girmez (çağıran süzer). */
export function allocate(
  budgetUsd: number,
  candidates: readonly Candidate[],
  holdings: readonly Holding[],
  /** Modelin araçla verdiği göreli ağırlıklar (lib/advisor-tools-data.ts → butce_senaryosu); verilirse "weighted" senaryosu bunlarla kurulur. */
  customWeights?: ReadonlyMap<string, number>,
): Allocation | null {
  const usable = candidates.filter((c) => c.close > 0);
  if (!(budgetUsd > 0) || usable.length === 0) return null;
  const equalAmounts = roundedSplit(budgetUsd, usable.map(() => 1));
  const scores = customWeights
    ? usable.map((c) => Math.max(0, customWeights.get(c.symbol) ?? 0))
    : usable.map((c) => (c.stance ? STANCE_FACTOR[c.stance] : 1) / (1 + c.weightNow / 10));
  const weightedAmounts = roundedSplit(budgetUsd, scores);
  return {
    budgetUsd,
    equal: rowsFor(equalAmounts, usable, holdings),
    weighted: rowsFor(weightedAmounts, usable, holdings),
    staged: usable.map((c, i) => ({ symbol: c.symbol, amount: equalAmounts[i]!, stages: stagesFor(equalAmounts[i]!, c.close, c.levels) })),
    before: concentrationOf(holdings),
  };
}

/* ---------------------------------------------------------------------------
   Biçim — modele ve ekrana giden dizeler AYNI fonksiyondan (sayı denetimi
   kartın değerini de girdide bulur).
   --------------------------------------------------------------------------- */

const usd0 = (v: number, locale: Locale) => formatPrice(v, locale, { currency: true, digits: 0 });
const usd2 = (v: number, locale: Locale) => formatPrice(v, locale, { currency: true, digits: 2 });
const pct = (v: number, locale: Locale) => formatPercentPlain(v, locale, 1);
const count = (v: number, locale: Locale) => formatPrice(v, locale, { digits: 0 });

function formatConcentration(c: Concentration, locale: Locale) {
  return {
    largest: `${c.largest.symbol} ${pct(c.largest.weight, locale)}`,
    top5Weight: pct(c.top5Weight, locale),
    effectivePositions: formatPrice(c.effectivePositions, locale, { digits: 1 }),
  };
}

export type BudgetView = {
  /** Okurun yazdığı biçim ("39k") ve sunucunun okuduğu tutar. */
  source: string;
  amount: string;
  /** TL bütçede dolar karşılığı ve kur; dolarda null. */
  amountUsd: string | null;
  usdTry: string | null;
};

export type AllocationView = {
  budget: BudgetView;
  assumption: string;
  scenarios: {
    equal: { rows: { symbol: string; amount: string; approxShares: string; weightAfter: string }[]; after: ReturnType<typeof formatConcentration> };
    weighted: { rule: string; rows: { symbol: string; amount: string; approxShares: string; weightAfter: string }[]; after: ReturnType<typeof formatConcentration> };
    staged: { symbol: string; amount: string; steps: { share: string; amount: string; approxShares: string; at: string; kind: string | null }[] }[];
  };
  before: ReturnType<typeof formatConcentration> | null;
};

export function formatBudget(budget: Budget, locale: Locale, usdTry: number | null): BudgetView {
  const tl = budget.currency === "TRY";
  return {
    source: budget.source,
    amount: tl ? formatPrice(budget.amount, locale, { currency: "TRY", digits: 0 }) : usd0(budget.amount, locale),
    amountUsd: tl && usdTry ? usd0(budget.amount / usdTry, locale) : null,
    usdTry: tl && usdTry ? formatPrice(usdTry, locale, { digits: 4 }) : null,
  };
}

export function formatAllocation(allocation: Allocation, budget: BudgetView, locale: Locale, closes: ReadonlyMap<string, number>, customRule?: string): AllocationView {
  const en = locale === "en";
  const rows = (list: readonly AllocationRow[]) =>
    list.map((r) => ({ symbol: r.symbol, amount: usd0(r.amount, locale), approxShares: count(r.shares, locale), weightAfter: pct(r.weightAfter, locale) }));
  return {
    budget,
    assumption: en
      ? "Computed by the site from the last completed session's closes. The whole budget is invested; amounts are rounded to $100 and share counts rounded down. Staged entry splits the equal share across the last close and the site's levels below it (entry zone, support, stop, three-month low); a step without a level is spread over time."
      : "Site tarafından son tamamlanmış seansın kapanışlarıyla hesaplandı. Bütçenin tamamı yatırılır; tutarlar 100 dolara yuvarlandı, adet aşağı yuvarlandı. Kademeli alım eşit payı son kapanışa ve altındaki site seviyelerine (alım bölgesi, destek, stop, üç aylık dip) böler; seviyesi olmayan kademe zamana yayılır.",
    scenarios: {
      equal: { rows: rows(allocation.equal.rows), after: formatConcentration(allocation.equal.after, locale) },
      weighted: {
        rule: customRule ?? (en
          ? "More to stocks the site's technical view rates BUY, less to stocks already heavy in the portfolio."
          : "Sitenin teknik görüşü AL olana daha çok, portföyde zaten ağır olana daha az."),
        rows: rows(allocation.weighted.rows),
        after: formatConcentration(allocation.weighted.after, locale),
      },
      staged: allocation.staged.map((s) => ({
        symbol: s.symbol,
        amount: usd0(s.amount, locale),
        steps: s.stages.map((st) => ({
          share: formatPercentPlain(st.share, locale, 0),
          amount: usd0(st.amount, locale),
          approxShares: count(st.shares, locale),
          at: st.level
            ? st.level.label
            : en
              ? st === s.stages[0]
                ? `last close ${usd2(closes.get(s.symbol) ?? 0, locale)}`
                : "later, spread over time (no level)"
              : st === s.stages[0]
                ? `son kapanış ${usd2(closes.get(s.symbol) ?? 0, locale)}`
                : "sonra, zamana yayılarak (seviye yok)",
          kind: st.level?.source ?? null,
        })),
      })),
    },
    before: allocation.before ? formatConcentration(allocation.before, locale) : null,
  };
}
