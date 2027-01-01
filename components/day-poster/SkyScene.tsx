"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import Image from "next/image";
import { X } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { useLocaleHref } from "@/components/layout/useLocaleHref";
import {
  SKY_MODES,
  buildingPath,
  skylineLayout,
  tagCovers,
  valueTag,
  type District,
  type SkyBuilding,
  type SkyLabel,
  type SkyLayout,
  type SkyMode,
  type SkyModeName,
  type SkyRow,
  type SkyStock,
  type SkyValueTag,
  mainRowIndex,
} from "@/lib/day-skyline";
import type { StoryTone } from "@/lib/day-poster-story";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, directionOf, directionText, formatMoneyCompact, formatPercent } from "@/lib/utils";
import { SkyCity, SkyDefs, SkyLabels } from "./SkyMarks";
import styles from "./SkyScene.module.css";

/**
 * SİLUETİN SAHNESİ — ana sayfanın şeridi (`variant="strip"`) ve Günün
 * Posteri'nin büyük siluetinin (`variant="poster"`) ORTAK etkileşimli
 * hâli (25 Ekim, "Silüet" turu). Yerleşim saf modülde
 * (`lib/day-skyline.ts`), çizim `SkyMarks.tsx`'te; burada sahnenin
 * penceresi (gök + su), etkileşim ve giriş.
 *
 * NEDEN ORTAK. Şerit sunucuda kendi çizimini basıyordu (etkileşimsiz, tek
 * bağlantı), poster ayrı bir istemci bileşeniydi; sahibi ikisini aynı
 * doğrultuda istedi. İki yüzey artık aynı gök, yansıma, çatı ışığı ve
 * pencere ritmini, aynı logo karosunu, aynı ipucunu ve klavyeyi kullanıyor;
 * yalnız düzenleri (`modes`) ve şeridin boşluk tıklaması farklı.
 *
 * NEDEN SVG + HTML. Binalar ve etiketler SVG (sunucuda basılıyor, JS'siz
 * de son hâliyle okunuyor, `viewBox` kabın enine ölçekleniyor, sayfa
 * kaymıyor). Gök ve su HTML katmanı: su sahnenin altından mahalle
 * tabelalarının arkasına kadar iniyor ve tabelalar HTML (ad satır
 * atlayabiliyor).
 *
 * OKUMA KATMANLARI:
 *   - Bakış: siluetin şekli; büyük şirketlerin ve uçların çatısında logo,
 *     sembol ve yüzde.
 *   - Keşif: binaya gel ya da dokun → bina aydınlanır (öteki binalar söner,
 *     binanın sütununda ince bir ışık), ipucunda logo, ad, yüzde, sektör ve
 *     piyasa değeri. Mahalle adına gel → o mahalle öne çıkar.
 *   - ŞERİTTE BÜYÜK KART YALNIZ LOGOLU BİNADA (25 Ekim, "Silüet: etiket"
 *     turu; sahibi: ipucu logolu şirketlerde olsun). ETİKETSİZ BİNANIN
 *     DEĞERİ (25 Ekim gece, "Silüet: değer" turu; sahibi: "Artık diğer
 *     çubuklardaki değerler de yazabilir"): şeritte etiketsiz binaya gelince
 *     binanın TAM ucunda küçük bir değer etiketi (sembol + yüzde, logo ve
 *     kart yok; yerleşimi `valueTag`, lib/day-skyline.ts). Şehir sönmüyor,
 *     mahalle öne çıkmıyor: bina yalnız hafifçe aydınlanıyor (ışık sütunu
 *     ve kontur); etiketin altında kalan çatı etiketi o an sönüyor
 *     (`tagCovers`), iki yazı üst üste binmiyor. Posterde (ayrıntı ekranı)
 *     her binada büyük kart kalıyor.
 *   - İpucu ETİKETİN hizasında: yükselende etiketin üstünde, düşende
 *     altında (etiket yoksa çatıda). Eskiden çatıya açılıyordu; yana
 *     kaymış etiketle bina arasında kalıp ikisinden de kopuk duruyordu.
 *   - Tıklama: HER binada o şirketin sayfası (logolu ve logosuz tutarlı);
 *     şeritte BOŞLUKTA poster (şeridin başlığındaki "Posteri Aç" bağlantısı
 *     aynı yere gidiyor: klavye ve ekran okuyucu için asıl yol o).
 *     Dokunmatikte ilk dokunuş değeri (ipucunu) açar, aynı binaya ikinci
 *     dokunuş sayfayı; ipucundaki bağlantı da sayfayı.
 *   - Klavye: sahne tek sekme durağı (Tab sahneye girer, bir sonraki Tab
 *     sahneden çıkar); ok tuşları BÜTÜN binaları okuma sırasıyla geziyor
 *     (logoluda kart, ötekinde değer etiketi; canlı bölge her binada
 *     "SEMBOL, Ad, yüzde"), Enter şirketin sayfası, Esc kapatır.
 *
 * TELEFON (25 Ekim, "Silüet: mobil" turu; sahibi iPhone ekranlarıyla:
 * "Mobilde buralar daha iyi olmalı"). Telefon düzenleri (`compact`,
 * lib/day-skyline.ts) üç şeyi farklı yapıyor:
 *   - BİLGİ KARTI SAHNENİN ALTINDA. Kart binanın yanında açılınca telefonda
 *     sahnenin ortasına düşüp alt sırayı ve mahalle tabelalarını örtüyordu
 *     (390'da Apple kartı). Şimdi sahnenin altında sabit bir okuma satırı
 *     (`Readout`): logo, sembol, ad, yüzde, mahalle, piyasa değeri ve
 *     "Hisseye Git"; hiçbir şeyi örtmüyor, başka binaya dokununca
 *     değişiyor, çarpıyla kapanıyor. Masaüstü kartı (`Tip`) aynen.
 *   - ETİKET YA TAM GÖRÜNÜR YA HİÇ. Bina seçilince öteki mahallelerin
 *     etiketleri %20'ye sönüyordu (390'da SPCX "sönmüş" duruyordu);
 *     telefonda mahalle odağı yok, değer etiketinin altında kalan çatı
 *     etiketi sönmek yerine o an gizleniyor.
 *   - TABELA KISA ADLA TEK SATIR (`signs`, sözlükte `shortDistricts`).
 *
 * TELEFONDA ETİKET SAHNEDE DEĞİL (27 Ekim, "Silüet: mobil 2"; sahibinin
 * 26 Ekim iPhone ekranı: "iç içe çok kötü duruyor"). Çip etiketler
 * binaların üstüne, suya, ufkun altına biniyordu. Şimdi:
 *   - SAHNE YALNIZ SİLUET: binalar, ufuk, tabelalar; öne çıkan şirketin
 *     binasının ucunda numara rozeti (`SkyLabels`, `label: "pin"`).
 *   - "ÖNE ÇIKANLAR" IZGARASI sahnenin hemen altında (`Highlights`): iki
 *     sütun, her çipte numara, logo, sembol, yüzde (yön renginde) ve
 *     mahalle. Liste `layout.picks` (`skyHighlights`): günün uçları, sonra
 *     en büyükler; şeritte 8, posterde 12 çip.
 *   - İKİ YÖNLÜ: çipe dokununca sahnede bina aydınlanıyor ve okuma satırı
 *     açılıyor; binaya dokununca çipi (varsa) vurgulanıyor. Okuma satırı
 *     sahneyle ızgara arasında açıldığı için ızgara aşağı iniyor; dokunulan
 *     çip parmağın altından kaçmasın diye sayfa o kadar kaydırılıyor
 *     (`anchorRef`).
 *   - Okuma satırı telefonda HER binada (şeritte de): sahnede değer etiketi
 *     yok, ayrıntı tek yerde.
 *
 * HAREKET (bir kez, ekrana girince): gök tonu belirir, mahalleler ufuktan
 * sırayla yükselir, yansıma ardından suya iner, logolar en son oturur
 * (`SkyMarks.module.css`, zaman çizelgesi `RISE_*`). Hareketi azaltana
 * son kare.
 */

