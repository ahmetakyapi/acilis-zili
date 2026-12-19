"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { VerdictFilter } from "@/components/ui/VerdictFilter";
import { ScoreMeter } from "@/components/ui/VerdictPill";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { MagnifyingGlass, Rows, SquaresFour, X } from "@phosphor-icons/react/dist/ssr";
import {
  foldForSearch,
  verdictCounts,
  type VerdictChoice,
  type verdictFilterLabels,
  verdictPillClass,
  verdictTextClass,
  type AnalysisRowView,
  type CellTone,
} from "@/lib/analysis";
import { reactionScale, robustScale } from "@/lib/analysis-visuals";
import { AnalysisCardGrid } from "./AnalysisCardGrid";
import cardStyles from "./AnalysisCardGrid.module.css";
import { setView, subscribeView, viewServerSnapshot, viewSnapshot } from "./analysis-view-store";
import { LogoTile } from "@/components/ui/primitives";
import { cn, plural } from "@/lib/utils";
import { ScrollEdges } from "@/components/ui/ScrollEdges";
import { useAnalysisSearch } from "./AnalysisSearch";
import styles from "./AnalysisTable.module.css";

/**
 * Son Analizler tablosu — arama kutusuyla birlikte.
 *
 * İSTEMCİ bileşeni, çünkü arama her tuş vuruşunda süzmeli. Sunucu tarafı bir
 * filtre `?ara=` ile de yapılabilirdi ama her harfte bir gezinme demekti;
 * elli-altmış satırlık bir listede bunun karşılığı yok.
 *
 * Sözlüğün tamamı istemciye TAŞINMIYOR: hücre metinleri sunucuda hesaplanıp
 * `AnalysisRowView` olarak geliyor (bkz. `lib/analysis.ts` →
 * `toAnalysisRowView`), buraya yalnızca basılacak dizeler ve on beş etiket
 * ulaşıyor. Biçimlendirme de böylece sunucuda ve dile göre kalıyor.
 *
 * Sayı hücreleri mono `.figure` DEĞİL, tabular `.numeral`. Dokuz sütunluk
 * yoğun bir satırda daktilo genişliğindeki rakamlar hem yer yiyor hem de
 * satırı gürültülü gösteriyordu; mono, metrik kartlarındaki büyük tek
 * sayılarda kalıyor. Grafik etiketleri de aynı yolu izledi.
 *
 * Gerçek bir `<table>` değil: satırın tamamı tıklanabilir olmalı ve `<tr>`
 * üzerine yayılan bağlantı hiçbir tarayıcıda güvenilir çalışmıyor. Izgara
 * rollerle duyuruluyor, hücre genişlikleri sabit — sayı sütunları satırdan
 * satıra aynı hizada kalsın diye. Dar ekranda tablo YATAY kayar; dokuz
 * sütunu üst üste yığmak satırı bir kartın kötü taklidine çeviriyordu.
 *
 * DEĞİŞTİ (10 Kasım 2026, sahibinin sözü: "tablolar sağa sola kaymasın"):
 * tablo hiçbir kırılımda kaymıyor. Telefonda dokuz sütun yığılmıyor,
 * ELENİYOR: iki hatlı satır (sembol · puan · görüş / tepki · gelir · HBK),
 * 768–1023 sığan sütunlar, ≥ 1024 eski tablo. Gerekçe ve ölçüm
 * `AnalysisTable.module.css`.
 */

