import { datedPrice } from "@/components/stock/quote-session";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import visuals from "@/components/motion/DirectoryVisuals.module.css";
import { cardKey } from "@/lib/company-card-key";
import { CompanyCards } from "@/components/ui/CompanyCards";
import { LogoTile } from "@/components/ui/primitives";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { verdictLabel, verdictOf, verdictPillClass, verdictTextClass, type VerdictKey } from "@/lib/analysis";
import type { CompanyCardExtra } from "@/lib/company-card";
import type { SymbolMeta } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { MarketStatus } from "@/lib/market-hours";
import type { ProviderResult, Quote } from "@/lib/providers/types";
import { editionTime, livePriceLabel, slotLabel, stanceChangeLabel, technicalHref } from "@/lib/technical";
import type { TechnicalBoardEntry } from "@/lib/technical-data";
import { cn, formatEtDateCompact, formatPercent, plural } from "@/lib/utils";
import { balancedColumns } from "@/lib/technical-visuals";
import { changeToneClass } from "./card-text";
import { PulseBar } from "./PulseBar";
import styles from "./TechnicalPulse.module.css";

const VERDICTS: readonly VerdictKey[] = ["buy", "hold", "sell"];
/** Dağılımın kart anahtarı: görüş hapı ve yayın damgası taşıyan kart,
    aynı sayfadaki düz şirket kartından ayrı (`cardKey`). */
const CARD_SET = "pulse";
/** Kapak kümelerinin olası sütun tavanları — CSS kap sorgusu sığanı seçer
    (TechnicalPulse.module.css → "KOMPAKT KAPAK"). */
