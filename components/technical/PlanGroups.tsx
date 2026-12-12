"use client";

import { useId, useState } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import type { planBucket } from "@/lib/technical-visuals";
import styles from "./PlanGroups.module.css";

type Group = {
  key: NonNullable<ReturnType<typeof planBucket>>;
  label: string;
  companies: { href: string; symbol: string; name: string; logo: string | null }[];
};

/** Görüş ile bölge birbirinden bağımsız. Buradaki seçimin sonucu hemen
 * altında açılır. Kart süzgecini sessizce değiştirmez. */
export function PlanGroups({ title, template, empty, groups }: {
  title: string; template: string; empty: string; groups: Group[];
}) {
  const [key, setKey] = useState<Group["key"] | null>(null);
  const id = useId();
  const selected = groups.find(g => g.key === key && g.companies.length) ?? groups.find(g => g.companies.length);
  const total = groups.reduce((n,g) => n + g.companies.length, 0);
  if (!selected) return <p className="text-small text-muted">{empty}</p>;
  return <section className={styles.section} aria-label={title}>
    <div className={styles.top}><h2>{title}</h2><span>{template.replace("{n}", String(total))}</span></div>
    <div className={styles.groups} role="group" aria-label={title}>
      {groups.map((group) => <button key={group.key} type="button" data-bucket={group.key}
        aria-pressed={group === selected} aria-controls={id} disabled={!group.companies.length}
        onClick={() => setKey(group.key)}>
        <b className="numeral">{group.companies.length}</b>
        <span>{group.label}</span>
        <i aria-hidden><span style={{ width: `${group.companies.length / total * 100}%` }} /></i>
      </button>)}
    </div>
    <ul id={id} aria-label={selected.label} aria-live="polite" className={styles.list}>
      {selected.companies.map(company => <li key={company.symbol}>
        <Link href={company.href} prefetch={false} aria-label={`${company.symbol} · ${company.name}`}>
          <LogoTile symbol={company.symbol} logoUrl={company.logo} size="sm" />
          <span>{company.symbol}</span>
          {selected.companies.length === 1 && company.name !== company.symbol && <small>{company.name}</small>}
          <span aria-hidden>↗</span>
        </Link>
      </li>)}
    </ul>
  </section>;
}
