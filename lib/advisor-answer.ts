import { z } from "zod";
import { adviceMatches } from "@/lib/advice-guard";
import { ungroundedNumbers } from "@/lib/ai-grounding";
import type { SelfCorrectVerdict } from "@/lib/ai-self-correct";

/**
 * DANIŞMANIN YAPILANDIRILMIŞ YANITI (2 Aralık 2026, sahibinin sözü: "daha
 * okunaklı ve daha iyi yapalım, gerçek bir chat gibi okunabilir, grafikli,
 * verili, çok mantıklı şekilde, gerçekten zeki ve piyasaya çok hakim bir
 * danışman gibi").
 *
 * SORUN (canlı ekran görüntüsü, "sen 40k dolarla ne alırsın"): yanıt düz
 * paragraf duvarıydı — kalın ilk cümle, üç paragraf, içinde "son kapanış
 * 137,50 $ seviyesinden 5.400 $ (yaklaşık 39 adet), 135,16 $ seviyesinden
 * 4.000 $ …, stop 119,90 $" diye uzayan maddeler, sonra kâr alma
 * paragrafı. Kademe, stop ve hedef sayıları metnin içinde kayboluyordu.
 *
 * KARAR: sahibin danışman yollarında (Danışmanla Konuş, sahipte Bu Hisseye
 * Sor) model yanıtı BLOKLAR hâlinde yazar (Zod şemalı JSON, Anthropic
 * yapılandırılmış çıktı) ve istemci her bloğu kendi çizimiyle basar
 * (components/ai/chat/AdvisorAnswer.tsx):
 * - `summary` + `stance`: tek cümlelik net görüş ve görüş hapı;
 * - `plan`: hisse başına kademe basamakları (seviye · tutar · adet), stop,
 *   hedef ve grafik imleri — istemci bunlardan SEVİYE MERDİVENİ çizer;
 * - `reasons`, `risks`, `changeMind`: kısa maddeler;
 * - `shifts`: "önce → sonra" yoğunlaşma (ör. bir hissenin ağırlığı);
 * - `items`: düz sorunun hafif listesi (ör. bilanço tarihleri);
 * - `paragraphs`: gerekirse en çok iki kısa paragraf.
 * Bloklar OPSİYONEL: model soruya gerekeni seçer; "bilanço tarihleri ne
 * zaman?" özet + liste ile yanıtlanır, her yanıt ağır şablonu taşımaz.
 * Boş blok boş dizi ya da boş dize (yapılandırılmış çıktıda isteğe bağlı
 * alan yerine; şema her alanı ister).
 *
 * DOĞRULUK — denetim gevşemedi, kapsamı genişledi:
 * - Sayı denetimi TÜM metin alanlarının birleşiminde (`allText`): her
 *   rakam dizisi izinli metinde (girdi + araç çıktıları + sahibin kendi
 *   sayıları) geçmeli; tek eksik bütün yanıtı düşürür ve bir kez kendini
 *   düzeltme tetikler (lib/ai-self-correct.ts).
 * - Sayısal alanlar (seviye, tutar, adet, önce/sonra) ayrıca ayrıştırılır;
 *   sayıya çevrilemeyen alan çizime girmez. Merdivenin ölçeği YALNIZ bu
 *   doğrulanmış sayılardan (`ladderOf`), istemci hesap yapmaz.
 * - Tavsiye denetimi üyede açık (`adviceAllowed: false`); bu şema bugün
 *   yalnız sahipte kullanılıyor (açık görüş istisnası,
 *   .claude/rules/site-ici-claude.md).
 *
 * Saf modül; testi tests/advisor-answer.test.ts.
 */

export const STANCES = ["buy", "add", "wait", "hold", "trim", "sell", "watch"] as const;
export type Stance = (typeof STANCES)[number];

const LIMITS = { reasons: 4, plan: 4, steps: 4, marks: 3, shifts: 4, items: 8, paragraphs: 2, risks: 3 } as const;

const PlanRow = z.object({
  symbol: z.string(),
  lastClose: z.string(),
  steps: z.array(z.object({ level: z.string(), amount: z.string(), shares: z.string() })),
  stop: z.string(),
  target: z.string(),
  marks: z.array(z.object({ label: z.string(), level: z.string() })),
});

