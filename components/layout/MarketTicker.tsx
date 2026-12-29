"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { SessionRefresh } from "@/components/today/SessionRefresh";
import { INDEX_EVENT, type IndexTickerPatch } from "@/components/today/index-event";
import { CaretRight, Pause, Play } from "@phosphor-icons/react/dist/ssr";
import { cn, NO_VALUE } from "@/lib/utils";
import { laneArm, DAY_LANE_SPAN } from "@/lib/market-scales";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import { LocaleLink as Link } from "./LocaleLink";
import { FRAME_MAX } from "./frame";
import styles from "./MarketTicker.module.css";

/**
 * Alt bilgi şeridi — her ekranın en altında duran ince bant.
 *
 * Kayan (marquee) bir şerit değil: kayan yazı okurken gözü sürekli takip
 * etmeye zorluyor. Bunun yerine bir grup değer duruyor, belirli aralıkla
 * yumuşak bir geçişle bir sonraki gruba dönüyor — bakınca okunuyor,
 * bakmayınca rahatsız etmiyor. `prefers-reduced-motion` açıkken geçiş
 * ve otomatik döngü durur. Sonraki grup butonla erişilebilir.
 *
 * Sayfalama GRUP SINIRLARINA saygı duyar: tahvil vadeleri hep bir arada ve
 * aynı sırada döner, endekslerin arasına karışmaz. Grup başına kaç değer
 * gösterileceği ayrı ayrı verilir, çünkü "Nasdaq 100 686,13 +0,37%" ile
 * "2Y 3,84% ▲0,02" aynı yeri kaplamıyor.
 */

export type TickerItem = {
  /** Canlı yamanın anahtarı (endeks sembolü); yoksa öğe yamalanmaz. */
  id?: string;
  label: string;
  value: string;
  /** Yön rengi için; null ise nötr yazılır. */
  changePct: number | null;
  /** Değişim metni (yüzde ya da puan). */
  change?: string | null;
};

export type TickerGroup = {
  key: string;
  /** Grubun başına yazılan sessiz künye — "ABD Tahvili" gibi. */
  caption?: string;
  items: TickerItem[];
  /** Dar ekranda bir sayfada kaç değer sığıyor. */
  narrowSize: number;
  /** Geniş ekranda bir sayfada kaç değer sığıyor. */
  wideSize: number;
  /**
   * Dar ekranda değişim sütununu düşür. Tahvillerde üçünü aynı sayfada
   * tutabilmenin bedeli bu: 390px'e üç vade + üç delta sığmıyor, seviyeler
   * sığıyor. Vadelerin bölünüp ayrı sayfalara dağılmasındansa deltayı
   * geniş ekrana bırakmak tercih edildi.
   */
  hideChangeNarrow?: boolean;
  /**
   * Aynı anahtarı taşıyan ardışık gruplar AYNI SAYFADA durur (her biri
   * tek sayfaya sığıyorsa). Kur tek başına bir sayfaydı: 1400 piksellik
   * bantta 253 piksellik tek değer, altı saniye boyunca bandın %80'i boş
   * (1440'ta ölçüldü). Tahvil ile kur artık yan yana.
   */
  sharePage?: string;
};

const WIDE_QUERY = "(min-width: 640px)";
/* Şeridin GÖRÜNDÜĞÜ eşik — `lg`. `WIDE_QUERY` bundan ayrı ve sayfa başına
   kaç öğe sığdığını söylüyor; ikisi karıştırılmamalı. */
const SHOWN_QUERY = "(min-width: 1024px)";
const ROTATE_MS = 6000;
const FADE_MS = 400;

type Segment = { key: string; caption?: string; showChange: boolean; items: TickerItem[] };
type Page = { segments: Segment[]; share?: string };

