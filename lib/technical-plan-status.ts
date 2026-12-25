import type { VerdictKey } from "@/lib/analysis";
import {
  openPlan,
  planPosition,
  riskReward,
  type OpenPlan,
  type OpenSide,
} from "@/lib/technical";
import { NEAR_STOP_PCT, NEAR_ZONE_PCT } from "@/lib/technical-visuals";

/* ==========================================================================
   TEKNİK PLANIN DURUMU — tek kaynak (19 Aralık 2026, Mobil Tur 3).

   Sahibinin sözü (telefon ekran görüntüsüyle): "biraz daha detay vermeliyiz,
   durumunu hiç anlatmıyor, böyle bir deneyim kabul edilemez." Kart fiyatı,
   bir rozeti ve merkezden açılan uzaklık çubuklarını gösteriyordu; okur
   planın NEREDE durduğunu kendi topluyordu. Şimdi üç çıktı tek hesaptan:

   1. `planStatus` — açılış listesindeki ve karttaki kısa etiket.
   2. `planSentence` — kodla kurulan durum cümlesi ("Fiyat 182 $, alım
      bölgesinin (175–180 $) %1,1 üstünde; hedefe %8,0, stopa %6,0 uzaklıkta.").
   3. `planBandLayout` — stop, alım bölgesi, fiyat ve hedefin TEK ölçekte
      konumları (fiyat şeridi).

   YENİ İDDİA YOK. Bütün sayılar rutinin yazdığı seviyelerin fiyata göre
   aritmetiği (`planPosition`, `openPlan`, `riskReward`). Eşikler pano
   özetiyle aynı (`NEAR_ZONE_PCT`, `NEAR_STOP_PCT`) ve aynı yuvarlama: kart
   "Bölgeye Yakın" derken atlas cümlesi onu "uzak" saymasın.

   İŞARET KURALI. Uzaklıklar İŞARETSİZ tutulur; yön kelimesi ("üstünde",
   "altında", "uzaklıkta") hesaplanan konumdan seçilir. Böylece "%2 altında"
   yazan bir etiketin arkasında eksi bir değer, "üstünde" yazanın arkasında
   artı bir değer vardır; ikisi hiçbir yolla ayrışamaz.
   ========================================================================== */

/** Hedefe bu yüzdeden yakınsa "Hedefe Yakın" (stopla aynı ölçü: fiyatın %3'ü). */
export const NEAR_TARGET_PCT = NEAR_STOP_PCT;

/**
 * BÖLGEDEYKEN STOPA YAKIN (19 Aralık 2026, birleştirme incelemesi 8. bulgu).
 * Bölgede olmak stop uyarısının önüne geçiyordu: fiyat bölgenin dibinde,
 * stop %0,8 altta duran hisse listede yeşil "Alım Bölgesinde" okunuyor,
 * uyarı yalnız kartın cümlesinin kuyruğunda kalıyordu.
 *
 * Kural: fiyat bölgede VE stopa uzaklık hem genel eşiğin (%3) hem de
 * bölge genişliğinin YARISININ altındaysa etiket "Stopa Yakın". Neden
 * yalnız %3 değil: rutinin stopu çoğu planda bölgenin %2–3 altında; yalnız
 * %3'e bakmak bölgedeki neredeyse her planı kırmızıya boyar ve "bölgede"
 * etiketi anlamını yitirirdi. Bölgenin yarısı planın kendi geometrisinden
 * gelir: fiyat bölgenin alt yarısından da aşağıda, stopa bölgenin içinden
 * daha yakınsa, okurun ilk duyması gereken şey uyarıdır. Tek seviyeli
 * bölgede (genişlik 0) bu kural hiç tetiklenmez.
 */
export const NEAR_STOP_ZONE_SHARE = 0.5;

export type PlanStatusKind =
  | "inZone"
  | "nearZone"
  | "aboveZone"
  | "belowZone"
  | "nearTarget"
  | "targetHit"
  | "nearStop"
  | "belowStop"
  | "noBuy"
  | "noData";

export type PlanStatusTone = "up" | "down" | "flat" | "muted";

export type PlanInput = {
  entryLow: number | null;
  entryHigh: number | null;
  stop: number | null;
  targets: readonly number[];
  supports: readonly number[];
  resistances: readonly number[];
};

