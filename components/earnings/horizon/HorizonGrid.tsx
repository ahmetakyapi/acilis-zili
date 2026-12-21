"use client";

import { Suspense, use, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Clock, MoonStars, Sun, SunHorizon } from "@phosphor-icons/react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { buttonClass, LogoTile } from "@/components/ui/primitives";
import { KarneStrip } from "@/components/earnings/KarneStrip";
import { karneSlots, type DayResult, type KarneMark, type KarneSlot, type TileTier } from "@/lib/earnings-horizon";
import { selectedTile, WINDOWS, type ReportWindow, type windowPreview } from "./selection";
import styles from "./EarningsHorizon.module.css";

/**
 * Ufkun etkileşimli katmanı: ızgara + okuma satırı. Veri sunucuda
 * biçimlenip geliyor (`EarningsHorizon`); burada yalnız SEÇİM durumu var.
 *
 * Karo bir düğme: fareyle üstüne gelmek, klavyeyle odaklamak ya da
 * dokunmak onu seçiyor ve alttaki okuma satırı (`aria-live`) o şirketin
 * gelir ve EPS beklentisini, piyasa değerini ve karnesini yazıyor. Balon
 * değil satır: telefonda karo ekranın kenarındayken balon taşıyordu ve
 * dokunmatikte "üstüne gelme" yok; satır her iki durumda aynı yerde.
 * Seçim sayfayı kaydırmıyor (`aria-pressed` değişiyor, odak karoda).
 *
 * Karne bir SÖZ (`use`): sayfa sağlayıcıyı beklemeden basılıyor, her
 * karonun kare satırı kendi `Suspense`inde aynı yükseklikte bir yedekle
 * duruyor ve veri gelince yerine oturuyor.
 *
 * KART TURU (25 Ekim, üçüncü tur). Sahibinin sözü: "çok daha görsel ve
 * daha okunaklı; logolar, kartlar kompakt; bazı yerler çok uzun kalmış".
 * Ölçülen sorunlar (1440, TR): iki boy karo (56 / 40) hücrede dağınıktı ve
 * tek büyük karo satırı 155 piksele çıkarıyordu; karo altındaki 2
 * piksellik çentikler okunmuyordu; okuma satırı telefonda 308 piksel.
 * Şimdi: her hücre dört sütunlu düzenli bir kart ızgarası, karolar tek boy
 * (büyük şirket çerçeveyle ve başta), karonun TAMAMI (logo, sembol, dört
 * kare) tek düğme; karne dört okunur kare (dolu = aşıldı, boş = aşılmadı,
 * soluk = veri yok). Ölçüm `EarningsHorizon.module.css` başında.
 *
 * LOGO TURU (6 Kasım, sahibinin sözü: "beklenti 3 çeyrekte aşılmış ama 4
 * gibi gözüküyor; logolar daha güzel gözüksün, kolay seçilsin, alanı güzel
 * kullanalım"). Masaüstünde hücre dört sütun kaldı, logo 32 → 40 (kartın
 * iç boşluğu daraldı); aşılmadı parçası kırmızı; logonun köşesindeki sonuç işareti
 * zeminli rozet. Ölçüm ve gerekçe CSS'te ("AŞILMADI KIRMIZI", `.result`)
 * ve `CELL_MAX_SLOTS` yorumunda.
 *
 * TELEFON KARTLARI (27 Ekim, sahibinin isteği: "mobilde kartlar daha
 * okunaklı, daha görsel; en kritik olanlar daha okunaklı ve görsel bir
 * temada"). Masaüstünün 46 piksellik ikon ızgarası telefonda da aynıydı:
 * 12,5 piksellik sembol ve 6 piksellik kareler, MSFT ile FTNT aynı ağırlıkta.
 * 1180'in altında hücre iki kademe: hücrenin ilk dört BÜYÜK karosu
 * (`tileTierOf`) ve pencerenin en büyük ikisi "öne çıkan" kart — logo 40, sembol, ad,
 * piyasa değeri ve karne; kalanlar üç sütunlu yatay kart (logo, sembol,
 * kareler). Tek sayıda öne çıkanın sonuncusu tam satır, boşluk kalmasın.
 * Masaüstü ızgarası değişmedi (ad ve değer orada `display: none`).
 *
 * TAŞMA TURU (31 Ekim, sahibinin sözü: "bazı yerler taşmış, böyle kabul
 * edilemez"). 1440'ta ölçülenler: eksen sütunu 104 piksel sabitti ve
 * "Kapanış Sonrası" hapı pazartesiye 23 piksel biniyordu; saati belirsiz
 * satırında kart başka biçimdeydi (yatay 104×44, öteki satırlar dikey
 * 50×68); dört 6 piksellik kare uzaktan nokta gibi okunuyordu. Şimdi eksen
 * `max-content`, her satırda tek kart biçimi (logo hep `md`), karne
 * kartın genişliğinde dört parçalı ince şerit. Ölçüm CSS'te.
 */

