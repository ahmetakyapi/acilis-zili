"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { glossaryPeekAction } from "@/app/actions/glossary";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { PortfolioSheet } from "@/components/portfolio/PortfolioSheet";
import { Skeleton } from "@/components/ui/primitives";
import styles from "./Glossary.module.css";

export type TermPeekLabels = { title: string; close: string; error: string; openFull: string };

/** Terim penceresi; ilk dokunuşta yüklenir (`TermPeekArea`). */
export default function TermPeekSheet({
  slug,
  open,
  onClose,
  labels,
}: {
  slug: string;
  open: boolean;
  onClose: () => void;
  labels: TermPeekLabels;
}) {
  const [bodies, setBodies] = useState<Record<string, ReactNode | "failed">>({});
  const body = bodies[slug];
  const missing = body === undefined;

  useEffect(() => {
    if (!missing) return;
    let live = true;
    glossaryPeekAction(slug)
      .then((node) => live && setBodies((all) => ({ ...all, [slug]: node ?? "failed" })))
      .catch(() => live && setBodies((all) => ({ ...all, [slug]: "failed" })));
    return () => {
      live = false;
    };
  }, [slug, missing]);

  return (
    <PortfolioSheet open={open} onClose={onClose} onClosed={() => {}} title={labels.title} closeLabel={labels.close}>
      {body === "failed" ? (
        <div className={styles.peekFallback}>
          <p>{labels.error}</p>
          <Link href={`/sozluk/${slug}`} prefetch={false} className={styles.peekFull} data-peek-exit>
            {labels.openFull}
            <ArrowRight aria-hidden size={14} weight="bold" />
          </Link>
        </div>
      ) : (
        (body ?? (
          <div className={styles.peek} aria-busy="true">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-24 w-full" />
          </div>
        ))
      )}
    </PortfolioSheet>
  );
}
