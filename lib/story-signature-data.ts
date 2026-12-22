import { inArray, sql } from "drizzle-orm";
import { parseBlocks, type Block } from "@/components/article/parse-blocks";
import { db } from "./db";
import { stories } from "./schema";
import { EXCERPT_CHARS, storyExcerpt } from "./story-excerpt";
import {
  pickSignature,
  SIGNATURE_PRIORITY,
  signaturePattern,
  type SignatureBlock,
} from "./story-signature";

/**
 * Arşiv kartlarının imza blokları — `slug:locale` → blok (24 Ekim).
 *
 * GÖVDE ÇEKİLMİYOR. Kartın imzası için 24-600 yazının gövdesini (ortalama
 * 8 KB) indirmek liste sayfasını gövde sayfası kadar ağırlaştırırdı.
 * Postgres her aday türün İLK bloğunu kendisi kesip veriyor (kalıp ve
 * doğruluk ölçümü `signaturePattern`): satır başına ortalama 427 bayt,
 * arşivin tamamı 322 satırda tek sorgu ~1 sn (soğuk Neon, yerelden ölçüldü;
 * sayfa en çok 600 yazı basıyor, varsayılan 24).
 *
 * Satır, listenin GÖSTERDİĞİ dildeki sürüm: çevirisi olmayan yazı kartta
 * orijinaliyle duruyor, imzası da orijinalinden. Sorgu düşerse boş harita
 * döner — kartlar bugünkü logo şeridine iner, sayfa çökmez.
 *
 * YAZININ RAKAMLARI DA (22 Aralık 2026, sahibinin sözü: "şu alttaki boşluğu
 * da değerlendirelim", "yan taraflar boşsa zenginleşsin"). Sorgu her yazının
 * ilk `::: sayilar` bloğunu zaten çekiyordu (imza adayı); imza başka bir
 * türse o blok `stats` olarak da dönüyor ve manşetin veri sütunu ile ayın
 * geniş kartı boş kalan yeri yazının kendi rakamlarıyla dolduruyor
 * (`lib/story-figures.ts` → `storyHighlights`). Yeni sorgu, yeni kolon yok.
 */
export type StorySignatureEntry = {
  block: SignatureBlock;
  /** Yazının ilk `::: sayilar` bloğu; yoksa null. */
  stats: Extract<Block, { kind: "stats" }> | null;
  /** Gövdenin ilk düz paragrafı, işaretsiz; yoksa null (`storyExcerpt`). */
  excerpt: string | null;
};

export async function getStorySignatures(
  rows: readonly { slug: string; locale: string; dek?: string | null }[],
): Promise<Map<string, StorySignatureEntry>> {
  const out = new Map<string, StorySignatureEntry>();
  if (rows.length === 0) return out;
  const wanted = new Map(rows.map((row) => [`${row.slug}:${row.locale}`, row.dek ?? null]));
  try {
    const found = await db
      .select({
        slug: stories.slug,
        locale: stories.locale,
        flow: sql<string | null>`substring(${stories.bodyMd} from ${signaturePattern("flow")})`,
        shift: sql<string | null>`substring(${stories.bodyMd} from ${signaturePattern("shift")})`,
        bars: sql<string | null>`substring(${stories.bodyMd} from ${signaturePattern("bars")})`,
        stats: sql<string | null>`substring(${stories.bodyMd} from ${signaturePattern("stats")})`,
        chart: sql<string | null>`substring(${stories.bodyMd} from ${signaturePattern("chart")})`,
        head: sql<string | null>`left(${stories.bodyMd}, ${EXCERPT_CHARS})`,
      })
      .from(stories)
      .where(inArray(stories.slug, [...new Set(rows.map((row) => row.slug))]));

    for (const row of found) {
      const key = `${row.slug}:${row.locale}`;
      if (!wanted.has(key)) continue;
      /* Adaylar öncelik sırasıyla tek metne diziliyor; seçim yine
         ayrıştırılmış bloklardan (`pickSignature`), yani yazı sayfasındaki
         çizimle aynı ayrıştırıcıdan geçiyor. */
      const markdown = SIGNATURE_PRIORITY.map((kind) => row[kind])
        .filter((part): part is string => Boolean(part))
        .join("\n\n");
      const parsed = markdown ? parseBlocks(markdown, row.locale) : [];
      const block = pickSignature(parsed);
      const stats = parsed.find((b): b is Extract<Block, { kind: "stats" }> => b.kind === "stats") ?? null;
      const excerpt = storyExcerpt(row.head, row.locale, wanted.get(key));
      if (block) out.set(key, { block, stats, excerpt });
    }
  } catch (error) {
    const mesaj = error instanceof Error ? error.message : String(error);
    console.error(`[veri] getStorySignatures okunamadı: ${mesaj}`);
  }
  return out;
}
