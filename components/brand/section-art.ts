/** Dil öneksiz bölüm yolu. Menü, kapak ve paylaşım aynı minyatürü seçer.
 * Hesap işlemleri ve şirket kimlikleri kendi simgelerini korur. */
export const SECTION_ART = {
  "/piyasalar": "acilis-zili-wall-street",
  "/teknik-analiz": "teknik-analiz",
  "/sirketler": "sirketler",
  "/bilancolar": "bilancolar",
  "/mercek": "mercek",
  "/temalar": "temalar",
  "/takvim": "takvim",
  "/olasiliklar": "olasiliklar",
  "/makro": "makro",
  "/karsilastir": "karsilastir",
  "/hisse-secimi": "pusula",
  "/tarama": "tarama",
  "/portfoy": "portfoy",
  "/vergi": "vergi",
  "/araci-kurumlar": "araci-kurumlar",
  "/yatirimcilar": "yatirimcilar",
  "/haberler": "haberler",
  "/bulten": "bulten",
  "/gunun-grafigi": "gunun-grafigi",
  "/seans-silueti": "seans-zili",
  "/bulmaca": "bulmaca",
  "/rehber": "rehber",
  "/sozluk": "sozluk",
  "/topluluk": "topluluk",
  "/favoriler": "favoriler",
  "/yenilikler": "yenilikler",
} as const;

export type Section = keyof typeof SECTION_ART;

export function isSection(path: string): path is Section {
  return Object.hasOwn(SECTION_ART, path);
}

export function sectionImage(section: Section) {
  const art = SECTION_ART[section];
  const [width, height] = art === "acilis-zili-wall-street" ? [570, 380]
    : art === "seans-zili" ? [600, 500]
    : art === "takvim" || art === "portfoy" || art === "pusula" ? [288, 216]
    : [480, 360];
  return { src: `/art/${art}.webp`, width, height };
}

/** Bölümün alt sayfaları aynı görseli taşır. Adres dil öneksiz gelir. */
export function sectionForPath(path: string): Section | undefined {
  if (!path.startsWith("/")) return undefined;
  const root = "/" + path.slice(1).split(/[/?#]/, 1)[0];
  return isSection(root) ? root : undefined;
}
