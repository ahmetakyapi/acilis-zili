import { z } from "zod";
import type { Locale } from "@/lib/i18n/config";
import { concentrationOf, type Holding } from "@/lib/portfolio-question-budget";
import type { TechnicalSnapshot } from "@/lib/technical";
import { rsiZone } from "@/lib/technical";
import { formatPercentPlain, formatPercentText, formatPrice } from "@/lib/utils";

/**
 * DANIŞMANIN ARAÇLARI ("skiller") — saf çekirdek (2 Aralık 2026, sahibinin
 * isteği: "danışmanı gerçek bir AI analist gibi… grafiklere, teknik
 * analizlere de bakarak 'buradan alım, buradan satım yapabilirsin'…
 * skiller kazandıralım").
 *
 * NE: sahibin iki danışman yolunda (danışmanla sohbet, danışman notu) modele
 * SUNUCU tarafında çalışan araçlar verilir (Anthropic tool use). Model
 * ihtiyaç duydukça çağırır: sitenin teknik analiz yayını, bir yıllık
 * barlardan grafik özeti, son kapanışlar, portföy durumu, bütçe senaryosu,
 * bilanço takvimi, yoğunlaşma hesabı. Veri bağlama sunucu modülünde
 * (lib/advisor-tools-data.ts); burada tanım, doğrulama, çağrı sınırı ve
 * saf hesaplar.
 *
 * NEDEN ARAÇ, NEDEN HER ŞEYİ GİRDİYE KOYMUYORUZ: soruda geçen her hissenin
 * bir yıllık grafiği ve teknik yayını girdiye peşinen konsaydı her soru
 * yirmi hissenin verisini taşırdı. Araçla model yalnız gereken hisseye bakar
 * ("NVDA'nın grafiğine bakayım, sonra MU'nun teknik analizine").
 *
 * KURALLAR:
 * - Tek kapı yine `callClaude` (lib/stock-insights.ts; araç döngüsü orada).
 *   Dördüncü SDK yolu açılmadı.
 * - Her araç BİÇİMLENMİŞ sayı döndürür ve çıktısı SAYI DENETİMİNİN izinli
 *   metnine eklenir (`outputs`): model yalnız girdide ya da bir aracın
 *   döndürdüğü sayıyı yazabilir. Denetim gevşemedi, kaynak genişledi.
 * - Çağrı sınırı: yanıt başına en çok `MAX_TOOL_CALLS` araç çalışır;
 *   fazlası "sınır doldu, elindekiyle yanıtla" hatası döner (döngü tur
 *   sınırı ayrıca `callClaude`da). Girdi zod şemasıyla doğrulanır; bozuk
 *   girdi ve bilinmeyen araç `is_error` sonucuyla modele geri döner, akış
 *   kırılmaz.
 * - Yalnız var olan önbellekli okuyucular (lib/advisor-tools-data.ts);
 *   yeni `unstable_cache` yok. Canlı kotasyon YOK: yazma katmanı son
 *   TAMAMLANMIŞ seansı kullanır (veri dürüstlüğü 4-5); "son_kapanis" adı
 *   bu yüzden.
 *
 * Testi tests/advisor-tools.test.ts.
 */

export const MAX_TOOL_CALLS = 6;

/**
 * Araç çıktısındaki gün, okurun dilinde (2 Aralık 2026, canlıda görüldü:
 * danışman "2026-12-17" yazıyordu). ISO gün modele gitmez; "17 Aralık
 * Perşembe" / "Thursday, December 17" gider, yanıt da öyle yazar. Biçim
 * portföy taramasının gün etiketiyle aynı (lib/portfolio-scan.ts → `dayLabel`).
 * Çözülemeyen değer olduğu gibi döner.
 */
export function dayText(iso: string, locale: Locale): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

export type ToolSpec<I = unknown> = {
  name: string;
  description: string;
  schema: z.ZodType<I>;
  run: (input: I) => Promise<unknown>;
};

