import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { finalText, type LoopResponse } from "./ai-tool-loop";

/**
 * SİTE İÇİ MODELLER VE ŞEMALI YANITIN ORTAK KURALI (22 Aralık 2026,
 * sahibinin isteği: "site içi çağrıları da 5.6'ya geçir"). Varsayılan
 * kimlikler, yedek model listesi ve şemaya uymayan yanıtın ele alınışı üç
 * SDK yolunda ayrı ayrı yazılıydı; model değişince üçü ayrışmasın diye tek
 * yerde. SDK çağrısı burada YAPILMAZ, yol sayısı artmaz
 * (.claude/rules/site-ici-claude.md).
 *
 * Çeviri burada değil: Haiku ailesinde yeni sürüm yok (lib/translate.ts).
 * Testi tests/claude-models.test.ts.
 */

/** Notlar ve Claude analizi. */
export const SONNET_MODEL = "claude-sonnet-5-6";
/** Sahibin danışman yolları ve pazar özeti yorumu. Opus 5.6 kuruluşta 30 günlük
    veri saklama ister; sıfır saklamada API 400 döner, o durumda
    `CLAUDE_OWNER_MODEL=claude-opus-5-5` ile dönülür. */
export const OPUS_MODEL = "claude-opus-5-6";
/** `OPUS_MODEL` kullanan BÜTÜN yolların modeli; `CLAUDE_OWNER_MODEL` hepsini birden değiştirir. */
export const ownerModel = () => process.env.CLAUDE_OWNER_MODEL?.trim() || OPUS_MODEL;

/* Reddetmede sunucu tarafı yedek model yalnız bu modellerde var. */
const FALLBACK_MODELS = new Set([
  SONNET_MODEL,
  OPUS_MODEL,
  "claude-fable-5-2",
  "claude-sonnet-5-5",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-fable-5-1",
]);

/** Güvenlik reddi aynı çağrı içinde yedek modelle sürsün; desteklemeyen modelde alan gönderilmez. */
export const fallbackParams = (model: string) =>
  FALLBACK_MODELS.has(model) ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : {};

/**
 * Yalnız JSON şeması, SDK'nın ayrıştırıcısı OLMADAN. Ayrıştırıcı `stop_reason`a
 * bakmadan metni okuyor ve yarım kalan JSON'da atıyor (araçlı yolun ara
 * turunda metin zaten JSON olmayabilir); oysa yarım yanıtta da
 * önce neden durduğuna bakılmalı (yeniden gönderim, kullanım kaydı).
 */
export const jsonFormat = (schema: z.ZodType): Anthropic.Beta.BetaJSONOutputFormat => ({ type: "json_schema", schema: betaZodOutputFormat(schema).schema });

type Stopped = { stop_reason: string | null };
type WithContent = Stopped & { content: readonly { type: string }[] };

/**
 * Opus/Sonnet 5.6: çıktı şemaya hiç oturmazsa yanıt HTTP 200 ve bu nedenle
 * gelir; içeriği boş ya da yarımdır, araç çağrıları çalıştırılmaz. SDK bunu
 * hata saymaz (tip listesinde de henüz yok, o yüzden dize karşılaştırması).
 */
export const schemaMissed = (response: Stopped) => response.stop_reason === "schema_enforcement_failed";

/**
 * Şemaya uymayan yanıtı EN ÇOK BİR kez yeniden gönderir; aynı istek ikinci
 * seferde tutabiliyor. `totalMs` iki denemenin ORTAK süresidir: ikincisi
 * yalnız kalan süreyi alır, yani yeniden gönderim çağıranın süre sınırını
 * (rota ve vekil sunucu zaman aşımı) büyütmez. Kalan süre ilk denemenin
 * sürdüğünden azsa hiç gönderilmez: yarıda kesilen ücretli çağrı boşa para.
 * İkinci deneme atarsa (ortak bütçe bitti, kesinti) ilk yanıt döner; onu
 * çağıran "çıktı yok" sayar.
 */
export async function resendOnSchemaMiss<R extends Stopped>(
  send: (timeoutMs: number, resend: boolean) => Promise<R>,
  totalMs: number,
  now: () => number = Date.now,
): Promise<R> {
  const started = now();
  const first = await send(totalMs, false);
  if (!schemaMissed(first)) return first;
  const spent = now() - started;
  const left = totalMs - spent;
  console.warn(`[claude] yanıt şemaya uymadı${left < spent ? "; yeniden gönderecek süre yok" : "; bir kez yeniden gönderiliyor"}`);
  if (left < spent) return first;
  try {
    return await send(left, true);
  } catch {
    return first;
  }
}

/**
 * Şemalı yanıtın verisi. Yalnız `end_turn` okunur (ret, kesik ve şemaya
 * uymayan yanıt null); JSON son metin bloğundadır, düşünme ve yedek model
 * blokları atlanır.
 */
export function structuredOutput<T extends z.ZodType>(schema: T, response: WithContent | null): z.infer<T> | null {
  if (!response || response.stop_reason !== "end_turn") return null;
  const text = finalText(response as LoopResponse);
  if (!text) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
