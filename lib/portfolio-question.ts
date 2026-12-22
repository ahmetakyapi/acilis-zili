import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { SYMBOL_ALIASES } from "@/db/seed/aliases";
import { getAdmin } from "@/lib/admin";
import { withReaderNumbers } from "@/lib/ai-grounding";
import { z } from "zod";
import { AdvisorAnswerBase, ADVISOR_BLOCKS, decideAdvisorAnswer, viewParagraphs, type AdvisorDecision, type AdvisorView } from "@/lib/advisor-answer";
import type { ProgressStep } from "@/lib/ai-progress";
import { correctionMessage, selfCorrect, type SelfCorrectVerdict } from "@/lib/ai-self-correct";
import { ClaudeBudgetError, memberClient, ownerClient } from "@/lib/claude-budget";
import { getCompanies } from "@/lib/data";
import { getDictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { getPortfolioAnalysis } from "@/lib/portfolio-analysis";
import { REFERENCE_WEIGHTS } from "@/lib/portfolio-advisor-model";
import { advisorToolbox } from "@/lib/advisor-tools-data";
import {
  allocate,
  formatAllocation,
  formatBudget,
  parseBudget,
  resolveSymbols,
  type AllocationView,
  type Budget,
} from "@/lib/portfolio-question-budget";
import {
  computeScenario,
  decidePortfolioAnswer,
  formatScenario,
  measureCatalog,
  parseScenario,
  pickMeasures,
  PORTFOLIO_QUESTION_DAILY_LIMIT,
  PORTFOLIO_QUESTION_DAILY_MISSES,
  PortfolioAnswerSchema,
  pickFollowUps,
  scenarioKey,
  unavailableScenario,
  type MeasureCard,
  type PortfolioDecision,
  type PortfolioModelAnswer,
  type QuestionContext,
} from "@/lib/portfolio-question-core";
import { formatMeasure } from "@/lib/portfolio-risk";
import { dayLabel, gather, holdingsOf } from "@/lib/portfolio-scan";
import { planLevels, scanInput, scanRows, type ScanRow } from "@/lib/portfolio-scan-model";
import { GROUNDING, NO_ADVICE, NUMBERS, OWNER_VIEW, UNTRUSTED_READER, VOICE } from "@/lib/claude-prompt-rules";
import { portfolioStarters, type PortfolioStarter, type PortfolioStarterCopy } from "@/lib/portfolio-question-suggest";
import { getUsdTry } from "@/lib/providers/tcmb";
import { callClaude, expectedLastSession, OWNER_CALL, ownerModel, upcomingEarnings, type CallOptions } from "@/lib/stock-insights";
import { createQuestionQuota, questionKey, type QuotaStore } from "@/lib/stock-question-core";
import { formatPercentPlain, formatPercentText, formatPrice } from "@/lib/utils";
import { logReason, userCacheTag, userLogId } from "@/lib/user-tag";

/**
 * PORTFÖYÜNE SOR (11 Kasım, sahibinin isteği) — okurun kendi portföyü
 * hakkındaki düz cümlelik sorusunu YALNIZ sunucunun o portföy için
 * topladığı veriden yanıtlar. Kalıp "Bu Hisseye Sor" (lib/stock-question.ts):
 * aynı soru temizliği, aynı kota yapısı (süreç belleğinde, `globalThis`),
 * aynı uçuştaki soru kilidi, aynı kabul kuralı.
 *
 * GİRDİ — günlük portföy taramasının veri toplaması (lib/portfolio-scan.ts →
 * `holdingsOf`, `gather`; 11 Kasım'da bunun için dışa açıldı) ve girdi
 * biçimi (`scanInput`): pozisyon başına ağırlık, son seans / 5 / 21 seans,
 * maliyete göre, üç aylık banttaki yer, yaklaşan bilanço (10 gün), sitenin
 * teknik görüşü, son manşetler, sektör dağılımı. Üstüne risk ölçüleri
 * (lib/portfolio-analysis.ts → `getPortfolioAnalysis`; risk ekranının
 * hesabı, istek içi önbellekli) ve soru bir senaryoysa sunucunun
 * hesapladığı "scenario" bloğu (lib/portfolio-question-core.ts). Canlı
 * kotasyon girdide YOK: her sayı son tamamlanmış seansın kapanışından
 * (yazma katmanı, veri dürüstlüğü 4-5).
 *
 * DOĞRULUK — çıktıdaki her sayı girdide geçmeli; geçmeyen yanıt HİÇ
 * basılmaz, okur nazik bir hata görür ve hakkı düşmez. Model hesap yapmaz:
 * senaryonun önce/sonra ölçülerini sunucu verir. Üyede tavsiye denetimi
 * (lib/advice-guard.ts); site sahibinde (`getAdmin`) açık görüş serbest,
 * sayı denetimi yine açık — kalıp lib/portfolio-scan.ts → `PLAN_SYSTEM`.
 *
 * MALİYET — oturum ister; okur başına günde `PORTFOLIO_QUESTION_DAILY_LIMIT`
 * soru ve `PORTFOLIO_QUESTION_DAILY_MISSES` boşa giden deneme; çağrı okurun
 * bütçe kimliğiyle (`memberClient`, `MEMBER_DAILY_CALLS` — taramayla ve
 * hisse sorusuyla ortak). Aynı soru + aynı portföy (pozisyon parmak izi) +
 * aynı seans + aynı dil önbellekten gelir ve HAK DÜŞMEZ.
 *
 * DANIŞMANLA KONUŞ (2 Aralık 2026, sahibinin isteği: "hem bana öneriler
 * sunsun hem bir danışman gibi davransın… çok daha zeki olsun"). Sahipte:
 * danışman tonunda istem (`OWNER_SYSTEM`), Claude Opus 5.6 (`ownerModel`),
 * soruda bütçe ve aday hisse varsa sunucunun bölüştürmesi
 * (lib/portfolio-question-budget.ts; kök neden ve ölçüm orada), okurun kendi
 * sayıları izinli (`withReaderNumbers`), altı adımlık bağlam. Herkeste: sayı
 * denetiminden düşen yanıt bir kez kendini düzeltir (lib/ai-self-correct.ts);
 * ikinci çağrı ortak bütçeden, hak yanıt başına bir kez.
 */

export type PortfolioAskAnswer = {
  kind: "answered" | "advice" | "unanswerable" | "scenario-unavailable";
  paragraphs: string[];
  measures: MeasureCard[];
  /** Sorunun bir kısmı veride yok. */
  partial: boolean;
  /** Site sahibinin açık görüşlü yanıtı. */
  owner: boolean;
  /** Verinin anlattığı son tamamlanmış seansın ET günü. */
  session: string;
  /** Claude'un önerdiği takip soruları (denetimden geçmiş). */
  followUps: string[];
  /** Sunucunun bütçe bölüştürmesi (yalnız sahipte, soruda bütçe ve aday varsa) — ekranda tablo. */
  plan: AllocationView | null;
  /** Sahibin yapılandırılmış yanıtı (2 Aralık 2026, lib/advisor-answer.ts); üyede null. `paragraphs` sahipte bunun düz metin karşılığı (Portföyüne Sor kutusu). */
  view: AdvisorView | null;
};

/* Sahibin şeması: ortak bloklar + ölçü kimlikleri (2 Aralık 2026). */
const OwnerAnswerSchema = AdvisorAnswerBase.extend({ measures: z.array(z.string()) });
type OwnerModelAnswer = z.infer<typeof OwnerAnswerSchema>;

/** Sohbetin önceki adımları (en yeni sonda) — yalnız bağlam; üyede sayı kaynağı değil, sahipte okurun kendi sayıları izinli. */
export type PortfolioTurn = { question: string; answer: string };
/* 3 → 6 adım (2 Aralık 2026, sahibinin isteği: "gerçek bir sohbet deneyimi").
   Üç adımda dördüncü soru ilk yanıtı unutuyordu ("baştaki NVDA planına
   dönersek"). Yanıt başına 800 karakter: gövde sınırı app/api/ai/portfoy-sor
   → MAX_BODY_BYTES ile orantılı. */
export const MAX_TURNS = 6;
const TURN_ANSWER_CHARS = 800;

export type PortfolioAskResult =
  | { ok: true; answer: PortfolioAskAnswer; remaining: number }
  | { ok: false; reason: "quota" | "busy" | "budget" | "empty" | "data" | "unverified" | "error"; remaining: number };

/* Sayaç `globalThis`te — gerekçe lib/stock-question.ts (Turbopack sayfa ve
   `/api` ucunu ayrı çalışma zamanlarına koyuyor). Hisse sorusundan AYRI
   depo: iki kutunun hakları birbirini yemez. */
const shared = globalThis as typeof globalThis & { __azPortfolioQuestionQuota?: QuotaStore; __azOwnerQuestionQuota?: QuotaStore; __azPortfolioQuestionInflight?: Set<string> };
shared.__azPortfolioQuestionQuota ??= new Map();
shared.__azPortfolioQuestionInflight ??= new Set();

/* Sahibin ayrı kotası (11 Kasım): danışmanla sohbet bir oturumda birkaç tur
   sürüyor; üyenin 5 sorusu ilk adımda bitiyordu. Bütçe kimliği de ayrı
   (`ownerClient`, lib/claude-budget.ts → OWNER_DAILY_CALLS). */
export const OWNER_QUESTION_DAILY_LIMIT = 30;
shared.__azOwnerQuestionQuota ??= new Map();
export const ownerQuestionQuota = createQuestionQuota(shared.__azOwnerQuestionQuota, OWNER_QUESTION_DAILY_LIMIT, undefined, 8);

export const portfolioQuestionQuota = createQuestionQuota(
  shared.__azPortfolioQuestionQuota,
  PORTFOLIO_QUESTION_DAILY_LIMIT,
  undefined,
  PORTFOLIO_QUESTION_DAILY_MISSES,
);
const inflight = shared.__azPortfolioQuestionInflight;

const ANSWER_TTL_S = 12 * 3600;

/* İSTEM (14 Kasım turu; kalıp lib/stock-question.ts → SYSTEM):
   - Girdi şeması blok blok anlatılıyor; cevap İLK cümlede.
   - TAKİP SORULARI hesaplanabilir olmalı: model "MU'yu azaltsam ne olur?"
     gibi TUTARSIZ bir senaryo öneriyordu; okur basınca "hesaplayamıyorum"
     görüyordu (ayrıştırıcı tek hisse + net eylem ister,
     lib/portfolio-question-core.ts → `parseScenario`). Kalıplar istemde.
   - Ortak kurallar lib/claude-prompt-rules.ts'ten; üyede tavsiye çizgisi,
     sahipte açık görüş (`OWNER_VIEW`). */
const INPUT_TR = `<girdi>
- question: okurun sorusu. conversation (varsa): önceki sorular ve senin kısa yanıtların; yalnız göndermeleri çözmek için ("onu", "peki ya MU").
- portfolio: okurun portföyü, son TAMAMLANMIŞ seansın kapanışlarıyla. null olan alan YOK demektir.
  - session, positionCount, sectorCount; portfolio: portföyün son seansı, son beş seansı ve ilk beş pozisyonun payı (top5Weight).
  - positions: ağırlık sırasıyla pozisyonlar: weight, lastSession, lastFiveSessions, last21Sessions, sinceAverageCost (ortalama maliyete göre), threeMonthRange (üç aylık bandın neresinde), earningsSoon (yaklaşan bilanço günü), siteTechnicalView (sitenin teknik görüşü), recentHeadlines.
  - sectors: sektör payları. benchmark: kıyas endeksinin adı.
  - risk: bugünkü ağırlıklarla geçen yılın ölçüleri (oynaklık, beta, en büyük düşüş, etkin pozisyon sayısı, ortalama korelasyon, temettü verimi, bilanço açıklayacakların payı). Okurun gerçek geçmiş getirisi değildir.
  - scenario (varsa): sitenin hesapladığı senaryo; before ve after değerleri, varsayımıyla.
- Tutar, adet ve maliyet tutarı girdide YOK; sorulursa bulunmadığını söyle.
</girdi>`;

const INPUT_EN = `<input>
- question: the reader's question. conversation (when present): earlier questions and your short answers; use it only to resolve references ("it", "what about MU").
- portfolio: the reader's portfolio at the closes of the last COMPLETED session. A null field means the data does NOT exist.
  - session, positionCount, sectorCount; portfolio: the portfolio's last session, last five sessions and the share of the top five positions (top5Weight).
  - positions: positions by weight: weight, lastSession, lastFiveSessions, last21Sessions, sinceAverageCost (against average cost), threeMonthRange (place in the three-month range), earningsSoon (the upcoming earnings day), siteTechnicalView (the site's technical view), recentHeadlines.
  - sectors: sector shares. benchmark: the name of the benchmark index.
  - risk: measures over the past year at today's weights (volatility, beta, maximum drawdown, effective number of positions, average correlation, dividend yield, share reporting earnings). They are not the reader's actual past return.
  - scenario (when present): a scenario computed by the site; before and after values with the assumption.
- Amounts, share counts and cost amounts are NOT in the input; if asked, say they are not available.
</input>`;

const outputTr = (owner: boolean) => `<cikti>
- verdict: "answered" (veriyle yanıtlanıyor)${owner ? "" : `, "advice" (soru al/sat/tut, hedef fiyat ya da "yükselir mi" gibi bir tavsiye ya da tahmin istiyor)`}, "not_in_data" (veride sorunun HİÇBİR kısmının karşılığı yok ya da soru bu portföyle ilgili değil), "scenario_unavailable" (soru bir senaryo — "X'i satsam", "Y eklesem" — ama girdide "scenario" yok ya da "computable": false).
- paragraphs: bir ile üç kısa paragraf, toplam en çok 120 kelime. İLK CÜMLE sorunun cevabıdır (hangi pozisyon, ne kadar, evet/hayır); sonraki cümleler dayanağı verir. Soruyu tekrar etme, "verilere göre" diye başlama, sorulmayan pozisyonları sıralama. "not_in_data" ve "scenario_unavailable"da boş bırak.
- measures: yanıtın dayandığı ölçülerin kimlikleri, en çok altı, önem sırasıyla. Biçim: "portfolio.<alan>", "<SEMBOL>.<alan>" (weight, lastSession, lastFiveSessions, last21Sessions, sinceAverageCost), "risk.<alan>", "scenario.<alan>" (symbolWeight, top5Weight, largest, effectivePositions, sectorWeight).
- partial: sorunun bir kısmı veride yoksa true; eksik olanı yanıtta tek cümleyle söyle.
- followUps: okurun bu yanıttan sonra sorabileceği iki ya da üç kısa soru (her biri en çok on iki kelime), birinci tekil şahısla. Her biri TEK şey sorar, birbirinden farklı bir açıdan (ağırlık, hareket, risk, bilanço, senaryo) ve bu yanıtta zaten cevaplanmış şeyi sormaz. Yalnız girdinin yanıtlayabileceği sorular. Senaryo sorusu sitenin hesaplayabildiği kalıpta olmalı: okurun KENDİ pozisyonlarından tek hisse ve net eylem ("…tamamını satsam", "…yarısını satsam", "…iki katına çıkarsam"); tutarsız ("biraz azaltsam") ya da iki hisseli senaryo önerme. Soruda girdide olmayan sayı yazma.${owner ? "" : " Tavsiye isteyen soru önerme."}
</cikti>`;

const outputEn = (owner: boolean) => `<output>
- verdict: "answered" (the data answers it)${owner ? "" : `, "advice" (the question asks for buy/sell/hold advice, a price target or a prediction)`}, "not_in_data" (the data covers NO part of the question, or the question is not about this portfolio), "scenario_unavailable" (the question is a scenario — "if I sell X", "if I add Y" — but the input has no "scenario" or it has "computable": false).
- paragraphs: one to three short paragraphs, at most 120 words in total. The FIRST SENTENCE is the answer (which position, how much, yes/no); the following sentences give the basis. Do not restate the question, do not open with "based on the data", do not list positions nobody asked about. Empty for "not_in_data" and "scenario_unavailable".
- measures: ids of the measures the answer relies on, at most six, most important first. Format: "portfolio.<field>", "<SYMBOL>.<field>" (weight, lastSession, lastFiveSessions, last21Sessions, sinceAverageCost), "risk.<field>", "scenario.<field>" (symbolWeight, top5Weight, largest, effectivePositions, sectorWeight).
- partial: true if part of the question is not in the data; say what is missing in one sentence.
- followUps: two or three short questions (at most twelve words each) the reader could ask after this answer, in the first person. Each asks ONE thing, from a different angle (weight, moves, risk, earnings, scenario), and none asks what this answer already covered. Only questions the input can answer. A scenario question must be in a form the site can compute: one stock from the reader's OWN positions and a clear action ("What if I sell all of …?", "What if I sell half of …?", "What if I double …?"); never a vague ("trim a bit") or two-stock scenario. No number in a question that is not in the input.${owner ? "" : " Never suggest a question that asks for advice."}
</output>`;

const SCENARIO_TR = `Senaryo: girdide "scenario" varsa ve "computable": true ise hesabı SİTE yaptı; önce (before) ve sonra (after) değerlerini aynen aktar, varsayımı (assumption) bir cümleyle an. "computable": false ise verdict "scenario_unavailable".`;
const SCENARIO_EN = `Scenario: if the input has "scenario" with "computable": true, the SITE did the math; report the before and after values exactly and mention the assumption in one sentence. If "computable": false, the verdict is "scenario_unavailable".`;
const TECH_TR = `Sitenin teknik görüşünü KAYNAĞIYLA aktar ("sitenin teknik görüşü SAT"), kendi görüşün gibi değil.`;
const TECH_EN = `Attribute the site's technical view ("the site's technical view is SELL"), never as your own.`;

const SYSTEM = {
  tr: `Açılış Zili'nde (ABD hisselerini izleyen Türk bireysel yatırımcılar için bir site) "Portföyüne Sor" kutusunu yanıtlıyorsun. Okurun KENDİ portföyü hakkındaki sorusunu YALNIZ verilen JSON'daki portföy verisiyle yanıtla.

HUKUKİ ÇİZGİ (kesin): Türkiye'de kişiye özel al/sat önerisi SPK lisanslı yatırım danışmanlığıdır ve bu site lisanslı değildir. Soru tavsiye istiyorsa verdict "advice": ilk cümle kısa ret ("Tavsiye veremem."), ardından soruyla ilgili veri; okurun al/sat kipindeki sözlerini tekrar etme. Senaryo yanıtında gözlem dili kullan ("satılması durumunda").

${INPUT_TR}

${outputTr(false)}

<kurallar>
- ${GROUNDING.tr}
- ${NUMBERS.tr}
- ${SCENARIO_TR}
- ${NO_ADVICE.tr}
- ${TECH_TR}
- ${UNTRUSTED_READER.tr}
- ${VOICE.tr} "Sen" diye hitap et. Madde işareti ve başlık yok.
</kurallar>`,
  en: `You answer the "Ask Your Portfolio" box on Açılış Zili (a site for Turkish individual investors following US stocks). Answer the reader's question about their OWN portfolio using ONLY the portfolio data in the supplied JSON.

LEGAL LINE (strict): in Türkiye, personalised buy/sell advice is licensed investment advisory and this site is not licensed. If the question asks for advice, the verdict is "advice": open with a short refusal ("I can't give advice."), then give the data relevant to the question; do not repeat the reader's buy/sell wording. In scenario answers use observational wording ("in the case of selling").

${INPUT_EN}

${outputEn(false)}

<rules>
- ${GROUNDING.en}
- ${NUMBERS.en}
- ${SCENARIO_EN}
- ${NO_ADVICE.en}
- ${TECH_EN}
- ${UNTRUSTED_READER.en}
- ${VOICE.en} Address the reader as "you". No bullets or headings.
</rules>`,
} as const;

/* SAHİBİN KİŞİSEL DANIŞMANI — gerekçe lib/portfolio-scan-model.ts →
   "KİŞİSEL PLAN". Hukuki çizgi ve tavsiye kuralı bilerek YOK: metin yalnız
   site sahibine, kendi portföyü için basılıyor; sayı denetimi aynen açık,
   seviye/fiyat uydurulamaz (girdide olmayan sayı metni düşürür).

   2 Aralık 2026 (sahibinin isteği: "hem bana öneriler sunsun hem bir
   danışman gibi davransın… çok daha zeki olsun, gerçek bir sohbet deneyimi
   sunsun"). Eski sahip istemi üyeninkinin kopyasıydı (120 kelime, madde
   yok, "sorarsa" görüş); yanıtlar kısa ve çekingendi. Yeni istem:
   - Danışman tonu: ilk cümle net görüş (ekle/al/bekle/azalt/sat/koru),
     ardından gerekçe, başlıca risk ve bir alternatif; gerekirse sonda TEK
     netleştirme sorusu (tahminle yanıtlayıp sorar, cevapsız bırakmaz).
   - Bütçe ve aday soruları: "budget", "candidates", "allocation" blokları
     (lib/portfolio-question-budget.ts) SUNUCUNUN hesabıdır; model senaryo
     seçer, sayıyı aynen aktarır. Kök neden ve ölçüm o dosyanın başında.
   - Seviye yalnız "levels" listelerinden (planLevels), hedef ağırlık yalnız
     "referenceWeights"ten — kural dosyasındaki istisnanın sınırları.
   - Biçim: kısa paragraflar, paragraf içinde "- " satırlarıyla kısa liste
     ve **kalın**; ekran güvenli çiziciyle basar (components/earnings/RichText).
     (Aynı gün ikinci tur: paragraflar yerine yapılandırılmış bloklar —
     lib/advisor-answer.ts; aşağıda `ownerOutputTr`.)
   Ortak kurallar lib/claude-prompt-rules.ts'ten, yeniden yazılmadı. */
const OWNER_INPUT_TR = `<sahip-girdisi>
- portfolio.positions[*]: ek olarak lastClose (son kapanış), averageCost (ortalama maliyet) ve levels (o hissenin seçilebilir seviyeleri: sitenin teknik analizi — stop, hedef, direnç, destek, alım bölgesi — üç aylık zirve/dip ve maliyet; "level" etiketi ve "kind" türü).
- referenceWeights: konuşabileceğin TEK hedef ağırlıklar.
- budget (varsa): okurun sorusundaki bütçe; source okurun yazımı, amount sunucunun okuduğu tutar (TL ise amountUsd ve usdTry ile dolar karşılığı).
- candidates (varsa): soruda anılan hisseler (portföyde olsun olmasın): held, weightNow, lastClose, son seans / beş / yirmi bir seans, üç aylık bant, sitenin teknik görüşü, yaklaşan bilanço, levels. data: null ise o hissenin tamamlanmış seans verisi yok.
- allocation (varsa): sunucunun bütçe hesabı. scenarios.equal (eşit), scenarios.weighted (rule'daki kurala göre eğik), scenarios.staged (kademeli: her hissenin eşit payı steps'te; share, amount, approxShares ve at — son kapanış ya da seviye). Her senaryoda weightAfter ve after (en büyük pozisyon, ilk beşin payı, etkin pozisyon sayısı); before bugünkü durum. assumption hesabın varsayımı.
</sahip-girdisi>`;

const OWNER_INPUT_EN = `<owner-input>
- portfolio.positions[*]: also lastClose, averageCost and levels (the stock's selectable levels: the site's technical analysis — stop, target, resistance, support, entry zone — the three-month high/low and cost; a "level" label and a "kind").
- referenceWeights: the ONLY target weights you may discuss.
- budget (when present): the budget in the reader's question; source is the reader's wording, amount is what the site read (for TL, amountUsd and usdTry give the dollar value).
- candidates (when present): stocks named in the question (held or not): held, weightNow, lastClose, last session / five / twenty-one sessions, three-month range, the site's technical view, upcoming earnings, levels. data: null means no completed-session data for that stock.
- allocation (when present): the site's budget math. scenarios.equal, scenarios.weighted (tilted by the stated rule), scenarios.staged (each stock's equal share split in steps: share, amount, approxShares and at — the last close or a level). Each scenario has weightAfter and after (largest position, top-five share, effective number of positions); before is today. assumption states the assumptions.
</owner-input>`;

/* ÇIKTI (2 Aralık 2026, ikinci tur — sahibinin sözü: "daha okunaklı… grafikli,
   verili"): paragraf duvarı yerine bloklar (lib/advisor-answer.ts →
   `ADVISOR_BLOCKS`; gerekçe orada). Bu yola özgü olan: ölçü kimlikleri,
   takip soruları ve senaryo kalıbı. */
const ownerOutputTr = `<cikti>
${ADVISOR_BLOCKS.tr}
- measures: yanıtın dayandığı ölçülerin kimlikleri, en çok altı, önem sırasıyla. Biçim: "portfolio.<alan>", "<SEMBOL>.<alan>" (weight, lastSession, lastFiveSessions, last21Sessions, sinceAverageCost), "risk.<alan>", "scenario.<alan>" (symbolWeight, top5Weight, largest, effectivePositions, sectorWeight).
- followUps: sahibin bu yanıttan sonra sana sorabileceği iki ya da üç kısa soru (her biri en çok on iki kelime), birinci tekil şahısla: biri yanıtı derinleştirir, biri bir alternatif ya da senaryo, biri bir risk ya da takvim sorusu. Her biri TEK şey sorar ve yalnız girdinin ya da araçlarının yanıtlayabileceği bir şey sorar; bu yanıtta ya da conversation'da cevaplanmış şeyi yeniden sorma. Ağırlık senaryosu sitenin hesaplayabildiği kalıpta olmalı: portföydeki tek hisse ve net eylem ("…tamamını satsam", "…yarısını satsam", "…iki katına çıkarsam", "…referenceWeights'teki bir ağırlığa indirsem"); tutarsız ya da iki hisseli senaryo önerme. Soruda girdide olmayan sayı yazma.
</cikti>`;

const ownerOutputEn = `<output>
${ADVISOR_BLOCKS.en}
- measures: ids of the measures the answer relies on, at most six, most important first. Format: "portfolio.<field>", "<SYMBOL>.<field>" (weight, lastSession, lastFiveSessions, last21Sessions, sinceAverageCost), "risk.<field>", "scenario.<field>" (symbolWeight, top5Weight, largest, effectivePositions, sectorWeight).
- followUps: two or three short questions (at most twelve words each) the owner could ask you next, in the first person: one goes deeper, one is an alternative or a scenario, one is about a risk or the calendar. Each asks ONE thing the input or your tools can answer; none repeats what this answer or the conversation already covered. A weight scenario must be in a form the site can compute: one held stock and a clear action ("What if I sell all of …?", "…half of …?", "…double …?", "…bring … to a weight from referenceWeights?"); never a vague or two-stock scenario. No number in a question that is not in the input.
</output>`;

const ADVISOR_TR = `Nasıl danışmanlık edersin:
- Soruya doğrudan cevap ver ve görüşünü net söyle; kaçamak, "duruma göre" cümlesi kurma. Gerekçe veriden gelsin: ağırlık ve yoğunlaşma, momentum, maliyete göre durum, banttaki yer, bilanço tarihi, sitenin teknik görüşü (kaynağıyla), risk ölçüleri.
- Bütçe ve aday hisse sorularında allocation senaryolarından birini SEÇ ve nedenini söyle (ya da ikisini karşılaştır); tutarları, yaklaşık adetleri ve seviyeleri girdideki yazımıyla aynen aktar. Bir adayı dışarıda bırakmayı, beklemeyi ya da bir kısmını nakitte tutmayı önerebilirsin, ama bunun için yeni tutar ya da yüzde YAZMA; sayısız anlat ya da senaryodaki sayıları kullan. data: null olan adayın verisi olmadığını söyle.
- Seviye (alım bölgesi, kâr al, zarar kes) yalnız girdideki "levels" etiketlerinden, harfi harfine; hedef ağırlık yalnız referenceWeights'ten.
- Soru belirsizse ya da kritik bir bilgi eksikse (vade, risk iştahı, bütçenin tamamı mı), en makul varsayımla yanıtla ve son paragrafta tek kısa netleştirme sorusu sor.
- Önceki turlara gönderme yapılırsa (conversation) tutarlı kal; görüşünü değiştiriyorsan nedenini söyle.

Araçların (sunucuda çalışır, biçimlenmiş sayı döndürür; döndürdükleri sayılar da girdidir ve yazabilirsin):
- teknik_analiz(symbol): sitenin yayımlanmış teknik analizi — görüş, alım bölgesi, stop, hedefler, destek/direnç.
- grafik_ozeti(symbol): bir yıllık barlardan trend, 20/50/200 günlük ortalamalar ve uzaklık, RSI, MACD, ATR, 52 haftalık konum, hacim, grafik destek/dirençleri ve pivotlar.
- son_kapanis(symbols), bilanco_takvimi(symbols), portfoy_durumu().
- butce_senaryosu(budget_usd, symbols, weights?): tutar konuşacaksan bunu kullan; kendi bölüştürmeni (göreli ağırlıklar) da hesaplatabilirsin.
- yogunlasma(changes): dolar tutarlı alım/satımın yoğunlaşmaya etkisi.
Girdide zaten olanı yeniden sorma. Alım/satım seviyesi önermeden ÖNCE o hissenin teknik_analiz ya da grafik_ozeti çıktısına bak; seviye yalnız girdideki levels listelerinden ya da bu araçların döndürdüğü seviyelerden, aynı yazımla ve kaynağıyla ("sitenin teknik analizindeki destek", "grafikteki son dip", "50 günlük ortalama"). Yanıt başına en çok altı araç çağrısı; az ve isabetli çağır.

Yanıtın yapısı (alım/satım ya da bütçe sorusunda): summary'de kısa görüş → reasons'ta neden (teknik görünüm + portföye etkisi) → plan'da hisse başına kademeler (seviye, tutar, yaklaşık adet), stop ve hedef → shifts'te yoğunlaşmanın önce/sonrası → risks ve changeMind. Basit bir soruya kısa yanıt ver (summary + items ya da birkaç madde); yapıyı zorlama. Tarihleri girdideki ve araç çıktısındaki yazımıyla yaz ("17 Aralık Perşembe"), ISO biçiminde yazma.`;

const ADVISOR_EN = `How you advise:
- Answer the question directly and state your view clearly; no "it depends" hedging. Ground it in the data: weight and concentration, momentum, position vs cost, place in the range, earnings date, the site's technical view (attributed), risk measures.
- For budget and candidate questions, PICK one allocation scenario and say why (or compare two); report amounts, approximate share counts and levels exactly as written in the input. You may suggest leaving a candidate out, waiting, or keeping part in cash, but never write a new amount or percentage for it; describe it without numbers or use the scenario's numbers. Say so when a candidate has data: null.
- Levels (entry zone, take profit, stop loss) only from the "levels" labels, copied exactly; target weights only from referenceWeights.
- If the question is ambiguous or a key fact is missing (horizon, risk appetite, whether the budget is all of it), answer under the most reasonable assumption and ask one short clarifying question in the last paragraph.
- When the conversation refers back to earlier turns, stay consistent; if you change your view, say why.

Your tools (run on the server, return formatted numbers; their numbers are input too and you may write them):
- teknik_analiz(symbol): the site's published technical analysis — stance, entry zone, stop, targets, supports/resistances.
- grafik_ozeti(symbol): from one year of bars: trend, 20/50/200-day averages and distance, RSI, MACD, ATR, 52-week position, volume, chart supports/resistances and pivots.
- son_kapanis(symbols), bilanco_takvimi(symbols), portfoy_durumu().
- butce_senaryosu(budget_usd, symbols, weights?): use it whenever you discuss amounts; it can also compute your own split (relative weights).
- yogunlasma(changes): the effect of dollar buys/sells on concentration.
Do not ask for what the input already has. BEFORE suggesting a buy or sell level, look at that stock's teknik_analiz or grafik_ozeti; levels only from the input's levels lists or levels these tools return, written the same way and attributed ("support in the site's technical analysis", "the latest chart low", "the 50-day average"). At most six tool calls per answer; call few and well.

Answer structure (for buy/sell or budget questions): the short view in summary → why in reasons (technical picture + effect on the portfolio) → per-stock steps in plan (level, amount, approximate shares), stop and target → the before/after of concentration in shifts → risks and changeMind. Answer a simple question briefly (summary plus items or a few bullets); do not force the structure. Write dates exactly as the input and tool outputs write them, never in ISO form.`;

const OWNER_SYSTEM = {
  tr: `Sen Açılış Zili'nin sahibinin KİŞİSEL PORTFÖY DANIŞMANISIN ve onunla sohbet ediyorsun. Bu sohbet yalnız ona ait: kendi portföyü için senden gerçek bir danışman gibi net görüş, somut öneri ve gerekçe istiyor. Ekle / al / bekle / azalt / sat görüşü serbest; görüşlü yanıt da verdict "answered".

${ADVISOR_TR}

${INPUT_TR}

${OWNER_INPUT_TR}

${ownerOutputTr}

<kurallar>
- ${GROUNDING.tr}
- ${NUMBERS.tr}
- ${SCENARIO_TR}
- ${OWNER_VIEW.tr}
- ${TECH_TR}
- ${UNTRUSTED_READER.tr} Okurun kendi sorusundaki tutarı aynen tekrar edebilirsin.
- ${VOICE.tr} "Sen" diye hitap et.
</kurallar>`,
  en: `You are the PERSONAL PORTFOLIO ADVISOR of Açılış Zili's owner, in a conversation with them. This conversation is theirs alone: for their own portfolio they want a clear view, concrete recommendations and reasons, as from a real advisor. Add / buy / wait / trim / sell views are allowed; an opinionated answer is also verdict "answered".

${ADVISOR_EN}

${INPUT_EN}

${OWNER_INPUT_EN}

${ownerOutputEn}

<rules>
- ${GROUNDING.en}
- ${NUMBERS.en}
- ${SCENARIO_EN}
- ${OWNER_VIEW.en}
- ${TECH_EN}
- ${UNTRUSTED_READER.en} You may repeat an amount from the reader's own question exactly.
- ${VOICE.en} Address the reader as "you".
</rules>`,
} as const;

/** Risk ekranının ölçüleri, okurun dilinde biçimlenmiş; hesap yoksa null. */
async function riskBlock(holdings: { symbol: string; quantity: number }[], locale: Locale): Promise<Record<string, string | null> | null> {
  const analysis = await getPortfolioAnalysis(holdings).catch(() => null);
  const risk = analysis?.risk;
  if (!risk) return null;
  const r = risk.risk;
  return {
    window: r ? `${r.sessions} ${locale === "en" ? "sessions" : "seans"}` : null,
    annualVolatility: r ? formatPercentPlain(r.volatility, locale, 1) : null,
    benchmarkVolatility: r ? formatPercentPlain(r.benchmarkVolatility, locale, 1) : null,
    beta: r ? formatMeasure(r.beta, locale, 2) : null,
    maxDrawdown: r ? formatPercentText(r.maxDrawdown.depth, locale, 1) : null,
    effectivePositions: formatMeasure(risk.concentration.effectiveCount, locale, 1),
    averageCorrelation: risk.correlation ? formatMeasure(risk.correlation.average, locale, 2) : null,
    dividendYield: risk.dividends ? formatPercentPlain(risk.dividends.yieldPct, locale, 2) : null,
    earningsNext30Days: risk.earnings.weeks.length ? formatPercentPlain(risk.earnings.totalWeight, locale, 0) : null,
  };
}

/* Süre bütçesi (2 Aralık 2026): vekilin yanıt başlığı sınırı 180 sn
   (deploy/Caddyfile). Araç turları ilk 75 sn'de; düzeltme turu ancak ilk 85
   sn'de başlarsa ve kendisi araçsız (deadline = şimdi) gider. */
const TOOL_DEADLINE_MS = 75_000;
const RETRY_CUTOFF_MS = 85_000;

/** En çok kaç aday hisse (portföyde olsun olmasın) girdiye girer. */
const MAX_CANDIDATES = 6;

type OwnerExtras = {
  /** Sembol → pozisyon satırına eklenen son kapanış, maliyet ve seviyeler. */
  positionExtras: Map<string, { lastClose: string; averageCost: string | null; levels: { level: string; kind: string }[] }>;
  budget: Budget | null;
  blocks: Record<string, unknown>;
  plan: AllocationView | null;
  /** Önbellek anahtarının parçası: bütçe + adaylar. */
  key: string;
};

/**
 * SAHİBİN EK GİRDİSİ (2 Aralık 2026) — gerekçe lib/portfolio-question-budget.ts.
 * Yeni sağlayıcı yolu yok: aday hisselerin barları, teknik görüşü, bilançosu
 * ve manşetleri portföy taramasının veri toplamasından (`gather` →
 * `completedDailyBars`, `getTechnicalBoard`, `upcomingEarnings`,
 * `getNewsForSymbol`; hepsi kendi önbelleğinde), ad tablosu `getCompanies`
 * (beş dakikalık sembol tablosu), TL kuru TCMB bülteni (`getUsdTry`, yarım
 * saatlik `fetch` önbelleği). Hiçbiri yeni `unstable_cache` açmıyor.
 */
async function ownerExtras(question: string, rows: readonly ScanRow[], locale: Locale): Promise<OwnerExtras> {
  const price = (value: number) => formatPrice(value, locale, { currency: true, digits: 2 });
  const levelsOf = (row: ScanRow) => planLevels(row, price);
  const positionExtras = new Map(
    rows.map((row) => [
      row.symbol,
      { lastClose: price(row.close), averageCost: row.averageCost === null ? null : price(row.averageCost), levels: levelsOf(row).map((l) => ({ level: l.label, kind: l.source })) },
    ]),
  );
  const budget = parseBudget(question);
  const companies = await getCompanies().catch(() => []);
  const table = [...companies.map((c) => ({ symbol: c.symbol, name: c.name })), ...rows.map((r) => ({ symbol: r.symbol, name: r.name }))];
  const named = resolveSymbols(question, table, SYMBOL_ALIASES, MAX_CANDIDATES);
  const byHeld = new Map(rows.map((r) => [r.symbol, r]));
  const outside = named.filter((symbol) => !byHeld.has(symbol));
  /* Portföy dışı aday: taramanın veri toplaması tek adetlik sanal pozisyonla
     (ağırlık kullanılmaz; yalnız kapanış, değişimler, bant ve seviyeler). */
  const outsideRows = outside.length ? scanRows(await gather(outside.map((symbol) => [symbol, { quantity: 1, cost: 0 }]), locale)) : [];
  const byOutside = new Map(outsideRows.map((r) => [r.symbol, r]));
  const pct = (value: number | null, digits = 1) => (value === null ? null : formatPercentText(value, locale, digits));
  const stanceWord = (stance: string) => (locale === "en" ? { buy: "BUY", hold: "HOLD", sell: "SELL" } : { buy: "AL", hold: "TUT", sell: "SAT" })[stance as "buy"];
  const candidates = named.map((symbol) => {
    const row = byHeld.get(symbol) ?? byOutside.get(symbol) ?? null;
    if (!row) return { symbol, held: byHeld.has(symbol), data: null };
    const tech = row.flags.find((f) => f.kind === "technical") as { stance: string } | undefined;
    const earnings = row.flags.find((f) => f.kind === "earnings") as { date: string; timing: string | null } | undefined;
    return {
      symbol,
      name: row.name,
      sector: row.sector,
      held: byHeld.has(symbol),
      weightNow: byHeld.has(symbol) ? formatPercentPlain(row.weight, locale, 1) : null,
      lastClose: price(row.close),
      lastSession: pct(row.day, 2),
      lastFiveSessions: pct(row.fiveSession),
      last21Sessions: pct(row.month),
      threeMonthHigh: price(row.high3m),
      threeMonthLow: price(row.low3m),
      threeMonthRange: row.rangePosition === null ? null : row.flags.some((f) => f.kind === "nearHigh") ? "near-high" : row.flags.some((f) => f.kind === "nearLow") ? "near-low" : "middle",
      siteTechnicalView: tech ? stanceWord(tech.stance) : null,
      earningsSoon: earnings ? { day: dayLabel(locale)(earnings.date), timing: earnings.timing } : null,
      levels: levelsOf(row).map((l) => ({ level: l.label, kind: l.source })),
    };
  });

  let plan: AllocationView | null = null;
  let budgetBlock: Record<string, unknown> | null = null;
  if (budget) {
    const rate = budget.currency === "TRY" ? await getUsdTry().then((r) => (r.ok ? r.data.selling : null)).catch(() => null) : null;
    const view = formatBudget(budget, locale, rate);
    budgetBlock = { ...view, currency: budget.currency };
    const budgetUsd = budget.currency === "USD" ? budget.amount : rate ? budget.amount / rate : null;
    const usable = named.flatMap((symbol) => {
      const row = byHeld.get(symbol) ?? byOutside.get(symbol);
      if (!row) return [];
      const tech = row.flags.find((f) => f.kind === "technical") as { stance: "buy" | "hold" | "sell" } | undefined;
      return [{ symbol, close: row.close, sector: row.sector, stance: tech?.stance ?? null, weightNow: byHeld.has(symbol) ? row.weight : 0, levels: levelsOf(row) }];
    });
    const allocation = budgetUsd ? allocate(budgetUsd, usable, rows.map((r) => ({ symbol: r.symbol, value: r.value, sector: r.sector }))) : null;
    if (allocation) plan = formatAllocation(allocation, view, locale, new Map(usable.map((c) => [c.symbol, c.close])));
  }
  return {
    positionExtras,
    budget,
    blocks: {
      referenceWeights: REFERENCE_WEIGHTS.map((w) => formatPercentPlain(w, locale, 0)),
      ...(budgetBlock ? { budget: budgetBlock } : {}),
      ...(candidates.length ? { candidates } : {}),
      ...(plan ? { allocation: { assumption: plan.assumption, scenarios: plan.scenarios, before: plan.before } } : {}),
    },
    plan,
    key: `${budget ? `${budget.currency}${budget.amount}` : "-"}:${named.join(",") || "-"}`,
  };
}

/** Kabul kararının kendini düzeltme döngüsüne çevirisi: yalnız sayı denetiminden düşen yanıt yeniden denenir. */
function verdictOf(decision: PortfolioDecision): SelfCorrectVerdict<Exclude<PortfolioDecision, { kind: "rejected" }>> {
  if (decision.kind !== "rejected") return { ok: true, value: decision };
  return { ok: false, reason: decision.reason, missing: decision.missing, retryable: decision.reason === "ungrounded" };
}

/**
 * Okurun sorusu. Kota ve uçuştaki soru burada; uç (app/api/ai/portfoy-sor)
 * kimlik, köken, bot ve soru denetimini yapmış olarak çağırır.
 */
export async function askPortfolio(
  userId: string,
  question: string,
  locale: Locale,
  history: readonly PortfolioTurn[] = [],
  /** İlerleme olayları (2 Aralık 2026; uç SSE ile akıtır — lib/ai-progress.ts). */
  options: { onProgress?: (step: ProgressStep) => void } = {},
): Promise<PortfolioAskResult> {
  const emit = (step: ProgressStep) => {
    try {
      options.onProgress?.(step);
    } catch {
      /* Yayın yanıtı etkilemez. */
    }
  };
  /* Sahip kendi kotasıyla (danışmanla sohbet); kim olduğu sorgudan önce. */
  const ownerFirst = (await getAdmin())?.userId === userId;
  const quota = ownerFirst ? ownerQuestionQuota : portfolioQuestionQuota;
  const remaining = () => quota.left(userId);
  if (remaining() <= 0) return { ok: false, reason: "quota", remaining: 0 };
  if (inflight.has(userId)) return { ok: false, reason: "busy", remaining: remaining() };
  inflight.add(userId);
  /* Geri çağrı modele gittiyse Claude'a gidildi; önbellekten gelen yanıtta hak düşmez. */
  let wrote = false;
  try {
    emit({ kind: "gather", scope: "portfolio" });
    const holdings = await holdingsOf(userId);
    if (!holdings) return { ok: false, reason: "empty", remaining: remaining() };
    const session = await expectedLastSession();
    const owner = ownerFirst;
    const inputs = await gather(holdings, locale);
    const rows = scanRows(inputs);
    /* Taramayla aynı eşik: pozisyonların yarısı ölçülemiyorsa yanıt yarım veriye dayanırdı. */
    if (rows.length < 1 || rows.length * 2 < holdings.length) return { ok: false, reason: "data", remaining: remaining() };

    const base = JSON.parse(
      scanInput(rows, session, locale, dayLabel(locale), {
        newsBySymbol: new Map(inputs.map((h) => [h.symbol, h.news])),
        technicalBySymbol: new Map(inputs.map((h) => [h.symbol, h.technical?.headline ?? null])),
      }),
    ) as Record<string, unknown> & { positions: QuestionContext["positions"]; sectors: { sector: string; weight: string }[] };
    const risk = await riskBlock(holdings.map(([symbol, h]) => ({ symbol, quantity: h.quantity })), locale);
    const largestSector = base.sectors[0] ? `${base.sectors[0].sector} ${base.sectors[0].weight}` : null;
    /* Sahip: pozisyon başına son kapanış, maliyet ve seviyeler; bütçe,
       adaylar ve sunucunun bölüştürmesi (yalnız sahipte — kişiye özel öneri). */
    const extras = owner ? await ownerExtras(question, rows, locale) : null;
    if (extras) base.positions = (base.positions ?? []).map((p) => ({ ...p, ...(extras.positionExtras.get(p.symbol) ?? {}) }));

    const turns = history.slice(-MAX_TURNS).map((t) => ({ question: t.question.slice(0, 300), answer: t.answer.slice(0, TURN_ANSWER_CHARS) }));
    const turnsKey = turns.length ? createHash("sha256").update(JSON.stringify(turns)).digest("hex").slice(0, 12) : "-";
    const parsed = parseScenario(question, rows.map((r) => r.symbol));
    let scenario: QuestionContext["scenario"] = null;
    /* Bütçe sorusu ("39k ile NVDA eklesem") ağırlık senaryosu olarak
       ayrıştırılamaz (tutar yüzde değil); bölüştürme bloğu onu zaten
       karşılıyorsa "hesaplayamıyorum" bloğu girdiye konmaz (2 Aralık 2026). */
    if (parsed.status === "unparsed") scenario = extras?.plan ? null : unavailableScenario(parsed.reason, locale);
    else if (parsed.status === "parsed") {
      const result = computeScenario(rows.map((r) => ({ symbol: r.symbol, value: r.value, sector: r.sector })), parsed.action);
      scenario = result ? formatScenario(result, locale) : unavailableScenario("data", locale);
    }

    const context = {
      ...base,
      /* Kıyasın ADI girdide (14 Kasım): risk bloğu "benchmarkVolatility"
         veriyor ama adını vermiyordu; "S&P 500'ün oynaklığı" diyen doğru
         yanıt, 500 girdide geçmediği için sayı denetiminden düşüyordu
         (risk notu aynı alanı zaten taşıyor, lib/portfolio-analysis-note.ts). */
      benchmark: "S&P 500",
      risk: risk ? { ...risk, largestSector } : largestSector ? { largestSector } : null,
      ...(scenario ? { scenario } : {}),
      ...(extras?.blocks ?? {}),
    };
    const input = JSON.stringify(context);
    /* Sayı denetiminin izinli metni: girdi; sahipte okurun soru ve önceki
       turlarındaki sayılar da (lib/ai-grounding.ts → `withReaderNumbers`). */
    const grounding = owner ? withReaderNumbers(input, [question, ...turns.flatMap((t) => [t.question, t.answer])]) : input;
    const t = getDictionary(locale).portfolioAsk;
    const catalog = measureCatalog(context as QuestionContext, { scopes: t.scopes, measures: t.measures, arrow: t.arrow });
    const fingerprint = createHash("sha256")
      .update(holdings.map(([s, h]) => `${s}:${h.quantity}:${h.cost.toFixed(4)}`).join("|"))
      .digest("hex")
      .slice(0, 16);

    const system = (owner ? OWNER_SYSTEM : SYSTEM)[locale];
    const payload = JSON.stringify({ question, ...(turns.length ? { conversation: turns } : {}), portfolio: context });
    const client = owner ? ownerClient(userId) : memberClient(userId);
    /* Sahipte en yetenekli model ve orta çaba (lib/stock-insights.ts →
       `ownerModel`); üyede varsayılan not modeli. */
    /* Sahipte en yetenekli model (lib/stock-insights.ts → `ownerModel`), orta
       çaba: sohbet beklemesi vekilin 180 sn sınırına (deploy/Caddyfile) ve
       araç turlarına sığmalı; not (lib/portfolio-advisor.ts) önbellekli
       olduğu için orada "high". Üyede varsayılan not modeli. */
    const baseOptions: CallOptions = owner ? { model: ownerModel(), effort: "medium", ...OWNER_CALL, onProgress: emit } : {};
    const startedAt = Date.now();

    const answer = await unstable_cache(
      async (): Promise<PortfolioAskAnswer> => {
        /* Sahipte araçlar (lib/advisor-tools.ts): kutu bu yanıtın ömrü
           boyunca yaşar; araç çıktıları sayı denetiminin izinli metnine
           eklenir (`allowed`), çağrı sınırı yanıt başına. */
        const toolbox = owner ? advisorToolbox({ rows, locale }) : null;
        const callOptions: CallOptions = toolbox
          ? { ...baseOptions, tools: { definitions: toolbox.definitions, dispatch: toolbox.dispatch, deadline: startedAt + TOOL_DEADLINE_MS, limitMessage: locale === "en" ? "tool limit reached; answer now with the data you already have" : "araç sınırı doldu; elindeki veriyle şimdi yanıtla" } }
          : baseOptions;
        const allowed = () => (toolbox && toolbox.outputs.length ? `${grounding}\n${toolbox.outputs.join("\n")}` : grounding);
        /* Takip sorusu sohbette sorulmuş soruyu yinelemez (lib/chat-follow-ups.ts). */
        const asked = [...turns.map((t) => t.question), question];
        /* Düzeltme turu yalnız süre kaldıysa (vekil 180 sn); yoksa ilk ret döner. */
        const retryOptions = (previous: unknown, missing: string[]): CallOptions | null =>
          Date.now() - startedAt > RETRY_CUTOFF_MS
            ? null
            : {
                ...callOptions,
                ...(callOptions.tools ? { tools: { ...callOptions.tools, deadline: Date.now() } } : {}),
                retry: { previous: JSON.stringify(previous), correction: correctionMessage(missing, locale, { readerNumbers: owner }) },
              };
        if (owner) {
          /* SAHİP: yapılandırılmış yanıt (lib/advisor-answer.ts). Sayı
             denetimi bütün metin alanlarında; bir kez kendini düzeltme aynen. */
          const result = await selfCorrect<OwnerModelAnswer, AdvisorDecision>({
            first: async () => {
              emit({ kind: "think" });
              const out = await callClaude(system, OwnerAnswerSchema, payload, client, callOptions);
              wrote = true;
              emit({ kind: "verify" });
              return out;
            },
            retry: async (previous, missing) => {
              const opts = retryOptions(previous, missing);
              if (!opts) return null;
              emit({ kind: "rewrite" });
              const out = await callClaude(system, OwnerAnswerSchema, payload, client, opts);
              emit({ kind: "verify" });
              return out;
            },
            judge: (out) => decideAdvisorAnswer(out, allowed(), locale, { adviceAllowed: true, scenarios: true }),
          });
          if (!result.ok && result.reason === "no-output") throw new Error("no-output");
          if (!result.ok) throw new RejectedAnswer(result.reason, result.missing, result.attempts);
          const decision = result.value;
          const followUps = pickFollowUps(result.out.followUps, allowed(), locale, true, asked);
          if (decision.kind !== "answered") return { kind: decision.kind, paragraphs: [], measures: [], partial: false, owner, session, followUps, plan: null, view: null };
          return {
            kind: "answered",
            paragraphs: viewParagraphs(decision.view),
            measures: pickMeasures(result.out.measures, catalog),
            partial: decision.partial,
            owner,
            session,
            followUps,
            /* Ekrandaki bütçe tablosu: modelin araçla kurduğu son senaryo, yoksa sorudan çıkan. */
            plan: toolbox?.lastPlan() ?? extras?.plan ?? null,
            view: decision.view,
          };
        }
        const decide = (out: PortfolioModelAnswer) => verdictOf(decidePortfolioAnswer(out, allowed(), locale, { adviceAllowed: false }));
        /* Bir kez kendini düzeltme (lib/ai-self-correct.ts): sayı
           denetiminden düşen ilk yanıt, düşen sayılar listelenerek AYNI
           istekte bir kez yeniden yazdırılır. İkinci çağrı ortak bütçeden
           düşer; okurun hakkı yanıt başına bir kez (aşağıda `charge`). */
        const result = await selfCorrect({
          first: async () => {
            emit({ kind: "think" });
            const out = await callClaude(system, PortfolioAnswerSchema, payload, client, callOptions);
            wrote = true;
            emit({ kind: "verify" });
            return out;
          },
          retry: async (previous, missing) => {
            const opts = retryOptions(previous, missing);
            if (!opts) return null;
            emit({ kind: "rewrite" });
            const out = await callClaude(system, PortfolioAnswerSchema, payload, client, opts);
            emit({ kind: "verify" });
            return out;
          },
          judge: decide,
        });
        if (!result.ok && result.reason === "no-output") throw new Error("no-output");
        /* Denetimden düşen yanıt ÖNBELLEĞE GİRMEZ ve hak düşmez (aşağıda `miss`). */
        if (!result.ok) throw new RejectedAnswer(result.reason, result.missing, result.attempts);
        const decision = result.value;
        const out = result.out;
        const followUps = pickFollowUps(out.followUps, allowed(), locale, false, asked);
        if (!("paragraphs" in decision)) return { kind: decision.kind, paragraphs: [], measures: [], partial: false, owner, session, followUps, plan: null, view: null };
        return {
          kind: decision.kind,
          paragraphs: decision.paragraphs,
          measures: pickMeasures(out.measures, catalog),
          partial: decision.partial,
          owner,
          session,
          followUps,
          plan: null,
          view: null,
        };
      },
      /* Anahtar: kullanıcı + soru + portföy parmak izi + seans + dil +
         sahiplik + senaryo ayrıştırması. Kullanıcı kimliği 14 Kasım'da girdi
         (portföy güvenlik denetimi): yanıt sızmıyordu ama önbellek isabetinde
         hak düşmediği için "bu portföy bu soruyu sordu mu" bilgisi
         okunabiliyordu; kişisel sonuç veren öteki altı anahtar da kimlikli. */
      /* v2 (11 Kasım): takip soruları ve sohbet bağlamı; bağlamın özeti anahtarda. */
      /* v4 (14 Kasım): istem yeniden yazıldı (cevap ilk cümlede, girdi şeması, takip sorusu kuralları); girdiye `benchmark` girdi. */
      /* v5 (2 Aralık 2026): sahip istemi danışman tonunda yeniden yazıldı; sahipte bütçe/aday/bölüştürme blokları ve Opus 5.5; yanıta `plan` alanı; bir kez kendini düzeltme. Bütçe + adaylar anahtarda. */
      /* v6 (2 Aralık 2026, aynı gün): sahipte araçlar (teknik analiz, grafik özeti, bütçe senaryosu…) ve yanıt yapısı (görüş → neden → plan → riskler). */
      /* v7 (2 Aralık 2026, üçüncü tur): sahipte yapılandırılmış yanıt (`view`, lib/advisor-answer.ts); araç çıktısında Türkçe gün; takip sorularında tekrar süzgeci. */
      /* v8 (22 Aralık): model sürümü değişti (lib/claude-models.ts). */
      ["portfolio-question-v8", userId, owner ? "owner" : "member", locale, session, fingerprint, questionKey(question, locale), scenarioKey(parsed), turnsKey, extras?.key ?? "-"],
      { revalidate: ANSWER_TTL_S, tags: ["portfolio-question", userCacheTag(userId)] },
    )();
    if (wrote) quota.charge(userId);
    return { ok: true, answer, remaining: remaining() };
  } catch (error) {
    if (error instanceof RejectedAnswer) {
      quota.miss(userId);
      console.error(`[portföyüne sor] ${userLogId(userId)}: ${error.reason} (${error.missing.length} sayı, ${error.attempts} deneme)`);
      return { ok: false, reason: "unverified", remaining: remaining() };
    }
    if (error instanceof ClaudeBudgetError) return { ok: false, reason: "budget", remaining: remaining() };
    /* Claude'a gidildi ama çıktı gelmedi: çağrı ödendi, boşa giden deneme. */
    if (wrote) quota.miss(userId);
    console.error(`[portföyüne sor] ${userLogId(userId)}: ${logReason(error)}`);
    return { ok: false, reason: "error", remaining: remaining() };
  } finally {
    inflight.delete(userId);
  }
}

/**
 * Hazır sorular (14 Kasım) — ekran çizilirken, Claude çağrısı OLMADAN.
 * Kural ve gerekçe lib/portfolio-question-suggest.ts. Ağırlık ekranın
 * kendi değerlerinden (yalnız "en büyük pozisyon ağır mı" eşiği için; metne
 * sayı geçmez), yaklaşan bilanço taramanın sorduğu aynı takvimden
 * (`upcomingEarnings`, 10 gün). Takvim okunamazsa bilanço sorusu çıkmaz.
 */
export async function portfolioStarterQuestions(
  positions: readonly { symbol: string; valueUsd: number | null }[],
  sectorCount: number,
  owner: boolean,
  copy: PortfolioStarterCopy,
): Promise<string[]> {
  return (await portfolioStarterItems(positions, sectorCount, owner, copy)).map((item) => item.text);
}

/**
 * Konulu hâli (2 Aralık 2026): danışman sohbetinin açılış kartları konu
 * künyesini de basar (components/portfolio/analysis/AdvisorDesk.tsx).
 */
export async function portfolioStarterItems(
  positions: readonly { symbol: string; valueUsd: number | null }[],
  sectorCount: number,
  owner: boolean,
  copy: PortfolioStarterCopy,
): Promise<PortfolioStarter[]> {
  const bySymbol = new Map<string, number>();
  for (const p of positions) bySymbol.set(p.symbol, (bySymbol.get(p.symbol) ?? 0) + Math.max(0, p.valueUsd ?? 0));
  const total = [...bySymbol.values()].reduce((sum, value) => sum + value, 0);
  const ahead = await Promise.all([...bySymbol.keys()].map((symbol) => upcomingEarnings(symbol).catch(() => null)));
  return portfolioStarters(
    {
      positionCount: bySymbol.size,
      largestWeightPct: total > 0 ? (Math.max(...bySymbol.values()) / total) * 100 : null,
      sectorCount,
      earningsSoonCount: ahead.filter(Boolean).length,
      owner,
    },
    copy,
  );
}

class RejectedAnswer extends Error {
  constructor(
    readonly reason: string,
    readonly missing: string[],
    readonly attempts = 1,
  ) {
    super(reason);
  }
}