export type PlanFacts = {
  kind: PlanStatusKind;
  verdict: VerdictKey;
  price: number | null;
  /** Alım bölgesi; SAT'ta ya da bölgesiz TUT'ta null. */
  zone: { low: number; high: number } | null;
  /** Fiyatın bölgeye göre yeri; bölge ya da fiyat yoksa null. */
  side: "inZone" | "above" | "below" | "belowStop" | null;
  /** Bölgenin YAKIN ucuna uzaklık, işaretsiz (rozetle aynı taban: o uç). */
  zonePct: number | null;
  stop: number | null;
  /** Fiyattan stopa uzaklık, fiyatın yüzdesi, işaretsiz ("stopa %n uzaklıkta"). */
  stopPct: number | null;
  /** Fiyatın üstündeki ilk hedef; hepsi geçildiyse null. */
  target: number | null;
  /** Fiyattan o hedefe uzaklık, fiyatın yüzdesi, işaretsiz. */
  targetPct: number | null;
  /** Fiyatın geçtiği en yüksek hedef; hiçbiri geçilmediyse null. */
  passedTarget: number | null;
  /** Fiyatın o hedefin ne kadar üstünde olduğu, hedefin yüzdesi (≥ 0). */
  passedPct: number | null;
  /** Bölgesiz görüşün iki tarafı (`openPlan`); bölge varsa null. */
  open: OpenPlan | null;
  /** Risk / getiri oranı — bölgenin tepesinden (`riskReward`). */
  ratio: number | null;
};

const round1 = (value: number) => Math.round(value * 10) / 10;
const finite = (value: number | null): value is number => value !== null && Number.isFinite(value) && value > 0;

/**
 * Planın durumu — etiketin, cümlenin ve şeridin ortak girdisi.
 *
 * Öncelik: alım planı yoksa (SAT, bölgesiz TUT) "Alım Yok"; fiyat yoksa
 * "Veri Yok"; sonra planı bozan (stop altı), planı tamamlayan (hedef
 * geçildi), planın kendisi (bölgede; stop bölgenin yarısından yakınsa
 * uyarı — `NEAR_STOP_ZONE_SHARE`), uyarı (stopa yakın), fırsat (hedefe
 * yakın), yakınlık (bölgeye %1'den yakın) ve uzaklık (bölgenin üstü/altı).
 *
 * Teknik Analiz sayfasının her yeri (açılış listesi, kartlar, atlas cümlesi
 * ve satırları), hisse sayfasının kapağı ve kartı, portföy bu tek fonksiyonu
 * okur: aynı hisse her yerde aynı etiketi taşır.
 */
export function planFacts(verdict: VerdictKey, price: number | null, row: PlanInput): PlanFacts {
  const cleanPrice = finite(price) ? price : null;
  const zone = finite(row.entryLow) && finite(row.entryHigh)
    ? { low: Math.min(row.entryLow, row.entryHigh), high: Math.max(row.entryLow, row.entryHigh) }
    : null;
  const stop = finite(row.stop) ? row.stop : null;
  const targets = row.targets.filter((value) => finite(value)).sort((a, b) => a - b);
  const pctOf = (level: number) => (cleanPrice === null ? null : (Math.abs(level - cleanPrice) / cleanPrice) * 100);
  const ahead = cleanPrice === null ? targets[0] ?? null : targets.find((value) => value > cleanPrice) ?? null;
  const passed = cleanPrice === null ? null : [...targets].reverse().find((value) => value <= cleanPrice) ?? null;
  const ratio = zone ? riskReward(zone.high, stop, targets)?.ratio ?? null : null;
  const base: PlanFacts = {
    kind: "noData",
    verdict,
    price: cleanPrice,
    zone,
    side: null,
    zonePct: null,
    stop,
    stopPct: stop === null ? null : pctOf(stop),
    target: ahead,
    targetPct: ahead === null ? null : pctOf(ahead),
    passedTarget: passed,
    /* "X'in %n üstünde": taban seviyenin kendisi (bölge rozetiyle aynı kural). */
    passedPct: passed === null || cleanPrice === null ? null : ((cleanPrice - passed) / passed) * 100,
    open: null,
    ratio,
  };

  if (verdict === "sell" || zone === null) {
    return { ...base, kind: "noBuy", zone: null, ratio: null, open: openPlan(verdict === "sell" ? "sell" : "hold", cleanPrice, row) };
  }
  if (cleanPrice === null) return base;

  const position = planPosition(cleanPrice, zone.low, zone.high, stop)!;
  const side = position.kind;
  const zonePct = position.kind === "above" || position.kind === "below" ? position.pct : null;
  const facts = { ...base, side, zonePct } satisfies PlanFacts;

  /* Plan bozulduysa ya da hedef geçildiyse risk/getiri artık geçerli
     olmayan bir girişe göre hesaplanmış olur: yazılmaz. */
  if (position.kind === "belowStop") return { ...facts, kind: "belowStop", ratio: null };
  if (passed !== null) return { ...facts, kind: "targetHit", ratio: null };
  if (position.kind === "inZone") {
    const hugsStop = stop !== null && facts.stopPct !== null && round1(facts.stopPct) < NEAR_STOP_PCT &&
      cleanPrice - stop < (zone.high - zone.low) * NEAR_STOP_ZONE_SHARE;
    return { ...facts, kind: hugsStop ? "nearStop" : "inZone" };
  }
  if (facts.stopPct !== null && round1(facts.stopPct) < NEAR_STOP_PCT) return { ...facts, kind: "nearStop" };
  /* YAKIN OLAN KAZANIR (25 Aralık 2026): GOOGL alım bölgesinin %0,4 üstünde,
     hedefin %1,2 altındayken etiket "Hedefe Yakın" diyordu; plan ise "geri
     çekilmeyi bekliyor". */
  if (zonePct !== null && facts.targetPct !== null && zonePct < facts.targetPct && round1(zonePct) < NEAR_ZONE_PCT) return { ...facts, kind: "nearZone" };
  if (facts.targetPct !== null && round1(facts.targetPct) < NEAR_TARGET_PCT) return { ...facts, kind: "nearTarget" };
  if (zonePct !== null && round1(zonePct) < NEAR_ZONE_PCT) return { ...facts, kind: "nearZone" };
  return { ...facts, kind: position.kind === "above" ? "aboveZone" : "belowZone" };
}