/** API'ye giden araç tanımı (Anthropic `BetaTool` biçimi). */
export type ToolDefinition = { name: string; description: string; input_schema: { type: "object"; [k: string]: unknown } };

export type ToolResult = { content: string; isError: boolean };

export type Toolbox = {
  definitions: ToolDefinition[];
  dispatch: (name: string, input: unknown) => Promise<ToolResult>;
  /** Başarılı araç çıktıları — sayı denetiminin izinli metnine eklenir. */
  outputs: string[];
  /** Çalışan çağrıların kaydı (tanı ve test). */
  calls: { name: string; ok: boolean }[];
};

function definitionOf(spec: ToolSpec): ToolDefinition {
  /* `io: "input"`: sembol şeması büyük harfe çeviren dönüşüm taşıyor; API girdinin şemasını ister. */
  const schema = z.toJSONSchema(spec.schema, { io: "input" }) as Record<string, unknown>;
  delete schema.$schema;
  return { name: spec.name, description: spec.description, input_schema: { ...schema, type: "object" } };
}

/**
 * Araç kutusu: tanımlar + doğrulayan, sınırlayan, çıktıyı kaydeden dağıtıcı.
 * Bir kutu BİR yanıtın ömrü boyunca yaşar (sınır ve izinli metin yanıt
 * başına; kendini düzeltme turu da aynı kutuyu kullanır).
 */
export function createToolbox(specs: readonly ToolSpec<never>[], options: { maxCalls?: number; locale?: Locale } = {}): Toolbox {
  const maxCalls = options.maxCalls ?? MAX_TOOL_CALLS;
  const en = options.locale === "en";
  const byName = new Map(specs.map((s) => [s.name, s as unknown as ToolSpec]));
  const outputs: string[] = [];
  const calls: Toolbox["calls"] = [];
  const fail = (message: string): ToolResult => ({ content: JSON.stringify({ error: message }), isError: true });
  return {
    definitions: specs.map((s) => definitionOf(s as unknown as ToolSpec)),
    outputs,
    calls,
    async dispatch(name, input) {
      const spec = byName.get(name);
      if (!spec) return fail(en ? `unknown tool: ${name}` : `bilinmeyen araç: ${name}`);
      if (calls.length >= maxCalls) {
        return fail(en ? "tool call limit reached; answer now with the data you already have" : "araç sınırı doldu; elindeki veriyle şimdi yanıtla");
      }
      const parsed = spec.schema.safeParse(input);
      if (!parsed.success) {
        calls.push({ name, ok: false });
        return fail(en ? "invalid input" : "geçersiz girdi");
      }
      try {
        const value = await spec.run(parsed.data);
        const content = JSON.stringify(value);
        calls.push({ name, ok: true });
        outputs.push(content);
        return { content, isError: false };
      } catch {
        calls.push({ name, ok: false });
        return fail(en ? "data is not available right now" : "veri şu an alınamadı");
      }
    },
  };
}

/* ---------------------------------------------------------------------------
   Grafik özeti — bir yıllık TAMAMLANMIŞ barlardan sunucunun hesabı.
   Fotoğraf `computeSnapshot`tan (lib/technical.ts; sitenin teknik analiz
   ucunun aynı hesabı), fiyat yerine son kapanışla. Trend etiketi
   deterministik: kapanış 50 ve 200 günlük ortalamanın üstünde ve 50 > 200 →
   "yükseliş"; ikisinin altında ve 50 < 200 → "düşüş"; kalanı "karışık".
   --------------------------------------------------------------------------- */

export type ChartInput = {
  symbol: string;
  session: string;
  closes: readonly number[];
  snapshot: Pick<TechnicalSnapshot, "sma20" | "sma50" | "sma200" | "rsi14" | "macd" | "atr14" | "avgVolume20" | "lastVolume" | "high52" | "low52" | "pivots" | "cross" | "swingHighs" | "swingLows">;
};