function paginate(groups: TickerGroup[], wide: boolean): Page[] {
  const pages: Page[] = [];
  for (const group of groups) {
    const size = Math.max(1, wide ? group.wideSize : group.narrowSize);
    const showChange = wide || !group.hideChangeNarrow;
    const whole = group.items.length <= size;
    const last = pages.at(-1);
    if (whole && group.sharePage && last?.share === group.sharePage) {
      last.segments.push({ key: group.key, caption: group.caption, showChange, items: group.items });
      continue;
    }
    for (let i = 0; i < group.items.length; i += size) {
      pages.push({
        segments: [{ key: `${group.key}-${i}`, caption: group.caption, showChange, items: group.items.slice(i, i + size) }],
        share: whole ? group.sharePage : undefined,
      });
    }
  }
  return pages;
}

/**
 * GEÇMİŞ BİR SEANSI ANLATAN SAYFALAR (25 Ekim) — Günün Posteri,
 * `/seans-silueti`, `/seans-silueti/2026-10-23` ve `/en/…` karşılıkları. Poster dört endeksi O GÜNÜN
 * kapanışıyla yazıyor; şerit aynı fonları ŞİMDİKİ kotasyonla (kapanıştan
 * sonra akşam seansı dahil) basınca aynı ekranda "QQQ +%0,06" ile
 * "−%0,01" yan yana duruyordu (CLAUDE.md "Veri dürüstlüğü" 3). Bu
 * sayfalarda endeks grubu döngüden çıkıyor; tahvil ve kur kalıyor.
 */
const CLOSED_SESSION_PAGE = /^(?:\/en)?\/seans-silueti(?:\/\d{4}-\d{2}-\d{2})?\/?$/;

/** Ana sayfanın kahramanı — endeksleri zaten büyük puntoyla gösteren blok. */
const HERO_ID = "piyasa-ozeti";

/** Şeridin başındaki seans imi — gerekçe TickerFeed.tsx → "SEANS İMİ". */
export type TickerSession = {
  kind: "open" | "pre" | "after" | "overnight" | "pause" | "holiday" | "weekend" | "closed";
  /** Geri sayımın hedefi (ISO): açıkken kapanış, değilse açılış zili. */
  target: string;
  toClose: boolean;
  nextText?: string;
  /** Anlatının değiştiği ilk an (ISO, `nextTransition`); geçince im susar. */
  validUntil: string;
};

export type TickerSessionLabels = Record<TickerSession["kind"], string> & {
  /** "Açılışa {d} Kaldı" / "Kapanışa {d} Kaldı" — sekme başlığının cümlesi. */
  toOpen: string;
  toClose: string;
  units: { day: string; hour: string; minute: string };
};

/** "3 sa 05 dk" / "1 g 14 sa" — dakikaya yuvarlanır (yukarı: "0 dk" yazılmaz). */
function remaining(ms: number, units: TickerSessionLabels["units"]): string {
  const total = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  if (days > 0) return `${days} ${units.day} ${hours} ${units.hour}`;
  if (hours > 0) return `${hours} ${units.hour} ${String(minutes).padStart(2, "0")} ${units.minute}`;
  return `${minutes} ${units.minute}`;
}

/**
 * Seans imi: durum noktası + ad + geri sayım. Nokta bir DURUM taşıyor (renk
 * anlam: açık `--up`, uzatılmış seans `--brass`, kapalı nötr), süs değil;
 * döngülü nabız yok (hareket.md: sonsuz döngü yalnız yerleşik canlı imlerde).
 *
 * Geri sayım yalnız istemcide: sunucu ilk çizimde yalnız adı basıyor, süre
 * bağlandıktan sonra ekleniyor (dakikası sunucuyla tarayıcı arasında
 * kayabilir, hidrasyon farkı doğmasın). Dakikada bir tazelenir; sekme
 * gizliyken zamanlayıcı yine kurulu ama yalnız bir metin düğümü değişiyor.
 */
function SessionMark({ session, labels }: { session: TickerSession; labels: TickerSessionLabels }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  const until = Date.parse(session.validUntil);
  /* Sınır geçti: durum değişti ama sayfa yenilenmedi. Bayat ad yazmaktansa susar. */
  if (now !== null && now >= until) return null;
  const left = now !== null ? Date.parse(session.target) - now : null;
  const phrase = session.toClose ? labels.toClose : labels.toOpen;
  return (
    <span className={styles.session} data-kind={session.kind}>
      <span aria-hidden className={styles.sessionDot} />
      <span className={styles.sessionName}>{labels[session.kind]}</span>
      {session.nextText ? (
        <span className={styles.sessionLeft}>→ {session.nextText}</span>
      ) : left !== null && left > 0 && (
        <span className={styles.sessionLeft}>{phrase.replace("{d}", remaining(left, labels.units))}</span>
      )}
    </span>
  );
}

