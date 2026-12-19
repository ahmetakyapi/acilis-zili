/**
 * Bilanço karnesinin görsel katmanı — saf mantık (25 Ekim görsel zirve).
 *
 * Sayfa ve analiz listesi buradan okuyor; hiçbir fonksiyon veri UYDURMAZ.
 * Çizilen her sayı kaydın kendisinde ya yapısal alan (`eps_surprise_pct`,
 * `reaction_pct`) ya da rutinin yazdığı künye metni ("Beklenti 63,4 Mr $")
 * olarak duruyor; okunamayan ya da eksik alan `null` döner ve çağıran o
 * görseli HİÇ basmaz (CLAUDE.md "Veri dürüstlüğü" 1-2).
 *
 * "use client" DEĞİL: sunucu bileşenleri de, istemci tablosu da okuyor.
 */

/* ---------------------------------------------------------------------------
   Para künyesi okuyucu

   Kapaktaki öncü ölçülerin değeri ve notu SERBEST METİN ("64,60 Mr $",
   "$64.60B"; not "Beklenti 63,4 Mr $ · %1,9 Aştı"). Beklenti çizgisi için
   iki sayıyı aynı birime çevirmek gerekiyor. Okuyucu yalnızca iki kalıbı
   tanıyor; başka bir yazım `null` ve çizgi basılmıyor.
   --------------------------------------------------------------------------- */

const TR_SCALE: Record<string, number> = { Bin: 1e3, Mn: 1e6, Mr: 1e9, T: 1e12 };
const EN_SCALE: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

/** Kayan nokta artığı temizlenir: 64,6 × 1e9 = 64599999999,99999 olmasın. */
const scaled = (value: number, scale: number) => Number((value * scale).toPrecision(12));

/** "64,60 Mr $" · "−2,12 Mr $" · "3,83 $" · "$64.60B" · "−$2.12B" → dolar. */
export function parseMoneyFigure(text: string | null | undefined): number | null {
  if (!text) return null;
  const clean = text.replace(/ | /g, " ").trim();
  /* Türkçe: ondalık virgül, binlik nokta, birim sayının arkasında. */
  const tr = /^([−-])?\s*(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?\s*(Bin|Mn|Mr|T)?\s*\$$/.exec(clean);
  if (tr) {
    const whole = tr[2].replace(/\./g, "");
    const value = scaled(Number(`${whole}.${tr[3] ?? "0"}`), tr[4] ? TR_SCALE[tr[4]] : 1);
    return Number.isFinite(value) ? (tr[1] ? -value : value) : null;
  }
  /* İngilizce: ondalık nokta, binlik virgül, simge önde, birim bitişik. */
  const en = /^([−-])?\s*\$(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d+))?\s*([KMBT])?$/.exec(clean);
  if (en) {
    const whole = en[2].replace(/,/g, "");
    const value = scaled(Number(`${whole}.${en[3] ?? "0"}`), en[4] ? EN_SCALE[en[4]] : 1);
    return Number.isFinite(value) ? (en[1] ? -value : value) : null;
  }
  return null;
}

/** Künyedeki açık beklenti sayısı — yalnızca "Beklenti 63,4 Mr $" / "Estimate $63.4B". */
export function expectedFromNote(note: string | null | undefined): { text: string; value: number } | null {
  if (!note) return null;
  const clean = note.replace(/ | /g, " ");
  const match =
    /Beklenti\s+([−-]?\d[\d.,]*\s*(?:Bin|Mn|Mr|T)?\s*\$)/.exec(clean) ??
    /(?:Estimate|Expected|Consensus)\s+([−-]?\$\d[\d.,]*[KMBT]?)/i.exec(clean);
  if (!match) return null;
  const value = parseMoneyFigure(match[1]);
  return value === null ? null : { text: match[1].trim(), value };
}

/* ---------------------------------------------------------------------------
   Madde başlığı

   Güçlü yön / risk maddeleri tek cümle. Rutin bir kısmını "baş; açıklama"
   kalıbında yazıyor — o zaman baş kısa başlık olur, kalan açıklama. Kalıp
   yoksa başlık UYDURULMAZ: madde tek parça kalır.
   --------------------------------------------------------------------------- */

const LEAD_MIN = 8;
const LEAD_MAX = 96;

export function splitPoint(text: string): { lead: string | null; rest: string } {
  const trimmed = text.trim();
  for (const sep of ["; ", ": "]) {
    const at = trimmed.indexOf(sep);
    if (at >= LEAD_MIN && at <= LEAD_MAX && at + sep.length < trimmed.length) {
      const rest = trimmed.slice(at + sep.length).trim();
      return { lead: trimmed.slice(0, at).trim(), rest: rest.charAt(0).toLocaleUpperCase("tr-TR") + rest.slice(1) };
    }
  }
  return { lead: null, rest: trimmed };
}

/* ---------------------------------------------------------------------------
   Kaynak künyesi
   --------------------------------------------------------------------------- */

/** "https://www.investor.atmeta.com/x" → "investor.atmeta.com"; okunamazsa `null`. */
export function sourceHost(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host || null;
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------------------
   Analiz listesi — ortak tepki ölçeği

   Kartlardaki tepki şeritleri AYNI ölçekte okunmalı: her kart kendi
   maksimumuna göre çizilse %1,8 ile %18 aynı boyda görünürdü. Ölçek
   listedeki en büyük mutlak tepkiyi kapsayan yuvarlak adım.
   --------------------------------------------------------------------------- */

const SCALE_STEP = 5;
const SCALE_MIN = 5;

export function reactionScale(values: readonly (number | null | undefined)[]): number {
  const max = Math.max(0, ...values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).map(Math.abs));
  return Math.max(SCALE_MIN, Math.ceil(max / SCALE_STEP) * SCALE_STEP);
}

/**
 * Uç değere dayanıklı ortak ölçek (30 Ekim) — yıllık gelir gibi tek bir
 * aykırının (%378) bütün listeyi ezdiği ölçüler için. En büyük değer değil,
 * `%85`'lik dilim kapsanıyor; ölçeği aşan değer şeridin ucunda durur ve
 * kart onu "taştı" diye işaretler (`ratio` ±1). Değer metni her zaman
 * kendisi, yani sayı uydurulmuyor, yalnız çizimin boyu kırpılıyor.
 */
const ROBUST_QUANTILE = 0.85;

export function robustScale(values: readonly (number | null | undefined)[]): number {
  const abs = values
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
    .map(Math.abs)
    .sort((a, b) => a - b);
  if (abs.length === 0) return SCALE_MIN;
  const at = abs[Math.min(abs.length - 1, Math.ceil(abs.length * ROBUST_QUANTILE) - 1)];
  return reactionScale([at]);
}

/** Şeridin −1…1 oranı (ölçek dışına taşan tepki uçta durur). */
export function reactionRatio(value: number, scale: number): number {
  if (!Number.isFinite(value) || scale <= 0) return 0;
  return Math.max(-1, Math.min(1, value / scale));
}