const CELL_CAPS = [4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

/** Görüş süzgecinin radyo kimliği — başlıktaki satırlar `for` ile ona bağlanır. */
export function stanceFilterId(verdict: VerdictKey | "all"): string {
  return `technical-filter-${verdict}`;
}

/**
 * Başlığın görseli — takip listesinin görüşe göre dağılımı.
 *
 * Sayılar tek yerde: oran çubuğunda yazı yok, sayı satırın başında bir kez.
 * Eski yayın şeridinde "AL 5 · TUT 5 · SAT 2" hapları vardı ve hangi hissenin
 * hangi grupta olduğunu söylemiyordu; burada her satır o görüşteki hisselerin
 * logolarını taşıyor ve logo hissenin analizine götürüyor.
 *
 * Satırın görüş etiketi aşağıdaki süzgecin radyosuna bağlı bir `<label>`:
 * basınca liste o görüşe süzülüyor, JavaScript gerekmiyor.
 */
export function TechnicalPulse({
  board,
  pending = [],
  meta,
  t,
  locale,
  quotes,
  variant = "directory",
}: {
  board: readonly TechnicalBoardEntry[];
  /**
   * Takip listesinde olup henüz yayını olmayan semboller.
   *
   * DAĞILIM TAKİP LİSTESİNİN TAMAMINI ANLATIR. Sayı bir süre yalnızca
   * yayımlanmış satırları sayıyordu ve listeye yeni eklenen sembol ilk
   * yayına kadar ekranda hiç görünmüyordu: on beş hisse takip edilirken
   * başlık "12 Hisse" diyordu ve eksik üçü hiçbir yerde yazmıyordu
   * (ölçüldü, 19 Eylül canlı). Bekleyenler kendi satırında duruyor;
   * böylece dört satırın toplamı listenin kendisi kadar.
   */
  pending?: readonly string[];
  meta: Record<string, SymbolMeta>;
  t: Dictionary;
  locale: Locale;
  /**
   * Balonun canlı fiyatı — SAYFANIN KENDİ kotasyon paketi. Yeni bir tur
   * açılmıyor: /teknik-analiz kartların paketini, ana sayfa hareket panelinin
   * paketini veriyor. Pakette olmayan sembol (ya da paket düşmüşse hepsi)
   * fotoğraftaki fiyata ve "Analiz Anında" etiketine düşüyor. Etiket
   * kartla aynı fonksiyondan (`livePriceLabel`): paket bayatsa ya da
   * sembolün işlemi seans gününe ait değilse "Şu An" asla yazılmıyor.
   */
  quotes?: { pack: ProviderResult<Record<string, Quote>>; status: MarketStatus };
  /** `directory`: liste sayfasının başlık görseli — kendi başlığı var ve
      görüş etiketi süzgecin radyosuna bağlı. `panel`: ana sayfa paneli —
      başlığı panelin kendisi taşıyor, süzgeç yok, etiket düz metin. */
  variant?: "directory" | "panel";
}) {
  const filterable = variant === "directory";
  const sharePercent = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { style: "percent", maximumFractionDigits: 0 });
  const groups = VERDICTS.map((verdict) => ({
    verdict,
    rows: board.filter(({ row }) => verdictOf(row.stance) === verdict),
  }));
  /* Bekleyenler bir GÖRÜŞ değil, bir eksik: kendi satırında ve nötr
     tonda duruyor, oran çubuğunda da renksiz bir dilim olarak. */
  const total = board.length + pending.length;
  /* ÇİP YALNIZCA YENİ GÖRÜŞÜ YAZIYOR. Etiket "Tuta Döndü" / "Ala Döndü"
     idi ve şeridin kendi başlığı zaten "Görüşü Değişenler": "döndü" sözcüğü
     aynı şeyi ikinci kez söylüyor, üstelik çipi iki kat uzatıyordu. Sembolün
     yanında tek başına AL/TUT/SAT hem daha kısa hem panonun geri kalanıyla
     aynı dil — dağılım satırları da aynı üç kelimeyi kullanıyor. Değiştiği
     bilgisi şeridin başlığından, yeni görüş çipten okunuyor.

     `stanceChangeLabel` HÂLÂ ÇAĞRILIYOR: bir sembolün burada görünüp
     görünmeyeceğine o karar veriyor (önceki görüş yoksa ya da aynıysa null). */
  const changes = board.flatMap(({ row, previousStance }) => {
    const verdict = verdictOf(row.stance);
    const changed = stanceChangeLabel(verdict, previousStance, t);
    return changed
      ? [{ symbol: row.symbol, verdict, label: verdictLabel(verdict, t), full: changed }]
      : [];
  });

  const changedFull = new Map(changes.map((change) => [change.symbol, change.full]));

  /* KARTIN ORTAK KURGUSU — yayımlanmış ve bekleyen logolar aynı şirket
     kartını açıyor (components/ui/CompanyCard.tsx), yalnızca hap, yedek
     fiyat ve alt künye ayrı. Canlı fiyat varsa o (etiketi
     `livePriceLabel`dan: "Şu An" / "Son Fiyat"), yoksa fotoğraftaki fiyat
     "Analiz Anında" etiketiyle.

     EYLEM DÜĞMESİ YOK, Trend/RSI çipleri de yok: bağlantı logonun kendisi,
     çipleri hemen alttaki kartlar zaten taşıyor. */
  const pack = quotes?.pack;
  const cardExtra = (
    symbol: string,
    verdict: VerdictKey | "pending",
    fallback: { price: number | null; changePct: number | null; foot: string },
  ): CompanyCardExtra => {
    const quote = pack?.ok ? pack.data[symbol] : undefined;
    const liveLabel = quotes && quote ? livePriceLabel(quote, quotes.pack, quotes.status, t) : null;
    return {
      badge: {
        text: verdict === "pending" ? t.technical.pendingLabel : verdictLabel(verdict, t),
        tone: verdict === "pending" ? "bg-surface-sunken text-muted" : verdictPillClass(verdict),
      },
      price:
        quote && liveLabel
          ? {
              value: quote.price,
              changePct: quote.changePct,
              change: quote.change,
              basis: quotes ? datedPrice(quote, quotes.status, locale, liveLabel) : liveLabel,
              live: liveLabel === t.technical.now || liveLabel === t.technical.nowRealtime,
            }
          : { value: fallback.price, changePct: fallback.changePct, basis: t.technical.atAnalysis },
      foot: fallback.foot,
    };
  };
  const cardExtras: Record<string, CompanyCardExtra> = Object.fromEntries([
    ...groups.flatMap((group) =>
      group.rows.map(({ row }) => [
        row.symbol,
        cardExtra(row.symbol, group.verdict, {
          price: row.snapshot.price,
          changePct: row.snapshot.changePct,
          foot: `${formatEtDateCompact(row.sessionDate, locale)} · ${slotLabel(row.slot, t)} · ${editionTime(row.sessionDate, row.slot, locale)}`,
        }),
      ]),
    ),
    ...pending.map((symbol) => [
      symbol,
      cardExtra(symbol, "pending", { price: null, changePct: null, foot: t.technical.pulseAwaiting }),
    ]),
  ]);

  return (
    <section
      className={styles.pulse}
      data-variant={variant}
      aria-labelledby={filterable ? "technical-distribution" : undefined}
      aria-label={filterable ? undefined : t.technical.distribution}
    >
      {filterable && (
        /* BAŞLIK SATIRI ŞERİDİ TAŞIYOR (2 Aralık 2026, sahibinin sözü: "çok
           kötü duruyor, daha kompakt … böyle bir görsellik kabul edilemez").
           Oran şeridi başlığın altında ayrı bir 12 piksellik bant olarak
           duruyordu; artık başlık ile künyenin ARASINDA, aynı satırda: "Görüş
           Dağılımı ▬▬▬▬ 16 Hisse". Kolon bir satır kısaldı ve şerit adıyla
           birlikte okunuyor. Dar kapta şerit kendi satırına iner (CSS,
           `.pulseHead`). Ölçüm TechnicalPulse.module.css → "KOMPAKT KAPAK
           (2 Aralık 2026)". */
        <div className={cn(visuals.visualHeader, styles.pulseHead)}>
          {/* PUNTO SINIFI DEGRADEYİ SEÇİYOR (23 Eylül). Başlık 13 piksel ama
              puntosunu modül CSS'inden alıyordu; ortak kural (globals.css,
              `main h2:is(.text-base…)`) sınıfa baktığı için geniş degradeyle
              basılıyordu ve açık ucu beyazda 3,34:1'di. `text-base` aynı 13
              piksel: sıkı degradeyi alıyor. */}
          <h2 id="technical-distribution" className="text-base">{t.technical.distribution}</h2>
          {total > 0 && (
            <span className={styles.tallyStrip} data-draw aria-hidden="true">
              {[
                ...groups.map((group) => ({ key: group.verdict as string, count: group.rows.length })),
                { key: "pending", count: pending.length },
              ]
                .filter((slice) => slice.count > 0)
                .map((slice, index) => (
                  <i key={slice.key} className="bar-fill" data-verdict={slice.key} style={{ flexGrow: slice.count, "--i": index } as React.CSSProperties} />
                ))}
            </span>
          )}
          <span className={styles.pulseMeta}>
            {plural(total, t.technical.stockCountOne, t.technical.stockCount).replace("{n}", String(total))}
            {/* BOŞ GÖRÜŞ KÜNYEDE (26 Kasım): kümesi basılmayan görüş burada
                bir kez, soluk ("· AL 0"); telefonda sayaç zaten söylüyor (CSS). */}
            {groups.filter((group) => group.rows.length === 0).map((group) => (
              <span key={group.verdict} className={styles.pulseEmptyStance}>
                · {verdictLabel(group.verdict, t)} 0
              </span>
            ))}
            {/* Telefonda logo satırları gizli (CSS, `.pulseRows`); bekleyen
                sayısı o satırda yazıyordu ve kaybolmasın diye buraya iniyor.
                Masaüstünde satır duruyor, künye tekrar etmiyor.
                8 Kasım: görüş satırları ("Bekliyor n" dahil) telefonda da
                görünüyor; künye her genişlikte gizli (CSS), işaret yerinde
                kalıyor ki satırlar bir gün yine gizlenirse geri açılsın. */}
            {pending.length > 0 && (
              <span className={styles.pulsePendingCount}>
                · {t.technical.pendingCount.replace("{n}", String(pending.length))}
              </span>
            )}
            {/* 2 Aralık 2026: başlığın sağındaki grafik ikonu kalktı; yerini
                şerit aldı ve ikon dar kapta şeridin enini yiyordu. */}
          </span>
        </div>
      )}

      {/* HAREKET VERİYİ ÇİZİYOR, SÜSLEMİYOR. Dilimler soldan kendi oranlarına
          uzuyor, satırlar ve logolar sırayla iniyor; ortak hareket sisteminin
          (`MotionExperience`) kancaları, azaltılmış harekette hepsi yerinde.
          26 Kasım: halka YALNIZ PANELDE. Dizinde sayaç + kalın şerit aynı
          payı söylüyor (gerekçe aşağıda, "KAPAĞIN SAĞ KOLONU"). */}
      {!filterable && total > 0 && <div className={styles.pulseDial} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <circle cx="80" cy="80" r="53" className={styles.pulseDialGuide} />
          {[...groups.map((group) => ({ verdict: group.verdict, count: group.rows.length })), { verdict: "pending", count: pending.length }]
            .flatMap((group) => Array.from({ length: group.count }, () => group.verdict))
            .map((verdict, index) => {
              const angle = (index / total * 360 - 90) * Math.PI / 180;
              const end = ((index + .72) / total * 360 - 90) * Math.PI / 180;
              return <path key={index} data-verdict={verdict} data-motion-draw="arc" pathLength="1"
                d={`M${80 + 66 * Math.cos(angle)},${80 + 66 * Math.sin(angle)} A66,66 0 0 1 ${80 + 66 * Math.cos(end)},${80 + 66 * Math.sin(end)}`} />;
            })}
          <circle cx="80" cy="80" r="42" className={styles.pulseDialCore} />
        </svg>
        <span><strong>{total}</strong><small>{t.technical.trackedLabel}</small></span>
      </div>}
      {/* PANELDE HALKA + LEJANT (26 Eylül). Ana sayfa paneli yalnızca düz
          bir oran çubuğu ve logo satırları taşıyordu; "çok düz" bulundu
          (ekran görüntüsüyle bildirildi). Dizindeki halka panele de
          geliyor, yanında her görüşün sayısı ve payı. Sayı satırlarda
          ikinci kez yazılmıyor (CSS, `data-variant="panel"`). */}
      {/* TELEFONDA HALKA YERİNE BİR CÜMLE (29 Eylül, sahibinin isteği:
          "anlamsız, ne ifade ettiği belli değil"). 390'da halka ve lejant
          panelin üçte birini tutuyor ve altındaki logo satırlarının
          söylediğini — kaç hisse hangi görüşte — ikinci kez, açıklamasız
          söylüyordu: on beş dilimli bir halka, ortasında "15 Takipte",
          yanında "%47 / %53". Telefonda halka ve lejant gizli (CSS), sayı
          satır etiketine dönüyor ("AL 7") ve dağılımın NEYİN dağılımı
          olduğunu bu cümle söylüyor. Geniş ekranda halka yerinde. */}
      {!filterable && total > 0 && (
        <p className={styles.pulseNote}>{t.technical.distributionNote.replace("{n}", String(total))}</p>
      )}
      {!filterable && total > 0 && (
        <ul className={styles.pulseLegend} data-motion-stagger>
          {[
            ...groups.map((group) => ({ key: group.verdict, label: verdictLabel(group.verdict, t), count: group.rows.length })),
            { key: "pending" as const, label: t.technical.pendingLabel, count: pending.length },
          ]
            .filter((item) => item.count > 0)
            .map((item) => (
              <li key={item.key} data-verdict={item.key}>
                <span className={item.key === "pending" ? "text-muted" : verdictTextClass(item.key)}>{item.label}</span>
                <b className="numeral">{item.count}</b>
                <small className="numeral">{sharePercent.format(item.count / total)}</small>
              </li>
            ))}
        </ul>
      )}
      {/* ÇUBUK OKUNUYOR (30 Eylül): dilime gelince/dokununca görüş, sayı
          ve pay balonda. Gerekçe `PulseBar`.
          8 Kasım: YALNIZ PANELDE. Dizinde her görüş satırı kendi oran
          çubuğunu taşıyor (aşağıda, `distLegend`); tek çubuk ile satırlar
          aynı payı iki kez çiziyordu. */}
      {!filterable && (
        <PulseBar
          className={styles.pulseBar}
          slices={[
            ...groups.map((group) => ({ key: group.verdict, label: verdictLabel(group.verdict, t), count: group.rows.length })),
            { key: "pending", label: t.technical.pendingLabel, count: pending.length },
          ].map((slice) => ({
            ...slice,
            countLabel: plural(slice.count, t.technical.stockCountOne, t.technical.stockCount).replace("{n}", String(slice.count)),
            share: total > 0 ? sharePercent.format(slice.count / total) : "",
          }))}
        />
      )}

      {/* ÇUBUĞUN ANAHTARI (25 Ekim) — dizinde telefonda satırlar gizliyken
          çubuğun dilimlerini adlandırıyordu; renk tek başına anlam taşımaz.
          8 Kasım: anahtar kalktı, çünkü görüş satırları (hap + sayı + pay +
          çubuk) artık TELEFONDA DA görünüyor; yalnız logoları gizli. Aynı
          ilke, daha doğrudan: her çubuğun adı kendi hapında. */}

      {/* (26 Kasım'da yerini aşağıdaki "KAPAĞIN SAĞ KOLONU" düzenine bıraktı;
          kayıt olarak duruyor.)
          GÖRÜŞ SATIRLARI (8 Kasım, sahibinin isteği: "daha görsel, alanı daha
          iyi kullanacak şekilde"). Eski satırlarda etiket düz renkli metindi
          ("TUT 5"), logolar 32 piksel ve serbest sarıyordu: 1440'ta 11 logoluk
          SAT satırı 10 + 1 diye kırılıp ONDAS'ı tek başına alt satıra
          bırakıyordu (sahibinin ekranı; önizlemede 8 + 3). Şimdi:
            · ETİKET `VerdictPill` — sitenin tek görüş hapı (CLAUDE.md).
            · SAYI + PAY + ORAN ÇUBUĞU: kulvar üstünde 5 piksellik şerit,
              renk görüşün kendi tonu. Pay takip listesinin tamamına göre
              (bekleyenler dahil), halkayla aynı payda.
            · LOGO IZGARASI DENGELİ: sütun sayısı sunucuda, satırlar eşit
              dolacak biçimde (`balancedColumns`: 11 → 6 + 5, 16 → 8 + 8);
              hücre en çok 44 piksel ve karo hücreye göre küçülüyor, yani
              hiçbir genişlikte tek logo sarkmıyor. Ölçüm .tmp-teknik.mjs,
              rapor: 1440'ta logo 44 piksel (eskiden 32).
            · BOŞ GÖRÜŞ DE BİR SATIR. "AL 0" eskiden hiç basılmıyordu ve
              okuyucu AL'ın yokluğunu ancak saymayı bilirse görüyordu; şimdi
              hap soluk ve şeridin yerinde bir cümle.
          Görüş hapı aşağıdaki süzgecin radyosuna bağlı bir `<label>` (boş
          görüşün radyosu yok, orada düz metin). */}
      {/* KAPAĞIN SAĞ KOLONU (26 Kasım, sahibinin isteği: "sağdaki görüş
          analizi kısmı çok kötü olmuş, düzelt, o alanı doğru kullan; sağ-sol
          dengesine dikkat et"). 8 Kasım düzeninde (yukarıdaki satırlar)
          kolon soldaki kolonun boyuna geriliyor, içerik ortalanıyordu:
          canlıda (AL 0, TUT 6, SAT 10) başlık ile ilk satır arasında ~90
          piksel ölü bant, halka ("16 Takipte") solda tek başına, logolar
          ADSIZ 44'lük karolar ve kolonun sağ yarısı boştu; "AL 0 · Bu
          yayında AL görüşü yok" bir satır tutuyordu. Şimdi üç kat, ana
          sayfa Teknik Analiz panelinin diliyle (`TechnicalPanelView`):
            1. SAYAÇ: AL / TUT / SAT (+ Bekliyor) — kolonun en büyük puntosu
               en anlamlı değerde; boş görüş yerinde ama soluk ("AL 0"),
               ayrı bir satır ve cümle tutmuyor.
            2. KALIN ŞERİT (12 piksel): halkanın söylediği pay, tek çizgide
               ve sayaçla aynı sırada. Halka kalktı: sayaç aynı sayıyı
               söylüyordu ve halka kolonun sol üçte birini boş bırakıyordu.
            3. KÜMELER: solda görüş hapı (süzgecin radyosuna bağlı
               `<label>`), sağda logo + SEMBOL + GÜNÜN YÜZDESİ hücreleri;
               hücre analize gider, üstüne gelince şirket kartı açılır.
               Boş görüşün kümesi hiç basılmıyor. Bekleyenler tek künye
               satırı (yayını yok, yüzdesi yok).
          Yüzde KARTIN KURALIYLA (`cardExtra`): seans sürerken sayfanın
          paketindeki anlık değişim ("Şu An"), değilse yayının fotoğrafı
          (`snapshot.changePct`; yazma ucu seans işlemi değilse null yazar →
          "–"). Böylece kapak ile hemen alttaki şirket kartı aynı hissenin iki
          ayrı yüzdesini göstermiyor. Ölçüm TechnicalPulse.module.css →
          "KAPAĞIN SAĞ KOLONU". */}
      {filterable && total > 0 && (
        <>
          {/* Sayaç YALNIZ TELEFONDA (CSS): orada kümeler gizli ve sayıları
              o söylüyor. Geniş ekranda sayı kümenin başında, hapın altında;
              ayrı bir sayaç satırı kolonu 70 piksel uzatıyordu (canlı biçim,
              1440: sağ 465 / sol 395). */}
          <dl className={styles.tallyCounts} aria-label={t.technical.distribution}>
              {[
                ...groups.map((group) => ({ key: group.verdict, label: verdictLabel(group.verdict, t), count: group.rows.length })),
                ...(pending.length > 0 ? [{ key: "pending" as const, label: t.technical.pendingLabel, count: pending.length }] : []),
              ].map((item) => (
                <div key={item.key} data-verdict={item.key} data-empty={item.count === 0 || undefined}>
                  <dt>{item.label}</dt>
                  <dd className="numeral">
                    {item.count}
                    {item.count > 0 && <small>{sharePercent.format(item.count / total)}</small>}
                  </dd>
                </div>
              ))}
          </dl>
          {/* Şerit 2 Aralık 2026'dan beri başlık satırında (yukarıda). */}
          {/* SÜTUN ENİ KÜMELER ARASINDA ORTAK: her küme kendi sayısıyla
              dengeli sarar (`--cols`), ama hücre eni en kalabalık kümenin
              sütun sayısından (`--cols-max`): 1100'de 5'li ve 4'lü küme farklı
              enlerde diziliyor, sütunlar alt alta düşmüyordu. */}
          {/* 2 Aralık 2026: sütun sayısı artık kabın eninden (CSS kap
              sorgusu, `.cellsHost`); sunucu her olası tavan için dengeli
              sütun sayısını yazıyor (`--c4` … `--c12`), CSS sığanı seçiyor.
              Hücre eni tavandan (`--cap`), yani kümelerin karoları yine alt
              alta aynı sütunlarda. `--cols-max` kalktı. */}
          <div className={styles.clusters}>
            {groups
              .filter((group) => group.rows.length > 0)
              .map((group) => {
                const label = verdictLabel(group.verdict, t);
                const count = group.rows.length;
                return (
                  <section key={group.verdict} className={styles.cluster} data-verdict={group.verdict} aria-label={`${label} · ${plural(count, t.technical.stockCountOne, t.technical.stockCount).replace("{n}", String(count))}`}>
                    <label htmlFor={stanceFilterId(group.verdict)} className={styles.clusterHead}>
                      <VerdictPill verdict={group.verdict} label={label} size="md" />
                      <span className={styles.clusterCount}>
                        <b className="numeral">{count}</b>
                        <small className="numeral">{sharePercent.format(count / total)}</small>
                      </span>
                    </label>
                    {/* Sütun sayısı sunucuda, satırlar dengeli: en çok 5
                        (10 → 5 + 5). 1 Aralık 2026: geniş kolonun tavanı 7 → 5;
                        hücre 48 piksellik logo taşıyor, yedi sütun ona yetmiyor
                        (gerekçe ve ölçüm TechnicalPulse.module.css →
                        "KAPAĞIN SAĞ KOLONU, İRİ HÜCRE"). */}
                    {/* 2 Aralık 2026: tavan 5 → kabın sığdırdığı (1440'ta 9–10);
                        hücre çerçevesiz, logo 36. Gerekçe CSS → "KOMPAKT KAPAK". */}
                    <div className={styles.cellsHost}>
                    <ul
                      className={styles.cells}
                      style={Object.fromEntries(CELL_CAPS.map((cap) => [`--c${cap}`, balancedColumns(count, cap)])) as React.CSSProperties}
                    >
                      {group.rows.map(({ row }) => {
                        const change = cardExtras[row.symbol]?.price?.changePct ?? null;
                        const changed = changedFull.get(row.symbol);
                        return (
                          <li key={row.symbol}>
                            <Link
                              href={technicalHref(row.symbol)}
                              prefetch={false}
                              className={styles.cell}
                              aria-label={`${row.symbol} · ${meta[row.symbol]?.name ?? row.symbol} · ${label}${changed ? ` (${changed})` : ""}${change === null ? "" : ` · ${formatPercent(change, locale)}`}`}
                              data-cc={cardKey(row.symbol, CARD_SET)}
                              data-changed={changed ? "" : undefined}
                            >
                              <span className={styles.cellLogo}>
                                <LogoTile symbol={row.symbol} logoUrl={meta[row.symbol]?.logoUrl ?? null} size="lg" />
                              </span>
                              <b>{row.symbol}</b>
                              <span className={cn("numeral", styles.cellChange)} data-tone={change === null || change === 0 ? undefined : change > 0 ? "up" : "down"}>
                                {change === null ? "–" : formatPercent(change, locale, 1)}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    </div>
                  </section>
                );
              })}
            {/* KÜMELERİN DİBİ TEK SATIR (1 Aralık 2026): solda bekleyenler,
                sağda görüşü değişenlerin anahtarı. Görüşü Değişenler dizinde
                ayrı bir çip satırıydı: aynı logolar 22 piksellik ikinci
                kopyalarıyla bir kez daha diziliyor ve kolonu 1440'ta 1–2 satır
                (55–110 piksel) uzatıyordu; yeni görüş zaten hücrenin kümesi.
                Şimdi değişen hücrenin logosunda yayının imi (şeritteki "Son
                Yayın" tonu), anahtarı burada; tam cümle ("Tuta Döndü")
                hücrenin erişilebilir etiketinde. Ana sayfa paneli çip
                satırını korur. Dar kapta bekleyenlerin adı susar, sayısı
                başlık künyesine çıkar (CSS); adları panonun altındaki
                künyede de yazıyor (page.tsx → `pendingNote`). */}
            {(pending.length > 0 || changes.length > 0) && (
              <div className={styles.clusterFoot}>
                {pending.length > 0 && (
                  <p className={styles.clusterPending}>
                    <span className={styles.distPending}>{t.technical.pendingLabel}</span>
                    <span className={styles.pendingSymbols}>
                      {pending.map((symbol, index) => (
                        <span key={symbol}>
                          {index > 0 && " · "}
                          <Link
                            href={technicalHref(symbol)}
                            prefetch={false}
                            aria-label={`${symbol} · ${meta[symbol]?.name ?? symbol} · ${t.technical.pendingLabel}`}
                            data-cc={cardKey(symbol, CARD_SET)}
                          >
                            {symbol}
                          </Link>
                        </span>
                      ))}
                    </span>
                  </p>
                )}
                {changes.length > 0 && (
                  <span className={styles.changedKey}>
                    <i aria-hidden />
                    {t.technical.changesLabel} <b className="numeral">{changes.length}</b>
                  </span>
                )}
              </div>
            )}
          </div>
          <p className={styles.cellNote}>{t.technical.pulseChangeNote}</p>
        </>
      )}
      {!filterable && <div className={styles.pulseRows} data-motion-stagger>
        {groups
          .filter((group) => group.rows.length > 0)
          .map((group) => (
            <div key={group.verdict} className={styles.pulseRow}>
              <span className={cn(styles.pulseStance, styles.pulseStanceStatic, verdictTextClass(group.verdict))}>
                {verdictLabel(group.verdict, t)}
                <b>{group.rows.length}</b>
              </span>
              {/* BALON BURADA, KARTTA DEĞİL. Kimlik balonu 22 Eylül'e kadar
                  /teknik-analiz kartlarının başlığında açılıyordu; kart kimliği zaten
                  gösteriyor ve balon aynı bilgiyi ikinci kez veriyordu. Logo
                  ise yalnızca bir resim — okuyucu dağılımda bir hisseyi
                  ararken adı, sektörü ve fiyatı burada istiyor.

                  FİYAT SAYFANIN PAKETİNDEN (`quotes`). Balon bir süre
                  fotoğraftaki fiyatı yazıyordu: /teknik-analiz 1440'ta balon
                  "Analiz Anında 1.081,31 $", hemen altındaki MU kartı
                  "Şu An 1.081,58 $" diyordu — aynı ekranda aynı hissenin iki
                  fiyatı, iki kaynaktan. */}
              <div className={styles.pulseLogos} data-motion-stagger>
                {group.rows.map(({ row }) => {
                  const company = meta[row.symbol];
                  return (
                    <Link
                      key={row.symbol}
                      href={technicalHref(row.symbol)}
                      prefetch={false}
                      className={styles.pulseLogo}
                      aria-label={`${row.symbol} · ${company?.name ?? row.symbol} · ${verdictLabel(group.verdict, t)}`}
                      data-cc={cardKey(row.symbol, CARD_SET)}
                    >
                      <LogoTile symbol={row.symbol} logoUrl={company?.logoUrl ?? null} size="sm" />
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        {pending.length > 0 && (
          <div className={styles.pulseRow}>
            <span className={cn(styles.pulseStance, styles.pulseStanceStatic, styles.pulseStancePending)}>
              {t.technical.pendingLabel}
              <b>{pending.length}</b>
            </span>
            <div className={styles.pulseLogos} data-motion-stagger>
              {/* Bekleyenin balonu da aynı: kimlik, sektör, varsa canlı fiyat.
                  Görüş hapı nötr ("Bekliyor"), damga yerine bir cümle —
                  yayını olmayan bir hisse için tarih uydurulmuyor. Yerel
                  `title=` kalktı: özel balonun yanında tarayıcının kendi
                  ipucu da açılıp ikisi üst üste biniyordu. */}
              {pending.map((symbol) => (
                <Link
                  key={symbol}
                  href={technicalHref(symbol)}
                  prefetch={false}
                  className={cn(styles.pulseLogo, styles.pulseLogoPending)}
                  aria-label={`${symbol} · ${meta[symbol]?.name ?? symbol} · ${t.technical.pendingLabel}`}
                  data-cc={cardKey(symbol, CARD_SET)}
                >
                  <LogoTile symbol={symbol} logoUrl={meta[symbol]?.logoUrl ?? null} size="sm" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>}

      {changes.length > 0 && (
        <div className={styles.pulseChanges}>
          <span>{t.technical.changesLabel}</span>
          {changes.map((change) => (
            <Link
              key={change.symbol}
              href={technicalHref(change.symbol)}
              prefetch={false}
              className={styles.pulseChange}
            >
              {/* Tam cümle ("Tuta Döndü") çipten kalktı ama kaybolmadı:
                  ekran okuyucuya duruyor. Yerel `title=` ipucu 22 Eylül'de
                  kalktı — dağılımın özel balonuyla aynı ekranda ikinci,
                  biçimsiz bir ipucu dili açıyordu. */}
              <LogoTile symbol={change.symbol} logoUrl={meta[change.symbol]?.logoUrl ?? null} size="xs" card={cardKey(change.symbol, CARD_SET)} />
              {change.symbol}
              <span className={changeToneClass(change.verdict)}>{change.label}</span>
              <span className="sr-only">{change.full}</span>
            </Link>
          ))}
        </div>
      )}
      {/* Kartların verisi — fiyat SAYFANIN paketinden (`quotes`), yeni tur yok. */}
      <CompanyCards
        symbols={Object.keys(cardExtras)}
        quotes={pack?.ok ? pack.data : null}
        stale={pack?.ok === true && Boolean(pack.stale)}
        names={meta}
        status={quotes?.status}
        set={CARD_SET}
        extras={cardExtras}
      />
    </section>
  );
}
