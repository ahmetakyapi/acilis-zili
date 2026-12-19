import { zoneDateKey } from "@/lib/session-clock";

/**
 * ZİL CÜMLESİNİN SAF PARÇALARI (BellLine.tsx; 19 Aralık 2026).
 *
 * Telefonda geri sayımın altında iki karo duruyordu ("Açılış Zili 21 Ara
 * 17:30 TR 09:30 NY" ve kapanışın aynısı); okur sayacın NE ZAMAN biteceğini
 * iki kutudan toplayıp çıkarıyordu. Artık tek cümle: "Pazartesi 17:30'da
 * Çalıyor". Türkçede saat ekiyle okunur, ek sayının OKUNUŞUNA uyar:
 * 17:30 "on yedi otuz" → 'da, 17:00 "on yedi" → 'de, 23:00 "yirmi üç" →
 * 'te, 00:00 "sıfır" → 'da. Okunan son sözcük dakika (sıfır değilse) ya da
 * saat; sözcüğün son ünlüsü ve sert sessizi eki seçer.
 */
const UNIT_SUFFIX = ["da", "de", "de", "te", "te", "te", "da", "de", "de", "da"] as const; // sıfır, bir … dokuz
const TEN_SUFFIX = ["da", "da", "de", "da", "ta", "de"] as const; // (sıfır), on, yirmi, otuz, kırk, elli

export type TrLocative = "da" | "de" | "ta" | "te";

/** "17:30" → "da", "23:00" → "te". Geçersiz girdide nötr "da". */
export function trLocative(hhmm: string): TrLocative {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return "da";
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const spoken = minutes !== 0 ? minutes : hours;
  if (spoken === 0) return "da";
  const unit = spoken % 10;
  return unit !== 0 ? UNIT_SUFFIX[unit]! : TEN_SUFFIX[Math.floor(spoken / 10)] ?? "da";
}

/**
 * Zilin okuyucunun takviminde kaç gün ötede olduğu (0 bugün, 1 yarın).
 * 24 saatlik farktan değil takvim gününden: kışın 16:00 ET kapanışı 00:00
 * TR'ye, yani TR okuyucu için "Yarın"a düşer (BellLedger ile aynı kural).
 */
export function bellDaysAway(at: Date, nowMs: number, zone: string): number {
  return Math.round(
    (Date.parse(`${zoneDateKey(at, zone)}T00:00:00Z`) -
      Date.parse(`${zoneDateKey(new Date(nowMs), zone)}T00:00:00Z`)) /
      86_400_000,
  );
}
