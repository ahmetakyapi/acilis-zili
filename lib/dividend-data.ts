import "server-only";

import { cache } from "react";

import { ALL_MEMBERS, primaryOnly } from "@/db/seed/indices";
import { getHolidays, getStatus, getSymbolNames } from "@/lib/data";
import {
  annualYieldPct,
  dividendYield,
  inferFrequency,
  lastBuyDay,
  ownPayments,
  regularHistory,
  splitAdjusted,
  type DividendYield,
} from "@/lib/dividends";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { getKeyMetrics } from "@/lib/stock-metrics";
import { getDisplayQuote, getQuotes } from "@/lib/providers";
import { getCashDividends, getStockSplits, type CashDividend } from "@/lib/providers/alpaca-corporate";
import type { ProviderResult } from "@/lib/providers/types";
import { canonicalSymbol } from "@/lib/symbols";

/**
 * Temettü takvimi ve hisse panelinin veri tarafı.
 *
 * Kapsam ENDEKS ÜYELERİ (db/seed/indices, üç endeksin birleşimi, çok
 * sınıflı şirketler tek satır): takvim /piyasalar'ın izlediği evreni
 * izliyor. Bin şirketlik dizinin tamamı sorulsaydı Alpaca'ya on paket
 * gidecekti; üye listesi altı paket.
 */

/** Takvimin ileriye baktığı gün sayısı — dört hafta. */
export const DIVIDEND_WINDOW_DAYS = 28;
/**
 * Pencere sonuna eklenen pay: ucun tarih süzgeci hak kesim gününe değil
 * ödeme/işlem gününe bakıyor gibi davranıyor (bkz. alpaca-corporate.ts);
 * hak kesimi pencerede, ödemesi aylar sonra olan kayıt kaçmasın.
 */
const PAYABLE_SLACK_DAYS = 75;
/** Sıklık çıkarımı için geçmiş: iki yıl + pay (yıllık ödeyende iki ödeme). */
const FREQUENCY_HISTORY_DAYS = 760;
/**
 * Hisse panelinin gösterdiği geçmiş: içinde bulunulan yıl + ÖNCEKİ ÜÇ TAM
 * YIL. Pencere bir dönem "bugünden 3 × 366 gün geri" idi ve en eski yılı
 * ortasından kesiyordu: panelde "2023 · 1 Ödeme · 0,24 $" çıktı (AAPL,
 * ölçüldü), yani dört ödemeli bir yıl temettü kesilmiş gibi okunuyordu.
 */
const PANEL_FULL_YEARS = 3;

export type DividendCalendarRow = {
  dividend: CashDividend;
  name: string;
  logoUrl: string | null;
  yieldPct: number | null;
  frequency: number | null;
};

export type DividendCalendarDay = {
  exDate: string;
  /** Almak için son işlem günü; tatil takvimi okunamadıysa null. */
  lastBuy: string | null;
  rows: DividendCalendarRow[];
};

type DividendCalendarResult =
  | { ok: true; days: DividendCalendarDay[]; fetchedAt: Date; count: number; priced: boolean }
  | { ok: false };

/**
 * GEÇMİŞ ÖDEMELERİN TEK KAPISI: bugünkü pay başına tutar (`splitAdjusted`),
 * yalnız bu menkulün ödemeleri (`ownPayments`). Panel, verim, karşılaştırma,
 * takvimin sıklığı ve portföy analizi buradan okur. Bölünmeler okunamazsa
 * sonuç hatadır: düzeltilmemiş geçmiş yanlış bir temettü hikâyesi anlatıyor.
 */
