import { auth } from "@/auth";
import { getSymbolNames } from "@/lib/data";
import { shortCompanyName } from "@/lib/seo-titles";
import { AskStock } from "@/components/stock/AskStock";
import type { Dictionary, Locale } from "@/lib/i18n";
import { insightsConfigured } from "@/lib/stock-insights";
import { stockQuotaFor, stockSuggestions } from "@/lib/stock-question";
import { QUESTION_DAILY_LIMIT } from "@/lib/stock-question-core";
import type { Suggestion } from "@/lib/stock-question-suggest";

/**
 * "Bu Hisseye Sor" panelinin kabuğu (24 Ekim). Burada yalnız oturum ve
 * okurun bugün kalan hakkı okunur; soru istemciden gider
 * (components/stock/AskStock.tsx → app/api/ai/hisse-sor), sayfanın sunucu
 * çiziminde Claude çağrısı yok. Claude anahtarı yoksa panel hiç basılmaz.
 * Oturumsuz okura (botlar dahil) giriş çağrısı, örnek sorular ve yanıtın
 * yapısını anlatan önizleme (components/stock/AskStock.tsx).
 *
 * ÖNERİ SORULARI SUNUCUDA (11 Kasım): hisseye ve güne göre seçilir
 * (`stockSuggestions`, lib/stock-question.ts; kural
 * lib/stock-question-suggest.ts). Okunan veri sayfanın kendi panellerinin
 * de sorduğu önbellekli yükleyiciler; Claude çağrısı yine YOK. Okuma
 * düşerse liste boş kalır, kutu sözlükteki sabit örneklere döner.
 */
export async function AskStockPanel({ symbol, locale, t }: { symbol: string; locale: Locale; t: Dictionary }) {
  if (!insightsConfigured()) return null;
  const [session, suggestions, names] = await Promise.all([
    auth(),
    stockSuggestions(symbol, locale, t.askStock.suggest).catch((): Suggestion[] => []),
    /* Karşılamadaki ad ("Micron Hakkında…"); öneriler de aynı önbellekli okumayı yapıyor. */
    getSymbolNames([symbol]).catch(() => ({}) as Awaited<ReturnType<typeof getSymbolNames>>),
  ]);
  const userId = session?.user?.id ?? null;
  /* Sahipte kendi kotası ve danışman yolu (2 Aralık 2026, lib/stock-question.ts → "SAHİPTE BU HİSSEYE SOR"). */
  const quota = userId ? await stockQuotaFor(userId) : { remaining: 0, limit: QUESTION_DAILY_LIMIT, owner: false };
  return (
    <AskStock
      symbol={symbol}
      name={shortCompanyName(names[symbol]?.name) || symbol}
      locale={locale}
      labels={t.askStock}
      signedIn={userId !== null}
      remaining={quota.remaining}
      limit={quota.limit}
      owner={quota.owner}
      suggestions={suggestions}
      intro={t.stockHero.askIntro}
    />
  );
}

/* Panelin yuvası ve Suspense yedeği AskMovePanel.tsx'te (25 Ekim): soru
   kutusu artık "Bu Hafta Neden Hareket Etti" ile tek panelin kolonu. Eski
   yuva yedeği oturum çerezine göre iki boy ayırıyordu (284/345, telefonda
   453/624); kompakt kutuda iki hâlin farkı birkaç piksel, tek yedek yetiyor. */
