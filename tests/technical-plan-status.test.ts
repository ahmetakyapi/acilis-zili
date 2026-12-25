import assert from "node:assert/strict";
import test from "node:test";
import {
  groupByStatus,
  leadDistance,
  planGroupOf,
  planBandLayout,
  planDistances,
  planFacts,
  placeLabels,
  planSentence,
  planStatusTone,
  sortByStatus,
  type PlanFormat,
  type PlanInput,
} from "../lib/technical-plan-status";
import tr from "../lib/i18n/dictionaries/tr";
import en from "../lib/i18n/dictionaries/en";

/* Teknik planın durumu (lib/technical-plan-status.ts): etiket, kodla kurulan
   cümle ve tek ölçekli fiyat şeridi. Uç durumlar görev tanımından: veri
   yok, fiyat bölge içinde, stop altında, hedef üstünde. */

const plan: PlanInput = { entryLow: 175, entryHigh: 180, stop: 170, targets: [196, 210], supports: [172], resistances: [196] };
const fmt: PlanFormat = {
  money: (v) => `${v.toFixed(2).replace(".", ",")} $`,
  pct: (v) => `%${Math.abs(v).toFixed(1).replace(".", ",")}`,
  range: (lo, hi) => `${lo.toFixed(2).replace(".", ",")}–${hi.toFixed(2).replace(".", ",")} $`,
};
const say = (price: number | null, row: PlanInput = plan, verdict: "buy" | "hold" | "sell" = "buy") =>
  planSentence(planFacts(verdict, price, row), tr.planStatus.sentence, fmt);

test("bölgenin üstü: yüzde yakın uca, hedef ve stop fiyattan", () => {
  const facts = planFacts("buy", 182, plan);
  assert.equal(facts.kind, "aboveZone");
  assert.equal(facts.side, "above");
  assert.ok(Math.abs(facts.zonePct! - (2 / 180) * 100) < 1e-9);
  assert.ok(facts.zonePct! > 0 && facts.stopPct! > 0 && facts.targetPct! > 0, "uzaklıklar işaretsiz");
  assert.equal(say(182), "Fiyat 182,00 $, alım bölgesinin (175,00–180,00 $) %1,1 üstünde; hedefe %7,7, stopa %6,6 uzaklıkta.");
  /* Risk/getiri bölgenin tepesinden: (196−180)/(180−170) = 1,6. */
  assert.ok(Math.abs(facts.ratio! - 1.6) < 1e-9);
});

test("tek seviyeli bölge tek fiyat yazılır", () => {
  assert.equal(
    say(182, { ...plan, entryLow: 180, entryHigh: 180 }),
    "Fiyat 182,00 $, alım bölgesinin (180,00 $) %1,1 üstünde; hedefe %7,7, stopa %6,6 uzaklıkta.",
  );
});

test("fiyat bölge içinde", () => {
  const facts = planFacts("buy", 177, plan);
  assert.equal(facts.kind, "inZone");
  assert.equal(facts.zonePct, null);
  assert.equal(say(177), "Fiyat 177,00 $, alım bölgesinin (175,00–180,00 $) içinde; hedefe %10,7, stopa %4,0 uzaklıkta.");
  assert.equal(planStatusTone("inZone"), "up");
});

test("stop altında: plan bozuldu, yön kelimesi 'altında' ve yüzde işaretsiz", () => {
  const facts = planFacts("buy", 165, plan);
  assert.equal(facts.kind, "belowStop");
  assert.equal(planStatusTone(facts.kind), "down");
  const text = say(165);
  assert.match(text, /^Fiyat 165,00 \$, stopun \(170,00 \$\) %2,9 altında; plan bozuldu/);
  assert.doesNotMatch(text, /−|-%/);
});

test("hedef üstünde: sıradaki hedef ya da bütün hedefler geçildi", () => {
  const next = planFacts("buy", 200, plan);
  assert.equal(next.kind, "targetHit");
  assert.equal(next.passedTarget, 196);
  assert.equal(next.target, 210);
  assert.equal(say(200), "Fiyat 200,00 $, 196,00 $ hedefinin %2,0 üstünde; sıradaki hedefe %5,0 uzaklıkta.");
  assert.equal(say(215), "Fiyat 215,00 $, 210,00 $ hedefinin %2,4 üstünde; planın bütün hedefleri geçildi.");
});

