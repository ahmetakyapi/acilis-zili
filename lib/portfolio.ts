import { isValidSymbol } from "@/lib/utils";

/**
 * Portföy hesabı — SAF katman (sınama: tests/portfolio.test.ts).
 *
 * Dolar K/Z: (fiyat − alış fiyatı) × adet.
 * Lira K/Z: bugünkü değer × BUGÜNÜN kuru − maliyet × ALIŞ GÜNÜNÜN kuru.
 * İki kurun farklı olması konunun ta kendisi: dolarda yerinde sayan bir
 * hisse lirada kazandırmış görünebilir ve bunun ne kadarının kurdan geldiği
 * ayrıca yazılıyor (`fxEffectTl`).
 *
 * Kur ALIŞ tarafı (TCMB döviz alış) — vergi hesaplayıcısıyla aynı taraf,
 * yoksa iki ekran aynı pozisyon için iki TL maliyeti yazardı.
 */

export type PositionInput = {
  id: string;
  symbol: string;
  quantity: number;
  costUsd: number;
  boughtAt: string;
};

export type PositionView = PositionInput & {
  price: number | null;
  costTotalUsd: number;
  valueUsd: number | null;
  pnlUsd: number | null;
  pnlUsdPct: number | null;
  buyRate: number | null;
  costTl: number | null;
  valueTl: number | null;
  pnlTl: number | null;
  pnlTlPct: number | null;
};

export function positionView(
  position: PositionInput,
  price: number | null,
  buyRate: number | null,
  todayRate: number | null,
): PositionView {
  const costTotalUsd = position.quantity * position.costUsd;
  const valueUsd = price === null ? null : position.quantity * price;
  const pnlUsd = valueUsd === null ? null : valueUsd - costTotalUsd;
  const costTl = buyRate ? costTotalUsd * buyRate : null;
  const valueTl = valueUsd !== null && todayRate ? valueUsd * todayRate : null;
  const pnlTl = costTl !== null && valueTl !== null ? valueTl - costTl : null;
  return {
    ...position,
    price,
    costTotalUsd,
    valueUsd,
    pnlUsd,
    pnlUsdPct: pnlUsd !== null && costTotalUsd > 0 ? (pnlUsd / costTotalUsd) * 100 : null,
    buyRate,
    costTl,
    valueTl,
    pnlTl,
    pnlTlPct: pnlTl !== null && costTl ? (pnlTl / costTl) * 100 : null,
  };
}

export type PortfolioTotals = {
  valueUsd: number;
  costUsd: number;
  pnlUsd: number;
  valueTl: number | null;
  costTl: number | null;
  pnlTl: number | null;
  /** Lira K/Z'nin kurdan gelen kısmı: lira K/Z − dolar K/Z × bugünün kuru. */
  fxEffectTl: number | null;
  /** Fiyatı ya da kuru eksik pozisyon var mı — toplam o zaman kısmi. */
  partial: boolean;
};

/**
 * Toplamlar. Fiyatı olmayan pozisyon toplamın DIŞINDA kalıyor ve `partial`
 * bunu söylüyor: maliyetini toplama katıp değerini katmamak sahte bir zarar
 * yazardı.
 */
export function portfolioTotals(
  views: readonly PositionView[],
  todayRate: number | null,
): PortfolioTotals {
  let valueUsd = 0;
  let costUsd = 0;
  let valueTl = 0;
  let costTl = 0;
  let partial = false;
  let tlComplete = todayRate !== null;
  for (const view of views) {
    if (view.valueUsd === null) {
      partial = true;
      continue;
    }
    valueUsd += view.valueUsd;
    costUsd += view.costTotalUsd;
    if (view.valueTl === null || view.costTl === null) {
      tlComplete = false;
    } else {
      valueTl += view.valueTl;
      costTl += view.costTl;
    }
  }
  const pnlUsd = valueUsd - costUsd;
  const pnlTl = tlComplete ? valueTl - costTl : null;
  return {
    valueUsd,
    costUsd,
    pnlUsd,
    valueTl: tlComplete ? valueTl : null,
    costTl: tlComplete ? costTl : null,
    pnlTl,
    fxEffectTl: pnlTl !== null && todayRate ? toKurus(pnlTl - pnlUsd * todayRate) : null,
    partial: partial || !tlComplete,
  };
}