export type HorizonTile = {
  symbol: string;
  name: string;
  logoUrl: string | null;
  /** Kenar oranı 0…1 (`tileScale`): gün değişince ilk seçilecek karo. */
  scale: number;
  /** Büyük şirket çerçeveli karo (`tileTierOf`); boy herkes için aynı. */
  tier: TileTier;
  capText: string | null;
  /** Piyasa değeri / çizilen en büyük şirketin değeri (doğrusal, 0…1);
      satırın kalın ölçek şeridi. Değer bilinmiyorsa null (şerit yok). */
  capShare: number | null;
  revenueText: string | null;
  epsText: string | null;
  epsActualText: string | null;
  surprise: "beat" | "miss" | "inline" | null;
  whenText: string;
  lane: ReportWindow;
  laneText: string;
  /** Pencereyi sınırlayan zil ("Kapanış 00:00 TR"); saati belirsizde null. */
  clockText: string | null;
  watched: boolean;
  href: string;
  analysisHref: string | null;
  label: string;
};

export type HorizonDay = {
  date: string;
  weekday: string;
  /** "Çar" — telefondaki gün seçicinin adı. */
  short: string;
  /** Günün TÜM açıklayanları (karolar yalnız kayda değerler). */
  count: number;
  dayNumber: string;
  month: string;
  state: "past" | "today" | "ahead";
  closed: boolean;
  countText: string;
  /** Günün tüm açıklayanları / haftanın en kalabalık günü. */
  density: number;
  /** Haftanın en kalabalık günü (`peakDay`): başlıkta "Zirve" rozeti. */
  peak: boolean;
  /** Güne özel kapanış zili, yarım günlerde her iki dilimde de erken. */
  close: string;
  closeAlt: string;
  lanes: Record<ReportWindow, HorizonTile[]>;
  preview: Record<ReportWindow, ReturnType<typeof windowPreview>>;
  /** "+N" çipinin gittiği yer: o günün tam listesi. */
  moreHref: string;
  /** Günün açıklanan sonuçları (`dayResult`): şerit aşan/aşamayan payıyla bölünür. */
  result: DayResult;
  /** Başlıktaki sonuç künyesi ("12 Aştı", "4 Aşamadı"); açıklanan yoksa null. */
  resultText: { beat: string; miss: string; label: string } | null;
};

export type HorizonLane = {
  key: ReportWindow;
  title: string;
  clock: string | null;
  clockAlt: string | null;
};

type Labels = {
  revenueEstimate: string;
  epsEstimate: string;
  marketCap: string;
  reported: string;
  beatRecord: string;
  beatRecordLine: string;
  peak: string;
  peakLabel: string;
  beatRecordAll: string;
  beatRecordNone: string;
  beatCount: string;
  noKarne: string;
  companyPage: string;
  analysis: string;
  marketClosed: string;
  emptyDay: string;
  today: string;
  pickDay: string;
  more: string;
  moreUnit: string;
  list: string;
  dayList: string;
  dayAll: string;
  closedShort: string;
};

type Karne = Promise<Record<string, KarneMark[]>>;

const DAY_ID = "bilanco-ufku-gun";
const READOUT_ID = "bilanco-ufku-ayrinti";

/* HAFTA DEĞİŞİMİNİN YÖNÜ (10 Kasım, görsel kalite turu). Izgara hafta
   değişince `key` ile yeniden kuruluyor ve 4 piksel aşağıdan beliriyordu:
   ileri de geri de aynı hareket, okur hangi yöne gittiğini hareketten
   okuyamıyordu. Şimdi yeni hafta GELDİĞİ yönden kayıyor (sonraki hafta
   sağdan, önceki soldan; 14 piksel + saydamlık, CSS `weekIn`).
   Önceki hafta modül değişkeninde: bileşen yeniden kurulduğu için durumda
   tutulamaz. Yalnız İSTEMCİDE ve yerleşim efektinde yazılıyor — sunucuda
   modül değişkeni istekler arası ortak olurdu ve işaretleme sunucu
   çıktısına sızıp hidrasyonu bozardı. */
let lastMonday: string | null = null;
/* Pencere ikonu gün listesinin saat karosuyla aynı (`EarningsCalendar` →
   `WHEN_ICON`): telefonda şerit başı çerçeveli çip değil, ikon + ad + zil. */
const LANE_ICON: Record<ReportWindow, typeof Clock> = { bmo: SunHorizon, dmh: Sun, amc: MoonStars, other: Clock };

