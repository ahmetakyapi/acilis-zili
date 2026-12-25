import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBlocks } from "../components/article/parse-blocks";

const shift = (a: string, b: string, locale: string) => {
  const block = parseBlocks(`::: oncesi\n${a} | Önce\n${b} | Sonra\n:::`, locale).find((item) => item.kind === "shift");
  return block && block.kind === "shift" ? block : null;
};

test("öncesi/sonrası yüzdesi dilin sayı yazımıyla okunur", () => {
  assert.equal(Math.round(shift("$32.1B", "$33.4B", "en")!.deltaPct! * 10) / 10, 4);
  assert.equal(Math.round(shift("950", "1,250", "en")!.deltaPct! * 10) / 10, 31.6);
  assert.equal(Math.round(shift("32,1 Mr $", "33,4 Mr $", "tr")!.deltaPct! * 10) / 10, 4);
  assert.equal(Math.round(shift("−4,2", "−3,1", "tr")!.deltaPct! * 10) / 10, 26.2);
  assert.equal(shift("$32.1B", "19 M", "en")!.deltaPct, null);
  assert.equal(shift("%52", "%81", "tr")!.deltaPoints, 29);
});