const changeOver = (closes: readonly number[], n: number) => {
  const now = closes.at(-1);
  const then = closes.length > n ? closes[closes.length - 1 - n] : undefined;
  return now !== undefined && then !== undefined && then > 0 ? ((now - then) / then) * 100 : null;
};

export function trendOf(close: number, sma50: number | null, sma200: number | null): "up" | "down" | "mixed" | null {
  if (sma50 === null || sma200 === null) return null;
  if (close > sma50 && close > sma200 && sma50 > sma200) return "up";
  if (close < sma50 && close < sma200 && sma50 < sma200) return "down";
  return "mixed";
}

export function chartSummary(input: ChartInput, locale: Locale) {
  const close = input.closes.at(-1) ?? null;
  if (close === null) return { symbol: input.symbol, data: null };
  const en = locale === "en";
  const price = (v: number | null | undefined) => (v === null || v === undefined ? null : formatPrice(v, locale, { currency: true, digits: 2 }));
  const pct = (v: number | null) => (v === null ? null : formatPercentText(v, locale, 1));
  const away = (level: number | null) => (level === null || !(level > 0) ? null : pct(((close - level) / level) * 100));
  const s = input.snapshot;
  const trend = trendOf(close, s.sma50, s.sma200);
  const zone = rsiZone(s.rsi14);
  const position52 = s.high52 !== null && s.low52 !== null && s.high52 > s.low52 ? ((close - s.low52) / (s.high52 - s.low52)) * 100 : null;
  return {
    symbol: input.symbol,
    session: dayText(input.session, locale),
    lastClose: price(close),
    change: { fiveSessions: pct(changeOver(input.closes, 5)), twentyOneSessions: pct(changeOver(input.closes, 21)), threeMonths: pct(changeOver(input.closes, 63)), oneYear: pct(changeOver(input.closes, 251)) },
    trend: trend === null ? null : en ? { up: "uptrend", down: "downtrend", mixed: "mixed" }[trend] : { up: "yükseliş", down: "düşüş", mixed: "karışık" }[trend],
    movingAverages: {
      sma20: price(s.sma20),
      sma50: price(s.sma50),
      sma200: price(s.sma200),
      closeVsSma20: away(s.sma20),
      closeVsSma50: away(s.sma50),
      closeVsSma200: away(s.sma200),
      cross: s.cross ? { kind: en ? (s.cross.kind === "golden" ? "golden cross" : "death cross") : s.cross.kind === "golden" ? "altın kesişim" : "ölüm kesişimi", sessionsAgo: s.cross.sessions } : null,
    },
    rsi14: s.rsi14 === null ? null : { value: formatPrice(s.rsi14, locale, { digits: 1 }), zone: zone === null ? null : en ? zone : { overbought: "aşırı alım", oversold: "aşırı satım", neutral: "nötr" }[zone] },
    macd: s.macd ? { histogram: s.macd.histogram >= 0 ? (en ? "positive" : "pozitif") : en ? "negative" : "negatif", sessionsSinceTurn: s.macd.crossSessions } : null,
    atr14: s.atr14 === null ? null : { value: price(s.atr14), shareOfClose: formatPercentPlain((s.atr14 / close) * 100, locale, 1) },
    week52: { high: price(s.high52), low: price(s.low52), positionInRange: position52 === null ? null : formatPercentPlain(position52, locale, 0) },
    volume: s.avgVolume20 && s.lastVolume !== null ? { lastVsAverage20: formatPercentPlain((s.lastVolume / s.avgVolume20) * 100, locale, 0) } : null,
    chartLevels: {
      resistancesAbove: s.swingHighs.slice(0, 3).map((v) => price(v)),
      supportsBelow: s.swingLows.slice(0, 3).map((v) => price(v)),
      pivots: s.pivots ? { p: price(s.pivots.p), r1: price(s.pivots.r1), r2: price(s.pivots.r2), s1: price(s.pivots.s1), s2: price(s.pivots.s2) } : null,
    },
  };
}