/** Etiketin tonu — renk anlamdan: planın lehine yeşil, aleyhine kırmızı. */
export function planStatusTone(kind: PlanStatusKind): PlanStatusTone {
  switch (kind) {
    case "inZone":
    case "targetHit":
      return "up";
    case "nearStop":
    case "belowStop":
      return "down";
    /* Hedefe yakınlık alım çağrısı değil: girilecek yer geride kaldı. */
    case "nearTarget":
    case "nearZone":
    case "aboveZone":
    case "belowZone":
      return "flat";
    case "noBuy":
    case "noData":
      return "muted";
  }
}

/** Açılış listesinin sırası: şimdi okunacak olan önce. Eşitlikte pano sırası. */
export const PLAN_STATUS_ORDER: readonly PlanStatusKind[] = [
  "inZone",
  "nearZone",
  "nearTarget",
  "targetHit",
  "nearStop",
  "belowStop",
  "aboveZone",
  "belowZone",
  "noBuy",
  "noData",
];

export function sortByStatus<T extends { kind: PlanStatusKind }>(items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => PLAN_STATUS_ORDER.indexOf(a.item.kind) - PLAN_STATUS_ORDER.indexOf(b.item.kind) || a.index - b.index)
    .map(({ item }) => item);
}

/* --------------------------------------------------------------------------
   Durum cümlesi
   -------------------------------------------------------------------------- */

type SideKey = "support" | "resistance" | "target" | "sellLevel";

export type PlanSentenceCopy = {
  inZone: string;
  aboveZone: string;
  belowZone: string;
  tailBoth: string;
  tailTarget: string;
  tailStop: string;
  tailNone: string;
  belowStop: string;
  targetHit: string;
  targetNext: string;
  targetDone: string;
  noBuyHold: string;
  noBuySell: string;
  sides: string;
  leg: Record<SideKey, string>;
  at: Record<SideKey, string>;
  beyond: Record<SideKey, string>;
  priceOnly: string;
  noPrice: string;
  noLevels: string;
};

export type PlanFormat = {
  /** Para: "182,00 $". */
  money: (value: number) => string;
  /** İşaretsiz yüzde: "%1,1". */
  pct: (value: number) => string;
  /** Aralık: "175,00–180,00 $". */
  range: (low: number, high: number) => string;
};

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);

function sideKey(side: OpenSide, verdict: VerdictKey): SideKey {
  return side.kind === "target" && verdict === "sell" ? "sellLevel" : side.kind;
}

