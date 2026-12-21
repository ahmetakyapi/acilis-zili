import { ArrowDownRight, ArrowUpRight, Equals } from "@phosphor-icons/react/dist/ssr";
import type { AnalysisOutcome } from "@/lib/analysis-outcome";
import { cn } from "@/lib/utils";

/**
 * BEKLENTİYE GÖRE SONUÇ ROZETİ — "Aştı" / "Kaçırdı" / "Beklentide"
 * (21 Aralık 2026, Analizler sekmesinin yeniden kurgusu; sahibinin sözü:
 * "çok karışık ve hiç görsel durmuyor").
 *
 * Analiz kartının, tablo satırının ve son analizler şeridinin tek rozeti.
 * Renk anlam taşır: aşan yeşil, kaçıran kırmızı, beklentide nötr; yön ok
 * ikonuyla da okunur (renk körlüğü). Ölçü etiket çipinin ortak ölçüsü
 * (22/13/600, dolgu 8 — arayuz.md "Ortak ölçüler"). Kural
 * `lib/analysis-outcome.ts`te; sonuç yoksa çağıran rozeti hiç basmaz.
 */
const TONE: Record<AnalysisOutcome, string> = {
  beat: "bg-up-wash text-up",
  miss: "bg-down-wash text-down",
  inline: "bg-surface-sunken text-body ring-1 ring-line ring-inset",
};

export function OutcomeBadge({
  outcome,
  label,
  className,
}: {
  outcome: AnalysisOutcome;
  label: string;
  className?: string;
}) {
  const Icon = outcome === "beat" ? ArrowUpRight : outcome === "miss" ? ArrowDownRight : Equals;
  return (
    <span
      data-outcome={outcome}
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-tiny font-semibold leading-none",
        TONE[outcome],
        className,
      )}
    >
      <Icon aria-hidden weight="bold" className="size-3 shrink-0" />
      {label}
    </span>
  );
}