export function HorizonGrid({
  days,
  lanes,
  karne,
  initial,
  initialDay,
  labels,
  monday,
}: {
  /** Ufkun haftası — geçişin yönü bundan (bkz. `lastMonday`). */
  monday?: string;
  days: HorizonDay[];
  lanes: HorizonLane[];
  karne: Karne;
  initial: string | null;
  /** Telefonda açık gün — cümlenin andığı zirve günü. */
  initialDay: string | null;
  labels: Labels;
}) {
  const [selected, setSelected] = useState<string | null>(initial);
  const [activeDay, setActiveDay] = useState<string | null>(initialDay ?? days[0]?.date ?? null);
  const gridRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!monday) return;
    const previous = lastMonday;
    lastMonday = monday;
    if (previous && previous !== monday && gridRef.current) gridRef.current.dataset.from = monday > previous ? "next" : "prev";
  }, [monday]);
  const day = days.find((item) => item.date === activeDay) ?? days[0];
  const current = selectedTile(day, selected);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  /* Önceki yerleşimlerin karar ve ölçümleri (13 Aralık değişikliği aşağıda). */
  /* TELEFONDA TEK GÜN (25 Ekim). Beş gün alt alta 390'da 2.679 piksel
     tutuyordu (ölçüldü) — kart duvarının yerine gelen görsel kendisi bir
     duvar olmuştu. Telefonda haftanın şekli gün seçicide (gün başına sayı
     ve yoğunluk çizgisi) ve altında seçili günün iki penceresi; 1180
     pikselden geniş ekranda seçici gizli, beş gün yan yana. Gün değişince o günün en büyük
     karosu seçiliyor ki okuma satırı başka günü anlatmasın. */
  const pickDay = (item: HorizonDay, tile?: HorizonTile) => {
    if (item.date === activeDay && !tile) return;
    setActiveDay(item.date);
    setSelected((tile ?? selectedTile(item))?.symbol ?? null);
  };

  /* IZGARA VERİNİN ŞEKLİNDE (10 Kasım 2026, sahibinin sözü: "boş günler
     olunca kötü duruyor; orayı çok güzel ele almak lazım, her şekle uygun
     olmalı"). Beş eşit gün × üç sabit satır vardı: karosuz cuma 229×395
     piksellik gri alan, on karolu pazartesi iki sıraya sıkışık, boş dilim
     "Yok" yazılı kutu. Şimdi (≥1180):
       - Sütun HATLARI karo birimi: gün, `columns` kadar birim kaplar
         (`horizonShape`), gün kutusu ve hücreleri bu hatları `subgrid` ile
         paylaşır, yani her karo aynı genişlikte ve seyrek haftada birim
         kendiliğinden genişler (karo zengin karta döner, CSS kap sorgusu).
       - Karosuz gün dar, çerçeveli bir ŞERİT: gün, ölçer, sayı. Tam tatil
         taralı. Hafta beş günüyle yerinde, yer kaplamadan.
       - Haftada hiç dolmayan pencerenin satırı yok (sunucu `lanes`i süzer).
       - Günün yoğunluğu başlıktaki dikey ÖLÇER: eşit olmayan sütunlarda
         yatay şerit yanlış okunurdu (oran × farklı genişlik); dikey ölçer
         beş günde aynı boyda, yan yana haftanın ritmi.
     Telefon ve tablet (gün seçici + tek gün) aynı veriyi okur; ölçer
     seçicide de aynı çizim. Ölçüm `EarningsHorizon.module.css` sonunda.
     1 Aralık 2026: sütun hatları aynı mekanizma, ama sunucu her güne EŞİT
     birim veriyor (`balancedShape`; gerekçe `EarningsHorizon.tsx` →
     "DENGELİ GÜNLER"); dikey ölçer yerine kalın yatay şerit (`DayBar`). */
  /* Önceki yerleşimlerdeki ölçüm ve kararlar. */
  /* SAYI KOYU, BİRİM SOLUK (10 Kasım): "307 Şirket" tek ağırlıkta 12
     pikseldi; sayılar birimleriyle aynı gürültüde okunuyordu. Sayı
     `day.count`, metnin kalanı sözlükteki kalıptan (sıra dile göre
     değişebilir). Sayı o günün tam listesine bağlantı: karosuz günde
     tek çıkış yolu bu. */
  /* 1 Aralık: birimin yanında yön oku — sayfa içi liste aşağı, Haftalık
     sekme dışarı; bağlantının nereye gittiği çizimde de okunur. */
  /* SEÇİCİ HAFTANIN RİTMİ (1 Aralık 2026): gün + numara üstte,
     günün bilanço sayısı en büyük punto, dipte kalın yatay şerit
     (sağ kenardaki dikey ölçerin yerine — arayuz.md "Büyüklük
     KALIN YATAY ŞERİTLE okunur"). Beş kutu yan yana bir çubuk
     grafiği gibi okunur. */
  /* Sol eksen yalnız geniş ekranda; her hücrede aynı ad dar ekranda
     görünür, geniş ekranda ekran okuyucuya kalır. */
  /* GÜN BAŞLIĞI: solda ölçer, yanında numara + ad (dar sütunda
     kısa ad) ve rozet (bugün / zirve), altında günün tüm
     açıklayanlarının sayısı. Başlık kendi genişliğine göre
     dizilir (kap sorgusu): gün iki birimlik de olabilir, on dört
     birimlik de. */
  /* GÜN BAŞLIĞI HAFTANIN RİTMİ (1 Aralık 2026): dikey ölçer
     yerine başlığın dibinde kalın yatay şerit (12 piksel, satırın
     kahramanı) ve sayı display puntoda. Sütunlar artık eşit, beş
     şerit aynı genişlikte kulvarda yan yana: zirve tek bakışta.
     Açıklanan günde şerit aşan / aşamayan payıyla bölünür ve
     altında künyesi yazar (renk tek taşıyıcı değil: ▲/▼). */
  /* Dar başlıkta tam ad yerine kısa ad (CSS kap sorgusu
     birini gösterir, öteki `display: none`). */
  /* Rozetler ayrı satırlarda (bugün adın, zirve sayının
     yanında): ikisi aynı güne düşünce gün adı kırpılmasın. */
  /* KAROSUZ GÜN. Geniş ekranda şeridin kendisi cevap (başlıktaki
     sayı bağlantı); bu satır yalnız telefonda ve tablette, gün
     seçiciden o gün açıldığında: tek satır + günün tam listesi.
     Sahne yok: panel içi boş durum kuralı. */
  /* "+N" çipi tek düğüm, iki yerde: karolu hücrede son yuvada;
     karosuz pencerede telefonda/tablette pencere başlığının
     sağ ucunda (29 Kasım: tek "+2" için 52 piksellik ayrı bir
     satır açılıyordu). Geniş ekranda başlık yok, çip yuvada. */
  /* "+N" ANLAMLI (1 Aralık 2026). Gri "+9" hapı ne saydığını ve
     nereye gittiğini söylemiyordu. Şimdi sayı + birim ("+9
     Şirket") + yön oku (sayfa içi liste ↓, Haftalık sekme ↗),
     etkileşim mavisinde: karolu hücrede karo yuvasını dolduran
     kart, karosuz pencerede sembol satırının sonunda hap. */
  /* ŞERİT BAŞI SAAT KAROSU DİLİNDE (29 Kasım, Tur 9):
     çerçeveli çip + "~16:00" yerine ikon, pencerenin adı
     ve onu sınırlayan zil ("Açılış 17:30 TR"); gerekçe
     EarningsHorizon.tsx → "PENCERE SAATİ ZİLLE". */
  /* Karosu olmayan pencere de "+N"ini basar (24 Kasım):
     "133 Şirket" yazan günde boş satır kalmasın. */
  /* KAROSUZ PENCERE (1 Aralık): yalnız "+3" hapı duran
     hücre ölü görünüyordu. Penceredeki en büyük üç
     şirketin sembolü + listeye giden "+N" hapı. */
  /* Boş değer sitenin her yerinde "–" (10 Kasım tutarlılık
     denetimi; ortalanmış gri "Yok" kalktı). Ekran
     okuyucu sözcüğü duyar. */
  /** Hiçbir penceresinde karo da "+N" de olmayan açık gün (takvimde o gün
     açıklayan yok): pencere satırları yerine tek satır. */
  /* 87 açıklamalı haftada 30 şirketli pazartesi ile 4 şirketli cuma
     aynı yüksekliğe zorlanınca üç seans boyunca boş hücreler kaldı.
     Günün yoğunluğu beş eşit genişlikte okunur, seansları yalnız seçili
     gün kaplar. Önizlemenin ilk üç logosu piyasa büyüklüğü sırasındadır.
     Klavye ve dokunma aynı seçimi yapar, okuma şeridi o günü izler. */
  if (!day) return null;
  const visible = lanes.filter(({ key }) => day.preview[key].count > 0);
  const dayTiles = WINDOWS.flatMap((key) => day.lanes[key]).sort((a, b) => b.scale - a.scale);
  const dayInPage = day.moreHref.startsWith("#");
  const DayArrow = dayInPage ? ArrowDown : ArrowUpRight;
  const dayAllBody = <>
    <span>{labels.dayAll}</span>
    <span className={`figure ${styles.dayAllCount}`}>{day.countText}</span>
    <DayArrow size={14} weight="bold" aria-hidden />
  </>;
  /* 13 Aralık: Beş gün aynı anda açık. Üstteki seçim yalnız alttaki
     seans dökümünü ve okuma bandını değiştirir. Her sütunun kendi
     bağlantısı tam gün listesine gider. Seçili şirketi tarih + sembolle
     eşleştir, iki ayrı güne aynı sembol gelse de tek seçim kalsın. */
  return (
    <div className={styles.grid} ref={gridRef}>
      {/* TATİL DAR (21 Aralık 2026, sahibinin sözü: "gereksiz boşluklar").
          Tam tatil günü beş eşit sütundan biriydi: 1440'ta ~330 piksellik
          boş alan, içinde yalnız "Tatil". Şimdi kapalı gün içerik kadar dar
          (taralı şerit, en az 64 piksel, açık günün ~üçte biri), açık
          günler kalan genişliği paylaşır. */}
      <div className={styles.picker} role="group" aria-label={labels.pickDay}
        style={{ gridTemplateColumns: days.map((item) => item.closed ? "minmax(64px, .35fr)" : "minmax(0, 1fr)").join(" ") }}>
        {days.map((item, index) => {
          const preview = WINDOWS.flatMap((key) => item.lanes[key]).sort((a, b) => b.scale - a.scale);
          const chosen = item.date === day.date;
          const remaining = item.count - preview.length;
          const laneCounts = WINDOWS.filter((key) => item.preview[key].count > 0);
          const listName = labels.dayList.replace("{day}", item.weekday).replace("{count}", String(item.count));
          const inPage = item.moreHref.startsWith("#");
          const Arrow = inPage ? ArrowDown : ArrowUpRight;
          const listBody = <>
            {remaining > 0
              ? <span>{labels.more.replace("{count}", String(remaining))}<span className={styles.moreUnit}> {labels.moreUnit}</span></span>
              : <span className={styles.listLabel}>{labels.list}</span>}
            <Arrow size={14} weight="bold" aria-hidden />
          </>;
          return (
            <div className={styles.column} key={item.date} data-closed={item.closed || undefined}>
            <button
              ref={(button) => { buttons.current[index] = button; }}
              type="button"
              className={styles.pick}
              aria-pressed={chosen}
              aria-label={[item.weekday, item.dayNumber, item.month, item.closed ? labels.marketClosed : item.countText,
                item.state === "today" && labels.today, item.peak && labels.peakLabel, item.resultText?.label].filter(Boolean).join(", ")}
              aria-controls={`${DAY_ID} ${READOUT_ID}`}
              data-state={item.state}
              data-peak={item.peak || undefined}
              onClick={() => pickDay(item)}
              onKeyDown={(event) => {
                const next = event.key === "ArrowRight" ? (index + 1) % days.length
                  : event.key === "ArrowLeft" ? (index + days.length - 1) % days.length
                    : event.key === "Home" ? 0
                      : event.key === "End" ? days.length - 1 : null;
                if (next === null) return;
                event.preventDefault();
                pickDay(days[next]);
                buttons.current[next]?.focus();
              }}
            >
              <span className={styles.pickTop}>
                <span className={styles.pickName}>{item.weekday}</span>
                <span className={styles.pickShort} aria-hidden>{item.short}</span>
                <span className={`figure ${styles.pickNumber}`}>{item.dayNumber}</span>
                {item.state === "today" && <span className={styles.pickFlag}>{labels.today}</span>}
                {item.peak && item.state !== "today" && <span title={labels.peakLabel} className={styles.pickFlag}>{labels.peak}</span>}
              </span>
              {/* SAYI VE ŞERİT TEK OKUMA (21 Aralık 2026): büyük sayı ve
                  altındaki ayrı çubuk iki katmandı; şimdi aynı satırda, sayı
                  şeridin başında. Altında seans dökümü (ikon + sayı) ve
                  açıklanan günde ▲/▼: gün özeti şeridinin bilgisi sütuna
                  geldi, panelin altında ayrı bir katman kalmadı. */}
              {item.closed ? (
                <span className={styles.pickClosed}>{labels.closedShort}</span>
              ) : (
                <>
                  <span className={styles.pickSummary}>
                    <span className={`figure ${styles.pickCount}`} aria-hidden>{item.count}</span>
                    <DayBar day={item} />
                  </span>
                  {(laneCounts.length > 0 || item.resultText) && (
                    <span className={styles.pickLanes} aria-hidden>
                      {laneCounts.map((key) => (
                        <span key={key} className={styles.pickLane} title={lanes.find((lane) => lane.key === key)?.title}>
                          <LaneIcon lane={key} />
                          <span className="figure">{item.preview[key].count}</span>
                        </span>
                      ))}
                      {item.resultText && (
                        <span className={styles.pickResult}>
                          <span data-dir="beat">▲ {item.result.beat}</span>
                          <span data-dir="miss">▼ {item.result.miss}</span>
                        </span>
                      )}
                    </span>
                  )}
                </>
              )}
              {item.resultText && <span className="sr-only">{item.resultText.label}</span>}
            </button>
            {preview.length > 0 && (
              <ul className={styles.tiles}>
                {preview.map((tile) => (
                  <Tile key={tile.symbol} tile={tile}
                    pressed={chosen && current?.symbol === tile.symbol}
                    onSelect={() => pickDay(item, tile)}
                    karne={karne} />
                ))}
              </ul>
            )}
            {item.count > 0 && !item.closed && (inPage
              ? <a href={item.moreHref} className={styles.dayList} aria-label={listName}>{listBody}</a>
              : <Link href={item.moreHref} prefetch={false} className={styles.dayList} aria-label={listName}>{listBody}</Link>)}
            </div>
          );
        })}
      </div>
      <section id={DAY_ID} aria-labelledby="ufuk-gun-baslik" className={styles.day}>
        <header className={styles.dayHead}>
          {/* Degradeli metin maskesi Chromium'da kırpılan duyuruyu da
              boyuyor, gün adıyla sayının üst üste gelmesini önle. */}
          <h3 id="ufuk-gun-baslik" aria-live="polite" data-ink="plain">
            <time dateTime={day.date}>{day.dayNumber} {day.month} {day.weekday}</time>
            {/* 1500 px'de gün seçicinin hemen altında aynı şirket sayısı
                tekrarlanıyordu. Seçim değişirken canlı duyuruda kalır. */}
            {day.count > 0 && !day.closed && <span className="sr-only">{day.countText}</span>}
          </h3>
          {day.resultText && (
            <span className={styles.dayResult}>
              <span aria-hidden>▲ {day.resultText.beat}</span>
              <span aria-hidden>▼ {day.resultText.miss}</span>
              <span className="sr-only">{day.resultText.label}</span>
            </span>
          )}
        </header>
        {day.closed || visible.length === 0 ? (
          <p className={styles.voidDay}>{day.closed ? labels.marketClosed : labels.emptyDay}</p>
        ) : (
          <div key={day.date} className={styles.windows}>
            {visible.map(({ key, title, clock, clockAlt }) => {
              const time = key === "amc" ? day.close : clock;
              const alt = key === "amc" ? day.closeAlt : clockAlt;
              return (
                <div key={key} className={styles.lane}>
                  <LaneIcon lane={key} />
                  <span className={styles.laneName}>{title}</span>
                  <b className={`figure ${styles.laneCount}`}>{day.preview[key].count}</b>
                  {time && <span className={`figure ${styles.laneClock}`}>{time} <span>{alt}</span></span>}
                </div>
              );
            })}
          </div>
        )}
        {/* TELEFONDA SEÇİLİ GÜNÜN ŞİRKETLERİ (19 Aralık 2026, mobil tur;
            sahibinin sözü: "karmaşık olmasın, görmek istediklerini daha
            kolay görebilsinler"). 390'da beş sütunun her birine ~66
            piksellik karo, logosuz günde yalnız harf ("EPAC", "MLEC"),
            altında boş karne noktaları ve "+21↓ +4↓ ↓" ok satırı düşüyordu:
            kırık ve çözülmesi gereken bir çizim. < 768'de gün sütunları
            yalnız SEÇİCİ (gün, sayı, yoğunluk şeridi); seçili günün en büyük
            iki şirketi burada tam genişlikte satır (logo · sembol · ad ·
            karne · piyasa değeri), altında günün tam listesine tek bağlantı.
            Geniş ekranda sütunlardaki karolar aynen; bu blok gizli. */}
        {!day.closed && dayTiles.length > 0 && (
          <ul className={styles.dayTiles}>
            {dayTiles.map((tile) => (
              <Tile key={tile.symbol} tile={tile}
                pressed={current?.symbol === tile.symbol}
                onSelect={() => setSelected(tile.symbol)}
                karne={karne} />
            ))}
          </ul>
        )}
        {day.count > 0 && !day.closed && (dayInPage
          ? <a href={day.moreHref} className={styles.dayAll}>{dayAllBody}</a>
          : <Link href={day.moreHref} prefetch={false} className={styles.dayAll}>{dayAllBody}</Link>)}
      </section>
      {current && <Readout tile={current} karne={karne} labels={labels} />}
    </div>
  );
}

