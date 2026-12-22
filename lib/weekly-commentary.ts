import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { numbersGrounded } from "@/lib/ai-grounding";
import { claudeKey } from "@/lib/claude-key";
import { fallbackParams, jsonFormat, ownerModel, resendOnSchemaMiss, structuredOutput } from "@/lib/claude-models";
import { GROUNDING, NUMBERS, UNTRUSTED_NEWS, VOICE } from "@/lib/claude-prompt-rules";
import type { Locale } from "@/lib/i18n/config";
import { emailPercent } from "@/lib/notify-emails";
import type { DigestData } from "@/lib/weekly-digest";

/**
 * PAZAR ÖZETİNİN YORUMU (17 Ekim) — postanın iki bölüm bandının altındaki
 * kısa paragraflar: geride kalan hafta ve yeni hafta. Claude yazar, YALNIZ
 * postanın kendi verisinden (endeks yüzdeleri, bilanço karnesi, haber
 * başlıkları, takvim). Sahibinin isteği: "geçen haftanın özeti, bu hafta
 * bizi ne bekliyor — bir yazı".
 *
 * YAZMA KATMANI KURALI (CLAUDE.md "Veri dürüstlüğü"): posta gidince geri
 * alınamaz. Bu yüzden:
 * - Modele yalnız postada basılan sayılar BİÇİMLENMİŞ hâlde verilir; model
 *   hesap yapmaz, yeni sayı üretmez.
 * - Çıktıdaki her sayı girdide geçmek ZORUNDA (`numbersGrounded`, lib/ai-grounding.ts); geçmeyen
 *   tek bir sayı yorumu düşürür. Posta yorumsuz da eksiksiz.
 * - Fiyat yönü tahmini, öneri ve "yatırım tavsiyesi" dili yasak; postada
 *   ayrıca "Claude ile yazıldı" künyesi var.
 *
 * Dil başına haftada BİR çağrı: süreç önbelleği hafta + dil anahtarıyla;
 * saatlik tekrar koşuları aynı metni kullanır (alıcılar arasında fark yok).
 * Maliyet: Opus 5.6'da ~3K giriş + ~400 çıkış jetonu ≈ 0,02 $.
 */

type DigestCommentary = { past: string; ahead: string };

const Schema = z.object({ past: z.string(), ahead: z.string() });

const SYSTEM = {
  tr: `Açılış Zili'nin pazar özeti postası için kısa bir hafta yorumu yazıyorsun. Okur, ABD borsalarını Türkçe takip eden bireysel yatırımcı.

İki paragraf yaz:
- past: geride kalan haftanın hikâyesi — öne çıkan haberler ve büyük şirketlerin bilançoları önde, endeksler bağlam olarak. Şirketleri adıyla an; kaç şirketin açıkladığını ya da beklentiyi aştığını SAYMA. En çok 70 kelime.
- ahead: yeni haftada nelere dikkat edileceği — hangi gün hangi büyük şirket açıklıyor, önemli veriler. Şirketleri adıyla an; günlük şirket sayısı verme. En çok 60 kelime.

Kurallar:
- ${GROUNDING.tr}
- ${NUMBERS.tr}
- ${UNTRUSTED_NEWS.tr}
- Fiyat ya da endeks yönü tahmini yapma, al/sat/tut önerme, "fırsat" deme. Neyin izleneceğini söyle, ne olacağını değil.
- ${VOICE.tr} Başlık ve madde işareti yok. "Sen" diye hitap edebilirsin.
- Bir bölüm için veri yoksa o paragrafı kısa tut ve veri yokluğunu uydurma bir anlatıyla doldurma.`,
  en: `You write a short weekly commentary for Açılış Zili's Sunday digest email. The reader is an individual investor following US markets.

Write two paragraphs:
- past: the story of the week behind — the key headlines and the big companies' earnings first, the indices as context. Name the companies; do NOT count how many reported or beat. At most 70 words.
- ahead: what to watch in the week ahead — which big company reports on which day, and key data. Name the companies; no per-day company counts. At most 60 words.

Rules:
- ${GROUNDING.en}
- ${NUMBERS.en}
- ${UNTRUSTED_NEWS.en}
- No predictions of price or index direction, no buy/sell/hold advice, no "opportunity". Say what to watch, not what will happen.
- ${VOICE.en} No headings or bullet points. Address the reader as "you" if needed.
- If a section has no data, keep that paragraph short and do not fill the gap with invented narrative.`,
} as const;

