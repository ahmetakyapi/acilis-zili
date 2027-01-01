import { dbBlock } from "@/lib/db-monitor";
import { PageShare } from "@/components/article/PageShare";
import { GuideHint } from "@/components/article/GuideHint";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import directory from "@/components/motion/DirectoryExperience.module.css";
import styles from "@/components/technical/TechnicalDirectory.module.css";
import sections from "@/components/technical/TechnicalSections.module.css";
import { PlanAtlas } from "@/components/technical/PlanAtlas";
import { PlanStatusList, type PlanStatusItem } from "@/components/technical/PlanStatusList";
import { TechnicalBoard } from "@/components/technical/TechnicalBoard";
import { TechnicalCard } from "@/components/technical/TechnicalCard";
import { STANCE_GUIDE_SLUG, StanceGuide } from "@/components/technical/StanceGuide";
import { datedPrice, feedNotice } from "@/components/stock/quote-session";
import { DataStamp, EmptyState, Panel } from "@/components/ui/primitives";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { VerdictFilter } from "@/components/ui/VerdictFilter";
import { verdictCounts, verdictFilterLabels, verdictOf } from "@/lib/analysis";
import { getHolidays, getStatus, getSymbolNames } from "@/lib/data";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/page-meta";
import { getDisplayQuotes } from "@/lib/providers";
import { sessionPrice } from "@/lib/market-cap";
import { displayZone, formatInZone } from "@/lib/session-clock";
import {
  TECHNICAL_SYMBOLS,
  editionClock,
  editionTime,
  livePriceLabel,
  newestEdition,
  nextEdition,
  pendingSymbols,
  slotInstant,
} from "@/lib/technical";
import { getPublishedSymbols, getTechnicalBoard } from "@/lib/technical-data";
import { atlasSummary } from "@/lib/technical-visuals";
import { planFacts, sortByStatus } from "@/lib/technical-plan-status";
import { formatEtDateCompact, plural } from "@/lib/utils";


export const generateMetadata = pageMetadata({
  path: "/teknik-analiz",
  tr: {
    title: "ABD Hisseleri Teknik Analizi: Destek ve Direnç",
    description:
      "Takip edilen hisselerin günlük teknik görünümü: ortalamalar, destek ve direnç, alım bölgesi ve stop.",
  },
  en: {
    title: "US Stocks: Technical Analysis and Levels",
    description:
      "Daily technical outlook for the stocks we follow: moving averages, support and resistance, entry zone and stop.",
  },
});

/**
 * Teknik analiz — takip listesindeki hisselerin günlük görünümü.
 *
 * Kart başına tek hisse, sıra `TECHNICAL_SYMBOLS`in sırası: okuyucu her
 * gün aynı hisseyi aynı yerde bulsun. Görüşe göre sıralamak (önce AL'lar)
 * kartları her yayında yer değiştirirdi.
 *
 * Veri iki kaynaktan ve ikisi ayrı yazılıyor: görüş ve seviyeler kayıttan
 * (rutinin yazdığı), fiyat canlı kotasyondan. Kotasyon düşerse kart
 * fotoğraftaki fiyatı gösterir; kayıt yoksa sayfa boş durumu gösterir.
 */