export function MarketTicker({
  groups: initialGroups,
  labels,
  skipGroups = [],
  session,
  sessionLabels,
}: {
  groups: TickerGroup[];
  session?: TickerSession;
  sessionLabels?: TickerSessionLabels;
  /**
   * Kahraman görünürdeyken döngüden çıkan gruplar. Ana sayfanın ilk
   * ekranında dört endeks iki kez duruyordu: kahramanın kartlarında 26
   * puntoyla ve hemen altta şeritte. Kahraman ekrandayken şerit tahvil ve
   * kurla başlıyor; kahraman kaydırılıp gidince tam döngüye dönüyor.
   * Kahramanı olmayan sayfalarda hiçbir şey değişmiyor.
   */
  skipGroups?: string[];
  /** Duraklatma düğmesinin erişilebilir adı — iki durumu da taşır;
      `region` şeridin işaret noktası adı. */
  labels: { next: string; pause: string; resume: string; region: string };
}) {
  const [page, setPage] = useState(0);
  /* Kaçıncı dönüş — 0 iken giriş animasyonu yok: ilk çizimde şerit
     yerinde duruyor, hareket yalnızca grup değişirken. */
  const [turns, setTurns] = useState(0);
  const pathname = usePathname();
  /* Kartlar tazelendikçe gelen dizeler (`IndexLive`); ilk paket sunucudan. */
  const [lastPatch, setPatch] = useState<{ groups: TickerGroup[]; values: IndexTickerPatch }>();
  // Yeni sunucu paketi geldiğinde önceki seansın istemci yaması düşer.
  const patch = lastPatch?.groups === initialGroups ? lastPatch.values : undefined;
  const [heroInView, setHeroInView] = useState(false);
  const skipKey = skipGroups.join("|");

  useEffect(() => {
    const onPatch = (event: Event) => {
      const detail = (event as CustomEvent<IndexTickerPatch>).detail;
      if (detail) setPatch({ groups: initialGroups, values: detail });
    };
    window.addEventListener(INDEX_EVENT, onPatch);
    return () => window.removeEventListener(INDEX_EVENT, onPatch);
  }, [initialGroups]);

  useEffect(() => {
    const hero = document.getElementById(HERO_ID);
    if (!hero || skipKey === "" || !("IntersectionObserver" in window)) {
      const id = window.setTimeout(() => setHeroInView(false), 0);
      return () => window.clearTimeout(id);
    }
    const observer = new IntersectionObserver(([entry]) => {
      setHeroInView(entry.isIntersecting);
      setPage(0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, [pathname, skipKey]);

  const pastSession = CLOSED_SESSION_PAGE.test(pathname);
  const groups = useMemo(
    () =>
      initialGroups
        .filter((group) => !(heroInView && skipKey.split("|").includes(group.key)))
        .filter((group) => !(pastSession && group.key === "indices"))
        .map((group) => ({
          ...group,
          // Güncellenmiş fonlar ilk paketin önbellek damgasını taşımaz.
          // Yeni paket eksik ya da bayatsa boş kalan fonlar döngüden çıkar.
          caption: group.key === "indices" && group.items.some(item => item.id && patch?.[item.id])
            ? undefined : group.caption,
          items: group.items.map((item) =>
            item.id && patch?.[item.id] ? { ...item, ...patch[item.id] } : item,
          ).filter(item => item.value !== NO_VALUE),
        })),
    [initialGroups, heroInView, skipKey, patch, pastSession],
  );
  const [visible, setVisible] = useState(true);
  // Sunucu geniş varsayar; dar ekranda ilk ölçümde daralır. CSS ile gizlemek
  // işe yaramıyor — gizlenen değerler döngüde hiç sıra alamıyor.
  const [wide, setWide] = useState(true);
  /* Şerit telefonda CSS ile gizli ama bileşen ayakta: döngü çalışmaya devam
     ediyor ve altı saniyede bir GÖRÜNMEYEN bir DOM'u yeniden çiziyordu.
     Sunucu geniş varsayıyor (işaretleme aynı kalsın, mobilde bir kare bile
     görünmesin), ölçüm sonrası dar ekranda döngü hiç kurulmuyor. */
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const wideQuery = window.matchMedia(WIDE_QUERY);
    const shownQuery = window.matchMedia(SHOWN_QUERY);
    const apply = () => {
      setWide(wideQuery.matches);
      setOnScreen(shownQuery.matches);
    };
    const id = window.setTimeout(apply, 0);
    wideQuery.addEventListener("change", apply);
    shownQuery.addEventListener("change", apply);
    return () => {
      window.clearTimeout(id);
      wideQuery.removeEventListener("change", apply);
      shownQuery.removeEventListener("change", apply);
    };
  }, []);

  const pages = paginate(groups, wide);
  const pageCount = Math.max(1, pages.length);

  /* HAREKETİ DURDURMANIN BİR YOLU OLMALI (WCAG 2.2.2). Şerit altı saniyede
     bir kendi kendine sayfa değiştiriyor.
     Üç kapı var: imleç şeridin üstündeyken duruyor, `prefers-reduced-motion:
     reduce` seçili cihazda hiç başlamıyor, ve AÇIK BİR DÜĞME var.
     Düğme sonradan eklendi çünkü ilk iki kapı klavye kullanan okuyucuya
     ulaşmıyordu: `onFocusCapture` ile "içeride bir şey odaktayken dur"
     kuralı yazılıydı ama şeridin içinde odaklanabilir HİÇBİR öğe yoktu,
     yani o kapı fiilen kapalıydı. Ölçütün istediği şey de zaten keşfedilebilir
     bir denetim; gizli bir davranış değil. */
  // İmleç ayrılınca odak hâlâ bağlantıdaysa sayfa kendiliğinden değişmez.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const durduruldu = hovered || focused;
  /** Okuyucunun açık tercihi — imleç ayrıldığında geri açılmaz. */
  const [elleDurduruldu, setElleDurduruldu] = useState(false);
  const azHareket = useMotionPreference();
  /* ARKA PLAN SEKMESİ DÖNMEZ (20 Ekim). Temizlik notu aşağıda "sekmenin
     görünürden çıkması"nı bir duraklatma sebebi sayıyordu ama
     `visibilitychange` dinlenmiyordu: arka plandaki her masaüstü sekmesi
     altı saniyede bir uyanıp görünmeyen şeridi yeniden çiziyordu. */
  const [gizliSekme, setGizliSekme] = useState(false);

  useEffect(() => {
    const apply = () => setGizliSekme(document.hidden);
    apply();
    document.addEventListener("visibilitychange", apply);
    return () => document.removeEventListener("visibilitychange", apply);
  }, []);

  useEffect(() => {
    if (pageCount <= 1 || !onScreen || gizliSekme || durduruldu || elleDurduruldu || azHareket)
      return;
    /* İÇTEKİ ZAMANLAYICI DA TEMİZLENİYOR. Kimliği tutulmuyordu: `pageCount`
       değiştiğinde (ekran döndürme, veri güncellemesi) askıda kalan geri
       çağrı ESKİ `pageCount` kapanışıyla ateşleniyor ve sayfa indeksi
       tutarsız kalabiliyordu. */
    let fade: number | undefined;
    const cycle = window.setInterval(() => {
      // Önce söndür, geçiş bitince sıradaki gruba geç ve yeniden yak.
      setVisible(false);
      fade = window.setTimeout(() => {
        setPage((current) => (current + 1) % pageCount);
        setTurns((current) => current + 1);
        setVisible(true);
      }, FADE_MS);
    }, ROTATE_MS);
    return () => {
      window.clearInterval(cycle);
      if (fade !== undefined) {
        window.clearTimeout(fade);
        /* SÖNME ORTASINDA DURULURSA ŞERİT GÖRÜNMEZ KALIYORDU.
           Döngü önce `visible`ı false yapıyor, `FADE_MS` sonra sıradaki
           gruba geçip yeniden yakıyor. Duraklatma (imleç, duraklat düğmesi,
           `prefers-reduced-motion`, sekmenin görünürden çıkması) tam o
           pencerede gelirse temizlik zamanlayıcıyı iptal ediyor ve "yeniden
           yak" adımı HİÇ çalışmıyordu: şerit `opacity-0`da kalıyor, yeri
           37 piksel boş duruyor ve duraklat düğmesine basan okuyucu şeridi
           dondurmak yerine kaybediyordu. Yalnızca gerçekten bekleyen bir
           sönme varsa geri yakılıyor. */
        setVisible(true);
      }
    };
  }, [pageCount, onScreen, gizliSekme, durduruldu, elleDurduruldu, azHareket]);

  // Ana sayfa ve saatler kendi gece yarısı sınırlarını da izliyor.
  // Canlı fiyat gösteren diğer ekranlarda kabuktaki aynı hedef yeterli.
  // Çizimlerin boş olması veya şeridin telefonda saklanması bunu durdurmaz.
  const refresh = session && /^\/(?:en\/)?(?:hisse|sirketler|favoriler|piyasalar|karsilastir|temalar|teknik-analiz|tarama|risk-masasi|makro|portfoy|hakkinda)(?:\/|$)/.test(pathname)
    ? <SessionRefresh atIso={session.validUntil} /> : null;
  if (pages.length === 0) return refresh;

  // Ölçü değişince sayfa sayısı da değişir; taşan indeks başa sarılır.
  const shown = pages[page % pageCount];
  // Dört fonun önceki kapanışa göre değişimi aynı eksende. Tahvil puanı
  // ile kur fiyatı bu karşılaştırmanın paydasına giremez.
  const moves = shown.segments.flatMap(segment => segment.items.flatMap(item =>
    item.id && item.changePct !== null ? [item.changePct] : [],
  ));
  const span = Math.max(DAY_LANE_SPAN, ...moves.map(Math.abs));

  return (
    /* TELEFONDA GİZLİ.
       Şerit 37px ve hemen altında 64px'lik sekme çubuğu duruyordu: 844px'lik
       bir ekranda sabit alt katman %12, yapışkan başlıkla birlikte ekranın
       beşte biri kroma gidiyordu. Taşıdığı dört endeks zaten alt çubuktaki
       "Piyasa" sekmesinin bir dokunuş ötesinde ve ana sayfanın kart
       ızgarasında; okuma alanını daraltmasına değmiyor. Masaüstünde yer bol,
       orada sayfanın dibinde kalıyor ve ortam bilgisi olarak işe yarıyor. */
    /* İŞARET NOKTASI (14 Ekim). Şerit hiçbir bölgenin içinde değildi:
       axe her sayfada tek "region" ihlali veriyordu (1440, /giris'ten
       /rehber'e dokuz rota) ve ekran okuyucunun bölge listesinde sayfanın
       dibindeki bu sabit bant yoktu. `aside` + ad tamamlayıcı bir bölge;
       görünüm ve davranış aynı. */
    <aside
      aria-label={labels.region}
      aria-live="off"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      data-ticker
      className="chrome fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+63px)] z-20 hidden border-t pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:bottom-0 lg:block"
    >
      {refresh}
      {/* 1 ARALIK 2026: ÇERÇEVE İKİYE AYRILDI. Seans imi döngünün DIŞINDA,
          solda sabit; dönen değerler sağındaki izde. Dolgu ve en çerçevede,
          izin kendi dolgusu yok — 1024'teki ölçü kaydı (aşağıda) aynen
          geçerli, çünkü im 1280 altında hiç basılmıyor (ölçüm
          MarketTicker.module.css başında). */}
      <div className={cn("mx-auto flex h-9 items-center px-[18px] sm:px-6 xl:px-10", FRAME_MAX)}>
      {session && sessionLabels && !heroInView && (
        <span className={styles.sessionSlot}>
          <SessionMark session={session} labels={sessionLabels} />
        </span>
      )}
      <div
        data-ticker-track
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => setFocused(event.currentTarget.contains(event.relatedTarget))}
        className={cn(
          /* ÖĞE ARASI, ÖĞE İÇİNDEKİNİN BEŞ KATI. Aralık 20 pikseldi ve bir
             öğenin İÇİ 6: iki ölçü birbirine yeterince uzak olmadığı için
             şerit tek bir kesintisiz akış gibi okunuyordu, "Nasdaq 100 · QQQ
             708,91 −%0,05 S&P 500 · SPY" diye. Sayıyı etiketine bağlayan da,
             komşu endeksten ayıran da aynı büyüklükteki boşluktu.

             Yeni ölçüler ölçümle seçildi, tahminle değil. Şeridin EN DAR
             hâli 1024 piksel: dört endeksli grup orada 852 piksel yer
             kaplıyordu, kullanılabilir alan 976. Üç aralık 32'ye ve sekiz
             öğe-içi aralık 8'e çıkınca içerik 908'e geliyor, pay 68 kalıyor;
             sağdaki duraklat düğmesi (28px + 4px kenar) düşülünce 36 piksel
             açıklık var. `overflow-hidden` olduğu için bu payın var olması
             ŞART, yoksa son endeks sessizce kesilirdi.

             ARALIĞIN BÜYÜDÜĞÜ EŞİK, ÖĞE SAYISININ ARTTIĞI EŞİKLE ÇAKIŞMIYOR
             ve bu bir tesadüf değil, kontrol edildi: `lg` (1024) şeridin
             GÖRÜNDÜĞÜ eşikle aynı, `WIDE_QUERY` ise 640. Yani şerit
             göründüğü her an zaten `wide` ve sayfa başına dört endeks
             basıyor; "aralık büyümüş ama öğe de çoğalmış" diye bir bant yok.
             1280'den sonra aralık 40'a çıkıyor; kap 1400'den başlayıp geniş
             ekranda büyüdüğü için (`frame.ts`) pay 260 pikselin altına hiç
             inmiyor. */
          /* 12 Aralık: denetimler kendi alanında. Eski 976 px izden
             72 px ayrılınca 908 px'lik satır sığmaz. Dar izde fonun
             sembolü kalır, tam adı bağlantıdan da okunur. */
          styles.track,
          "no-scrollbar flex h-9 min-w-0 flex-1 items-center gap-8 overflow-x-auto text-small motion-reduce:transition-none",
          /* Eni içerik çerçevesiyle aynı sabitten (`./frame.ts`, geniş
             ekran) — 1 Aralık'tan beri dıştaki çerçevede. */
          /* TABELA GİBİ DÖNÜYOR (26 Eylül). Gruplar yerinde soluklaşıp
             yeniden yanıyordu; şimdi eski grup yukarı kayıp sönüyor, yenisi
             aşağıdan geliyor — kalkış tabelasının satır değiştirmesi. İki
             hareket AYRI öğelerde: çıkış bu kapsayıcının geçişi, giriş
             gruplarının kendi animasyonu (`ticker-rise`). Aynı öğede
             toplansalar çıkışın −6 pikseliyle girişin +6'sı birbirini
             sıfırlıyordu. Bu yüzden kapsayıcı görünür olurken geçişsiz
             yerine dönüyor. */
          visible
            ? "translate-y-0 opacity-100 transition-none"
            : "-translate-y-1.5 opacity-0 transition-[opacity,translate]",
        )}
        style={{ transitionDuration: `${FADE_MS}ms` }}
      >
        {/* DEĞERLER ÇİZGİYLE AYRILIYOR. Aralık tek başına öğeleri ayırıyordu
            ve bant, sayıların üstünde yüzen bir metin satırı gibi
            okunuyordu. Öğeler arası saç teli (aralığın ortasında, genişlik
            eklemiyor) ve grupları ayıran daha koyu bir çizgi bandı bir
            gösterge tahtasına çeviriyor. Künye büyük harf değil, Title
            Case — sitenin öteki künyeleriyle aynı. */}
        {shown.segments.map((segment, segmentIndex) => (
          <span
            /* Anahtar dönüşü de taşıyor: her yeni grupta öğe yeniden kuruluyor
               ve giriş animasyonu baştan oynuyor. */
            key={`${turns}:${segment.key}`}
            className={cn(
              "flex shrink-0 items-center gap-8",
              turns > 0 && "ticker-rise",
              segmentIndex > 0 &&
                "relative before:absolute before:inset-y-[-6px] before:-left-4 before:w-px before:bg-(--line-strong)",
            )}
          >
            {segment.caption && (
              <span className="shrink-0 text-tiny font-medium text-muted">
                {segment.caption}
              </span>
            )}
            {segment.items.map((item, itemIndex) => (
              <span
                key={item.label}
                className={cn(
                  "relative flex shrink-0 items-center gap-2",
                  (itemIndex > 0 || segment.caption) &&
                    "before:absolute before:inset-y-0.5 before:-left-4 before:w-px before:bg-(--line-soft)",
                )}
              >
                {/* 1 Aralık 2026: değer `text-strong` (eskiden `text-body`):
                    künye ile sayı aynı griye yakındı, bant tek tonda bir
                    metin satırı gibi okunuyordu. Hiyerarşi künye < sayı.
                    19 Aralık 2026 (ağırlık disiplini): öğe başına TEK kalın,
                    sayı (600); künye ve değişim 500 — değişimi renk taşıyor.
                    Önce şeritteki 12 metnin 12'si de 600'dü. */}
                {item.id ? (
                  <Link href={`/hisse/${item.id}`} prefetch={false} className={styles.fund} aria-label={item.label} title={item.label}>
                    <span>{item.label}</span>
                    <b>{item.id}</b>
                  </Link>
                ) : <span className="text-muted">{item.label}</span>}
                <span className="numeral font-semibold text-strong">{item.value}</span>
                {segment.showChange && item.change && (
                  <span
                    className={cn(
                      "numeral text-small font-semibold",
                      item.id && styles.move,
                      item.changePct === null || item.changePct === 0
                        ? "text-muted"
                        : item.changePct > 0
                          ? "text-up"
                          : "text-down",
                    )}
                  >
                    {item.change}
                    {item.id && item.changePct !== null && moves.length >= 2 && (
                      <span className={styles.axis} aria-hidden>
                        <i className="bar-fill" data-negative={item.changePct < 0 || undefined}
                          style={{ width: `${laneArm(item.changePct, span)}%` }} />
                      </span>
                    )}
                  </span>
                )}
              </span>
            ))}
          </span>
        ))}
      </div>
      {/* Noktalar ve duraklatma eskiden mutlak konumdaydı. Tek sayfada
          yine alan ayırmıyoruz. Çok sayfada noktalar artık elle geçişin
          parçası. Hareketi azaltanlar da diğer gruplara ulaşabiliyor. */}
      {pageCount > 1 && (
        <div className={styles.controls}>
          <button
            type="button"
            aria-label={`${labels.next} (${page % pageCount + 1}/${pageCount})`}
            title={labels.next}
            onClick={() => {
              setPage((current) => (current + 1) % pageCount);
              setTurns((current) => current + 1);
              setVisible(true);
            }}
          >
            {pages.map((_, index) => (
              <i key={index} aria-hidden data-active={index === page % pageCount || undefined} />
            ))}
            <CaretRight weight="bold" size={12} aria-hidden />
          </button>
          {!azHareket && (
            <button
              type="button"
              onClick={() => setElleDurduruldu((v) => !v)}
              aria-pressed={elleDurduruldu}
              aria-label={elleDurduruldu ? labels.resume : labels.pause}
              title={elleDurduruldu ? labels.resume : labels.pause}
            >
              {elleDurduruldu ? <Play weight="fill" size={12} aria-hidden /> : <Pause weight="fill" size={12} aria-hidden />}
            </button>
          )}
        </div>
      )}
      </div>
    </aside>
  );
}