/** Postada basılan biçimle aynı: model bu metinleri görür, sayıları buradan kopyalar. */
function payloadOf(data: DigestData) {
  const pct = (value: number, digits = 2) => emailPercent(value, data.locale, digits);
  const day = (date: string) =>
    new Intl.DateTimeFormat(data.locale === "en" ? "en-US" : "tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(`${date}T12:00:00Z`),
    );
  return {
    pastWeek: `${day(data.pastMonday)} – ${day(data.pastFriday)}`,
    indices: data.indices.map((i) => ({ name: i.label, weeklyChange: pct(i.changePct), dailySteps: i.steps.map((s) => `${day(s.date)}: ${pct(s.changePct)}`) })),
    reported: data.reported.map((r) => ({
      symbol: r.symbol,
      name: r.name,
      weeklyStockChange: r.week ? pct(r.week.changePct, 1) : null,
      eps: r.eps ? { verdict: r.eps.direction, surprise: r.eps.ratio !== null ? pct(r.eps.ratio * 100, 1) : null } : null,
      revenue: r.revenue ? { verdict: r.revenue.direction, surprise: r.revenue.ratio !== null ? pct(r.revenue.ratio * 100, 1) : null } : null,
    })),
    weeklyBrief: data.brief?.headline ?? null,
    headlines: [...data.stories, ...data.news].map((l) => l.title),
    nextWeek: `${day(data.thisMonday)} – ${day(data.thisFriday)}`,
    earningsAhead: data.aheadFailed
      ? null
      : data.ahead.map((d) => ({ day: day(d.date), marketClosed: d.closed, largest: d.items.map((i) => (i.name ? `${i.name} (${i.symbol})` : i.symbol)) })),
    keyData: data.eventsFailed ? null : data.events.map((e) => ({ day: day(e.date), time: e.time, title: e.title })),
    nextKeyDataAfterThisWeek: data.nextEvent ? { day: day(data.nextEvent.date), title: data.nextEvent.title } : null,
  };
}

const cache = new Map<string, DigestCommentary | null>();
/** Yorumun toplam süresi; yeniden gönderim de bunun içinde. */
const TIMEOUT_MS = 90_000;

export async function weeklyCommentary(data: DigestData): Promise<DigestCommentary | null> {
  const key = `${data.locale}:${data.thisMonday}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const apiKey = claudeKey();
  if (!apiKey) return null;
  const input = JSON.stringify(payloadOf(data));
  const result = await write(apiKey, data.locale, input);
  /* Yalnız başarı önbelleğe girer: düşen çağrı sonraki saatlik koşuda
     yeniden denensin (o koşuda kalan alıcılar yorumu alır). */
  if (result && !data.pastFailed && !data.aheadFailed) cache.set(key, result);
  return result;
}

async function write(apiKey: string, locale: Locale, input: string): Promise<DigestCommentary | null> {
  try {
    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: TIMEOUT_MS });
    /* Reddetmede sunucu tarafı yedek model (fallbacks "default"): finans
       metni nadiren takılır ama takılırsa yorum yine yazılsın. Şemaya
       uymayan yanıt bir kez yeniden gönderilir (lib/claude-models.ts). */
    const model = ownerModel();
    const response = await resendOnSchemaMiss(
      (timeout, resend) =>
        client.beta.messages.create(
          {
            model,
            /* 4000 → 8000 (22 Aralık): düşünme ve atılan şema denemesi de bu
               tavana sayılır; ücret kullanılan jetona, tavana değil. */
            max_tokens: 8000,
            ...fallbackParams(model),
            system: SYSTEM[locale],
            output_config: { effort: "medium", format: jsonFormat(Schema) },
            messages: [{ role: "user", content: input }],
          },
          { timeout, ...(resend ? { maxRetries: 0 } : {}) },
        ),
      TIMEOUT_MS,
    );
    const raw = structuredOutput(Schema, response);
    if (!raw) {
      console.error(`[haftalık yorum] çıktı yok (${response.stop_reason})`);
      return null;
    }
    const out = { past: raw.past.trim(), ahead: raw.ahead.trim() };
    if (!out.past || !out.ahead) return null;
    if (!numbersGrounded(`${out.past} ${out.ahead}`, input)) {
      console.error("[haftalık yorum] girdide olmayan sayı — yorum düşürüldü");
      return null;
    }
    return out;
  } catch (error) {
    console.error(`[haftalık yorum] yazılamadı: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