/**
 * Durumu anlatan tek cümle — model değil kod kurar.
 *
 * Uç durumlar: fiyat yoksa ve seviye de yoksa iki ayrı cümle; stopun
 * altında "plan bozuldu"; ilk hedefin üstünde sıradaki hedef ya da "bütün
 * hedefler geçildi"; alım planı yoksa önce neden, sonra iki tarafın hâli.
 */
export function planSentence(facts: PlanFacts, copy: PlanSentenceCopy, fmt: PlanFormat): string {
  const price = facts.price;
  const hasLevels = facts.zone !== null || facts.stop !== null || facts.target !== null ||
    facts.passedTarget !== null || !!facts.open?.buy || !!facts.open?.sell;

  if (facts.kind === "noBuy") {
    const lead = facts.verdict === "sell" ? copy.noBuySell : copy.noBuyHold;
    if (price === null) return `${lead} ${hasLevels ? copy.noPrice : copy.noLevels}`;
    return `${lead} ${sidesSentence(facts, copy, fmt, price)}`;
  }
  if (price === null) return hasLevels ? copy.noPrice : copy.noLevels;

  const money = fmt.money(price);
  if (facts.kind === "belowStop" && facts.stop !== null && facts.stopPct !== null) {
    /* "Stopun %n altında": taban stopun kendisi, "stopa uzaklık" gibi fiyat değil. */
    return fill(copy.belowStop, { price: money, level: fmt.money(facts.stop), n: fmt.pct(((facts.stop - price) / facts.stop) * 100) });
  }
  if (facts.kind === "targetHit" && facts.passedTarget !== null && facts.passedPct !== null) {
    const head = fill(copy.targetHit, { price: money, level: fmt.money(facts.passedTarget), n: fmt.pct(facts.passedPct) });
    return head + (facts.targetPct !== null ? fill(copy.targetNext, { t: fmt.pct(facts.targetPct) }) : copy.targetDone);
  }
  if (facts.zone === null || facts.side === null) return fill(copy.priceOnly, { price: money });

  /* Tek seviyeli bölge ("724,31–724,31 $" değil) tek fiyat yazılır. */
  const zone = facts.zone.low === facts.zone.high ? fmt.money(facts.zone.low) : fmt.range(facts.zone.low, facts.zone.high);
  const head = facts.side === "above" && facts.zonePct !== null
    ? fill(copy.aboveZone, { price: money, zone, n: fmt.pct(facts.zonePct) })
    : facts.side === "below" && facts.zonePct !== null
      ? fill(copy.belowZone, { price: money, zone, n: fmt.pct(facts.zonePct) })
      : fill(copy.inZone, { price: money, zone });
  const t = facts.targetPct !== null ? fmt.pct(facts.targetPct) : null;
  const s = facts.stopPct !== null ? fmt.pct(facts.stopPct) : null;
  const tail = t && s ? fill(copy.tailBoth, { t, s }) : t ? fill(copy.tailTarget, { t }) : s ? fill(copy.tailStop, { s }) : copy.tailNone;
  return head + tail;
}

/** Bölgesiz görüşte iki tarafın hâli: geçilmiş seviye önce, sonra seviyede durmak, sonra uzaklıklar. */
function sidesSentence(facts: PlanFacts, copy: PlanSentenceCopy, fmt: PlanFormat, price: number): string {
  const money = fmt.money(price);
  const sides = [facts.open?.buy ?? null, facts.open?.sell ?? null].filter((side): side is OpenSide => side !== null);
  const beyond = sides.find((side) => side.state === "beyond");
  if (beyond && beyond.pct !== null) {
    return fill(copy.beyond[sideKey(beyond, facts.verdict)], { price: money, level: fmt.money(beyond.level), n: fmt.pct(beyond.pct) });
  }
  const at = sides.find((side) => side.state === "at");
  if (at) return fill(copy.at[sideKey(at, facts.verdict)], { price: money, level: fmt.money(at.level) });
  const legs = sides
    .filter((side) => side.pct !== null)
    .map((side) => fill(copy.leg[sideKey(side, facts.verdict)], { level: fmt.money(side.level), n: fmt.pct(side.pct!) }));
  return legs.length ? fill(copy.sides, { price: money, legs: legs.join(", ") }) : fill(copy.priceOnly, { price: money });
}

/* --------------------------------------------------------------------------
   Fiyat şeridi — stop, bölge, fiyat ve hedef TEK ölçekte
   -------------------------------------------------------------------------- */

