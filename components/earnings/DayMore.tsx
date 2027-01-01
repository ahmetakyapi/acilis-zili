"use client";

import { useId, useState } from "react";
import { CaretDown, Star } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import { earningsHref } from "@/lib/earnings-company";
import { cn } from "@/lib/utils";
import styles from "./EarningsCalendar.module.css";

/* --------------------------------------------------------------------------
   "Diğer N Şirket" — günün tam satıra girmeyen şirketleri, tek açılır.

   BAŞTAN KURGU (21 Aralık 2026; sahibinin sözü: "Buralar falan da cok kotu
   … hepsi tekrar kurgulanmali", logosuz "HTD PDT DPG" çipleri ve pencereye
   göre gruplu "Açıklayanlar" / "Saat Belirsiz" kümeleri için). Çip kümeleri
   kalktı: açılınca her şirket logo (yoksa sakin harf karosu) + sembol + ad
   + piyasa değeri sade satırı, piyasa değerine göre sıralı (sıra sunucuda,
   `lib/earnings-day-list.ts`). Kapalıyken düğmede en büyüklerin logoları
   üst üste: içinde ne olduğu açmadan görünür.

   AÇILANA KADAR ÇİZİLMEZ (eski `AlsoReporting` ölçümü, aynen geçerli):
   kapalı `<details>` içindeki satırlar da sunucuda çizilip HTML'e
   yazılıyordu; haftalık görünümde 1.354 gizli çip 1,13 MB HTML ve DOM'un
   ~%40'ı idi. Satırlar istemciye VERİ olarak geçer (sembol, ad, değer)
   ve ilk açılışta çizilir. Bedel: JS gelmeden açılmaz; günün önemli
   şirketleri zaten tam satırlarda sunucuda çizili.

   HAREKET: açılış yükseklik + opaklık (`grid-template-rows` 0fr → 1fr,
   240 ms `--ease-brand`; bilanço briefi bu açılıra yüksekliği açıkça
   istiyor), hareket azaltılmışsa anında. İçerik düğmenin ALTINDA uzar,
   basılan yer kaymaz. Kapalıyken `inert`: gizli satırlara sekmeyle
   girilmez.
   -------------------------------------------------------------------------- */

export type DayMoreItem = {
  symbol: string;
  name: string;
  /** Biçimlenmiş piyasa değeri; bilinmiyorsa null. */
  cap: string | null;
  /** Yalnız depoda logo varsa (`listLogoSrc`). */
  logo?: string;
  watched?: boolean;
};

/** Düğmede üst üste duran logo sayısı (yalnız logosu olanlardan). */
const PEEK = 4;

export function DayMore({
  label,
  watchedLabel,
  items,
}: {
  label: string;
  watchedLabel: string;
  items: DayMoreItem[];
}) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const regionId = useId();
  const peek = items.filter((item) => item.logo).slice(0, PEEK);

  const toggle = () => {
    if (!mounted) {
      /* İlk açılış: önce 0fr ile çiz, sonraki karede aç ki geçiş oynasın. */
      setMounted(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
      return;
    }
    setOpen((value) => !value);
  };

  return (
    <div className={styles.more} data-open={open || undefined}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={mounted ? regionId : undefined}
        className={styles.moreToggle}
      >
        {/* Katlamanın ortak görünümü (1 Ocak 2027): solda mavi metin + ok;
            logolar satırın sağında, içinde kimin olduğunu söyler. */}
        <span className={styles.moreLabel}>{label}</span>
        <CaretDown aria-hidden weight="bold" className={styles.moreCaret} />
        {peek.length > 0 && (
          <span aria-hidden className={styles.peek}>
            {peek.map((item) => (
              <LogoTile key={item.symbol} symbol={item.symbol} logoUrl={item.logo} size="sm" />
            ))}
          </span>
        )}
      </button>
      {mounted && (
        <div id={regionId} className={styles.moreBody} inert={!open}>
          <div className={styles.moreClip}>
            <ul className={styles.moreList}>
              {items.map((item) => <MoreRow key={item.symbol} item={item} watchedLabel={watchedLabel} />)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function MoreRow({ item, watchedLabel }: { item: DayMoreItem; watchedLabel: string }) {
  return (
                <li>
                  <Link href={earningsHref(item.symbol)} prefetch={false} className={styles.moreRow}>
                    <LogoTile symbol={item.symbol} logoUrl={item.logo ?? null} size="sm" />
                    <span className={styles.moreWho}>
                      <span className={styles.moreSymbol}>
                        {item.symbol}
                        {item.watched && (
                          <Star weight="fill" className={styles.star} aria-label={watchedLabel} role="img" />
                        )}
                      </span>
                      <span className={styles.moreName}>{item.name}</span>
                    </span>
                    <span className={cn("figure", styles.moreCap)} data-empty={item.cap ? undefined : ""}>
                      {item.cap ?? "–"}
                    </span>
                  </Link>
                </li>
  );
}

/** Açılırsız sade satırlar: tam satırı olmayan günün ilk şirketleri. */
export function DayPlainRows({ items, watchedLabel }: { items: DayMoreItem[]; watchedLabel: string }) {
  return (
    <ul className={cn(styles.moreList, styles.plainList)}>
      {items.map((item) => <MoreRow key={item.symbol} item={item} watchedLabel={watchedLabel} />)}
    </ul>
  );
}
