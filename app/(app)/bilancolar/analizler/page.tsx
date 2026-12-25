import { withFirstSession } from "@/lib/first-session";
import { dbBlock } from "@/lib/db-monitor";
import { Suspense } from "react";
import { ArrowDown } from "@phosphor-icons/react/dist/ssr";
import { QueryTransition } from "@/components/layout/QueryTransition";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { DirectoryHeader } from "@/components/motion/DirectoryHeader";
import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import styles from "@/components/motion/DirectoryExperience.module.css";
import analysisStyles from "@/components/earnings/AnalysisExperience.module.css";
import { PageShare } from "@/components/article/PageShare";
import { GuideHint } from "@/components/article/GuideHint";
import { auth } from "@/auth";
import {
  EmptyState,
  FilterChip,
  Panel,
  Segment,
  SegmentItem,
} from "@/components/ui/primitives";
import { AnalysisTable } from "@/components/earnings/AnalysisTable";
import {
  AnalysisSearchField,
  AnalysisSearchProvider,
  AnalysisSearchScope,
} from "@/components/earnings/AnalysisSearch";
import { CompanyCards } from "@/components/ui/CompanyCards";
import { EarningsTabs } from "@/components/earnings/EarningsTabs";
import {
  getAnalyses,
  getAnalyzedSymbols,
  getSymbolNames,
  getUserSymbols,
  type AnalysisIndexRow,
  type AnalysisSort,
} from "@/lib/data";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { getI18n, type Dictionary } from "@/lib/i18n";
import { pageMetadata } from "@/lib/page-meta";
import { analysisTableLabels, toAnalysisRowView } from "@/lib/analysis";
import { outcomeCounts, type AnalysisOutcome } from "@/lib/analysis-outcome";
import { sectorGroupLabel, sectorGroupOf, type SectorGroup } from "@/lib/sectors";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { cn, plural } from "@/lib/utils";

/* Künye YOKTU ve sayfa site haritasında en yüksek öncelikte (0.9) duruyordu:
   arama sonucunda kökten miras kalan "Açılış Zili — ABD Piyasa Takibi"
   başlığıyla, yani ana sayfayla birebir aynı künyeyle çıkıyordu. */
export const generateMetadata = pageMetadata({
  path: "/bilancolar/analizler",
  /* ARAMA NİYETİ (25 Ekim): sorgu "hisse senedi bilanço analizi". Açıklama
     okuyucunun bulacağı soruları sayıyor; "görüş ve hedef fiyat" arama
     sonucunda tavsiye vaadi gibi okunuyordu, sayfada duruyorlar ama
     künyeye taşınmıyor. */
  tr: {
    title: "Bilanço Analizleri: ABD Şirketlerinin Çeyrek Sonuçları",
    description:
      "Açıklanan ABD çeyrek sonuçlarının Türkçe okuması: gelir ve kâr beklentiyi aştı mı, şirket sonraki dönem için ne dedi, hisse nasıl tepki verdi.",
  },
  en: {
    title: "Earnings Analyses: US Quarterly Results Explained",
    description:
      "Plain-language reads of US quarterly results: did revenue and EPS beat estimates, what did guidance say, and how did the stock react.",
  },
});
/**
 * Bilançolar · Analizler sekmesi.
 *
 * Takvim "ne zaman", bu ekran "ne çıktı" sorusunu yanıtlıyor: hangi
 * şirketin bilançosu nasıl geldi, beklentiyi aştı mı?
 *
 * YENİDEN KURGU (21 Aralık 2026; sahibinin sözü: "çok karışık ve hiç görsel
 * durmuyor… gereksiz boşluklar gereksiz detaylar var, alanları daha iyi
 * kullansın"). Ekran tek bir listeye indi; dört yüzey kalktı:
 *
 *   - Öne çıkan analiz kartı: listenin ilk satırının büyük kopyasıydı (kart
 *     ile tablonun ilk satırı aynı analizdi, `highlightFirst` bunu ayrıca
 *     vurguluyordu). Liste artık ilk ekranda başlıyor.
 *   - Haftanın analizleri paneli: varsayılan listenin ilk beş satırının
 *     aynısıydı (eski yorum da bunu söylüyordu; yalnız ≥ 1280'de açıktı).
 *   - Yaklaşan bilançolar paneli: Takvim sekmesinin işi, iki sekme ötede tam
 *     hâli var; burada `contain: size` + `FillList` ile kartın boyuna
 *     gerilen ikinci bir takvimdi.
 *   - Yayın notu paragrafı (bilanço brifi: açıklama paragrafı yok).
 *
 * Kapağın görseli artık görüş dağılımı değil SONUÇ dağılımı (aştı / eşit /
 * kaçırdı): görüş sayıları listenin hemen üstündeki görüş süzgecinde
 * zaten yazılı, kapak onu tekrarlıyordu; okurun sorusu ise sonuç.
 *
 * Sektör filtresi analizin kendi `sector` metninden DEĞİL, sembolün
 * `industry` alanından türeyen mevcut sektör taksonomisinden geliyor
 * (`lib/sectors.ts`): analiz metnindeki serbest tanım ("Yarı İletken · NAND /
 * Flash Depolama") okuyucuya hitap ediyor ama filtre anahtarı olamaz.
 */