/** Ortak bloklar; çağıran kendi künye alanlarını ekler (`measures` ya da `sources`). */
export const AdvisorAnswerBase = z.object({
  verdict: z.enum(["answered", "not_in_data", "scenario_unavailable"]),
  stance: z.enum([...STANCES, "none"]),
  summary: z.string(),
  reasons: z.array(z.string()),
  plan: z.array(PlanRow),
  shifts: z.array(z.object({ label: z.string(), before: z.string(), after: z.string() })),
  items: z.array(z.object({ symbol: z.string(), title: z.string(), detail: z.string() })),
  paragraphs: z.array(z.string()),
  risks: z.array(z.string()),
  changeMind: z.string(),
  partial: z.boolean(),
  followUps: z.array(z.string()),
});
export type AdvisorModelAnswer = z.infer<typeof AdvisorAnswerBase>;

export type LadderPoint = { kind: "close" | "step" | "stop" | "target" | "mark"; label: string; value: string; at: number };
export type Ladder = { points: LadderPoint[] };

export type PlanRowView = {
  symbol: string;
  lastClose: string | null;
  steps: { level: string; amount: string | null; shares: string | null }[];
  stop: string | null;
  target: string | null;
  marks: { label: string; level: string }[];
  ladder: Ladder | null;
};

export type ShiftView = { label: string; before: string; after: string; beforePct: number | null; afterPct: number | null };

export type AdvisorView = {
  stance: Stance | null;
  summary: string;
  reasons: string[];
  plan: PlanRowView[];
  shifts: ShiftView[];
  items: { symbol: string | null; title: string; detail: string }[];
  paragraphs: string[];
  risks: string[];
  changeMind: string | null;
};

export type AdvisorDecision =
  | { kind: "answered"; view: AdvisorView; partial: boolean }
  | { kind: "unanswerable" | "scenario-unavailable" };

const SYMBOL = /^[A-Z][A-Z0-9.-]{0,9}$/;
const NUMBER = /[−-]?\d[\d.,]*/;

/**
 * Biçimlenmiş sayıyı (fiyat, tutar, yüzde) sayıya çevirir: "1.234,56 $" (tr),
 * "$1,234.56" (en), "%48,2", "−%24,1". Çevrilemezse null. Türkçede nokta
 * binlik, virgül ondalık; İngilizcede tersi.
 */
export function parseFigure(text: string, locale: "tr" | "en"): number | null {
  const match = text.match(NUMBER);
  if (!match) return null;
  const negative = /[−-]/.test(match[0]) || /[−-]\s*[%$]/.test(text.slice(0, (match.index ?? 0) + 1));
  let digits = match[0].replace(/[−-]/g, "");
  digits = locale === "en" ? digits.replace(/,/g, "") : digits.replace(/\./g, "").replace(",", ".");
  const value = Number(digits);
  return Number.isFinite(value) ? (negative ? -value : value) : null;
}

const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const nonEmpty = (list: readonly string[], max: number) => list.map(clean).filter(Boolean).slice(0, max);
const orNull = (s: string) => (clean(s) ? clean(s) : null);

/** Bütün metin alanları tek dizede — sayı ve tavsiye denetimi buna bakar. */
export function allText(out: AdvisorModelAnswer): string {
  return [
    out.summary,
    ...out.reasons,
    ...out.plan.flatMap((p) => [p.symbol, p.lastClose, p.stop, p.target, ...p.steps.flatMap((s) => [s.level, s.amount, s.shares]), ...p.marks.flatMap((m) => [m.label, m.level])]),
    ...out.shifts.flatMap((s) => [s.label, s.before, s.after]),
    ...out.items.flatMap((i) => [i.symbol, i.title, i.detail]),
    ...out.paragraphs,
    ...out.risks,
    out.changeMind,
  ]
    .map(clean)
    .filter(Boolean)
    .join("\n");
}

/** Merdivenin kenar payı (eksenin iki ucunda boşluk; uçtaki im kesilmesin). */
const LADDER_PAD = 0.06;

/**
 * Seviye merdiveni: satırın doğrulanmış seviyeleri eksende 0–1 konumla.
 * En az iki ayrı değer yoksa çizim yok. Ölçek yalnız bu sayılardan.
 */