export type BandMarkKind = "stop" | "zone" | "target" | "support" | "resistance";

export type BandMark = {
  kind: BandMarkKind;
  /** Bölgede alt uç; ötekilerde seviyenin kendisi. */
  value: number;
  high?: number;
  /** Eksende 0–1 (bölgede orta nokta). */
  at: number;
  /** Bölgede eksen üstündeki uçlar. */
  from?: number;
  to?: number;
  /** Bölgesiz görüşte tarafın hâli (etiket için). */
  side?: OpenSide;
  /** Etiket kutusunun sol kenarı ve genişliği, 0–1. */
  left: number;
  width: number;
};

export type BandLayout = {
  marks: BandMark[];
  /** Fiyat imleci 0–1; fiyat yoksa null. */
  price: number | null;
};

/** Etiket kutularının genişliği (eksenin payı). Telefonda kart iç genişliği
 *  ~300 piksel: üç kutu (0,27 + 0,36 + 0,27) aralarında pay bırakarak sığar;
 *  bölge aralığı dört basamaklı fiyatta iki satıra kırılır. */
const LABEL_WIDTH = { zone: 0.36, other: 0.27 } as const;
const LABEL_GAP = 0.02;
/** Eksenin uçlarındaki pay: en uç seviye kenara yapışmasın. */
const BAND_PAD = 0.08;

/**
 * Kutuları sırayla yerleştirir: her kutu kendi merkezinde, çakışan sağa
 * itilir, sağdan taşan geri çekilir. Sonuç [0, 1 − genişlik] aralığında.
 */
export function placeLabels(items: readonly { at: number; width: number }[], gap = LABEL_GAP): number[] {
  const order = items.map((item, index) => ({ ...item, index })).sort((a, b) => a.at - b.at || a.index - b.index);
  const lefts = order.map((item) => Math.min(Math.max(item.at - item.width / 2, 0), 1 - item.width));
  for (let i = 1; i < order.length; i++) {
    lefts[i] = Math.max(lefts[i]!, lefts[i - 1]! + order[i - 1]!.width + gap);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const limit = i === order.length - 1 ? 1 - order[i]!.width : lefts[i + 1]! - gap - order[i]!.width;
    lefts[i] = Math.max(0, Math.min(lefts[i]!, limit));
  }
  const out = new Array<number>(items.length);
  order.forEach((item, i) => { out[item.index] = lefts[i]!; });
  return out;
}

/**
 * Şeridin geometrisi. Alım planında: stop, bölge, (geçilmemiş ilk ya da
 * geçilmiş son) hedef. Bölgesiz görüşte: destek ve satış tarafı. Fiyat
 * ölçeğin içinde; seviye yoksa null (şerit basılmaz).
 */
export function planBandLayout(facts: PlanFacts): BandLayout | null {
  type Raw = Omit<BandMark, "at" | "left" | "width" | "from" | "to">;
  const raw: Raw[] = [];
  if (facts.kind === "noBuy") {
    if (facts.open?.buy) raw.push({ kind: "support", value: facts.open.buy.level, side: facts.open.buy });
    if (facts.open?.sell) raw.push({ kind: "resistance", value: facts.open.sell.level, side: facts.open.sell });
  } else {
    if (facts.stop !== null) raw.push({ kind: "stop", value: facts.stop });
    if (facts.zone) raw.push({ kind: "zone", value: facts.zone.low, high: facts.zone.high });
    /* HEDEFE ULAŞTI İSE ŞERİDİN HEDEFİ GEÇİLEN HEDEF (22 Aralık 2026).
       Önceden `facts.target ?? facts.passedTarget` idi: `target` fiyatın
       ÜSTÜNDEKİ ilk hedef olduğu için ikinci hedefi olan planda (AAPL,
       LLY) etiket "Hedefe Ulaştı / Hedefin Üstünde %0,5" derken çentik
       sıradaki hedefe çiziliyor, fiyat noktası hedef çizgisinin SOLUNDA
       kalıyordu. Etiket geçilen hedeften konuşuyor; şerit de onu çizer,
       nokta çentiğin sağında durur. Sıradaki hedefin uzaklığı kartın
       karosunda ("Sıradaki Hedefe") yazılı. */
    const target = facts.kind === "targetHit" && facts.passedTarget !== null
      ? facts.passedTarget
      : facts.target ?? facts.passedTarget;
    if (target !== null) raw.push({ kind: "target", value: target });
  }
  if (raw.length === 0) return null;
  const values = raw.flatMap((mark) => [mark.value, mark.high ?? mark.value]);
  if (facts.price !== null) values.push(facts.price);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || max * 0.02;
  const lo = min - span * BAND_PAD;
  const hi = max + span * BAND_PAD;
  const pos = (value: number) => (value - lo) / (hi - lo);
  const placed = raw.map((mark) => {
    const from = pos(mark.value);
    const to = pos(mark.high ?? mark.value);
    return { ...mark, at: (from + to) / 2, from, to, width: mark.kind === "zone" ? LABEL_WIDTH.zone : LABEL_WIDTH.other };
  });
  const lefts = placeLabels(placed);
  return {
    marks: placed.map((mark, index) => ({
      ...mark,
      left: lefts[index]!,
      ...(mark.kind === "zone" ? {} : { from: undefined, to: undefined }),
    })),
    price: facts.price === null ? null : pos(facts.price),
  };
}

