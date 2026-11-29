import { EmptyValue, Panel, PanelHeader } from "@/components/ui/primitives";
import page from "../stock.module.css";
import depth from "./depth.module.css";
import { getEarningsForSymbol, type AnalysisIndexRow } from "@/lib/data";
import { fiscalLabel, fiscalOf } from "@/lib/fiscal";
import { EpsTrack } from "@/components/stock/EpsTrack";
import { analysisForQuarter, reconcileEps } from "@/lib/earnings-consensus";
import { buildPastQuarters, epsSurprise, formatEpsSurprise, type EpsSurprise, type PastQuarter } from "@/components/stock/past-quarters";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getEarningsSurprises } from "@/lib/providers/finnhub";
import { todayEt } from "@/lib/market-hours";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { cn, directionWash, formatMoneyCompact, formatEtDateMedium, formatPrice } from "@/lib/utils";
import { type EarningsItem, symbolEarnings, paraSecenegi, paraKoduOf } from "./shared";

/**
 * Geçmiş bilançolar — dönem başına sapma, sonra onu üreten EPS beklentisi
 * ve gerçekleşeni;
 * gelir verisi varsa ikinci satırda okunur. Açıklanmamış (gelecek) kayıtlar
 * bu listede yer almaz, onlar Yaklaşan Bilanço kartındadır.
 */
