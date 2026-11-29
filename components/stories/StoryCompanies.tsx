import { cache } from "react";
/* `LocaleLink`: çıplak `next/link` /en/mercek'te şirket adreslerini öneksiz
   basıyordu — halka arz takvimindeki hatanın aynısı. */
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ArrowUpRight, ChartLineUp } from "@phosphor-icons/react/dist/ssr";
import styles from "./StoryDetail.module.css";
import { LogoTile } from "@/components/ui/primitives";
import { getStatus, getSymbolNames } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { logoSrc } from "@/lib/logos";
import { getChartBarsMulti } from "@/lib/providers";
import { storySinceEvent } from "@/lib/story-market";
import { cn, directionOf, directionText, formatEtDateCompact, formatPercent } from "@/lib/utils";

/* --------------------------------------------------------------------------
   Yazıda geçen şirketler — gövdenin sonunda, olaydan bugüne getirileriyle.

   DEĞİŞTİ (29 Kasım 2026, Görsel Tur 9b; sahibinin onayı: "kalksın ve
   sadeleşsin"): şirketler artık TEK YERDE, kapağın dibindeki kadro
   şeridinde. Kapakta logolu çipler (gezinme), gövdenin sonunda aynı
   şirketlerin logolu listesi ("olaydan bugüne" getiri + çizgi) duruyordu:
   aynı logo, sembol ve ad iki kez. Çip artık getiriyi de taşıyor
   (logo + sembol + olaydan bugüne yüzde, altında ad), gövde sonundaki
   kart kalktı. Okur şirketleri ve "peki sonra ne oldu" cevabını ilk
   ekranda görüyor; Mercek dizinindeki kartın dibi de aynı çifti basıyor
   (logo + yüzde, `MercekIndex.tsx` → `footPair`). Çizgi (`ScaleBar`)
   düştü: kayan bir çip şeridinde ölçek okunmuyordu; rakam yön renginde.

   İKİ AŞAMA (aynen geçerli). Adlar ve logolar kapağın zaten sorduğu
   `getSymbolNames` anahtarından geliyor (istek içi önbellek, ek tur yok)
   ve HEMEN basılıyor; getiriler bir yıllık günlük barlardan hesaplanıyor
   ve `Suspense` ile akıyor. Yedek aynı çipleri değersiz basıyor; yüzde
   sembolün satırına giriyor, çip boyu değişmiyor, şerit kaymıyor.

   NEDEN GÜNCEL YÜZDE DEĞİL. Yazı olay gününün rakamlarını basıyor (Intel
   +%12,53). Yanına bugünün yüzdesini koymak aynı şirketin iki farklı
   yüzdesini yan yana dizerdi (veri dürüstlüğü 3-4). "Olaydan bugüne" Mercek
   listesinin zaten kullandığı ölçü.

   YALNIZCA TAMAMLANMIŞ KAPANIŞ. Günlük barların sonuncusu seans sürerken
   bitmemiş mum olabiliyor, açılıştan önce de dünün kapanışı. Seri
   `lastStoryClose`un kabul ettiği son kapanışta kesiliyor ve künye o günü
   yazıyor ("22 Eyl Kapanışı"): "bugüne" kelimesi hangi güne kadar
   olduğunu tek başına söylemiyordu. Bu yüzden seans içinde listedeki
   rakamdan farklı olabilir — o fark künyede yazılı.
   -------------------------------------------------------------------------- */

/** Getirisi hesaplanan en çok şirket; fazlası çipte yalnız adıyla durur. */
const COMPANIES_MAX = 8;

type CastRow = {
  symbol: string;
  name: string | null;
  logoUrl: string | null;
  /** Olaydan bugüne getiri ve hangi kapanışa kadar sayıldığı. */
  since: { pct: number; date: string } | null;
};

type Labels = Pick<Dictionary["stories"], "relatedSymbols" | "sinceEvent" | "closeOn">;

/* İSTEK İÇİNDE TEK ÇEKİM. `getChartBarsMulti` `cache()`li değil; anahtar
   sıralı sembol dizesi; `status` `cache()`li `getStatus`in aynı nesnesi. */
const companyBars = cache((key: string, status: Awaited<ReturnType<typeof getStatus>>) =>
  getChartBarsMulti(key.split(","), "1Y", status).catch(
    () => ({}) as Awaited<ReturnType<typeof getChartBarsMulti>>,
  ),
);

/** Adlar ve logolar — akış beklenirken de, akıştan sonra da aynı kaynak. */
async function namedRows(symbols: string[]): Promise<Omit<CastRow, "since">[]> {
  const meta = await getSymbolNames(symbols);
  return symbols.map((symbol) => ({
    symbol,
    name: meta[symbol]?.name ?? null,
    logoUrl: meta[symbol]?.logoUrl ?? null,
  }));
}