export async function getDividendHistory(
  symbols: readonly string[],
  start: string,
  end: string,
): Promise<ProviderResult<CashDividend[]>> {
  if (symbols.length === 0) return getCashDividends(symbols, start, end);
  const today = todayEt();
  const [paid, splits, meta] = await Promise.all([
    getCashDividends(symbols, start, end),
    /* Pencere ileriye bakar: ilan edilmiş bölünme önbellekte önceden durur,
       günü gelince altı saat beklemeden uygulanır. */
    getStockSplits(symbols, start, addEtDays(today, PAYABLE_SLACK_DAYS), { cached: true }),
    getSymbolNames([...symbols]),
  ]);
  if (!paid.ok) return paid;
  if (!splits.ok) return splits;
  const ratios = splits.data.map((split) => ({ ...split, ratio: split.newRate / split.oldRate }));
  const ipoDates = Object.fromEntries(symbols.map((symbol) => [canonicalSymbol(symbol), meta[symbol]?.ipoDate]));
  return { ...paid, data: splitAdjusted(ownPayments(paid.data, ipoDates), ratios, today) };
}

function groupBySymbol(items: readonly CashDividend[]) {
  const map = new Map<string, CashDividend[]>();
  for (const item of items) {
    const list = map.get(item.symbol) ?? [];
    list.push(item);
    map.set(item.symbol, list);
  }
  return map;
}

export async function getDividendCalendar(): Promise<DividendCalendarResult> {
  const today = todayEt();
  const until = addEtDays(today, DIVIDEND_WINDOW_DAYS);
  const members = primaryOnly(ALL_MEMBERS);
  const names = new Map(members.map((member) => [member.symbol, member.name]));

  const upcomingResult = await getCashDividends(
    members.map((member) => member.symbol),
    today,
    addEtDays(until, PAYABLE_SLACK_DAYS),
  );
  if (!upcomingResult.ok) return { ok: false };
  const upcoming = upcomingResult.data.filter((item) => item.exDate >= today && item.exDate <= until);
  const symbols = [...new Set(upcoming.map((item) => item.symbol))];

  const status = await getStatus();
  const [historyResult, quotes, meta, holidays] = await Promise.all([
    getDividendHistory(symbols, addEtDays(today, -FREQUENCY_HISTORY_DAYS), today),
    getQuotes(symbols, status),
    getSymbolNames(symbols),
    getHolidays(),
  ]);
  /* Geçmiş okunamazsa takvim yine basılıyor, yalnızca getiri sütunu boş:
     sıklığı kanıtlayamadığımız yerde getiri yazmama kuralının kendisi. */
  const history = historyResult.ok ? groupBySymbol(historyResult.data) : new Map<string, CashDividend[]>();
  const upcomingBySymbol = groupBySymbol(upcoming);
  const knownHolidays = holidays.length > 0 ? holidays : null;

  const days = new Map<string, DividendCalendarRow[]>();
  for (const dividend of upcoming) {
    const frequency = historyResult.ok
      ? inferFrequency(regularHistory([
          ...(history.get(dividend.symbol) ?? []).filter((item) => item.exDate < today),
          ...(upcomingBySymbol.get(dividend.symbol) ?? []),
        ]))
      : null;
    const price = quotes.ok ? quotes.data[dividend.symbol]?.price : null;
    const list = days.get(dividend.exDate) ?? [];
    list.push({
      dividend,
      name: names.get(dividend.symbol) ?? meta[dividend.symbol]?.name ?? dividend.symbol,
      logoUrl: meta[dividend.symbol]?.logoUrl ?? null,
      yieldPct: annualYieldPct(dividend, frequency, price),
      frequency,
    });
    days.set(dividend.exDate, list);
  }

  return {
    ok: true,
    count: upcoming.length,
    priced: quotes.ok,
    fetchedAt: upcomingResult.fetchedAt,
    days: [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([exDate, rows]) => ({
        exDate,
        lastBuy: lastBuyDay(exDate, knownHolidays),
        rows: rows.sort((a, b) => a.dividend.symbol.localeCompare(b.dividend.symbol)),
      })),
  };
}

type SymbolDividends =
  | {
      ok: true;
      past: CashDividend[];
      next: CashDividend | null;
      nextLastBuy: string | null;
      /** Yıllık ödeme sayısı; ödeme durduysa null ("Çeyreklik Ödeme" yazılmaz). */
      frequency: number | null;
      /** Kartın, panelin ve Claude bağlamının ortak verimi (`dividendYield`). */
      yield: DividendYield | null;
      /** Son ödeme yabancı ihraççıdan: tutar kaynak vergisi düşülmüş gelir. */
      foreign: boolean;
      fetchedAt: Date;
    }
  | { ok: false };

