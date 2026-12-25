"use server";

import { and, eq, exists, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { markSplitsReflected } from "@/lib/portfolio-split-apply";
import { z } from "zod";
import { auth } from "@/auth";
import { getStatus } from "@/lib/data";
import { db, runBatch, runStatements } from "@/lib/db";
import { isIsoDate, TCMB_MIN_DATE } from "@/lib/fx";
import { etParts, isSessionTrade, todayEt } from "@/lib/market-hours";
import { MAX_POSITIONS } from "@/lib/portfolio-data";
import { splitsAfter, type StockSplit } from "@/lib/portfolio-splits";
import { getPaidBars, getQuotes } from "@/lib/providers";
import { getStockSplits } from "@/lib/providers/alpaca-corporate";
import { getUsdTryAt, istanbulToday } from "@/lib/providers/fx-history";
import { rateLimit } from "@/lib/rate-limit";
import { portfolioOrder, portfolioPositions, portfolioSales } from "@/lib/schema";
import { MAX_PRICE_USD, MAX_QUANTITY } from "@/lib/portfolio-limits";
import { planFifoSale, planSaleUndo, sameLot, skippedBySales } from "@/lib/portfolio-sales";
import { getPortfolioSales } from "@/lib/portfolio-sales-data";
import { planBulkWrite, type BulkApplyItem } from "@/lib/portfolio-bulk";
import {
  deleteSymbolLotsSql,
  insertOutcome,
  insertPositionsSql,
  isSaleGuardError,
  lotCountGuardSql,
  lotFingerprint,
  lotStateGuardSql,
  positionCountSql,
  positionLockSql,
  rowsOf,
  saleStatements,
  saleSteps,
  type InsertOutcome,
  type PositionValues,
} from "@/lib/portfolio-write";
import { isValidSymbol } from "@/lib/utils";

/**
 * Portföy eylemleri — ekleme, düzenleme, silme, geri alma, ekstreden
 * toplu ekleme ve fiyat önerisi.
 *
 * Her eylem oturumu KENDİSİ doğruluyor (proxy yalnızca ön eleme) ve
 * kimlik oturumdan geliyor, formdan değil: başkasının pozisyonunu silmek
 * ya da düzeltmek için kimliğini bilmek yetmiyor, satır `user_id` ile de
 * eşleşmeli.
 *
 * Girdi Zod ile doğrulanıyor; takip listesi eylemleriyle aynı tavan
 * mantığı (gerekçe `app/actions/watchlist.ts` → "Yazma tavanları"):
 * giriş yapmış tek bir hesap döngüyle yüz binlerce satır yazamasın.
 *
 * TABLO YOKSA (migration henüz uygulanmadıysa) yazma düşüyor ve okuyucu
 * kısa bir hata alıyor; sayfa zaten "şu an açılamıyor" durumunda.
 *
 * ŞEMA DEĞİŞMEDİ. Yeni akışın her parçası (düzenleme, geri alma, toplu
 * ekleme) var olan `portfolio_positions` satırıyla yapılıyor; migration
 * gerekmiyor. Tek istisna elle sıra (2 Ekim): o kendi tablosunda
 * (`portfolio_order`, migration 0025) ve tablo yokken liste varsayılan
 * sırada kalıyor — pozisyon okuması etkilenmiyor.
 */

export type PortfolioError = "invalid" | "limit" | "rateLimited" | "failed" | "signedOut" | "stale";

export type PortfolioActionState = {
  status: "idle" | "saved" | "error";
  error?: PortfolioError;
  /** Yeni satırın kimliği — liste onu vurgulayarak getiriyor. */
  id?: string;
  /** Hangi alan hatalı — hata o alanın altına yazılıyor. */
  field?: "symbol" | "quantity" | "costUsd" | "boughtAt" | "priceUsd" | "soldAt";
  /** Satışta adet fazlaysa: o gün elde olan adet (FIFO'nun tüketebileceği). */
  available?: number;
  /** Alış, kayıtlı bir satıştan önceye düştü: o satışın kârı yeniden eşlenmedi. */
  salesKept?: boolean;
};

/** Dakikada yazma tavanı — elle form doldurmanın hızı bunun çok altında. */
const WRITE_LIMIT = 30;
const WRITE_WINDOW_MS = 60_000;
/** Fiyat önerisi okuma; yazmadan ayrı kova, sembol ve gün değiştikçe çağrılıyor. */
const SUGGEST_LIMIT = 60;
/** Sütunların saklayabildiği en küçük değer: adet `numeric(20,8)`, fiyat `numeric(20,6)`. */
const MIN_QUANTITY = 1e-8;
const MIN_PRICE_USD = 1e-6;
const MAX_NOTE = 120;
const DAY_MS = 86_400_000;
/** Öneri için sorulan gün ile son kapanış arasındaki en uzun boşluk: dört
 *  günlük bir bayram artı hafta sonu. Daha uzunu tatil değil veri deliği. */
const MAX_GAP_DAYS = 5;

/* Sayı alanları metin olarak geliyor; virgüllü ondalık da kabul ("12,5").
   İstemci dilin kuralıyla çözüp NOKTALI gönderiyor (`lib/decimal-input.ts`);
   buradaki virgül desteği yalnızca tarayıcı dışından gelen çağrı için. */
const decimal = z
  .union([z.string(), z.number()])
  .transform((raw) => (typeof raw === "number" ? raw : Number(raw.trim().replace(",", "."))))
  .pipe(z.number().finite());

const PositionInput = z.object({
  symbol: z
    .string()
    .trim()
    .transform((raw) => raw.toUpperCase())
    .refine((value) => isValidSymbol(value)),
  /* ALT SINIR SÜTUNUN ÖLÇEĞİ (28 Eylül denetimi). `positive()` 0,000000001
     adedi geçiriyordu; `numeric(20,8)` onu 0'a yuvarlıyor ve tabloda sıfır
     adetlik satır oluşuyordu. Fiyat da `numeric(20,6)`. */
  quantity: decimal.pipe(z.number().min(MIN_QUANTITY).max(MAX_QUANTITY)),
  costUsd: decimal.pipe(z.number().min(MIN_PRICE_USD).max(MAX_PRICE_USD)),
  boughtAt: z.string().refine((value) => isIsoDate(value)),
  note: z.string().trim().max(MAX_NOTE).optional(),
});

type PositionFields = z.infer<typeof PositionInput>;

/* Tarih aralığı: TCMB arşivinin anlamlı başlangıcı ile bugün. Öncesi eski
   lira (gerekçe `TCMB_MIN_DATE`), sonrası henüz yaşanmadı. */
function dateInRange(date: string): boolean {
  return date >= TCMB_MIN_DATE && date <= istanbulToday();
}

function fieldOf(error: z.ZodError): PortfolioActionState["field"] {
  const key = error.issues[0]?.path[0];
  return key === "symbol" || key === "quantity" || key === "costUsd" || key === "boughtAt" ? key : undefined;
}

function readForm(formData: FormData) {
  return {
    symbol: String(formData.get("symbol") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
    costUsd: String(formData.get("costUsd") ?? ""),
    boughtAt: String(formData.get("boughtAt") ?? ""),
    note: String(formData.get("note") ?? ""),
  };
}

async function sessionUser(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

function parsePosition(raw: unknown): { ok: true; data: PositionFields } | { ok: false; state: PortfolioActionState } {
  const parsed = PositionInput.safeParse(raw);
  if (!parsed.success) return { ok: false, state: { status: "error", error: "invalid", field: fieldOf(parsed.error) } };
  if (!dateInRange(parsed.data.boughtAt)) return { ok: false, state: { status: "error", error: "invalid", field: "boughtAt" } };
  return { ok: true, data: parsed.data };
}

async function countPositions(userId: string): Promise<number> {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(portfolioPositions)
    .where(eq(portfolioPositions.userId, userId));
  return total;
}

const toRow = (userId: string, input: PositionFields) => ({
  userId,
  symbol: input.symbol,
  quantity: String(input.quantity),
  costUsd: String(input.costUsd),
  boughtAt: input.boughtAt,
  note: input.note ? input.note : null,
});

/**
 * Satır tavanına ATOMİK uyan ekleme (14 Kasım güvenlik denetimi). "Say,
 * sonra ekle" iki istek arasında yarışıyordu: ikisi de 199 okuyup ekliyor,
 * hesap tavanı (`MAX_POSITIONS`) aşıyordu. Üç deyim tek işlemde: hesabın
 * kilidi, sayım, koşullu ekleme — gerekçe `lib/portfolio-write.ts` → "Satır
 * tavanı". Satırlar ya hep ya hiç yazılır.
 */
async function insertWithinCap(userId: string, rows: PositionValues[]): Promise<InsertOutcome> {
  const [, counted, inserted] = await runStatements([
    positionLockSql(userId),
    positionCountSql(userId),
    insertPositionsSql(userId, rows, MAX_POSITIONS),
  ]);
  return insertOutcome(
    rowsOf(inserted).map((row) => String(row.id)),
    Number(rowsOf(counted)[0]?.total ?? 0),
    rows.length,
    MAX_POSITIONS,
  );
}

/* --------------------------------------------------------------------------
   Tek pozisyon: ekle, düzelt
   -------------------------------------------------------------------------- */

export async function addPositionAction(
  _prev: PortfolioActionState,
  formData: FormData,
): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };

  /* Anahtar IP değil KULLANICI: yazma oturuma bağlı. */
  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  const parsed = parsePosition(readForm(formData));
  if (!parsed.ok) return parsed.state;

  let id: string;
  try {
    const outcome = await insertWithinCap(userId, [toRow(userId, parsed.data)]);
    if (outcome.kind !== "saved") return { status: "error", error: outcome.kind === "limit" ? "limit" : "failed" };
    id = outcome.ids[0]!;
  } catch {
    return { status: "error", error: "failed" };
  }

  const salesKept = await passedOverBySale(userId, [parsed.data]);
  revalidatePath("/portfoy");
  return { status: "saved", id, ...(salesKept ? { salesKept } : {}) };
}

/* Geçmişe dönük alış: aynı sembolün kayıtlı satışı bu partiyi görmeden
   eşlenmiş olabilir (`skippedBySales`, lib/portfolio-sales.ts). Satış geriye
   dönük değiştirilmez, okura söylenir. Okuma düşerse alış yine kayıtlıdır. */
async function passedOverBySale(userId: string, lots: readonly Pick<PositionFields, "symbol" | "boughtAt">[]): Promise<boolean> {
  const { parts } = await getPortfolioSales(userId);
  return lots.some((lot) => skippedBySales(lot, parts));
}

export async function updatePositionAction(
  _prev: PortfolioActionState,
  formData: FormData,
): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  const id = String(formData.get("id") ?? "");
  if (!z.string().uuid().safeParse(id).success) return { status: "error", error: "invalid" };

  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  const parsed = parsePosition(readForm(formData));
  if (!parsed.ok) return parsed.state;

  /* AÇIK KALAN PENCERE SATIŞI EZMEZ (24 Aralık 2026 denetimi): başka sekmede
     1 adet satıldıktan sonra eski formdan kaydetmek satılan adedi geri
     yazıyordu. Form açıldığında gördüğü partiyi (`seen*`) gönderir; kayıt
     artık öyle değilse yazılmaz. Satırın okunan metni güncellemenin de
     koşulu, yani iki okuma arasında araya giren yazım da yakalanır. */
  const seen = {
    symbol: String(formData.get("seenSymbol") ?? ""),
    quantity: Number(formData.get("seenQuantity") ?? NaN),
    costUsd: Number(formData.get("seenCostUsd") ?? NaN),
    boughtAt: String(formData.get("seenBoughtAt") ?? ""),
  };
  let figuresChanged = true;
  try {
    const mine = and(eq(portfolioPositions.id, id), eq(portfolioPositions.userId, userId));
    const [current] = await db.select().from(portfolioPositions).where(mine).limit(1);
    if (!current) return { status: "error", error: "stale" };
    const stored = {
      symbol: current.symbol,
      quantity: Number(current.quantity),
      costUsd: Number(current.costUsd),
      boughtAt: current.boughtAt,
    };
    if (!sameLot(seen, stored)) return { status: "error", error: "stale" };
    figuresChanged = !sameLot(parsed.data, stored);
    const row = toRow(userId, parsed.data);
    const updated = await db
      .update(portfolioPositions)
      .set(
        figuresChanged
          ? { symbol: row.symbol, quantity: row.quantity, costUsd: row.costUsd, boughtAt: row.boughtAt, note: row.note }
          : { note: row.note },
      )
      .where(and(mine, eq(portfolioPositions.quantity, current.quantity), eq(portfolioPositions.costUsd, current.costUsd)))
      .returning({ id: portfolioPositions.id });
    if (updated.length === 0) return { status: "error", error: "stale" };
  } catch {
    return { status: "error", error: "failed" };
  }
  /* Rakamı elle düzeltilen parti kurumun bugünkü rakamı sayılır: bugüne
     kadarki hisse bölünmeleri bir daha uygulanmaz (lib/portfolio-splits.ts).
     Yalnız notu değişen partide rakam onaylanmadı; işaret konursa bekleyen
     bölünme o partiye hiç uygulanmazdı. */
  if (figuresChanged) await markSplitsReflected(id);

  const salesKept = parsed.data.boughtAt < seen.boughtAt && (await passedOverBySale(userId, [parsed.data]));
  revalidatePath("/portfoy");
  return { status: "saved", id, ...(salesKept ? { salesKept } : {}) };
}

