/**
 * HAFTANIN BİLANÇO UFKU ve BEKLENTİ KARNESİ — saf hesap (25 Ekim). Veri
 * okuması `lib/earnings-horizon-data.ts`; burası veritabanına ve sağlayıcıya
 * dokunmuyor, `tests/calendar-visuals.test.ts` doğrudan sınıyor.
 *
 * Beklenti karnesi hisse sayfasındakiyle AYNI kural ve AYNI kaynak
 * (`getEarningsSurprises`; `UpcomingEarnings` → `karneler`): son dört
 * çeyrek, yalnız beklentisi ve gerçekleşeni bilinenler, gerçekleşen
 * beklentinin üstündeyse aşılmış. Tek çeyrek karne değil (en az iki).
 *
 * 21 Aralık 2026: ufkun ızgara, karo ve tepe cümlesi hesapları (karo
 * ölçeği, yuva tavanları, `horizonShape`/`balancedShape`, zirve günü ve
 * hücresi, `horizonLead`, günün sonucu) ufuk yeniden kurulunca kalktı
 * (sahibinin sözü: "Cok karisik ve hic gorsel durmuyo"; yeni seçim
 * `components/earnings/horizon/selection.ts` → `dayTop`). Karne turu ana
 * sayfanın kullandığı `loadHorizonKarne` için kaldı.
 */

/** Karnede en çok bu kadar çeyrek — hisse sayfasının kartıyla aynı. */
const KARNE_QUARTERS = 4;
/** Bundan az eşli çeyrekte karne basılmaz (hisse sayfasının kuralı). */
const KARNE_MIN = 2;
export type KarneMark = "beat" | "miss";

/**
 * Son dört eşli çeyrek, ESKİDEN YENİYE (soldan sağa okuma zamanla aynı).
 * Dönem "YYYY-MM-DD" dizesi; sıralama dizeyle.
 */
export function karneMarks(
  rows: readonly { period: string; epsActual: number | null; epsEstimate: number | null }[],
): KarneMark[] {
  const paired = rows
    .filter((row) => row.epsActual !== null && row.epsEstimate !== null)
    .sort((a, b) => b.period.localeCompare(a.period))
    .slice(0, KARNE_QUARTERS)
    .map((row): KarneMark => (row.epsActual! > row.epsEstimate! ? "beat" : "miss"));
  return paired.length >= KARNE_MIN ? paired.reverse() : [];
}

type HorizonWhen = "this" | "next" | "past" | "earlier" | "later";

/** Haftanın bugüne göre yeri. `thisMonday` ufkun varsayılan haftası
    (`currentWeekStart`: iş günü içinde bu hafta, hafta sonu gelecek hafta).
    Hafta sonu varsayılan "Gelecek hafta"dır; biten hafta ise "Geçen hafta"
    DEĞİL (pazar günü okur onu "bu hafta" diye de anıyor) — belirsiz kalmasın
    diye tarih aralığıyla anlatılır (`earlier`). Uzak haftalar da aralıkla. */
export function horizonWhen(monday: string, thisMonday: string, today: string): HorizonWhen {
  const weeks = Math.round((Date.parse(`${monday}T00:00:00Z`) - Date.parse(`${thisMonday}T00:00:00Z`)) / (7 * 86_400_000));
  const weekend = today < thisMonday;
  if (weeks === 0) return weekend ? "next" : "this";
  if (weeks === 1 && !weekend) return "next";
  if (weeks === -1 && !weekend) return "past";
  return weeks < 0 ? "earlier" : "later";
}

/* --------------------------------------------------------------------------
   Karne turu: kota korumalı toplama (25 Ekim, sunucu incelemesi)
   -------------------------------------------------------------------------- */

/** Aynı anda en çok bu kadar sağlayıcı çağrısı (Finnhub ücretsiz katmanı
    saniyede 30, dakikada 60; tur 30 sembole kadar çıkıyor). */
export const KARNE_CONCURRENCY = 4;

/** Bir sembolün tek turdaki sonucu: karne, "geçmiş yok" (kesin boş) ya da
    tekrar denenmesi gereken hata. `limited` yalnız 429. */
export type KarneFetch =
  | { kind: "ok"; marks: KarneMark[] }
  | { kind: "retry"; limited: boolean };

export type KarneRound = {
  marks: Record<string, KarneMark[]>;
  /** Her sembol kesin sonuçla döndü mü; yalnız tam tur önbelleğe girer. */
  complete: boolean;
  /** Turda 429 görüldü mü (çağıran soğuma başlatır). */
  limited: boolean;
  /** Sağlayıcıya giden çağrı sayısı (ölçüm ve test için). */
  calls: number;
};

/**
 * Sembolleri `concurrency` işçiyle sırayla çağırır. 429 görülünce tur
 * KESİLİR: işçiler sıradaki sembole geçmez, kalan karolar bu turda karnesiz
 * kalır ve yeni istek gitmez (hızı sınırlanmış anahtara 30 istek daha atmak
 * kotayı yalnız uzatıyor, sitenin öbür Finnhub panelleri de aynı anahtarda).
 * Hata alan sembol `[]` döner ama tur eksik sayılır.
 */
export async function runKarneRound(
  symbols: readonly string[],
  fetchOne: (symbol: string) => Promise<KarneFetch>,
  concurrency: number = KARNE_CONCURRENCY,
): Promise<KarneRound> {
  const marks: Record<string, KarneMark[]> = {};
  let next = 0;
  let calls = 0;
  let complete = true;
  let limited = false;

  async function worker(): Promise<void> {
    while (!limited && next < symbols.length) {
      const symbol = symbols[next++];
      calls += 1;
      let result: KarneFetch;
      try {
        result = await fetchOne(symbol);
      } catch {
        result = { kind: "retry", limited: false };
      }
      if (result.kind === "ok") {
        marks[symbol] = result.marks;
      } else {
        marks[symbol] = [];
        complete = false;
        if (result.limited) limited = true;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, symbols.length)) }, worker));
  for (const symbol of symbols) {
    if (!(symbol in marks)) {
      marks[symbol] = [];
      complete = false;
    }
  }
  return { marks, complete, limited, calls };
}

/** Ufkun hafta gezinmesi bugünün haftasından en çok bu kadar ileri ve geri
    gider (8 Kasım). Takvim verisi birkaç haftadan sonra seyreliyor; sınırsız
    `?hafta=` zinciri tarayıcılara boş sayfa üretirdi. */
export const HORIZON_NAV_WEEKS = 8;
