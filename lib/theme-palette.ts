import { THEME_COOKIE, isTheme, type Theme } from "./i18n/config";

/** Sayfa CSS'ini okuyamayan çıktılar aynı tonları kullanır. Sunucu
 * künyesi, SVG, hata sayfası ve iki temayı yan yana gösteren maket için
 * ortak kopya. Asıl palet globals.css, eşleşme testi theme-contrast.test.ts. */
export const THEME_PALETTE = {
  light: {
    page: "#eef1f5", card: "#ffffff", accent: "#2453c6", onPrimary: "#ffffff",
    strong: "#15161a", body: "#3f424b", muted: "#5f626c", brass: "#8c7200",
    up: "#0c7048", down: "#c21f3a", lane: "rgb(16 28 52 / 0.075)",
    rule: "rgb(16 28 52 / 0.19)", water: "rgb(36 83 198 / 0.045)",
  },
  dark: {
    page: "#0d1117", card: "#161c25", accent: "#8fb4ff", onPrimary: "#0a0a0b",
    strong: "#f1f4f9", body: "#cbd3de", muted: "#a9b4c3", brass: "#d6b979",
    up: "#4fd0a0", down: "#ff7f8a", lane: "rgb(255 255 255 / 0.07)",
    rule: "rgb(255 255 255 / 0.16)", water: "rgb(143 180 255 / 0.07)",
  },
} as const satisfies Record<Theme, Record<string, string>>;

/** Kök düzen çalışmadığında bile okuyucunun açık seçimini koru. */
export function themeFromCookie(raw: string): Theme | undefined {
  const prefix = THEME_COOKIE + "=";
  const value = raw.split(";").map(pair => pair.trim()).find(pair => pair.startsWith(prefix))?.slice(prefix.length);
  return isTheme(value) ? value : undefined;
}