/* --------------------------------------------------------------------------
   Sil ve geri al

   Silme HEMEN yapılıyor, geri alma satırı AYNI KİMLİKLE geri yazıyor. Öteki
   yol (satırı gizleyip silmeyi birkaç saniye geciktirmek) okuyucu o arada
   sayfadan çıkarsa silmeyi kaybediyordu: ekranda silinmiş görünen satır bir
   sonraki ziyarette geri gelirdi. Geri alınan satırın kimliği aynı kaldığı
   için liste onu yerinde, zıplamadan geri koyuyor.
   -------------------------------------------------------------------------- */

export async function deletePositionAction(id: string): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  if (!z.string().uuid().safeParse(id).success) return { status: "error", error: "invalid" };

  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  try {
    await db
      .delete(portfolioPositions)
      .where(and(eq(portfolioPositions.id, id), eq(portfolioPositions.userId, userId)));
  } catch {
    return { status: "error", error: "failed" };
  }
  revalidatePath("/portfoy");
  return { status: "saved" };
}

export async function restorePositionAction(position: {
  id: string;
  symbol: string;
  quantity: number;
  costUsd: number;
  boughtAt: string;
  note: string | null;
}): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  /* Argüman istemciden gelir ve güvenilmez (11 Aralık 2026 güvenlik
     taraması): `null` ile çağrılan eylem `position.id`de TypeError fırlatıp
     500 dönüyordu. Nesne değilse "invalid". */
  if (typeof position !== "object" || position === null) return { status: "error", error: "invalid" };
  if (!z.string().uuid().safeParse(position.id).success) return { status: "error", error: "invalid" };

  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  const parsed = parsePosition({ ...position, note: position.note ?? "" });
  if (!parsed.ok) return parsed.state;

  try {
    /* Kimlik başka bir hesabın satırıyla çakışamaz (uuid birincil anahtar,
       silinmiş satırın kimliği); çakışırsa yazma düşer ve hiçbir şey olmaz
       (`conflict`: önceki davranışla aynı, eylem yine "saved" döner). */
    const outcome = await insertWithinCap(userId, [{ ...toRow(userId, parsed.data), id: position.id }]);
    if (outcome.kind === "limit") return { status: "error", error: "limit" };
  } catch {
    return { status: "error", error: "failed" };
  }
  revalidatePath("/portfoy");
  return { status: "saved", id: position.id };
}

