import { ArrowRight, ArrowCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile, Panel } from "@/components/ui/primitives";
import type { Dictionary } from "@/lib/i18n";
import styles from "./MercekIndex.module.css";

/** Dizin işareti. İçerik kartları yalnız yazının kendi verisini taşır. */
export function MercekLens() {
  return (
    <Image
      className={styles.lens}
      src="/art/mercek.webp"
      width={480}
      height={360}
      alt=""
      draggable={false}
    />
  );
}

/* Dizin zaten büyüteçle açılıyor. Sonuç yokken ikinci bir sahne
   yerine seçimi ve onu kaldıran eylemi yan yana göster. Yazı 404'ünde
   dizin başlığı yok, büyüteç ve sayfanın tek h1'i burada. */
export function MercekEmpty({ t, symbol, notFound = false }: {
  t: Dictionary;
  symbol?: string | null;
  notFound?: boolean;
}) {
  const copy = t.stories;
  const Heading = notFound ? "h1" : "h2";
  const action = notFound ? copy.backToList : symbol ? copy.clearFilter : t.nav.news;
  const Icon = symbol ? ArrowCounterClockwise : ArrowRight;
  return (
    <Panel className={styles.empty} aria-labelledby="mercek-empty-title">
      {notFound && <div className={styles.emptyMark}><MercekLens /></div>}
      <div className={styles.emptyCopy} role="status">
        <Heading id="mercek-empty-title" data-ink="plain">
          {symbol && <LogoTile symbol={symbol} size="sm" />}
          {notFound ? copy.notFound : symbol ?? copy.symbolPanelTitle}
        </Heading>
        <p>{notFound ? copy.notFoundHint : symbol ? copy.emptyFilter : copy.empty}</p>
      </div>
      <Link
        href={symbol || notFound ? "/mercek" : "/haberler"}
        scroll={symbol ? false : undefined}
        prefetch={false}
        className={styles.emptyLink}
      >
        {action}
        <Icon weight="bold" size={16} aria-hidden />
      </Link>
    </Panel>
  );
}