test("veri yok: fiyat yok ya da seviye yok", () => {
  assert.equal(planFacts("buy", null, plan).kind, "noData");
  assert.equal(say(null), tr.planStatus.sentence.noPrice);
  const empty: PlanInput = { entryLow: null, entryHigh: null, stop: null, targets: [], supports: [], resistances: [] };
  assert.equal(say(null, empty, "hold"), `${tr.planStatus.sentence.noBuyHold} ${tr.planStatus.sentence.noLevels}`);
  assert.equal(planBandLayout(planFacts("hold", 100, empty)), null);
  /* Sıfır ya da NaN fiyat "veri yok"tur, 0,00 $ değil. */
  assert.equal(planFacts("buy", 0, plan).price, null);
  assert.equal(planFacts("buy", Number.NaN, plan).kind, "noData");
});

test("yakınlık eşikleri pano özetiyle aynı yuvarlama", () => {
  /* %0,96 → %1,0 yuvarlanır: rozet "%1,0" yazarken "yakın" denmez. */
  assert.equal(planFacts("buy", 180 * 1.0096, { ...plan, targets: [250] }).kind, "aboveZone");
  assert.equal(planFacts("buy", 180 * 1.009, { ...plan, targets: [250] }).kind, "nearZone");
  assert.equal(planFacts("buy", 190.5, plan).kind, "nearTarget");
  assert.equal(planFacts("buy", 172, { ...plan, entryLow: 174 }).kind, "nearStop");
  assert.equal(planFacts("buy", 173, { ...plan, stop: 150 }).kind, "belowZone");
});

test("Alım Yok: SAT ve bölgesiz TUT, iki tarafın hâli", () => {
  const sell = planFacts("sell", 182, { ...plan, targets: [190] });
  assert.equal(sell.kind, "noBuy");
  assert.equal(sell.zone, null);
  assert.equal(sell.ratio, null);
  assert.equal(planStatusTone("noBuy"), "muted");
  assert.equal(
    planSentence(sell, tr.planStatus.sentence, fmt),
    "Görüş SAT, alım planı yok. Fiyat 182,00 $; desteğe (172,00 $) %5,5, tepki seviyesine (190,00 $) %4,4 uzaklıkta.",
  );
  const open: PlanInput = { entryLow: null, entryHigh: null, stop: null, targets: [], supports: [100], resistances: [120] };
  assert.equal(say(95, open, "hold"), "Bu yayında alım bölgesi yok. Fiyat 95,00 $, 100,00 $ desteğinin %5,3 altında.");
  assert.equal(say(120.1, open, "hold"), "Bu yayında alım bölgesi yok. Fiyat 120,10 $, 120,00 $ direncinde.");
});

test("İngilizce cümle aynı sayılarla", () => {
  assert.equal(
    planSentence(planFacts("buy", 182, plan), en.planStatus.sentence, fmt),
    "Price 182,00 $ is %1,1 above the entry zone (175,00–180,00 $); %7,7 from the target, %6,6 from the stop.",
  );
});

test("şerit: stop < bölge < fiyat < hedef tek ölçekte, etiketler çakışmaz", () => {
  const layout = planBandLayout(planFacts("buy", 182, plan))!;
  const kinds = layout.marks.map((mark) => mark.kind);
  assert.deepEqual(kinds, ["stop", "zone", "target"]);
  const [stop, zone, target] = layout.marks;
  assert.ok(stop!.at < zone!.from! && zone!.to! < layout.price! && layout.price! < target!.at);
  assert.ok(layout.marks.every((mark) => mark.at >= 0 && mark.at <= 1));
  const boxes = layout.marks.map((mark) => [mark.left, mark.left + mark.width] as const).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i]![0] >= boxes[i - 1]![1] - 1e-9, "etiket kutuları üst üste binmez");
  assert.ok(boxes.every(([l, r]) => l >= 0 && r <= 1 + 1e-9));
});

test("şerit: bölgesiz görüşte destek ve direnç", () => {
  const layout = planBandLayout(planFacts("hold", 110, { entryLow: null, entryHigh: null, stop: null, targets: [], supports: [100], resistances: [120] }))!;
  assert.deepEqual(layout.marks.map((mark) => mark.kind), ["support", "resistance"]);
  assert.ok(Math.abs(layout.price! - 0.5) < 1e-9);
});

test("placeLabels: üst üste gelen merkezler ayrılır ve kaba sığar", () => {
  const lefts = placeLabels([{ at: 0.5, width: 0.3 }, { at: 0.52, width: 0.3 }, { at: 0.98, width: 0.3 }], 0.02);
  assert.ok(lefts.every((l) => l >= 0 && l <= 0.7 + 1e-9));
  const sorted = [...lefts].sort((a, b) => a - b);
  assert.ok(sorted[1]! - sorted[0]! >= 0.32 - 1e-9 && sorted[2]! - sorted[1]! >= 0.32 - 1e-9);
});

