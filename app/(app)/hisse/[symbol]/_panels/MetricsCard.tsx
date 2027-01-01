import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { TermPeekArea } from "@/components/glossary/TermPeekArea";
import { forwardPeOf } from "@/lib/forward-eps";
import { getForwardEps, getKeyMetrics, getSpinOff } from "@/lib/stock-metrics";
import { isSessionTrade } from "@/lib/market-hours";
import styles from "../stock.module.css";
import { DataError } from "@/components/ui/primitives";
import { getStatus } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getDisplayBars, getDisplayQuote } from "@/lib/providers";
import { getSymbolDividends } from "@/lib/dividend-data";
import { dividendCell } from "@/components/stock/dividend-copy";
import { sessionQuote } from "@/lib/technical";
import { etParts } from "@/lib/market-hours";
import { peerSpread, type PeerMetric } from "@/lib/peer-spread";
import { trAblative } from "@/lib/scorecard";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { cn, formatCompact, formatEtDateCompact, formatEtDateMedium, formatLevelPercent, formatPercentPlain, formatPrice, formatVolume, NO_VALUE, bandFiyatiKapsiyorMu, peRatioOf } from "@/lib/utils";
import { sectorPeerValues } from "./peer-spreads";
import { PeerStrip } from "./PeerStrip";
import mx from "./metrics.module.css";

/** Kulvar alan ölçü: kartta yazan SAYI (biçimlenmeden önce) ve biçimleyicisi. */
type PeerCell = { metric: PeerMetric; value: number | null; format: (v: number) => string };
/** Sektör verisi olmayan ölçünün kıyası: tek satır künye (29 Kasım 2026'dan beri
    çizimsiz; gerekçe aşağıda, "İKİ KADEME"). */
type Gauge = { caption: string; aria: string };
/** Kıyasla değer arasında bu yüzdeden az fark "aynı" okunur — "%0 Düşük" yazmasın. */
const SAME_PCT = 3;
/** Telefonda açık duran sakin satır. */
const ROWS_FOLD = 2;
/** Betanın okunabildiği en kısa geçmiş: yaklaşık bir işlem yılı. */
const BETA_MIN_SESSIONS = 200;