/**
 * Kuruşa yuvarlama. Kurun katkısı iki büyük sayının FARKI ve bugün alınan
 * bir pozisyonda (alış kuru = bugünün kuru) sıfır olmalı; kayan nokta onu
 * −0,000000001 bırakıyordu ve şerit kırmızı "−0,00 ₺" basıyordu (28 Eylül,
 * ekran görüntüsünde yakalandı). Yuvarlanan −0 yön hesabında "düz" sayılır.
 */
const KURUS = 100;
function toKurus(value: number): number {
  return Math.round(value * KURUS) / KURUS;
}

/**
 * Pozisyon sırası (2 Ekim). VARSAYILAN en büyük pozisyon üstte (güncel dolar
 * değeri; fiyatı olmayan sona). Okuyucu elle sıra verdiyse o sıra; sıradan
 * sonra eklenen pozisyon listenin SONUNA, kendi içinde büyükten küçüğe —
 * yeni bir satır okuyucunun kurduğu düzenin ortasına düşmüyor. Kayıtta olup
 * artık var olmayan kimlik (silinmiş pozisyon) sessizce atlanıyor.
 */
export function orderPositions<T extends { id: string; valueUsd: number | null }>(
  rows: readonly T[],
  saved: readonly string[] | null,
): T[] {
  const byValue = (a: T, b: T) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1);
  if (!saved || saved.length === 0) return [...rows].sort(byValue);
  const rank = new Map(saved.map((id, index) => [id, index]));
  const known = rows.filter((row) => rank.has(row.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  const rest = rows.filter((row) => !rank.has(row.id)).sort(byValue);
  return [...known, ...rest];
}

/** Sektör ağırlıkları — güncel dolar değerine göre, büyükten küçüğe. */
export function sectorWeights(
  items: readonly { sector: string; valueUsd: number | null }[],
): { sector: string; valueUsd: number; pct: number }[] {
  const bySector = new Map<string, number>();
  let total = 0;
  for (const item of items) {
    if (item.valueUsd === null || item.valueUsd <= 0) continue;
    bySector.set(item.sector, (bySector.get(item.sector) ?? 0) + item.valueUsd);
    total += item.valueUsd;
  }
  if (total <= 0) return [];
  return [...bySector.entries()]
    .map(([sector, valueUsd]) => ({ sector, valueUsd, pct: (valueUsd / total) * 100 }))
    .sort((a, b) => b.valueUsd - a.valueUsd);
}

/* --------------------------------------------------------------------------
   Vergi hesaplayıcısına aktarım — İSTEMCİDE, sunucuya gitmeden
   -------------------------------------------------------------------------- */

/** `sessionStorage` anahtarı: portföy yazar, `/vergi` bir kez okuyup siler. */
export const TAX_HANDOFF_KEY = "az-vergi-aktar";

export type TaxHandoffPosition = {
  symbol: string;
  quantity: number;
  costUsd: number;
  boughtAt: string;
  /** SATILMIŞ parti (9 Ekim, portföy satışları): satış günü ve hisse başı
   *  fiyatı. Hesaplayıcı partiyi alış, satışı satış satırı olarak kuruyor. */
  soldAt?: string;
  priceUsd?: number;
};

/**
 * Depodan okunan aktarım — güvenilmez girdi (başka bir sekme ya da eklenti
 * yazmış olabilir), alan alan doğrulanıyor. Bozuk satır atlanıyor.
 */
export function parseTaxHandoff(raw: string | null): TaxHandoffPosition[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: TaxHandoffPosition[] = [];
  for (const entry of data.slice(0, HANDOFF_MAX)) {
    if (typeof entry !== "object" || entry === null) continue;
    const { symbol, quantity, costUsd, boughtAt, soldAt, priceUsd } = entry as Record<string, unknown>;
    if (
      typeof symbol === "string" &&
      isValidSymbol(symbol) &&
      typeof quantity === "number" &&
      quantity > 0 &&
      typeof costUsd === "number" &&
      costUsd >= 0 &&
      typeof boughtAt === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(boughtAt)
    ) {
      const sold =
        typeof soldAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(soldAt) && soldAt >= boughtAt && typeof priceUsd === "number" && priceUsd > 0;
      out.push(sold ? { symbol, quantity, costUsd, boughtAt, soldAt: soldAt as string, priceUsd: priceUsd as number } : { symbol, quantity, costUsd, boughtAt });
    }
  }
  return out;
}

/** Aktarım tavanı. Açık partiler en çok 200, ama satılmış parçalar da aynı
 *  listede geliyor; tavan 200 iken dolu hesapta satışlar sessizce düşüyor ve
 *  vergi eksik çıkıyordu (24 Aralık 2026 denetimi). */
const HANDOFF_MAX = 5000;

/* --------------------------------------------------------------------------
   Günlük değişim (9 Ekim) — SEANSI KANITLANAN kotasyondan

   Portföy yalnızca alıştan bu yana kâr/zarar gösteriyordu; "bugün ne oldu"
   sorusunun cevabı yoktu. Değişim pozisyon başına adet × kotasyonun
   `change`i, ama YALNIZCA kotasyon bu seansa aitse (`quoteBasis` önceki
   kapanış değilse) ve paket bayat değilse — CLAUDE.md veri dürüstlüğü 4:
   önbellekteki dünkü yüzde "bugün" diye basılmaz. Kanıtlanamayan pozisyon
   toplamdan çıkıyor ve ekran kaçının çıktığını yazıyor; kısmi toplam
   "portföyün bugünkü değişimi" diye sunulmuyor, `covered` ile birlikte.

   BU SEANSTA ALINAN VE SATILAN (24 Aralık 2026 denetimi). Her parti önceki
   kapanıştan ölçülüyordu; oysa bugün alınan hisse dün gece portföyde
   değildi, bugün satılan ise dün gece oradaydı ve toplamdan büsbütün
   siliniyordu. Sahte veride 20,00 $'dan alınan 100 ZETA (fiyat 17,42 $)
   kartta −48,00 $ yazarken alıştan beri −258,00 $'daydı; panelin toplamı
   −1,58 $ diyordu, doğrusu −211,58 $. Kural iki soruya iniyor:
    - Parti dün gece elde miydi? Değilse başlangıç önceki kapanış değil
      ALIŞ FİYATI (`boughtAt >= sessionDate`).
    - Bugün satıldı mı? Satıldıysa son nokta güncel fiyat değil SATIŞ
      FİYATI; kapanan kâr günün hareketinden silinmez.
   Yüzdenin tabanı da aynı başlangıçtan (değer − değişim). Önceki kapanışı
   bilinmeyen satış uydurulmaz: sembolü `soldExcluded`ta, toplam `partial`.
   Ekranlar yalnız `portfolioDay`i okur; ikinci bir gün hesabı yazma.
   -------------------------------------------------------------------------- */

/**
 * Günün değişiminin adı: seans bugünkü ET günüyse çağıranın "Bugün"ü, değilse
 * seansın günü ("Cuma"). Hafta sonu ve pazartesi sabahı kotasyon hâlâ cuma
 * seansını kanıtlar; ona "Bugün" demek iki gün önceki hareketi bugüne yazardı.
 */
export function dayName(sessionDate: string, isToday: boolean, locale: string, todayLabel: string): string {
  if (isToday) return todayLabel;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${sessionDate}T12:00:00Z`),
  );
}

export type DayMove = {
  /** Pozisyonun bu seanstaki dolar değişimi; kanıtlanamıyorsa null. */
  changeUsd: number | null;
  changePct: number | null;
};

/** Günlük hesabın kotasyondan istediği kadarı. */
export type DayQuote = {
  price: number;
  change: number | null;
  changePct: number | null;
  prevClose: number | null;
  /** Kotasyon anlatılan seansa mı ait (künyesi önceki kapanış değil, paket bayat değil). */
  proven: boolean;
};

type DayLot = { quantity: number; costUsd: number; boughtAt: string };

/** Satılmış parti (`SalePart`) — günlük hesaba giren alanları. */
type DaySale = DayLot & { symbol: string; priceUsd: number; soldAt: string };

export type DayTotals = {
  changeUsd: number;
  /** Değişimin başlangıç değerine oranı (yalnızca kapsananlar). */
  changePct: number | null;
  /** Toplama giren ve girmeyen AÇIK pozisyon sayısı. */
  covered: number;
  excluded: number;
  /** Bu seansta satılıp toplama giren parti sayısı. */
  sold: number;
  /** Bu seansta satılan ama önceki kapanışı bilinmeyen semboller. */
  soldExcluded: string[];
  /** Toplam eksik: kapsanmayan pozisyon ya da satış var, ya da satış listesi okunamadı. */
  partial: boolean;
  /** Satış listesi okunabildi mi; `false` ise bugünkü satışlar bilinmiyor. */
  salesKnown: boolean;
};

const NO_MOVE: DayMove = { changeUsd: null, changePct: null };

/** Elde duran partinin bu seanstaki değişimi. */
export function dayMove(lot: DayLot, quote: DayQuote | null, sessionDate: string): DayMove {
  if (!quote?.proven) return NO_MOVE;
  if (lot.boughtAt >= sessionDate) {
    return {
      changeUsd: lot.quantity * (quote.price - lot.costUsd),
      changePct: lot.costUsd > 0 ? (quote.price / lot.costUsd - 1) * 100 : null,
    };
  }
  if (quote.change === null) return NO_MOVE;
  return { changeUsd: lot.quantity * quote.change, changePct: quote.changePct };
}

/**
 * Satılmış partinin bu seanstaki değişimi; satış bu seansın değilse null.
 * Aynı gün alınıp satılan partiye kotasyon gerekmez, iki ucu da kayıtlı.
 */
export function saleDayMove(sale: DaySale, quote: DayQuote | null, sessionDate: string): DayMove | null {
  if (sale.soldAt < sessionDate) return null;
  const from = sale.boughtAt >= sessionDate ? sale.costUsd : quote?.proven ? quote.prevClose : null;
  if (from === null) return NO_MOVE;
  return {
    changeUsd: sale.quantity * (sale.priceUsd - from),
    changePct: from > 0 ? (sale.priceUsd / from - 1) * 100 : null,
  };
}

/**
 * Günün bütün hesabı: açık partilerin tek tek değişimi ve portföyün toplamı.
 * `sales: null` satış listesi okunamadı demek; toplam o zaman kısmi (bugün
 * satış olup olmadığı bilinmiyor).
 */
export function portfolioDay({
  lots,
  sales,
  quotes,
  sessionDate,
}: {
  lots: readonly (DayLot & { id: string; symbol: string })[];
  sales: readonly DaySale[] | null;
  quotes: ReadonlyMap<string, DayQuote>;
  sessionDate: string;
}): { days: Map<string, DayMove>; day: DayTotals } {
  const days = new Map<string, DayMove>();
  const soldExcluded = new Set<string>();
  let changeUsd = 0;
  let base = 0;
  let covered = 0;
  let excluded = 0;
  let sold = 0;
  for (const lot of lots) {
    const quote = quotes.get(lot.symbol) ?? null;
    const move = dayMove(lot, quote, sessionDate);
    days.set(lot.id, move);
    if (move.changeUsd === null || !quote) {
      excluded += 1;
      continue;
    }
    covered += 1;
    changeUsd += move.changeUsd;
    base += lot.quantity * quote.price - move.changeUsd;
  }
  for (const sale of sales ?? []) {
    const move = saleDayMove(sale, quotes.get(sale.symbol) ?? null, sessionDate);
    if (!move) continue;
    if (move.changeUsd === null) {
      soldExcluded.add(sale.symbol);
      continue;
    }
    sold += 1;
    changeUsd += move.changeUsd;
    base += sale.quantity * sale.priceUsd - move.changeUsd;
  }
  return {
    days,
    day: {
      changeUsd,
      changePct: covered + sold > 0 && base > 0 ? (changeUsd / base) * 100 : null,
      covered,
      excluded,
      sold,
      soldExcluded: [...soldExcluded].sort(),
      partial: excluded > 0 || soldExcluded.size > 0 || sales === null,
      salesKnown: sales !== null,
    },
  };
}

/**
 * Sembol başına TEK yüzde: aynı hissenin eski ve bu seansta alınan partisi
 * artık farklı yüzde taşıyor (biri önceki kapanıştan, öteki maliyetinden),
 * ama ana sayfa kartı sembol başına bir satır basıyor ve yüzdeyi partilerin
 * birinden okuyor (lib/portfolio-panel.ts). Dolar değişimi parti başına
 * kalır, yüzde sembolün bütün partilerinden kurulur.
 */
export function symbolDays(
  lots: readonly { id: string; symbol: string; valueUsd: number | null }[],
  days: ReadonlyMap<string, DayMove>,
): Map<string, DayMove> {
  const sums = new Map<string, { change: number; base: number }>();
  for (const lot of lots) {
    const change = days.get(lot.id)?.changeUsd ?? null;
    if (change === null || lot.valueUsd === null) continue;
    const sum = sums.get(lot.symbol) ?? { change: 0, base: 0 };
    sum.change += change;
    sum.base += lot.valueUsd - change;
    sums.set(lot.symbol, sum);
  }
  return new Map(
    lots.map((lot) => {
      const changeUsd = days.get(lot.id)?.changeUsd ?? null;
      const sum = sums.get(lot.symbol);
      return [lot.id, changeUsd === null || !sum ? NO_MOVE : { changeUsd, changePct: sum.base > 0 ? (sum.change / sum.base) * 100 : null }];
    }),
  );
}