/* --------------------------------------------------------------------------
   Ekstreden toplu ekleme

   Dosya sunucuya GELMİYOR: PDF tarayıcıda okunuyor, buraya yalnızca
   okuyucunun onayladığı satırlar (sembol, adet, fiyat, gün) geliyor ve her
   biri tek satırlık eklemeyle AYNI şemadan geçiyor. Tek bir bozuk satır
   bütün partiyi reddediyor: yarısı yazılmış bir aktarım, okuyucunun neyin
   girip neyin girmediğini ekrandan çıkaramayacağı bir portföy bırakırdı.
   -------------------------------------------------------------------------- */

/** Tek aktarımın satır tavanı — hesabın tavanıyla aynı. */
const IMPORT_MAX = MAX_POSITIONS;

export async function importPositionsAction(
  items: { symbol: string; quantity: number; costUsd: number; boughtAt: string; note?: string }[],
): Promise<PortfolioActionState & { ids?: string[] }> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  if (!Array.isArray(items) || items.length === 0 || items.length > IMPORT_MAX) {
    return { status: "error", error: items?.length > IMPORT_MAX ? "limit" : "invalid" };
  }

  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  const rows: PositionFields[] = [];
  for (const item of items) {
    const parsed = parsePosition(item);
    if (!parsed.ok) return parsed.state;
    rows.push(parsed.data);
  }

  let ids: string[];
  try {
    const outcome = await insertWithinCap(
      userId,
      rows.map((row) => toRow(userId, row)),
    );
    if (outcome.kind !== "saved") return { status: "error", error: outcome.kind === "limit" ? "limit" : "failed" };
    ids = outcome.ids;
  } catch {
    return { status: "error", error: "failed" };
  }

  const salesKept = await passedOverBySale(userId, rows);
  revalidatePath("/portfoy");
  return { status: "saved", ids, ...(salesKept ? { salesKept } : {}) };
}