type SkyText = Dictionary["daySignature"]["skyline"];

/** Yüzde basamağı — posterin geri kalanıyla aynı. */
const PERCENT_DIGITS = 2;
/** Sokakta (iki mahalle arası) hedef yok: binaya en çok bu kadar (sahne eninin kesri). */
const HIT_SLACK = 0.012;
/** Şeritte binanın ucundan bu kadar ötesi (birim) boşluk sayılıyor. */
const REACH = 16;
/** Etkin binanın ışık sütununun bina kenarından taşması (birim). */
const BEAM_PAD = 3;

export function SkyScene({
  variant,
  modes,
  stocks,
  districts,
  names,
  signs,
  logos,
  sized,
  locale,
  text,
  tone,
  label,
  emptyHref,
}: {
  variant: "strip" | "poster";
  modes: readonly SkyModeName[];
  stocks: SkyStock[];
  districts: District[];
  /** Mahalle anahtarı → okunur ad. */
  names: Record<string, string>;
  /** Mahalle anahtarı → telefondaki tabela adı (kısa; yoksa `names`). */
  signs: Record<string, string>;
  /** Sembol → logo adresi (yalnız depoda olanlar). */
  logos: Record<string, string>;
  sized: boolean;
  locale: Locale;
  text: SkyText;
  /** Günün tonu: gök şafak (yükseliş), alacakaranlık (düşüş) ya da arası. */
  tone: StoryTone;
  /** Sahnenin ekran okuyucu adı. */
  label: string;
  /** Şeritte boşluk tıklamasının gittiği yer (poster). */
  emptyHref?: string;
}) {
  const router = useRouter();
  const { href } = useLocaleHref();
  const rootRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  /* Çipe dokununca okuma satırı ızgaranın üstünde açılıyor: çipin ekrandaki
     yeri önce ve sonra ölçülüp fark kaydırılıyor. */
  const anchorRef = useRef<{ el: HTMLElement; top: number } | null>(null);
  const pct = useCallback((value: number) => formatPercent(value, locale, PERCENT_DIGITS), [locale]);

  const layouts = useMemo(
    () => modes.map((mode) => skylineLayout({ stocks, districts, mode, signs })),
    [modes, stocks, districts, signs],
  );
  /* Telefonda bilgi kartı sahnenin altında, her binada. */
  const readout = active !== null && layouts.some((layout) => specOf(layout).compact) ? active : null;
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!anchor || !anchor.el.isConnected) return;
    const shift = anchor.el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
  }, [active]);

  /* Soldan sağa okuma sırası: bütün düzenlerde aynı (sıralar mahalle
     sırasının bitişik parçaları). */
  const order = useMemo(() => districts.flatMap((d) => d.members), [districts]);
  /* GİRİŞ — sahne ekrana girince bir kez. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const open = () => root.setAttribute("data-in", "");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      open();
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        open();
        io.disconnect();
      },
      { threshold: 0.2 },
    );
    io.observe(root);
    return () => io.disconnect();
  }, []);

  /* Dokunmatikte ipucu, sahnenin dışına dokununca kapanıyor. */
  useEffect(() => {
    if (active === null) return;
    const onDown = (event: globalThis.PointerEvent) => {
      if (!(event.target instanceof Node) || !rootRef.current?.contains(event.target)) setActive(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [active]);

  const announce = useCallback(
    (i: number | null) => {
      if (!liveRef.current) return;
      liveRef.current.textContent = i === null ? "" : `${stocks[i].symbol}, ${stocks[i].name}, ${pct(stocks[i].change)}`;
    },
    [stocks, pct],
  );

  const pick = useCallback(
    (i: number, el: HTMLElement) => {
      anchorRef.current = { el, top: el.getBoundingClientRect().top };
      const next = active === i ? null : i;
      setActive(next);
      announce(next);
    },
    [active, announce],
  );

  const openStock = useCallback((i: number) => router.push(href(`/hisse/${stocks[i].symbol}`)), [router, href, stocks]);
  const openEmpty = useCallback(() => {
    if (emptyHref) router.push(href(emptyHref));
  }, [router, href, emptyHref]);

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (order.length === 0) return;
    const at = active === null ? -1 : order.indexOf(active);
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = order[Math.min(order.length - 1, at + 1)];
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = order[Math.max(0, at - 1)];
    else if (event.key === "Home") next = order[0];
    else if (event.key === "End") next = order[order.length - 1];
    else if (event.key === "Enter" && active !== null) {
      event.preventDefault();
      openStock(active);
      return;
    } else if (event.key === "Escape") {
      setActive(null);
      announce(null);
      return;
    } else return;
    event.preventDefault();
    setActive(next ?? null);
    announce(next ?? null);
  };


  return (
    <div ref={rootRef} className={styles.root} data-variant={variant} data-tone={tone} data-sky-scene="">
      <div
        className={styles.scene}
        tabIndex={0}
        role="group"
        aria-label={label}
        onKeyDown={onKey}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActive(null);
        }}
      >
        {layouts.map((layout) => (
          <div key={layout.mode} className={styles.mode} data-mode={layout.mode}>
            {layout.rows.map((row, r) => (
              <SkyRowView
                key={r}
                signs={signs}
                layout={layout}
                row={row}
                rowIndex={r}
                stocks={stocks}
                names={names}
                logos={logos}
                active={active}
                tags={variant === "strip"}
                hoverDistrict={district}
                onActive={setActive}
                onDistrict={setDistrict}
                onOpen={openStock}
                onEmpty={emptyHref ? openEmpty : undefined}
                pct={pct}
                text={text}
                sized={sized}
                locale={locale}
              />
            ))}
            {specOf(layout).compact && readout !== null && (
              <Readout
                stock={stocks[readout]}
                logo={logos[stocks[readout].symbol]}
                district={names[stocks[readout].district] ?? ""}
                clip={layout.rows.some((row) => row.buildings.some((b) => b.i === readout && b.clip))}
                pct={pct}
                text={text}
                sized={sized}
                locale={locale}
                onClose={() => {
                  setActive(null);
                  announce(null);
                }}
              />
            )}
            {specOf(layout).compact && layout.picks.length > 0 && (
              <Highlights
                picks={layout.picks}
                stocks={stocks}
                logos={logos}
                signs={signs}
                names={names}
                active={active}
                pct={pct}
                text={text}
                heading={variant === "strip" ? "h3" : "h4"}
                onPick={pick}
              />
            )}
          </div>
        ))}
      </div>
      <p ref={liveRef} className="sr-only" aria-live="polite" />
    </div>
  );
}