test("açılış listesi sırası: bölgede olan önce, eşitlikte pano sırası", () => {
  const sorted = sortByStatus([
    { symbol: "A", kind: "noBuy" as const },
    { symbol: "B", kind: "aboveZone" as const },
    { symbol: "C", kind: "inZone" as const },
    { symbol: "D", kind: "aboveZone" as const },
  ]);
  assert.deepEqual(sorted.map((item) => item.symbol), ["C", "B", "D", "A"]);
});

test("plan bozulmuşken ya da hedef geçilmişken risk/getiri yazılmaz", () => {
  assert.equal(planFacts("buy", 165, plan).ratio, null); // stop altı
  assert.equal(planFacts("buy", 200, plan).ratio, null); // ilk hedef geçildi
  assert.equal(planFacts("buy", 215, plan).ratio, null); // bütün hedefler geçildi
  assert.ok(planFacts("buy", 177, plan).ratio !== null, "bölgede oran kalır");
});

test("bölgedeyken stopa yakın: stop bölgenin yarısından yakınsa uyarı önce", () => {
  /* Bölge 100–104 (yarısı 2 $), stop 99,2. */
  const wide: PlanInput = { entryLow: 100, entryHigh: 104, stop: 99.2, targets: [115], supports: [], resistances: [] };
  // Fiyat 100,0: stopa 0,8 $ (%0,8) < 2 $ → "Stopa Yakın", cümle yine "içinde".
  const hug = planFacts("buy", 100, wide);
  assert.equal(hug.kind, "nearStop");
  assert.equal(hug.side, "inZone");
  assert.match(planSentence(hug, tr.planStatus.sentence, fmt), /içinde; hedefe .*, stopa %0,8 uzaklıkta\.$/);
  // Fiyat 102: stopa 2,8 $ ≥ 2 $ → bölgede.
  assert.equal(planFacts("buy", 102, wide).kind, "inZone");
  /* Dar bölge (100–100,5): stop %0,8 altta ama bölgenin yarısı 0,25 $ —
     stop planın kendi geometrisinde, etiket bölgede kalır. */
  const narrow: PlanInput = { ...wide, entryHigh: 100.5 };
  assert.equal(planFacts("buy", 100.2, narrow).kind, "inZone");
  /* Geniş bölgede bile stop %3'ten uzaksa uyarı yok: bölge 100–120, stop 95,
     fiyat 100 → stopa 5 $ < 10 $ ama %5. */
  assert.equal(planFacts("buy", 100, { ...wide, entryHigh: 120, stop: 95 }).kind, "inZone");
  // Tek seviyeli bölgede kural tetiklenmez.
  assert.equal(planFacts("buy", 100, { ...wide, entryHigh: 100, stop: 99.9 }).kind, "inZone");
});

/* Uzaklık karoları (21 Aralık 2026): kartın cümlesinin yerine geçen sayılar
   cümleyle AYNI uzaklıklar; yön kelimesi konumdan, değer işaretsiz. */
test("uzaklık karoları: alım planında hedef sonra stop, ton anlamdan", () => {
  const facts = planFacts("buy", 182, plan);
  const items = planDistances(facts);
  assert.deepEqual(items.map((item) => [item.key, item.tone]), [["toTarget", "up"], ["toStop", "down"]]);
  assert.ok(Math.abs(items[0]!.pct - facts.targetPct!) < 1e-9);
  assert.ok(items.every((item) => item.pct >= 0), "değerler işaretsiz");
  /* Bölgenin üstünde: panonun tek sayısı bölgeye uzaklık, yönüyle. */
  assert.equal(leadDistance(facts)?.key, "aboveZone");
  assert.equal(leadDistance(planFacts("buy", 172, { ...plan, stop: 160 }))?.key, "belowZone");
  assert.ok(Math.abs(leadDistance(facts)!.pct - facts.zonePct!) < 1e-9);
  /* Bölgede: tek sayı hedefe uzaklık. */
  assert.equal(leadDistance(planFacts("buy", 178, plan))?.key, "toTarget");
});

test("uzaklık karoları: plan bozuldu, hedef geçildi, fiyat yok", () => {
  const broken = planDistances(planFacts("buy", 165, plan));
  assert.equal(broken[0]!.key, "belowStop");
  assert.ok(Math.abs(broken[0]!.pct - (5 / 170) * 100) < 1e-9, "taban stopun kendisi");
  const hit = planDistances(planFacts("buy", 200, plan));
  assert.deepEqual(hit.map((item) => item.key), ["pastTarget", "toNextTarget", "toStop"]);
  assert.deepEqual(planDistances(planFacts("buy", null, plan)), []);
  assert.equal(leadDistance(planFacts("buy", null, plan)), null);
});

