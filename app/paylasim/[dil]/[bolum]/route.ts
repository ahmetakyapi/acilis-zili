import { ImageResponse } from "next/og";
import { SECTION_ART, sectionForPath } from "@/components/brand/section-art";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { getDictionary } from "@/lib/i18n";
import { isLocale, LOCALES } from "@/lib/i18n/config";
import { OG_SIZE, ogFonts, sectionOg } from "@/lib/og";
import { TAB_CARDS, sectionCardUrl } from "@/lib/og-image";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const paths = ["/", ...Object.keys(SECTION_ART), ...Object.keys(TAB_CARDS)];
  return LOCALES.flatMap((dil) => paths.flatMap((path) => {
    const url = sectionCardUrl(path, dil);
    return url ? [{ dil, bolum: url.slice(url.lastIndexOf("/") + 1) }] : [];
  }));
}

export async function GET(_request: Request, ctx: RouteContext<"/paylasim/[dil]/[bolum]">) {
  const { dil, bolum } = await ctx.params;
  if (!isLocale(dil) || !bolum.endsWith(".png")) return new Response(null, { status: 404 });
  const t = getDictionary(dil);
  const slug = bolum.slice(0, -4);
  const home = slug === "anasayfa";
  const tab = Object.entries(TAB_CARDS).find(([, name]) => name === slug)?.[0];
  const path = home ? "/" : tab ?? "/" + slug;
  const section = home ? "/piyasalar" : sectionForPath(path);
  if (!section || !sectionCardUrl(path, dil)) return new Response(null, { status: 404 });
  const item = NAV_ITEMS.find((entry) => entry.href === section);
  const copy = home ? [t.brand.tagline, t.brand.description]
    : tab === "/takvim?tur=temettu" ? [t.marketExtras.dividendTitle, t.marketExtras.dividendSubtitle]
    : tab === "/bilancolar/analizler" ? [t.analysis.symbolPanelTitle, t.directory.analysisDescription]
    : tab === "/bilancolar/takip" ? [t.analysis.title, t.earnings.tabWatchlist]
    : [item?.label(t) ?? t.brand.tagline, item?.hint?.(t) ?? t.brand.description];
  return new ImageResponse(await sectionOg({
    section,
    brand: t.brand.name,
    eyebrow: t.brand.marketTagline,
    title: copy[0],
    dek: copy[1],
  }), { ...OG_SIZE, fonts: await ogFonts() });
}