/* --------------------------------------------------------------------------
   Aktarımın bölünme kaydı (24 Aralık 2026)

   Ekstre satırı işlem GÜNÜNÜN adediyle yazılı; önizleme onu eşlemeden önce
   bugünkü adede çevirir (`lib/portfolio-import.ts` → `tradesInTodaysUnits`).
   Buraya yalnız sembol listesi ve en eski işlem günü gelir; dosya, adet ve
   tutar gelmez. "Alınamadı" ile "bölünme yok" AYRI yanıt: ilkinde önizleme
   satırı "kontrol edilemedi" diye işaretler ve kendiliğinden yazmaz. */

export type ImportSplit = StockSplit & { newRate: number; oldRate: number };
export type ImportSplitsResult = { ok: true; today: string; splits: ImportSplit[] } | { ok: false; error: PortfolioError };

/** Tek ekstrede sorulabilecek sembol; aşılırsa kontrol yapılmamış sayılır. */
const SPLIT_SYMBOLS_MAX = 500;

const SplitQuery = z.object({
  symbols: z.array(z.string().refine((value) => isValidSymbol(value))).min(1).max(SPLIT_SYMBOLS_MAX),
  since: z.string().refine((value) => isIsoDate(value)),
});

export async function importSplitsAction(symbols: string[], since: string): Promise<ImportSplitsResult> {
  const userId = await sessionUser();
  if (!userId) return { ok: false, error: "signedOut" };
  const parsed = SplitQuery.safeParse({ symbols, since });
  if (!parsed.success || !dateInRange(parsed.data.since)) return { ok: false, error: "invalid" };
  const limited = rateLimit(`portfolio-suggest:${userId}`, SUGGEST_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { ok: false, error: "rateLimited" };

  const today = todayEt();
  const result = await getStockSplits(parsed.data.symbols, parsed.data.since, today);
  if (!result.ok) return { ok: false, error: "failed" };
  return {
    ok: true,
    today,
    splits: result.data.map(({ symbol, exDate, newRate, oldRate }) => ({ symbol, exDate, ratio: newRate / oldRate, newRate, oldRate })),
  };
}

/** Aktarımı geri almak: az önce eklenen satırları topluca siler. */
export async function removePositionsAction(ids: string[]): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  const valid = Array.isArray(ids) ? ids.filter((id) => z.string().uuid().safeParse(id).success).slice(0, IMPORT_MAX) : [];
  if (valid.length === 0) return { status: "error", error: "invalid" };

  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  try {
    await db
      .delete(portfolioPositions)
      .where(and(inArray(portfolioPositions.id, valid), eq(portfolioPositions.userId, userId)));
  } catch {
    return { status: "error", error: "failed" };
  }
  revalidatePath("/portfoy");
  return { status: "saved" };
}

/* --------------------------------------------------------------------------
   Fiyat ve kur önerisi

   Okuyucu alış fiyatını çoğu zaman ezbere bilmiyor; aracı kurumun
   uygulamasını açıp bakıyordu. Seçtiği gün için elimizdeki GERÇEK sayıyı
   öneriyoruz ve NE OLDUĞUNU söylüyoruz:
     - geçmiş bir gün → o günün resmi kapanışı (günlük bar)
     - o gün seans yoksa (hafta sonu, tatil) → ÖNCEKİ işlem gününün
       kapanışı, kendi tarihiyle ("26 Eyl Kapanışı")
     - bugün ve seans açık → son işlem fiyatı, ancak seansa aitse ve bayat
       değilse (CLAUDE.md veri dürüstlüğü 4); bayatsa hiç önerilmiyor
     - bir yıldan eski gün → günlük bar yok, öneri yok; uydurulmuyor
   Öneri alana KENDİLİĞİNDEN yazılmıyor: okuyucu "Kullan"a basıyor.
   Kur: alış gününün TCMB döviz alış kuru — TL maliyetin önizlemesi için,
   tablo aynı kuru `loadPortfolio` ile kullanıyor.
   -------------------------------------------------------------------------- */

