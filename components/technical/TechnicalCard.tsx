import { ArrowUpRight, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ChangePill, LogoTile } from "@/components/ui/primitives";
import { verdictLabel, verdictOf, type VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Quote } from "@/lib/providers/types";
import type { TechnicalAnalysisRow } from "@/lib/schema";
import {
  openPlan,
  slotLabel,
  stanceChangeLabel,
  technicalHref,
} from "@/lib/technical";
import {
  cn,
  formatEtDateCompact,
  formatPrice,
} from "@/lib/utils";
import { planFacts } from "@/lib/technical-plan-status";
import { changeToneClass } from "./card-text";
import { openWatchText } from "./open-plan";
import comparison from "./PlanComparison.module.css";
import { PlanSituation, PlanStatusPill } from "./PlanState";
import styles from "./TechnicalDirectory.module.css";
import parts from "./TechnicalParts.module.css";

/* Analiz anındaki fiyat ile canlı fiyat arasındaki fark bu eşiğin altında
   kalırsa ne halka ne künye basılıyor: 0,1'in altında halka noktanın
   altında kalıyor, künye de aynı sayıyı ikinci kez yazıyordu. */
const SNAPSHOT_MOVE_PCT = 0.1;

/**
 * Liste kartı — bir hissenin son analizi tek bakışta.
 *
 * Sıra okuyucunun sorusunun sırası: ne diyor (görüş), değişti mi (rozet),
 * şimdi nerede (fiyat ve plana göre yeri), NEREDEN ALINIR / NEREDE SATILIR /
 * NEREDE VAZGEÇİLİR (plan şeridi), o seviyeler fiyata göre nerede (ray),
 * neden (tek cümle ve ne zaman yazıldığı), göstergeler ne diyor (üç ölçü).
 *
 * FİYAT CANLI, SEVİYELER KAYITTAN. Raydaki nokta şu anki fiyat: okuyucu
 * sabah yazılmış alım bölgesine fiyatın şimdi ne kadar yaklaştığını görsün.
 * Kotasyon gelmezse fotoğraftaki fiyata düşülür ve etiket de ona göre
 * "Analiz Anında" olur: eski bir fiyata "Şu An" demek sayıyı olduğundan
 * taze gösterirdi.
 */