/* --------------------------------------------------------------------------
   Uzaklık karoları — kartın ve açılış panosunun sayıları
   -------------------------------------------------------------------------- */

/* CÜMLE YERİNE SAYI (21 Aralık 2026; sahibinin sözü, Hisse Planları ekran
   görüntüsüyle: "kartlari da gorsel hale getirelim ve sayilari falan daha
   okunakli hale getirelim"). Liste kartında fiyat 28 piksel yazılıyken
   hemen altındaki cümle aynı fiyatı ve aynı bölgeyi bir kez daha yazıyordu
   ("Fiyat 792,55 $, alım bölgesinin (776,25–794,50 $) içinde; hedefe %4,4,
   stopa %6,9 uzaklıkta."). Cümlenin yeni bilgisi yalnız iki yüzdeydi; şimdi
   o yüzdeler kendi etiketiyle büyük yazılır, cümle ekran okuyucuya kalır.
   Hesap yine `planFacts`ten, yön kelimesi yine konumdan (işaret kuralı). */

export type DistanceKey =
  | "toTarget"
  | "toStop"
  | "toZone"
  | "aboveZone"
  | "belowZone"
  | "belowStop"
  | "pastTarget"
  | "toNextTarget"
  | "toSupport"
  | "belowSupport"
  | "toResistance"
  | "aboveResistance"
  | "toSellLevel"
  | "aboveSellLevel";

export type PlanDistance = { key: DistanceKey; pct: number; tone: PlanStatusTone };

function openDistance(side: OpenSide, verdict: VerdictKey): PlanDistance | null {
  if (side.pct === null) return null;
  const beyond = side.state === "beyond";
  if (side.kind === "support") return { key: beyond ? "belowSupport" : "toSupport", pct: side.pct, tone: beyond ? "down" : "flat" };
  if (side.kind === "target" && verdict === "sell") return { key: beyond ? "aboveSellLevel" : "toSellLevel", pct: side.pct, tone: "flat" };
  if (side.kind === "target") return { key: beyond ? "pastTarget" : "toTarget", pct: side.pct, tone: "up" };
  return { key: beyond ? "aboveResistance" : "toResistance", pct: side.pct, tone: beyond ? "up" : "flat" };
}

/**
 * Planın uzaklıkları, okunma sırasıyla: alım planında hedef sonra stop;
 * plan bozulduysa stopun altı; hedef geçildiyse geçilen hedef ve sıradaki;
 * alım planı yoksa iki taraf (destek, satış tarafı). Fiyat yoksa boş.
 */
export function planDistances(facts: PlanFacts): PlanDistance[] {
  if (facts.price === null) return [];
  const out: PlanDistance[] = [];
  if (facts.kind === "noBuy") {
    for (const side of [facts.open?.buy ?? null, facts.open?.sell ?? null]) {
      const item = side ? openDistance(side, facts.verdict) : null;
      if (item) out.push(item);
    }
    return out;
  }
  if (facts.kind === "belowStop" && facts.stop !== null) {
    out.push({ key: "belowStop", pct: ((facts.stop - facts.price) / facts.stop) * 100, tone: "down" });
    if (facts.zonePct !== null) out.push({ key: "toZone", pct: facts.zonePct, tone: "flat" });
    return out;
  }
  if (facts.kind === "targetHit" && facts.passedPct !== null) {
    out.push({ key: "pastTarget", pct: facts.passedPct, tone: "up" });
    if (facts.targetPct !== null) out.push({ key: "toNextTarget", pct: facts.targetPct, tone: "up" });
    if (facts.stopPct !== null) out.push({ key: "toStop", pct: facts.stopPct, tone: "down" });
    return out;
  }
  if (facts.targetPct !== null) out.push({ key: "toTarget", pct: facts.targetPct, tone: "up" });
  if (facts.stopPct !== null) out.push({ key: "toStop", pct: facts.stopPct, tone: "down" });
  return out;
}

