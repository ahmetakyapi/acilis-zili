"use client";

import dynamic from "next/dynamic";
import { useState, type MouseEvent, type ReactNode } from "react";
import type { TermPeekLabels } from "./TermPeekSheet";

const TermPeekSheet = dynamic(() => import("./TermPeekSheet"), { ssr: false });
const TERM_PATH = /^(?:\/en)?\/sozluk\/([a-z0-9-]+)\/?$/;

/**
 * İçindeki `a[data-peek]` sözlük bağlantılarını pencerede açar (25 Aralık
 * 2026): ölçü adını bilmeyen okur sayfadan çıkmadan tanımı okuyor. Bağlantı
 * gerçek `<a>` kalır; JS yokken ve değiştirici tuşla tam sayfaya gider.
 * Pencere ilk dokunuşa kadar inmez. Yakalama evresinin gerekçesi
 * GlossaryBrowser.tsx'te.
 */
export function TermPeekArea({ labels, className, children }: { labels: TermPeekLabels; className?: string; children: ReactNode }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const onClick = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as HTMLElement;
    const dialog = target.closest("dialog");
    const link = target.closest<HTMLAnchorElement>(dialog ? "a[href]:not([data-peek-exit])" : "a[data-peek]");
    const next = link ? (link.dataset.peek ?? TERM_PATH.exec(new URL(link.href).pathname)?.[1]) : undefined;
    if (!next) return;
    event.preventDefault();
    setSlug(next);
    setOpen(true);
    dialog?.querySelector("[data-sheet-body]")?.scrollTo({ top: 0 });
  };

  return (
    <div className={className} onClickCapture={onClick}>
      {children}
      {slug && <TermPeekSheet slug={slug} open={open} onClose={() => setOpen(false)} labels={labels} />}
    </div>
  );
}
