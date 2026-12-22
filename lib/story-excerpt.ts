import { parseBlocks } from "@/components/article/parse-blocks";

/**
 * GÖVDENİN BAŞI (22 Aralık 2026, sahibinin sözü: ayın geniş kartında
 * "özet ile alttaki şirket satırı arasında boşluk", "hangi yazı gelirse
 * gelsin dolu dursun"). Geniş kartın sağ kolonu (imza + `::: sayilar`)
 * özetten hep uzun; boşluğun boyu yazıya göre değişiyor, sabit bir içerikle
 * kapanmıyor. Kart artık özetin altında yazının kendi ilk paragrafını
 * gösteriyor ve CSS onu kalan yer kadar açıyor (`.cardMore`): boşluk ne
 * kadarsa o kadar metin, fazlası solarak kesiliyor. Uydurma yok, yazının
 * kendi cümlesi. Sorgu gövdenin yalnız ilk 900 karakterini çekiyor (24
 * yazıda ~22 KB); kesilmiş son blok yarım olabileceği için alınmıyor.
 */
export const EXCERPT_CHARS = 900;

export function storyExcerpt(head: string | null, locale: string, dek?: string | null): string | null {
  if (!head) return null;
  const blocks = parseBlocks(head, locale);
  /* Son blok kesilmiş olabilir: gövde 900 karakterden uzunsa atılıyor. */
  const whole = head.length >= EXCERPT_CHARS ? blocks.slice(0, -1) : blocks;
  for (const block of whole) {
    if (block.kind !== "paragraph") continue;
    const text = plainInline(block.text);
    if (text.length < 60) continue;
    if (dek && plainInline(dek).startsWith(text.slice(0, 40))) continue;
    return text;
  }
  return null;
}

/** Satır içi işaretler (bağlantı, kalın, eğik, kod) ayıklanmış düz metin. */
export function plainInline(text: string): string {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|\*|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
