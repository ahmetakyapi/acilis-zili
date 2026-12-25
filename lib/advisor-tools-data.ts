import "server-only";
import { verdictOf } from "@/lib/analysis";
import { createToolbox, chartSummary, dayText, concentrationWhatIf, MAX_TOOL_CALLS, TOOL_SCHEMAS, type Toolbox, type ToolSpec } from "@/lib/advisor-tools";
import { getNextReport, getStatus, getSymbolNames } from "@/lib/data";
import type { Locale } from "@/lib/i18n/config";
import { companySector } from "@/lib/company-sector";
import { barDate } from "@/lib/period-returns";
import { getChartBars } from "@/lib/providers";
import { allocate, formatAllocation, formatBudget, type AllocationView } from "@/lib/portfolio-question-budget";
import { planLevels, type ScanRow } from "@/lib/portfolio-scan-model";
import { completedDailyBars, expectedLastSession } from "@/lib/stock-insights";
import { computeSnapshot } from "@/lib/technical";
import { getTechnicalBoard } from "@/lib/technical-data";
import type { MarketStatus } from "@/lib/market-hours";
import { formatPercentPlain, formatPercentText, formatPrice } from "@/lib/utils";

/**
 * DANIŞMANIN ARAÇLARI — veri bağlama (2 Aralık 2026). Gerekçe, kurallar ve
 * saf hesaplar lib/advisor-tools.ts. YALNIZ site sahibinin yollarında
 * (lib/portfolio-question.ts sahip dalı, lib/portfolio-advisor.ts).
 *
 * Okuyucular, hepsi var olan önbellekli yollar:
 * - teknik_analiz → `getTechnicalBoard` (istek içi `cache()`; sitenin
 *   yayımlanmış teknik analizleri, panodaki bayatlık kuralıyla).
 * - grafik_ozeti → `getChartBars(sembol, "1Y")` (sağlayıcı katmanının bar
 *   önbelleği); yalnız beklenen son TAMAMLANMIŞ seansla biten seri
 *   (`completedDailyBars` ile aynı kural, bir yıllık pencerede).
 * - son_kapanis → `completedDailyBars` (3M). Canlı kotasyon yok.
 * - bilanco_takvimi → `getNextReport` (takvim tablosu).
 * - portfoy_durumu, butce_senaryosu, yogunlasma → sunucunun elindeki
 *   pozisyon satırları (ScanRow) ve saf hesaplar; ağa gitmez.
 */

export type AdvisorToolContext = {
  rows: readonly ScanRow[];
  locale: Locale;
  /** Yalnız bu araçlar (2 Aralık 2026: sahipte Bu Hisseye Sor — hisseye odaklı alt küme, lib/stock-question.ts). */
  only?: readonly string[];
};

export type AdvisorToolbox = Toolbox & {
  /** Son başarılı `butce_senaryosu` çıktısı — ekrandaki bütçe tablosu bundan. */
  lastPlan: () => AllocationView | null;
};

const price = (locale: Locale) => (value: number) => formatPrice(value, locale, { currency: true, digits: 2 });

/** Bir yıllık tamamlanmış barlar; son bar beklenen seans değilse null (yazma katmanı bayat veri kullanmaz). */
async function yearBars(symbol: string) {
  const status = await getStatus();
  const result = await getChartBars(symbol, "1Y", status);
  if (!result.ok || result.stale) return null;
  const expected = await expectedLastSession();
  const bars = result.data.filter((bar) => barDate(bar) <= expected);
  if (bars.length < 30 || barDate(bars[bars.length - 1]!) !== expected) return null;
  return { bars, session: expected };
}

/* `computeSnapshot`ın oturum filtresi barların zaten süzüldüğü bu yolda
   etkisiz kalsın diye boş günlü durum; "bugünün hacmi" de null kalır. */
const SETTLED: MarketStatus = { etDate: "", tradingToday: false, session: "closed" } as unknown as MarketStatus;

