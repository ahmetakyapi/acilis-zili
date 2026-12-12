"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, MagnifyingGlass, X } from "@phosphor-icons/react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ChapterIcon, chapterToneStyle } from "@/components/guide/chapter-tone";
import type { Locale } from "@/lib/i18n/config";
import { foldForSearch } from "@/lib/search-fold";
import styles from "./GuideFinder.module.css";

type Entry = {
  title: string;
  slug: string;
  topic: string;
  chapter: string;
  minutes: number;
  search: string;
};

/**
 * Başlık, kısa açıklama ve konu yerelde aranır. Arama gövdeleri ya da
 * kapalı bölümleri açmaz. Sonuç doğrudan yazıya gider. Yazının gövdesi
 * istemciye taşınmaz ve yeni istek yoktur.
 */
export function GuideFinder({ entries, locale, label, empty, close, minute }: {
  entries: Entry[];
  locale: Locale;
  label: string;
  empty: string;
  close: string;
  minute: string;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const terms = query.trim().split(/\s+/).map((term) => foldForSearch(term, locale)).filter(Boolean);
  const matches = entries.filter((entry) => terms.every((term) => entry.search.includes(term)));

  function navigate(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target !== input.current && !(target instanceof HTMLAnchorElement)) return;
    const links = Array.from(event.currentTarget.querySelectorAll("a"));
    if (target === input.current && event.key === "Enter" && terms.length) {
      event.preventDefault();
      links[0]?.click();
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const index = target instanceof HTMLAnchorElement ? links.indexOf(target) : -1;
    const next = index + (event.key === "ArrowUp" ? -1 : 1);
    if (next < 0) input.current?.focus();
    else links[next]?.focus();
  }

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-controls={id}
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
          input.current?.focus();
        }}
      >
        <MagnifyingGlass size={19} weight="bold" aria-hidden />
        <span>{label}</span>
      </button>
      <dialog
        ref={dialog}
        id={id}
        className={styles.finder}
        aria-label={label}
        onKeyDown={navigate}
        onClose={() => { setOpen(false); setQuery(""); }}
      >
        <div className={styles.tools}>
          <MagnifyingGlass size={20} weight="bold" aria-hidden />
          <input
            ref={input}
            type="search"
            aria-label={label}
            placeholder={label}
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <span className="numeral" role="status">{matches.length}</span>
          <button type="button" aria-label={close} onClick={() => dialog.current?.close()}>
            <X size={18} weight="bold" aria-hidden />
          </button>
        </div>
        {open && (
          <ul className={styles.results} key={query}>
            {matches.map((entry) => (
              <li key={entry.slug} style={chapterToneStyle(entry.topic)}>
                <Link href={`/rehber/${entry.slug}`} prefetch={false} onNavigate={() => dialog.current?.close()}>
                  <span className={styles.icon}><ChapterIcon chapter={entry.topic} size={20} weight="duotone" aria-hidden /></span>
                  <span>
                    <b>{entry.title}</b>
                    <small>{entry.chapter} · {entry.minutes} {minute}</small>
                  </span>
                  <ArrowRight size={16} weight="bold" aria-hidden />
                </Link>
              </li>
            ))}
            {!matches.length && <li className={styles.empty}>{empty}</li>}
          </ul>
        )}
      </dialog>
    </>
  );
}
