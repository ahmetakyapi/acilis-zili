"use client";

import {
  createContext,
  use,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import { anchorOf, MACRO_GROUPS, type MacroGroupKey } from "./macro-groups";
import { formatMacroValue, type MacroValueFormat } from "./macro-format";
import { MacroGauges, type GaugeView } from "./MacroGauges";
import styles from "./MacroExperience.module.css";

/* --------------------------------------------------------------------------
   /makro: üstte bütün göstergelerin ÖZETİ, altta grup grup ayrıntı.

   ÖZET ÜSTTE, GRAFİK ALTTA (29 Eylül, sahibinin isteği). Önceki düzende
   kapakta tek bir büyük grafik (grup sekmeleri + seri çipleri) ve onun
   ALTINDA bütün serilerin küçük çoklu ızgarası vardı: on bir göstergenin
   tek bakışta okunduğu yer sayfanın ikinci ekranındaydı (1440'ta 1070.
   piksel, 390'da 1042.) ve ilk ekranı tek bir serinin grafiği tutuyordu.
   Şimdi sıra tersine: kapakta başlığın hemen altında özet ızgarası
   (ad, dönem, değer, değişim, mini çizgi), kapağın dibinde faiz ve
   oynaklık; altta dört grup bölümü, her birinde o grubun büyük grafiği.
   Grup sekmeleri kalktı, çünkü grup artık bir BÖLÜM; seri çipleri bölümün
   içinde kaldı.

   ÖZET KARTI BİR ÇAPA. `<a href="#makro-enflasyon">`: JavaScript yokken
   tarayıcı bölüme iner ve bölüm grubun ilk serisini gösterir. JavaScript
   varken bağlantı o SERİYİ bölümün sahnesinde seçip bölüme kaydırıyor;
   adres değişmiyor (sığ adres güncellemesi uçuştaki gezinmeyi öldürüyor,
   CLAUDE.md "İstemci ile sunucu sınırı").

   ESKİ KAPAK (28 Eylül, ölçüldü). Solda başlık ve on bir satırlık dikey
   liste, sağda seçilenin grafiği vardı; liste 570 piksel boy aldı, yanındaki
   grafik 176 pikselde kaldı. Seçimin yatay (çip) olması o ölçümden.

   DURUM İSTEMCİDE, ADRESTE DEĞİL. Her grubun seçili serisi ayrı tutuluyor;
   bir bölümde seri değiştirmek ötekilerin grafiğini oynatmıyor.

   VERİ BİR SÖZ (Promise) OLARAK GELİYOR. Sayfa `getMacroBoard`ı beklemeden
   başlığı gönderiyor; özet ve bölümler AYNI sözü `use()` ile okuyup kendi
   Suspense sınırlarında akıyor (ölçüm sayfa dosyasında). Özetteki sayı ile
   bölümdeki büyük rakam aynı nesneden okunuyor; iki ayrı istek iki farklı
   değer basamaz.

   DEĞİŞTİ (29 Kasım, sahibinin isteği: "Makro tekrarını azalt"). Aynı
   göstergenin sayısı sayfada ÜÇ kez basılıyordu: kapağın dört ölçüsünde
   (Bir Bakışta), on bir kartlık "Tüm Göstergeler" ızgarasında ve
   bölümün büyük rakamında. Izgara canlıda 390'da ~1500 piksel tutuyordu.
   29 Eylül kararının ÖZÜ korunuyor (önce özet, sonra grafik): kapakta
   dört ölçü kalıyor, kart ızgarası BÖLÜMLERİN İÇİNE birleşti. Her bölüm
   kendi göstergelerini seçici kart olarak taşıyor (ad, dönem, değer,
   değişim, durum; `SeriesPicker`), seçilenin grafiği hemen altında; büyük
   rakam ve çipler kalktı, çünkü değer artık seçili kartın kendisinde.
   Kapakta ızgaranın yerinde sayısız bir DİZİN var (`MacroIndex`): dört
   bölüm, her birinde hangi göstergenin durduğu, tıklayınca bölüme iner;
   hangi göstergenin nerede olduğu kaybolmuyor. Sonuç: her göstergenin
   sayısı bir kez (kapaktaki dört ölçüdekiler iki kez); grafiğin okuma
   etiketi de durgunken basılmıyor (`HistoryChart`). Ölçüm `next start`,
   sahte sağlayıcı, aynı veriyle önce → sonra: sayfa 390'da 7235 → 6432,
   360'ta 7329 → 6512, 768'de 5757 → 5349, 1024'te 5223 → 4721, 1440'ta
   3513 → 3308 piksel. Kapaktaki ızgara canlıda 390'da 1228 piksel
   tutuyordu, dizin 171. Bölümler telefonda ~90 piksel uzadı (seçici
   satırları, ama artık hiçbir gösterge yatay kayan çipin arkasında değil);
   1440'ta yan yana bölümlerin dipleri yine aynı hatta (fark 0).
   -------------------------------------------------------------------------- */

export type BoardPoint = {
  /** Gözlemin UTC öğlen anı (ms): x ekseni zamana göre, sıraya göre değil. */
  t: number;
  value: number;
  /** Okuma künyesi: aylık seride ay adı, haftalık ve günlükte tam tarih. */
  date: string;
  /** Eksen künyesi: kısa. */
  axis: string;
};

export type BoardSeries = {
  id: string;
  group: MacroGroupKey;
  title: string;
  /** Son gözlemin dönemi; gecikmeli serilerde okuyucunun gördüğü tarih. */
  period: string;
  format: MacroValueFormat;
  latest: number;
  prev: number | null;
  delta: number | null;
  /** Değişimin mutlak değeri ve birimi ("0,05 Puan", "141 bin"). */
  deltaLabel: string | null;
  next: string | null;
  nextShort: string | null;
  /** Eşik ya da hedef çizgisi; `alertWhen` hangi yanının uyarı tonunda okunduğu. */
  threshold: { value: number; label: string; alertWhen: "above" | "below" } | null;
  /** Çizim: seviye serisi çizgi, aylık değişim serisi sıfır eksenli çubuk (page.tsx → BAR_SERIES). */
  chart: "line" | "bars";
  status: string | null;
  note: string | null;
  points: BoardPoint[];
  stamp: ReactNode;
};

export type BoardData = {
  series: BoardSeries[];
  /** Kapağın dört ölçüsü (page.tsx → gaugesOf); 31 Ekim'e dek tek cümleydi. */
  gauges: GaugeView[];
};

export type BoardLabels = {
  groups: Record<MacroGroupKey, string>;
  seriesLabel: string;
  previous: string;
  nextRelease: string;
  noNextRelease: string;
  unchanged: string;
  history: string;
  historyEmpty: string;
  all: string;
  /** Ölçü bandının başlığı ("Bir Bakışta"). */
  glance: string;
};

/** Değişim bu kadarın altındaysa "Değişmedi" (FRED en çok iki hane yayımlar). */
const FLAT_DELTA = 0.001;

type Selection = {
  board: Promise<BoardData>;
  labels: BoardLabels;
  /** Grup başına seçili seri; yoksa grubun ilk serisi. */
  selected: Partial<Record<MacroGroupKey, string>>;
  /** Okuyucu o grupta bir seçim yaptı mı: giriş hareketleri yalnızca o zaman oynar. */
  switched: Partial<Record<MacroGroupKey, boolean>>;
  select: (group: MacroGroupKey, id: string) => void;
  /** Kapaktaki dizinden: bölüme kaydır (29 Kasım'a dek özet kartı seriyi de seçiyordu). */
  jump: (group: MacroGroupKey) => void;
};

const SelectionContext = createContext<Selection | null>(null);

function useSelection(): Selection {
  const value = useContext(SelectionContext);
  if (!value) throw new Error("MacroSelection sağlayıcısı eksik");
  return value;
}

export function MacroSelection({ board, labels, children }: {
  board: Promise<BoardData>;
  labels: BoardLabels;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState<Partial<Record<MacroGroupKey, string>>>({});
  const [switched, setSwitched] = useState<Partial<Record<MacroGroupKey, boolean>>>({});
  const reduced = useMotionPreference();
  const select = useCallback((group: MacroGroupKey, id: string) => {
    setSelected((current) => ({ ...current, [group]: id }));
    setSwitched((current) => (current[group] ? current : { ...current, [group]: true }));
  }, []);
  const jump = useCallback((group: MacroGroupKey) => {
    /* Klavyede sıradaki Tab da gidilen bölümden devam etsin. */
    const target = document.getElementById(anchorOf(group));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
  }, [reduced]);
  const value = useMemo(
    () => ({ board, labels, selected, switched, select, jump }),
    [board, labels, selected, switched, select, jump],
  );
  return <SelectionContext value={value}>{children}</SelectionContext>;
}

function directionOf(series: BoardSeries): "up" | "down" | null {
  return series.delta === null || Math.abs(series.delta) < FLAT_DELTA ? null : series.delta > 0 ? "up" : "down";
}

/* ---------------------------------------------------------------- Sahne */

/* ESKİ KARARLAR (sahne başındaki yorumlardan, aynen):
   - Tek serili grupta çip basılmaz: seçilecek bir şey yok. Çipte değer
     YOK (29 Eylül): bütün değerler hemen yukarıdaki özette ve seçili
     olanınki bir satır aşağıda büyük puntoyla; üçüncü kez yazmak
     yarım genişlikteki bölümde çip satırını taşırıyordu.
   - Durum rozeti dönemin satırında (25 Ekim): rakamın satırındayken
     enflasyonun "Hedefin 1,72 Puan Üstünde" rozeti yarım genişlikte
     Önceki/Sonraki'yi alt satıra itiyordu ve yandaki bölümle aynı
     hat bozuluyordu (1440, ölçüldü). Özet kartındaki yeriyle aynı.
   DEĞİŞTİ (29 Kasım, sahibinin isteği: "Makro tekrarını azalt"): özet
   ızgarası kalktı, çip ile büyük rakam seçici karta birleşti; değer artık
   bölümde bir kez, seçici kartta (`SeriesPicker`). Durum rozeti kartın
   kendi satırında, değerin altında (eski özet kartındaki yeri); Önceki /
   Sonraki satırı rozetten bağımsız, grafiğin hemen üstünde. */
function MacroStage({ group, series, extra }: { group: MacroGroupKey; series: BoardSeries[]; extra?: ReactNode }) {
  const { labels, selected, switched } = useSelection();
  const active = series.find((item) => item.id === selected[group]) ?? series[0];
  const play = switched[group] ?? false;
  const headingId = `${anchorOf(group)}-seri`;

  return (
    <div className={styles.stage}>
      <SeriesPicker group={group} series={series} active={active} headingId={headingId} />

      {/* Grafiğin başlığı: seçili göstergenin adı yalnız ekran okuyucuya
          (29 Kasım). Ad, dönem ve değer hemen üstteki seçili kartta; aynı
          adı bir de görünür başlık olarak basmak tekrarın ta kendisiydi.
          Görünen satırda yalnız kartta OLMAYAN iki bilgi: önceki değer ve
          sıradaki açıklama günü. */}
      <div key={`okuma:${active.id}`} className={styles.reading} data-enter={play || undefined}>
        <h3 id={headingId} className="sr-only">{active.title}</h3>
        <dl className={styles.readingSide}>
          <div>
            <dt>{labels.previous}</dt>
            <dd className="numeral" data-muted={active.prev === null ? "" : undefined}>{formatMacroValue(active.prev, active.format)}</dd>
          </div>
          <div>
            <dt>{labels.nextRelease}</dt>
            <dd className="numeral" data-muted={active.next ? undefined : ""}>{active.next ?? labels.noNextRelease}</dd>
          </div>
        </dl>
      </div>

      <HistoryChart key={`grafik:${active.id}`} series={active} labels={labels} play={play} />

      {extra}

      {(active.note || active.stamp) && (
        <div className={styles.stageFoot}>
          {active.note && <p>{active.note}</p>}
          {active.stamp}
        </div>
      )}
    </div>
  );
}

/**
 * Bölümün seçici kartları (29 Kasım; kapaktaki "Tüm Göstergeler" ızgarası
 * ile bölümün çipleri burada birleşti — karar kaydı dosyanın başında).
 *
 * Her kart bir göstergenin TEK yeri: ad, dönem, değer, değişim ve
 * hedefle/eşikle ilişki. Seçili kart sahnenin büyük rakamının yerini
 * aldı; grafiği hemen altında. Geniş kapta kartlar yan yana ve üç satırı
 * alt ızgarayla paylaşıyor (değerler aynı hatta biter); dar kapta
 * (telefon, 1100–1259 arası yarım genişlik) alt alta satır: solda ad,
 * sağda değer. Kırılım kabın genişliğinden (`container`), pencereden
 * değil: aynı bölüm 1440'ta yarım, 1024'te tam genişlikte.
 *
 * Eski çipler telefonda yatay kayıyordu ve üçüncü gösterge ekranın
 * dışında kalıyordu (canlı, 390: "Çekirdek PCE" kesik); satır düzeninde
 * hepsi görünür. Tek göstergeli grupta seçilecek bir şey yok: kart düz
 * bir kutu, buton değil.
 */
function SeriesPicker({ group, series, active, headingId }: { group: MacroGroupKey; series: BoardSeries[]; active: BoardSeries; headingId: string }) {
  const { labels, select } = useSelection();
  const single = series.length === 1;
  return (
    <div className={styles.picker} role={single ? undefined : "group"} aria-label={single ? undefined : labels.seriesLabel} data-count={series.length}>
      {series.map((item) => {
        const body = (
          <>
            <span className={styles.pickHead}>
              <span className={styles.pickTitle}>{item.title}</span>
              <span className={`${styles.pickMeta} numeral`}>{item.period}</span>
            </span>
            <span className={styles.pickFigure}>
              <b className="numeral"><MacroValue value={item.latest} format={item.format} /></b>
              {item.delta !== null && <Delta series={item} labels={labels} />}
            </span>
            <span className={styles.pickStatus}>
              {item.status && <span className={styles.status} data-alert={isAlert(item) ? "" : undefined}>{item.status}</span>}
            </span>
          </>
        );
        return single ? (
          <div key={item.id} className={styles.pick} data-pick={item.id}>{body}</div>
        ) : (
          <button
            key={item.id}
            type="button"
            className={styles.pick}
            data-pick={item.id}
            aria-pressed={item.id === active.id}
            aria-controls={headingId}
            onClick={() => item.id !== active.id && select(group, item.id)}
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Değişim hapı: ok yalnızca YÖNÜ söyler, sitenin yön renkleriyle
 * (yükseliş `--up`, düşüş `--down`; 25 Ekim son düzeltme, sayfanın her
 * okunda aynı kural). Önce yükseliş marka mavisiydi: makroda yükselmek
 * iyi haber demek değil (enflasyon) diye yeşilden kaçılmıştı, ama mavi
 * etkileşimin rengi ve aynı sayfada tahvil ▲ yeşil, VIX ▲ kırmızıydı.
 * Renk yön, yargı değil; "iyi/kötü" durum rozetinin metninde.
 */
function Delta({ series, labels }: { series: BoardSeries; labels: BoardLabels }) {
  const direction = directionOf(series);
  return (
    <span className={`${styles.delta} numeral`} data-tone={direction ?? "flat"}>
      {direction ? (
        <>
          <span aria-hidden>{direction === "up" ? "▲" : "▼"}</span>
          {series.deltaLabel}
        </>
      ) : labels.unchanged}
    </span>
  );
}

/**
 * Rakam yuvarlanmaz (12 Ekim). Seri değişince 0'dan yuvarlanıyordu: faiz
 * 4,33 iken ekranda 0,8 ve 2,1 gibi hiç yayımlanmamış ara değerler 0,7 saniye
 * okunuyordu (veri dürüstlüğü 1). Planın kahramanı çizilen grafik; rakam
 * ikincil, yerinde durur.
 */
function MacroValue({ value, format }: { value: number; format: MacroValueFormat }) {
  const text = formatMacroValue(value, format);
  return <span aria-label={text}>{text}</span>;
}

/* ---------------------------------------------------------- Ölçek ortak */

/** Grafik ölçeğinin iki ucundaki pay (aralığın oranı). */
const DOMAIN_PAD = 0.1;
/** Hedef ızgara çizgisi sayısı. */
const TARGET_TICKS = 5;

type Domain = { lo: number; hi: number; ticks: number[] };

function niceStep(raw: number) {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

/**
 * Dikey ölçek: noktalar, eşik ve (seri sıfırı kesiyorsa ya da ona yakınsa)
 * sıfır. Eşik ölçeğe girmezse Sahm göstergesi hep eşiğin altında
 * görünürdü ama eşik çizgisi grafiğin DIŞINDA kalırdı; ne kadar uzak
 * olduğu okunmazdı.
 */
function domainOf(points: BoardPoint[], threshold: number | null, zero = false): Domain {
  const values = points.map((point) => point.value);
  if (threshold !== null) values.push(threshold);
  /* Çubuk sıfırdan çıkar: sıfır ölçeğin içinde olmak zorunda. */
  if (zero) values.push(0);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi === lo) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * DOMAIN_PAD;
  lo -= pad;
  hi += pad;
  const step = niceStep((hi - lo) / TARGET_TICKS);
  const ticks: number[] = [];
  for (let tick = Math.ceil(lo / step) * step; tick <= hi; tick += step) ticks.push(Number(tick.toFixed(10)));
  return { lo, hi, ticks };
}

/* --------------------------------------------------------- Büyük grafik */

const CHART_W = 1000;
const CHART_H = 240;
/** Çubuğun adımına oranı: kalan pay çubuklar arasında yüzey boşluğu. */
const BAR_FILL = 0.62;

/**
 * Zaman → x. Çizgi uçtan uca; çubukta yarım adım içeriden, yoksa ilk ve
 * son çubuğun yarısı çizim alanının dışında kalırdı. `invert` imlecin
 * okuması için aynı eşlemenin tersi.
 */
function timeScale(points: BoardPoint[], width: number, bars: boolean) {
  const t0 = points[0].t;
  const span = points[points.length - 1].t - t0 || 1;
  const step = width / points.length;
  const inset = bars ? step / 2 : 0;
  const x = (t: number) => inset + ((t - t0) / span) * (width - 2 * inset);
  const invert = (ratio: number) => t0 + Math.max(0, Math.min(1, (ratio * width - inset) / (width - 2 * inset))) * span;
  return { x, invert, barWidth: step * BAR_FILL };
}

/** Çubuğun tonu: sitenin yön renkleri (artış `--up`, azalış `--down`; CSS `.bar`), sıfır ayı soluk. */
function barTone(value: number) {
  return value > 0 ? "up" : value < 0 ? "down" : "flat";
}

/** Okuma etiketinin noktanın altına indiği eşik (çizim alanının üst payı). */
const TAG_FLIP = 0.28;

/** Sıfıra çok yakın ayın çubuğu yine de görünsün (kıl payı, ölçek birimi). */
const MIN_BAR = 1;

function HistoryChart({ series, labels, play }: { series: BoardSeries; labels: BoardLabels; play: boolean }) {
  const points = series.points;
  const last = points.length - 1;
  /* Aynı seri yenilenince son gözlem ileri gidebilir veya geçmiş
     kısalabilir. Sabit indis eski ayda kalır ya da dizinin dışına taşar. */
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked === null ? -1 : points.findIndex((point) => point.t === picked);
  const index = selected < 0 ? last : selected;
  /* Okuyucu grafiği okuyor mu (imleç içeride ya da kaydırıcı oynadı). */
  const [engaged, setEngaged] = useState(false);
  const gradient = useId();
  const bars = series.chart === "bars";
  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    const domain = domainOf(points, series.threshold?.value ?? null, bars);
    const scale = timeScale(points, CHART_W, bars);
    const y = (value: number) => (1 - (value - domain.lo) / (domain.hi - domain.lo)) * CHART_H;
    const coords = points.map((point) => ({ x: scale.x(point.t), y: y(point.value) }));
    const line = coords.map((point, i) => `${i ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join("");
    return { domain, y, coords, line, scale };
  }, [points, series.threshold, bars]);
  if (!geometry) return <p className={styles.noHistory}>{labels.historyEmpty}</p>;
  const { domain, y, coords, line, scale } = geometry;
  const current = points[index];
  const cursor = coords[index];
  const zeroInside = domain.lo < 0 && domain.hi > 0;
  const middle = points[Math.floor(last / 2)];
  const pct = (value: number, total: number) => `${(value / total) * 100}%`;

  const pick = (clientX: number, bounds: DOMRect) => {
    if (bounds.width <= 0) return;
    const target = scale.invert((clientX - bounds.left) / bounds.width);
    let nearest = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].t - target) < Math.abs(points[nearest].t - target)) nearest = i;
    }
    setPicked(points[nearest].t);
  };

  return (
    <div className={styles.history}>
      {/* OLUK: ızgara etiketleri çizim alanının SOLUNDA kendi sütununda.
          Önce çizimin üstündeydiler ve telefonda serinin sol ucu ("%8")
          etiketin üstünden geçiyordu (390, ölçüldü). Etiket birimsiz:
          birim başlıkta ve okuma künyesinde yazıyor; "200 bin" yerine
          "200" oluğu daraltıyor. Yüzde işareti kalıyor, kısa. */}
      <div className={styles.plot}>
        {domain.ticks.map((tick) => (
          <span key={tick} className={`${styles.tick} numeral`} style={{ top: pct(y(tick), CHART_H) }}>
            {formatMacroValue(tick, { ...series.format, unit: "", digits: tickDigits(domain.ticks, series.format.digits) })}
          </span>
        ))}
        <div
          className={styles.canvas}
          onPointerUp={(event) => {
            /* Dikey kaydırma iptal olayıyla biter. Gerçek dokunuşta
               seçilen gözlemi kaydırıcıyla da okunabilir bırak. */
            if (event.pointerType !== "touch" || !event.isPrimary) return;
            setEngaged(true);
            pick(event.clientX, event.currentTarget.getBoundingClientRect());
          }}
          onPointerMove={(event) => {
            /* Dokunmatikte grafik sayfayı kaydırır; okuma alttaki kaydırıcıdan. */
            if (event.pointerType === "touch") return;
            setEngaged(true);
            pick(event.clientX, event.currentTarget.getBoundingClientRect());
          }}
          onPointerLeave={(event) => {
            if (event.pointerType !== "touch") { setPicked(null); setEngaged(false); }
          }}
        >
          {series.threshold && (
            <span className={`${styles.thresholdTag} numeral`} style={{ top: pct(y(series.threshold.value), CHART_H) }}>
              {series.threshold.label}
            </span>
          )}
          <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" role="img" aria-label={`${series.title} · ${points[0].date} - ${points[last].date}`}>
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity=".2" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {domain.ticks.map((tick) => (
              <line key={tick} x1="0" x2={CHART_W} y1={y(tick)} y2={y(tick)} className={styles.gridLine} data-zero={tick === 0 && zeroInside ? "" : undefined} vectorEffect="non-scaling-stroke" />
            ))}
            {series.threshold && (
              <line x1="0" x2={CHART_W} y1={y(series.threshold.value)} y2={y(series.threshold.value)} className={styles.thresholdLine} vectorEffect="non-scaling-stroke" />
            )}
            {/* ÇİZİM KATMANI: seri değişince soldan sağa kırpmayla açılıyor;
                dolgu da aynı kırpımın içinde. Çubuklar da aynı kırpımla:
                aylar soldan sağa sırayla beliriyor. */}
            <g className={styles.draw} data-enter={play || undefined}>
              {bars ? (
                coords.map((point, i) => {
                  const zero = y(0);
                  return (
                    <rect
                      key={points[i].t}
                      x={point.x - scale.barWidth / 2}
                      width={scale.barWidth}
                      y={Math.min(point.y, zero)}
                      height={Math.max(Math.abs(zero - point.y), MIN_BAR)}
                      className={styles.bar}
                      data-tone={barTone(points[i].value)}
                      data-active={i === index || undefined}
                    />
                  );
                })
              ) : (
                <>
                  <path d={`${line}L${coords[last].x},${CHART_H}L${coords[0].x},${CHART_H}Z`} fill={`url(#${gradient})`} />
                  <path d={line} className={styles.chartLine} vectorEffect="non-scaling-stroke" />
                </>
              )}
            </g>
            <line x1={cursor.x} x2={cursor.x} y1="0" y2={CHART_H} className={styles.cursorLine} vectorEffect="non-scaling-stroke" />
          </svg>
          {/* Nokta HTML: SVG'nin oranı serbest (preserveAspectRatio none) ve
              daire orada elipse dönüşürdü. Çizgi oraya varınca beliriyor. */}
          <span className={styles.cursorDot} data-enter={play || undefined} style={{ left: pct(cursor.x, CHART_W), top: pct(cursor.y, CHART_H) }} aria-hidden />
          {/* Okuma etiketi noktanın ÜSTÜNDE; nokta çizim alanının üst
              çeyreğindeyse (seri zirvesinde) ALTINA iner (28 Kasım 2026):
              son değer zirveyken etiket çizim alanından ~50 piksel taşıp
              okuma satırının "Sonraki Açıklama" değerinin üstüne biniyordu
              (1440, sahte veri, ölçüldü).
              DEĞİŞTİ (29 Kasım, "Makro tekrarını azalt"): durgunken etiket
              BASILMAZ. Son gözlemde etiket seçili kartın değerini aynı
              bölümde ikinci kez yazıyordu; nokta son gözlemi zaten
              işaretliyor. Etiket okuyucu grafiği okurken (imleç içeride,
              kaydırıcı oynadı) ya da son gözlemden başka bir ay seçiliyken. */}
          {(engaged || index !== last) && <span className={`${styles.cursorTag} numeral`} data-side={cursor.x > CHART_W / 2 ? "left" : "right"} data-below={cursor.y < CHART_H * TAG_FLIP || undefined} style={{ left: pct(cursor.x, CHART_W), top: pct(cursor.y, CHART_H) }} aria-hidden>
            <small>{current.date}</small>
            {formatMacroValue(current.value, series.format)}
          </span>}
        </div>
      </div>
      <div className={`${styles.axis} numeral`} aria-hidden>
        <span>{points[0].axis}</span>
        <span>{middle.axis}</span>
        <span>{points[last].axis}</span>
      </div>
      <label className={styles.scrub}>
        <span>{labels.history}</span>
        <input
          type="range"
          min="0"
          max={last}
          step="1"
          value={index}
          onChange={(event) => { setEngaged(true); setPicked(points[Number(event.target.value)].t); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { setPicked(null); setEngaged(false); }
          }}
          aria-valuetext={`${current.date}: ${formatMacroValue(current.value, series.format)}`}
        />
      </label>
    </div>
  );
}

/** Izgara etiketinin hane sayısı: adım tam sayıysa ondalık basılmaz. */
function tickDigits(ticks: number[], digits: number) {
  return ticks.every((tick) => Number.isInteger(tick)) ? 0 : Math.min(digits, 2);
}

/* ------------------------------------------------------------- Özet */

/* ESKİ ÖZET IZGARASININ KARARLARI (aynen; ızgara 29 Kasım'da kalktı):
   - AYNI HAT. Kart ızgaranın dört SATIRINI alt ızgara (`subgrid`) olarak
     kullanıyor: başlık/künye, değer/değişim, hedefle ilişki, mini çizgi ve
     çizginin etiketi (31 Ekim'e dek üç satırdı; ilişki hapı künyedeydi).
     Bir satırdaki kartlardan birinin adı iki satıra kırıldığında o satırın
     bütün kartları aynı başlık yüksekliğini alıyor ve değerler aynı hatta
     biter (CLAUDE.md "yan yana duran ölçüler aynı hatta biter").
   - DÖNEM KÜNYESİ HER KARTTA. Seriler aynı günün verisi değil: TÜFE bir ay,
     çekirdek PCE iki ay geriden yayımlanıyor, işsizlik başvuruları
     haftalık, faiz farkı günlük. Değerin hangi döneme ait olduğu adın
     hemen altında; "bugün" izlenimi veren bir sayı yok (veri dürüstlüğü 2).
   DEĞİŞTİ (29 Kasım, sahibinin isteği: "Makro tekrarını azalt"): iki kural
   da bölümün seçici kartlarına taşındı (`SeriesPicker`: alt ızgarayla üç
   satır, dönem her kartta). Mini çizgi kalktı: seçili kartın büyük
   grafiği hemen altında, öteki kartlarınki bir dokunuş uzakta; on bir
   mini çizgi aynı veriyi küçük ölçekte ikinci kez çiziyordu. */

/**
 * Kapak: dört ölçü, altında sayısız DİZİN (29 Kasım).
 *
 * Dizin dört bölümün haritası: bölümün adı ve içindeki göstergelerin
 * adları, her kart kendi bölümüne bir çapa (`#makro-enflasyon`;
 * JavaScript kapalıyken de iner). Değer YAZMAZ: değerin yeri bölümün
 * seçici kartı, kapaktaki dört ölçü de zaten en önemli dördünü söylüyor.
 * Kart başına tek bağlantı, ad başına değil: telefonda üç adın her biri
 * 44 piksellik dokunma hedefi isteseydi dizin üç kat uzardı.
 */
export function MacroSummary({ empty }: { empty: ReactNode }) {
  const { board, labels, jump, select } = useSelection();
  const { series, gauges } = use(board);
  if (series.length === 0) return <>{empty}</>;
  const groups = MACRO_GROUPS.filter((group) => series.some((item) => item.group === group.key));
  return (
    <>
    {/* DÖRT ÖLÇÜ (31 Ekim): dizinin üstünde, veriden kurulmuş çizimler
        ve kısa cümleler (page.tsx → gaugesOf). 25 Ekim'de burada tek bir
        kalın cümle ve altında dönem künyesi vardı. */}
    <MacroGauges
      title={labels.glance}
      gauges={gauges}
      onOpen={(group, id) => {
        select(group, id);
        jump(group);
      }}
    />
    <nav className={styles.index} aria-labelledby="makro-dizin">
      <h2 id="makro-dizin" className={styles.indexTitle}>{labels.all}</h2>
      <ol className={styles.indexGrid} data-count={groups.length}>
        {groups.map((group) => (
          <li key={group.key}>
            <a
              href={`#${group.anchor}`}
              className={styles.indexCard}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                jump(group.key);
              }}
            >
              <span className={styles.indexName}>
                {labels.groups[group.key]}
                <svg viewBox="0 0 16 16" aria-hidden className={styles.indexArrow}><path d="M8 3v10m0 0 4-4m-4 4-4-4" /></svg>
              </span>
              <span className={styles.indexList}>
                {series.filter((item) => item.group === group.key).map((item) => (
                  <span key={item.id}>{item.title}</span>
                ))}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
    </>
  );
}

/* --------------------------------------------------------- Bölümler */

/**
 * Ayrıntı: her grup bir bölüm, bölümün başlığı grubun adı; geniş ekranda
 * ikişer yan yana (CSS). Para politikası bölümü sonraki FOMC şeridini
 * grafiğin altında taşıyor: politika faizi
 * kartının "Sonraki Açıklama" satırı aylık ortalamanın yayın günü, karar
 * günü değil; kararın kendisi o kartta.
 */
export function MacroSections({ fomc }: { fomc: ReactNode }) {
  const { board, labels } = useSelection();
  const { series } = use(board);
  if (series.length === 0) return null;
  const groups = MACRO_GROUPS.filter((group) => series.some((item) => item.group === group.key));
  return (
    <div className={styles.sections}>
      {groups.map((group) => (
        <section key={group.key} id={group.anchor} tabIndex={-1} className={styles.section} aria-labelledby={`${group.anchor}-baslik`}>
          <h2 id={`${group.anchor}-baslik`} className={styles.sectionTitle}>{labels.groups[group.key]}</h2>
          <MacroStage
            group={group.key}
            series={series.filter((item) => item.group === group.key)}
            extra={group.key === "policy" ? fomc : undefined}
          />
        </section>
      ))}
    </div>
  );
}

/**
 * Durum rozeti ne zaman uyarı tonunda (pirinç): Sahm eşiği aşıldığında,
 * eğri ters döndüğünde ya da enflasyon Fed hedefinin üstündeyken. Yeşil/kırmızı değil: rozet bir yön değil bir
 * eşiğe göre konum söylüyor.
 */
function isAlert(series: BoardSeries) {
  if (!series.threshold) return false;
  /* Sahm eşiği dahil, enflasyon hedefinde ise uyarı yok. */
  if (series.threshold.alertWhen === "below") return series.latest < series.threshold.value;
  if (series.id === "SAHMREALTIME") return series.latest >= series.threshold.value;
  return series.latest > series.threshold.value;
}