export function advisorToolbox(ctx: AdvisorToolContext): AdvisorToolbox {
  const { rows, locale } = ctx;
  const en = locale === "en";
  const fmt = price(locale);
  const byHeld = new Map(rows.map((r) => [r.symbol, r]));
  let lastPlan: AllocationView | null = null;

  const technical: ToolSpec<{ symbol: string }> = {
    name: "teknik_analiz",
    description: en
      ? "The site's latest published technical analysis for a stock: stance (BUY/HOLD/SELL), headline, entry zone, stop, targets, supports, resistances, publication day, and the indicator snapshot at publication (RSI, moving averages). Null if the site has no fresh publication for it."
      : "Bir hissenin sitede yayımlanmış son teknik analizi: görüş (AL/TUT/SAT), başlık, alım bölgesi, stop, hedefler, destekler, dirençler, yayın günü ve yayın anındaki gösterge fotoğrafı (RSI, ortalamalar). Sitede taze yayın yoksa null.",
    schema: TOOL_SCHEMAS.symbol,
    run: async ({ symbol }) => {
      const board = await getTechnicalBoard();
      const entry = board.find((e) => e.row.symbol === symbol);
      if (!entry) return { symbol, publication: null };
      const r = entry.row;
      const copy = en ? (r.copy.en ?? r.copy.tr) : r.copy.tr;
      const stance = verdictOf(r.stance);
      return {
        symbol,
        stance: en ? { buy: "BUY", hold: "HOLD", sell: "SELL" }[stance] : { buy: "AL", hold: "TUT", sell: "SAT" }[stance],
        publishedForSession: dayText(r.sessionDate, locale),
        headline: copy?.headline ?? null,
        entryZone: r.entryLow !== null && r.entryHigh !== null ? { low: fmt(r.entryLow), high: fmt(r.entryHigh) } : null,
        stop: r.stop === null ? null : fmt(r.stop),
        targets: r.targets.map(fmt),
        supports: r.supports.map(fmt),
        resistances: r.resistances.map(fmt),
        atPublication: {
          rsi14: r.snapshot.rsi14 === null ? null : formatPrice(r.snapshot.rsi14, locale, { digits: 1 }),
          sma50: r.snapshot.sma50 === null ? null : fmt(r.snapshot.sma50),
          sma200: r.snapshot.sma200 === null ? null : fmt(r.snapshot.sma200),
        },
      };
    },
  };

  const chart: ToolSpec<{ symbol: string }> = {
    name: "grafik_ozeti",
    description: en
      ? "Chart summary computed by the site from one year of completed daily bars: last close, changes over five / twenty-one sessions / three months / one year, trend, 20/50/200-day moving averages and distance to them, RSI(14) zone, MACD direction, ATR, 52-week high/low and position, volume vs average, nearest chart supports/resistances and pivots."
      : "Sitenin bir yıllık tamamlanmış günlük barlardan hesapladığı grafik özeti: son kapanış, beş / yirmi bir seans / üç ay / bir yıl değişim, trend, 20/50/200 günlük ortalamalar ve uzaklık, RSI(14) bölgesi, MACD yönü, ATR, 52 haftalık zirve/dip ve konum, hacmin ortalamaya oranı, en yakın grafik destek/dirençleri ve pivotlar.",
    schema: TOOL_SCHEMAS.symbol,
    run: async ({ symbol }) => {
      const data = await yearBars(symbol);
      if (!data) return { symbol, data: null };
      const last = data.bars.at(-1)!;
      const prev = data.bars.at(-2);
      const quote = { price: last.close, prevClose: prev?.close ?? null, changePct: null, volume: null };
      const snapshot = computeSnapshot(data.bars, quote as never, SETTLED);
      return chartSummary({ symbol, session: data.session, closes: data.bars.map((b) => b.close), snapshot }, locale);
    },
  };

  const closes: ToolSpec<{ symbols: string[] }> = {
    name: "son_kapanis",
    description: en
      ? "Last COMPLETED session close and the last-session / five-session / twenty-one-session changes for up to eight stocks (no live quotes)."
      : "En çok sekiz hisse için son TAMAMLANMIŞ seansın kapanışı ve son seans / beş / yirmi bir seans değişimi (canlı kotasyon yok).",
    schema: TOOL_SCHEMAS.symbols,
    run: async ({ symbols }) => {
      const list = await Promise.all(symbols.map((s) => completedDailyBars(s).catch(() => null)));
      const change = (bars: { close: number }[], n: number) => {
        const now = bars.at(-1)!.close;
        const then = bars.length > n ? bars[bars.length - 1 - n]!.close : null;
        return then && then > 0 ? formatPercentText(((now - then) / then) * 100, locale, 2) : null;
      };
      return symbols.map((symbol, i) => {
        const bars = list[i];
        if (!bars || bars.length === 0) return { symbol, data: null };
        return { symbol, session: dayText(barDate(bars.at(-1)!), locale), lastClose: fmt(bars.at(-1)!.close), lastSession: change(bars, 1), fiveSessions: change(bars, 5), twentyOneSessions: change(bars, 21) };
      });
    },
  };

  const portfolio: ToolSpec<Record<string, never>> = {
    name: "portfoy_durumu",
    description: en
      ? "The owner's portfolio at the last completed close: total value, and per position the value, weight, last close, average cost, return vs cost, sector and selectable levels."
      : "Sahibin portföyü son tamamlanmış kapanışla: toplam değer ve pozisyon başına değer, ağırlık, son kapanış, ortalama maliyet, maliyete göre getiri, sektör ve seçilebilir seviyeler.",
    schema: TOOL_SCHEMAS.none as never,
    run: async () => {
      const total = rows.reduce((sum, r) => sum + r.value, 0);
      return {
        totalValue: formatPrice(total, locale, { currency: true, digits: 0 }),
        positions: rows.map((r) => ({
          symbol: r.symbol,
          sector: r.sector,
          value: formatPrice(r.value, locale, { currency: true, digits: 0 }),
          weight: formatPercentPlain(r.weight, locale, 1),
          lastClose: fmt(r.close),
          averageCost: r.averageCost === null ? null : fmt(r.averageCost),
          sinceAverageCost: r.sinceCost === null ? null : formatPercentText(r.sinceCost, locale, 1),
          levels: planLevels(r, fmt).map((l) => ({ level: l.label, kind: l.source })),
        })),
      };
    },
  };

  const budget: ToolSpec<{ budget_usd: number; symbols: string[]; weights?: number[] }> = {
    name: "butce_senaryosu",
    description: en
      ? "Split a dollar budget across stocks (held or not). Returns three scenarios computed by the site: equal, weighted (by the given relative weights, or by the site's rule if none), and staged entry at the last close and the levels below it, each with amounts, approximate share counts, weights after and concentration. Use it whenever you talk about amounts."
      : "Dolar bütçesini hisselere böler (portföyde olsun olmasın). Sitenin hesapladığı üç senaryo döner: eşit, ağırlıklı (verdiğin göreli ağırlıklarla, vermezsen sitenin kuralıyla) ve son kapanış ile altındaki seviyelerde kademeli alım; her birinde tutar, yaklaşık adet, sonraki ağırlık ve yoğunlaşma. Tutar konuşacaksan bunu kullan.",
    schema: TOOL_SCHEMAS.budget,
    run: async ({ budget_usd, symbols, weights }) => {
      const unique = [...new Set(symbols)];
      const outside = unique.filter((s) => !byHeld.has(s));
      const [names, bars, board] = await Promise.all([
        getSymbolNames(outside),
        Promise.all(outside.map((s) => completedDailyBars(s).catch(() => null))),
        getTechnicalBoard(),
      ]);
      const tech = new Map(board.map((e) => [e.row.symbol, e.row]));
      const candidates = unique.flatMap((symbol) => {
        const held = byHeld.get(symbol);
        const t = tech.get(symbol);
        const stance = t ? verdictOf(t.stance) : null;
        if (held) return [{ symbol, close: held.close, sector: held.sector, stance, weightNow: held.weight, levels: planLevels(held, fmt) }];
        const b = bars[outside.indexOf(symbol)];
        if (!b || b.length === 0) return [];
        const high = Math.max(...b.map((x) => x.high));
        const low = Math.min(...b.map((x) => x.low));
        const levels = planLevels(
          {
            close: b.at(-1)!.close,
            high3m: high,
            low3m: low,
            averageCost: null,
            levels: t ? { stop: t.stop, entryLow: t.entryLow, entryHigh: t.entryHigh, targets: t.targets, supports: t.supports, resistances: t.resistances } : null,
          } as ScanRow,
          fmt,
        );
        return [{ symbol, close: b.at(-1)!.close, sector: companySector(symbol, names[symbol]?.industry, locale), stance, weightNow: 0, levels }];
      });
      const custom = weights && weights.length === unique.length && weights.some((w) => w > 0) ? new Map(unique.map((s, i) => [s, weights[i]!])) : undefined;
      const allocation = allocate(budget_usd, candidates, rows.map((r) => ({ symbol: r.symbol, value: r.value, sector: r.sector })), custom);
      if (!allocation) return { data: null, missing: unique.filter((s) => !candidates.some((c) => c.symbol === s)) };
      const rule = custom ? (en ? "By the relative weights you gave." : "Verdiğin göreli ağırlıklarla.") : undefined;
      const view = formatAllocation(allocation, formatBudget({ amount: budget_usd, currency: "USD", source: "" }, locale, null), locale, new Map(candidates.map((c) => [c.symbol, c.close])), rule);
      lastPlan = view;
      return { ...view, missing: unique.filter((s) => !candidates.some((c) => c.symbol === s)) };
    },
  };

  const earnings: ToolSpec<{ symbols: string[] }> = {
    name: "bilanco_takvimi",
    description: en
      ? "Next earnings report day and timing (before open / after close) for up to eight stocks; null if none is scheduled."
      : "En çok sekiz hisse için sıradaki bilanço günü ve zamanı (açılış öncesi / kapanış sonrası); takvimde yoksa null.",
    schema: TOOL_SCHEMAS.symbols,
    run: async ({ symbols }) => {
      const list = await Promise.all(symbols.map((s) => getNextReport(s).catch(() => null)));
      const timing = (h: string | null) => (h === "bmo" ? (en ? "before open" : "açılış öncesi") : h === "amc" ? (en ? "after close" : "kapanış sonrası") : null);
      return symbols.map((symbol, i) => ({ symbol, nextReport: list[i] ? { day: dayText(list[i]!.date, locale), timing: timing(list[i]!.hour), dateStatus: list[i]!.confirmed ? "confirmed" : "estimate, not announced by the company" } : null }));
    },
  };

  const concentration: ToolSpec<{ changes: { symbol: string; amount_usd: number }[] }> = {
    name: "yogunlasma",
    description: en
      ? "What-if concentration for dollar buys (positive) and sells (negative): total value, largest position, top-five share, effective number of positions, and the weights of the changed stocks and their sectors, before and after."
      : "Dolar tutarlı alım (artı) ve satım (eksi) için yoğunlaşma hesabı: toplam değer, en büyük pozisyon, ilk beşin payı, etkin pozisyon sayısı ve değişen hisselerle sektörlerinin önce/sonra ağırlığı.",
    schema: TOOL_SCHEMAS.changes,
    run: async ({ changes }) => {
      const names = await getSymbolNames(changes.map((c) => c.symbol).filter((s) => !byHeld.has(s)));
      return concentrationWhatIf(
        rows.map((r) => ({ symbol: r.symbol, value: r.value, sector: r.sector })),
        changes.map((c) => ({ symbol: c.symbol, amountUsd: c.amount_usd, sector: byHeld.get(c.symbol)?.sector ?? companySector(c.symbol, names[c.symbol]?.industry, locale) })),
        locale,
      );
    },
  };

  const all = [technical, chart, closes, portfolio, budget, earnings, concentration] as unknown as ToolSpec<never>[];
  const chosen = ctx.only ? all.filter((spec) => ctx.only!.includes((spec as unknown as ToolSpec).name)) : all;
  const box = createToolbox(chosen, { maxCalls: MAX_TOOL_CALLS, locale });
  return { ...box, lastPlan: () => lastPlan };
}