export function TechnicalCard({
  row,
  previousStance,
  quote,
  company,
  logoUrl,
  priceLabel,
  stale = false,
  locale,
  t,
}: {
  row: TechnicalAnalysisRow;
  previousStance: VerdictKey | null;
  quote: Quote | null;
  company: string | null;
  logoUrl: string | null;
  /** Kotasyon varken kullanılacak etiket (seans içi "15 Dakika Gecikmeli" ya da "Son Fiyat").
      `null`: etiket bütün kartlarda aynı ve pano künyesinde bir kez yazılı
      (29 Kasım, Görsel Tur 9 — gerekçe teknik-analiz/page.tsx → `sharedLabel`). */
  priceLabel: string | null;
  /** Kart panonun en yeni yayınından değil (daha eski bir yayından kalan satır). */
  stale?: boolean;
  locale: Locale;
  t: Dictionary;
}) {
  const verdict = verdictOf(row.stance);
  const change = stanceChangeLabel(verdict, previousStance, t);
  /* ÇEVİRİ YOKSA SÖYLENİYOR. İngilizce sayfada Türkçe bir cümle rozetsiz
     durursa hata gibi okunuyor; mercek ve analiz listeleri aynı durumda
     orijinalin dil kodunu basıyor. */
  const untranslated = locale === "en" && !row.copy.en;
  const copy = locale === "en" ? (row.copy.en ?? row.copy.tr) : row.copy.tr;
  const { snapshot } = row;
  const price = quote?.price ?? snapshot.price;
  const changePct = quote ? quote.changePct : snapshot.changePct;
  /* DURUM TEK HESAPTAN (19 Aralık 2026, Mobil Tur 3): rozet, cümle ve
     şerit `planFacts`ten; açılış listesi aynı fonksiyonu soruyor. */
  const facts = planFacts(verdict, price, row);
  const headingId = `technical-${row.symbol}`;
  const open = openPlan(verdict, price, row);
  /* Cümle analiz anında yazıldı, fiyat canlı. Fark anlamlıysa raya bir
     halka ve cümlenin künyesine o anın fiyatı giriyor (bkz. `LevelTrack`). */
  const snapshotPrice =
    quote && snapshot.price !== null && price !== null && snapshot.price > 0 &&
    (Math.abs(price - snapshot.price) / snapshot.price) * 100 >= SNAPSHOT_MOVE_PCT
      ? snapshot.price
      : null;

  /* Planın gerekçe cümlesi: 21 Aralık 2026'dan beri her kartta görünür
     (aşağıda, "GEREKÇE HER KARTTA"); katlamada yalnız bölgesiz TUT'un
     izleme cümlesi ve analiz bağlantısı kaldı. */
  const headline = (
    <p lang={untranslated ? "tr" : locale} className={styles.cardHeadline}>
      {untranslated && (
        /* `relative z-[3]`: kartı kaplayan bağlantı katmanının (z-1)
           üstünde, yoksa fare ipucu hiç açılmıyordu. Aradaki z-2 bir
           dönem `SpotlightCard`ın ışığıydı; kart düz kaba dönünce ışık
           gitti, sıra yine doğru. Not kendi dilinde: paragraf
           `lang="tr"`, not arayüzün dilinde. */
        <span
          title={t.technical.langNote}
          className="relative z-[3] mr-1.5 inline-flex rounded bg-surface-sunken px-1.5 align-[1px] text-nano font-semibold text-muted"
        >
          {t.technical.originalBadge}
          <span className="sr-only" lang={locale}>
            {t.technical.langNote}
          </span>
        </span>
      )}
      {copy.headline}
    </p>
  );

  /* ÜÇ ÖLÇÜ, ÜÇ KELİME DEĞİL (23 Eylül). Göstergeler "Trend Yukarı · RSI 61
     · Hacim 1,1×" diye üç çipti ve iki çipin önündeki gri nokta hiçbir hâl
     taşımıyordu (süs). RSI ve hacim oranı ancak eşiklerine göre anlamlı
     (30/70, 1×) ve eşikler ekranda yoktu. Her ölçü artık kendi çizgisini
     taşıyor: trendde iki ortalamanın yönü, RSI'da 30 ve 70 çentikli bir kıl
     çizgi üstünde nokta, hacimde 1× çentikli ölçek. Ayrıntı detay
     sayfasında (`SignalStrip`). 320'de çip şeridi iki satıra sarıp 58
     piksel oluyordu; üç sütun her genişlikte tek satır. */
  /* 14 Kasım 2026: üç ölçü karttan kalktı (kayıt aşağıda, eski yerinde);
     hesap (`indicatorSignals`) detay sayfasında `SignalStrip`te sürüyor. */

  return (
    /* DÜZ KAP, `SpotlightCard` DEĞİL. Ortak spot kartı imleci izleyen bir
       mavi ışıma boyuyordu (520 piksellik radyal degrade, hover'da opaklık
       0,7; koyu temada belirgin, ölçüldü). Sahibinin "büyük kartlardaki
       hover'ı kaldıralım" isteğinin yarısı buydu: kalkma ve gölge gitmişti
       ama ışıma duruyordu. Hover artık yalnızca kenarlık tonu. Spot kartın
       verdiği `isolation` CSS'te `.card` üzerinde; kaplama bağlantısının
       (`.cardLink::after`, z-1) yerel yığını ona bağlı. */
    <div className={styles.card} data-verdict={verdict} data-draw>
      {/* TELEFONDA KATLI (9 Ekim). Kart 390'da 516 piksel, panoda on altı
          kart: sayfa 11.944 piksel, on dört ekran boyu (ölçüldü). Telefonda
          açık kalan kimlik, fiyat ve planın üç seviyesi ("nereden alınır,
          nerede satılır, nerede vazgeçilir") — kartın asıl sorusu. Risk
          rayı, gerekçe cümlesi ve gösterge şeridi bu anahtarla açılıyor;
          kartın tamamı zaten detay sayfasına gidiyor. JS'siz onay kutusu
          (`FoldToggle` ile aynı gerekçe: satırlar sunucuda, ilk karede son
          hâlinde). 640 ve üstünde anahtar yok, kart olduğu gibi.
          25 Ekim: risk rayı katlamadan çıktı, her genişlikte açık —
          gerekçe CSS'te (`.card:has(... :not(:checked))`). */}
      {/* 14 Kasım 2026: katlama anahtarı kalktı (kayıt dosyanın sonunda). */}
      <div className={styles.cardHead}>
        {/* Kimlik balonu 22 Eylül'de dağılım logolarına taşındı: kart
            kimliği zaten gösteriyor, balon aynı bilgiyi ikinci kez veriyordu
            ve kaplama bağlantısıyla çakışma riski taşıyordu. 28 Eylül'de
            balon sitenin ortak şirket kartına dönüştü
            (components/ui/CompanyCard.tsx); bu karoda yine yok, aynı
            gerekçeyle. */}
        {/* Uçuşun kaynağı karonun kendisi (`data-morph`, LogoTile); kartı
            kaplayan bağlantı onu içermediği için kart `data-morph-scope`
            taşıyor (teknik/page.tsx). */}
        <LogoTile symbol={row.symbol} logoUrl={logoUrl} size="lg" />
        <div className={styles.cardName}>
          {/* h3: kartlar sayfanın "Hisse Planları" bölüm başlığının altında.
              `text-read` PUNTO İÇİN DEĞİL (puntoyu .cardSymbol veriyor): büyük
              başlıkların üst im payı (`translate: 0 -.12em`, globals.css
              "ÜSTTEKİ İMLER") başlığı kaplama bağlantısının kabı yapıyordu.
              Kartı örtmesi gereken `::after` başlığın içinde kalıyordu
              (225×28 px, ölçüldü): kartın yalnız sembolü tıklanıyordu
              (11 Ekim, sahibinin itirazı). Küçük punto sınıfı kuralın
              dışında; sembolde Türkçe üst im yok. */}
          <h3 id={headingId} className={cn("text-read", styles.cardSymbol)}>
            <Link href={technicalHref(row.symbol)} prefetch={false} className={styles.cardLink}>
              {row.symbol}
              {/* "ANALİZİ OKU" AYAĞININ YERİNE (29 Eylül). Kartın tıklanabilir
                  olduğunu ayaktaki yazı söylüyordu; artık sembolün yanındaki
                  ok söylüyor — detay kapağındaki `coverGo` ile aynı işaret.
                  Gerekçe aşağıda, ayağın eski yerinde. */}
              <ArrowUpRight className={styles.cardGo} size={14} weight="bold" aria-hidden />
            </Link>
          </h3>
          {company && <span className={styles.cardCompany}>{company}</span>}
        </div>
        <span className={styles.badges}>
          <VerdictPill verdict={verdict} label={verdictLabel(verdict, t)} size="custom" className={styles.stance} />
          {change && (
            <span className={cn(parts.change, changeToneClass(verdict))}>{change}</span>
          )}
        </span>
      </div>

      {/* PLAN ROZETİ FİYATIN SATIRINDA (24 Eylül). Etiket ile rozet üstte
          bir satırı, fiyat altında bir satırı paylaşıyordu: gözün ilk
          durduğu yerde iki ayrı hizada üç öğe ("Son Fiyat" solda, rozet
          sağda, fiyat altta solda). Rozet artık fiyatın sağ ucunda — ikisi
          aynı soruya cevap ("fiyat nerede?"), aynı satırda okunuyor; etiket
          fiyatın küçük künyesi olarak üstte tek başına. Dar kartta fiyat
          ile rozet tek satıra sığmıyor ve rozet etiketin satırına dönüyor
          (CSS, `.cardQuote` kap sorgusu) — yeni bir satır açmıyor. */}
      <div className={styles.cardQuote}>
        <div className={styles.quoteGrid}>
        {(quote ? priceLabel : t.technical.atAnalysis) && (
          <span className={styles.cardQuoteLabel}>{quote ? priceLabel : t.technical.atAnalysis}</span>
        )}
        <div className={styles.cardPrice}>
          <strong className="numeral">{formatPrice(price, locale, { currency: true })}</strong>
          {/* Değişim ortak hapla (21 Aralık 2026): açılış panosundaki
              satırla aynı çizim; renkli düz yüzde fiyatın yanında soluk
              kalıyordu (ekran görüntüsü). */}
          {changePct !== null && <ChangePill changePct={changePct} locale={locale} />}
        </div>
        {/* Konum rozeti ("Bölgenin %2,0 Üstünde") ve "Alım Yok" hapı yerine
            açılış listesiyle AYNI durum etiketi; yüzde artık cümlede. */}
        <PlanStatusPill kind={facts.kind} t={t} className={parts.planSlot} />
        </div>
      </div>

      {/* BÖLGESİZ TUT KENDİ ÇİZİMİYLE (31 Ekim). Şerit + ray ("Nereden
          Alınır — Bölge Yok · Destek", "Nerede Satılır — Direnç") bölgeli
          kartın kalıbını boş bırakıyordu ve okura ne olduğu söylenmiyordu;
          SanDisk kartına bakan sahibi "ne anlama geliyor bilmiyorum" dedi.
          Artık durumun adı, destek—fiyat—direnç ekseni ve tek koşul cümlesi
          (gerekçe `OpenRange`). Fiyat yoksa ya da seviye hiç verilmediyse
          eski şerit kalıyor. SAT ve bölgeli kartlar değişmedi. */}
      <div className={styles.cardPlan} data-verdict={verdict}>
            {/* 14 Kasım 2026: üç satırlık plan şeridi (`PlanStrip`: Nereden
                Alınır / Nerede Satılır / Nerede Vazgeçilir) karttan kalktı;
                ray planın tek çizimi (23 Eylül kaydı `PlanRail`de) ve aynı
                seviyeleri fiyat ekseninde taşıyor. Sayıların tamamı detay
                sayfasının plan panelinde. Gerekçe aşağıda, ölçü şeridinin
                kaydında. */}
        {/* 13 Aralık: Dar bir eksende etiketleri üst üste yığmak yerine
            en yakın seviyelerin uzaklıklarını aynı merkezden karşılaştır.
            Fiyat ve seviye ayrımı korunur. TUT için koşul ayrıntıda. */}
        {/* DEĞİŞTİ (19 Aralık 2026, Mobil Tur 3; sahibinin sözü: "durumunu
            hiç anlatmıyor, böyle bir deneyim kabul edilemez"). Merkezden
            açılan üç uzaklık çubuğu (`PlanComparison`) her satırda ayrı
            ölçekteydi; stopla bölge, bölgeyle hedef arasındaki ilişki
            okunmuyordu. Şimdi kodla kurulan durum cümlesi, stop–bölge–fiyat–
            hedefi tek ölçekte gösteren şerit ve risk/getiri (`PlanSituation`,
            gerekçe PlanState.tsx). */}
        {/* CÜMLE KARODA (21 Aralık 2026; sahibinin sözü: "sayilari falan
            daha okunakli hale getirelim"). Fiyat hemen üstte 28 piksel
            yazılıyken cümle aynı fiyatı ve bölgeyi yineliyordu; görünen
            yerinde artık kalın şerit ve uzaklık karoları, cümle ekran
            okuyucuda (`variant="card"`, gerekçe PlanState.tsx). */}
        <PlanSituation facts={facts} locale={locale} t={t} variant="card" />
      </div>

      {/* CÜMLENİN ANI CÜMLENİN ÜSTÜNDE (23 Eylül). Gerekçe analiz anını
          anlatıyor ama yanında canlı fiyat duruyor: ONDS "7,61'deki
          ortalamanın hemen altında" derken üstte 7,73 yazıyordu. Cümlenin ne
          zaman yazıldığı yalnızca dört blok aşağıdaki ayak künyesindeydi ve
          saat hiç yoktu. Künye artık cümlenin başında; fiyat o andan beri
          anlamlı ölçüde yol aldıysa o anın fiyatı da yanında (rayın boş
          halkasının metin karşılığı — ray `aria-hidden`). */}
      <div className={styles.cardThesis}>
        {/* KÜNYE YALNIZCA BİR ŞEY SÖYLÜYORSA (29 Eylül). "Kapanış Öncesi ·
            21:45 TR" on beş kartın on beşinde aynıydı ve başlıktaki "Son
            Yayın" künyesini birebir tekrar ediyordu (1440 ve 390 ekran
            görüntüsü). Satır artık iki hâlde basılıyor: kart panonun en yeni
            yayınından değilse (adı ve tarihiyle "Önceki Yayın" — eskiden
            ayaktaki etiket, ayak kalkınca buraya çıktı) ya da fiyat analiz
            anından beri anlamlı ölçüde yol aldıysa (o anın fiyatı; yukarıdaki
            23 Eylül kaydının asıl gerekçesi, ONDS örneği). İkisi de yoksa
            cümlenin anı başlıktaki künyeyle aynı ve satır yer kaplamıyor. */}
        {/* 28 Kasım 2026 (Görsel Tur 4): güncel kartta yayının ADI ve SAATİ
            de kalktı. Fiyat seans içinde hep yol aldığı için ikinci hâl
            neredeyse her kartta tetikleniyordu ve "Seans İçi · 20:45 TR"
            canlıda 16 kartın 16'sında yine aynıydı (denetim, 1440 ve 390).
            Yayının adı artık "Hisse Planları" başlığının altında bir kez
            (page.tsx, `.boardStamp`); kartta yalnız farklı olan kalıyor:
            o anın fiyatı ("Analiz Anında 637,10 $"). Önceki yayından kalan
            kart adını ve tarihini taşımayı sürdürüyor. */}
        {(stale || snapshotPrice !== null) && (
          <p className={styles.thesisStamp}>
            {stale && (
              <span className={styles.staleTag}>
                {t.technical.earlierEdition} · {formatEtDateCompact(row.sessionDate, locale)} · {slotLabel(row.slot, t)}
              </span>
            )}
            {snapshotPrice !== null && (
              <span>
                {t.technical.atAnalysis}{" "}
                <b className="numeral">{formatPrice(snapshotPrice, locale, { currency: true })}</b>
              </span>
            )}
          </p>
        )}
        {/* ALIM YOK KARTINDA NEDEN GÖRÜNÜR (19 Aralık 2026, Mobil Tur 3).
            Planın kendi gerekçesi (rutinin başlık cümlesi) katlamanın
            arkasındaydı; "Alım Yok" diyen kart nedenini söylemiyordu. */}
        {/* GEREKÇE HER KARTTA (21 Aralık 2026; sahibinin sözü: "Mu karti
            da eksik olmus"). Yalnız Alım Yok kartı gerekçesini açık
            taşıyordu; yan yana duran TUT kartının (MU) alt satırı boş
            kalıyor, ızgaranın ritmi kırılıyordu. Künye görüşe göre: "Neden
            Alım Yok" ya da "Planın Gerekçesi"; cümle üç-beş satırda kırpılır
            (`.cardHeadline`), tamamı detay sayfasında. Katlama satırın
            dibine oturur (`.thesisFold`), komşu kartlarla aynı hatta. */}
        <div className={styles.noBuyWhy}>
          <p className={styles.noBuyWhyLabel}>{facts.kind === "noBuy" ? t.planStatus.whyNoBuy : t.planStatus.reason}</p>
          {headline}
        </div>
        <details className={cn(comparison.details, styles.thesisFold)}>
          <summary>
            {t.technicalVisuals.planDetails}
            <span className="sr-only"> · {row.symbol}</span>
            <CaretDown size={16} weight="bold" aria-hidden />
          </summary>
          {open?.verdict === "hold" && (open.buy || open.sell) && (
            <p>{openWatchText(open, (value) => formatPrice(value, locale, { currency: true }), t)}</p>
          )}
          <Link href={technicalHref(row.symbol)} prefetch={false}>
            {t.technical.readAnalysis}
            <ArrowUpRight size={14} weight="bold" aria-hidden />
          </Link>
        </details>
      </div>

      {/* ÖLÇÜ ŞERİDİ ÖLÇÜ YOKKEN DE BASILIYOR. Kart bölümleri komşu kartlarla
          aynı satırları paylaşıyor (bkz. CSS `.grid`/`.cell`/`.card`
          alt ızgarası); bir kartta şerit hiç basılmazsa o kartın ayak satırı
          bir satır yukarı kayar ve ızgara yine tırtıklanır. Boş şerit
          yüksekliksiz, yalnızca satırı tutuyor. */}
      {/* 14 Kasım 2026 (görsel tur): ölçü şeridi (Trend, RSI, Hacim) karttan
          KALKTI. Kart 1440'ta ~490 piksel boyundaydı ve yedi blok taşıyordu
          (kimlik, fiyat, üç satır plan, ray, künye, cümle, üç ölçü); on altı
          kart yan yana okunmuyor, SAT ile TUT kartlarının plan kutuları
          farklı boyda olduğu için satırların iç hizası kayıyordu. Kartın
          işi "bu hissede ne görünüyor ve fiyat plana göre nerede": görüş,
          fiyat, TEK ölçek çizimi (ray) ve tek cümle. Üç ölçü detay
          sayfasının "Göstergeler" bölümünde (`SignalStrip`,
          `IndicatorPanels`); alt ızgara dört satıra indi (CSS `.cell`).
          Ölçüm (önce canlı, sonra sahte veri): kart 1440'ta 488–516 → 346
          piksel (bölgesiz TUT'un `OpenRange` satırı 429), 390'da 379–413 →
          278–369; liste sayfası 1440'ta 5.836 → 4.998, 390'da 11.517 →
          10.286 piksel. */}

      {/* ESKİ YAYIN AYAKTA ADIYLA (23 Eylül). On beş kartın on beşi aynı
          soluk künyeyi taşıyordu ("Kapanış Öncesi · 22 Eyl") ve pano beş
          güne kadar eski satırları da gösteriyor: yayını aksamış bir kart
          bugünkülerin yanında aynı künyeyle duracaktı. Yayın anı cümlenin
          üstüne çıktı; güncel kartın tarihi başlıktaki "Son Yayın"
          künyesinde bir kez yazılı, ayakta tekrar etmiyor — ayakta yalnızca
          "Analizi Oku" kalıyor. Eski yayından gelen kart "Önceki Yayın" ve
          kendi tarihini taşıyan bir etiket alıyor, renkle değil tonla: on
          dört boş ayağın yanında tek dolu ayak kendiliğinden seçiliyor. */}
      {/* AYAK KALKTI (29 Eylül, ölçüldü). Yukarıdaki kaydın sonunda ayakta
          yalnızca "Analizi Oku" kalmıştı: bir kıl çizgi, 12 piksel iç pay ve
          tek bir işaret kartın 46 pikselini (1440) alıyordu ve kartın
          tamamı zaten bağlantı. On beş kartta telefonda ~700 piksel. İşaret
          sembolün yanına ok olarak çıktı, eski yayın etiketi cümlenin
          künyesine; kart beş satırlık alt ızgaraya indi (CSS `.cell`). */}
      {/* 14 Kasım 2026 (görsel tur): telefondaki "Devamı" anahtarı da kalktı.
          Kart sadeleşti (görüş, fiyat, tek ray, tek cümle) ve 390'da
          katlamadan da kısa; katlanacak bölüm kalmadı. */}
    </div>
  );
}
