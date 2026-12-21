import assert from "node:assert/strict";
import test from "node:test";
import { splitFirstSentence } from "../lib/first-sentence";

test("ilk cümle tam, kalan ayrı", () => {
  const [head, rest] = splitFirstSentence(
    "Micron rekor çeyrek açıkladı: gelir 63,61 Mr $ ile beklentinin %2,3, düzeltilmiş HBK %3,9 üzerinde. Hisse %8,2 geriledi.",
  );
  assert.ok(head.endsWith("üzerinde."));
  assert.equal(rest, "Hisse %8,2 geriledi.");
});

test("kısaltma ve ondalık nokta cümle bitirmez", () => {
  assert.equal(splitFirstSentence("Revenue at Micron Technology Inc. The Boise company rose 3.9 percent. Shares fell.")[1], "Shares fell.");
  assert.equal(splitFirstSentence("Demand came mostly from the U.S. Treasury and allies this time. Next.")[1], "Next.");
});

test("ay kısaltması ve sıra sayısı cümle bitirmez, yıl bitirir", () => {
  const [en] = splitFirstSentence("Revenue for the quarter ended Nov. 30 rose 12% to a record. Shares fell.");
  assert.equal(en, "Revenue for the quarter ended Nov. 30 rose 12% to a record.");
  const [tr] = splitFirstSentence("Şirket yılı rekorla geride bıraktı ve 1. Çeyrek rehberini yükseltti. Hisse arttı.");
  assert.equal(tr, "Şirket yılı rekorla geride bıraktı ve 1. Çeyrek rehberini yükseltti.");
  assert.equal(splitFirstSentence("Yönetim ilk teslimatı bekliyor: tarih 2026. Hisse geriledi.")[1], "Hisse geriledi.");
});

test("tek cümlelik metin olduğu gibi kalır", () => {
  assert.deepEqual(splitFirstSentence("Gelir yıllık %187 büyüdü"), ["Gelir yıllık %187 büyüdü", ""]);
});
