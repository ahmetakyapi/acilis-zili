import type { ProgressCopy } from "@/lib/ai-progress";

/**
 * İki sohbetin (Danışmanla Konuş, Bu Hisseye Sor) ORTAK metinleri
 * (2 Aralık 2026). Kendi ad alanı değil: iki ad alanının içine aynı nesne
 * olarak girer (`portfolioAdvisor.chat.common`, `askStock.common`) —
 * tr.ts / en.ts'e yeni anahtar açılmadı, iki sohbet aynı sözcükleri kullanır.
 *
 * - `steps`: gerçek ilerleme adımları (lib/ai-progress.ts → `stepLabel`;
 *   `{symbols}` adımdaki semboller). Cümle düzeninde, şimdiki zaman.
 * - `answer`: yapılandırılmış danışman yanıtının blok başlıkları ve
 *   görüş hapları (components/ai/chat/AdvisorAnswer.tsx), Title Case.
 */

const stepsTr: ProgressCopy = {
  gatherPortfolio: "Portföyüne bakıyor",
  gatherStock: "{symbols} sayfasının verisini topluyor",
  think: "Soruyu düşünüyor",
  tools: {
    technical: "{symbols} teknik analizini okuyor",
    chart: "{symbols} grafik özetini çıkarıyor",
    closes: "{symbols} son kapanışlarına bakıyor",
    earnings: "{symbols} bilanço takvimine bakıyor",
    portfolio: "Portföy durumunu çıkarıyor",
    budget: "Bütçeyi {symbols} arasında bölüştürüyor",
    concentration: "{symbols} için yoğunlaşmayı hesaplıyor",
    other: "Veriye bakıyor",
  },
  toolsPlain: {
    technical: "Teknik analizi okuyor",
    chart: "Grafik özetini çıkarıyor",
    closes: "Son kapanışlara bakıyor",
    earnings: "Bilanço takvimine bakıyor",
    portfolio: "Portföy durumunu çıkarıyor",
    budget: "Bütçeyi bölüştürüyor",
    concentration: "Yoğunlaşmayı hesaplıyor",
    other: "Veriye bakıyor",
  },
  verify: "Sayıları doğruluyor",
  rewrite: "Yanıtı yeniden yazıyor",
};

const stepsEn: ProgressCopy = {
  gatherPortfolio: "Looking at your portfolio",
  gatherStock: "Gathering the {symbols} page data",
  think: "Thinking about the question",
  tools: {
    technical: "Reading the {symbols} technical analysis",
    chart: "Summarising the {symbols} chart",
    closes: "Checking {symbols} closes",
    earnings: "Checking the {symbols} earnings calendar",
    portfolio: "Pulling up the portfolio",
    budget: "Splitting the budget across {symbols}",
    concentration: "Working out concentration for {symbols}",
    other: "Looking at the data",
  },
  toolsPlain: {
    technical: "Reading the technical analysis",
    chart: "Summarising the chart",
    closes: "Checking the latest closes",
    earnings: "Checking the earnings calendar",
    portfolio: "Pulling up the portfolio",
    budget: "Splitting the budget",
    concentration: "Working out concentration",
    other: "Looking at the data",
  },
  verify: "Checking the numbers",
  rewrite: "Rewriting the answer",
};

export const aiChatTr = {
  steps: stepsTr,
  /** Adım listesinin ekran okuyucu adı. */
  stepsLabel: "Claude'un adımları",
  copy: "Kopyala",
  copied: "Kopyalandı",
  answer: {
    stances: { buy: "AL", add: "EKLE", wait: "BEKLE", hold: "KORU", trim: "AZALT", sell: "SAT", watch: "İZLE" },
    reasons: "Gerekçe",
    plan: "Plan",
    lastClose: "Son Kapanış",
    steps: "Kademeler",
    stop: "Stop",
    target: "Hedef",
    shares: "{n} Adet",
    ladder: "{symbol} Seviye Merdiveni",
    shifts: "Önce → Sonra",
    risks: "Riskler",
    changeMind: "Fikrimi Ne Değiştirir",
  },
};

export const aiChatEn: typeof aiChatTr = {
  steps: stepsEn,
  stepsLabel: "Claude's steps",
  copy: "Copy",
  copied: "Copied",
  answer: {
    stances: { buy: "BUY", add: "ADD", wait: "WAIT", hold: "HOLD", trim: "TRIM", sell: "SELL", watch: "WATCH" },
    reasons: "Why",
    plan: "Plan",
    lastClose: "Last Close",
    steps: "Steps",
    stop: "Stop",
    target: "Target",
    shares: "{n} Shares",
    ladder: "{symbol} Level Ladder",
    shifts: "Before → After",
    risks: "Risks",
    changeMind: "What Would Change My View",
  },
};

export type AiChatLabels = typeof aiChatTr;