const SORTS: readonly AnalysisSort[] = ["tarih", "skor", "tepki"];

/* Süzgeçsiz arşiv: en son analizler. */
const ARCHIVE_LIMIT = 60;
/* Süzülmüş arşivin tavanı. Süzgeç sorguda çalıştığı için dilim (takip
   listesi, tek sektör) zaten dar; tavan yalnızca bir sigorta. */
const FILTERED_LIMIT = 200;

function isSort(value: string | undefined): value is AnalysisSort {
  return SORTS.includes(value as AnalysisSort);
}

/**
 * Arşivin aktif sıralaması — `getAnalyses`in SQL sıralamasının bellekteki
 * eşi. Küme artık hep tarihe göre çekiliyor (en son 60); skor ve tepki
 * sıralaması burada, SQL'dekiyle aynı kurallarla: skorda eşitlikte yeni
 * tarih önce; tepkide boş değer en sonda (NULLS LAST), sonra yeni tarih.
 * `tarih` için dizi zaten SQL sırasında (tarih, sonra yayın anı).
 */
function sortAnalyses(rows: AnalysisIndexRow[], sort: AnalysisSort): AnalysisIndexRow[] {
  if (sort === "tarih") return rows;
  const byDate = (a: AnalysisIndexRow, b: AnalysisIndexRow) => b.reportDate.localeCompare(a.reportDate);
  if (sort === "skor") return [...rows].sort((a, b) => b.score - a.score || byDate(a, b));
  return [...rows].sort((a, b) => {
    if (a.reactionPct === null || b.reactionPct === null) {
      if (a.reactionPct === b.reactionPct) return byDate(a, b);
      return a.reactionPct === null ? 1 : -1;
    }
    return b.reactionPct - a.reactionPct || byDate(a, b);
  });
}

