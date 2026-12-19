/**
 * Hisse sayfasının cümleleri ve işaret kararları (mobil okunabilirlik turu 3,
 * 19 Aralık 2026). Sahibinin sözü: "çok daha karmaşıklıktan uzak, daha
 * anlaşılabilir"; ORTAK kural: durumu anlatan, VERİDEN KODLA üretilen kısa
 * cümle çıplak rakamdan iyidir. Hepsi saf: girdi sayı, çıktı metin ya da
 * ölçek. Testleri `tests/stock-lines.test.ts`.
 *
 * Eşikler ekranda okunan yuvarlamaya göre seçildi: "%0,0 yükseldi" ya da
 * "zirvenin %0 altında" yazılmasın diye yuvarlanınca sıfır olan değer
 * yönsüz ("yatay", "tepede") okunur.
 */
import type { Dictionary } from "@/lib/i18n";
import { formatPercentPlain } from "@/lib/utils";

type Copy = Dictionary["stockHero"];

/** Haftalık değişim bu mutlak değerin altında "yatay" (tek basamakta %0,0). */
export const WEEK_FLAT_PCT = 0.05;
/** Piyasaya göre fark bu puandan küçükse cümleye eklenmez (gürültü). */
export const MARKET_GAP_PTS = 0.5;
/** 52 hafta ucuna bu yüzdeden yakınsa "çok yakın" (tam sayıda %0–1). */
export const NEAR_END_PCT = 1.5;

function capitalize(text: string, locale: string): string {
  if (!text) return text;
  const tag = locale === "en" ? "en-US" : "tr-TR";
  return text.charAt(0).toLocaleUpperCase(tag) + text.slice(1);
}

/** Dipten ve tepeden yüzde uzaklık; eksen çizilemiyorsa null. */
export function bandDistance(
  price: number | null,
  low: number | null,
  high: number | null,
): { fromLow: number; fromHigh: number } | null {
  if (price === null || low === null || high === null) return null;
  if (!(low > 0) || !(high > low) || price < low || price > high) return null;
  return { fromLow: ((price - low) / low) * 100, fromHigh: ((high - price) / high) * 100 };
}

/**
 * Karşılama ekranının durum cümlesi: en çok iki parça — haftanın yönü
 * (piyasadan belirgin ayrıştıysa onunla) ve 52 haftalık konum.
 * "Son 5 seansta %1,7 yükseldi, S&P 500'ün önünde; 52 haftalık zirvesinin %23 altında."
 *
 * TEKRAR YOK (19 Aralık 2026, birleştirme incelemesi 4. bulgu). Hisse
 * kahramanında yüzde hemen üstteki "5 Seans" hapında, 52 haftalık uzaklık
 * hemen alttaki şeridin cümlesinde ("Tepeye %23 uzakta…") yazılıyordu ve
 * cümle ikisini de bir kez daha okutuyordu. `weekInPill` verilince haftalık
 * parça yüzdeyi değil PİYASAYA GÖRE FARKI söyler ("Son 5 seansta S&P 500'ün
 * 2,1 puan önünde"; kıyas yoksa parça düşer); 52 haftalık konum çağıran
 * şeridi basıyorsa hiç verilmez (`fromHighPct: null`).
 */