/* ------------------------------------------------------------------ SIRA */

function SkyRowView({
  layout,
  row,
  rowIndex,
  stocks,
  names,
  signs,
  logos,
  active,
  tags,
  hoverDistrict,
  onActive,
  onDistrict,
  onOpen,
  onEmpty,
  pct,
  text,
  sized,
  locale,
}: {
  layout: SkyLayout;
  row: SkyRow;
  rowIndex: number;
  stocks: SkyStock[];
  names: Record<string, string>;
  signs: Record<string, string>;
  logos: Record<string, string>;
  active: number | null;
  /** Etiketsiz binada büyük kart yerine değer etiketi (şerit). */
  tags: boolean;
  /** Fareyle üzerine gelinen mahalle adı. */
  hoverDistrict: string | null;
  onActive: (i: number | null) => void;
  onDistrict: (key: string | null) => void;
  onOpen: (i: number) => void;
  onEmpty?: () => void;
  pct: (value: number) => string;
  text: SkyText;
  sized: boolean;
  locale: Locale;
}) {
  const height = row.bottom - row.top;
  const compact = specOf(layout).compact === true;
  const pointer = useRef<{ type: string; was: number | null }>({ type: "mouse", was: null });
  /* İSABET. Fare binanın SÜTUNUNU tutuyor (bina 2 birim de olsa dikey
     şeridin tamamı hedef; dataviz: isabet alanı işaretten büyük); çatı
     etiketi (logo karosu) de binasının hedefi. Şeritte boşluk tıklaması
     posteri açtığı için sütun gökte sonsuza uzanmıyor: binanın ucundan
     `REACH` birim ötesi boşluk. Her bina hedef (25 Ekim gece; etiket
     turunda şeritte yalnız etiketliler hedefti). */
  const targets = row.buildings;
  const hit = (event: PointerEvent<SVGSVGElement>): SkyBuilding | null => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * layout.width;
    const y = row.top + ((event.clientY - box.top) / box.height) * height;
    const onLabel = row.labels.find((l) => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h);
    if (onLabel) return targets.find((b) => b.i === onLabel.i) ?? null;
    let best: SkyBuilding | null = null;
    let dist = Infinity;
    for (const b of targets) {
      const d = x < b.x ? b.x - x : x > b.x + b.w ? x - b.x - b.w : 0;
      if (d < dist) {
        dist = d;
        best = b;
      }
    }
    if (!best || dist > layout.width * HIT_SLACK) return null;
    if (onEmpty) {
      const top = best.dir === 1 ? -best.h : best.dir === -1 ? 0 : -best.h / 2;
      const bottom = best.dir === 1 ? 0 : best.dir === -1 ? best.h : best.h / 2;
      if (y < top - REACH || y > bottom + REACH) return null;
    }
    return best;
  };
  const activeB = active === null ? null : (targets.find((b) => b.i === active) ?? null);
  const activeLabel = activeB ? (row.labels.find((label) => label.i === activeB.i) ?? null) : null;
  /* Şeritte etiketsiz binanın değer etiketi; altında kalan çatı etiketleri
     o an sönüyor. */
  const tag = useMemo<SkyValueTag | null>(
    () => (tags && !compact && activeB && !activeLabel ? valueTag(activeB, stocks[activeB.i], SKY_MODES[layout.mode]) : null),
    [tags, compact, activeB, activeLabel, stocks, layout.mode],
  );
  const covered = useMemo(() => (tag ? new Set(tagCovers(tag, row.labels)) : null), [tag, row.labels]);
  /* Etkin binanın mahallesi de öne çıkıyor (klavyeyle gezerken nerede
     olduğun belli); değer etiketinde öne çıkmıyor (hafif dokunuş). */
  const focusDistrict = hoverDistrict ?? (activeB && !tag && !compact ? stocks[activeB.i].district : null);
  /* Ufkun sahnedeki yeri (kesir): gök üstünde, su altında. */
  const horizon = -row.top / height;
  /* Tabela ızgarası: sokak, mahalle, sokak … (sahne eninin yüzdesi). */
  const pctW = (w: number) => `${((Math.max(0, w) / layout.width) * 100).toFixed(4)}%`;
  /* Telefonda tabela kendi kutusunda (`span.sign`, yana kaymış olabilir);
     mahallenin çizgisi yine mahallenin eninde (`--line-*`). */
  /* KUTU SAHNENİN İÇİNDE (28 Kasım, Görsel Tur 5). Mahalle tabelası en az
     `minDistrictW` geniş ve binalarının ortasında duruyor; uçtaki mahalle
     ("Sanayi −%0,43") bu yüzden sahnenin sağ kenarını aşıyordu, son sokak
     sütunu negatif → 0 oluyor ve ızgara %100'ü geçiyordu: li ul'den 1440'ta
     4,7, 1024'te 4,8, 768'de 3,5 piksel taşıyordu (`olc.mjs` taşan↔).
     Uçtaki kutu önce komşusuyla arasındaki sokağa doğru kaydırılır, yer
     kalmazsa kenarda kırpılır; eni ve ortası mümkün olduğunca korunur. */
  const boxes = row.districts.map((span) => ({ ...(span.sign ?? { x0: span.x0, x1: span.x1 }) }));
  for (let j = boxes.length - 1; j >= 0; j--) {
    const box = boxes[j];
    const right = j === boxes.length - 1 ? layout.width : boxes[j + 1].x0;
    if (box.x1 > right) {
      const floor = j === 0 ? 0 : boxes[j - 1].x1;
      const shift = Math.min(box.x1 - right, Math.max(0, box.x0 - floor));
      box.x0 -= shift;
      box.x1 = Math.min(box.x1 - shift, right);
    }
  }
  for (let j = 0; j < boxes.length; j++) {
    const box = boxes[j];
    const left = j === 0 ? 0 : boxes[j - 1].x1;
    if (box.x0 < left) {
      const ceil = j === boxes.length - 1 ? layout.width : boxes[j + 1].x0;
      const shift = Math.min(left - box.x0, Math.max(0, ceil - box.x1));
      box.x1 += shift;
      box.x0 = Math.max(box.x0 + shift, left);
    }
  }
  const columns = boxes
    .flatMap((box, j) => [pctW(box.x0 - (j === 0 ? 0 : boxes[j - 1].x1)), pctW(box.x1 - box.x0)])
    .concat(pctW(layout.width - (boxes.at(-1)?.x1 ?? 0)))
    .join(" ");
  const lineStyle = (j: number): CSSProperties | undefined => {
    const span = row.districts[j];
    if (!span.sign) return undefined;
    // Kutu yukarıda kenara kaydırılmış olabilir: çizgi kutunun KENDİSİNE göre.
    const box = boxes[j];
    const w = box.x1 - box.x0;
    return {
      "--line-l": ((span.x0 - box.x0) / w).toFixed(4),
      "--line-w": ((span.x1 - span.x0) / w).toFixed(4),
    } as CSSProperties;
  };

  return (
    <div
      className={styles.row}
      data-main={rowIndex === mainRowIndex(layout) || undefined}
      style={{ "--hz": horizon.toFixed(4) } as CSSProperties}
    >
      <div className={styles.stage}>
        <span className={styles.sky} aria-hidden />
        <span className={styles.water} aria-hidden />
        <svg
          viewBox={`0 ${row.top.toFixed(2)} ${layout.width} ${height.toFixed(2)}`}
          className={styles.svg}
          aria-hidden
          onPointerMove={(event) => {
            pointer.current.type = event.pointerType;
            if (event.pointerType !== "mouse") return;
            const b = hit(event);
            onActive(b ? b.i : null);
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") onActive(null);
          }}
          onPointerDown={(event) => {
            pointer.current = { type: event.pointerType, was: active };
            if (event.pointerType === "mouse") return;
            const b = hit(event);
            onActive(b ? b.i : null);
          }}
          onClick={(event) => {
            const b = hit(event as unknown as PointerEvent<SVGSVGElement>);
            if (pointer.current.type === "mouse") {
              if (b) onOpen(b.i);
              else onEmpty?.();
              return;
            }
            /* Dokunmatik: binaya ilk dokunuş değeri (ipucunu) açtı, AYNI
               binaya ikinci dokunuş sayfasını açıyor; boşluğa dokunuş açık
               bir ipucunu kapatıyor, ipucu yokken posteri açıyor. */
            if (b && pointer.current.was === b.i) onOpen(b.i);
            else if (!b && pointer.current.was === null) onEmpty?.();
          }}
        >
          <SkyDefs layout={layout} row={row} rowIndex={rowIndex} />
          {activeB && (
            <rect
              className={styles.beam}
              x={activeB.x - BEAM_PAD}
              y={row.top}
              width={activeB.w + BEAM_PAD * 2}
              height={height}
              rx={BEAM_PAD}
            />
          )}
          <SkyCity layout={layout} row={row} rowIndex={rowIndex} stocks={stocks} district={focusDistrict} dimmed={activeB !== null && !tag} />
          {activeB && (
            <path
              d={buildingPath(activeB)}
              className={cn(styles.focus, activeB.dir === 1 ? styles.up : activeB.dir === -1 ? styles.down : styles.flat)}
              vectorEffect="non-scaling-stroke"
            />
          )}
          <SkyLabels
            layout={layout}
            row={row}
            rowIndex={rowIndex}
            stocks={stocks}
            logos={logos}
            pct={pct}
            district={focusDistrict}
            active={active}
            muted={covered}
            hideMuted={compact}
          />
          {tag && <ValueTag tag={tag} stock={stocks[tag.i]} font={SKY_MODES[layout.mode].font} pct={pct} />}
        </svg>
        {activeB && !tag && !compact && (
          <Tip
            b={activeB}
            label={activeLabel}
            row={row}
            layout={layout}
            stock={stocks[activeB.i]}
            district={names[stocks[activeB.i].district] ?? ""}
            logo={logos[stocks[activeB.i].symbol]}
            pct={pct}
            text={text}
            sized={sized}
            locale={locale}
          />
        )}
      </div>
      <ul className={styles.districts} data-compact={compact || undefined} style={{ gridTemplateColumns: columns }} aria-hidden>
        {row.districts.map((span, j) => (
          <li
            key={span.key}
            className={styles.district}
            data-sky-district=""
            data-on={focusDistrict === span.key || undefined}
            data-off={focusDistrict !== null && focusDistrict !== span.key ? "" : undefined}
            data-sign={span.sign ? "" : undefined}
            style={{ gridColumn: j * 2 + 2, ...lineStyle(j) }}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") onDistrict(span.key);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") onDistrict(null);
            }}
          >
            <span className={styles.districtName} title={compact ? names[span.key] : undefined}>
              {(compact ? signs[span.key] : undefined) ?? names[span.key] ?? span.key}
            </span>
            <span className={cn(styles.districtValue, directionText(directionOf(span.change)))}>{pct(span.change)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Düzenin ölçüleri, isteğe bağlı alanlarıyla (`compact`, `tiers`). */
const specOf = (layout: SkyLayout): SkyMode => SKY_MODES[layout.mode];

/* ------------------------------------------------------------ DEĞER ETİKETİ */

/** Bağ çizgisinin çatıdaki noktası (birim) — çatı etiketininkiyle aynı. */
const TAG_ANCHOR_R = 2.4;
/** Sembol ile yüzde arası (punto katı) ve taban çizgisi (satırın kesri). */
const TAG_SPACE = 0.35;
const TAG_BASELINE = 0.8;

/**
 * Etiketsiz binanın değeri: sembol (metin mürekkebi) ve yüzde (yön
 * renginde), binanın ucunda. Kart yok; metnin çevresinde panelin zemin
 * tonunda ince bir hale var, binaların üstünde de okunuyor. Yeri
 * `valueTag`ten (lib/day-skyline.ts).
 */
function ValueTag({ tag, stock, font, pct }: { tag: SkyValueTag; stock: SkyStock; font: number; pct: (value: number) => string }) {
  const tone = stock.change > 0 ? styles.up : stock.change < 0 ? styles.down : styles.flat;
  const line = tag.h / tag.lines;
  const base = (n: number) => tag.y + line * n + line * TAG_BASELINE;
  return (
    <g className={styles.valueTag} data-sky-tag="">
      {tag.leader && (
        <>
          <line
            className={styles.tagLeader}
            x1={tag.leader.x}
            x2={tag.leader.x}
            y1={tag.leader.y1}
            y2={tag.leader.y2}
            vectorEffect="non-scaling-stroke"
          />
          <circle className={styles.tagAnchor} cx={tag.leader.x} cy={tag.leader.y1} r={TAG_ANCHOR_R} />
        </>
      )}
      {tag.lines === 1 ? (
        <text className={styles.tagText} x={tag.cx} y={base(0)} fontSize={font} textAnchor="middle">
          <tspan className={styles.tagSymbol}>{stock.symbol}</tspan>
          <tspan className={cn(styles.tagValue, tone)} dx={font * TAG_SPACE}>
            {pct(stock.change)}
          </tspan>
        </text>
      ) : (
        <>
          <text className={cn(styles.tagText, styles.tagSymbol)} x={tag.cx} y={base(0)} fontSize={font} textAnchor="middle">
            {stock.symbol}
          </text>
          <text className={cn(styles.tagText, styles.tagValue, tone)} x={tag.cx} y={base(1)} fontSize={font} textAnchor="middle">
            {pct(stock.change)}
          </text>
        </>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ İPUCU */

function Tip({
  b,
  label,
  row,
  layout,
  stock,
  district,
  logo,
  pct,
  text,
  sized,
  locale,
}: {
  b: SkyBuilding;
  /** Binanın etiketi: ipucu onun hizasında açılıyor. */
  label: SkyLabel | null;
  row: SkyRow;
  layout: SkyLayout;
  stock: SkyStock;
  district: string;
  logo: string | undefined;
  pct: (value: number) => string;
  text: SkyText;
  sized: boolean;
  locale: Locale;
}) {
  const height = row.bottom - row.top;
  /* Etiketin ekseninde (binanınkinden en çok `LABEL_MAX_SHIFT` uzak);
     yükselende etiketin (yoksa çatının) üstünde, düşende altında. */
  const f = (label ? label.x + label.w / 2 : b.x + b.w / 2) / layout.width;
  const edge = label ? (b.dir === -1 ? label.y + label.h : label.y) : b.dir === -1 ? b.h : -b.h;
  const top = ((edge - row.top) / height) * 100;
  const style = {
    left: `${f * 100}%`,
    top: `${top}%`,
    "--tip-x": `${-f * 100}%`,
  } as CSSProperties;
  return (
    <div className={styles.tip} data-dir={b.dir === -1 ? "down" : "up"} style={style} role="presentation">
      <span className={styles.tipHead}>
        {logo ? <Image src={logo} alt="" width={28} height={28} unoptimized className={styles.tipLogo} /> : null}
        <span className={styles.tipId}>
          <span className={styles.tipSymbol}>{stock.symbol}</span>
          <span className={styles.tipName}>{stock.name}</span>
        </span>
        <span className={cn(styles.tipValue, directionText(directionOf(stock.change)))}>{pct(stock.change)}</span>
      </span>
      <span className={styles.tipMeta}>
        {district}
        {stock.cap !== null && sized ? ` · ${text.tipCap.replace("{cap}", formatMoneyCompact(stock.cap, locale))}` : ""}
      </span>
      {b.clip && <span className={styles.tipMeta}>{text.tipClip}</span>}
      <Link href={`/hisse/${stock.symbol}`} className={styles.tipLink}>
        {stock.symbol} →
      </Link>
    </div>
  );
}

/* ----------------------------------------------------------- OKUMA SATIRI */

/** Logosu olmayan şirkette karoda sembolün baş harfleri. */
const READOUT_INITIALS = 2;
const READOUT_LOGO = 32;

/**
 * Telefonda seçili binanın okuma satırı — sahnenin ALTINDA, akışın içinde
 * (gerekçe dosyanın başında, "TELEFON"). İki satır: kimlik ve yüzde;
 * mahalle, piyasa değeri ve şirket sayfası. Kapatma 44 piksellik hedef.
 */
function Readout({
  stock,
  logo,
  district,
  clip,
  pct,
  text,
  sized,
  locale,
  onClose,
}: {
  stock: SkyStock;
  logo: string | undefined;
  district: string;
  /** Bina ölçeğin dışında, tavanda kesik. */
  clip: boolean;
  pct: (value: number) => string;
  text: SkyText;
  sized: boolean;
  locale: Locale;
  onClose: () => void;
}) {
  return (
    <div className={styles.readout} data-sky-readout="">
      {logo ? (
        <Image src={logo} alt="" width={READOUT_LOGO} height={READOUT_LOGO} unoptimized className={styles.readoutLogo} />
      ) : (
        <span className={cn(styles.readoutLogo, styles.readoutInitials)} aria-hidden>
          {stock.symbol.slice(0, READOUT_INITIALS)}
        </span>
      )}
      <span className={styles.readoutId}>
        <span className={styles.tipSymbol}>{stock.symbol}</span>
        <span className={styles.tipName}>{stock.name}</span>
      </span>
      <span className={cn(styles.readoutValue, directionText(directionOf(stock.change)))}>{pct(stock.change)}</span>
      <button type="button" className={styles.readoutClose} aria-label={text.readoutClose} onClick={onClose}>
        <X size={16} weight="bold" aria-hidden />
      </button>
      {/* Mahalle ve piyasa değeri alt alta: yan yana "Piyasa / Değeri"
          arasından kırılıyordu (390, bağlantının yanında ~190 piksel). */}
      <span className={styles.readoutMeta}>
        <span>{district}</span>
        {stock.cap !== null && sized && <span>{text.tipCap.replace("{cap}", formatMoneyCompact(stock.cap, locale))}</span>}
        {clip && <span>{text.tipClip}</span>}
      </span>
      <Link href={`/hisse/${stock.symbol}`} className={styles.readoutLink}>
        {text.readoutOpen} →
      </Link>
    </div>
  );
}

/* ------------------------------------------------------- ÖNE ÇIKANLAR */

/** Çipteki logo (piksel) — okuma satırınınkinden küçük. */
const CHIP_LOGO = 28;

/**
 * Telefonda sahnenin altındaki "Öne Çıkanlar" ızgarası (gerekçe dosyanın
 * başında, "TELEFONDA ETİKET SAHNEDE DEĞİL"). Sıra ve numara sahnedeki
 * rozetlerle aynı (`layout.picks`). Çip bir düğme: dokununca binayı seçiyor
 * (okuma satırı açılıyor), seçiliyse bırakıyor; şirketin sayfası okuma
 * satırındaki bağlantıda.
 */
function Highlights({
  picks,
  stocks,
  logos,
  signs,
  names,
  active,
  pct,
  text,
  heading: Heading,
  onPick,
}: {
  picks: number[];
  stocks: SkyStock[];
  logos: Record<string, string>;
  signs: Record<string, string>;
  names: Record<string, string>;
  active: number | null;
  pct: (value: number) => string;
  text: SkyText;
  heading: "h3" | "h4";
  onPick: (i: number, el: HTMLElement) => void;
}) {
  /* MAHALLE ADI YA HER ÇİPTE YA HİÇBİRİNDE. Ad yüzdenin yanına sığmazsa alt
     satıra kayıp gizleniyor (CSS); 390'da bazı çiplerde görünüp bazılarında
     görünmemesi ızgarayı dağınık gösteriyordu. Birinde bile sığmıyorsa
     hepsinde kapalı; ızgaranın eni değişince yeniden ölçülüyor. */
  const listRef = useRef<HTMLOListElement>(null);
  const [districts, setDistricts] = useState(true);
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    /* `visibility: hidden` yerleşimi değiştirmiyor: gizliyken de ölçülüyor. */
    const measure = () =>
      setDistricts(
        [...list.querySelectorAll<HTMLElement>("[data-chip-district]")].every(
          (el) => el.offsetTop === (el.previousElementSibling as HTMLElement | null)?.offsetTop,
        ),
      );
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={styles.highlights}>
      <Heading className={styles.highlightsTitle}>{text.highlights}</Heading>
      <ol ref={listRef} className={styles.chips} data-districts={districts ? "" : "off"}>
        {picks.map((i, n) => {
          const stock = stocks[i];
          const logo = logos[stock.symbol];
          const district = signs[stock.district] ?? names[stock.district] ?? "";
          return (
            <li key={stock.symbol}>
              <button
                type="button"
                className={styles.chip}
                data-sky-chip={stock.symbol}
                data-on={active === i || undefined}
                aria-pressed={active === i}
                aria-label={text.highlightLabel
                  .replace("{n}", String(n + 1))
                  .replace("{symbol}", stock.symbol)
                  .replace("{name}", stock.name)
                  .replace("{pct}", pct(stock.change))
                  .replace("{district}", names[stock.district] ?? district)}
                onClick={(event) => onPick(i, event.currentTarget)}
              >
                <span className={styles.chipMark} aria-hidden>
                  {logo ? (
                    <Image src={logo} alt="" width={CHIP_LOGO} height={CHIP_LOGO} unoptimized className={styles.chipLogo} />
                  ) : (
                    <span className={cn(styles.chipLogo, styles.readoutInitials)}>{stock.symbol.slice(0, READOUT_INITIALS)}</span>
                  )}
                  <span className={styles.chipNo}>{n + 1}</span>
                </span>
                <span className={styles.chipSymbol} aria-hidden>
                  {stock.symbol}
                </span>
                {/* Yüzde ve mahalle ikinci satırda: 360'ta çip 140 piksel, sembol
                    ile yüzde yan yana sığmıyordu ("CR…", "GO…"). */}
                <span className={styles.chipMeta} aria-hidden>
                  <span className={cn(styles.chipValue, directionText(directionOf(stock.change)))}>{pct(stock.change)}</span>
                  <span className={styles.chipDistrict} data-chip-district="">
                    {district}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
