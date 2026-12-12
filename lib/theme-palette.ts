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
    page: "#101113", card: "#1b1c20", accent: "#b0bdd9", onPrimary: "#0a0a0b",
    strong: "#eeeef0", body: "#c3c4cc", muted: "#a8abb6", brass: "#d6b979",
    up: "#77cba9", down: "#f58d99", lane: "rgb(255 255 255 / 0.055)",
    rule: "rgb(255 255 255 / 0.16)", water: "rgb(176 189 217 / 0.055)",
  },
} as const satisfies Record<Theme, Record<string, string>>;

/** Kök düzen çalışmadığında bile okuyucunun açık seçimini koru. */
export function themeFromCookie(raw: string): Theme | undefined {
  const prefix = THEME_COOKIE + "=";
  const value = raw.split(";").map(pair => pair.trim()).find(pair => pair.startsWith(prefix))?.slice(prefix.length);
  return isTheme(value) ? value : undefined;
}
