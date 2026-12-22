import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import manifest from "../app/manifest";
import { createThemeChange } from "../components/layout/theme-change";
import { DEFAULT_THEME, THEMES } from "../lib/i18n/config";
import { THEME_PALETTE, themeFromCookie } from "../lib/theme-palette";

// Renklerin sayısal denetimi. Yalnız doğrudan zemin ve token birleşimini
// ölçer. Başka bir yüzeydeki veya resim üzerindeki metni kapsamaz.
const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const plate = readFileSync("components/iso/iso.css", "utf8");
const bridge = readFileSync("components/iso/bridge.css", "utf8");
const fromHex = (hex: string) => hex.slice(1).match(/../g)!.map(c => parseInt(c, 16));
type RGB = number[];
function luminance(rgb: RGB) {
  return rgb.map(raw => raw / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
}
for (const theme of THEMES) {
  test(`${theme} temada gövde, künye, etkileşim ve yön renkleri`, () => {
    const block = css.split(`:root[data-theme="${theme}"] {`)[1].split("}")[0];
    function color(name: string, bg?: RGB): RGB {
      const value = block.match(new RegExp(`--${name}: ([^;]+);`))?.[1];
      assert.ok(value, name);
      if (value.startsWith("var(")) return color(value.slice(6, -1), bg);
      if (value.startsWith("#")) return fromHex(value);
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
    const panel = fromHex(THEME_PALETTE[theme].card);
    const iso = plate.split(theme === "light" ? '.iso[data-theme="light"]{' : ".iso{")[1].split("}")[0];
    const figure = fromHex(iso.match(/--anatomy-card:(#[a-f\d]+);/i)![1]);
    for (const name of ["text-body", "text-muted", "text-strong"]) check(name, figure);
    for (const name of ["up", "down", "primary"]) check(name, figure, 3);
    const solid = color("surface-solid", page).map(Math.round);
    assert.deepEqual(color("panel-fixed"), solid);
    for (const name of ["text-strong", "text-body", "text-muted", "text-soft", "flat", "brass-ink", "hold-ink", "primary"]) {
      check(name, panel);
      check(name, solid);
    }
    check("hold-ink", color("hold-wash", panel));
    for (const name of ["up", "down"]) check(name, color(name + "-wash", panel));
    for (const name of ["text-strong", "text-body", "text-soft", "text-muted"]) {
      check(name, page);
      check(name, color("surface-elevated", page));
    }
    if (theme === "dark") {
      for (const surface of [panel, solid, color("overlay-surface")]) {
        check("hold-ink", color("hold-wash", surface));
        check("primary-ink", color("primary-wash", surface));
        check("text-muted", color("primary-tint", surface));
        check("line-focus", surface, 3);
        for (const series of ["chart-a", "chart-b", "chart-c", "chart-d", "party-dem", "party-rep", "odds-yes"]) {
          check(series, surface, 3);
        }
        check("display-stop-3", surface);
        for (const direction of ["up","down"]) check(direction, color(direction + "-wash", surface));
      }
    }
    check("primary", page);
    check("primary-ink", color("primary-wash", page));
    check("on-primary", color("primary"));
    check("on-primary", color("primary-hover"));
    check("display-stop-3", page, 3);
    for (const direction of ["up","down"]) check(direction, color(direction + "-wash", page));
  });
}

test("şemaların durum renkleri açık temanın yerel kuralında kaybolmaz", () => {
  const shared = bridge.split(":root.iso[data-theme] {")[1].split("}")[0];
  for (const [local, global] of [["green", "up"], ["red", "down"], ["blue", "primary"], ["muted", "text-muted"], ["text", "text-body"]]) {
    assert.ok(shared.includes(`--anatomy-${local}: var(--${global});`));
  }
});

const cssNames = {
  page: "page-bg", card: "premium-surface", accent: "primary", onPrimary: "on-primary",
  strong: "text-strong", body: "text-body", muted: "text-muted", brass: "brass",
  up: "up", down: "down", lane: "line-soft", rule: "line-strong", water: "primary-tint",
} as const;

for (const theme of THEMES) {
  test(`${theme} için sayfa, maket, grafik ve sunucu çıktısının renkleri eşleşir`, () => {
    const root = css.split(`:root[data-theme="${theme}"] {`)[1].split("}")[0];
    // --premium-surface açıkta :root, koyuda ayrı bir blokta tanımlı.
    const card = [...css.matchAll(/--premium-surface:\s*(#[a-f\d]+);/gi)];
    assert.equal(card.length, 2);
    for (const key of Object.keys(cssNames) as (keyof typeof cssNames)[]) {
      const actual = key === "card" ? card[theme === "light" ? 0 : 1][1]
        : root.match(new RegExp(`--${cssNames[key]}:\\s*([^;]+);`))?.[1].trim();
      assert.equal(actual, THEME_PALETTE[theme][key], key);
    }
    assert.match(root, /--flat:\s*var\(--text-muted\);/);
    assert.match(root, new RegExp(`color-scheme: ${theme};`));
    assert.ok(root.includes(`--chrome: ${THEME_PALETTE[theme].page};`));
  });
}

test("kurulu uygulamanın ilk zemini varsayılan sayfa zemini", () => {
  const pwa = manifest();
  assert.equal(pwa.theme_color, THEME_PALETTE[DEFAULT_THEME].page);
  assert.equal(pwa.background_color, pwa.theme_color);
});

test("kök hata ekranı kayıtlı temayı yalnız geçerli tercihte kullanır", () => {
  assert.equal(themeFromCookie("az-locale=en; az-theme=dark; a=1"), "dark");
  assert.equal(themeFromCookie("az-theme=light"), "light");
  for (const invalid of ["", "az-theme=auto", "az-theme=darkness", "old-az-theme=dark", "name=az-theme=light"]) {
    assert.equal(themeFromCookie(invalid), undefined);
  }
});

test("tema geçişinde ilk kare gelmeden seçim geri alınabilir, yalnız son tercih uygulanır", () => {
  const request = createThemeChange();
  const drawn: string[] = [];
  assert.equal(request("light", "light", () => assert.fail()), null);
  const old = request("light", "dark", () => drawn.push("eski"));
  assert.equal(request("light", "dark", () => assert.fail()), null);
  const undo = request("light", "light", () => drawn.push("açık"));
  assert.ok(old && undo);
  undo();
  old();
  const last = request("light", "dark", () => drawn.push("koyu"));
  assert.ok(last);
  old();
  last();
  last();
  assert.deepEqual(drawn, ["açık", "koyu"]);
});

/* 22 Aralık 2026: temalar panosunda üye karosu yüzdesini kendisi yazar (sahibinin
   sözü: "Yuzde degeri yazmiyor anlasilmiyor"). Kademeli ısı tonu ve onun
   künyesi kalktı; karo zemini yönün yıkaması, yüzde yön renginde. Bu çift
   yukarıda iki temada ≥ 4,5:1 ölçülüyor ("up"/"down" on "-wash"). */
test("tema panosunda üye karosu yüzdeyi yön renginde, yönün yıkamasında yazar", () => {
  const styles = readFileSync("components/themes/ThemeBoard.module.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const board = readFileSync("components/themes/ThemeBoard.tsx", "utf8");
  for (const dir of ["up", "down"]) {
    assert.match(styles, new RegExp(`\\.chip\\[data-tone="${dir}"\\]\\s*\\{[^}]*background:var\\(--${dir}-wash\\)`));
    assert.match(styles, new RegExp(`\\.chip\\[data-tone="${dir}"\\] \\.chipPct\\s*\\{\\s*color:var\\(--${dir}\\)`));
  }
  /* Yazısız renk kalmadı: kademeli ton ve üstüne gelince okunan ipucu yok. */
  assert.doesNotMatch(styles, /data-level=/);
  assert.doesNotMatch(board, /data-tip=/);
  /* 22 Aralık 2026 (ikinci tur): "+N" kademeleri kalktı; ilk 9 üye görünür,
     kalanı "Devamını Gör" (`data-extra` kapalıyken gizli). Küçük kartın her
     sütun kademesinin (`CARD_COLUMNS`, 3 tabanda) bir kapsayıcı kuralı var. */
  assert.ok(!styles.includes(".more[data-t="));
  assert.match(styles, /\.membersBox:not\(\[data-open\]\) \[data-extra\]\s*\{\s*display:none;/);
  const columns = board.match(/const CARD_COLUMNS = \[([\d, ]+)\]/)![1].split(",").map((value) => Number(value.trim()));
  for (const m of columns.slice(1)) assert.ok(styles.includes(`--cols:var(--m${m}, ${m})`), `sütun ${m}`);
});