export type PriceSuggestion = {
  price: { kind: "close" | "previousClose" | "last"; value: number; date: string } | null;
  fx: { rate: number; bulletinDate: string } | null;
  /** Seçilen günden SONRA bölünme olduysa sonuncusu ve toplam oran. Kayıt
   * bugünkü payla tutulur; eski adet ve fiyatla girilen kayıt sahte kâr
   * yazıyordu (5:1 sonrası "+%416"). Öneri fiyatı zaten bugünkü paydadır. */
  split: { date: string; newRate: number; oldRate: number } | null;
};

export async function suggestPriceAction(symbolRaw: string, date: string): Promise<PriceSuggestion> {
  const empty: PriceSuggestion = { price: null, fx: null, split: null };
  const userId = await sessionUser();
  if (!userId) return empty;
  const symbol = String(symbolRaw ?? "").trim().toUpperCase();
  if (!isValidSymbol(symbol) || !isIsoDate(date) || !dateInRange(date)) return empty;
  const limited = rateLimit(`portfolio-suggest:${userId}`, SUGGEST_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return empty;

  const status = await getStatus();
  const [fxResult, price, split] = await Promise.all([getUsdTryAt(date), suggestPrice(symbol, date, status), splitSince(symbol, date, status.etDate)]);
  return {
    price,
    fx: fxResult.ok ? { rate: fxResult.data.buying, bulletinDate: fxResult.data.bulletinDate } : null,
    split,
  };
}

async function splitSince(symbol: string, date: string, today: string): Promise<PriceSuggestion["split"]> {
  if (date >= today) return null;
  const known = await getStockSplits([symbol], date, today, { cached: true });
  if (!known.ok) return null;
  const due = splitsAfter(known.data.map((row) => ({ ...row, ratio: row.newRate / row.oldRate })), symbol, date, today);
  const last = due.at(-1);
  if (!last) return null;
  return {
    date: last.exDate,
    newRate: due.reduce((product, row) => product * row.newRate, 1),
    oldRate: due.reduce((product, row) => product * row.oldRate, 1),
  };
}

async function suggestPrice(
  symbol: string,
  date: string,
  status: Awaited<ReturnType<typeof getStatus>>,
): Promise<PriceSuggestion["price"]> {
  if (date === status.sessionDate && status.isRegularOpen) {
    const quotes = await getQuotes([symbol], status);
    const quote = quotes.ok && !quotes.stale ? quotes.data[symbol] : undefined;
    if (!quote || !isSessionTrade(quote.tradedAt, status)) return null;
    return { kind: "last", value: quote.price, date };
  }
  /* Öneri MALİYET olarak kaydediliyor: ödenen fiyatın serisi. Ortak seri
     ayrılmaya göre düzeltilmiş (HON'da 464,42 yerine 243,41 önerirdi). */
  const bars = (await getPaidBars([symbol], "1Y", status))[symbol] ?? [];
  if (bars.length === 0) return null;
  let best: { value: number; date: string } | null = null;
  for (const bar of bars) {
    const day = etParts(new Date(bar.time * 1000)).dateStr;
    /* Bugünün barı seans açıkken yarım bir gün: kapanış değil. */
    if (day === status.sessionDate && status.isRegularOpen) continue;
    if (day > date) break;
    best = { value: bar.close, date: day };
  }
  if (!best) return null;
  /* Barların ilki sorulan günden sonraysa (bir yıldan eski gün) `best` boş
     kalıyor; ilk bar sorulan günden ÖNCEYSE ama arada bir hafta varsa bu
     bir tatil değil veri deliği — öneri yok. */
  const gapDays = (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${best.date}T12:00:00Z`)) / DAY_MS;
  if (gapDays > MAX_GAP_DAYS) return null;
  return { kind: best.date === date ? "close" : "previousClose", value: best.value, date: best.date };
}

/* --------------------------------------------------------------------------
   Sıra (2 Ekim)

   `ids` okuyucunun verdiği sıra; `null` varsayılana dönüş ("En Büyük Üstte")
   ve satırı siliyor. Kayda yalnızca okuyucunun KENDİ pozisyonlarının
   kimlikleri giriyor: formdan gelen yabancı bir kimlik sessizce düşüyor.
   Tablo yoksa (migration 0025) yazma düşüyor, liste varsayılan sırada kalıyor.
   -------------------------------------------------------------------------- */

export async function savePortfolioOrderAction(ids: string[] | null): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };

  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  try {
    if (ids === null) {
      await db.delete(portfolioOrder).where(eq(portfolioOrder.userId, userId));
    } else {
      const parsed = z.array(z.string().uuid()).max(MAX_POSITIONS).safeParse(ids);
      if (!parsed.success) return { status: "error", error: "invalid" };
      const owned = await db
        .select({ id: portfolioPositions.id })
        .from(portfolioPositions)
        .where(and(eq(portfolioPositions.userId, userId), inArray(portfolioPositions.id, parsed.data.length ? parsed.data : ["00000000-0000-0000-0000-000000000000"])));
      const mine = new Set(owned.map((row) => row.id));
      const positionIds = [...new Set(parsed.data)].filter((id) => mine.has(id));
      await db
        .insert(portfolioOrder)
        .values({ userId, positionIds })
        .onConflictDoUpdate({ target: portfolioOrder.userId, set: { positionIds, updatedAt: new Date() } });
    }
  } catch {
    return { status: "error", error: "failed" };
  }
  revalidatePath("/portfoy");
  return { status: "saved" };
}

/* --------------------------------------------------------------------------
   Satış (9 Ekim) — gerekçe `lib/schema.ts` → portfolioSales

   Satış SEMBOLE yapılıyor, satıra değil: hangi partiden düşüleceğine İLK
   GİREN İLK ÇIKAR karar veriyor (`planFifoSale`). Tükenen parti siliniyor,
   kısmen tükenen partinin adedi azalıyor ve her tüketilen parti kendi
   maliyetiyle `portfolio_sales`e yazılıyor. Hepsi TEK `batch`te: Neon'un
   HTTP sürücüsünde bu bir işlem (transaction); yarısı yazılmış bir satış —
   partisi silinmiş ama kaydı olmayan — mümkün değil.

   EŞZAMANLI SATIŞ ADEDİ EKSİYE DÜŞÜREMEZ (14 Kasım güvenlik denetimi). Plan
   okunan adetle kurulur ama KARAR yazım anında verilir: her düşüm (ve
   tükenen partinin silinmesi) adede koşullu, satış parçası o deyimin
   döndürdüğü satırdan yazılır ve batch'in bekçisi eksik parçada işlemi
   geri sarar
   (`lib/portfolio-write.ts` → "Satış"). İkinci sekme "adet fazla" hatasını
   elde kalan adetle alır; satış kaydı yazılmaz.
   -------------------------------------------------------------------------- */

const SaleInput = z.object({
  symbol: z
    .string()
    .trim()
    .transform((raw) => raw.toUpperCase())
    .refine((value) => isValidSymbol(value)),
  quantity: decimal.pipe(z.number().min(MIN_QUANTITY).max(MAX_QUANTITY)),
  priceUsd: decimal.pipe(z.number().min(MIN_PRICE_USD).max(MAX_PRICE_USD)),
  soldAt: z.string().refine((value) => isIsoDate(value)),
});

function saleFieldOf(error: z.ZodError): PortfolioActionState["field"] {
  const key = error.issues[0]?.path[0];
  return key === "quantity" || key === "priceUsd" || key === "soldAt" ? key : undefined;
}

export async function sellPositionAction(
  _prev: PortfolioActionState,
  formData: FormData,
): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  const parsed = SaleInput.safeParse({
    symbol: String(formData.get("symbol") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
    priceUsd: String(formData.get("priceUsd") ?? ""),
    soldAt: String(formData.get("soldAt") ?? ""),
  });
  if (!parsed.success) return { status: "error", error: "invalid", field: saleFieldOf(parsed.error) };
  const input = parsed.data;
  if (!dateInRange(input.soldAt)) return { status: "error", error: "invalid", field: "soldAt" };

  const saleId = crypto.randomUUID();
  try {
    const readRows = () =>
      db
        .select()
        .from(portfolioPositions)
        .where(and(eq(portfolioPositions.userId, userId), eq(portfolioPositions.symbol, input.symbol)))
        .orderBy(portfolioPositions.boughtAt, portfolioPositions.createdAt);
    const lots = await readRows();
    const asLots = (rows: typeof lots) =>
      rows.map((row) => ({
        id: row.id,
        quantity: Number(row.quantity),
        costUsd: Number(row.costUsd),
        boughtAt: row.boughtAt,
        note: row.note,
      }));
    const plan = planFifoSale(asLots(lots), input.quantity, input.soldAt);
    if (!plan.ok) {
      return {
        status: "error",
        error: "invalid",
        field: plan.reason === "noLots" ? "soldAt" : "quantity",
        available: plan.available,
      };
    }

    const context = { userId, saleId, symbol: input.symbol, priceUsd: String(input.priceUsd), soldAt: input.soldAt };
    const steps = saleSteps(
      plan.steps.map((step) => ({ lotId: step.lot.id, take: step.take, exhausted: step.exhausted })),
      new Map(lots.map((row) => [row.id, row.quantity])),
    );
    try {
      await runStatements(saleStatements(context, steps));
    } catch (error) {
      if (!isSaleGuardError(error)) throw error;
      /* Bekçi durdurdu: plan kurulduktan sonra parti başka bir sekmeden
         satılmış ya da düzenlenmiş. Hiçbir şey yazılmadı; okura elde kalan
         adet söylenir. Adet yine yetiyorsa (parti yalnız düzenlendi) plan
         bayattı: okur yeniden dener. */
      const again = planFifoSale(asLots(await readRows()), input.quantity, input.soldAt);
      if (again.ok) return { status: "error", error: "failed" };
      return {
        status: "error",
        error: "invalid",
        field: again.reason === "noLots" ? "soldAt" : "quantity",
        available: again.available,
      };
    }
  } catch {
    return { status: "error", error: "failed" };
  }

  revalidatePath("/portfoy");
  return { status: "saved", id: saleId };
}

/**
 * Satışı geri alır: partiler pozisyonlara geri döner. Aynı sembol, alış
 * günü ve maliyette bir parti hâlâ duruyorsa (kısmi satış) adedi ona
 * ekleniyor; yoksa parti yeniden açılıyor (`planSaleUndo` — aynı partiye
 * düşen parçalar toplanıyor). Kayıtlar siliniyor. Tek `batch`.
 */
export async function undoSaleAction(saleId: string): Promise<PortfolioActionState> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  if (!z.string().uuid().safeParse(saleId).success) return { status: "error", error: "invalid" };
  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  try {
    const parts = await db
      .select()
      .from(portfolioSales)
      .where(and(eq(portfolioSales.saleId, saleId), eq(portfolioSales.userId, userId)))
      .orderBy(portfolioSales.boughtAt, portfolioSales.createdAt);
    if (parts.length === 0) return { status: "error", error: "invalid" };
    const symbol = parts[0].symbol;
    const lots = await db
      .select()
      .from(portfolioPositions)
      .where(and(eq(portfolioPositions.userId, userId), eq(portfolioPositions.symbol, symbol)));
    const plan = planSaleUndo(
      parts.map((row) => ({ row, quantity: Number(row.quantity), costUsd: Number(row.costUsd), boughtAt: row.boughtAt })),
      lots.map((row) => ({ id: row.id, costUsd: Number(row.costUsd), boughtAt: row.boughtAt })),
    );
    /* SIRA KORUNUR (24 Aralık 2026 denetimi). Yeniden açılan parti `now()`
       ile kaydedilince aynı gün alınan partilerin SONUNA düşüyordu; satış
       geri alınıp aynen yeniden girilince öteki parti tükeniyor, +16,80 $
       kâr −103,20 $ oluyordu. Satış o partiyi ilk tükettiğine göre kalanların
       önündeydi: kayıt anı en eskisinden bir mikrosaniye önce, parçalar
       sondan başa yazılır. Kayıt günü eskidiği için parti bölünme işine
       eski görünür; bugünün rakamı sayıldığı aşağıda işaretlenir. */
    const reopened = [...plan.reopen].reverse().map((part) => ({ part, id: crypto.randomUUID() }));
    const opened = reopened.length;
    if (opened > 0 && (await countPositions(userId)) + opened > MAX_POSITIONS) return { status: "error", error: "limit" };

    /* Ekleme göreli (20 Ekim): okunan adede değil satırın yazım anındaki
       adedine — arada başka bir sekmeden satış düştüyse o da korunuyor.
       Göreli ekleme kendiliğinden tekrarsız DEĞİL: aynı satışı iki sekme
       aynı anda geri alırsa ikinci batch adedi bir kez daha eklerdi (eski
       mutlak yazım ikisinde de aynı sayıyı yazıyordu). Bu yüzden her geri
       yükleme satış satırlarının HÂLÂ durmasına bağlı: batch önce o
       satırları kilitliyor (`for update`; ikinci sekme ilki bitene dek
       bekliyor), sonraki her deyim READ COMMITTED'da taze görüntüyle
       `exists` soruyor, yeniden açılan parti de satış satırının kendisinden
       seçiliyor. Kilit şart: kilitsiz `exists`, partinin satır kilidinde
       bekleyen deyimde eski görüntüyle değerlendirilip yine doğru çıkardı.
       Eşzamanlı satışlar korunuyor, çifte geri alma etkisiz kalıyor. */
    const ofSale = and(eq(portfolioSales.saleId, saleId), eq(portfolioSales.userId, userId));
    const saleStillThere = exists(db.select({ one: sql`1` }).from(portfolioSales).where(ofSale));
    await runBatch((q) => [
      q.select({ id: portfolioSales.id }).from(portfolioSales).where(ofSale).for("update"),
      ...plan.restore.map(({ lotId, quantity }) =>
        q
          .update(portfolioPositions)
          .set({ quantity: sql`${portfolioPositions.quantity} + ${String(quantity)}::numeric` })
          .where(and(eq(portfolioPositions.id, lotId), eq(portfolioPositions.userId, userId), saleStillThere)),
      ),
      /* Sütun sırası tablonunki (drizzle'ın insert-select şartı); kimlik
         ve zaman şemadaki varsayılanların aynısı. */
      ...reopened.map(({ id, part: { row: part } }) =>
        q.insert(portfolioPositions).select(
          q
            .select({
              id: sql<string>`${id}::uuid`.as("id"),
              userId: portfolioSales.userId,
              symbol: portfolioSales.symbol,
              quantity: portfolioSales.quantity,
              costUsd: portfolioSales.costUsd,
              boughtAt: portfolioSales.boughtAt,
              note: portfolioSales.note,
              createdAt: sql<Date>`coalesce((select min(p.created_at) from portfolio_positions p where p.user_id = ${userId}::uuid and p.symbol = ${symbol}::text and p.bought_at = ${part.boughtAt}::date), now()) - interval '1 microsecond'`.as("created_at"),
            })
            .from(portfolioSales)
            .where(and(eq(portfolioSales.id, part.id), eq(portfolioSales.userId, userId))),
        ),
      ),
      q.delete(portfolioSales).where(ofSale),
    ]);
    await Promise.all(reopened.map(({ id }) => markSplitsReflected(id)));
  } catch {
    return { status: "error", error: "failed" };
  }

  revalidatePath("/portfoy");
  return { status: "saved" };
}


/* --------------------------------------------------------------------------
   Toplu güncelleme (3 Aralık 2026) — aracı kurum listesinden portföye

   Ekran (`components/portfolio/PortfolioBulk.tsx`) farkı gösterir, okur
   satırları ve her satırın eylemini seçer; buraya yalnız SEÇİLEN kararlar
   gelir. Kararlar sunucunun okuduğu partilere göre yeniden sınanır
   (`planBulkWrite`): ekranın sınıflandırmasına güvenilmez, eski sekmenin
   gördüğü hâl bugünkünden farklıysa "stale" döner ve hiçbir şey yazılmaz.

   KİMLİK VE KÖKEN. Kimlik oturumdan (`sessionUser`), her deyim `user_id`
   ile süzülü: başkasının partisine dokunulamaz. Sunucu eylemi olduğu için
   köken denetimi Next'in kendisinde: eylem isteğinin `Origin` başlığı
   `Host` ile eşleşmezse istek eyleme ulaşmadan reddedilir (Next sunucu
   eylemleri CSRF koruması; `serverActions.allowedOrigins` boş). Ayrı bir
   API ucu açılmadı, ikinci bir köken kuralı yazmak gerekmedi.

   TEK İŞLEM. Bütün deyimler tek `db.batch` (Neon'da tek işlem; 4 Aralık
   2026'dan beri `runStatements`, yerel Postgres'te BEGIN…COMMIT); sıra ve
   bekçiler `lib/portfolio-write.ts` → "Toplu güncelleme". Adet > 0
   kısıtı (`portfolio_positions_quantity_positive`) planın kendisinde
   korunur: eklenen her parti `MIN_QUANTITY` üstünde, satış partiyi sıfıra
   indirmez (tükenen parti silinir).
   -------------------------------------------------------------------------- */

export type BulkError = PortfolioError | "stale" | "saleTooMany";
export type BulkResult = { status: "saved"; ids: string[]; salesKept?: boolean } | { status: "error"; error: BulkError; symbol?: string };

/** Tek güncellemenin karar tavanı: hesap tavanı kadar sembol, artı kaldırılanlar. */
const BULK_MAX = MAX_POSITIONS * 2;

const BulkItemInput = z.object({
  symbol: z
    .string()
    .trim()
    .transform((raw) => raw.toUpperCase())
    .refine((value) => isValidSymbol(value)),
  action: z.enum(["addLot", "rewrite", "sell", "new", "remove"]),
  quantity: decimal.pipe(z.number().min(MIN_QUANTITY).max(MAX_QUANTITY)),
  avgCostUsd: decimal.pipe(z.number().min(MIN_PRICE_USD).max(MAX_PRICE_USD)),
  priceUsd: decimal.pipe(z.number().min(MIN_PRICE_USD).max(MAX_PRICE_USD)).nullable(),
  seen: z
    .object({
      quantity: decimal.pipe(z.number().min(0).max(MAX_QUANTITY)),
      totalCostUsd: decimal.pipe(z.number().min(0)),
    })
    .nullable(),
});

const BulkInput = z.object({
  items: z.array(BulkItemInput).min(1).max(BULK_MAX),
  boughtAt: z.string().refine((value) => isIsoDate(value)),
  soldAt: z.string().refine((value) => isIsoDate(value)),
});

export async function bulkUpdatePositionsAction(input: {
  items: BulkApplyItem[];
  boughtAt: string;
  soldAt: string;
}): Promise<BulkResult> {
  const userId = await sessionUser();
  if (!userId) return { status: "error", error: "signedOut" };
  const limited = rateLimit(`portfolio:${userId}`, WRITE_LIMIT, WRITE_WINDOW_MS);
  if (!limited.allowed) return { status: "error", error: "rateLimited" };

  const parsed = BulkInput.safeParse(input);
  if (!parsed.success) return { status: "error", error: "invalid" };
  const { items, boughtAt, soldAt } = parsed.data;
  if (!dateInRange(boughtAt) || !dateInRange(soldAt)) return { status: "error", error: "invalid" };

  try {
    const lots = await db
      .select()
      .from(portfolioPositions)
      .where(eq(portfolioPositions.userId, userId))
      .orderBy(portfolioPositions.boughtAt, portfolioPositions.createdAt);
    const plan = planBulkWrite(
      lots.map((row) => ({ id: row.id, symbol: row.symbol, quantity: row.quantity, costUsd: row.costUsd, boughtAt: row.boughtAt, note: row.note })),
      items,
      { boughtAt, soldAt },
    );
    if (!plan.ok) return { status: "error", error: plan.reason, symbol: plan.symbol };
    if (plan.finalCount > MAX_POSITIONS) return { status: "error", error: "limit" };

    /* Yazmadan ÖNCE sorulur: bu güncellemenin kendi satışları sayılmasın. */
    const salesKept = plan.inserts.length > 0 && (await passedOverBySale(userId, plan.inserts));
    const storedQuantity = new Map(lots.map((row) => [row.id, row.quantity]));
    const saleBatches = plan.sales.flatMap((sale) =>
      saleStatements(
        { userId, saleId: crypto.randomUUID(), symbol: sale.symbol, priceUsd: sale.priceUsd, soldAt },
        saleSteps(sale.steps, storedQuantity),
      ),
    );
    const statements = [
      positionLockSql(userId),
      lotStateGuardSql(userId, lotFingerprint(lots)),
      ...plan.deleteSymbols.map((symbol) => deleteSymbolLotsSql(userId, symbol)),
      ...saleBatches,
      ...(plan.inserts.length > 0 ? [insertPositionsSql(userId, plan.inserts, MAX_POSITIONS)] : []),
      lotCountGuardSql(userId, plan.finalCount),
    ];
    const insertIndex = plan.inserts.length > 0 ? statements.length - 2 : -1;
    let results: unknown[];
    try {
      results = await runStatements(statements);
    } catch (error) {
      /* Bekçilerden biri durdurdu: arada portföy değişti ya da tavan
         doldu. Hiçbir şey yazılmadı; okur farkı yeniden görmeli. */
      if (isSaleGuardError(error)) return { status: "error", error: "stale" };
      throw error;
    }
    const ids = insertIndex >= 0 ? rowsOf(results[insertIndex]).map((row) => String(row.id)) : [];
    revalidatePath("/portfoy");
    return { status: "saved", ids, ...(salesKept ? { salesKept } : {}) };
  } catch {
    return { status: "error", error: "failed" };
  }
}