export default async function TechnicalPage() {
  const { locale, t } = await getI18n();
  const status = await getStatus();
  const symbols = [...TECHNICAL_SYMBOLS];

  const [board, quotes, meta, publishedSymbols] = await Promise.all([
    getTechnicalBoard(),
    getDisplayQuotes(symbols, status),
    getSymbolNames(symbols),
    getPublishedSymbols(),
  ]);
  const notice = feedNotice(status, locale, t);
  /* Pano, kartlar ve özet aynı kotasyonu kabul eder. Tarih veya
     sembol uyuşmuyorsa yalnız yayımlanan analiz fotoğrafı kalır. */
  const quoteMap = quotes.ok
    ? Object.fromEntries(Object.entries(quotes.data)
        .filter(([symbol, quote]) => quote?.symbol === symbol && sessionPrice(quote, status, quotes.stale) !== null)
        .map(([symbol, quote]) => [
          symbol, status.overnightOpen ? { ...quote, changePct: null, change: null, prevClose: null } : quote,
        ] as const))
    : {};
  /* "Şu An" mı "Son Fiyat" mı — kural `livePriceLabel` üzerinde ve kartla
     dağılım balonu AYNI fonksiyonu soruyor. Kotasyonu olmayan kart
     fotoğraftaki fiyata ve "Analiz Anında" etiketine düşüyor (kartın içinde). */
  const labelFor = (symbol: string) => {
    const quote = quoteMap[symbol];
    const label = livePriceLabel(quote, quotes, status, t) ?? t.market.lastPrice;
    return quote ? datedPrice(quote, status, locale, label) : label;
  };
  /* FİYAT KÜNYESİ BİR KEZ (29 Kasım 2026, Görsel Tur 9; sahibinin sözü:
     "her ekran mobilde çok iyi durmalı… kolay okunabilir"). "15 Dakika
     Gecikmeli" 14 kartın 14'ünde fiyatın üstünde aynıydı (390, sahte veri);
     kural `arayuz.md` → "Yoğunluk ve tekrar": hepsi aynıysa başlık satırına
     bir kez. Kotasyonu olan BÜTÜN kartların etiketi aynıysa kart etiketsiz
     basılır, etiket pano künyesine çıkar; kotasyonu düşen kart kendi
     "Analiz Anında" etiketini yine taşır (kartın içinde). */
  const quotedLabels = new Set(board.filter(({ row }) => quoteMap[row.symbol]).map(({ row }) => labelFor(row.symbol)));
  const sharedLabel = quotedLabels.size === 1 ? [...quotedLabels][0] : null;
  /* TELEFONDA KATLAMA (29 Kasım 2026, Görsel Tur 9): kart başına ~330
     piksel, 14 kart 390'da ~4.600 piksellik bir sütundu ve plan haritası,
     görüş rehberi onun altında kayboluyordu. "Tümü" süzgecinde ilk dört kart
     açık (6 → 4, 1 Ocak 2027: hepsi zaten durum listesinde), kalanı yerinde açılan anahtarın arkasında (`FoldToggle phone`);
     AL/TUT/SAT süzgecinde katlama susar, seçilen görüşün bütün kartları
     görünür (CSS, `TechnicalDirectory.module.css` → "Kart katlaması").
     ≥ 640'ta liste yerinde. */
  const PHONE_CARDS = 4;
  const holidays = await getHolidays();
  const latest = newestEdition(board);
  /* TAKİP EDİLİP PANODA OLMAYANLAR — AMA İKİ AYRI SEBEPLE. Gerekçesi
     `pendingSymbols` üzerinde: listeye yeni giren sembol ilk yayına kadar
     ekrandan tümüyle kayboluyordu.

     İKİ HÂL BİRBİRİNE KARIŞIYORDU. `pendingSymbols`e PANO veriliyordu ve
     pano beş günden taze yayını taşıyor; yayını aksayan bir sembol panodan
     düşünce "takip listesine yeni eklendi, ilk yayından sonra kartı
     görünecek" künyesiyle basılıyordu. Onlarca kez yayımlanmış bir hisse
     için bu cümle yanlış. Soru artık doğru yere soruluyor: "daha önce
     yayımlandı mı" veritabanına, "panoda mı" panoya. */
  const published = new Set(publishedSymbols);
  for (const { row } of board) published.add(row.symbol);
  const pending = pendingSymbols([...published]);
  const onBoard = new Set(board.map(({ row }) => row.symbol));
  const lapsed = TECHNICAL_SYMBOLS.filter(
    (symbol) => published.has(symbol) && !onBoard.has(symbol),
  );

  const counts = verdictCounts(board.map(({ row }) => verdictOf(row.stance)));

  /* PANO KÜNYESİ: FİYAT PLANA GÖRE NEREDE (23 Eylül). Plan panosunda
     okuyucunun ilk sorusu "hangisi şimdi alınabilir" ve cevabı on beş
     rozetin tek tek okunmasıydı (ölçüldü, 22 Eylül: bölgede 0, bölgeye
     %1'den yakın 5, hepsi bölgenin üstünde). Sıralama seçenek değil —
     kartların sırası bilinçli olarak sabit (yukarıdaki kayıt). Sayı
     KARTIN ROZETİYLE AYNI KAYNAKTAN: aynı fiyat (canlı, yoksa fotoğraf),
     aynı `planPosition`, "yakın" da rozetin YAZDIĞI yuvarlanmış yüzdeyle
     karar veriyor — rozet "%1,0" derken künye onu "%1'den yakın" saymasın. */
  /* 25 Ekim: hesap `atlasSummary`e taşındı (lib/technical-visuals.ts) —
     araç çubuğunun üç sayısı ile plan atlasının cümlesi artık AYNI
     fonksiyondan, aynı fiyatla; ikisi ayrı döngülerde yaşasaydı bir gün
     aynı ekranda iki farklı "yakın" sayısı dururdu.
     19 Aralık 2026 (birleştirme incelemesi): atlas cümlesi de açılış
     listesi ve kartlarla AYNI durumdan sayılır — her satırın
     `planFacts(...).kind`ı bir kez hesaplanıp hem listeye hem özete gider.
     Önceki `planBucket` kendi önceliğini kuruyordu; aynı hisse listede
     "Stopa Yakın", cümlede hem "bölgeye yakın" hem "stopa yakın" sayılıyordu. */
  const planFactsList = board.map(({ row }) =>
    planFacts(verdictOf(row.stance), quoteMap[row.symbol]?.price ?? row.snapshot.price, row));
  const planKinds = planFactsList.map((facts) => facts.kind);
  const summary = atlasSummary(planKinds);
  /* AÇILIŞ LİSTESİ (19 Aralık 2026, Mobil Tur 3): her hissenin planı tek
     etiketle, kartla AYNI fiyat ve AYNI fonksiyon (`planFacts`). Gerekçe
     `PlanStatusList` başında. */
  const statusItems: PlanStatusItem[] = sortByStatus(board.map(({ row }, index) => ({
    symbol: row.symbol,
    name: meta[row.symbol]?.name ?? row.symbol,
    logoUrl: meta[row.symbol]?.logoUrl ?? null,
    kind: planKinds[index]!,
    /* 21 Aralık 2026: pano fiyatı, değişimi, görüşü ve şeridi de çiziyor —
       kartla aynı fiyat ve aynı `planFacts` (yukarıda bir kez hesaplandı);
       değişim kartın kuralıyla: kotasyon varsa kotasyonun, yoksa fotoğrafın. */
    facts: planFactsList[index]!,
    changePct: quoteMap[row.symbol] ? quoteMap[row.symbol]!.changePct ?? null : row.snapshot.changePct ?? null,
  })));

  /* Program cümlesi o günün tarihiyle: New York karşılığı yaz saatiyle
     kayıyor, künye yalnızca sonda bir kez yazılıyor.

     ÜÇÜNCÜ NÖBET BURAYA DA GİRDİ. Rutin günde üç koşuyor ama bu cümle iki
     saat yazıyordu: okuyucuya ilan edilen program, sitenin gerçekte
     yaptığından eksikti. */
  const scheduleText = t.technical.schedule
    .replace("{pre}", formatInZone(slotInstant(status.etDate, "premarket"), displayZone(locale)))
    .replace("{mid}", formatInZone(slotInstant(status.etDate, "midsession"), displayZone(locale)))
    .replace("{late}", editionTime(status.etDate, "lateday", locale));

  /* Sıradaki yayın — gerekçesi `nextEdition` üzerinde. Tatil ve hafta sonu
     kendiliğinden eleniyor, o yüzden burada ek bir koşul yok. */
  const next = nextEdition(new Date(), holidays);

  return (
    <MotionExperience className={directory.page}>
      <ScrollProgress />
      {/* KAPAK BANT, PANO ALTINDA (21 Aralık 2026; sahibinin sözü, 1440
          ekran görüntüsüyle: "ustte teknik analiz ve saginda aciklamasi
          olsun planlarin durumu altinda olsun ... cok daha gorsel ele
          alalim bu hali cok zayif"). Kapak iki yarıydı: solda büyük başlık,
          çizim, açıklama ve yayın satırı (altı ~330 piksel boş), sağda
          yalnız logo + sembol + hap taşıyan iki sütunlu liste. Şimdi
          Temalar/Bilançolar'ın kompakt bandı (`compact`): çizim, başlık,
          sağında açıklama ve Paylaş tek satırda; bandın alt satırında tam
          genişlikte Planların Durumu panosu (`footer`) — her hissenin
          fiyatı, günlük değişimi, görüşü, plan şeridi ve durumu. Yayın
          künyesi panonun başlık satırının sağına indi.
          Önceki kayıt (KAPAK SADELEŞTİ, 19 Aralık 2026, Mobil Tur 3;
          sahibinin sözü: "şirketler gözükmüyor… çok daha iyi karşılama
          ekranları"): iki açılır satır ve görüş dağılımı kalkmış, yayın
          künyesi tek satıra inmiş, grupların yerini her hisseyi durum
          etiketiyle sayan liste almıştı; o liste bu panoya büyüdü. Eski
          kayıtlar (8 Kasım yayın şeridi, 10 Kasım–2 Aralık pano künyesi)
          git geçmişinde; programın üç saati dipnotta (`.footSchedule`). */}
      <DirectoryHeader
        section="/teknik-analiz"
        compact
        share={<PageShare compactOnMobile align="right" path="/teknik-analiz" title={t.technical.title} locale={locale} t={t} />}
        title={t.technical.title}
        /* AÇILIŞ TEK CÜMLEYLE NE OLDUĞUNU SÖYLER (19 Aralık 2026, Mobil Tur 3;
           sahibinin sözü: "ilk açılırken ne yaptığı anlaşılmıyor"). Açıklama
           yalnız yayın yokken basılıyordu; artık her zaman. */
        description={t.planStatus.purpose}
        footer={latest && statusItems.length > 0 ? (
          <PlanStatusList
            items={statusItems}
            locale={locale}
            t={t}
            notice={notice ? <p className="text-small text-muted">{notice}</p> : undefined}
            aside={
              <p className={styles.editionLine}>
                <span className="numeral">
                  {t.planStatus.edition
                    .replace("{date}", formatEtDateCompact(latest.sessionDate, locale))
                    .replace("{time}", editionTime(latest.sessionDate, latest.slot, locale))}
                </span>
                {next && (
                  <span className="numeral">{t.planStatus.next.replace("{time}", editionClock(next.at, locale))}</span>
                )}
              </p>
            }
          />
        ) : notice ? <p className="text-small text-muted">{notice}</p> : undefined}
      />

      {board.length === 0 || !latest ? (
        <Panel>
          <EmptyState title={dbBlock() ? t.common.readFailed : t.technical.empty} hint={dbBlock() ? t.common.readFailedHint : t.technical.emptyHint} scene="chart" />
        </Panel>
      ) : (
        <TechnicalBoard className={styles.board}>
          {/* ARAÇ ÇUBUĞU YAPIŞKAN (23 Eylül). Süzgeç yalnızca panonun
              başındaydı: 1440'ta 4.071, 390'da 10.855 piksellik sayfada
              görüş değiştirmek için en üste dönmek gerekiyordu. Masaüstünde
              bütün çubuk (başlık, künye, süzgeç) uygulama çubuğunun altına
              yapışıyor; telefonda yalnızca süzgeç (`.filterBar`), başlık ve
              künye akışta kalıyor. Yapıştığında tam genişlikte bir bant
              açılıyor (`data-stuck`, `TechnicalBoard`) — detay sayfasının
              bölüm çubuğuyla aynı dil. */}
          <div className={styles.boardToolbar} data-sticky-bar>
            <div className={styles.boardHeading}>
              {/* Başlığın önünde "01" rozeti vardı; sayfada ikinci bir
                  bölüm numarası yok, yani sıra bildirmeyen bir süstü (sahibi:
                  "anlamsız", 23 Eylül). Kaldırılınca başlığın tek çocuklu
                  sarmalayıcısı da kalktı. */}
              <h2 id="technical-board" className={styles.boardTitle}>{t.technical.boardTitle}</h2>
              {/* Üç sayılık pano künyesi 10 Kasım'da başlık kartına çıktı
                  (`.headStats`, yukarıda); çubukta başlık ve süzgeç kaldı. */}
              {/* KARTLARIN ORTAK KÜNYESİ BURADA, BİR KEZ (28 Kasım 2026,
                  Görsel Tur 4). Yayının adı ve saati kartların hepsinde aynıydı
                  (canlı: 16/16) ve SAT cümlesi her SAT kartında (10/10); ikisi
                  karttan kalktı (`TechnicalCard` → künye, `TechnicalPlan.module.css`
                  → SAT cümlesi). Eski yayından kalan kart kendi adını yine
                  taşıyor. SAT cümlesi yalnız SAT kartı varken. Telefonda
                  (< 640) satır yok: yayın şeridi hemen üstte (gerekçe ve
                  ölçüm `TechnicalDirectory.module.css` → `.boardStamp`). */}
              <p className={styles.boardStamp}>
                {sharedLabel && (
                  <span className={styles.stampPrice}>
                    <b>{sharedLabel}</b>
                  </span>
                )}
                {counts.sell > 0 && <span className={styles.boardNote}>{t.technical.openPlan.whySell}</span>}
              </p>
            </div>
            <div className={styles.filterBar} data-sticky-bar>
              {/* EŞİT BÖLMELİ, KAYAN BAŞPARMAKLI. Dört kelime gri bir izin
                  üstünde dağınık duruyordu (390'da aralarında 26 piksellik
                  delikler) ve 320'de "SAT" tek başına ikinci satıra
                  düşüyordu. Bölmeler artık eşit sütunlar; seçimi gösteren
                  kutu (kartın yüzey tonunda) radyonun sırasını (`data-i`)
                  CSS'ten okuyup kayıyor, JavaScript gerekmiyor. */}
              <VerdictFilter
                area="technical"
                controls="technical-plans"
                counts={counts}
                labels={verdictFilterLabels(t)}
              />
            </div>
          </div>

          <div className={styles.foldHost}>
          <FoldToggle
            id="teknik-kartlar"
            phone
            hiddenCount={Math.max(0, board.length - PHONE_CARDS)}
            more={t.technical.foldMore.replace("{n}", String(Math.max(0, board.length - PHONE_CARDS)))}
            less={t.technical.foldLess}
          >
          <div id="technical-plans" className={styles.grid} data-motion-stagger>
            {board.map(({ row, previousStance }, index) => (
              <div key={row.symbol} className={styles.cell} data-verdict={verdictOf(row.stance)} data-fold={index >= PHONE_CARDS || undefined} data-morph-scope>
                <TechnicalCard
                  row={row}
                  previousStance={previousStance}
                  quote={quoteMap[row.symbol] ?? null}
                  company={meta[row.symbol]?.name ?? null}
                  logoUrl={meta[row.symbol]?.logoUrl ?? null}
                  priceLabel={sharedLabel ? null : labelFor(row.symbol)}
                  /* Pano beş güne kadar eski yayınları da taşıyor; en yeni
                     yayından olmayan kart ayağında bunu söylüyor. */
                  stale={row.sessionDate !== latest.sessionDate || row.slot !== latest.slot}
                  locale={locale}
                  t={t}
                />
              </div>
            ))}
          </div>
          </FoldToggle>
          </div>
          {/* BEKLEYENLER IZGARANIN ALTINDA, İÇİNDE DEĞİL. Kartlar altı
              satırlık bir alt ızgarayı paylaşıyor (bkz. `.grid`/`.cell`);
              yayını olmayan bir sembolün kartı o satırların dördünü boş
              bırakır ve bandın boyuna gerilip yarım kalmış bir kart gibi
              durur. Künye tek satır: adları yazıyor, logoları da
              başlıktaki dağılımda duruyor. İki künye ayrı, çünkü iki hâl
              ayrı şey söylüyor. */}
          {pending.length > 0 && (
            <p className={styles.pendingNote}>
              {plural(pending.length, t.technical.pendingNoteOne, t.technical.pendingNoteMany)
                .replace("{symbols}", pending.join(", "))}
            </p>
          )}
          {lapsed.length > 0 && (
            <p className={styles.pendingNote}>
              {plural(lapsed.length, t.technical.lapsedNoteOne, t.technical.lapsedNoteMany)
                .replace("{symbols}", lapsed.join(", "))}
            </p>
          )}
        </TechnicalBoard>
      )}

      {/* HARİTA KARTLARIN ALTINDA (25 Ekim, sahibinin isteği): önce
          başlığın hemen altında, kartlardan önceydi; 1440'ta ilk ekranı
          tümüyle kaplıyor ve okur sayfayı açınca planları değil haritayı
          görüyordu ("ilk açılışta hisse planlarını görelim"). Kartlar
          ana içerik; harita on altı planı yan yana okumak isteyene özet. */}
      {board.length > 0 && latest && (
        <PlanAtlas
          items={board.map(({ row }) => ({
            row,
            quote: quoteMap[row.symbol] ?? null,
            company: meta[row.symbol]?.name ?? null,
            priceLabel: labelFor(row.symbol),
          }))}
          summary={summary}
          locale={locale}
          t={t}
        />
      )}

      {/* Kartlar görüşü tek kelimeyle söylüyor; o kelimenin anlamı
          panonun hemen altında, künyeden önce. */}
      <div className={styles.stanceHost}>
        <StanceGuide variant="board" t={t} id="technical-stances" />
      </div>
      <div className={`${sections.footNote} ${styles.footHost}`}>
        {latest && (
          <p className={styles.footSchedule}>
            {t.technical.scheduleLabel}: {scheduleText}
          </p>
        )}
        <p>{t.technical.method}</p>
        <p>{t.technical.disclaimer}</p>
      </div>

      {/* YEDİNCİ ADIM BURADA EKSİKTİ. Ekranın en büyük sayısı kart
          başındaki fiyat ve o fiyat canlı kotasyondan geliyor, ama
          `getDisplayQuotes` çağıran on bir sayfanın yalnızca bu ikisi damgasızdı:
          kaynak, çekilme saati ve 15 dakikalık gecikme hiçbir yerde
          yazmıyordu. Bayatlık da yalnızca "Şu An" etiketini düşürüyordu —
          o etiket seans dışında zaten düşüyor, yani bayatlığın kendi
          işareti yoktu. Sıra ekranın kuralıyla aynı: künye, sonra damga,
          sonra `GuideHint`. */}
      {quotes.ok && (
        <DataStamp className="px-(--panel-inset)"
          labels={t.data}
          source={quotes.source}
          at={quotes.fetchedAt}
          stale={quotes.stale}
          locale={locale}
          /* Açılış öncesinde kartların değişimi satır satır farklı bir güne
             dayanabiliyor; seans içinde hepsi aynı günü gösteriyor. */
          note={
            status.session === "pre-market"
              ? t.data.extendedNote
              : undefined
          }
        />
      )}

      <GuideHint
        label={t.guide.contextLabel}
        locale={locale}
        /* İKİ YAZI: şerit iki sütunlu ve üçüncü kart tek başına alt satıra
           düşüyordu (ölçüldü). Seviyeyle en doğrudan ilgili ikisi: stopun ne
           kadar uzağa konacağı ve stop emrinin kendisi. */
        slugs={[STANCE_GUIDE_SLUG, "risk-yonetimi"]}
      />
    </MotionExperience>
  );
}
