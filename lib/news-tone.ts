/**
 * GÖRÜŞ YAZISI HABER DEĞİL (25 Aralık 2026). Şirket beslemesinin çoğu
 * "Prediction: Sandisk Stock Will Skyrocket in 2027" türü yorum. Akışta
 * kaynağıyla durabilir, ama fiyat hareketinin yanında tek başına basılınca
 * tavsiye gibi okunur (`WeekHeadline`). Kural dar değil: emin olunmayan
 * başlık elenir, kart o zaman haber satırı basmaz.
 */
const OPINION =
  /\?|\bprediction\b|\bhere(['’]s| is| are)\b|\bmy\b|\bshould (you|investors)\b|\b(better|best|top|no-brainer)\b.*\b(buys?|stocks?|picks?)\b|\bstocks? to (buy|sell|watch|own)\b|\b(buy|sell) (now|before|the dip)\b|\b(strong|screaming|a|to|is) (buy|sell)\b|\b(upgrad|downgrad)\w*|\bprice targets?\b|\b(bullish|bearish)\b|\b(will|could|may|might|set to)\b.*\b(skyrocket|soar|double|triple|crash|plunge|millionaire)|\bmillionaire|\b(undervalued|overvalued|fair value|valuation)\b|\bjust (said|did|got)\b|\breasons?\b/i;

/** Birinci tekil şahıs; "Phase I", "Class I" gibi Roma rakamı değil. */
const FIRST_PERSON = /(?<!\b(?:Phase|Class|Type|Tier|Stage|Part|Title|Group) )\bI\b/;

export const isOpinionHeadline = (headline: string): boolean => OPINION.test(headline) || FIRST_PERSON.test(headline);
