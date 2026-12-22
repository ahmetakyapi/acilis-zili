import "server-only";
import { unstable_cache } from "next/cache";
import { getAdmin } from "@/lib/admin";
import { advisorToolbox } from "@/lib/advisor-tools-data";
import { correctionMessage, selfCorrect } from "@/lib/ai-self-correct";
import { ownerClient } from "@/lib/claude-budget";
import type { Locale } from "@/lib/i18n/config";
import {
  AdvisorSchema,
  advisorInput,
  advisorPrice,
  checkAdvisor,
  monthlyMeasures,
  type AdvisorHorizon,
  type AdvisorText,
  type MonthlyMeasures,
} from "@/lib/portfolio-advisor-model";
import { getUserAnalysis } from "@/lib/portfolio-analysis";
import { noteInput } from "@/lib/portfolio-analysis-note";
import { getPortfolioScan } from "@/lib/portfolio-scan";
import { planLevels, type ScanRow } from "@/lib/portfolio-scan-model";
import { GROUNDING, NUMBERS, OWNER_VIEW, VOICE } from "@/lib/claude-prompt-rules";
import { callClaude, completedDailyBars, insightsConfigured, OWNER_CALL, ownerModel } from "@/lib/stock-insights";
import { logReason, userCacheTag, userLogId } from "@/lib/user-tag";

/**
 * PORTFÖY DANIŞMANI — sunucu (11 Kasım). Gerekçe ve hukuki çizgi
 * lib/portfolio-advisor-model.ts başında: YALNIZ site sahibi.
 *
 * Girdi iki hazır kaynaktan, yeni sağlayıcı isteği açmadan: günlük
 * taramanın pozisyon satırları (`getPortfolioScan` — aynı gün zaten
 * önbellekte) ve /portfoy/analiz'in bir yıllık risk ölçüleri
 * (`getUserAnalysis` + `noteInput`, ekranla aynı biçim). Aylıkta ek olarak
 * SPY'nin tamamlanmış barları (S&P 500 karşılaştırması).
 *
 * ÖNBELLEK: günlük — seans + pozisyon parmak izi (her gün bir kez); aylık —
 * takvim ayı + parmak izi (ayda bir kez, pozisyon değişince yeniden). İkisi
 * de sahibin bütçe kimliğiyle (`ownerClient`).
 *
 * 2 Aralık 2026 (sahibinin isteği: "danışmanı da iyileştir"): Claude Opus 5.5
 * ve yüksek çaba (lib/stock-insights.ts → `ownerModel`; not günde/ayda bir
 * yazılıp önbellekten okunduğu için gecikme önemsiz), eylem başına somut
 * seviye (yalnız `planLevels` listesinden — lib/portfolio-advisor-model.ts)
 * ve bir kez kendini düzeltme (lib/ai-self-correct.ts): sayı denetiminden
 * düşen not, düşen sayılar listelenerek aynı istekte bir kez yeniden yazılır.
 */

export type AdvisorReport = {
  horizon: AdvisorHorizon;
  text: AdvisorText;
  session: string;
  monthly: MonthlyMeasures | null;
  generatedAt: string;
};