export async function PastEarnings({
  symbol,
  locale,
  t,
  analyses,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
  analyses: AnalysisIndexRow[];
}) {
  const today = todayEt();
  /* Bu tablo bir dönem koşulsuz dolar basıyordu — gerekçe `paraSecenegi`de. */
  const paraOpt = await paraSecenegi(symbol);

  /* TAKVİM İKİ KAYNAKTAN. Yerel tablo geçmiş tarafında sembol başına TEK
     satır tutuyor (ölçüldü, UpcomingEarnings künyesi) ve sağlayıcının sembol
     takvimine yalnızca yerel tablo BOŞKEN gidiliyordu: NVDA'da dört çeyreğin
     üçü rapor tarihsiz kalıyordu. İki liste birleşiyor, aynı gün tek satır
     (yerel önce: gelir alanları orada). Sağlayıcı çağrısı yeni bir tur
     açmıyor — Yaklaşan Bilanço kartı aynı ucu aynı parametrelerle çağırıyor
     ve `finnhubFetch` altı saat önbellekliyor. */
  const [yerel, saglayici, surprises] = await Promise.all([
    getEarningsForSymbol(symbol, 12),
    symbolEarnings(symbol),
    /* Kanonik EPS kaynağı earnings surprises'tır: çeyrek başına TEK kayıt
       ve rapor günündeki nihai beklentiyi taşır. Takvim beslemesi aynı
       çeyrek için revizyon kopyaları düşürebiliyor (AAPL'da iki farklı
       beklenti görüldü) — bu yüzden takvim yalnızca gelir/rapor-tarihi
       zenginleştirmesi yapar. */
    getEarningsSurprises(symbol),
  ]);
  const byDate = new Map<string, EarningsItem>();
  for (const row of [...yerel, ...saglayici]) {
    if (row.reportDate > today && row.epsActual === null) continue;
    const held = byDate.get(row.reportDate);
    if (!held || (row.epsActual !== null && held.epsActual === null)) byDate.set(row.reportDate, row);
  }
  const calRows = [...byDate.values()];

  let rows: PastQuarter[];
  if (surprises.ok) {
    /* BEKLENTİNİN TEK KAYNAĞI (28 Kasım, Tur 4; gerekçe
       `lib/earnings-consensus.ts`): analizi yayımlanmış çeyrekte EPS çifti
       analiz kaydından, bilanço sayfasının defteriyle aynı. Yoksa Dell 3Ç
       burada +%40,1 (sağlayıcı), bilanço sayfasında %44,1 yazıyordu. */
    rows = buildPastQuarters(surprises.data, calRows, analyses, locale, today).map((quarter) => {
      const pair = reconcileEps(quarter, analysisForQuarter(analyses, quarter));
      return { ...quarter, epsActual: pair.epsActual, epsEstimate: pair.epsEstimate };
    });
  } else {
    // Surprises yoksa takvimden devam: satır zaten açıklama gününe bağlı.
    rows = calRows
      .filter((row) => row.reportDate <= today)
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
      .map((row) => {
        const fiscal = fiscalOf(row);
        return {
          key: row.reportDate,
          fiscal,
          label: fiscal ? fiscalLabel(fiscal, locale) : null,
          shortLabel: null,
          quarterEnd: null,
          reportDate: row.reportDate,
          epsEstimate: row.epsEstimate,
          epsActual: row.epsActual,
          revenueEstimate: row.revenueEstimate,
          revenueActual: row.revenueActual,
        };
      });
  }

  /* VERİ YOKSA PANEL DE YOK (14 Kasım 2026, görsel tur). Panel ve başlığı
     sayfadaydı, gövde buradan geliyordu: bilanço geçmişi olmayan şirkette
     (yeni halka arz, küçük şirket) tam genişlikte bir kutu + ortada "Veri
     Yok" kalıyordu (1320×159 piksel, sahte veriyle ölçüldü). Kabuk artık
     bu bileşenin içinde; satır yoksa hiçbir şey basılmaz. Sayfadaki yedek
     aynı kabuğu çiziyor (akış gelince kayma yok). */
  if (rows.length === 0) return null;
  const shown = rows.slice(0, 8);

  /* Ay satırı çeyreğin bittiği ayı söyler; mali yıl etiketi (NVDA'nın
     FY2027'si) tek başına takvimde nereye düştüğünü söylemiyor. İkisi
     birlikte: ad üstteki analiz paneliyle aynı, ay altında sessiz. */
  const periodLabel = new Intl.DateTimeFormat(
    locale === "tr" ? "tr-TR" : "en-US",
    { month: "short", year: "numeric", timeZone: "UTC" },
  );

  /* GELİR SÜTUNLARI YA İKİ SATIRDA DEĞER VARSA YA DA BİR SATIR TAMSA.
     Tek dolu hücre için iki sütun tablonun üçte birini (1440'ta 449 / 1318
     piksel) tireye harcıyordu. Ama beklentisi ve gerçekleşeni birlikte
     bilinen tek bir çeyrek kendi başına bir karşılaştırma: SNDK'nın analizi
     yayımlanmış çeyreği tam da bu (beklenti takvimden, gerçekleşen analiz
     kaydından). */
  const hasRevenue =
    shown.filter((row) => row.revenueActual !== null || row.revenueEstimate !== null).length >= 2 ||
    shown.some((row) => row.revenueActual !== null && row.revenueEstimate !== null);
  /* SÜTUN ANCAK ÇOĞU SATIRI DOLUYSA AÇILIR (14 Kasım 2026, görsel tur).
     Canlı NVDA'da dört çeyreğin ikisinde rapor tarihi ve gelir yoktu (eski
     çeyrekler takvimde tutulmuyor): "Rapor Tarihi" ve "Gelir · Gerçekleşen"
     sütunlarının yarısı tireydi, satırlar iki satırlık gelir hücresi
     yüzünden 58–76 piksel tutuyordu (1440, ölçüldü: tablo 291 piksel,
     sekiz tire). Kural: sütun, satırların en az dörtte üçü doluysa kendi
     yerinde; değilse değer dönemin ALTINA sessiz satır olarak iner
     (telefon düzeninin her genişliğe yayılması) ve boş satırda hiçbir şey
     basılmaz. Üstteki sütun grafiği aynı çeyreklerin EPS'ini zaten çiziyor;
     tablo onun sayısal dökümü, tire duvarı değil. */
  const mostly = (count: number) => count >= Math.ceil(shown.length * 0.75);
  const dateColumn = mostly(shown.filter((row) => row.reportDate).length);
  const revenueColumn = hasRevenue && mostly(shown.filter((row) => row.revenueActual !== null).length);
  /* BEKLENTİ SÜTUNU EN AZ İKİ DEĞERLE (10 Kasım 2026). Yukarıdaki kural iki
     gelir sütununu BİRLİKTE açıyor; NVDA'da gelir beklentisi dört çeyreğin
     yalnız birinde vardı ve "Gelir · Beklenti" sütunu üç tire, bir sayı
     basıyordu (canlı, 1440). Sütun artık kendi sayısına bakıyor: iki
     değerden azsa açılmıyor, eldeki tek beklenti gerçekleşenin ALTINDA
     küçük bir satır olarak duruyor ("Beklenti 94,0 Mr $") — karşılaştırma
     kaybolmuyor, tablo bir sütun daralıyor. */
  const revenueEstimateColumn = revenueColumn && shown.filter((row) => row.revenueEstimate !== null).length >= 2;
  /* TİRE SESSİZ (aynı tur). Eksik değer hücresi gövde metninin tonunda bir
     tire basıyordu ve dolu hücreyle aynı ağırlıkta okunuyordu; artık kıl
     çizgi tonunda — "veri yok" bir değer değil, bir yokluk. Ekran okuyucu
     adı aynı.
     10 Kasım: kıl çizgi tonu (%17 saydam) tireyi neredeyse görünmez
     kılıyordu, boş hücre "yüklenmedi" gibi okunuyordu; sitenin boş değer
     imi `text-muted`, hücrenin puntosunda. */
  const quiet = "text-muted";

  return (
    <Panel className={page.earningsPanel}>
      <PanelHeader title={t.stock.pastEarnings} />
      <EpsTrack rows={shown} locale={locale} currency={paraOpt} t={t} />
      {/* TABLO KATLAMADA (29 Kasım 2026, Görsel Tur 7; sahibinin sözü:
          "tekrarları da azaltalım"). Üstteki sütun grafiği her çeyreğin
          gerçekleşen EPS'ini, beklentisini ve sapmasını zaten yazıyor; tablo
          aynı üç sayıyı aynı çeyrekler için bir kez daha basıyordu (canlı
          AAPL 1440: dört satır × üç sayı, grafiğin hemen altında ~300
          piksel). Tablo kalkmadı: rapor günü ve gelir yalnız orada, ekran
          okuyucunun asıl kaynağı da o. Analist eğilimi panelinin "Sayılarla
          Tablo" katlamasıyla aynı kalıp ve aynı ad. */}
      <details className={cn(depth.how, page.earningsFold)}>
        <summary className="px-4 sm:px-5">{t.stockVisuals.tableShow}</summary>
      {/* 10 Kasım 2026: tablo artık hiçbir kırılımda kaymıyor (aşağıdaki
          yorum); kap yalnız uç savunması olarak duruyor. Eski not:
          Tablo dar ekranda kendi kabında kayar — sayfa yana kaymaz.
          KAP KLAVYEYLE ODAKLANABİLİR: 560px'lik tablo 352px'lik kapta kayıyor
          ve `tabindex` olmadan sağdaki sütunlara fare olmadan ulaşılamıyordu
          (WCAG 2.1.1). */}
      <ScrollEdges
        className="scroll-x focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--line-focus)"
        tabIndex={0}
        role="region"
        aria-label={t.stock.pastEarnings}
      >
        {/* DAR EKRANDA KAYDIRMASIZ. `min-w-[560px]` koşulsuzdu: 390 pikselde
            kaba 352 piksel kalıyor ve tablonun 208 pikseli (%37) görüş
            alanının dışında duruyordu — üstelik dışarıda kalan sütun
            tablonun TEK CEVABI olan sayıydı, yani şirketin gerçekten ne
            açıkladığı. Gelir sütunları zaten dar ekranda gizleniyordu ve
            üstündeki yorum "tablo kaydırmadan sığar" diyordu; taban genişlik
            o iddiayı boşa çıkarıyordu. */}
        {/* TELEFONDA ÜÇ SÜTUN, HİÇBİR KIRILIMDA KAYDIRMA YOK (10 Kasım
            2026, sahibinin sözü: "listeleri kaydırmadan kullanalım, kompakt
            olsun, yeterli bilgi gözüksün; tablolar sağa sola kaymasın").
            `sm:min-w-[560px]` kalktı (640'ta kap 590, tablo zaten sığıyor)
            ve 360 pikselde dört sütun 322 piksellik kaba 331 piksel
            basıyordu (ölçüldü). Telefonda (< 640) EPS beklentisi kendi
            sütununu bırakıp gerçekleşenin ALTINA küçük satır olarak iniyor,
            gerçekleşen gelir dönemin altına; satır üç bakışta okunuyor:
            çeyrek · sapma · gerçekleşen. 640+ tablo eskisi gibi. */}
        <table className="w-full min-w-0 text-sm">
        <thead>
          <tr className="border-b border-line-soft text-left text-nano text-muted">
            <th className="px-4 py-2.5 font-medium sm:px-5">
              {t.earnings.period}
            </th>
            {/* Tablo tam genişlikte olduğu için rapor tarihi kendi kolonunda
                durur; dar ekranda dönem hücresinin altına iner. */}
            {dateColumn && (
              <th className="hidden px-3 py-2.5 font-medium md:table-cell">
                {t.earnings.reportDate}
              </th>
            )}
            {/* SAPMA EPS SÜTUNLARININ ÖNÜNDE. Tablo bir aritmetik defteri
                değil, bir karne: okuyucunun aradığı cevap "tutturdu mu",
                girdi sayıları değil. Sapma en sağdayken göz her satırda dört
                sayı geçip sonuca varıyordu; artık dönemin hemen yanında
                duruyor ve isteyen sağdaki iki sütunda nasıl hesaplandığını
                görüyor. Dar ekranda rapor tarihi sütunu gizli, yani sıra
                doğrudan Dönem → Sapma oluyor. */}
            {/* SAYI SÜTUNLARI ORTALI, SAĞA DAYALI DEĞİL. Tablo hisse
                sayfasının tam genişliğinde (1400 piksele kadar) ve beş
                sütunlu: sağa dayandığında her sayı kendi sütununun uzak
                kenarına yapışıyor, sütunlar arasında avuç içi kadar boşluk
                kalıyor ve göz dönem ile değer arasında uzun bir yol
                yürüyordu. Hane hizası burada bedeli küçük bir ödün: en fazla
                sekiz satır var ve değerler aynı büyüklük sınıfında. */}
            <th className="px-2 py-2.5 text-center font-medium sm:px-3">
              {t.earnings.surprise}
            </th>
            <th className="hidden px-2 py-2.5 text-center font-medium sm:table-cell sm:px-3">
              EPS · {t.calendar.forecast}
            </th>
            <th className="px-2 py-2.5 text-center font-medium sm:px-3">
              EPS · {t.calendar.actual}
            </th>
            {revenueColumn && (
              <>
                {/* Gelir beklentisi EPS kadar önemli: piyasa çoğu zaman kârı
                    tutturup geliri ıskalayan şirketi de satar. Beklenen ve
                    gerçekleşen ayrı kolonlarda durur ki karşılaştırılabilsin.
                    Dar ekranda ikisi de gizlenir — tablo kaydırmadan sığar. */}
                {revenueEstimateColumn && (
                  <th className="hidden px-2 py-2.5 text-center font-medium sm:px-3 lg:table-cell">
                    {t.earnings.revenueShort} · {t.calendar.forecast}
                  </th>
                )}
                <th className="hidden px-4 py-2.5 text-center font-medium sm:table-cell sm:px-5">
                  {t.earnings.revenueShort} · {t.calendar.actual}
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {shown.map((row) => {
            const surprise = epsSurprise(row.epsEstimate, row.epsActual);
            return (
              <tr key={row.key}>
                <td className="px-4 py-2.5 sm:px-5">
                  <span className="numeral block whitespace-nowrap text-sm font-semibold text-strong">
                    {row.label ?? <EmptyValue label={t.common.noData} />}
                  </span>
                  {row.quarterEnd && (dateColumn || !row.reportDate) && (
                    <span className="numeral hidden text-tiny text-muted md:block">
                      {periodLabel.format(new Date(`${row.quarterEnd}T12:00:00Z`))}
                    </span>
                  )}
                  {/* Rapor günü bilinmiyorsa dar ekranda alt satır HİÇ yok:
                      eskiden yerine dönem sonu basılıyordu. */}
                  {/* Alt satır TEK satır (14 Kasım 2026): tarih ve gelir yan
                      yana, noktayla; alt alta iki künye satırı 76 piksel
                      tutuyordu (1440). Telefonda dar hücrede kendiliğinden
                      kırılır. */}
                  <span className="flex flex-wrap gap-x-1.5 text-tiny text-muted">
                  {row.reportDate && (
                    <span className={cn("numeral whitespace-nowrap", dateColumn && "md:hidden")}>
                      {formatEtDateMedium(row.reportDate, locale)}
                    </span>
                  )}
                  {/* Telefonda gelir sütunu yok; gerçekleşen gelir burada. */}
                  {hasRevenue && row.revenueActual !== null && (
                    <span className={cn("numeral whitespace-nowrap", revenueColumn && "sm:hidden")}>
                      {row.reportDate && <span aria-hidden className={cn(dateColumn && "md:hidden")}>· </span>}
                      {t.earnings.revenueShort} {formatMoneyCompact(row.revenueActual, locale, paraKoduOf(paraOpt))}
                    </span>
                  )}
                  </span>
                </td>
                {dateColumn && (
                  <td className="numeral hidden px-3 py-2.5 text-sm text-body md:table-cell">
                    {row.reportDate ? (
                      formatEtDateMedium(row.reportDate, locale)
                    ) : (
                      <EmptyValue label={t.common.noData} className={quiet} />
                    )}
                  </td>
                )}
                <td className="px-2 py-2.5 text-center sm:px-3">
                  {surprise ? (
                    <SurprisePill
                      surprise={surprise}
                      locale={locale}
                      currency={paraOpt}
                      title={`EPS · ${t.calendar.forecast} ${formatPrice(row.epsEstimate, locale, { currency: paraOpt })} · ${t.calendar.actual} ${formatPrice(row.epsActual, locale, { currency: paraOpt })}`}
                    />
                  ) : (
                    <EmptyValue label={t.common.noData} className="text-xs text-muted" />
                  )}
                </td>
                <td className="numeral hidden px-2 py-2.5 text-center text-muted sm:table-cell sm:px-3">
                  {row.epsEstimate !== null
                    ? formatPrice(row.epsEstimate, locale, {
                        currency: paraOpt,
                      })
                    : <EmptyValue label={t.common.noData} className={quiet} />}
                </td>
                <td className="numeral px-2 py-2.5 text-center font-semibold text-strong sm:px-3">
                  {row.epsActual !== null
                    ? formatPrice(row.epsActual, locale, { currency: paraOpt })
                    : <EmptyValue label={t.common.noData} className={cn(quiet, "font-normal")} />}
                  {row.epsEstimate !== null && (
                    <span className="block whitespace-nowrap text-tiny font-normal text-muted sm:hidden">
                      {t.calendar.forecast} {formatPrice(row.epsEstimate, locale, { currency: paraOpt })}
                    </span>
                  )}
                </td>
                {revenueColumn && (
                  <>
                    {revenueEstimateColumn && (
                      <td className="numeral hidden px-2 py-2.5 text-center text-muted sm:px-3 lg:table-cell">
                        {row.revenueEstimate !== null
                          ? formatMoneyCompact(
                              row.revenueEstimate,
                              locale,
                              paraKoduOf(paraOpt),
                            )
                          : <EmptyValue label={t.common.noData} className={quiet} />}
                      </td>
                    )}
                    <td className="numeral hidden px-4 py-2.5 text-center text-body sm:table-cell sm:px-5">
                      {row.revenueActual !== null ? (
                        <span className="font-semibold text-strong">
                          {formatMoneyCompact(
                            row.revenueActual,
                            locale,
                            paraKoduOf(paraOpt),
                          )}
                        </span>
                      ) : (
                        <EmptyValue label={t.common.noData} className={quiet} />
                      )}
                      {!revenueEstimateColumn && row.revenueEstimate !== null && (
                        <span className="mt-0.5 hidden text-tiny text-muted lg:block">
                          {t.calendar.forecast} {formatMoneyCompact(row.revenueEstimate, locale, paraKoduOf(paraOpt))}
                        </span>
                      )}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
        </table>
      </ScrollEdges>
      </details>

      {/* AÇIKLAMA PARAGRAFI KÜNYEYE İNDİ. EPS'in ne olduğunu anlatan beş-
          sekiz satırlık paragraf (390'da ~190 piksel) her hisse sayfasında
          birebir tekrar ediyordu; kısaltmanın karşılığı tek satırda yetiyor,
          ayrıntısı sayfanın sonundaki rehber bağlantısında. */}
      <p className="border-t border-line-soft px-4 py-2.5 text-tiny text-muted sm:px-5">
        {t.earnings.epsFull}
      </p>
    </Panel>
  );
}

/**
 * Sapma hapı — `ChangePill` ile aynı yıkama ve ok, ama metin
 * `formatEpsSurprise`ten: yüzde tek ondalık ya da dolar farkı (gerekçe
 * components/stock/past-quarters.ts). `title` iki EPS'i birlikte yazıyor.
 */
function SurprisePill({
  surprise,
  locale,
  currency,
  title,
}: {
  surprise: EpsSurprise;
  locale: Locale;
  currency: string | true;
  title: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "numeral inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-tiny font-semibold",
        directionWash(surprise.direction),
      )}
    >
      {surprise.direction !== "flat" && (
        <span aria-hidden className="text-[max(0.85em,12px)] leading-none">
          {surprise.direction === "up" ? "▲" : "▼"}
        </span>
      )}
      {formatEpsSurprise(surprise, locale, currency)}
    </span>
  );
}
