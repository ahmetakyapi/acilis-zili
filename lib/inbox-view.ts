/**
 * BİLDİRİM SATIRININ OKUNUŞU (28 Kasım 2026, Görsel Tur 5) — saf, yeni
 * alan yok. Satır `notifications` tablosundaki dört sütundan (tür, başlık,
 * gövde, yol) okunur; yazma yolları (lib/alert-sweep.ts, app/api/cron/bilanco,
 * app/actions/moderation.ts) değişmez.
 *
 * Neden: liste her satırda kategoriyi ÜÇ kez yazıyordu (ikon, "Bilanço
 * Yarın" başlığı, "Bilanço · 19:20" künyesi) ve sembolün logosu yoktu.
 * Sembol zaten elde: alarmda yol (`/hisse/NVDA`), bilanço hatırlatmasında
 * gövdenin başı ya da iki noktadan sonraki liste. Satır artık logo +
 * sembol + kısa cümle; tür bir kez, sağdaki künyede.
 *
 * Gövdenin ikinci satırı alarm gerekçesidir (lib/alert-reason.ts →
 * `withReason`, "\n" ile eklenir); ayrı, sönük satıra iner.
 */

export type InboxKind = "alert" | "percent" | "earnings" | "post_approved" | "post_rejected";

/** Süzgeç grupları — iki alarm türü tek, iki yazı türü tek grup. */
export type InboxGroup = "alerts" | "earnings" | "posts";

export const INBOX_GROUPS: readonly InboxGroup[] = ["alerts", "earnings", "posts"];

export function groupOf(kind: string): InboxGroup {
  if (kind === "earnings") return "earnings";
  if (kind === "post_approved" || kind === "post_rejected") return "posts";
  return "alerts";
}

export type InboxReading = {
  /** Logosu basılacak sembol; yoksa türün ikonu. */
  symbol: string | null;
  /** Cümlenin başında kalın basılan sembol (gövde onunla başlıyorsa). */
  ticker: string | null;
  /** Satırın cümlesi — sembolden sonrası ya da gövdenin ilk satırı. */
  text: string;
  /** Sönük ikinci satır: alarm gerekçesi ya da yazı bildiriminin gövdesi. */
  detail: string | null;
  /** Çok sembollü bilanço hatırlatmasının sembolleri ("+2" ayrı). */
  symbols: string[];
  more: number;
  /** Satırın gideceği yol — tek sembollü bilanço hatırlatması şirketin bilanço sayfasına. */
  href: string;
};

const TICKER = "[A-Z][A-Z0-9.\\-]{0,9}";
const LEADING_TICKER = new RegExp(`^(${TICKER})\\s`);
/* "Takip ettiğin 8 şirket yarın bilanço açıklıyor: AMD, AMZN +2" — iki
   noktadan sonrası YALNIZ sembol listesiyse liste sayılır. */
const SYMBOL_LIST = new RegExp(`^(.*?):\\s*(${TICKER}(?:,\\s*${TICKER})*)(?:\\s*\\+(\\d+))?\\.?$`);

function symbolFromPath(path: string): string | null {
  const match = /^\/hisse\/([^/?#]+)/.exec(path);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]!).toUpperCase();
  } catch {
    return null;
  }
}

export function readInboxItem(item: { kind: string; title: string; body: string; url: string }): InboxReading {
  const lines = item.body.split("\n").map((line) => line.trim()).filter(Boolean);
  const first = lines[0] ?? "";
  const rest = lines.slice(1).join(" ") || null;
  const base: InboxReading = { symbol: null, ticker: null, text: first, detail: rest, symbols: [], more: 0, href: item.url };

  if (item.kind === "post_approved" || item.kind === "post_rejected") {
    /* Yazı bildiriminde başlık anlamlı ("Yazın Yayında"); gövde açıklama. */
    return { ...base, text: item.title, detail: item.body.replace(/\s+/g, " ").trim() || null };
  }

  if (item.kind === "earnings") {
    const list = SYMBOL_LIST.exec(first);
    if (list) {
      const symbols = list[2]!.split(",").map((symbol) => symbol.trim());
      return { ...base, text: list[1]!.trim(), symbols, more: list[3] ? Number(list[3]) : 0 };
    }
    const lead = LEADING_TICKER.exec(first);
    if (lead) {
      const symbol = lead[1]!;
      return { ...base, symbol, ticker: symbol, text: first.slice(symbol.length + 1), href: `/bilancolar/${encodeURIComponent(symbol)}` };
    }
    return base;
  }

  const symbol = symbolFromPath(item.url);
  if (symbol && first.startsWith(`${symbol} `)) {
    return { ...base, symbol, ticker: symbol, text: first.slice(symbol.length + 1) };
  }
  return { ...base, symbol };
}