export async function MetricsCard({
  symbol,
  locale,
  t,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  const status = await getStatus();
  const [metricsResult, quoteResult, sectorPeers, barsResult, dividends, forwardEps, spinOff] = await Promise.all([
    getKeyMetrics(symbol),
    getDisplayQuote(symbol, status),
    /* Sektör kulvarının komşuları — Hisse Skor Kartı'yla aynı satırlar ve
       aynı kotasyon isteği (istek içi önbellek, `peer-spreads.ts`). */
    sectorPeerValues(symbol, status),
    /* HACMİN KIYASI (26 Kasım 2026): son 20 tamamlanmış seansın ortalaması.
       Seri Hareketli Ortalamalar'ın (ve Teknik Fotoğraf'ın) zaten çektiği
       bir yıllık gün barları — aynı istek, aynı önbellek; yeni sağlayıcı
       turu yok. Gelmezse hacim hücresi yalnız sayı kalır. */
    getDisplayBars(symbol, "1Y", status),
    /* Temettü verimi panelin kendi hesabından (istek içi önbellek). Ödeme
       ucu düşerse hücre basılmaz, kart durmaz. */
    getSymbolDividends(symbol).catch(() => null),
    getForwardEps(symbol).catch(() => null),
    getSpinOff(symbol).catch(() => null),
  ]);

  if (!metricsResult.ok) {
    return <DataError message={t.data.failed} />;
  }
  const m = metricsResult.data;
  const quote = quoteResult.ok && !quoteResult.stale && isSessionTrade(quoteResult.data.tradedAt, status) ? sessionQuote(quoteResult.data, status) : null;
  const currency = m.currency;
  /* PARA BİRİMİ ŞART. Sağlayıcı EPS'yi ana borsanın parasında veriyor ve bu
     tablo bir dönem `$` basıyordu (TSM'de TWD). 24 Aralık 2026'dan beri tutar
     `lib/stock-metrics.ts`te ABD birimi başına dolara çevrilmiş gelir; bu dal
     yalnız çevrilemeyen (oranı belgesiz) yabancı şirkette açılır. */
  const homeCurrency = Boolean(currency && currency !== "USD");

  /* ÖLÇÜLER BU HİSSEYE AİT Mİ. Sağlayıcı BRK.B için A SINIFININ rakamlarını
     döndürüyor: 506 dolarlık hissenin sayfasında "F/K 0,01", "Hisse Başına
     Kâr 59.668,81 $" ve "52 Hafta Bandı 698.000 – 806.102 $" yazıyordu.
     Gerekçe ve ölçüm lib/utils.ts → `bandFiyatiKapsiyorMu`.

     Test yalnızca PARA BİRİMİ AYNIYKEN çalışıyor: ADR'de band ana borsanın
     parasında ve fiyatla zaten tutmuyor — orada ayrı ve yazılı bir çözüm var
     (`homeCurrency` dalı, aşağıdaki not). */
  const olculerTutarli =
    homeCurrency ||
    (currency === "USD" && bandFiyatiKapsiyorMu(quote?.price, m.low52, m.high52));

  /* Hisse başına ölçüler tutarsızsa GÖSTERİLMİYOR. Oranlar (beta, temettü
     verimi) sınıflar arasında ortak olduğu için kalıyor; mutlak
     tutarlar (EPS, band) ve onlardan türeyen F/K düşüyor. */
  const hisseBasi = <T,>(value: T): T | null =>
    olculerTutarli ? value : null;

  /* Üçüncü öğe sektör kulvarı: yalnız kaynağı olan üç ölçüde (F/K, net
     marj, borç/özsermaye — gerekçe lib/peer-spread.ts). */
  const fmtRatio = (v: number) => formatPrice(v, locale);
  const signedMargin = (v: number) => formatLevelPercent(v, locale);
  const peValue = hisseBasi(homeCurrency ? null : peRatioOf(quote?.price, m.eps));
  /* KIYASLAR (26 Kasım 2026, görsel tur). Hepsi bu kartın zaten okuduğu
     alanlardan türüyor; yeni sayı yok. O gün altı hücreye kendi kıyas
     şeridi verilmişti (MetricGauge: ileri F/K'da F/K, betada 1, hacimde 20
     seans ortalaması çentikli) ki kulvarsız hücrenin altı boş kalmasın.
     29 Kasım 2026 (Görsel Tur 7) şeritler kalktı, künyeler kaldı: dokuz
     hücrede dokuz ayrı ölçekli mini çubuk "neyi gösteriyor" sorusunu
     doğuruyordu (sahibinin ve ana oturumun gözlemi: "çubuklar küçük ve
     tutarsız, PD/DD, HBK ve temettüde yok, sektör medyanı nerede?").
     Kalın şerit yalnız sektörle kıyaslanabilen üç ölçüde, kartın başında. */
  const v = t.stockVisuals;
  const fmtPct = (n: number) => String(Math.round(Math.abs(n)));
  const relCaption = (diffPct: number, above: string, below: string, same: string) =>
    Math.abs(diffPct) < SAME_PCT ? same : (diffPct > 0 ? above : below).replace("{p}", fmtPct(diffPct));
  /* F/K kartta yazan sayı (ADR'de sağlayıcının ana borsa oranı). */
  const peShown = hisseBasi(homeCurrency ? m.peRatio : peValue);

  const forwardPe = hisseBasi(forwardPeOf(quote?.price, forwardEps));

  const inLoss = peShown === null && m.eps !== null && m.eps < 0;

  /* İleri F/K'nın kıyası bugünkü F/K: çentik F/K, çubuk F/K'dan ileri F/K'ya.
     İkisi de pozitifken (zarar beklentisinde oran anlamsız). */
  let fwdGauge: Gauge | undefined;
  if (forwardPe && forwardPe > 0 && peShown && peShown > 0) {
    const caption = relCaption(((forwardPe - peShown) / peShown) * 100, v.gaugeFwdAbove, v.gaugeFwdBelow, v.gaugeFwdEqual);
    fwdGauge = {
      caption,
      aria: v.gaugeFwdAria.replace("{v}", fmtRatio(forwardPe)).replace("{r}", fmtRatio(peShown)).replace("{pos}", caption),
    };
  }
  /* PD/DD'nin paydası: hisse başına defter değeri, doların kendisi. ADR'de
     ana borsanın parasında, sınıf karışıklığında başka hissenin — yazılmaz. */
  let bookGauge: Gauge | undefined;
  if (!homeCurrency && olculerTutarli && m.bookValuePerShare && m.bookValuePerShare > 0) {
    const book = formatPrice(m.bookValuePerShare, locale, { currency: true });
    bookGauge = { caption: v.gaugeBook.replace("{v}", book), aria: v.gaugeBookAria.replace("{v}", book) };
  }
  /* Hisse başına kârın fiyata oranı (kâr getirisi = 1 / F/K): mevduat ya da
     tahvil faiziyle yan yana konabilen tek değerleme okuması. */
  let epsGauge: Gauge | undefined;
  if (!homeCurrency && peShown && peShown > 0) {
    const y = formatPercentPlain(100 / peShown, locale, 1);
    epsGauge = { caption: v.gaugeEarningsYield.replace("{v}", y), aria: v.gaugeEarningsYieldAria.replace("{v}", y) };
  }
  /* Temettü: ödeme kayıtlarından ve ekrandaki fiyattan (24 Aralık 2026;
     gerekçe ve ölçüm lib/dividends.ts → `dividendYield`). Künye Türk bireysel
     yatırımcının eline geçen oranı söyler: ABD ihraççısında W-8BEN'li stopaj,
     yabancı merkezlide o ülkenin kesintisi. */
  const dividend = dividendCell(dividends?.ok ? dividends.yield : null, locale, t);
  /* Beta'nın kıyası piyasanın kendisi (1). Ölçek en az 0–2: 1,06 ile 1,00
     arasındaki fark kulvarın ortasında kısa bir çubuk, abartılmış değil. */
  let betaGauge: Gauge | undefined;
  /* 25 Aralık 2026: künye (beta − 1) farkını oynaklık diye yazıyor, 0,5
     betalı ama sert oynayan hisseye "Piyasadan %50 Sakin" diyordu. Beta
     piyasayla BİRLİKTE hareketi ölçer. Bir yıldan kısa geçmişte (yeni halka
     arz) ölçü anlamsız, hücre basılmaz. */
  const betaKnown = m.beta && !(barsResult.ok && barsResult.data.length < BETA_MIN_SESSIONS);
  if (betaKnown && m.beta! > 0) {
    const beta = fmtRatio(m.beta!);
    betaGauge = { caption: v.gaugeBeta.replace("{v}", beta), aria: v.gaugeBetaAria.replaceAll("{v}", beta) };
  }
  /* Hacmin kıyası: anlatılan seanstan ÖNCEKİ son 20 seansın ortalaması
     (bugünün barı ortalamaya girmez, yoksa kendisiyle kıyaslanır). Seans
     sürerken hacim henüz birikiyor; bu ekran okuyucu adında ve `title`da
     söyleniyor. 20 seans yoksa kıyas yok. */
  let volumeGauge: Gauge | undefined;
  if (quote?.volume && barsResult.ok) {
    const prior = barsResult.data
      .filter((bar) => bar.volume > 0 && etParts(new Date(bar.time * 1000)).dateStr < status.sessionDate)
      .slice(-20);
    if (prior.length === 20) {
      const avg = prior.reduce((sum, bar) => sum + bar.volume, 0) / prior.length;
      const caption = relCaption(((quote.volume - avg) / avg) * 100, v.gaugeVolAbove, v.gaugeVolBelow, v.gaugeVolEqual);
      const aria = v.gaugeVolAria
        .replace("{v}", formatVolume(quote.volume, locale))
        .replace("{r}", formatVolume(Math.round(avg), locale))
        .replace("{pos}", caption);
      volumeGauge = {
        caption,
        aria: status.session === "regular" ? `${aria} ${v.gaugeVolLive}` : aria,
      };
    }
  }

  const rows: [string, string, PeerCell?, Gauge?][] = [
    /* F/K sağlayıcının hazır alanından değil, sayfanın gösterdiği fiyattan
       kuruluyor — o alan geriden gelen bir fiyatla hesaplanmış oluyor ve
       tablonun hemen üstündeki kotasyonla çelişiyordu. Bkz. `peRatioOf`.
       AMA yalnızca ikisi aynı para birimindeyse: ADR'de fiyat dolar, EPS
       ana borsanın parası ve bölüm anlamsız bir sayı veriyordu (TSM'de
       4,80 gibi). Orada sağlayıcının kendi oranı kullanılıyor — o oran ana
       borsanın içinde kurulduğu için birimsiz ve tutarlı. */
    [
      t.stock.peRatio,
      /* ZARARDA ORAN YOK ama satır kaybolmaz: neden olmadığı bilgidir. */
      inLoss ? v.peLoss : formatPrice(
        hisseBasi(homeCurrency ? m.peRatio : peRatioOf(quote?.price, m.eps)),
        locale,
      ),
      /* Kulvar yalnız F/K CANLI fiyattan kurulduğunda: ADR'de sağlayıcının
         ana borsa oranı yazıyor, sektör tablosunun F/K'si ise dolar fiyatı /
         dolar EPS — iki ayrı taban yan yana konmaz. */
      inLoss ? undefined : { metric: "pe", value: peValue, format: fmtRatio },
      inLoss ? { caption: v.peLossNote, aria: v.peLossNote } : undefined,
    ],
    /* İLERİ F/K: canlı fiyat ÷ önümüzdeki dört çeyreğin beklenen kârı
       (`getForwardEps`). Beklenti eksikse ya da zararsa satır yazılmaz. */
    ...(forwardPe
      ? ([[t.stock.forwardPe, formatPrice(forwardPe, locale), undefined, fwdGauge]] as [
          string,
          string,
          undefined,
          Gauge?,
        ][])
      : []),
    /* PD/DD CANLI FİYATTAN (2 Ekim, sahibinin isteği: "F/K, PD/DD daha
       doğru ve anlık"). F/K ile aynı gerekçe: sağlayıcının hazır `pb`si
       geriden gelen bir fiyatla kurulu (MU'da 8,54 diyordu, defter değeri
       ve canlı fiyattan 8,7 çıkıyor). Pay canlı kotasyon, payda son
       çeyreğin hisse başına defter değeri — çeyrekte bir değişen bir sayı,
       yani oran fiyatla birlikte anlık. ADR'de para birimleri karıştığı
       için sağlayıcının kendi oranı. Özsermayesi eksi olan şirkette oran
       anlamsız; satır tire basıyor. */
    [
      t.valuation.priceToBook,
      formatPrice(
        hisseBasi(
          homeCurrency
            ? m.priceToBook
            : quote?.price && m.bookValuePerShare && m.bookValuePerShare > 0
              ? quote.price / m.bookValuePerShare
              : null,
        ),
        locale,
      ),
      undefined,
      bookGauge,
    ],
    [
      t.stock.eps,
      currency && hisseBasi(m.eps) !== null
        ? formatPrice(m.eps, locale, { currency })
        : NO_VALUE,
      undefined,
      epsGauge,
    ],
    [
      t.stock.dividend,
      /* "Temettü ödemiyor" ile "bilinmiyor" aynı şey değil: ödemeyen şirkette
         hücre "Ödemiyor" yazar, veri gelmediyse hücre hiç açılmaz. */
      dividend?.value ?? NO_VALUE,
      undefined,
      dividend?.caption ? { caption: dividend.caption, aria: dividend.aria } : undefined,
    ],
    [t.stock.beta, betaKnown ? formatPrice(m.beta, locale) : NO_VALUE, undefined, betaGauge],
    /* NET KÂR MARJI — kartın tek KÂRLILIK ölçüsü. Sekiz satırın hepsi
       değerleme (F/K, ileri F/K), dağıtım (temettü), oynaklık (beta) ya da
       fiyatın kendi geçmişindeki yeri (52 hafta bandı, hacim) hakkındaydı;
       "bu şirket kazanıyor mu" sorusunu hiçbiri yanıtlamıyordu. Gelirin
       yüzde kaçının net kâra döndüğü tek satırda onu söylüyor.

       PARA BİRİMİ SORUNU YOK, çünkü ORAN: pay da payda da ana borsanın
       parasında ve bölümde sadeleşiyor. Bu yüzden `hisseBasi()` ile
       sarılmıyor — o sarmalayıcı MUTLAK tutarlar için ve BRK.B'de yanlış
       sınıfın rakamını düşürmek üzere var. Marj şirket düzeyinde bir ölçü;
       iki hisse sınıfı için de aynı sayı, ADR'de de doğru okunuyor
       (ölçüldü: TSM %50,70, ASML %29,49 — ikisi de kendi gerçek marjı).

       Alan zaten çekiliyordu ve iki ekranda daha basılıyor (bilanço detayı
       ve karşılaştırma); yeni bir sağlayıcı turu ya da yeni sözlük anahtarı
       getirmiyor. Kapsam ölçüldü: 24 sembolün 22'sinde geliyor, gelmeyen
       ikisi ETF (SPY, QQQ) ve onlar zaten fon dalına gidip bu kartı hiç
       görmüyor. `!== null` ile ayrılıyor — zarardaki şirketin marjı negatif
       bir sayı, "bilinmiyor" değil (DKNG %-2,68, SOFI %-19,79). */
    ...(m.netMarginPct !== null && m.netMarginPct !== undefined
      ? ([
          [
            t.stock.netMargin,
            /* EKSİ MARJ İŞARETİYLE (25 Ekim). `formatPercentPlain` mutlak
               değer basıyor; zarardaki şirketin marjı (SOFI %-19,79) kartta
               "%19,8" diye, KÂRLI gibi okunuyordu. Kulvar eklenince nokta
               sektörün sol ucuna düşüp sayıyla çelişecekti — ikisi artık
               aynı işareti taşıyor. */
            signedMargin(m.netMarginPct),
            { metric: "netMargin", value: m.netMarginPct, format: signedMargin },
          ],
        ] as [string, string, PeerCell][])
      : []),
    /* BORÇ / ÖZSERMAYE — kartın tek KALDIRAÇ ölçüsü, marjın kâr tarafına
       karşılık bilanço tarafı. Marjla aynı gerekçelerle güvenli: oran
       olduğu için para birimi sadeleşiyor, şirket düzeyinde olduğu için
       hisse sınıfından bağımsız. Kapsam ölçüldü: 20 sembolün 20'sinde
       geliyor ve hepsi çeyreklik alandan (`totalDebt/totalEquityQuarterly`).

       ORAN, YÜZDE DEĞİL — beta gibi biçimlendiriliyor. Ölçülen değerler
       0,04 (NVDA, neredeyse borçsuz) ile 7,52 (BA) arasında; yüzde sanılıp
       "%0,04" basılsaydı borçsuz bir bilanço "sıfıra yakın borç" değil
       "ölçülemeyecek kadar küçük" gibi okunurdu.

       `> 0` DEĞİL `!== null`: sıfır borç gerçek bir bilanço durumu ve
       "bilinmiyor"dan farklı — temettü satırındaki aynı ayrım. */
    ...(m.debtToEquity !== null && m.debtToEquity !== undefined
      ? ([
          [
            t.stock.debtToEquity,
            formatPrice(m.debtToEquity, locale),
            { metric: "debtToEquity", value: m.debtToEquity >= 0 ? m.debtToEquity : null, format: fmtRatio },
          ],
        ] as [string, string, PeerCell][])
      : []),
    /* HACİM YOKSA HÜCRE DE YOK (10 Kasım 2026). Açılış öncesinde kotasyon
       hacim taşımıyor ve kartın son hücresi "Hacim –" basıyordu: dokuz
       ölçülük ızgarada tek başına bir tire. Elde olmayan ölçü için yer
       ayrılmıyor; seans açılınca hücre geri geliyor (ızgara sütun sayısını
       `data-count`tan kuruyor, sekiz ölçü dört sütunda iki tam satır). */
    ...(quote?.volume
      ? ([
          [
            t.market.volume,
            /* KOMPAKT HACİM (29 Kasım 2026): "22.825.593" sekiz basamakla
               satırın en uzun sayısıydı ve okunması en yavaş olanıydı;
               "22,8 Mn" aynı büyüklüğü üç haneyle söylüyor. Tam sayı ekran
               okuyucu adında ve üzerine gelince (`volumeGauge.aria`). */
            formatCompact(quote.volume, locale),
            undefined,
            volumeGauge ?? { caption: "", aria: formatVolume(quote.volume, locale) },
          ],
        ] as [string, string, undefined, Gauge?][])
      : []),
  ];

  /* 52 HAFTA BANDI BU KARTTA DEĞİL (24 Eylül). "İki satırdan bir bloğa"
     dönmüştü (fiyatın bandın neresinde durduğu tek bakışta); o blok şimdi
     Hareketli Ortalamalar'ın fiyat cetvelinde, ortalamalarla AYNI eksende
     — iki kart aynı soruyu iki ayrı ölçekle yanıtlıyordu. Gerekçe
     MovingAverages'ta. */

  /* FİYAT / SATIŞ DEĞERLENDİRİLDİ, EKLENMEDİ — gerekçe yazılıyor çünkü
     aday güçlü ve yeniden önerilmesi çok olası.

     Lehine olan taraf gerçek: `psTTM` bir ORAN, yani para birimi bölümde
     sadeleşiyor (TSM'de baştan sona TWD içinde kuruluyor) ve hisse
     sınıfından bağımsız (BRK.A ile BRK.B birebir aynı 2,5391 dönüyor, çünkü
     pay ve payda birlikte 1500'e bölünüyor). Kapsam 67/68. Üstelik kartın
     değerleme tarafının TÜMÜYLE çöktüğü yeri dolduruyor: CRWV, RKLB, ASTS
     ve NBIS'te ne F/K ne İleri F/K geliyor, F/S dördünde de dolu.

     ENGEL FİYAT TABANI. `psTTM` sağlayıcının KENDİ fiyatından kurulu ve o
     fiyat geriden geliyor: ölçüldü, AAPL'de oran 301,07 dolarlık bir fiyat
     ima ediyor, canlı kotasyon 324,96 — %7,4 sapma. Depo sağlayıcının hazır
     `peTTM`ini tam bu yüzden zaten reddetmiş ve oradaki ölçüm %5,6'ydı
     (lib/utils.ts → `peRatioOf`), yani bu daha büyük. Aynı kartta F/K CANLI
     fiyattan kuruluyor; F/S eklenseydi iki değerleme oranı iki farklı fiyat
     tabanında yan yana dururdu.

     Yeniden kurmak da yanlış: `price / revenuePerShare` ADR'de dolar/TWD
     karışımı verir, BRK.B'de 0,002 basar. */

  /* BOŞ ÖLÇÜ HÜCRE AÇMAZ (14 Kasım 2026, görsel tur). Kârı ya da temettüsü
     olmayan şirkette ızgaranın yarısı tireydi (sahte küçük şirket: altı
     hücrenin dördü "–", 1440). Değeri olmayan ölçü basılmaz; sütun sayısı
     kalan hücreye göre (`data-count`). Hiçbiri yoksa eski liste kalır ki
     kart boş bir kutuya dönmesin. */
  const filled = rows.filter(([, value]) => value !== NO_VALUE);
  const cells = (filled.length > 0 ? filled : rows).map(([label, value, cell, gauge]) => ({
    label,
    value,
    cell,
    gauge,
    spread: cell && cell.value !== null && sectorPeers ? peerSpread(cell.value, sectorPeers.values[cell.metric]) : null,
  }));

  /* İKİ KADEME (29 Kasım 2026, Görsel Tur 7; sahibinin sözü: "çok daha
     görsel, gerekli önemli verileri öne çıkaralım, tekrarları azaltalım").
     Dokuz ölçü eşit puntoda düz bir ızgaraydı; okur hangisinin önemli
     olduğunu kendisi seçmek zorundaydı. Artık:
     1) ÖNE ÇIKAN ÜÇ: sektörle kıyaslanabilen ölçüler — F/K (değerleme), net
        kâr marjı (kârlılık), borç/özsermaye (bilanço riski). 30 puntoluk
        değer, altında KALIN şerit (çubuk 12, kulvar 5; arayuz.md "satırın
        kahramanıysa 12–14") ve sektör medyanı çentiğin üstünde ADIYLA
        ("Medyan 31,2"); okur ölçeği çözmek zorunda değil.
     2) SAKİN SATIRLAR: kalan altı ölçü etiket · değer satırı, kıyası tek
        satır künye. Çizim yok; aynı "sayı + çubuk" kalıbı kartta tekrarlanmıyor.
     Sektör verisi olmayan şirkette (endeks dışı, ZETA) öne çıkanlar şeritsiz
     büyük sayı olarak kalır; hiçbiri yoksa yalnız satırlar. */
  const peerHeroes = cells.filter((c) => c.cell && c.value !== NO_VALUE);
  /* SEYREK ŞİRKETTE KALANLAR ÖNE ÇIKAR. Sektörle kıyaslanabilen ölçüsü hiç
     olmayan şirkette (sahte ZETA: yalnız Beta ve Hacim) iki sakin satır
     240 piksellik kartın tepesinde kalıyor, altı boş zemindi. Dört ve daha
     az ölçü varsa hepsi öne çıkan dilde basılır (büyük sayı + künye). */
  /* TEK ÖLÇÜ ÖNE ÇIKMAZ (29 Kasım 2026, sahibinin onayı: "kalksın ve
     sadeleşsin"). Yeni halka arzda (sahte ANT) kartın tek ölçüsü hacimdi ve
     yukarıdaki kural onu 30 puntoluk kahraman yapıyordu: 1440'ta 240
     piksellik kartın ortasında tek "152 Mn", telefonda 148 piksel. Tek ölçü
     sonuç değil, eksik verinin belirtisi; artık sakin tek satır (etiket ·
     değer · künye), kart başlık + bir satıra iniyor. Izgara bu durumda
     ince kartları yan yana dizer (stock.module.css → "SEYREK VE BOŞ"). */
  /* Ölçünün adı sözlük penceresini açar; yalnız sözlükte karşılığı olan. */
  const terms: Record<string, string> = {
    [t.stock.peRatio]: "fk",
    [t.stock.forwardPe]: "fk",
    [t.valuation.priceToBook]: "pd-dd",
    [t.stock.eps]: "hisse-basi-kar",
    [t.stock.dividend]: "temettu-verimi",
    [t.stock.beta]: "beta",
    [t.stock.netMargin]: "net-kar-marji",
    [t.stock.debtToEquity]: "borc-ozsermaye-orani",
  };
  const termLink = (label: string) =>
    terms[label] ? (
      <Link href={`/sozluk/${terms[label]}`} prefetch={false} data-peek={terms[label]} className={cn("tap-44", mx.term)}>
        {label}
      </Link>
    ) : (
      label
    );
  const heroes = peerHeroes.length === 0 && cells.length <= 4 && cells.length >= 2 ? cells.filter((c) => c.value !== NO_VALUE) : peerHeroes;
  const rest = cells.filter((c) => !heroes.includes(c));
  return (
    /* LİSTE KUTUYU DOLDURUYOR. Izgara satırının boyunu orta sütun kuruyor
       ve bu kartın içeriği 156 piksel erken bitiyordu: son satırın altında
       kartın üçte biri kadar boş yer kalıyor, kart yarım kalmış gibi
       duruyordu. Satırlar artan yeri PAYLAŞIYOR (`flex-1`) — sekiz satıra
       yirmişer piksel, yani liste seyreliyor ama hiçbir yerde delik yok.
       Dar ekranda ızgara tek sütuna düşüyor, gerilme olmuyor ve satırlar
       kendi doğal boylarında kalıyor. */
    <TermPeekArea
      className={styles.metricsBody}
      labels={{ title: t.glossary.definition, close: t.glossary.close, error: t.glossary.peekError, openFull: t.glossary.openFull }}
    >
      {/* YERLEŞİM İMİ: seyrek ölçüde (≤ 4) değerleme ızgarası kolonlarını
          çözüyor (stock.module.css → "SEYREK ÖLÇÜDE KATILIM SOLA GEÇER",
          `:has(.metricsList[data-count])`). Liste artık iki kademeli ve o
          sınıfın hücre kurallarını taşımıyor; ızgaranın sorduğu tek şey ölçü
          sayısı, o da bu boş imde. */}
      <span hidden className={styles.metricsList} data-count={cells.length} />
      {heroes.length > 0 && (
        <div className={mx.heroWrap}>
        <ul className={mx.heroes} data-n={heroes.length} data-motion-stagger>
          {heroes.map(({ label, value, cell, spread, gauge }) => (
            <li key={label} className={mx.hero} title={!spread && gauge?.aria ? gauge.aria : undefined}>
              <span className={mx.heroLabel}>{termLink(label)}</span>
              <span className={cn("numeral", mx.heroValue)}>{value}</span>
              {spread && cell ? (
                <PeerStripFor label={label} value={value} spread={spread} format={cell.format} locale={locale} t={t} />
              ) : gauge?.caption ? (
                <span className={mx.heroNote}>{gauge.caption}</span>
              ) : null}
            </li>
          ))}
        </ul>
        </div>
      )}
      {rest.length > 0 && (
        <div className={mx.rowWrap}>
        {/* TELEFONDA İLK İKİSİ (1 Ocak 2027): öne çıkan üç ölçü kartın cevabı;
            kalan altı satır ~330 pikseldi. 640 ve üstünde hepsi açık. */}
        <FoldToggle
          id={`olcu-${symbol}`}
          phone
          hiddenCount={heroes.length > 0 && rest.length > ROWS_FOLD + 1 ? rest.length - ROWS_FOLD : 0}
          more={t.stockDepth.metricsMore.replace("{n}", String(rest.length - ROWS_FOLD))}
          less={t.common.less}
        >
        <dl className={mx.rows} data-motion-stagger>
          {rest.map(({ label, value, gauge }, i) => (
            <div key={label} className={mx.row} data-fold={heroes.length > 0 && rest.length > ROWS_FOLD + 1 && i >= ROWS_FOLD ? "" : undefined} title={gauge?.aria || undefined}>
              <dt>{termLink(label)}</dt>
              <dd className={cn("numeral", mx.rowValue, value === NO_VALUE && mx.rowEmpty)}>{value}</dd>
              {gauge?.caption ? <dd className={mx.rowNote}>{gauge.caption}</dd> : null}
            </div>
          ))}
        </dl>
        </FoldToggle>
        </div>
      )}
      {/* Kulvarın okunuşu KATLAMADA (Analist eğilimi panelinin "Nasıl
          Okunur"u ile aynı kalıp). Açık paragraf 1440'ta kartı 70 piksel
          uzatıyor ve aynı ızgara satırındaki Hareketli Ortalamalar'ın
          altında boşluk açıyordu (ölçüldü, 25 Ekim). */}
      {/* KALKTI (19 Aralık 2026, mobil turu 3; ORTAK kural: "Nasıl Okunur"
          kutusu yok). Kulvar kendi etiketleriyle okunuyor ("Medyan %20,3",
          "Sektörün %95'inden Düşük"); yöntem notu ekran okuyucu adında
          (`peerAria`). */}
      {/* Para birimi başlıktaki dolar fiyatından farklıysa sebebi yazılır —
          yoksa okuyucu iki sayıyı yan yana koyup birini yanlış sanıyor. */}
      {m.conversion && m.conversion.from !== "USD" && m.conversion.date && (
        <p className="mt-2 border-t border-line-soft pt-2.5 text-small text-muted">
          {t.stock.convertedEpsNote
            .replaceAll("{code}", m.conversion.from)
            .replace("{date}", formatEtDateCompact(m.conversion.date, locale))
            .replace("{rate}", formatPrice(1 / m.conversion.rate, locale))}
          {m.conversion.perUnit !== 1 &&
            ` ${t.stock.convertedEpsUnit.replace("{n}", new Intl.NumberFormat(locale === "en" ? "en-US" : "tr-TR").format(m.conversion.perUnit))}`}
        </p>
      )}
      {homeCurrency && (
        <p className="mt-2 border-t border-line-soft pt-2.5 text-small text-muted">
          {t.stock.homeCurrencyNote.replace("{code}", currency!)}
        </p>
      )}
      {/* Sessizce "—" basmak da yanlış olurdu: okuyucu veriyi bizim
          alamadığımızı sanır, oysa sağlayıcı BAŞKA bir menkul kıymetin
          rakamlarını gönderiyor ve biz onları bilerek yazmıyoruz. */}
      {spinOff && (
        <p className="mt-2 border-t border-line-soft pt-2.5 text-small text-muted">
          {t.stock.spinOffNote.replace("{date}", formatEtDateMedium(spinOff.exDate, locale)).replace("{symbol}", spinOff.newSymbol)}
        </p>
      )}
      {!olculerTutarli && (
        <p className="mt-2 border-t border-line-soft pt-2.5 text-small text-muted">
          {t.stock.metricsMismatch}
        </p>
      )}
    </TermPeekArea>
  );
}

function PeerStripFor({
  label,
  value,
  spread,
  format,
  locale,
  t,
}: {
  label: string;
  value: string;
  spread: NonNullable<ReturnType<typeof peerSpread>>;
  format: (v: number) => string;
  locale: Locale;
  t: Dictionary;
}) {
  const v = t.stockVisuals;
  /* Yüzdelik yarıdan büyükse "yüksek", değilse "düşük" ve tümleyeni:
     "%30'undan yüksek" yerine "%70'inden düşük" — okuyucu büyük sayıyı
     okuyor. Tam sayıya yuvarlanıyor; eşit yarı "yüksek" tarafında. */
  const above = spread.below >= 50;
  const p = Math.round(above ? spread.below : 100 - spread.below);
  const position = (above ? v.peerAbove : v.peerBelow)
    .replace("{p}", String(p))
    .replace("{ek}", locale === "tr" ? trAblative(p) : "");
  const median = format(spread.median);
  return (
    <PeerStrip
      spread={spread}
      position={position}
      medianTag={v.medianTag.replace("{v}", median)}
      aria={v.peerAria
        .replace("{metric}", label)
        .replace("{v}", value)
        .replace("{m}", median)
        .replace("{n}", String(spread.peers))
        .replace("{pos}", position.toLocaleLowerCase(locale === "tr" ? "tr-TR" : "en-US"))}
    />
  );
}
