"use client";

import { useRef, useState, type ReactNode } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { PageHeader } from "@/components/ui/primitives";
import polish from "@/components/motion/UtilityExperience.module.css";
import { foldForSearch } from "@/lib/search-fold";
import own from "./menu.module.css";

type Group = {
  title: string;
  entries: { href: string; keywords: string; tile: ReactNode }[];
};

/** Arama yalnızca sunucunun erişime göre seçtiği karolarda çalışır.
 * Sonuçlar bağlantı olarak kalır. JavaScript yokken dizin bütünüyle açık. */
export function MenuDirectory({ title, groups, locale, labels, children }: {
  title: string;
  groups: Group[];
  locale: string;
  labels: { search: string; clear: string; empty: string; matches: string };
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const terms = query.split(/\s+/).map(word => foldForSearch(word, locale)).filter(Boolean);
  const filtered = terms.length > 0;
  const shown = filtered ? groups.map(group => ({
    ...group, entries: group.entries.filter(entry => terms.every(term => entry.keywords.includes(term))),
  })).filter(group => group.entries.length) : groups;
  const count = shown.reduce((sum, group) => sum + group.entries.length, 0);
  const reset = () => {
    setQuery("");
    input.current?.focus();
  };
  return (
    <>
      <PageHeader title={title} action={
        <div className={own.search} role="search" aria-label={labels.search}>
          <MagnifyingGlass size={19} weight="bold" aria-hidden />
          <input
            ref={input}
            aria-label={labels.search}
            aria-controls="menu-results"
            placeholder={labels.search}
            value={query}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape") reset();
              if (event.key === "Enter" && filtered && count === 1) {
                list.current?.querySelector<HTMLAnchorElement>("a[href]")?.click();
              }
            }}
          />
          {query && <button type="button" aria-label={labels.clear} onClick={reset}>
            <X size={16} weight="bold" aria-hidden />
          </button>}
        </div>
      } />
      {!filtered && children}
      <div id="menu-results" ref={list} className={polish.menuGroups}>
        <p className={count ? "sr-only" : own.empty} role="status">
          {filtered && (count ? labels.matches.replace("{n}", String(count)) : labels.empty)}
        </p>
        {shown.map((group, i) => (
          <section key={group.title} aria-labelledby={`menu-group-${i}`}>
            <h2 id={`menu-group-${i}`} className={`${polish.menuGroupTitle} ${own.groupTitle}`}>
              {group.title}
            </h2>
            <ul className={`${polish.menuTiles} ${own.tiles}`} data-filtered={filtered || undefined} data-motion-stagger>
              {group.entries.map(entry => <li key={entry.href}>{entry.tile}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
