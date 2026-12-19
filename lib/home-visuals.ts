import { sentimentBand } from "@/lib/sentiment";
import { directionOf, type Direction } from "@/lib/utils";

/**
 * Ana sayfanın üç bölümünün okuma kararları — Piyasa Nabzı göstergesinin
 * hangi TARAFTA olduğu, Dünya Piyasaları'nın bölge grupları ve bilanço
 * analizindeki ölçü haplarının yönü (19 Aralık 2026, telefon turu 3;
 * sahibinin sözü: "yazılar anlaşılabilir değil", "daha görsel, daha
 * anlaşılabilir"). Düz modül: sunucu bileşenleri ve testler
 * (`tests/home-visuals.test.ts`) okuyor.
 */

/* --------------------------------------------------------------------------
   Piyasa Nabzı: gösterge hangi tarafta
   -------------------------------------------------------------------------- */

export const PULSE_MAX = 100;

export type PulseSide = "fear" | "neutral" | "appetite";

/** Puanı 0–100'e kırpar; sayı olmayan değer ortaya (50) düşer. */
export function clampPulse(score: number): number {
  if (!Number.isFinite(score)) return PULSE_MAX / 2;
  return Math.min(PULSE_MAX, Math.max(0, score));
}

/**
 * Alt göstergenin tarafı — GENEL PUANIN BANTLARIYLA AYNI KURAL
 * (`SENTIMENT_BANDS`, lib/sentiment.ts): 45'in altı korku, 55 ve üstü
 * iştah, arası ortada. Eski satır rengi 50'den bölüyordu (`score >= 50`):
 * 54 yeşil, 45 kırmızı yazıyordu, oysa yay ikisini de "Nötr" bandında
 * gösteriyordu; sahibi "kırmızı/yeşil neye göre" diye sordu. Şimdi yaydaki
 * renk ile satırdaki renk aynı sorunun cevabı.
 */
export function pulseSide(score: number): PulseSide {
  const tone = sentimentBand(clampPulse(score)).tone;
  return tone === "down" ? "fear" : tone === "up" ? "appetite" : "neutral";
}

/**
 * Satırın okunuşu: imde yazan puan ve tarafı AYNI sayıdan. Taraf ham puandan
 * seçilince sınırda ayrışıyordu (19 Aralık 2026, birleştirme incelemesi):
 * 54,6 imde "55" yazıp "Ortada", 44,6 imde "45" yazıp "Korku Tarafında"
 * diyordu. Taraf artık GÖSTERİLEN yuvarlanmış puandan: 55 iştah, 45 orta
 * (bantlar `SENTIMENT_BANDS`: 45'in altı korku, 55 ve üstü iştah).
 */
export function pulseReading(score: number): { shown: number; side: PulseSide } {
  const shown = Math.round(clampPulse(score));
  return { shown, side: pulseSide(shown) };
}

/** Tarafın yön rengi: korku `down`, iştah `up`, orta nötr. */
export function pulseTone(side: PulseSide): Direction {
  return side === "fear" ? "down" : side === "appetite" ? "up" : "flat";
}

/* --------------------------------------------------------------------------
   Dünya Piyasaları: bölge grupları ve değer durumu
   -------------------------------------------------------------------------- */

export type WorldRegion = "europe" | "asia" | "other";

/**
 * Ülke fonlarının bölgesi. Türkiye MSCI'da Avrupa (gelişen Avrupa)
 * sepetinde; Avrupa grubu önce gelir, Türkiye grubun başında (okurun
 * kendi piyasası, `WORLD_MARKETS` sırası). Listeye yeni fon eklenip burada
 * unutulursa "other" grubunda görünür, kaybolmaz.
 */
const REGION_OF: Record<string, WorldRegion> = {
  TUR: "europe",
  EWG: "europe",
  EWJ: "asia",
  EWY: "asia",
  MCHI: "asia",
};
const REGION_ORDER: readonly WorldRegion[] = ["europe", "asia", "other"];

export function worldRegionOf(symbol: string): WorldRegion {
  return REGION_OF[symbol] ?? "other";
}

/** Satırları bölgeye göre gruplar; grup içinde gelen sıra korunur, boş grup düşer. */
export function groupWorldByRegion<T extends { symbol: string }>(rows: readonly T[]): { region: WorldRegion; rows: T[] }[] {
  return REGION_ORDER.map((region) => ({ region, rows: rows.filter((row) => worldRegionOf(row.symbol) === region) })).filter(
    (group) => group.rows.length > 0,
  );
}

export type WorldValueState = "live" | "lastClose" | "missing";

/**
 * Karonun değeri ne söylüyor. Değeri olmayan ülke SATIRDAN DÜŞMEZ:
 * eski panel kotasyonu dönmeyen fonu listeden siliyordu, telefonda iki
 * karo boş görünüyordu (sahibinin ekranı, 19 Aralık). Artık satır yerinde
 * kalır, değer yerine sakin "Veri Yok".
 */
export function worldValueState(changePct: number | null | undefined, lastClose: boolean): WorldValueState {
  if (changePct === null || changePct === undefined || !Number.isFinite(changePct)) return "missing";
  return lastClose ? "lastClose" : "live";
}

/* --------------------------------------------------------------------------
   Bilanço analizi: ölçü hapının yönü
   -------------------------------------------------------------------------- */

/**
 * Hapın rengi YAZILAN sayıdan: ekranda "%0,0" görünen değer yeşil ya da
 * kırmızı boyanmaz (`ChangePill` ile aynı kural). `digits` yazılan
 * ondalık basamak sayısı.
 */
export function figureTone(value: number | null | undefined, digits: number): Direction {
  if (value === null || value === undefined || !Number.isFinite(value)) return "flat";
  const factor = 10 ** digits;
  const shown = Math.round(Math.abs(value) * factor) / factor;
  return shown === 0 ? "flat" : directionOf(value);
}
