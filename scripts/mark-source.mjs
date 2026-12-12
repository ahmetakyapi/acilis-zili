import { readFile } from "node:fs/promises";

// Klasik sekme, maskeli simge, bildirim rozeti ve her iki posta filmi
// şekilleri aynı dosyadan alır. Tokmak, filmde ayrı hareket eder.
export const svg = await readFile(new URL("../app/icon.svg", import.meta.url), "utf8");
export const defs = svg.match(/<defs>([\s\S]*?)<\/defs>/)?.[1];
const mark = svg.match(/<svg id="bell"[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/);
export const viewBox = mark?.[1];
export const bell = mark?.[2];
export const clapper = bell?.match(/<circle\b[^>]*\/>/)?.[0];
if (!defs || !bell || !clapper) throw new Error("app/icon.svg içinde zil, tokmak veya karo bulunamadı.");