export function ladderOf(row: Omit<PlanRowView, "ladder">, locale: "tr" | "en"): Ladder | null {
  const raw: Omit<LadderPoint, "at">[] = [];
  const push = (kind: LadderPoint["kind"], label: string, value: string | null) => {
    if (value) raw.push({ kind, label, value });
  };
  push("close", "", row.lastClose);
  row.steps.forEach((s, i) => push("step", String(i + 1), s.level));
  push("stop", "", row.stop);
  push("target", "", row.target);
  row.marks.forEach((m) => push("mark", m.label, m.level));
  const parsed = raw.map((p) => ({ ...p, n: parseFigure(p.value, locale) })).filter((p): p is typeof p & { n: number } => p.n !== null && p.n > 0);
  const values = parsed.map((p) => p.n);
  if (new Set(values).size < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const lo = min - span * LADDER_PAD;
  const width = span * (1 + 2 * LADDER_PAD);
  return {
    points: parsed
      .sort((a, b) => a.n - b.n)
      .map(({ n, ...p }) => ({ ...p, at: Math.round(((n - lo) / width) * 1000) / 1000 })),
  };
}

/**
 * Yanıt okura gider mi. Kendini düzeltme döngüsünün hükmü biçiminde
 * (`SelfCorrectVerdict`): yalnız sayı denetimi yeniden denenir.
 */
export function decideAdvisorAnswer(
  out: AdvisorModelAnswer,
  allowed: string,
  locale: "tr" | "en",
  options: { adviceAllowed: boolean; scenarios?: boolean },
): SelfCorrectVerdict<AdvisorDecision> {
  if (out.verdict === "not_in_data") return { ok: true, value: { kind: "unanswerable" } };
  if (out.verdict === "scenario_unavailable") return { ok: true, value: { kind: options.scenarios ? "scenario-unavailable" : "unanswerable" } };
  const text = allText(out);
  const missing = ungroundedNumbers(text, allowed);
  if (missing.length) return { ok: false, reason: "ungrounded", missing, retryable: true };
  if (!options.adviceAllowed) {
    const advice = adviceMatches(text, locale);
    if (advice.length) return { ok: false, reason: "advice-pattern", missing: advice, retryable: false };
  }
  const figure = (s: string) => {
    const v = orNull(s);
    return v && parseFigure(v, locale) !== null ? v : null;
  };
  const plan: PlanRowView[] = out.plan
    .filter((p) => SYMBOL.test(clean(p.symbol).toUpperCase()))
    .slice(0, LIMITS.plan)
    .map((p) => {
      const row = {
        symbol: clean(p.symbol).toUpperCase(),
        lastClose: figure(p.lastClose),
        steps: p.steps
          .map((s) => ({ level: figure(s.level), amount: orNull(s.amount), shares: orNull(s.shares) }))
          .filter((s): s is { level: string; amount: string | null; shares: string | null } => s.level !== null)
          .slice(0, LIMITS.steps),
        stop: figure(p.stop),
        target: figure(p.target),
        marks: p.marks
          .map((m) => ({ label: clean(m.label), level: figure(m.level) }))
          .filter((m): m is { label: string; level: string } => Boolean(m.label) && m.level !== null)
          .slice(0, LIMITS.marks),
      };
      return { ...row, ladder: ladderOf(row, locale) };
    })
    .filter((p) => p.steps.length > 0 || p.stop || p.target || p.lastClose);
  const pct = (s: string) => {
    const v = parseFigure(s, locale);
    return v === null || !s.includes("%") ? null : v;
  };
  const view: AdvisorView = {
    stance: out.stance === "none" ? null : out.stance,
    summary: clean(out.summary),
    reasons: nonEmpty(out.reasons, LIMITS.reasons),
    plan,
    shifts: out.shifts
      .map((s) => ({ label: clean(s.label), before: clean(s.before), after: clean(s.after) }))
      .filter((s) => s.label && s.before && s.after)
      .slice(0, LIMITS.shifts)
      .map((s) => ({ ...s, beforePct: pct(s.before), afterPct: pct(s.after) })),
    items: out.items
      .map((i) => ({ symbol: SYMBOL.test(clean(i.symbol).toUpperCase()) ? clean(i.symbol).toUpperCase() : null, title: clean(i.title), detail: clean(i.detail) }))
      .filter((i) => i.title || i.detail)
      .slice(0, LIMITS.items),
    paragraphs: nonEmpty(out.paragraphs, LIMITS.paragraphs),
    risks: nonEmpty(out.risks, LIMITS.risks),
    changeMind: orNull(out.changeMind),
  };
  if (!view.summary && !view.reasons.length && !view.items.length && !view.paragraphs.length && !view.plan.length) {
    return { ok: false, reason: "empty", missing: [], retryable: false };
  }
  return { ok: true, value: { kind: "answered", view, partial: out.partial } };
}

/** Yanıtın düz metni — sohbet geçmişine giden kısa özet ve kopyala butonu. */
export function viewText(view: AdvisorView): string {
  const lines = [view.summary, ...view.reasons.map((r) => `- ${r}`)];
  for (const p of view.plan) {
    const steps = p.steps.map((s) => [s.level, s.amount, s.shares].filter(Boolean).join(" · ")).join("; ");
    lines.push(`${p.symbol}: ${[steps, p.stop ? `stop ${p.stop}` : "", p.target ? `→ ${p.target}` : ""].filter(Boolean).join(" | ")}`);
  }
  lines.push(...view.shifts.map((s) => `${s.label}: ${s.before} → ${s.after}`));
  lines.push(...view.items.map((i) => `${i.symbol ? `${i.symbol} · ` : ""}${i.title}${i.detail ? `: ${i.detail}` : ""}`));
  lines.push(...view.paragraphs, ...view.risks.map((r) => `! ${r}`));
  if (view.changeMind) lines.push(view.changeMind);
  return lines.filter(Boolean).join("\n");
}

/**
 * Düz paragraf karşılığı — yapılandırılmış yanıtı çizmeyen ekranlar
 * (Portföyüne Sor kutusu, components/portfolio/PortfolioAsk.tsx) için.
 * Madde blokları "- " satırlı paragraf olur (lib/answer-blocks.ts listeye çevirir).
 */
export function viewParagraphs(view: AdvisorView): string[] {
  const list = (lines: readonly string[]) => (lines.length ? [lines.map((l) => `- ${l}`).join("\n")] : []);
  const plan = view.plan.map((p) => {
    const steps = p.steps.map((s) => [s.level, s.amount, s.shares].filter(Boolean).join(" · ")).join("; ");
    return `**${p.symbol}**: ${[steps, p.stop ? `stop ${p.stop}` : "", p.target ? `→ ${p.target}` : ""].filter(Boolean).join(" | ")}`;
  });
  return [
    ...(view.summary ? [`**${view.summary}**`] : []),
    ...list(view.reasons),
    ...list(plan),
    ...list(view.shifts.map((s) => `${s.label}: ${s.before} → ${s.after}`)),
    ...list(view.items.map((i) => `${i.symbol ? `${i.symbol} · ` : ""}${i.title}${i.detail ? `: ${i.detail}` : ""}`)),
    ...view.paragraphs,
    ...list(view.risks),
    ...(view.changeMind ? [view.changeMind] : []),
  ];
}

/* ---------------------------------------------------------------------------
   İstem: blokların tarifi (iki danışman yolu ortak). Örnek bilerek SAYISIZ
   (lib/claude-prompt-rules.ts başındaki gerekçe).
   --------------------------------------------------------------------------- */

export const ADVISOR_BLOCKS = {
  tr: `- verdict: "answered" (veriyle yanıtlıyorsun; görüşlü yanıt da), "not_in_data" (sorunun HİÇBİR kısmı veride yok ya da soru konuyla ilgili değil), "scenario_unavailable" (yalnız ağırlık senaryosu hesaplanamadığında).
- stance: yanıtın görüşü — "buy" (al), "add" (ekle), "wait" (bekle), "hold" (koru), "trim" (azalt), "sell" (sat), "watch" (izle); görüş gerektirmeyen düz soruda "none".
- summary: TEK cümle, en çok yirmi beş kelime: sorunun doğrudan cevabı ve görüşün. Soruyu tekrar etme, "verilere göre" diye başlama.
- reasons: gerekçe, en çok dört kısa madde (her biri en çok yirmi beş kelime, tek fikir): teknik görünüm (araç çıktısıyla, kaynağıyla), portföye etkisi, momentum, bilanço. En önemli sözü **kalın** yazabilirsin. Basit soruda boş ya da bir madde.
- plan: alım/satım ya da bütçe sorusunda hisse başına bir satır (en çok dört): symbol; lastClose (son kapanış); steps (kademe basamakları, en çok dört: level seviye, amount tutar, shares yaklaşık adet; olmayan alan ""); stop (zarar kes); target (kâr al / hedef); marks (en çok üç önemli grafik imi: label kısa ad — "Elli Günlük Ortalama", "Direnç", "Elli İki Haftalık Zirve" — ve level). Bu alanların HER BİRİ girdideki ya da bir aracın döndürdüğü yazımla AYNEN kopyalanır; yoksa "". Plan gerektirmeyen soruda boş dizi.
- shifts: "önce → sonra" değişimleri (en çok dört): label ("NVDA Ağırlığı", "En Büyük Pozisyon", "Etkin Pozisyon Sayısı"), before, after — yalnız allocation, scenario ya da yogunlasma çıktısındaki sayılarla. Yoksa boş.
- items: düz bir liste gerektiren soruda (bilanço tarihleri, seviyeler, pozisyonlar) en çok sekiz satır: symbol (yoksa ""), title (kısa etiket, Title Case — tarih ya da ad), detail (kısa cümle; saat penceresi, durum). Tarihleri girdideki yazımıyla yaz.
- paragraphs: yalnız bloklara sığmayan bir açıklama gerekiyorsa en çok iki kısa paragraf; çoğu yanıtta boş.
- risks: en çok üç kısa risk maddesi. changeMind: görüşünü neyin değiştireceği, tek cümle ya da "".
- partial: sorunun bir kısmı veride yoksa true; eksik olanı summary ya da reasons içinde tek cümleyle söyle.
- Bloklar opsiyonel: soruya gerekeni seç. Basit bir soruya summary + birkaç madde ya da items yeter; plan, shifts ve risks yalnız karar sorularında.`,
  en: `- verdict: "answered" (the data answers it; an opinionated answer too), "not_in_data" (the data covers NO part of the question, or it is off topic), "scenario_unavailable" (only when a weight scenario cannot be computed).
- stance: the answer's view — "buy", "add", "wait", "hold", "trim", "sell", "watch"; "none" for a plain question that needs no view.
- summary: ONE sentence, at most twenty-five words: the direct answer and your view. Do not restate the question, do not open with "based on the data".
- reasons: the reasoning, at most four short bullets (each at most twenty-five words, one idea): the technical picture (from tool output, attributed), the effect on the portfolio, momentum, earnings. You may put the key phrase in **bold**. Empty or one bullet for a simple question.
- plan: for a buy/sell or budget question, one row per stock (at most four): symbol; lastClose; steps (at most four: level, amount, shares — approximate share count; "" when absent); stop (stop loss); target (take profit / target); marks (at most three important chart marks: a short label — "Fifty-Day Average", "Resistance", "Fifty-Two-Week High" — and level). EVERY one of these fields is copied EXACTLY as written in the input or a tool's output; "" otherwise. An empty array when no plan is needed.
- shifts: before → after changes (at most four): label ("NVDA Weight", "Largest Position", "Effective Positions"), before, after — only with numbers from the allocation, scenario or yogunlasma output. Empty otherwise.
- items: for a question that calls for a plain list (earnings dates, levels, positions), at most eight rows: symbol ("" if none), title (a short label in Title Case — a date or a name), detail (a short sentence; time window, status). Write dates exactly as the input writes them.
- paragraphs: at most two short paragraphs, only when an explanation does not fit the blocks; empty in most answers.
- risks: at most three short risk bullets. changeMind: what would change your view, one sentence or "".
- partial: true if part of the question is not in the data; say what is missing in one sentence in summary or reasons.
- The blocks are optional: pick what the question needs. A simple question needs summary plus a few bullets or items; plan, shifts and risks only for decision questions.`,
} as const;