/** Panelin ve verim hesabının ortak penceresi. */
function historyWindow(today: string) {
  return {
    start: `${Number(today.slice(0, 4)) - PANEL_FULL_YEARS}-01-01`,
    end: addEtDays(today, PAYABLE_SLACK_DAYS + DIVIDEND_WINDOW_DAYS),
  };
}

/* İstek içinde bir kez (24 Aralık 2026): Temel Göstergeler ile Temettü paneli
   aynı sayfada aynı verimi yazıyor, ikisi de bu sonucu okur. */
export const getSymbolDividends = cache(async function getSymbolDividends(symbol: string): Promise<SymbolDividends> {
  const today = todayEt();
  const status = await getStatus();
  const { start: windowStart, end } = historyWindow(today);
  const [result, quote, metrics, holidays] = await Promise.all([
    getDividendHistory([symbol], windowStart, end),
    getDisplayQuote(symbol, status),
    getKeyMetrics(symbol),
    getHolidays(),
  ]);
  if (!result.ok) return { ok: false };
  /* Temettü kaydı kanonik sembolle geliyor (BRK.B). */
  const wanted = canonicalSymbol(symbol);
  /* Hak kesimi pencereden önce olan kayıt da geliyor (ucun süzgeci ödeme
     gününe bakıyor): O'nun 30 Aralık 2022 hak kesimli ödemesi "2022 ·
     1 Ödeme" diye yarım bir yıl açıyordu. */
  const all = result.data.filter((item) => item.symbol === wanted && item.exDate >= windowStart);
  const past = all.filter((item) => item.exDate < today);
  const next = all.find((item) => item.exDate >= today) ?? null;
  const regular = regularHistory(all);
  const current = dividendYield(
    all,
    quote.ok ? quote.data.price : null,
    today,
    metrics.ok ? metrics.data.dividendIndicatedAnnual : null,
  );
  return {
    ok: true,
    past,
    next,
    /* Son alım günü geçmişse basılmaz (25 Ekim): pazar günü açılan sayfa,
       pazartesi hak kesimli ödemenin son alım gününü "23 Ekim Cuma" diye
       gösteriyordu. Takvimdeki "Kaçtı" kuralıyla aynı ölçü
       (lib/dividend-groups.ts). */
    nextLastBuy: (() => {
      if (!next) return null;
      const day = lastBuyDay(next.exDate, holidays.length > 0 ? holidays : null);
      return day && day >= today ? day : null;
    })(),
    frequency: current?.kind === "stopped" ? null : inferFrequency(regular),
    yield: current,
    foreign: regular.at(-1)?.foreign ?? false,
    fetchedAt: result.fetchedAt,
  };
});

/**
 * Birden çok hissenin verimi tek istekle (karşılaştırma, bulmaca). Fiyatı ve
 * ilan edilen yıllığı çağıran verir ki verim, aynı ekranda yazan fiyattan
 * kurulsun. Kaynak okunamadıysa hepsi `null`.
 */
export async function getDividendYields(
  entries: readonly { symbol: string; price: number | null; indicatedAnnual: number | null }[],
): Promise<Record<string, DividendYield | null>> {
  const today = todayEt();
  const { start, end } = historyWindow(today);
  const result = await getDividendHistory(entries.map((entry) => entry.symbol), start, end);
  if (!result.ok) return Object.fromEntries(entries.map(({ symbol }) => [symbol, null]));
  const history = groupBySymbol(result.data.filter((item) => item.exDate >= start));
  return Object.fromEntries(
    entries.map(({ symbol, price, indicatedAnnual }) => [
      symbol,
      dividendYield(history.get(canonicalSymbol(symbol)) ?? [], price, today, indicatedAnnual),
    ]),
  );
}