/* ---------------------------------------------------------------------------
   Yoğunlaşma — "şunu alsam / şunu satsam" tutarla (dolar). Satış pozisyonu
   sıfırın altına indiremez (tamamı satılır). Önce/sonra: en büyük pozisyon,
   ilk beşin payı, etkin pozisyon sayısı, değişen hisselerin ve
   sektörlerinin ağırlığı.
   --------------------------------------------------------------------------- */

export type HoldingWithSector = Holding;

export function concentrationWhatIf(holdings: readonly HoldingWithSector[], changes: readonly { symbol: string; amountUsd: number; sector?: string | null }[], locale: Locale) {
  const next = new Map(holdings.map((h) => [h.symbol, { ...h }]));
  for (const c of changes) {
    const symbol = c.symbol.toUpperCase();
    const prior = next.get(symbol);
    next.set(symbol, { symbol, value: Math.max(0, (prior?.value ?? 0) + c.amountUsd), sector: prior?.sector ?? c.sector ?? null });
  }
  const after = [...next.values()];
  const totalOf = (list: readonly HoldingWithSector[]) => list.reduce((sum, h) => sum + Math.max(0, h.value), 0);
  const weightOf = (list: readonly HoldingWithSector[], pick: (h: HoldingWithSector) => boolean) => {
    const total = totalOf(list);
    return total > 0 ? (list.filter(pick).reduce((sum, h) => sum + Math.max(0, h.value), 0) / total) * 100 : 0;
  };
  const pct = (v: number) => formatPercentPlain(v, locale, 1);
  const fmt = (c: ReturnType<typeof concentrationOf>) =>
    c ? { largest: `${c.largest.symbol} ${pct(c.largest.weight)}`, top5Weight: pct(c.top5Weight), effectivePositions: formatPrice(c.effectivePositions, locale, { digits: 1 }), positionCount: c.positionCount } : null;
  const touched = [...new Set(changes.map((c) => c.symbol.toUpperCase()))];
  const sectors = [...new Set(touched.map((s) => next.get(s)?.sector).filter((s): s is string => Boolean(s)))];
  return {
    totalBefore: formatPrice(totalOf(holdings), locale, { currency: true, digits: 0 }),
    totalAfter: formatPrice(totalOf(after), locale, { currency: true, digits: 0 }),
    before: fmt(concentrationOf(holdings)),
    after: fmt(concentrationOf(after)),
    symbols: touched.map((symbol) => ({ symbol, weightBefore: pct(weightOf(holdings, (h) => h.symbol === symbol)), weightAfter: pct(weightOf(after, (h) => h.symbol === symbol)) })),
    sectors: sectors.map((sector) => ({ sector, weightBefore: pct(weightOf(holdings, (h) => h.sector === sector)), weightAfter: pct(weightOf(after, (h) => h.sector === sector)) })),
  };
}

/* ---------------------------------------------------------------------------
   Şemalar (girdi doğrulaması; tanım `z.toJSONSchema` ile API'ye gider)
   --------------------------------------------------------------------------- */

const SYMBOL = z.string().trim().min(1).max(10).regex(/^[A-Za-z][A-Za-z0-9.-]{0,9}$/).transform((s) => s.toUpperCase());

export const TOOL_SCHEMAS = {
  symbol: z.object({ symbol: SYMBOL.describe("Ticker, e.g. NVDA") }),
  symbols: z.object({ symbols: z.array(SYMBOL).min(1).max(8).describe("Tickers, at most eight") }),
  none: z.object({}),
  budget: z.object({
    budget_usd: z.number().positive().max(1e9).describe("Budget in US dollars"),
    symbols: z.array(SYMBOL).min(1).max(6),
    weights: z.array(z.number().positive()).max(6).optional().describe("Optional relative weights, same order as symbols"),
  }),
  changes: z.object({
    changes: z
      .array(z.object({ symbol: SYMBOL, amount_usd: z.number().min(-1e9).max(1e9).describe("Positive buys, negative sells, in US dollars") }))
      .min(1)
      .max(6),
  }),
} as const;