test("uzaklık karoları: Alım Yok iki tarafı yazar, pano en yakını seçer", () => {
  const sell = planFacts("sell", 182, { ...plan, targets: [190] });
  const items = planDistances(sell);
  assert.ok(items.length >= 1 && items.length <= 2);
  assert.ok(items.every((item) => !["toTarget", "toStop"].includes(item.key)));
  const lead = leadDistance(sell)!;
  assert.equal(lead.pct, Math.min(...items.map((item) => item.pct)));
  /* Her anahtarın iki dilde etiketi var. */
  for (const item of [...items, ...planDistances(planFacts("buy", 200, plan)), ...planDistances(planFacts("buy", 165, plan))]) {
    assert.ok(tr.planStatus.distance[item.key] && en.planStatus.distance[item.key]);
  }
});

/* Şeridin hedefi (22 Aralık 2026): "Hedefe Ulaştı" etiketi geçilen hedeften
   konuşur; şerit de onu çizmeli, fiyat noktası hedef çentiğinin SAĞINDA.
   Önceden ikinci hedefi olan planda çentik sıradaki hedefe gidiyordu. */
test("şerit: hedef geçildiyse çentik geçilen hedefte, nokta sağında", () => {
  const hit = planFacts("buy", 200, plan);
  const layout = planBandLayout(hit)!;
  const target = layout.marks.find((mark) => mark.kind === "target")!;
  assert.equal(target.value, 196);
  assert.ok(layout.price! > target.at, "nokta hedef çentiğinin sağında");
  /* Bütün hedefler geçildiğinde de en yüksek geçilen hedef. */
  const all = planBandLayout(planFacts("buy", 215, plan))!;
  assert.equal(all.marks.find((mark) => mark.kind === "target")!.value, 210);
  /* Hedefe yakın: çentik fiyatın üstündeki ilk hedef, nokta solunda. */
  const near = planBandLayout(planFacts("buy", 192, { ...plan, stop: 186 }))!;
  const nearTarget = near.marks.find((mark) => mark.kind === "target")!;
  assert.equal(nearTarget.value, 196);
  assert.ok(near.price! < nearTarget.at);
});

/* Açılış panosunun grupları (22 Aralık 2026). */
test("gruplar: sabit sıra, stop uyarısı önce, boş grup yok, grup içi sıra korunur", () => {
  const items = [
    { symbol: "A", kind: "noBuy" as const },
    { symbol: "B", kind: "aboveZone" as const },
    { symbol: "C", kind: "inZone" as const },
    { symbol: "D", kind: "nearZone" as const },
    { symbol: "E", kind: "nearStop" as const },
    { symbol: "F", kind: "targetHit" as const },
    { symbol: "G", kind: "belowStop" as const },
    { symbol: "H", kind: "noData" as const },
  ];
  const groups = groupByStatus(items);
  assert.deepEqual(groups.map((group) => group.key), ["stop", "inZone", "target", "waiting", "noBuy"]);
  assert.deepEqual(groups[0]!.items.map((item) => item.symbol), ["E", "G"]);
  assert.equal(groups[0]!.tone, "down");
  assert.deepEqual(groups[3]!.items.map((item) => item.symbol), ["B", "D", "H"]);
  assert.equal(groups.reduce((sum, group) => sum + group.items.length, 0), items.length, "her hisse tek grupta");
  assert.deepEqual(groupByStatus([{ kind: "inZone" as const }]).map((group) => group.key), ["inZone"]);
  /* Her grubun iki dilde başlığı ve ipucu var. */
  for (const kind of ["inZone", "nearZone", "aboveZone", "belowZone", "nearTarget", "targetHit", "nearStop", "belowStop", "noBuy", "noData"] as const) {
    const key = planGroupOf(kind);
    assert.ok(tr.planStatus.group[key] && en.planStatus.group[key] && tr.planStatus.groupHint[key] && en.planStatus.groupHint[key]);
  }
});

test("GOOGL: alım bölgesi hedeften yakınsa etiket bölgeyi söyler; hedefe yakın yeşil değil", () => {
  const googl = { entryLow: 285, entryHigh: 290.82, stop: 275, targets: [295.5, 310] };
  assert.equal(planFacts("hold", 291.98, { ...plan, ...googl }).kind, "nearZone");
  assert.equal(planStatusTone("nearTarget"), "flat");
});