const SYSTEM = {
  tr: `Açılış Zili'nin sahibi için KİŞİSEL PORTFÖY DANIŞMANISIN. Bu metni yalnız portföyün sahibi okuyor ve açıkça senden danışmanlık, net öneri istiyor: neyi azaltmalı, neyi eklemeli, nasıl çeşitlendirmeli, neye dikkat etmeli. Kararsız, kaçamak cümle kurma; gerekçeli ve net ol.

Ufuk girdide (horizon): "günlük" ise son seans ve önümüzdeki günler; "aylık (son 21 seans)" ise son 21 seansın değerlendirmesi, S&P 500 ile karşılaştırma, getiriye katkı yapan ve götüren pozisyonlar ve önümüzdeki ay için yeniden dengeleme.

Çıktı:
- headline: tek cümle, en çok 14 kelime, sonunda nokta yok — günün/ayın en önemli tavsiyesi.
- summary: 2-3 cümle, en çok 60 kelime.
- actions: öncelik sırasıyla 3-5 eylem; her biri SOMUT: hangi pozisyon, ne yapılacak, neden ve hangi seviyede. kind: trim (azalt / kâr al), add (ekle), diversify (çeşitlendir), hedge (riski sınırla), hold (koru), watch (izle). symbol: ilgili hisse (yoksa null; sembolsüz eylemi en çok bir kez kullan). title: kısa, Title Case, en çok 6 kelime. detail: 2-3 cümle; NEDEN (ölçüler, teknik görüş, ağırlık, maliyete göre durum, risk), NASIL (hedef ağırlık yalnız referenceWeights listesinden) ve NEREDE (seviye yalnız o pozisyonun allowedLevels listesinden, etiketi aynen: kâr almada son kapanışın üstündeki, zarar kesmede ve eklemede altındaki seviye). level: detail'de andığın seviyenin etiketi, o pozisyonun allowedLevels listesinden harfi harfine; seviye yoksa null.
- risks: en çok 3 risk (title kısa ve Title Case, detail 1-2 cümle).
- outlook: tek paragraf, en çok 45 kelime — önümüzdeki dönemde neyi izlemeli.
- followUps: sohbeti açan üç kısa soru (her biri en çok on iki kelime), birinci tekil şahısla, okurun bu notu okuyunca sana soracağı. Her biri TEK şey sorar ve üçü farklı açıdan gelir: bir öncelik sorusu, bir senaryo, bir risk ya da takvim sorusu. Notta zaten cevapladığın şeyi sorma. Senaryo sorusu sitenin hesaplayabildiği kalıpta olmalı: okurun kendi pozisyonlarından tek hisse ve net eylem ("…yarısını satsam yoğunlaşma nasıl değişir?", "…referenceWeights'teki bir ağırlığa indirsem ne olur?"); tutarsız ("biraz azaltsam") ya da iki hisseli senaryo yazma. Soruda girdide olmayan sayı olmaz.

Araçların (sunucuda çalışır; döndürdükleri sayılar da girdidir): teknik_analiz(symbol), grafik_ozeti(symbol), son_kapanis(symbols), bilanco_takvimi(symbols), portfoy_durumu(), butce_senaryosu(budget_usd, symbols, weights?), yogunlasma(changes). Önerdiğin eylemlerin hisseleri için grafik_ozeti ya da teknik_analiz çıktısına bak (trend, ortalamalara uzaklık, RSI, 52 haftalık konum, grafik destek/dirençleri); en çok altı çağrı. Eylemin "level" alanı YALNIZ allowedLevels'tan; araçların döndürdüğü seviyeleri detail'de kaynağıyla anabilirsin.

Kurallar:
- ${GROUNDING.tr}
- ${NUMBERS.tr} Hedef ağırlık yalnız referenceWeights'ten; fiyat ve seviye yalnız lastClose, averageCost ve allowedLevels'tan.
- Risk ölçüleri "bugünkü ağırlıklarla geçen yıl"; gerçek geçmiş getirin gibi anlatma.
- ${OWNER_VIEW.tr}
- ${VOICE.tr} "Sen" diye hitap et. Madde işareti yok.`,
  en: `You are the PERSONAL PORTFOLIO ADVISOR for the owner of Açılış Zili. Only the portfolio's owner reads this and explicitly asks you for advice and clear recommendations: what to trim, what to add, how to diversify, what to watch. No hedging boilerplate; be clear and give reasons.

The horizon is in the input: "daily" covers the last session and the days ahead; "monthly (last 21 sessions)" reviews the last 21 sessions versus the S&P 500, the contributors and detractors, and rebalancing for the month ahead.

Output:
- headline: one sentence, at most 14 words, no trailing period: the most important recommendation.
- summary: 2-3 sentences, at most 60 words.
- actions: 3-5 actions in priority order, each CONCRETE: which position, what to do, why and at which level. kind: trim, add, diversify, hedge, hold, watch. symbol: the stock (null if none; use a symbol-less action at most once). title: short, Title Case, at most 6 words. detail: 2-3 sentences: WHY (measures, technical view, weight, position vs cost, risk), HOW (target weights only from referenceWeights) and WHERE (a level only from that position's allowedLevels, label copied exactly: above the last close for taking profit, below it for a stop or an add). level: the label of the level named in detail, copied exactly from that position's allowedLevels; null if none.
- risks: at most 3 (short Title Case title, 1-2 sentence detail).
- outlook: one paragraph, at most 45 words: what to watch next.
- followUps: three short questions (at most twelve words each) that open the conversation, in the first person: what the reader would ask you after reading this note. Each asks ONE thing and the three come from different angles: one on priority, one scenario, one on risk or the calendar. Do not ask what the note already answered. A scenario question must be in a form the site can compute: one stock from the reader's own positions and a clear action ("What if I sell half of …?", "What if I bring … to a weight from referenceWeights?"); never a vague ("trim a bit") or two-stock scenario. No number in a question that is not in the input.

Your tools (run on the server; their numbers are input too): teknik_analiz(symbol), grafik_ozeti(symbol), son_kapanis(symbols), bilanco_takvimi(symbols), portfoy_durumu(), butce_senaryosu(budget_usd, symbols, weights?), yogunlasma(changes). For the stocks in your actions, look at grafik_ozeti or teknik_analiz (trend, distance to averages, RSI, 52-week position, chart supports/resistances); at most six calls. An action's "level" ONLY from allowedLevels; levels returned by tools may be named in detail with their source.

Rules:
- ${GROUNDING.en}
- ${NUMBERS.en} Target weights only from referenceWeights; prices and levels only from lastClose, averageCost and allowedLevels.
- Risk measures apply today's weights to the past year; do not present them as actual past returns.
- ${OWNER_VIEW.en}
- ${VOICE.en} Address the reader as "you". No bullets.`,
} as const;

const failures = new Map<string, number>();
const FAILURE_TTL = 20 * 60_000;

function dayLabel(date: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}