export default async function AnalysesPage(
  props: PageProps<"/bilancolar/analizler">,
) {
  const search = await props.searchParams;
  const sortParam =
    typeof search.sirala === "string" ? search.sirala : undefined;
  const sort: AnalysisSort = isSort(sortParam) ? sortParam : "tarih";
  const filter = typeof search.filtre === "string" ? search.filtre : null;

  const { locale, t } = await getI18n();
  const session = await auth();
  const today = todayEt();

  /* KÜME TARİHE GÖRE, SIRA BELLEKTE. `getAnalyses` sınırı sıralamadan SONRA
     uyguluyor: `?sirala=skor` ile çipler, "Bu Hafta" ve kapak sayıları en
     son 60 değil en yüksek skorlu 60 analiz üzerinden hesaplanıyordu —
     sıralamayı değiştiren okuyucu çip ve sayıların da değiştiğini görürdü.
     Küme her zaman en son 60; aktif sıralama aşağıda bellekte, SQL'in
     aynısıyla. */
  const userSymbolsP: Promise<string[]> = session?.user?.id
    ? getUserSymbols(session.user.id)
    : Promise.resolve([]);

  /* SÜZGEÇ SORGUDA (20 Ekim). Takip ve sektör süzgeci, sektör çipleri ve
     "Takip" çipi en son 60 analizin İÇİNDEN bellekte hesaplanıyordu. 60
     sıralama için konmuş bir tavandı (yukarıdaki not), süzgeç için değil:
     arşiv 60'ı geçince takip listesindeki şirketin eski analizi "Takip"
     süzgecinde görünmüyor, analizlerinin hepsi eski olan sektörün çipi hiç
     basılmıyordu (bilanço sezonunda arşiv tam bu eşikte). Artık çip kümesi
     arşivin tamamından (`getAnalyzedSymbols`), süzülmüş liste de o dilimin
     sembolleriyle sorgudan geliyor — `/bilancolar/takip` ile aynı yol.
     Sektörün sembolleri çiplerle AYNI eşlemeden (`sectorGroupOf` +
     önbellekli sembol tablosu), yani çip ile süzgeç aynı kümeyi görüyor.
     İkisi de ilk turda zincirleniyor; süzgeçsiz görünümde fazladan tur yok.

     "Bu Hafta" süzgeci bellekte kalıyor: tarih sıralı kümenin başı, tek
     haftada 60'tan fazla analiz yazılmadıkça eksiksiz. */
  const analyzedP = getAnalyzedSymbols();
  const filteredP: Promise<AnalysisIndexRow[] | null> =
    !filter || filter === "hafta"
      ? Promise.resolve(null)
      : filter === "takip"
        ? userSymbolsP.then((watched) =>
            watched.length > 0
              ? getAnalyses(locale, { symbols: watched, limit: FILTERED_LIMIT, sort: "tarih" })
              : [],
          )
        : analyzedP.then(async (analyzed) => {
            const names = await getSymbolNames(analyzed);
            const picked = analyzed.filter(
              (symbol) => sectorGroupOf(names[symbol]?.industry).key === filter,
            );
            return picked.length > 0
              ? getAnalyses(locale, { symbols: picked, limit: FILTERED_LIMIT, sort: "tarih" })
              : [];
          });
  const [byDate, userSymbols, analyzed, filtered] = await Promise.all([
    getAnalyses(locale, { limit: ARCHIVE_LIMIT, sort: "tarih" }),
    userSymbolsP,
    analyzedP,
    filteredP,
  ]);
  const watchSet = new Set(userSymbols);
  /* Sembol sorgusu düşerse çipler eldeki kümeden — eski davranış. */
  const chipSymbols =
    analyzed.length > 0 ? analyzed : [...new Set(byDate.map((row) => row.symbol))];

  const weekAgo = addEtDays(today, -7);
  const sorted = sortAnalyses(await withFirstSession(filtered ?? byDate), sort);
  const rows =
    filter === "hafta" ? sorted.filter((row) => row.reportDate >= weekAgo) : sorted;
  const hasThisWeek = byDate.some((row) => row.reportDate >= weekAgo);

  const meta = await getSymbolNames([
    ...chipSymbols,
    ...rows.map((row) => row.symbol),
  ]);

  /* Filtre çipleri yalnızca ELDE OLAN sektörleri gösterir: hiçbir analizi
     olmayan bir sektör çipi tıklanınca boş ekran veriyordu. Sıra en son
     analiz edilen şirketin sektörü önce; sıralama değişince çipler yer
     değiştirmiyor. */
  const groups = new Map<string, SectorGroup>();
  for (const symbol of chipSymbols) {
    const group = sectorGroupOf(meta[symbol]?.industry);
    groups.set(group.key, group);
  }

  const tableRows = rows.map((analysis) =>
    toAnalysisRowView(analysis, meta[analysis.symbol], locale, t),
  );
  const outcomes = outcomeCounts(tableRows.map((row) => row.outcome));

  const filterHref = (key: string | null) => {
    const params = new URLSearchParams();
    if (key) params.set("filtre", key);
    if (sort !== "tarih") params.set("sirala", sort);
    const query = params.toString();
    return query ? `/bilancolar/analizler?${query}` : "/bilancolar/analizler";
  };
  const sortHref = (key: AnalysisSort) => {
    const params = new URLSearchParams();
    if (filter) params.set("filtre", filter);
    if (key !== "tarih") params.set("sirala", key);
    const query = params.toString();
    return query ? `/bilancolar/analizler?${query}` : "/bilancolar/analizler";
  };

  const archiveHeading = (
    <h2 className={analysisStyles.archiveTitle}>{t.analysis.listTitle}</h2>
  );
  /* Dar ekranda çipler kırılmak yerine kayar. */
  const archiveFilters = (
    <ScrollEdges className="no-scrollbar -mx-4 flex max-w-full gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      <FilterChip href={filterHref(null)} active={!filter}>
        {t.analysis.filterAll}
      </FilterChip>
      {/* Sektör çiplerinin kuralı bu ikisinde de: boş sonuç veren
          çip basılmıyor. "Bu Hafta" son analiz 10 Eylül'deyken
          ikinci sıradaki çipti ve her tıklamada boş ekrana,
          kapakta 0/0/0'a götürüyordu. Doğrudan adres (yer imi)
          boş durumu yine gösteriyor. */}
      {hasThisWeek && (
        <FilterChip href={filterHref("hafta")} active={filter === "hafta"}>
          {t.analysis.filterThisWeek}
        </FilterChip>
      )}
      {session?.user && chipSymbols.some((symbol) => watchSet.has(symbol)) && (
        <FilterChip href={filterHref("takip")} active={filter === "takip"}>
          {t.analysis.filterWatchlist}
        </FilterChip>
      )}
      {[...groups.values()].map((group) => (
        <FilterChip
          key={group.key}
          href={filterHref(group.key)}
          active={filter === group.key}
        >
          {sectorGroupLabel(group, locale)}
        </FilterChip>
      ))}
    </ScrollEdges>
  );

  return (
    <MotionExperience className={styles.page}>
      <ScrollProgress />
      {/* ALT BAŞLIK YOK: buradaki metin "detaylı değerlendirme Analizler'de"
          diyordu, yani okuyucuyu ZATEN ÜSTÜNDE DURDUĞU sekmeye yolluyordu.
          Hangi görünümde olunduğunu hemen altındaki sekme çubuğu söylüyor;
          başlık bölümün adı, sekme de görünümün adı. */}
      <DirectoryHeader
        section="/bilancolar"
        shareInTitle
        share={<PageShare compactOnMobile align="right" path="/bilancolar/analizler" title={t.analysis.symbolPanelTitle} locale={locale} t={t} />}
        title={t.analysis.symbolPanelTitle}
        description={t.directory.analysisDescription}
        tabs={<EarningsTabs active="analyses" t={t} inHeader />}
        visual={byDate.length > 0 && (
          <OutcomeOverview counts={outcomes} total={rows.length} t={t} />
        )}
      />

      {byDate.length === 0 ? (
        <Panel>
          <EmptyState title={dbBlock() ? t.common.readFailed : t.analysis.empty} hint={dbBlock() ? t.common.readFailedHint : t.analysis.emptyHint} scene="chart" />
        </Panel>
      ) : (
        <AnalysisSearchProvider>
          {/* ARAMA SEKMENİN HEMEN ALTINDA (25 Ekim): altmış analizlik
              listenin tek arama yolu ilk ekranda. Süzgeç çipleri ve
              sıralama listenin başında: onlar sunucuya giden gezinme, kutu
              ise yazarken süzen istemci araması. */}
          <AnalysisSearchField labels={analysisTableLabels(t)} />
          <AnalysisSearchScope className={analysisStyles.workspace}>
            <section id="analysis-archive" className={analysisStyles.archive}>
              {/* Liste boşsa tablo basılmaz; başlık ve çipler o durumda
                  burada durur (dolu listede tablonun denetim şeridinde). */}
              {rows.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  {archiveHeading}
                  {archiveFilters}
                </div>
              )}

              <QueryTransition label={t.common.loading}>
                {rows.length === 0 ? (
                  <Panel>
                    <EmptyState
                      scene="searching"
                      title={t.analysis.emptyFilter}
                      action={
                        <Link
                          href={filterHref(null)}
                          className="text-small font-semibold text-primary"
                        >
                          {t.earnings.clearFilter}
                        </Link>
                      }
                    />
                  </Panel>
                ) : (
                  <AnalysisTable
                    rows={tableRows}
                    labels={analysisTableLabels(t)}
                    heading={archiveHeading}
                    filters={archiveFilters}
                    toolbar={
                      <Segment>
                        <SegmentItem href={sortHref("tarih")} active={sort === "tarih"}>
                          <span className="max-sm:hidden">{t.analysis.sortDate}</span><span className="sm:hidden">{t.analysis.sortDateShort}</span>
                        </SegmentItem>
                        <SegmentItem href={sortHref("skor")} active={sort === "skor"}>
                          <span className="max-sm:hidden">{t.analysis.sortScore}</span><span className="sm:hidden">{t.analysis.sortScoreShort}</span>
                        </SegmentItem>
                        <SegmentItem href={sortHref("tepki")} active={sort === "tepki"}>
                          <span className="max-sm:hidden">{t.analysis.sortReaction}</span><span className="sm:hidden">{t.analysis.sortReactionShort}</span>
                        </SegmentItem>
                      </Segment>
                    }
                  />
                )}
              </QueryTransition>
            </section>
          </AnalysisSearchScope>
          {/* Şirket kartı: kartların ve satırların `data-cc` kaydı. Kotasyonu
              kart kendisi soruyor, akışla iniyor (bu sayfa fiyat göstermiyor). */}
          <Suspense fallback={null}>
            <CompanyCards symbols={rows.map((row) => row.symbol)} />
          </Suspense>
        </AnalysisSearchProvider>
      )}

      <GuideHint
        headerArt="bilancolar"
        label={t.guide.contextLabel}
        locale={locale}
        slugs={["bilanco", "degerleme"]}
      />
    </MotionExperience>
  );
}

