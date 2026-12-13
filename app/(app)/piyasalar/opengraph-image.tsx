import { ImageResponse } from "next/og";
import { OG_CONTENT_TYPE, OG_SIZE, ogFonts, sectionOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "Piyasalar · Açılış Zili";

export default async function SectionOgImage() {
  return new ImageResponse(
    await sectionOg({
      section: "/piyasalar",
      eyebrow: "ABD Piyasası",
      title: "Piyasalar",
      dek: "Endeksler, piyasa genişliği ve gün içi hareket: piyasanın nabzı.",
      chips: ["Endeksler", "Piyasa Genişliği", "Isı Haritası"],
    }),
    { ...size, fonts: await ogFonts() },
  );
}