/**
 * Açılış panosunun satırında tek sayı: durum etiketinin yanında en çok şey
 * söyleyen uzaklık. Bölgeye göre etiketlerde (yakın, üstünde, altında)
 * bölgenin yakın ucuna uzaklık; stop uyarısında stopa; ötekilerde listenin
 * ilki. Alım planı yoksa fiyata en yakın taraf.
 *
 * 22 Aralık 2026: bölgeye uzaklık YÖNÜYLE ("Bölgenin Üstünde" / "Bölgenin
 * Altında"). Pano artık gruplu ve "Beklemede" grubu bölgeye yakın, üstünde
 * ve altında olanı bir arada tutuyor; satırın durum hapı kalktığı için yön
 * kelimesi sayının etiketine geçti (işaret kuralı: yön konumdan).
 */
export function leadDistance(facts: PlanFacts): PlanDistance | null {
  if ((facts.kind === "nearZone" || facts.kind === "aboveZone" || facts.kind === "belowZone") && facts.zonePct !== null) {
    return { key: facts.side === "below" ? "belowZone" : "aboveZone", pct: facts.zonePct, tone: "flat" };
  }
  const all = planDistances(facts);
  if (facts.kind === "nearStop") return all.find((item) => item.key === "toStop") ?? all[0] ?? null;
  if (facts.kind === "noBuy") return [...all].sort((a, b) => a.pct - b.pct)[0] ?? null;
  return all[0] ?? null;
}

/* --------------------------------------------------------------------------
   Açılış panosunun grupları
   -------------------------------------------------------------------------- */

/* DURUMA GÖRE GRUP (22 Aralık 2026; sahibinin sözü, panonun ekran
   görüntüsüyle: "Bu biraz karışık olmamış mı sence"). Pano yirmi eşit
   karoydu; her karo durumunu kendi hapında söylüyordu ve "hangisi bölgede,
   hangisi stopa yakın" sorusu yine karo karo okunuyordu. Şimdi beş grup,
   her grubun başlığı durumu ve sayısını bir kez söyler, satırdaki hap
   kalkar. Sıra okurun ilk duyması gerekenden: stop uyarısı (kaçmasın),
   alım bölgesi, hedef, bekleyenler, alım planı olmayanlar. "Veri Yok"
   (fiyat alınamadı ama plan var) bekleyenlerde: planı duruyor, yeri
   bilinmiyor. */

export type PlanGroupKey = "stop" | "inZone" | "target" | "waiting" | "noBuy";

export const PLAN_GROUP_ORDER: readonly PlanGroupKey[] = ["stop", "inZone", "target", "waiting", "noBuy"];

export function planGroupOf(kind: PlanStatusKind): PlanGroupKey {
  switch (kind) {
    case "nearStop":
    case "belowStop":
      return "stop";
    case "inZone":
      return "inZone";
    case "nearTarget":
    case "targetHit":
      return "target";
    case "nearZone":
    case "aboveZone":
    case "belowZone":
    case "noData":
      return "waiting";
    case "noBuy":
      return "noBuy";
  }
}

export function planGroupTone(key: PlanGroupKey): PlanStatusTone {
  switch (key) {
    case "stop":
      return "down";
    case "inZone":
    case "target":
      return "up";
    case "waiting":
      return "flat";
    case "noBuy":
      return "muted";
  }
}

export type PlanGroup<T> = { key: PlanGroupKey; tone: PlanStatusTone; items: T[] };

/** Grupları sabit sırayla döndürür; boş grup yok. Grup içinde giriş sırası
 *  korunur (sayfa listeyi `sortByStatus` ile sıralı verir). */
export function groupByStatus<T extends { kind: PlanStatusKind }>(items: readonly T[]): PlanGroup<T>[] {
  return PLAN_GROUP_ORDER
    .map((key) => ({ key, tone: planGroupTone(key), items: items.filter((item) => planGroupOf(item.kind) === key) }))
    .filter((group) => group.items.length > 0);
}
