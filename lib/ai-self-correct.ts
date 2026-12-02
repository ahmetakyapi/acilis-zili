import type { Locale } from "@/lib/i18n/config";

/**
 * BİR KEZ KENDİNİ DÜZELTME (2 Aralık 2026, sahibinin isteği: "çok daha zeki
 * olsun, gerçek bir sohbet deneyimi sunsun"). Sayı denetimi
 * (lib/ai-grounding.ts) metinde girdide geçmeyen tek bir rakam dizisi
 * bulursa metni düşürür. Danışmanla sohbette bu, ödenmiş ama basılmamış bir
 * yanıt ve okura "doğrulanamadı" demekti; çoğu zaman tek bir masum sayı
 * ("üç kademe" yerine rakamla, kendi yuvarladığı bir tutar) yüzünden.
 *
 * Artık AYNI istekte modele denetimden geçmeyen sayılar listelenip yalnız
 * verilen sayılarla yeniden yazması istenir — EN ÇOK BİR kez. Denetim
 * GEVŞEMEZ: ikinci yanıt da aynı denetimden geçer; o da düşerse eski
 * davranış ("doğrulanamadı", hak düşmez) kalır. Yalnız sayı denetiminden
 * düşen yanıt yeniden denenir: boş yanıt ya da tavsiye kalıbı yeniden
 * yazdırılmaz (tavsiye denetimi üyede kesin çizgi, pazarlık konusu değil).
 *
 * MALİYET: ikinci çağrı ortak bütçeden düşer (`callClaude` → `reserveCall`,
 * lib/claude-budget.ts), okurun günlük soru hakkından düşmez (hak yanıt
 * başına bir kez). Çağıran yollar: lib/portfolio-question.ts (sahibin
 * sohbeti), lib/portfolio-advisor.ts (danışman notu).
 *
 * Saf modül (çağrı dışarıdan verilir); testi tests/ai-self-correct.test.ts.
 */

export type SelfCorrectVerdict<A> =
  | { ok: true; value: A }
  /** `missing`: denetimden geçmeyen sayılar; `retryable`: sayı denetimi mi düşürdü. */
  | { ok: false; reason: string; missing: string[]; retryable: boolean };

export const MAX_SELF_CORRECTIONS = 1;

/** Yeniden deneme kararı: yalnız sayı denetimi, eksik sayı listesi dolu ve hak kaldıysa. */
export function shouldRetry(verdict: SelfCorrectVerdict<unknown>, attempt: number, max = MAX_SELF_CORRECTIONS): boolean {
  return !verdict.ok && verdict.retryable && verdict.missing.length > 0 && attempt < max;
}

/** Listede en çok kaç sayı (uzun liste istemi şişirir; ilk birkaçı yeter). */
const LISTED = 12;

/**
 * Modele giden düzeltme notu. Sayılar tırnakla ve tekrarsız; not yalnız
 * neyin düştüğünü ve kuralı söyler, yeni sayı önermez.
 */
export function correctionMessage(missing: readonly string[], locale: Locale, options: { readerNumbers?: boolean } = {}): string {
  const list = [...new Set(missing)].slice(0, LISTED).map((n) => `"${n}"`).join(", ");
  /* Okurun sayıları yalnız sahipte izinli (lib/ai-grounding.ts → `withReaderNumbers`). */
  const readerEn = options.readerNumbers ? " (or in the reader's own words)" : "";
  const readerTr = options.readerNumbers ? " (ya da okurun kendi sözlerinde)" : "";
  return locale === "en"
    ? `Your previous answer was rejected by the number check: these numbers do not appear in the supplied input: ${list}. Rewrite the whole answer in the same JSON format. Use only numbers that appear in the input exactly as formatted there${readerEn}; do not compute, round or convert anything yourself. Where you need a count or a period, write it in words; where you need an amount, level or share the input does not give, describe it without a number. Keep the same view and structure.`
    : `Önceki yanıtın sayı denetiminden düştü: şu sayılar verilen girdide geçmiyor: ${list}. Yanıtın tamamını aynı JSON biçiminde yeniden yaz. Yalnız girdide${readerTr} geçen sayıları, oradaki yazımıyla aynen kullan; kendin hesap yapma, yuvarlama, çevirme. Adet ya da süre gerekiyorsa yazıyla yaz; girdide olmayan bir tutar, seviye ya da pay gerekiyorsa sayısız anlat. Görüşün ve yapın aynı kalsın.`;
}

export type SelfCorrectResult<T, A> =
  | { ok: true; value: A; out: T; attempts: number }
  | { ok: false; reason: string; missing: string[]; out: T | null; attempts: number };

/**
 * Çağrı → denetim → (gerekirse) bir düzeltme çağrısı → denetim. `first` ve
 * `retry` modeli çağırır (null: çıktı yok); `judge` çıktıyı denetler.
 * `retry` atarsa (ör. ortak bütçe bitti) ilk reddin kendisi döner: okur
 * "doğrulanamadı" görür, "bütçe doldu" değil — ilk yanıt zaten ödendi.
 */
export async function selfCorrect<T, A>(options: {
  first: () => Promise<T | null>;
  retry: (previous: T, missing: string[]) => Promise<T | null>;
  judge: (out: T) => SelfCorrectVerdict<A>;
  max?: number;
}): Promise<SelfCorrectResult<T, A>> {
  const max = options.max ?? MAX_SELF_CORRECTIONS;
  const initial: T | null = await options.first();
  let attempts = 1;
  if (initial === null) return { ok: false, reason: "no-output", missing: [], out: null, attempts };
  let out: T = initial;
  let verdict = options.judge(out);
  let retries = 0;
  while (shouldRetry(verdict, retries, max) && !verdict.ok) {
    retries += 1;
    let next: T | null;
    try {
      next = (await options.retry(out, verdict.missing)) as T | null;
    } catch {
      break;
    }
    attempts += 1;
    if (next === null) break;
    out = next;
    verdict = options.judge(out);
  }
  return verdict.ok
    ? { ok: true, value: verdict.value, out, attempts }
    : { ok: false, reason: verdict.reason, missing: verdict.missing, out, attempts };
}
