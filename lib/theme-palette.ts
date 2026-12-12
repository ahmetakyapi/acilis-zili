import { THEME_COOKIE, isTheme, type Theme } from "./i18n/config";

/** Sayfa CSS'ini okuyamayan çıktılar aynı tonları kullanır. Sunucu
 * künyesi, SVG, hata sayfası ve iki temayı yan yana gösteren maket için
 * ortak kopya. Asıl palet globals.css, eşleşme testi theme-contrast.test.ts. */
export const THEME_PALETTE = {
  light: {
    page: "#f2f6fb", card: "#ffffff", accent: "#0b69b8", onPrimary: "#ffffff",
    strong: "#101c2b", body: "#3a5067", muted: "#52667a", brass: "#8c7200",
    up: "#0c7350", down: "#c01a3d", lane: "rgb(16 32 52 / 0.06)",
    rule: "rgb(16 32 52 / 0.17)", water: "rgb(13 116 196 / 0.045)",
  },
  dark: {
    page: "#08101a", card: "#111b29", accent: "#3cb7fb", onPrimary: "#06121f",
    strong: "#e4ecf4", body: "#afc1d4", muted: "#92a6bb", brass: "#dcc057",
    up: "#40d699", down: "#fa6680", lane: "rgb(255 255 255 / 0.065)",
    rule: "rgb(255 255 255 / 0.2)", water: "rgb(60 183 251 / 0.06)",
  },
} as const satisfies Record<Theme, Record<string, string>>;

/** Kök düzen çalışmadığında bile okuyucunun açık seçimini koru. */
export function themeFromCookie(raw: string): Theme | undefined {
  const prefix = THEME_COOKIE + "=";
  const value = raw.split(";").map(pair => pair.trim()).find(pair => pair.startsWith(prefix))?.slice(prefix.length);
  return isTheme(value) ? value : undefined;
}
