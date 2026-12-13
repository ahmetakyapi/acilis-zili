import { ImageResponse } from "next/og";
import { OG_CONTENT_TYPE, OG_SIZE, ogFonts, sectionOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "Bilançolar · Açılış Zili";

export default async function SectionOgImage() {
  return new ImageResponse(
    await sectionOg({
      section: "/bilancolar",
      eyebrow: "Takvim ve Analiz",
      title: "Bilançolar",
      dek: "Şirketlerin finansal sonuç tarihleri ve okunmuş çeyrek analizleri.",
      chips: ["Takvim", "Analizler", "Takip Ettiklerim"],
    }),
    { ...size, fonts: await ogFonts() },
  );
}