/** Gün şeridi (1 Aralık 2026): kulvar üstünde günün bilanço sayısı / haftanın
    en kalabalık günü. Açıklanan günde şerit aşan (`up`), aşamayan (`down`)
    ve kalan (nötr) paylarına bölünür; paylar arasında 2 piksel. Çizim ortak
    sınıflarla (`value-lane` / `value-bar bar-fill`, `data-draw`). */
function DayBar({ day }: { day: HorizonDay }) {
  const length = day.closed ? 0 : Math.max(0, Math.min(1, day.density)) * 100;
  const { beat, miss } = day.result;
  const total = Math.max(1, day.count, day.result.reported);
  const parts: { tone?: "up" | "down"; size: number }[] = [];
  if (day.result.reported > 0) {
    if (beat > 0) parts.push({ tone: "up", size: (length * beat) / total });
    if (miss > 0) parts.push({ tone: "down", size: (length * miss) / total });
    const rest = length - parts.reduce((sum, part) => sum + part.size, 0);
    if (rest > 0.01) parts.push({ size: rest });
  } else if (length > 0) parts.push({ size: length });
  let left = 0;
  return (
    <span aria-hidden className={`value-lane ${styles.dayBar}`} data-draw>
      {parts.map((part, index) => {
        const from = left;
        left += part.size;
        const solo = parts.length === 1;
        return (
          <i
            key={index}
            className="value-bar bar-fill"
            data-tone={part.tone}
            style={{
              left: index === 0 ? 0 : `calc(${from}% + 1px)`,
              /* Tek parçalı şerit en az 10 piksel: 6 bilançolu gün de bir
                 çizgi olarak görünür (sayısı yanında yazılı). */
              width: solo ? `max(10px, ${part.size}%)` : `calc(${part.size}% - ${index === 0 || index === parts.length - 1 ? 1 : 2}px)`,
            }}
          />
        );
      })}
    </span>
  );
}

