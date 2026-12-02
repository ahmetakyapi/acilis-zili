import { RichText } from "@/components/earnings/RichText";
import { answerBlocks } from "@/lib/answer-blocks";
import styles from "./Chat.module.css";

/**
 * SOHBET YANITININ BİÇİMİ (2 Aralık 2026, sahibinin isteği: "gerçek bir
 * sohbet deneyimi"). Danışman yanıtı artık kısa paragraflar, paragraf içinde
 * "- " satırlarıyla kısa liste (örneğin kademeli alımın basamakları) ve
 * **kalın** taşıyor. Düz `<p>{metin}</p>` bunları ham işaretiyle basıyordu.
 *
 * Yeni çizici YAZILMADI: satır içi biçim sitenin güvenli çizicisinden
 * (`components/earnings/RichText` — `dangerouslySetInnerHTML` yok, yalnız
 * `**kalın**` ve güvenli bağlantı); paragrafın listeye bölünmesi saf
 * modülde ve testli (lib/answer-blocks.ts). Danışmanla Konuş
 * (components/portfolio/analysis/AdvisorDesk.tsx) ve Portföyüne Sor
 * (components/portfolio/PortfolioAsk.tsx) aynı bileşeni kullanır.
 */
export function AnswerText({ paragraphs, paragraphClassName }: { paragraphs: readonly string[]; paragraphClassName?: string }) {
  return (
    <>
      {paragraphs.flatMap((paragraph, i) =>
        answerBlocks(paragraph).map((block, j) =>
          block.kind === "list" ? (
            <ul key={`${i}-${j}`} className={styles.answerList}>
              {block.items.map((item, k) => (
                <li key={k}>
                  <RichText text={item} />
                </li>
              ))}
            </ul>
          ) : (
            <p key={`${i}-${j}`} className={paragraphClassName}>
              <RichText text={block.text} />
            </p>
          ),
        ),
      )}
    </>
  );
}
