/**
 * Sohbet yanıtının paragrafını bloklara böler (2 Aralık 2026): ardışık
 * "- " / "• " / "* " ile başlayan satırlar bir liste, kalan satırlar düz
 * metin. Çizim components/ai/chat/AnswerText.tsx; satır içi biçim
 * (`**kalın**`) orada güvenli çiziciyle. Saf; testi tests/answer-blocks.test.ts.
 */
export type AnswerBlock = { kind: "text"; text: string } | { kind: "list"; items: string[] };

const BULLET = /^\s*(?:[-•*])\s+(.*)$/;

export function answerBlocks(paragraph: string): AnswerBlock[] {
  const out: AnswerBlock[] = [];
  for (const raw of paragraph.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = BULLET.exec(line);
    const last = out[out.length - 1];
    if (bullet && bullet[1]!.trim()) {
      if (last?.kind === "list") last.items.push(bullet[1]!.trim());
      else out.push({ kind: "list", items: [bullet[1]!.trim()] });
    } else if (last?.kind === "text") {
      last.text = `${last.text} ${line}`;
    } else {
      out.push({ kind: "text", text: line });
    }
  }
  return out;
}
