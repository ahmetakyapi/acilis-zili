/**
 * Tarayıcı açmadan sunucu çıktısını tara. Örnekler olcum/sahte-saglayici
 * verisinden, MOCK_NOW=2026-11-13T18:00:00Z ile. Yalnız yerel sunucuda.
 * Yerleşim, gerçek görünürlük ve istemci etkileşimi bununla ölçülemez.
 */
import { readdirSync, readFileSync } from "node:fs";
import { OTURUM_CEREZI, oturumCerezi } from "../olcum/oturum.mjs";

const port = Number(process.argv[2] ?? 3110);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Yerel port numarası gerekli.");
const base = `http://127.0.0.1:${port}`;
const date = "2026-11-12";
const example = {
  symbol: "NVDA", period: "3c-2026", pair: "nvda-amd", endeks: "sp-500",
  olay: "fomc", gun: date, tarih: date, terim: "fk", username: "deniz_yatirim",
  id: "00000000-0000-4000-8000-000000060000",
  mercek: "softbank-turbin", rehber: "hisse-senedi", temalar: "yapay-zeka",
  yatirimcilar: "warren-buffett", topluluk: "ornek-yazi",
};
function pathOf(file) {
  const path = "/" + file.replace(/^\(app\)\//, "").replace(/page\.tsx$/, "").replace(/\/$/, "");
  const route = path.replace(/\[(\w+)\]/g, (_, name) => {
    if (name === "id" && path.startsWith("/admin/moderasyon")) return "00000000-0000-4000-8000-000000050001";
    if (name === "id" && path.startsWith("/yazilarim")) return "00000000-0000-4000-8000-000000050000";
    const param = name === "slug" ? path.split("/").at(-2) : name;
    if (!example[param]) throw new Error(`Örnek eksik ${file}`);
    return example[param];
  });
  return route.replace("/bilancolar/NVDA/3c-2026", "/bilancolar/HD/3c-2026");
}
const files = readdirSync("app", {recursive:true}).filter(f => /(^|\/)page\.tsx$/.test(f)).sort();
const member = /^\/(admin|analizlerim|ayarlar|bildirimler|claude|favoriler|portfoy|risk-masasi|yazilarim|zil-raporu)(\/|$)/;
const cookie = `${OTURUM_CEREZI}=${await oturumCerezi(base)}`;
const extra = process.argv.includes("--uc");
const themes = process.argv.includes("--temalar") ? ["light", "dark"] : [null];
const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const backgrounds = new Map();
for (const theme of themes) {
  if (!theme) continue;
  const block = css.split(`:root[data-theme="${theme}"] {`)[1]?.split("}")[0];
  const page = block?.match(/--page-bg:\s*(#[\da-f]+);/i)?.[1];
  if (!page) throw new Error(`Zemin bulunamadı (${theme})`);
  backgrounds.set(theme, page);
}
const empty = extra ? `${OTURUM_CEREZI}=${await oturumCerezi(base, "bos_kutu")}` : "";
const counts = new Map();
let seq = 0;
// Kök etiketi tek başına paletin sayfaya bağlandığını göstermez.
// Üretim derlemesinin iki temayı da içeren stil dosyasını bul, her
// yanıtta o dosyanın gerçekten yükleneceğini denetle.
const sheets = new Map();
async function hasPalette(markup) {
  const links = markup.match(/<link\b(?=[^>]*\brel="stylesheet")[^>]*>/gi) ?? [];
  for (const tag of links) {
    const href = tag.match(/\bhref="(\/[^"]+\.css(?:\?[^"]*)?)"/i)?.[1];
    if (!href || !href.startsWith("/_next/static/")) continue;
    if (!sheets.has(href)) {
      const res = await fetch(base + href, { redirect: "error", signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error("Stil alınamadı " + href);
      const source = (await res.text()).replace(/["'\s]/g, "");
      sheets.set(href, [...backgrounds].every(([key, color]) =>
        source.split(`:root[data-theme=${key}]{`)[1]?.split("}")[0].includes("--page-bg:" + color)));
    }
    if (sheets.get(href)) return true;
  }
  return false;
}
async function inspect(route, prefix, who, theme) {
  let path = prefix && route === "/" ? prefix : prefix + route;
  const headers = {"x-forwarded-for":`192.0.2.${1+(seq++%254)}`};
  // Çerçevede açıkça seçilen tema, ev sahibi tarayıcının aksi
  // yöndeki tercihine rağmen korunmalı.
  const embed = theme && route.startsWith("/gomulu/");
  if (embed) path += "?tema=" + (theme === "dark" ? "koyu" : "acik");
  const preference = embed ? (theme === "dark" ? "light" : "dark") : theme;
  const jar = [who, preference && "az-theme=" + preference].filter(Boolean).join("; ");
  if (jar) headers.cookie = jar;
  const res = await fetch(base + path, {headers,redirect:"manual",signal:AbortSignal.timeout(150000)});
  const html = await res.text();
  const markup = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const h1 = markup.match(/<h1\b/g)?.length ?? 0;
  const bad = /(?:NaN|Infinity)(?:%|px|rem|\s*\$|<)|(?:>|")undefined</.test(markup);
  // ssr:false bir grafik boş kimlikle tarayıcıya bırakılır. Sunucu hatasının
  // dolu kimliği veya akıştaki $RX çağrısı vardır. h1 sayısı iskelet dahil.
  const error = /<template\b[^>]*data-dgst="(?!NEXT_)[^"]+"/.test(markup) || /\$RX\("B:/.test(html);
  const root = markup.match(/<html\b[^>]*>/i)?.[0];
  const tint = markup.match(/<meta\b(?=[^>]*\bname="theme-color")[^>]*>/gi) ?? [];
  const mismatch = theme && res.status === 200 && (
    !root?.includes(`data-theme="${theme}"`) || !root.includes(`lang="${prefix ? "en" : "tr"}"`) ||
    tint.length !== 1 || !tint[0].includes(`content="${backgrounds.get(theme)}"`)
  );
  const noStyle = theme && res.status === 200 && !(await hasPalette(markup));
  const result = error || bad ? "HATA" : mismatch ? "TEMA" : noStyle ? "STİL" : res.status === 200 && h1 === 0 ? "BAŞLIK" : String(res.status);
  counts.set(result, (counts.get(result) ?? 0) + 1);
  console.log(result, path, who === empty && extra ? "boş" : who ? "üye" : "misafir", "h1=" + h1, "h2=" + (markup.match(/<h2\b/g)?.length ?? 0),
    "çizim=" + (markup.match(/\bdata-draw\b/g)?.length ?? 0), bad ? "geçersiz sayı" : "", error ? "akış hatası" : "",
    theme ?? "", mismatch ? [root, ...tint].join(" ") : "");
  if (result !== "200" && !(route === "/bulten/haftalik" && result === "308")) process.exitCode = 1;
}

const probes = [];
for (const file of files) {
  const route = pathOf(file);
  const prefixes = file.startsWith("(app)/") ? ["", "/en"] : [""];
  for (const prefix of prefixes) probes.push([route, prefix, member.test(route) ? cookie : ""]);
}
if (extra) {
  for (const prefix of ["", "/en"]) {
    for (const route of [
      ...["ZETA", "WMT", "BE", "SNDK", "SPY", "ANT"].map(s => "/hisse/" + s),
      ...["HD", "WMT", "TSN", "PDD", "RKLB"].map(s => "/bilancolar/" + s),
      ...["AMD", "MU", "TSLA", "AAPL", "INTC", "PLTR", "MRVL", "BE", "SNDK"].map(s => "/teknik-analiz/" + s),
      ...["QQQ", "TSM", "AMD", "BRK.B"].map(s => "/mercek?sembol=" + s),
      "/sirketler?q=solventum",
    ]) probes.push([route, prefix, ""]);
    for (const route of ["/", "/portfoy", "/bildirimler", "/favoriler"]) probes.push([route, prefix, empty]);
    for (const route of ["/", "/claude/NVDA?odak=secim", "/claude/NVDA?sekme=gecmis"]) probes.push([route, prefix, cookie]);
  }
}
for (const args of probes) for (const theme of themes) {
  try {
    await inspect(...args, theme);
  } catch (error) {
    console.error("İSTEK", args[1] + args[0], error.message);
    process.exitCode = 1;
  }
}
console.log(files.length, "şablon", seq, "istek", Object.fromEntries(counts));
