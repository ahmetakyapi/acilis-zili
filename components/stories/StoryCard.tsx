import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { StoryBrands, type CastMember } from "@/components/stories/StoryVisual";
import { Panel } from "@/components/ui/primitives";
import type { StoryIndexRow } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, formatEtDateLong } from "@/lib/utils";

/**
 * Mercek kartı — marka şeridi, künye, başlık, giriş.
 *
 * Şerit yazının KADROSUNU gösteriyor: logolar yan yana, altında semboller.
 * Tek büyük logo denendi ve yazı tek bir firmayla ilgiliymiş gibi
 * okunuyordu; bu metinler çoğu zaman bir zinciri anlatıyor. Sağdaki tek
 * rakam ilk şirketin olay gününden bugüne getirisi — arşivde sorulan soru
 * "bu ay fiyat nasıl seyretti" değil, "bu olaydan sonra ne oldu".
 *
 * ORTAK BİLEŞEN OLDU. Kart `app/(app)/mercek/page.tsx` içinde yaşıyordu ve
 * hisse sayfasındaki mercek bloğu (`components/stock/SymbolStories.tsx`) aynı
 * yazıları düz metin satırları hâlinde basıyordu — aynı içerik, iki ayrı
 * görsel dil. İkinci bir kopya yazmak yerine kart buraya taşındı; `LogoTile`
 * on iki yerden buraya toplandığında öğrenilen ders aynı: iki kopya
 * kaçınılmaz olarak ayrışır.
 */
export function StoryCard({
  story,
  cast,
  locale,
  t,
  className,
}: {
  story: StoryIndexRow;
  cast: CastMember[];
  locale: Locale;
  t: Dictionary;
  className?: string;
}) {
  const total = story.symbols?.length ?? 0;

  return (
    <Link
      href={`/mercek/${story.slug}`}
      prefetch={false}
      /* Odak halkası kartın köşesini izliyor: yarıçapsız bir bağlantıda
         halka 16 piksellik yuvarlak köşenin etrafına köşeli bir dikdörtgen
         çiziyordu. */
      className={cn("block min-w-0 rounded-(--radius-xl)", className)}
    >
      <Panel className="panel-hover flex h-full flex-col overflow-hidden">
        <div className="flex flex-1 flex-col p-5">
          {/* `lang` ŞART: çevirisi olmayan yazı orijinal diliyle gösteriliyor
              ve rozet bunu göze söylüyor. Ekran okuyucu rozeti okumuyor —
              işaretleme olmadan Türkçe manşeti İngilizce sesletiyordu. */}
          {/* DÜZ MÜREKKEP (31 Ekim). 24 Eylül'den beri satır satır
              degradeliydi; görsel denetim degradenin "kısa display başlık"
              kuralını kart listelerinde delindiğini ölçtü (mercek sayfasında
              24 degrade başlık). Degrade manşette ve sayfa başlığında kalır. */}
          <h3
            lang={story.locale}
            data-ink="plain"
            className="text-lead font-semibold leading-[1.2] tracking-[var(--track-display)] text-strong"
          >
            <span className="ink-line">{story.title}</span>
          </h3>
          {/* Tarih künyenin en görünür parçası. Üçü de 11,5px ve aynı soluk
              mürekkepteyken satır tek bir gri şerit gibi okunuyordu; oysa bu
              yazılarda tarih başlıktan sonra gelen ikinci bilgi — metin bir
              OLAYI anlatıyor ve olayın ne zaman olduğu hikâyenin parçası.
              Okuma süresi geride kalıyor: o bir künye, tarih değil. */}
          <p className="numeral mt-2 flex flex-wrap items-baseline gap-1.5 text-tiny text-muted">
            <span className="text-base font-semibold text-body">
              {formatEtDateLong(story.eventDate, locale)}
            </span>
            {story.readMinutes && (
              <>
                <span aria-hidden>·</span>
                <span>
                  {story.readMinutes} {t.stories.readMinutes}
                </span>
              </>
            )}
            {story.locale !== locale && (
              <span className="plate ml-auto text-nano">
                {story.locale.toUpperCase()}
              </span>
            )}
          </p>
          <p
            lang={story.locale}
            className="mt-2 line-clamp-3 text-base leading-[20px] text-body"
          >
            {story.dek}
          </p>
          {/* ÖNCE BAŞLIK (5 Kasım 2026, sahibinin isteği: kartın vurgusu
              manşet, kadro ve getiri onun altındaki ayrıntı). Sıra Mercek
              arşivindeki kartla aynı: manşet → tarih → özet → kadro. Kutu
              kartın dibine itiliyor (`mt-auto`): yan yana kartlarda aynı
              hatta biter. */}
          {cast.length > 0 && (
            <div className="mt-auto pt-4">
              <StoryBrands
                cast={cast}
                labels={t.stories}
                total={total}
                locale={locale}
              />
            </div>
          )}
        </div>
      </Panel>
    </Link>
  );
}
