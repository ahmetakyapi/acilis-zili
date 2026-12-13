import { writeFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import { OG_SIZE, ogFonts, sectionOg } from "../../../lib/og";
import tr from "../../../lib/i18n/dictionaries/tr";

// Depoya eklenen kapak saat dilimi değişince eskimeyecek şekilde çizilir.
async function render() {
  const banner = await sectionOg({
    section: "/piyasalar",
    eyebrow: tr.brand.marketTagline,
    title: tr.brand.tagline.replace(/ (\S+)$/, "\u00a0$1"),
    dek: "ABD borsasının takvimini, bilançoları ve haberleri Türkiye saatiyle takip et.",
    chips: ["Piyasalar", "Şirketler", "Bilançolar", "Teknik Analiz"],
  });
  const image = new ImageResponse(banner, { ...OG_SIZE, fonts: await ogFonts() });
  await writeFile("docs/acilis-zili.png", new Uint8Array(await image.arrayBuffer()));
}

void render();
