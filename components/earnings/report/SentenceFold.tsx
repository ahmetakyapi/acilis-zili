import type { ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { foldAtSentence } from "@/lib/report-opening";
import { cn } from "@/lib/utils";
import visuals from "./ReportVisuals.module.css";

/**
 * CÜMLEDEN KATLANAN METİN (19 Aralık 2026, Mobil Tur 3).
 *
 * Satır sınırlı kırpma (`line-clamp: 4` + "…") ve maskeyle soldurma metni
 * satırın bittiği yerde, çoğu zaman bir sayının arkasında kesiyordu
 * ("%1,6…"; sahibinin sözü "bu niye 14'te kesilmiş"). Görünen kısım artık tam
 * cümlelerden oluşuyor; kalan cümleler aynı paragrafın devamı olarak
 * "Devamını Oku" ile yerinde açılıyor. Gerekçe ve bölme kuralı
 * `lib/report-opening.ts`.
 *
 * JS'siz onay kutusu (Tur 3'teki `sectionFold` kalıbı): metnin tamamı
 * sunucuda basılı, arama motoru ve ekran okuyucu bütününü okur. `phoneOnly`
 * katlamayı yalnız 640 altında uygular; geniş ekranda metin tamdır.
 */
export function SentenceFold({
  id,
  paragraphs,
  budget,
  render = (text) => text,
  moreLabel,
  lessLabel,
  phoneOnly = false,
  phoneClosed = false,
  lang,
  className,
  paragraphClassName,
}: {
  /** Onay kutusunun kimliği — sayfada tekil. */
  id: string;
  paragraphs: string[];
  /** Görünür kısmın karakter bütçesi (tam cümlelerle doldurulur). */
  budget: number;
  render?: (text: string) => ReactNode;
  moreLabel: string;
  lessLabel: string;
  phoneOnly?: boolean;
  /** Telefonda metnin TAMAMI katlı (1 Ocak 2027): başlığı zaten tam bir
      cümle olan bölümler için; başlık özet, gövde dokununca. */
  phoneClosed?: boolean;
  lang?: string;
  className?: string;
  paragraphClassName?: string;
}) {
  const [first = "", ...others] = paragraphs;
  /* Sonraki paragraflar varsa ilk paragraf bütün görünür sayılmaz: onun da
     bütçesi aynı, kalanı ve öteki paragraflar katın arkasında. */
  const { lead, rest } = foldAtSentence(first, budget, others.length > 0 ? 1 : 1.35);
  const folded = rest !== "" || others.length > 0;
  if (!folded && !phoneClosed) {
    return (
      <div className={className} lang={lang}>
        <p className={paragraphClassName}>{render(first)}</p>
      </div>
    );
  }
  return (
    <div className={cn(visuals.sentenceFold, className)} data-phone-only={phoneOnly || !folded || undefined} data-phone-closed={phoneClosed || undefined} lang={lang}>
      <input type="checkbox" id={id} className={cn("sr-only", visuals.sectionFoldInput, visuals.sentenceFoldInput)} />
      <p className={paragraphClassName}>
        {render(lead)}
        {rest && (
          <span className={visuals.sentenceFoldRest}>
            {" "}
            {render(rest)}
          </span>
        )}
      </p>
      {others.map((paragraph, index) => (
        <p key={index} className={cn(paragraphClassName, visuals.sentenceFoldRest)}>
          {render(paragraph)}
        </p>
      ))}
      <label htmlFor={id} className={visuals.sectionFoldButton}>
        <span className={visuals.sectionFoldMore}>{moreLabel}</span>
        <span className={visuals.sectionFoldLess}>{lessLabel}</span>
        <CaretDown size={14} weight="bold" aria-hidden className={visuals.sectionFoldIcon} />
      </label>
    </div>
  );
}