export function heroStatusLine(
  input: {
    weekPct: number | null;
    marketWeekPct: number | null;
    fromHighPct: number | null;
    fromLowPct: number | null;
  },
  copy: Pick<Copy, "weekUp" | "weekDown" | "weekFlat" | "aheadOfMarket" | "behindMarket" | "nearHigh" | "nearLow" | "belowHigh"> &
    Partial<Pick<Copy, "vsMarketAhead" | "vsMarketBehind" | "vsMarketLevel">>,
  locale: string,
  options: { weekInPill?: boolean } = {},
): string | null {
  const parts: string[] = [];
  const { weekPct, marketWeekPct, fromHighPct, fromLowPct } = input;
  if (options.weekInPill) {
    if (
      weekPct !== null && Number.isFinite(weekPct) && marketWeekPct !== null && Number.isFinite(marketWeekPct) &&
      copy.vsMarketAhead && copy.vsMarketBehind && copy.vsMarketLevel
    ) {
      const gap = weekPct - marketWeekPct;
      const pts = new Intl.NumberFormat(locale === "en" ? "en-US" : "tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        .format(Math.abs(gap));
      parts.push(
        Math.abs(gap) < MARKET_GAP_PTS
          ? copy.vsMarketLevel
          : (gap > 0 ? copy.vsMarketAhead : copy.vsMarketBehind).replace("{pts}", pts),
      );
    }
  } else if (weekPct !== null && Number.isFinite(weekPct)) {
    const pct = formatPercentPlain(weekPct, locale, 1);
    let week =
      Math.abs(weekPct) < WEEK_FLAT_PCT
        ? copy.weekFlat
        : (weekPct > 0 ? copy.weekUp : copy.weekDown).replace("{pct}", pct);
    if (marketWeekPct !== null && Number.isFinite(marketWeekPct)) {
      const gap = weekPct - marketWeekPct;
      if (Math.abs(gap) >= MARKET_GAP_PTS) week += `, ${gap > 0 ? copy.aheadOfMarket : copy.behindMarket}`;
    }
    parts.push(week);
  }
  if (fromHighPct !== null && Number.isFinite(fromHighPct)) {
    if (fromHighPct < NEAR_END_PCT) parts.push(copy.nearHigh);
    else if (fromLowPct !== null && fromLowPct < NEAR_END_PCT) parts.push(copy.nearLow);
    else parts.push(copy.belowHigh.replace("{pct}", formatPercentPlain(fromHighPct, locale, 0)));
  }
  if (parts.length === 0) return null;
  return `${capitalize(parts.join("; "), locale)}.`;
}

/** 52 Haftalık Aralık şeridinin altındaki tek cümle. */
export function week52Line(
  distance: { fromLow: number; fromHigh: number } | null,
  copy: Pick<Copy, "bandToHigh" | "bandAtHigh" | "bandAtLow">,
  locale: string,
): string | null {
  if (!distance) return null;
  if (Math.round(distance.fromHigh) === 0) return copy.bandAtHigh;
  const high = formatPercentPlain(distance.fromHigh, locale, 0);
  if (Math.round(distance.fromLow) === 0) return copy.bandAtLow.replace("{pct}", high);
  return copy.bandToHigh.replace("{pct}", high).replace("{low}", formatPercentPlain(distance.fromLow, locale, 0));
}

export type TargetScale = {
  /** Ölçeğin uçları: en düşük/en yüksek hedef ve fiyatın en dışı. */
  min: number;
  max: number;
  /** 0–100 konumlar; uç hedef yoksa null. */
  low: number | null;
  high: number | null;
  mean: number;
  price: number;
  /** Ortalama hedefin fiyata göre yüzdesi. */
  upside: number;
};

/**
 * Analist Hedefleri ölçeği: fiyat, ortalama, en düşük ve en yüksek hedef
 * AYNI eksende. Fiyat hedef aralığının dışındaysa eksen onu da kapsar,
 * im uçta asılı kalmaz. Hedef ya da fiyat yoksa ölçek çizilmez.
 */
export function targetScale(input: {
  price: number | null;
  mean: number | null;
  low: number | null;
  high: number | null;
}): TargetScale | null {
  const { price, mean } = input;
  if (price === null || mean === null || !(price > 0) || !(mean > 0)) return null;
  const low = input.low !== null && input.low > 0 ? input.low : null;
  const high = input.high !== null && input.high > 0 && (low === null || input.high > low) ? input.high : null;
  const values = [price, mean, ...(low !== null ? [low] : []), ...(high !== null ? [high] : [])];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < max * 0.02) {
    /* Hepsi aynı noktadaysa (tek hedef, fiyat ona eşit) eksen ±%5 açılır. */
    min = min * 0.95;
    max = max * 1.05;
  }
  const at = (value: number) => ((value - min) / (max - min)) * 100;
  return {
    min,
    max,
    low: low !== null ? at(low) : null,
    high: high !== null ? at(high) : null,
    mean: at(mean),
    price: at(price),
    upside: ((mean - price) / price) * 100,
  };
}