type AnalysisTableLabels = {
  /** Yatay kaydırılan kabın adı — klavyeyle odaklanınca duyurulur. */
  tableRegion: string;
  colSymbol: string;
  colCompany: string;
  colReported: string;
  colRevenue: string;
  colEps: string;
  colReaction: string;
  colScore: string;
  colVerdict: string;
  colCard: string;
  cardLink: string;
  searchPlaceholder: string;
  /** "{query}" yer tutucusu taşır. */
  searchEmpty: string;
  searchClear: string;
  /** "{count}" yer tutucusu taşır. */
  resultCountOne: string;
  resultCountMany: string;
  /* Kart görünümü (25 Ekim görsel zirve). */
  verdictLabel: string;
  verdictFilter: ReturnType<typeof verdictFilterLabels>;
  viewLabel: string;
  viewCards: string;
  viewRows: string;
  reactionLabel: string;
  revenueLabel: string;
  epsLabel: string;
  noReaction: string;
  more: string;
  /** "{n}" yer tutucusu — ortak tepki ölçeği. */
  scale: string;
  /** "{shown}" ve "{total}" yer tutucuları. */
  shown: string;
};

/* KART SAYFASI. Altmış kart telefonda 15.000 piksel tutuyordu (ölçüldü,
   390); ilk on sekiz kart ve "Daha Fazla Göster". Aramada sınır yok —
   aranan her eşleşme görünür. Tablo görünümü eskisi gibi hepsini basar. */
const CARD_PAGE = 18;

/* DAR EKRANDA İKİ SÜTUN DÜŞÜYOR — ikisi de zaten satırda başka bir yerde
   yazılı olanı tekrarlıyor:

   · `company`, hemen solundaki sembolün uzun hâli. Dönem etiketini de
     taşıdığı için o parça telefonda sembolün ALTINA iniyor, kaybolmuyor.
   · `card`, "Karne →". Satırın tamamı zaten o karneye giden bir bağlantı;
     sütun bunu üçüncü kez söylüyor.

   Kazanç 320 piksel: 390'lık telefonda tablo 1180'den 860'a iniyor, yani
   üç ekranlık kaydırma iki ekrana. Sütunları ÜST ÜSTE YIĞMAK hâlâ yapılmıyor
   (aşağıdaki gerekçe duruyor); burada yığma değil eleme var. */
const COLS = {
  symbol: "w-[104px] shrink-0",
  company: "hidden min-w-[190px] flex-1 sm:block",
  /* 124px'ti ve YETMİYORDU: "31 Tem · Açılış Öncesi" 157 piksel istiyor
     (İngilizcede 148) ve hücre `whitespace-nowrap` olduğu için metin
     kırpılmıyor, yandaki gelir sütununun üstüne taşıyordu — tablonun her
     satırında "Açılış Öncesi83,8 Mn $" gibi birbirine girmiş iki sütun.
     Genişlik en uzun etiketi alacak kadar; tablonun toplam eni değişmiyor,
     `min-w-[1180px]` zaten bu kadarını taşıyor. */
  reported: "w-[164px] shrink-0",
  revenue: "w-28 shrink-0 text-right",
  eps: "w-[124px] shrink-0 text-right",
  reaction: "w-[86px] shrink-0 text-right",
  score: "w-[78px] shrink-0 text-center",
  verdict: "w-14 shrink-0 text-center",
  card: "hidden w-[70px] shrink-0 text-right sm:block",
} as const;

function toneClass(tone: CellTone): string {
  return tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-muted";
}

