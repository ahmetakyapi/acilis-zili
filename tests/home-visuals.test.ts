import test from "node:test";
import assert from "node:assert/strict";
import {
  clampPulse,
  figureTone,
  groupWorldByRegion,
  pulseReading,
  pulseSide,
  pulseTone,
  worldRegionOf,
  worldValueState,
} from "../lib/home-visuals";
import { sentimentBand } from "../lib/sentiment";

/** Kurallar `lib/home-visuals.ts`; sahibinin 19 Aralık telefon ekranındaki sayılar. */

test("nabız: tarafın kuralı genel puanın bantlarıyla aynı (45 / 55)", () => {
  // Sahibinin ekranı: VIX 100, Momentum 14, Genişlik 81, Tahvil 42, Liman 54.
  assert.equal(pulseSide(100), "appetite");
  assert.equal(pulseSide(14), "fear");
  assert.equal(pulseSide(81), "appetite");
  assert.equal(pulseSide(42), "fear");
  // 54 eski kuralda (>= 50) yeşildi; yay onu "Nötr" bandında gösteriyor.
  assert.equal(pulseSide(54), "neutral");
  assert.equal(pulseSide(45), "neutral");
  assert.equal(pulseSide(44.9), "fear");
  assert.equal(pulseSide(55), "appetite");
  assert.equal(pulseSide(0), "fear");
});

test("nabız: satırın tarafı yaydaki bandın tonuyla hiç ayrışmaz", () => {
  for (let score = 0; score <= 100; score += 0.5) {
    const tone = sentimentBand(score).tone;
    assert.equal(pulseTone(pulseSide(score)), tone, `puan ${score}`);
  }
});

test("nabız: taraf imde YAZAN yuvarlanmış puandan seçilir (sınır 45 / 55)", () => {
  // 54,6 imde "55": kural 55 ve üstünü iştah sayıyor, "Ortada" yazamaz.
  assert.deepEqual(pulseReading(54.6), { shown: 55, side: "appetite" });
  // 44,6 imde "45": 45 orta bantta, "Korku Tarafında" yazamaz.
  assert.deepEqual(pulseReading(44.6), { shown: 45, side: "neutral" });
  assert.deepEqual(pulseReading(44.4), { shown: 44, side: "fear" });
  assert.deepEqual(pulseReading(54.4), { shown: 54, side: "neutral" });
  for (let score = 0; score <= 100; score += 0.1) {
    const { shown, side } = pulseReading(score);
    assert.equal(side, pulseSide(shown), `puan ${score.toFixed(1)}`);
  }
});

test("nabız: puan 0–100'e kırpılır, sayı olmayan değer ortaya düşer", () => {
  assert.equal(clampPulse(-3), 0);
  assert.equal(clampPulse(104), 100);
  assert.equal(clampPulse(Number.NaN), 50);
  assert.equal(pulseSide(Number.NaN), "neutral");
  assert.equal(pulseSide(130), "appetite");
});

test("dünya: Avrupa önce (Türkiye başta), sonra Asya; bilinmeyen fon kaybolmaz", () => {
  const rows = ["TUR", "EWJ", "EWY", "MCHI", "EWG", "EWZ"].map((symbol) => ({ symbol }));
  const groups = groupWorldByRegion(rows);
  assert.deepEqual(
    groups.map((group) => [group.region, group.rows.map((row) => row.symbol)]),
    [
      ["europe", ["TUR", "EWG"]],
      ["asia", ["EWJ", "EWY", "MCHI"]],
      ["other", ["EWZ"]],
    ],
  );
  assert.equal(worldRegionOf("EWZ"), "other");
  assert.deepEqual(groupWorldByRegion([{ symbol: "EWJ" }]).map((group) => group.region), ["asia"]);
});

test("dünya: değeri olmayan ülke 'missing', son kapanış ayrı", () => {
  assert.equal(worldValueState(null, false), "missing");
  assert.equal(worldValueState(undefined, true), "missing");
  assert.equal(worldValueState(Number.NaN, false), "missing");
  assert.equal(worldValueState(0.81, false), "live");
  assert.equal(worldValueState(-0.19, true), "lastClose");
  assert.equal(worldValueState(0, false), "live");
});

test("analiz: hap rengi yazılan sayıdan; %0,0 nötr", () => {
  assert.equal(figureTone(366, 0), "up");
  assert.equal(figureTone(3.9, 1), "up");
  assert.equal(figureTone(-8.2, 1), "down");
  assert.equal(figureTone(0.04, 1), "flat");
  assert.equal(figureTone(-0.4, 0), "flat");
  assert.equal(figureTone(null, 1), "flat");
});
