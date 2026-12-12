import { THEME_COOKIE, isTheme, type Theme } from "./i18n/config";

/** Sayfa CSS'ini okuyamayan çıktılar aynı tonları kullanır. Sunucu
 * künyesi, SVG, hata sayfası ve iki temayı yan yana gösteren maket için
 * ortak kopya. Asıl palet globals.css, eşleşme testi theme-contrast.test.ts. */
export const THEME_PALETTE = {
  light: {
    page: "#f3f3f4", card: "#ffffff", accent: "#2453c6", onPrimary: "#ffffff",
    strong: "#15161a", body: "#464850", muted: "#5f626c", brass: "#8c7200",
    up: "#0c7048", down: "#c21f3a", lane: "rgb(10 10 11 / 0.055)",
    rule: "rgb(10 10 11 / 0.15)", water: "rgb(36 83 198 / 0.045)",
  },
  dark: {
    page: "#0b0b0c", card: "#19191c", accent: "#a4b4d8", onPrimary: "#0a0a0b",
    strong: "#e7e7eb", body: "#bcbcc5", muted: "#a1a1ad", brass: "#dcc057",
    up: "#68cda3", down: "#ff8193", lane: "rgb(255 255 255 / 0.055)",
    rule: "rgb(255 255 255 / 0.16)", water: "rgb(164 180 216 / 0.055)",
  },
} as const satisfies Record<Theme, Record<string, string>>;

/** Kök düzen çalışmadığında bile okuyucunun açık seçimini koru. */
export function themeFromCookie(raw: string): Theme | undefined {
  const prefix = THEME_COOKIE + "=";
  const value = raw.split(";").map(pair => pair.trim()).find(pair => pair.startsWith(prefix))?.slice(prefix.length);
  return isTheme(value) ? value : undefined;
}