export function AnalysisTable({
  rows,
  labels,
  highlightFirst = false,
  toolbar,
  heading,
  filters,
}: {
  rows: AnalysisRowView[];
  labels: AnalysisTableLabels;
  /** İlk satır "Günün Analizi" olarak ayrıca gösteriliyorsa işaretlenir. */
  highlightFirst?: boolean;
  /** Arama kutusunun yanına giren sunucu tarafı denetimler (sıralama). */
  toolbar?: React.ReactNode;
  /**
   * Bölüm başlığı ve süzgeç çipleri (10 Kasım, sahibinin itirazı: "Son
   * Bilanço Analizleri yazısının altındaki boşluk göze çarpıyor"). Başlık
   * sayfada, sıralama ve görünüm denetimleri burada durunca üç ayrı satır
   * oluşuyordu: başlık + çipler, sağa yaslı denetimler (solu ~850 piksel
   * boş, 1440'ta), ölçek notu. Verilirse başlık denetimlerle AYNI satıra,
   * çipler ölçek notuyla aynı satıra oturur: üç satır ikiye iner, boş yarı
   * kalmaz (ölçüm AnalysisExperience.module.css → `.archive`).
   */
  heading?: React.ReactNode;
  filters?: React.ReactNode;
}) {
  const [ownQuery, setQuery] = useState("");
  /* GÖRÜNÜM: KART VARSAYILAN (25 Ekim). Dokuz sütunluk tablo telefonda
     860 piksel enindeydi ve sayıların çoğu ekran dışındaydı; kart her
     genişlikte bir satırı tek bakışta okutuyor. Tablo bir düğme ötede ve
     seçim bu tarayıcıda hatırlanıyor (depolama kapalıysa her açılışta
     kart). İlk boyama sunucuyla aynı (kart); kayıtlı tercih takıldıktan
     sonra okunuyor. */
  const view = useSyncExternalStore(subscribeView, viewSnapshot, viewServerSnapshot);
  const [limit, setLimit] = useState(CARD_PAGE);
  /* Ölçek arananlardan değil BÜTÜN listeden: yazdıkça şeritler boy
     değiştirmesin. */
  const scale = useMemo(() => reactionScale(rows.map((row) => row.reactionPct)), [rows]);
  /* Gelir ve HBK de kendi ortak ölçeğinde (30 Ekim): kartın üç ölçüsü aynı
     şerit diliyle okunuyor; ölçekler ayrı çünkü büyüklükleri ayrı (yıllık
     gelir %378'e çıkabiliyor, tepki ±%30'da kalıyor). */
  /* Gelir ve HBK'de uç değere dayanıklı ölçek: tek bir %378 bütün listenin
     şeridini nokta boyuna indiriyordu (30 Ekim, ölçüldü). Aşan değer ucta
     durur ve kart işaretler. */
  const revenueScale = useMemo(() => robustScale(rows.map((row) => row.revenueYoyPct)), [rows]);
  const epsScale = useMemo(() => robustScale(rows.map((row) => row.epsSurprisePct)), [rows]);
  /* Okuyucu süzgeci kullandı mı — satırların yerine oturma animasyonu
     yalnızca o andan sonra (globals.css → .filter-settle). İlk tuşta kalan
     satırlar bir kez oturuyor; sonraki tuşlarda yalnızca YENİDEN beliren
     satırlar (yeniden bağlananlar) oynuyor, ekranda kalanlar titremiyor.
     Yüklemede hiçbir şey kımıldamıyor. */
  const [ownFiltered, setFiltered] = useState(false);
  const search = (value: string) => {
    setFiltered(true);
    setQuery(value);
  };
  /* KUTU DIŞARIDA OLABİLİR (25 Ekim). Analizler sekmesinde arama kutusu
     sekmenin altında (`AnalysisSearch.tsx`, gerekçesi orada); orada durum
     bağlamdan gelir ve tablo kendi kutusunu basmaz. Bağlam yoksa (takip
     sekmesi) kutu eskisi gibi tablonun üstünde. */
  const shared = useAnalysisSearch();
  const query = shared ? shared.query : ownQuery;
  const filtered = ownFiltered || shared?.filtered === true;

  const matches = useMemo(() => {
    const needle = foldForSearch(query.trim());
    if (!needle) return rows;
    /* Boşlukla ayrılmış her parça ayrı aranıyor: "sandisk 4ç" da bulsun. */
    const parts = needle.split(/\s+/);
    return rows.filter((row) => parts.every((part) => row.search.includes(part)));
  }, [rows, query]);

  /* Kapak sektör/dönem listesini, bu süzgeç o listedeki arama
     eşleşmelerini sayar. Seçilen görüşte son eşleşme de kalmadıysa
     Tümü'ne dön, arama silinince eski görüş kendiliğinden seçilmesin. */
  const [choice, setChoice] = useState<VerdictChoice>("all");
  const counts = verdictCounts(matches.map((row) => row.verdict));
  if (choice !== "all" && !counts[choice]) setChoice("all");
  const visible = choice === "all" ? matches : matches.filter((row) => row.verdict === choice);
  const searching = query.trim().length > 0;

  /* Sonuç künyesi dışarıdaki kutunun yanında; sayıyı tablo bildiriyor. */
  const setSharedCount = shared?.setCount;
  useEffect(() => {
    setSharedCount?.(visible.length);
  }, [setSharedCount, visible.length]);

  const scaleNote = (
    <p className="text-tiny text-muted">
      {labels.scale
        .replace("{n}", String(scale))
        .replace("{revenue}", String(revenueScale))
        .replace("{eps}", String(epsScale))}
    </p>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-3" data-table-toolbar>
        {heading}
        {!shared && <>
        {/* ARAMA KUTUSU TELEFONDA TAM GENİŞLİK. `flex-1` her genişlikte
            duruyordu ve sıralama segmenti (305 piksel, `shrink-0`) aynı
            satırda yer kapıyordu: kutuya 390 pikselde 39, 360'ta 9 piksel
            kalıyor, `pl-9 pr-9` dolgusuyla birlikte içine tek harf bile
            sığmıyordu. Altmış satırlık arşivin telefondaki tek arama yolu
            budur ve kullanılamaz hâldeydi.

            `flex-1`in `sm`e ertelenmesi kaptaki `flex-wrap`ı serbest
            bırakıyor: segment kendiliğinden alt satıra iniyor. `basis-full`
            eklemek de aynı sonucu verirdi ama `flex-1` dururken sonuç
            utility sırasına bağlı kalırdı. */}
        <label className="relative flex w-full min-w-0 items-center sm:w-auto sm:min-w-56 sm:max-w-xs sm:flex-1">
          <MagnifyingGlass
            weight="duotone"
            size={15}
            aria-hidden
            className="pointer-events-none absolute left-3 text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => search(event.target.value)}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.searchPlaceholder}
            className={cn(
              "h-11 w-full sm:h-10 min-w-0 rounded-md border border-line bg-surface pl-9 pr-9 text-base text-strong",
              "placeholder:text-muted focus:border-line-focus focus:outline-none",
              // Safari'nin kendi temizleme düğmesi bizimkiyle üst üste biniyor.
              "[&::-webkit-search-cancel-button]:hidden",
            )}
          />
          {searching && (
            <button
              type="button"
              onClick={() => search("")}
              aria-label={labels.searchClear}
              className="absolute right-2 inline-flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-elevated hover:text-strong"
            >
              <X weight="bold" size={12} />
            </button>
          )}
        </label>

        {searching && (
          <span className="numeral shrink-0 text-small text-muted">
            {plural(
              visible.length,
              labels.resultCountOne,
              labels.resultCountMany,
            ).replace("{count}", String(visible.length))}
          </span>
        )}
        </>}

        <VerdictFilter
          area="analysis"
          labels={labels.verdictFilter}
          counts={counts}
          selection={{ value: choice, onChange: (key) => {
            setFiltered(true);
            setChoice(key);
          } }}
        />
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:ml-auto">
          {/* 320'de TR üç düğme (Tarihe/Skora/Tepkiye Göre) 305 piksel tutuyordu
              ve 284'lük kaba sığmıyordu; son düğme ekran kenarında 3 piksel
              kesiliyordu. 360 altında düğme dolgusu 16'dan 12'ye: 281 piksel,
              tek satır, 44 piksel yükseklik korunuyor (ölçüldü). */}
          {toolbar && <div className="min-w-0 max-w-full max-[359px]:[&_a]:px-3">{toolbar}</div>}
          <div role="group" aria-label={labels.viewLabel} className={cardStyles.toggle}>
            <button type="button" aria-pressed={view === "cards"} onClick={() => setView("cards")}>
              <SquaresFour size={15} weight="duotone" aria-hidden />
              <span className={cardStyles.toggleText}>{labels.viewCards}</span>
            </button>
            <button type="button" aria-pressed={view === "rows"} onClick={() => setView("rows")}>
              <Rows size={15} weight="duotone" aria-hidden />
              <span className={cardStyles.toggleText}>{labels.viewRows}</span>
            </button>
          </div>
        </div>
      </div>

      {filters && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          {filters}
          {view === "cards" && visible.length > 0 && scaleNote}
        </div>
      )}

      {view === "cards" ? (
        visible.length === 0 ? (
          <p className="panel px-4 py-10 text-center text-sm text-body sm:px-5">
            {labels.searchEmpty.replace("{query}", query.trim())}
          </p>
        ) : (
          <>
          {!filters && scaleNote}
          <AnalysisCardGrid
            rows={searching ? visible : visible.slice(0, limit)}
            labels={{
              verdictLabel: labels.verdictLabel,
              reactionLabel: labels.reactionLabel,
              revenueLabel: labels.revenueLabel,
              epsLabel: labels.epsLabel,
              noReaction: labels.noReaction,
            }}
            scale={scale}
            revenueScale={revenueScale}
            epsScale={epsScale}
            filtered={filtered}
          />
          {!searching && visible.length > limit && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setLimit((current) => current + CARD_PAGE)}
                className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface-solid px-4 text-small font-semibold text-strong transition-colors hover:border-line-strong"
              >
                {labels.more}
              </button>
              <span className="numeral text-tiny text-muted">
                {labels.shown
                  .replace("{shown}", String(Math.min(limit, visible.length)))
                  .replace("{total}", String(visible.length))}
              </span>
            </div>
          )}
          </>
        )
      ) : (

      <div className="panel overflow-hidden">
        {/* KAYDIRMA KABI KLAVYEYLE ERİŞİLEBİLİR. Tablo 1180px genişliğinde ve
            kendi kabında yatay kayıyor; Chrome ve Safari kaydırılabilir kaplara
            kendiliğinden odak VERMİYOR (Firefox veriyor). Yani fare
            kullanmayan biri sağdaki sütunlara — puan, karne, tarih — hiç
            ulaşamıyordu. `tabIndex={0}` kabı bir durağa çeviriyor, `role`
            ve `aria-label` de onu adlandırıyor: ekran okuyucu "kaydırılabilir
            bölge, Analizler" diyor ve ok tuşları çalışıyor. */}
        {/* ÇUBUK GÖRÜNÜR (`scroll-x-hint`), gizli değil. 390px'lik telefonda
            kap 352px ve içerik 1180px: içeriğin yalnızca %30'u görünüyor ve
            gelir, EPS, tepki, skor, karar sütunlarının hepsi ekran dışında
            kalıyor. Gizli çubuk burada "devamı var" işaretini de siliyordu;
            `scroll-x-hint` tam bu durum için yazılmış ince bir çubuk. */}
        <ScrollEdges
          className="scroll-x-hint overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label={labels.tableRegion}
        >
          <div role="table">
            {/* Başlık tonu ve odak vurgusu BİLEŞENİN KENDİSİNDE (14 Ekim):
                `.archive` kapsamındaydı ve aynı tablo /bilancolar/takip'te
                başlıksız-ton, odak-vurgusuz basılıyordu — iki sekmede iki
                farklı tablo gibi. */}
            <div
              role="row"
              className={cn("flex items-center gap-4 border-b border-line bg-surface-sunken px-4 py-3.5 text-tiny font-bold text-muted sm:px-5", styles.head)}
            >
              <span role="columnheader" className={cn(COLS.symbol, styles.cSymbol)}>
                {labels.colSymbol}
              </span>
              <span role="columnheader" className={cn(COLS.company, styles.cCompany)}>
                {labels.colCompany}
              </span>
              <span
                role="columnheader"
                className={cn(COLS.reported, styles.cReported, "whitespace-nowrap")}
              >
                {labels.colReported}
              </span>
              <span
                role="columnheader"
                className={cn(COLS.revenue, styles.cRevenue, "whitespace-nowrap")}
              >
                {labels.colRevenue}
              </span>
              <span role="columnheader" className={cn(COLS.eps, styles.cEps, "whitespace-nowrap")}>
                {labels.colEps}
              </span>
              <span
                role="columnheader"
                className={cn(COLS.reaction, styles.cReaction, "whitespace-nowrap")}
              >
                {labels.colReaction}
              </span>
              <span role="columnheader" className={cn(COLS.score, styles.cScore)}>
                {labels.colScore}
              </span>
              <span role="columnheader" className={cn(COLS.verdict, styles.cVerdict)}>
                {labels.colVerdict}
              </span>
              <span role="columnheader" className={cn(COLS.card, styles.cCard)}>
                {labels.colCard}
              </span>
            </div>

            {visible.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-body sm:px-5">
                {labels.searchEmpty.replace("{query}", query.trim())}
              </p>
            ) : (
              visible.map((row) => (
                /* SATIR BİR BAĞLANTI DEĞİL, İÇİNDE BAĞLANTI TAŞIYOR.
                   Önce `<Link role="row">` yazılıydı ve `role="row"`
                   elemanın kendi `link` rolünü TAMAMEN eziyordu: ekran
                   okuyucu satırı bağlantı olarak duyurmuyor, bağlantı
                   listesinde göstermiyor, "bağlantıya git" komutlarıyla
                   ulaşılamıyordu — Tab'lanabiliyor ama odaklandığında
                   yalnızca "satır" deniyordu.

                   Artık satır `div[role="row"]`, tıklama alanı ise sembol
                   hücresindeki gerçek bağlantının mutlak konumlu kaplaması.
                   Bağlantı satırın tamamını kaplıyor, görünüm değişmiyor.

                   BAĞLANTI HÜCRENİN İÇİNDE (20 Ekim). Yorum böyle diyordu
                   ama bağlantı `role="row"`un doğrudan çocuğuydu, hücrelerin
                   kardeşi: satırın sahip olabileceği çocuklar yalnızca
                   hücre rolleri (axe `aria-required-children` her satırda
                   düşüyordu) ve tablo komutlarıyla hücreden hücreye gezen
                   ekran okuyucu bağlantıya hiç uğramıyordu. Sembol hücresi
                   konumlu değil, yani `absolute inset-0` yine `relative`
                   satıra göre yerleşiyor; görünüm ve tıklama alanı aynı. */
                <div
                  key={row.key}
                  role="row"
                  className={cn(
                    "relative flex items-center gap-4 border-b border-line-soft px-4 py-3.5 transition-colors last:border-b-0 hover:bg-surface-elevated focus-within:bg-primary-tint focus-within:[box-shadow:inset_3px_0_var(--primary)] sm:px-5",
                    styles.row,
                    highlightFirst && !searching && row.key === rows[0].key && "bg-primary-tint",
                    filtered && "filter-settle",
                  )}
                >
                  {/* Logo + sembol tek hücrede: tablo satırı yalnızca sayı
                      dizisiyken hepsi birbirinin aynıydı, logo satırı bir
                      bakışta tanınır kılıyor. */}
                  <span
                    role="cell"
                    className={cn(COLS.symbol, styles.cSymbol, "flex items-center gap-2.5")}
                  >
                    <Link
                      href={row.href}
                      prefetch={false}
                      aria-label={row.linkLabel}
                      className="absolute inset-0 z-10 rounded-(--radius-sm)"
                      /* Şirket kartı (components/ui/CompanyCard); kaydı
                         sayfa bırakıyor. */
                      data-cc={row.symbol}
                    />
                    <LogoTile symbol={row.symbol} logoUrl={row.logoUrl} size="sm" />
                    <span className="flex min-w-0 flex-col">
                      <span
                        className={cn(
                          "text-base font-bold",
                          highlightFirst && !searching && row.key === rows[0].key
                            ? "text-primary"
                            : "text-strong",
                        )}
                      >
                        {row.symbol}
                      </span>
                      {/* Dönem etiketi normalde şirket adının yanında;
                          o sütun telefonda kapalı olduğu için buraya
                          iniyor. Hangi çeyreğin okunduğu, satırın taşıdığı
                          en temel bilgilerden biri. 10 Kasım 2026: şirket
                          sütunu artık 1024'ün altında kapalı (gerekçe
                          `AnalysisTable.module.css`), etiket de oraya dek. */}
                      <span className="truncate text-nano text-muted lg:hidden">
                        {row.periodLabel}
                      </span>
                    </span>
                  </span>
                  <span
                    role="cell"
                    className={cn(COLS.company, styles.cCompany, "truncate text-base text-body")}
                  >
                    <b className="font-bold text-strong">{row.company}</b>
                    {" · "}
                    {row.periodLabel}
                  </span>
                  <span
                    role="cell"
                    className={cn(
                      COLS.reported,
                      styles.cReported,
                      "whitespace-nowrap text-small text-muted",
                    )}
                  >
                    {row.reported}
                  </span>
                  <span
                    role="cell"
                    data-label={labels.revenueLabel}
                    className={cn(
                      COLS.revenue,
                      styles.cRevenue,
                      "numeral whitespace-nowrap text-base font-bold",
                      toneClass(row.revenueTone),
                    )}
                  >
                    {row.revenue}
                  </span>
                  <span
                    role="cell"
                    data-label={labels.epsLabel}
                    className={cn(
                      COLS.eps,
                      styles.cEps,
                      "numeral whitespace-nowrap text-base font-bold",
                      toneClass(row.epsTone),
                    )}
                  >
                    {row.eps}
                  </span>
                  <span
                    role="cell"
                    data-label={labels.reactionLabel}
                    className={cn(
                      COLS.reaction,
                      styles.cReaction,
                      "numeral whitespace-nowrap text-base font-bold",
                      toneClass(row.reactionTone),
                    )}
                  >
                    {row.reaction}
                  </span>
                  <span role="cell" className={cn(COLS.score, styles.cScore, "flex justify-center")}>
                    <span
                      className={cn(
                        /* Görüş renkli (25 Ekim son düzeltme) — gerekçe `verdictTextClass`.
                           Mini halka (30 Ekim): skor bir yayın uzunluğu, görüş
                           haplarıyla aynı çizim (VerdictPill → ScoreMeter). */
                        "numeral inline-flex items-center gap-1.5 rounded-full px-2 py-[3.5px] text-small font-bold ring-1 ring-current/20 ring-inset",
                        verdictPillClass(row.verdict),
                      )}
                    >
                      <ScoreMeter score={row.score} verdict={row.verdict} />
                      {row.score}
                    </span>
                  </span>
                  <span
                    role="cell"
                    className={cn(
                      COLS.verdict,
                      styles.cVerdict,
                      "text-base font-bold",
                      verdictTextClass(row.verdict),
                    )}
                  >
                    {row.verdictText}
                  </span>
                  <span
                    role="cell"
                    className={cn(
                      COLS.card,
                      styles.cCard,
                      "text-small font-semibold text-primary",
                    )}
                  >
                    {labels.cardLink}
                  </span>
                </div>
              ))
            )}
          </div>
        </ScrollEdges>
      </div>
      )}
    </div>
  );
}
