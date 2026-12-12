import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Renklerin sayısal denetimi. Yalnız doğrudan zemin ve token birleşimini
// ölçer. Başka bir yüzeydeki veya resim üzerindeki metni kapsamaz.
const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
type RGB = number[];
function luminance(rgb: RGB) {
  return rgb.map(raw => raw / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
}
for (const theme of ["light", "dark"]) {
  test(`${theme} temada gövde, künye, etkileşim ve yön renkleri`, () => {
    const block = css.split(`:root[data-theme="${theme}"] {`)[1].split("}")[0];
    function color(name: string, bg?: RGB): RGB {
      const value = block.match(new RegExp(`--${name}: ([^;]+);`))?.[1];
      assert.ok(value, name);
      if (value.startsWith("var(")) return color(value.slice(6, -1), bg);
      if (value.startsWith("#")) return value.slice(1).match(/../g)!.map(c => parseInt(c, 16));
      const rgba = value.match(/[\d.]+/g)!.map(Number);
      assert.ok(bg && rgba.length === 4, name);
      return bg.map((channel, i) => channel * (1 - rgba[3]) + rgba[i] * rgba[3]);
    }
    function check(name: string, bg: RGB, threshold = 4.5) {
      const a = luminance(color(name)), b = luminance(bg);
      const ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
      assert.ok(ratio >= threshold, `${name} ≈ ${ratio.toFixed(2)} / ${threshold}`);
    }
    const page = color("page-bg");
    for (const name of ["text-strong", "text-body", "text-soft", "text-muted"]) {
      check(name, page);
      check(name, color("surface-elevated", page));
    }
    check("primary", page);
    check("primary-ink", color("primary-wash", page));
    check("on-primary", color("primary"));
    check("on-primary", color("primary-hover"));
    check("display-stop-3", page, 3);
    for (const direction of ["up","down"]) check(direction, color(direction + "-wash", page));
  });
}