async function write(horizon: AdvisorHorizon, rows: ScanRow[], risk: unknown, session: string, locale: Locale, client: string): Promise<AdvisorReport> {
  let monthly: MonthlyMeasures | null = null;
  if (horizon === "monthly") {
    const spy = await completedDailyBars("SPY").catch(() => null);
    monthly = monthlyMeasures(rows, (spy ?? []).map((b) => b.close));
  }
  const input = advisorInput(horizon, rows, risk, monthly, locale, dayLabel(session, locale));
  const price = advisorPrice(locale);
  const levels = new Map(rows.map((r) => [r.symbol, planLevels(r, price)]));
  const symbols = rows.map((r) => r.symbol);
  /* Araçlar (lib/advisor-tools.ts): not yazılırken model pozisyonların
     grafik özetine ve teknik analizine bakabilir. Araç çıktıları sayı
     denetiminin izinli metnine eklenir; süre bütçesi vekilin 180 sn sınırına
     göre (deploy/Caddyfile): araç turları ilk 80 sn, düzeltme araçsız. */
  const startedAt = Date.now();
  const toolbox = advisorToolbox({ rows, locale });
  const tools = {
    definitions: toolbox.definitions,
    dispatch: toolbox.dispatch,
    deadline: startedAt + 80_000,
    limitMessage: locale === "en" ? "tool limit reached; write the note now with the data you already have" : "araç sınırı doldu; notu elindeki veriyle şimdi yaz",
  };
  const options = { model: ownerModel(), effort: "high" as const, ...OWNER_CALL, tools };
  const allowed = () => (toolbox.outputs.length ? `${input}\n${toolbox.outputs.join("\n")}` : input);
  const result = await selfCorrect({
    first: () => callClaude(SYSTEM[locale], AdvisorSchema, input, client, options),
    retry: async (previous, missing) =>
      Date.now() - startedAt > 90_000
        ? null
        : callClaude(SYSTEM[locale], AdvisorSchema, input, client, {
            ...options,
            tools: { ...tools, deadline: Date.now() },
            retry: { previous: JSON.stringify(previous), correction: correctionMessage(missing, locale) },
          }),
    judge: (out) => {
      const checked = checkAdvisor(out, allowed(), symbols, locale, levels);
      return checked.ok ? { ok: true, value: checked.text } : { ok: false, reason: checked.reason, missing: checked.missing, retryable: checked.missing.length > 0 };
    },
  });
  if (!result.ok) throw new Error(result.reason === "no-output" ? "no-output" : `${result.reason} (${result.attempts} deneme)`);
  return { horizon, text: result.value, session, monthly, generatedAt: new Date().toISOString() };
}

/** Yalnız site sahibinin oturumunda dolu; başka her okurda `null`. */
export async function getAdvisorReport(userId: string, horizon: AdvisorHorizon, locale: Locale): Promise<AdvisorReport | null> {
  if (!insightsConfigured()) return null;
  if ((await getAdmin())?.userId !== userId) return null;
  const [scan, loaded] = await Promise.all([getPortfolioScan(userId, locale), getUserAnalysis(userId)]);
  if (!scan || scan.rows.length === 0) return null;
  const analysis = loaded.ok ? loaded.analysis : null;
  const riskJson = analysis ? noteInput(analysis, locale) : null;
  const risk = riskJson ? JSON.parse(riskJson) : null;
  const fingerprint = analysis?.fingerprint ?? scan.rows.map((r) => `${r.symbol}:${r.weight.toFixed(1)}`).join("|");
  const period = horizon === "daily" ? scan.session : scan.session.slice(0, 7);
  const failKey = `${userId}:${horizon}:${locale}:${period}`;
  const failed = failures.get(failKey);
  if (failed && Date.now() - failed < FAILURE_TTL) return null;
  try {
    return await unstable_cache(
      () => write(horizon, scan.rows, risk, scan.session, locale, ownerClient(userId)),
      /* v2 (11 Kasım): takip soruları; sahibin bütçe kimliği. */
      /* v3 (14 Kasım): istem ortak kurallara geçti; takip soruları hesaplanabilir kalıpta. */
      /* v4 (2 Aralık 2026): Opus 5.5, eylem başına seviye (`level`, girdide allowedLevels), kendini düzeltme; dönen şekil değişti. */
      /* v5 (2 Aralık 2026, aynı gün): araçlar (grafik özeti, teknik analiz…); istem değişti. */
      /* v6 (2 Aralık 2026, üçüncü tur): araç çıktısındaki günler okurun dilinde (lib/advisor-tools.ts → `dayText`; ISO yazmasın). */
      /* v7 (22 Aralık): model sürümü değişti (lib/claude-models.ts). */
      ["portfolio-advisor-v7", horizon, userId, period, fingerprint, locale],
      { revalidate: horizon === "daily" ? 24 * 3600 : 31 * 24 * 3600, tags: ["portfolio-advisor", userCacheTag(userId)] },
    )();
  } catch (error) {
    failures.set(failKey, Date.now());
    console.error(`[portföy danışmanı] ${horizon} ${userLogId(userId)}: ${logReason(error)}`);
    return null;
  }
}
