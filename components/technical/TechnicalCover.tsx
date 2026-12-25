import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { MorphTarget } from "@/components/motion/Morph";
import { LogoTile } from "@/components/ui/primitives";
import { RollingFigure } from "@/components/ui/RollingFigure";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { verdictLabel, verdictOf, type VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import { editionClock, stanceChangeLabel } from "@/lib/technical";
import { planFacts } from "@/lib/technical-plan-status";
import { pctChange } from "@/lib/period-returns";
import { displayZone, zoneDateKey } from "@/lib/session-clock";
import { shortCompanyName, technicalHeadingParts } from "@/lib/seo-titles";
import type { TechnicalAnalysisRow } from "@/lib/schema";
import { cn, directionOf, directionText, formatEtDateCompact, formatEtDateMedium, formatPercent, formatPrice, tieFigures } from "@/lib/utils";
import type { Bar } from "@/lib/providers/types";
import { LevelScale } from "./LevelScale";
import { openRangeOf } from "./OpenRange";
import { PriceChart } from "./PriceChart";
import { changeToneClass } from "./card-text";
import { PlanStatusPill } from "./PlanState";
import styles from "./TechnicalDetail.module.css";
import parts from "./TechnicalParts.module.css";
import cover from "./TechnicalCover.module.css";

/* Yayın anı, fiyatın alındığı an ve çizelgedeki yayın nöbeti farklı
   olabilir. Tarih ve saati aynı dilimden oku, gece yarısında bir önceki
   ABD gününü Türkiye saatiyle yan yana getirme. */
function Stamp({ at, locale, year = false }: { at: Date; locale: Locale; year?: boolean }) {
  if (!Number.isFinite(at.getTime())) return null;
  const day = zoneDateKey(at, displayZone(locale));
  const date = year ? formatEtDateMedium(day, locale) : formatEtDateCompact(day, locale);
  return <time dateTime={at.toISOString()}>{date} · {editionClock(at, locale)}</time>;
}

export function PublicationStamp({ row, locale, t }: {
  row: TechnicalAnalysisRow;
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <p className={cover.stamp}>
      <strong>{t.technical.atPublicationComment}</strong>
      <Stamp at={row.publishedAt} locale={locale} year />
      <span>{t.technical.notAdviceShort}</span>
    </p>
  );
}

/**
 * Detay sayfasının kapağı — `app/(app)/teknik-analiz/[symbol]/page.tsx`ten taşındı
 * (8 Kasım). Sayfa veriyi topluyor, kapak yalnız çiziyor; böylece kapak
 * sahte veriyle de basılıp ölçülebiliyor. Kapağın karar kayıtları burada.
 *
 * DÖRT SATIRLIK DEFTER (10 Kasım, sahibinin isteği: teknik ekranları bugünkü
 * görsel dile getirmek). Kapak iki kolondu: solda kimlik + yayın şeridi +
 * gerekçe, sağda fiyat + okuma + göstergeler, altta plan bandı. Sekiz blok
 * eşit ağırlıktaydı; sayfanın en büyük sayısı (fiyat, 40 piksel) sağ kolonun
 * tepesinde, yayın şeridi ise (künye) sol kolonun en değerli yerinde, adın
 * hemen altındaydı. Sıra artık okurun sorularının sırası ve her satırın iki
 * hücresi aynı soruya cevap veriyor:
 *   1. NE, KAÇ PARA: kimlik + görüş hapı | fiyat (display, 48/700)
 *   2. NEDEN, ŞİMDİ NE: görüşün gerekçesi | planın okuması
 *   3. PLAN: fiyat ölçeği + seviye kartları (tam genişlik, ana görsel)
 *   4. KÜNYE: yayın şeridi | gösterge bakışı
 * Satırlar kıl çizgiyle ayrık, hücreler dikey kıl çizgiyle: tek yüzeyde
 * çizgili bir defter, kutu içinde kutu yok (okuma kutusunun çerçevesi ve
 * gerekçenin gri kutusu kalktı). Şirket sayfasının başlığıyla aynı kurgu:
 * kimlik satırı, altında display fiyat. Görüş rengi kartlardaki gibi
 * tepedeki 3 piksellik şeritte. Yerleşim `TechnicalCover.module.css`te;
 * eski `Technical.module.css`teki `.coverMain` / `.coverSide` /
 * `.coverIdentity` / `.coverThesis` / `.coverTrack` kuralları modül 14
 * Kasım'da bölünürken silindi (kayıtları git tarihçesinde). Ölçüm (1440×900, NVDA/AMD/AAPL): kapak 729/724/724 → 787
 * piksel — 58 piksel uzadı ama ilk ekrana artık kimlik, fiyat, gerekçe,
 * okuma ve PLANIN TAMAMI sığıyor (plan bandı y=745'te bitiyor; eskiden
 * seviye kartları ekranın alt kenarında kesiliyordu), künye satırı katın
 * altında. Satırlarda iki hücrenin dip farkı 0–15 / 28–34 / 1–8 piksel
 * (1440–1024); eski kapakta sol kolon sağdan 60–110 piksel kısaydı.
 *
 * KAHRAMAN: KİMLİK + GÖRÜŞ + FİYAT + GRAFİK (14 Kasım 2026, görsel tur
 * "Zil Defteri"; sahibinin isteği: "gerçek bir tasarımcı gözünden"). Dört
 * satırlık defter tek panelde YEDİ blok taşıyordu (kimlik, fiyat, gerekçe,
 * okuma, ölçek, iki plan kutusu, yayın şeridi, üç gösterge) ve hiçbiri
 * ötekinden ağır değildi; sayfada fiyatın GEÇMİŞİ ise hiç yoktu. Kapak artık
 * üç kat: kimlik ve görüş solda, display fiyat sağda (tek satır, dikey
 * çizgi yok); altında görüşün gerekçesi tek cümle; sonra ana görsel, fiyat
 * grafiği (`PriceChart`: altı ay, ortalamalar, yayındaki seviyeler aynı
 * eksende). Planın okuması, plan kartları ve yayın şeridi hemen alttaki
 * `PlanPanel`e indi; üç göstergelik bakış kalktı (aynı üç ölçü "Göstergeler"
 * bölümünün özet şeridinde, bölüm çubuğundan tek dokunuş).
 * Bar yoksa ya da seri bayatsa grafik YER BIRAKMAZ: eski etiketli ölçek
 * (`LevelScale`) kapakta kalır, bölgesiz TUT'ta eksen `PlanPanel`deki
 * `OpenRange`dedir. Ölçüm dosyanın sonunda, CSS'te.
 */
export function TechnicalCover({
  symbol,
  company,
  logoUrl,
  row,
  previousStance,
  price,
  changePct,
  priceLabel,
  priceBadge,
  tradedAt,
  bars = null,
  locale,
  t,
}: {
  symbol: string;
  company: string | null;
  logoUrl: string | null | undefined;
  row: TechnicalAnalysisRow;
  previousStance: VerdictKey | null;
  price: number | null;
  changePct: number | null;
  priceLabel: string;
  priceBadge: string | null;
  tradedAt: Date | null;
  /** Günlük barlar (1Y). Yoksa/bayatsa null: grafik basılmaz, ölçek kalır. */
  bars?: readonly Bar[] | null;
  locale: Locale;
  t: Dictionary;
}) {
  const meta: Record<string, { logoUrl?: string | null }> = { [symbol]: { logoUrl } };
  const companyName = shortCompanyName(company);
  const snapshotAt = new Date(row.snapshot.asOf);
  const analysisPrice = row.snapshot.price;
  const since = tradedAt && tradedAt > snapshotAt && price !== null && analysisPrice !== null &&
    Math.abs(analysisPrice - price) >= 0.005 ? pctChange(analysisPrice, price) : null;
  const verdict = verdictOf(row.stance);
  const change = stanceChangeLabel(verdict, previousStance, t);
  const hasEnglish = row.copy.en !== null && row.copy.en !== undefined;
  const copy = locale === "en" ? (row.copy.en ?? row.copy.tr) : row.copy.tr;
  const copyLang = locale === "en" && !hasEnglish ? "tr" : locale;
  /* Durum etiketi Teknik Analiz listesi, kartlar ve atlasla AYNI hesaptan
     (`planFacts`, 19 Aralık 2026): aynı hisse her yerde aynı adı taşır. */
  const planKind = planFacts(verdict, price, row).kind;
  const openRange = openRangeOf(verdict, price, row);
  const levelProps = {
    entryLow: row.entryLow,
    entryHigh: row.entryHigh,
    stop: row.stop,
    targets: row.targets,
    supports: row.supports,
    resistances: row.resistances,
  };
  /* İkisi de veri yoksa `null` döner (bileşenlerin kendi kuralı); kat
     ancak biri çizilecekse açılır. */
  const chart =
    bars && bars.length > 0
      ? PriceChart({ bars, price, ...levelProps, verdict, priceLabel, locale, t })
      : null;
  const scale = chart ? null : LevelScale({ price, ...levelProps, verdict, priceLabel, locale, t });

  return (
    <header className={cover.root} data-verdict={verdict}>
      {/* ---- 1. kat: kimlik ve iki ayrı ana ait fiyatlar ---- */}
      <div className={cover.top}>
        {/* KİMLİK BLOĞU HİSSE SAYFASINA GİDİYOR.
            Logo ile ad sayfanın en büyük öğesiydi ve hiçbir yere
            gitmiyordu: teknik görüşü okuyan okuyucunun bir sonraki isteği
            şirketin grafiğine bakmak ama künye çubuğu /teknik-analiz LİSTESİNE
            çıkıyor, hisseye değil. Bağlantı logo + sembol + adı BİRLİKTE
            sarıyor; üçü aynı şeyi söylüyor, üç ayrı sekme durağı olmaları
            gerekmiyor. Künye satırları (bu yayının saati, sıradaki yayın)
            bağlantının DIŞINDA: onlar şirketin kimliği değil yayının
            damgası — ekran okuyucuya bağlantının adı olarak okunmaları da
            yanlış olurdu. */}
        {/* ÖNCEKİ DÜZENDE GÖRÜŞ ADIN SAĞINDAYDI. Rozet bir dönem künyenin
            altında kendi satırındaydı; telefonda kapak logo, ad, iki
            künye satırı, rozet, başlık cümlesi diye altı kat üst üste
            biniyordu ve okuyucunun ilk sorusu ("bu hissede ne
            görünüyor") dördüncü katta cevaplanıyordu. Ad ile görüş
            aynı satırı paylaşıyordu. Bugün görüşün zamanını ayırt etmek
            için rozet yayın saatiyle birlikte, yorumun başında. */}
        <div className={cn(cover.cell, cover.identity)}>
          <Link href={`/hisse/${symbol}`} className={cover.nameLink} data-morph-stage>
            {/* Teknik kartından gelindiyse logo kartın yerinden buraya uçuyor.
                KİMLİK TEK HİZALI BLOK (8 Kasım, sahibinin isteği: "logo ile
                sembol/ad daha iyi dursun"). Logo 56 pikseldi, yanındaki iki
                satır (44 puntoluk sembol + ad) 75 piksel tutuyordu ve logo
                ortada küçük bir kare gibi kalıyor, sembol yukarı, ad aşağı
                kayıyordu; ok sembolün sağ üstünde ayrı bir işaret gibi
                duruyordu. O dönemde logo 72 piksele çıktı. Sembol 32'ye
                inince iki satırı yeniden 56 piksel karşılıyor. */}
            <MorphTarget morphKey={`logo:${symbol}`}>
              <LogoTile symbol={symbol} logoUrl={meta[symbol]?.logoUrl} size="xl" />
            </MorphTarget>
            <div className={cover.nameText}>
              <h1><span className="sr-only">{technicalHeadingParts(company, symbol, locale)[0]}</span>{symbol}<span className="sr-only">{technicalHeadingParts(company, symbol, locale)[1]}</span></h1>
              {/* ŞİRKET ADI KENDİ SATIRINDA. Dört parça tek künyeye dizilince
                  ("Micron Technology Inc · Seans İçi · 16 Eylül Çarşamba ·
                  19:45 TR") telefonda sarıp son parçayı tek başına alta
                  atıyordu — "TR" bir satır kaplıyordu. Adın uzunluğu şirkete
                  göre değiştiği için sarmanın nereden olacağı da her sayfada
                  farklıydı. Ad artık kendi satırında ve künyede yalnızca
                  YAYIN bilgisi kalıyor; liste kartı da sembol ile adı ayrı
                  satırda basıyor, kapak onunla aynı dile geldi. */}
              <p className={cover.company}>
                {companyName && companyName.toUpperCase() !== symbol ? companyName : t.technical.title}
                {/* Dokunmatikte `:hover` yok: bağlantı olduğunu söyleyen tek
                    şey bu ok. 8 Kasım: sembolün yanından adın sonuna indi
                    (yukarıdaki kayıt); ölçüsü yine `em`, adın puntosuyla. */}
                <ArrowUpRight className={cover.go} weight="bold" aria-hidden />
              </p>
            </div>
          </Link>
        </div>

        <div className={cn(cover.cell, cover.quote)}>
          <div className={styles.priceHead}>
            <span className={styles.priceLabel}>{tradedAt && !priceBadge ? t.market.lastPrice : priceLabel}</span>
          </div>
          <div className={cover.priceRow}>
            {/* Kapağın display sayısı yuvarlanarak oturuyor (`RollingFigure`:
                CSS, sunucu son kareyi basar) — açılış sırası başlık → sayı →
                ölçek ve imler → göstergeler. Fiyat yoksa düz "–". */}
            {price !== null ? (
              <RollingFigure value={formatPrice(price, locale, { currency: true })} className={cn(cover.price, "numeral")} />
            ) : (
              <span className={cn(cover.price, "numeral text-muted")}>{formatPrice(price, locale, { currency: true })}</span>
            )}
            {changePct !== null && (
              <span className={cn(cover.percent, "numeral", directionText(directionOf(changePct)))}>
                <span className={cover.caption}>{t.compare.dayChange}</span>
                {formatPercent(changePct, locale)}
              </span>
            )}
          </div>
          <div className={cover.priceTime}>
            <Stamp at={tradedAt ?? snapshotAt} locale={locale} />
            {priceBadge && <span>{priceBadge}</span>}
          </div>
        </div>
        {/* Aynı fiyat iki kez yazılmaz. İkinci yüzde dünkü kapanışa
            değil, açıkça etiketlenmiş olan analiz fiyatına bağlı. */}
        {since !== null && (
          <div className={cn(cover.cell, cover.reference)}>
            <span className={styles.priceLabel}>{t.technical.atAnalysis}</span>
            <div className={cover.priceRow}>
              <strong className={cn(cover.referencePrice, "numeral")}>{formatPrice(analysisPrice, locale, { currency: true })}</strong>
              <span className={cn(cover.percent, "numeral", directionText(directionOf(since)))}>
                <span className={cover.caption}>{t.technical.sinceAnalysis}</span>
                {formatPercent(since, locale)}
              </span>
            </div>
            <Stamp at={snapshotAt} locale={locale} />
          </div>
        )}
        {planKind !== "noBuy" && planKind !== "noData" && (
          <PlanStatusPill kind={planKind} t={t} className={parts.planSlot} />
        )}
      </div>

      {/* Görüşün tarihi ile son işlemin zamanı farklı olabilir. Hap
          görüşle birlikte kalır, son fiyatın yönü gibi okunmaz. */}
      <div className={cover.thesis}>
        <div className={cover.byline}>
          <div className={cover.stance}>
            {/* Etiket yalnızca ekran okuyucuya: gerekçe `.stancePill` yorumunda. */}
            <span className="sr-only">{t.technical.stanceLabel}</span>
            <VerdictPill verdict={verdict} label={verdictLabel(verdict, t)} size="custom" className={cover.pill} />
            {change && <span className={cn(parts.change, changeToneClass(verdict))}>{change}</span>}
          </div>
          <PublicationStamp row={row} locale={locale} t={t} />
        </div>
        <span className="sr-only">{t.technical.thesisLabel}</span>
        <p className={cover.headline} lang={copyLang}>{tieFigures(copy.headline)}</p>
        {locale === "en" && !hasEnglish && (
          <p className="text-small text-muted">{t.technical.langNote}</p>
        )}
      </div>

      {/* ---- 3. kat: ana görsel ----
          Grafik varsa o; yoksa eski etiketli ölçek (`LevelScale`, 8 Kasım
          kaydı orada). Bölgesiz TUT'un kendi ekseni `PlanPanel`deki
          `OpenRange`de; orada ölçek zaten basılmıyordu. İkisi de yoksa kat
          yer bırakmaz. */}
      {chart ? (
        <div className={cover.visual}>{chart}</div>
      ) : !openRange && scale ? (
        <div className={cover.visual} data-draw>{scale}</div>
      ) : null}
    </header>
  );
}
