"use client";

import Form from "next/form";
import { useEffect, useRef, type ReactNode } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { startRouteProgress } from "@/components/layout/RouteProgress";
import styles from "./MercekIndex.module.css";

/* Öneriler sayfanın zaten saydığı semboller. Yazarken istek yok, Enter
   veya büyüteç açıkça seçilen sembolü URL'ye taşır. Yerel GET formu
   hidrasyondan önce de çalışır. */
export function MercekSearch({
  action, active, label, placeholder, children,
}: {
  action: string;
  active: string | null;
  label: string;
  placeholder: string;
  children: ReactNode;
}) {
  const field = useRef<HTMLInputElement>(null);
  const submitted = useRef("");
  useEffect(() => {
    const input = field.current;
    // Seçilen simge ilk çipe geçti. Geç yanıt yeni yazılan kodu silmesin.
    if (input && (input.value === submitted.current || document.activeElement !== input)) input.value = "";
    // Uçtan seçilen çip başa taşındı. Sayfayı ve klavye odağını oynatma.
    const rail = document.getElementById("mercek-filters");
    if (rail) rail.scrollLeft = 0;
  }, [active]);

  return (
    <Form
      action={action}
      role="search"
      aria-label={label}
      prefetch={false}
      scroll={false}
      className={styles.search}
      onSubmit={(event) => {
        const input = field.current;
        if (!input) return;
        const symbol = input.value.trim().toUpperCase();
        if (symbol === active) {
          event.preventDefault();
          input.select();
          return;
        }
        submitted.current = symbol;
        input.value = symbol;
        startRouteProgress(`${action}?sembol=${encodeURIComponent(symbol)}`);
      }}
    >
      <input
        ref={field}
        name="sembol"
        type="text"
        aria-label={label}
        placeholder={placeholder}
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="search"
        pattern={String.raw`\s*[A-Za-z][A-Za-z.\-]{0,9}\s*`}
        list="mercek-symbols"
      />
      {children}
      <button type="submit" aria-label={label}>
        <MagnifyingGlass aria-hidden size={18} weight="bold" />
      </button>
    </Form>
  );
}