/**
 * Kapağın sağ sütunu: listelenen analizlerde beklentiye göre sonuç.
 *
 * Tek kalın şerit (aştı yeşil · eşit nötr · kaçırdı kırmızı) ve altında
 * üç sayı kendi adlarıyla — lejant değil, verinin kendisi. Sonucu
 * bilinmeyen analiz (HBK ve gelir beklentisi yok) şeride girmez; sayı
 * kaydı başlıktaki toplamda kalır. Şerit soldan bir kez çizilir
 * (`.bar-fill` + `data-draw`, hareketi azaltana son kare).
 */
function OutcomeOverview({
  counts,
  total,
  t,
}: {
  counts: ReturnType<typeof outcomeCounts>;
  total: number;
  t: Dictionary;
}) {
  const L = t.analysisVisuals.list;
  const parts: { key: AnalysisOutcome; count: number }[] = [
    { key: "beat", count: counts.beat },
    { key: "inline", count: counts.inline },
    { key: "miss", count: counts.miss },
  ];
  return (
    <div className={analysisStyles.overview}>
      <div className={analysisStyles.overviewHeading}>
        <span>{L.overviewTitle}</span>
        <a href="#analysis-archive" className="tap-44 inline-flex items-center gap-1">
          {total} {plural(total, t.analysis.colCard, t.analysis.colCardMany)}
          <ArrowDown size={12} weight="bold" aria-hidden />
        </a>
      </div>
      {counts.known > 0 && (
        <span className={analysisStyles.outcomeBar} aria-hidden>
          <span className="bar-fill" data-draw>
            {parts.filter((part) => part.count > 0).map((part) => (
              <i key={part.key} data-outcome={part.key} style={{ flexGrow: part.count }} />
            ))}
          </span>
        </span>
      )}
      <dl className={analysisStyles.outcomeCounts}>
        {parts.map((part) => (
          <div key={part.key} data-outcome={part.key}>
            <dt>{L.outcome[part.key]}</dt>
            <dd className={cn("numeral", part.count === 0 && "text-muted")}>{part.count}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