export function LaneIcon({ lane }: { lane: ReportWindow }) {
  const Icon = LANE_ICON[lane];
  return (
    <span aria-hidden className={styles.laneIcon} data-lane={lane}>
      <Icon weight="bold" />
    </span>
  );
}

/* Günün yoğunluğu 10 Kasım–1 Aralık arası dikey bir ölçerdi (`Meter`:
   kulvar üstünde alttan dolan şerit). Eşit olmayan sütunlarda yatay şerit
   yanlış okunurdu; sütunlar eşitlenince (1 Aralık) ölçer kalın yatay
   şeride döndü: `DayBar`, yukarıda. */

/** Telefonda kartın kademesi: pencerenin en büyük ikisi ve ilk dördün
    içindeki haftalık büyükler (`tileTierOf`) öne çıkan kart; tek sayıdaysa
    sonuncusu tam satır (`wide`). Yalnız haftalık büyükler sayılsaydı MSFT'siz
    bir günde (salı: UNH, V) hiç öne çıkan olmuyordu. Masaüstü yok sayar. */
/* Tek gün düzeni şirketin adını her genişlikte gösterir. */
function Tile({
  tile,
  pressed,
  onSelect,
  karne,
}: {
  tile: HorizonTile;
  pressed: boolean;
  onSelect: () => void;
  karne: Karne;
}) {
  return (
    <li className={styles.tileItem} data-tier={tile.tier}>
      {/* KARONUN TAMAMI TEK DÜĞME: logo, sembol ve kareler. Yalnız logo
          düğmeyken sembole dokunmak boşa gidiyordu. */}
      <button
        type="button"
        className={styles.tile}
        aria-pressed={pressed}
        aria-label={tile.label}
        aria-controls={READOUT_ID}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") onSelect();
        }}
        onFocus={onSelect}
        onClick={onSelect}
      >
        <span className={styles.karo}>
          {/* `lg` kaynağı (44 px, 2× yoğunlukta 88): geniş ekranda karo 52'ye
              kadar büyüyor, 32'lik görsel bulanıklaşırdı. Boy CSS'ten. */}
          <LogoTile symbol={tile.symbol} logoUrl={tile.logoUrl} size="lg" className={styles.logo} />
          {tile.watched && (
            <span aria-hidden className={styles.star}>
              ★
            </span>
          )}
          {/* Açıklanmış bilançoda yön glifi (biçim + renk): beklentiye göre. */}
          {tile.surprise && (
            <span aria-hidden className={styles.result} data-dir={tile.surprise}>
              <span>{tile.surprise === "beat" ? "▲" : tile.surprise === "miss" ? "▼" : "="}</span>
            </span>
          )}
        </span>
        {/* TEK SATIR KALIBI (21 Aralık 2026, sahibinin sözü: "çok daha
            görsel olsun"). Her sütunda, logolu ya da harf karolu, aynı
            üç satır: sembol + seans ikonu ve sağda karne; şirket adı;
            piyasa değerinin kalın ölçek şeridi ve yanında değeri. Şerit
            haftada çizilen en büyük şirkete göre doğrusal (`capShare`):
            en önemli şirket şeridinden okunur. Değeri bilinmeyen şirkette
            şerit ve değer basılmaz (boş kulvar değil). */}
        <span aria-hidden className={styles.tileText}>
          <span className={styles.tileSymbol}>
            <span className={styles.tileTicker}>{tile.symbol}</span>
            <span className={styles.timing} title={tile.laneText}><LaneIcon lane={tile.lane} /></span>
            <Suspense fallback={<Squares slots={null} />}>
              <TileSquares karne={karne} symbol={tile.symbol} />
            </Suspense>
          </span>
          <span className={styles.tileName}>{tile.name}</span>
          {tile.capText && (
            <span className={styles.tileFoot}>
              {tile.capShare !== null && (
                <span className={`value-lane ${styles.capLane}`} data-draw>
                  <i className="value-bar bar-fill" style={{ left: 0, width: `max(6px, ${tile.capShare * 100}%)` }} />
                </span>
              )}
              <span className={`figure ${styles.tileCap}`}>{tile.capText}</span>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function TileSquares({ karne, symbol }: { karne: Karne; symbol: string }) {
  return <Squares slots={karneSlots(use(karne)[symbol] ?? [])} />;
}

/** Dört parça, eskiden yeniye. Çizim ve renk kuralı ortak bileşende
    (`KarneStrip`, 10 Kasım: karne her ekranda aynı çizim); burada yalnız
    yuva sayısı (`karneSlots`) ve boy. `null` = yükleniyor (dört soluk yuva,
    aynı yükseklik). */
function Squares({ slots, large = false }: { slots: KarneSlot[] | null; large?: boolean }) {
  return <KarneStrip marks={slots ?? karneSlots([])} size={large ? "md" : "sm"} pending={slots === null} className={styles.squares} />;
}

function ReadoutKarne({ karne, symbol, labels }: { karne: Karne; symbol: string; labels: Labels }) {
  const marks = use(karne)[symbol] ?? [];
  if (marks.length === 0) {
    return (
      <>
        <Squares slots={karneSlots([])} large />
        <span className={styles.readoutKarneNote}>{labels.noKarne}</span>
      </>
    );
  }
  const beat = marks.filter((mark) => mark === "beat").length;
  const sentence = (beat === marks.length ? labels.beatRecordAll : beat === 0 ? labels.beatRecordNone : labels.beatRecordLine)
    .replace("{total}", String(marks.length))
    .replace("{beat}", String(beat));
  return (
    <>
      <Squares slots={karneSlots(marks)} large />
      <span className={styles.readoutKarneCount} aria-hidden>
        {labels.beatCount.replace("{beat}", String(beat)).replace("{total}", String(marks.length))}
      </span>
      <span className="sr-only">{sentence}</span>
    </>
  );
}

/* OKUMA ŞERİDİ TEK SATIR (kart turu): kim · üç sayı · karne · buton.
   Karne cümlesi ("Son 4 çeyreğin 2 tanesinde…") görselde "2/4 Çeyrekte
   Aşıldı" ile aynı şeyi söylüyordu; ekran okuyucuya kalıyor. Telefonda
   üç kısa satır: kim + buton, sayılar, karne. */
function Readout({ tile, karne, labels }: { tile: HorizonTile; karne: Karne; labels: Labels }) {
  return (
    <div id={READOUT_ID} className={styles.readout} aria-live="polite">
      <div key={tile.symbol} className={styles.readoutWho}>
        <LogoTile symbol={tile.symbol} logoUrl={tile.logoUrl} size="lg" className={styles.readoutLogo} />
        <div className="min-w-0">
          <p className={styles.readoutSymbol}>
            {tile.symbol}
            <span className={styles.readoutName}>{tile.name}</span>
          </p>
          {/* Gün ve pencere tek künye (29 Kasım, Tur 9): pencere çipi
              okuma kartında ikinci bir hap katıyordu; karoyu seçen okur
              pencereyi zaten şerit başından okudu. */}
          <p className={styles.readoutWhen}>
            <span className={styles.readoutDay}>{tile.whenText}</span>
            <span aria-hidden>{"\u00b7"}</span>
            <span>{tile.laneText}</span>
            {tile.clockText && <>
              <span aria-hidden>{"\u00b7"}</span>
              <span className="figure">{tile.clockText}</span>
            </>}
          </p>
        </div>
      </div>
      <dl className={styles.readoutFacts}>
        {/* EKSİK ÖLÇÜ YER TUTMAZ (10 Kasım): beklentisi olmayan küçük
            şirkette şerit "Gelir Beklentisi –" basıyordu. Bilinmeyen
            ölçünün sütunu hiç çizilmez; kalanlar eşit paylaşır. */}
        {tile.revenueText && (
          <div>
            <dt>{labels.revenueEstimate}</dt>
            <dd className="numeral">{tile.revenueText}</dd>
          </div>
        )}
        {tile.epsText && (
          <div>
            <dt>{labels.epsEstimate}</dt>
            <dd className="numeral">{tile.epsText}</dd>
          </div>
        )}
        {tile.capText && (
          <div>
            <dt>{labels.marketCap}</dt>
            <dd className="numeral">{tile.capText}</dd>
          </div>
        )}
        {/* Açıklanmışsa gerçekleşen EPS, beklentiye göre yön rengiyle
            ve glifle (renk tek taşıyıcı değil). */}
        {tile.epsActualText && (
          <div>
            <dt>{labels.reported}</dt>
            <dd className="numeral" data-dir={tile.surprise ?? undefined}>
              {tile.surprise === "beat" ? "▲ " : tile.surprise === "miss" ? "▼ " : ""}
              {tile.epsActualText}
            </dd>
          </div>
        )}
      </dl>
      <div className={styles.readoutKarne}>
        <p className={styles.readoutKarneLabel}>{labels.beatRecord}</p>
        <div className={styles.readoutKarneRow}>
          <Suspense fallback={<Squares slots={null} large />}>
            <ReadoutKarne karne={karne} symbol={tile.symbol} labels={labels} />
          </Suspense>
        </div>
      </div>
      <div className={styles.readoutLinks}>
        <Link href={tile.href} prefetch={false} className={buttonClass({ variant: "ghost", size: "sm", className: styles.readoutButton })}>
          {labels.companyPage}
          <ArrowUpRight size={13} weight="bold" aria-hidden />
        </Link>
        {tile.analysisHref && (
          <Link href={tile.analysisHref} prefetch={false} className={buttonClass({ variant: "quiet", size: "sm", className: styles.readoutButton })}>
            {labels.analysis}
            <ArrowUpRight size={13} weight="bold" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
