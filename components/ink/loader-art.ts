import { sectionForPath, sectionImage } from "@/components/brand/section-art";
import { stripLocale } from "@/lib/i18n/routing";
import type { InkSceneName } from "@/lib/ink/scenes";

export type LoaderArt = {
  src: string;
  width: number;
  height: number;
  /* Görselin kendi piksel koordinatlarında iki yansıma noktası.
     SVG'nin viewBox'ı resimle aynı. Dar ekranda da camın ve metalin
     üstünde kalır, şeffaf alana taşınmaz. */
  highlights: [x: number, y: number][];
};

const bell: LoaderArt = {
  src: "/art/seans-zili.webp", width: 600, height: 500,
  highlights: [[429, 79], [230, 321]],
};

/* Yol ve dil çözümü yalnız sceneForPath'te. Saydam bir çizimi olmayan
   hedeflerde (ör. haber presi, bilanço terazisi) mürekkep filmi kalır. */
export const LOADER_ART: Partial<Record<InkSceneName, LoaderArt>> = {
  intro: bell,
  dayStrip: {
    src: "/art/takvim.webp", width: 288, height: 216,
    highlights: [[190, 31], [166, 134]],
  },
  ringing: bell,
  searching: {
    src: "/art/sirketler.webp", width: 480, height: 360,
    highlights: [[329, 141], [121, 189]],
  },
  lens: {
    src: "/art/mercek.webp", width: 480, height: 360,
    highlights: [[183, 94], [340, 203]],
  },
  chart: {
    src: "/art/acilis-zili-wall-street.webp", width: 570, height: 380,
    highlights: [[138, 156], [474, 256]],
  },
};

/** Örneğin Teknik Analiz ve Piyasalar aynı filmle açılırdı. Bölümün
 * kendi çizimi varsa öncelik onda, diğer yollarda eski film korunur. */
export function loaderArt(scene: InkSceneName, pathname?: string): LoaderArt | undefined {
  const fallback = LOADER_ART[scene];
  const section = pathname && sectionForPath(stripLocale(pathname));
  if (!section) return fallback;
  const image = sectionImage(section);
  return fallback?.src === image.src ? fallback : { ...image, highlights: [] };
}
