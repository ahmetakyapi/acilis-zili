#!/usr/bin/env node
/**
 * Ortak dil sayacı: bir ekranın KENDİ İÇİNDE tutarlı olup olmadığını sayar.
 *
 *   NODE_PATH=$(npm root -g) node .claude/skills/gorsel-tur/dil.mjs \
 *     http://localhost:3110 ana=/ hisse=/hisse/NVDA
 *   GENISLIKLER=390,1440 TEMA=dark BUTCE=8000 ... dil.mjs https://aciliszili.com ana=/
 *
 * NEDEN (1 Ocak 2027): taşma ölçümü (`olc.mjs`) tertemizken sahibi ekranları
 * "çok karışık" buldu. Karışıklık taşma değil ÇEŞİTLİLİKTİ: aynı rolde dört
 * başlık boyu, altı "devamı" biçimi, kutu içinde kutu, 12 bin piksel sayfa.
 * Bu sayılar yargı değil sorudur: her fazla çeşit ya birleşir ya gerekçelenir.
 *
 * Sütunlar
 *   boy      sayfa yüksekliği (BUTCE verilirse aşan satır "!" alır)
 *   h2       bölüm başlığı boyları (punto:adet); hedef tek boy, en çok iki
 *   punto    sayfadaki farklı yazı boyu sayısı; hedef ≤ 8
 *   ağırlık  farklı yazı kalınlığı sayısı; hedef ≤ 4
 *   kutu     panelin içinde ayrıca zeminli ve yuvarlak köşeli büyük blok
 *            (≥ 120×56; bağlantı kart dahil); çizim ve buton hariç
 *   çerçeve  panelin içinde dört yanı çizgili blok
 *   hap      panel başına düşen zeminli küçük etiketin en yükseği
 *   ok       metninde → ↗ › ya da + ile biten bağlantı/buton
 *   açan     yerinde açan anahtar biçimi (punto/kalınlık/zemin/çerçeve çeşidi)
 *   paragraf panel içinde 160 karakterden uzun açıklama
 */
import { createRequire } from "module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [base, ...pairs] = process.argv.slice(2);
if (!base || pairs.length === 0) {
  console.error("kullanım: dil.mjs <taban-adres> ad=/rota [ad=/rota ...]");
  process.exit(2);
}
const WIDTHS = (process.env.GENISLIKLER ?? "390").split(",").map(Number);
const THEME = process.env.TEMA ?? "light";
const BUDGET = Number(process.env.BUTCE ?? 0);

function count() {
  const main = document.querySelector("main") ?? document.body;
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true }); };
  const clear = (c) => c === "transparent" || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c);
  const all = [...main.querySelectorAll("*")].filter((el) => !el.closest("svg, .sr-only") && shown(el));
  const text = all.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const sizes = new Set(), weights = new Set();
  for (const el of text) { const s = getComputedStyle(el); sizes.add(Math.round(parseFloat(s.fontSize))); weights.add(s.fontWeight); }
  const h2 = {};
  for (const el of main.querySelectorAll("h2")) if (shown(el) && !el.matches(".sr-only")) { const k = Math.round(parseFloat(getComputedStyle(el).fontSize)); h2[k] = (h2[k] ?? 0) + 1; }
  let box = 0, frame = 0; const pills = new Map();
  for (const el of all) {
    const panel = el.parentElement?.closest(".panel, [class*=panel]");
    if (!panel || el.matches("button, input, label, img, canvas, tr, td, th")) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    const filled = !clear(s.backgroundColor) && s.backgroundColor !== getComputedStyle(panel).backgroundColor;
    const round = parseFloat(s.borderRadius) >= 6;
    if (r.width >= 120 && r.height >= 56) {
      if (filled && round) box++;
      if (["Top", "Right", "Bottom", "Left"].every((k) => parseFloat(s[`border${k}Width`]) > 0 && !clear(s[`border${k}Color`]))) frame++;
    } else if (filled && round && r.height >= 16 && r.height <= 34 && el.textContent.trim()) pills.set(panel, (pills.get(panel) ?? 0) + 1);
  }
  const actions = all.filter((el) => el.matches("a, button, label, summary"));
  const arrows = actions.filter((el) => /[→↗›+]\s*$/.test(el.textContent.trim())).length;
  const folds = new Set(actions.filter((el) => el.matches("label[for], summary, [aria-expanded]")).map((el) => { const s = getComputedStyle(el); return [Math.round(parseFloat(s.fontSize)), s.fontWeight, clear(s.backgroundColor) ? "düz" : "zemin", parseFloat(s.borderTopWidth) > 0 ? "çerçeve" : "çizgisiz"].join("/"); }));
  const long = [...main.querySelectorAll(".panel p, [class*=panel] p")].filter((el) => shown(el) && el.textContent.trim().length > 160).length;
  return { boy: document.documentElement.scrollHeight, h2, punto: sizes.size, agirlik: weights.size, kutu: box, cerceve: frame, hap: Math.max(0, ...pills.values()), ok: arrows, acan: [...folds], paragraf: long };
}

const browser = await chromium.launch();
let failed = 0;
for (const width of WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height: width <= 480 ? 844 : 900 }, reducedMotion: "reduce" });
  await context.addCookies([{ name: "az-theme", value: THEME, url: base }]);
  await Promise.all(pairs.map(async (pair) => {
    const at = pair.indexOf("="), name = pair.slice(0, at), page = await context.newPage();
    try {
      const res = await page.goto(base + pair.slice(at + 1), { waitUntil: "load", timeout: 60_000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      if (res?.status() !== 200) throw new Error(`http=${res?.status()}`);
      const r = await page.evaluate(count);
      console.log(`${name} ${width} boy=${r.boy}${BUDGET && r.boy > BUDGET ? "!" : ""} h2=${Object.entries(r.h2).map(([k, v]) => `${k}:${v}`).join(",") || "-"} punto=${r.punto} ağırlık=${r.agirlik} kutu=${r.kutu} çerçeve=${r.cerceve} hap=${r.hap} ok=${r.ok} açan=${r.acan.length} paragraf=${r.paragraf}${r.acan.length > 1 ? `\n    açan biçimleri: ${r.acan.join("  ")}` : ""}`);
    } catch (error) { failed++; console.log(`${name} ${width} HATA ${String(error).slice(0, 140)}`); }
  }));
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
