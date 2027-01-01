import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoImage } from "@/components/ui/LogoImage";
import { Panel } from "@/components/ui/primitives";
import type { CastMember } from "@/components/stories/StoryVisual";
import type { StoryIndexRow } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, directionOf, directionText, formatEtDateLong, formatPercent, formatPrice } from "@/lib/utils";
import styles from "./SymbolStoryCard.module.css";

/** Ayakta kaç logo — fazlası "+N" karosu. */
const FOOT_LOGOS = 3;

/**
 * Şirket sayfasının mercek kartı — KOMPAKT (29 Kasım 2026, Görsel Tur 9).
 *
 * NEDEN ARŞİVİN KARTI DEĞİL. Hisse sayfası arşivin `StoryCard`ını
 * kullanıyordu (gerekçesi SymbolStories.tsx başında) ve sahibinin telefon
 * görüntüsünde (canlı ANT) kart 330 piksel boyundaydı: başlık, tarih, üç
 * satır özet, sonra gri gömük bir kutuda iki sıra logo + "+2", altında aynı
 * sembollerin metni ("ANT · NVDA · AMD · …") ve sağda "ANT · Olaydan
 * Bugüne +%4,84". Semboller iki kez (logo + metin), kutu içinde kutu.
 * Burada okuyucu yazıyı arşivde değil bir şirketin sayfasında görüyor ve
 * soru tek: "bu olaydan beri BU hisse ne yaptı". Kart artık başlık, tarih ·
 * okuma süresi, telefonda gizlenen iki satırlık özet ve tek bir ayak
 * satırı: solda logolar (bir kez, metin kopyası yok), sağda olaydan bugüne
 * (bir kez). Gömük kutu yok; ayak kıl çizgiyle ayrılıyor.
 *
 * Arşivin kartına DOKUNULMADI: Mercek ekranı onu kendi düzeninde kullanıyor
 * ve orada kadro şeridi yazının konusunu tanıtıyor (başka bir soru).
 * Ölçüm (sahte ANT, 390): kart 320 → 159 piksel (NVDA 360, üç satır başlık: 210).
 */
export function SymbolStoryCard({
  story,
  cast,
  locale,
  t,
}: {
  story: StoryIndexRow;
  /** Kadro: ilk üye sayfanın şirketi (getiri onun), gerisi yazının sırası. */
  cast: CastMember[];
  locale: Locale;
  t: Dictionary;
}) {
  const total = story.symbols?.length ?? 0;
  const shown = cast.slice(0, total === FOOT_LOGOS + 1 ? FOOT_LOGOS + 1 : FOOT_LOGOS);
  const rest = Math.max(0, total - shown.length);
  const lead = cast[0];
  /* Sembol yazılmıyor (1 Ocak 2027): sayfa zaten o şirketin; künye dar
     kartta iki satıra kırılıyordu. */
  const reading =
    lead && lead.sinceEvent !== null
      ? { caption: t.stories.sinceEvent, value: formatPercent(lead.sinceEvent, locale), tone: directionOf(lead.sinceEvent) }
      : lead?.lastClose
        ? { caption: t.stories.lastClose, value: formatPrice(lead.lastClose.price, locale, { currency: true }), tone: null }
        : null;

  return (
    <Link href={`/mercek/${story.slug}`} prefetch={false} className={styles.link}>
      <Panel className={cn("panel-hover", styles.card)}>
        <div className={styles.text}>
        <h3 lang={story.locale} data-ink="plain" className={styles.title}>
          <span className="ink-line">{story.title}</span>
        </h3>
        <p className={cn("numeral", styles.meta)}>
          <span className={styles.date}>{formatEtDateLong(story.eventDate, locale)}</span>
          {story.readMinutes && (
            <>
              <span aria-hidden>·</span>
              <span>
                {story.readMinutes} {t.stories.readMinutes}
              </span>
            </>
          )}
          {story.locale !== locale && <span className={cn("plate", styles.lang)}>{story.locale.toUpperCase()}</span>}
        </p>
        {story.dek && (
          <p lang={story.locale} className={styles.dek}>
            {story.dek}
          </p>
        )}
        </div>
        {(shown.length > 0 || reading) && (
          <div className={styles.foot}>
            {shown.length > 0 && (
              <span className={styles.logos} aria-label={(story.symbols ?? []).join(", ")}>
                {shown.map((member) => (
                  <Tile key={member.symbol} symbol={member.symbol} logoUrl={member.logoUrl ?? null} />
                ))}
                {rest > 0 && <span className={cn("numeral", styles.more)}>+{rest}</span>}
              </span>
            )}
            {reading && (
              <span className={styles.reading}>
                <span className={styles.caption}>{reading.caption}</span>
                <b className={cn("numeral", styles.value, reading.tone && directionText(reading.tone))}>{reading.value}</b>
              </span>
            )}
          </div>
        )}
      </Panel>
    </Link>
  );
}

/** Logo karosu: logo varsa resim, yoksa ya da yüklenemezse sembolün ilk harfleri (12 piksel taban). */
function Tile({ symbol, logoUrl }: { symbol: string; logoUrl: string | null }) {
  const letters = (
    <span aria-hidden data-cc={symbol} className={cn("numeral", styles.letters)}>
      {symbol.length > 3 ? symbol.slice(0, 2) : symbol}
    </span>
  );
  if (!logoUrl) return letters;
  return (
    <span className={styles.tile}>
      <LogoImage src={logoUrl} px={28} boxClass="block size-full overflow-hidden bg-logo-plate" card={symbol} fallback={letters} />
    </span>
  );
}

/** Kartın yer tutucusu — aynı sınıfla aynı boy (SymbolStories → iskelet). */
export const symbolStoryCardSkeletonClass = styles.skeleton;