export async function CoverCast({
  symbols,
  eventDate,
  locale,
  labels,
}: {
  symbols: string[];
  eventDate: string;
  locale: Locale;
  labels: Labels;
}) {
  const shown = symbols.slice(0, COMPANIES_MAX);
  const [status, rows] = await Promise.all([getStatus(), namedRows(symbols)]);
  const bars = await companyBars([...shown].sort().join(","), status);

  /* Kural `storySinceEvent`te (lib/story-market): tamamlanmış son
     kapanışa kadar, ilk olay sonrası kapanıştan önce sayı yok — liste ve
     şirket sayfası da aynı fonksiyonu okuyor. Ölçülen çelişkiler orada. */
  const withValues: CastRow[] = rows.map((row) => {
    if (!shown.includes(row.symbol)) return { ...row, since: null };
    const { pct, close } = storySinceEvent(bars[row.symbol], eventDate, status);
    return { ...row, since: close && pct !== null ? { pct, date: close.date } : null };
  });

  return <CastView rows={withValues} locale={locale} labels={labels} />;
}

/** Akış beklenirken: aynı çipler, değer yok. */
export async function CoverCastFallback({
  symbols,
  locale,
  labels,
}: {
  symbols: string[];
  locale: Locale;
  labels: Labels;
}) {
  const rows = await namedRows(symbols);
  return <CastView rows={rows.map((row) => ({ ...row, since: null }))} locale={locale} labels={labels} pending />;
}

function CastView({
  rows,
  locale,
  labels,
  pending = false,
}: {
  rows: CastRow[];
  locale: Locale;
  labels: Labels;
  pending?: boolean;
}) {
  /* Künyenin günü: çiplerin en yeni kapanışı. Bir sembolün kapanışı
     ötekilerden eskiyse (işlem görmediği bir gün) o çip kendi gününü
     `title` ile söylüyor; künye bir kez, şeridin başında. */
  const stampDate = rows.reduce<string | null>(
    (latest, row) => (row.since && (!latest || row.since.date > latest) ? row.since.date : latest),
    null,
  );

  return (
    <div className={styles.coverCast} aria-busy={pending || undefined}>
      {/* KÜNYE: ad + ölçü. Ölçü ("Olaydan Bugüne · 27 Kas Kapanışı") yalnız
          en az bir çip yüzde taşıyorsa; telefonda ad düşüyor (şerit kendini
          anlatıyor), ölçü kalıyor çünkü renkli yüzdenin neyi saydığını
          söyleyen tek şey o. Yedekte ölçü satırı yer tutuyor: akış gelince
          şerit aşağı kaymıyor. */}
      <p className={styles.coverCastHead} data-stamp={stampDate || pending ? "" : undefined}>
        <span className={styles.coverCastLabel}>{labels.relatedSymbols}</span>
        {stampDate ? (
          <span className="numeral">
            {labels.sinceEvent}
            <span aria-hidden> · </span>
            <span className="text-body">{labels.closeOn.replace("{date}", formatEtDateCompact(stampDate, locale))}</span>
          </span>
        ) : (
          pending && <span aria-hidden>{" "}</span>
        )}
      </p>
      <div className={styles.symbols}>
        {rows.map((row) => {
          const since = row.since;
          const ownDate =
            since && stampDate && since.date !== stampDate
              ? labels.closeOn.replace("{date}", formatEtDateCompact(since.date, locale))
              : undefined;
          return (
            <Link
              key={row.symbol}
              href={`/hisse/${row.symbol}`}
              className={styles.symbolChip}
              data-cc={row.symbol}
              title={ownDate}
            >
              {/* LOGOSU OLMAYAN SEMBOL (fon, endeks) harf kutusu yerine bir
                  piyasa ikonu alıyor (26 Eylül): "SP", "US" gibi iki soluk
                  harf kapağın en görünür yerinde anlamsız duruyordu. Karo 32
                  → 40 piksel, ad okunur puntoda. */}
              {logoSrc(row.symbol, row.logoUrl) ? (
                <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="md" className="size-10" />
              ) : (
                <span aria-hidden className={styles.symbolFund}>
                  <ChartLineUp size={20} weight="duotone" />
                </span>
              )}
              <span className="min-w-0">
                <span className={styles.symbolLine}>
                  <span className="numeral text-base font-bold leading-tight text-strong">{row.symbol}</span>
                  {since && (
                    <span className={cn("numeral", styles.symbolSince, directionText(directionOf(since.pct)))}>
                      {formatPercent(since.pct, locale)}
                    </span>
                  )}
                </span>
                {row.name && (
                  <span className="block max-w-40 truncate text-tiny leading-tight text-body">{row.name}</span>
                )}
              </span>
              <ArrowUpRight size={14} aria-hidden className={styles.symbolArrow} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