/** Potansiyel cümlesi — yön metinde, renk yalnız işaretten. */
export function targetLine(
  upside: number,
  copy: Pick<Copy, "targetUp" | "targetDown" | "targetFlat">,
  locale: string,
): string {
  if (Math.abs(upside) < 0.5) return copy.targetFlat;
  return (upside > 0 ? copy.targetUp : copy.targetDown).replace("{pct}", formatPercentPlain(upside, locale, 1));
}

export type AverageRow = { window: number; value: number; distance: number; side: "above" | "below" };

/**
 * Fiyatın her ortalamaya göre yeri ve uzaklığı. Uzaklık ortalamaya göre
 * yüzde: (fiyat − ortalama) / ortalama. Eşitlik "üstünde" sayılır (fiyat
 * ortalamanın altına inmedi).
 */
export function averageRows(
  price: number | null,
  averages: readonly { window: number; value: number | null }[],
): AverageRow[] {
  if (price === null || !(price > 0)) return [];
  return averages
    .filter((a): a is { window: number; value: number } => a.value !== null && a.value > 0)
    .map((a) => {
      const distance = ((price - a.value) / a.value) * 100;
      return { window: a.window, value: a.value, distance, side: distance >= 0 ? "above" : "below" };
    });
}

/**
 * Uzun şirket tanıtımı: ilk cümle görünür, devamı açılır. Tek cümleyse ya da
 * ilk cümle metnin çoğunu tutuyorsa (kalan 40 karakterden kısa) bölünmez.
 */
export function splitIntro(text: string | null | undefined): { lead: string; rest: string | null } {
  const clean = (text ?? "").trim();
  if (!clean) return { lead: "", rest: null };
  const match = clean.match(/^(.+?[.!?])\s+(?=\p{Lu}|\d)/u);
  if (!match) return { lead: clean, rest: null };
  const lead = match[1]!;
  const rest = clean.slice(match[0].length).trim();
  if (rest.length < 40) return { lead: clean, rest: null };
  return { lead, rest };
}

/**
 * Tabana oturan çubukların yüksekliği (yüzde): sıfırdan değere, ölçek en
 * büyük değer. Negatif ya da eksik değer çubuk çizmez (null).
 */
export function baseBars(values: readonly (number | null)[]): (number | null)[] {
  const peak = Math.max(0, ...values.filter((v): v is number => v !== null && v > 0));
  if (!(peak > 0)) return values.map(() => null);
  return values.map((v) => (v !== null && v > 0 ? Math.max(2, (v / peak) * 100) : null));
}

/**
 * Sıfır çizgisinden iki yana açılan seans çubuğunun yarı genişliği (0–50):
 * ölçek beş seansın en büyük mutlak değişimi, taban en az %0,5 (sakin bir
 * haftada %0,1'lik gün tam çubuk gibi görünmesin).
 */
export function sessionHalfWidths(changes: readonly number[]): number[] {
  const peak = Math.max(0.5, ...changes.map((c) => Math.abs(c)));
  return changes.map((c) => (Math.abs(c) / peak) * 50);
}

/**
 * Hareketli ortalamaların tek cümlelik özeti (29 Kasım 2026'da panelde satır
 * içiydi; 19 Aralık 2026'da teste girsin diye buraya taşındı, metin aynı).
 * "Fiyat 200 günlük ortalamanın üstünde, 50 ve 100 günlüğün altında."
 */
export function averagesSentence(
  rows: readonly Pick<AverageRow, "window" | "side">[],
  copy: Pick<Dictionary["stockVisuals"], "maAboveAll" | "maBelowAll" | "maAbove" | "maBelow" | "maBelowLead" | "maJoin" | "maSep">,
): string | null {
  if (rows.length === 0) return null;
  const up = rows.filter((r) => r.side === "above");
  const down = rows.filter((r) => r.side === "below");
  const days = (list: typeof rows) => list.map((r) => String(r.window)).join(copy.maJoin);
  if (rows.length === 3 && down.length === 0) return copy.maAboveAll;
  if (rows.length === 3 && up.length === 0) return copy.maBelowAll;
  return (
    [
      up.length > 0 ? copy.maAbove.replace("{list}", days(up)) : null,
      down.length > 0 ? (up.length > 0 ? copy.maBelow : copy.maBelowLead).replace("{list}", days(down)) : null,
    ]
      .filter(Boolean)
      .join(copy.maSep) + "."
  );
}
