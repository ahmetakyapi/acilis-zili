import { ImageResponse } from "next/og";
import { OG_CONTENT_TYPE, OG_SIZE, ogFonts, sectionOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "Şirketler · Açılış Zili";

export default async function SectionOgImage() {
  return new ImageResponse(
    await sectionOg({
      section: "/sirketler",
      eyebrow: "Dizin",
      title: "Şirketler",
      dek: "ABD borsalarında işlem gören şirketler: sektör, fiyat ve piyasa değeri.",
      chips: ["Sektörler", "Piyasa Değeri", "Haftalık Değişim"],
    }),
    { ...size, fonts: await ogFonts() },
  );
}
