"use client";

import { useId, useState, type ReactNode } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { EmptyState, PanelLink } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { SELECTION_TRANSITION } from "@/lib/motion";
import type { BriefPeriod } from "@/lib/brief";
import styles from "./BriefSwitch.module.css";

/**
 * Ana sayfadaki özet kartı — günlük ve haftalık aynı kartın iki sekmesi.
 *
 * NEDEN SEKME: haftalık bülten yazılıyordu ama ana sayfadan görünmüyordu;
 * ona ulaşmanın tek yolu kartın altındaki arşiv bağlantısını takip edip
 * /bulten'de ikinci bir sekmeye basmaktı. Yani haftada bir yazılan metni
 * bulmak için iki tıklama ve bir sayfa geçişi gerekiyordu. Sekme, iki metni
 * de aynı yüzeyde ve tek dokunuşta okunur kılıyor.
 *
 * Durum istemcide tutuluyor, sorgu parametresiyle değil: sekme değişimi bir
 * gezinme değil, aynı kartın diğer yüzü. İki metin de sunucudan birlikte
 * geliyor, geçişte ağ isteği yok.
 *
 * ESKİ KAYIT GÖSTERİLİR. Günlük özet 16:00'da, haftalık pazartesi 09:30'da
 * yazılıyor. Kart eskiden yalnızca BUGÜNÜN kaydını arıyordu; o saate kadar
 * sayfanın en önemli kutusu boş duruyordu. Artık en son yazılan metin
 * gösteriliyor ve tarihi bugünden eskiyse üstünde bunu söyleyen bir uyarı
 * duruyor — okur, hangi güne baktığını ve yenisinin ne zaman geleceğini
 * bilerek okuyor.
 */

export type BriefView = {
  headline: string;
  /** "Claude · 16:12 Yayımlandı" — manşetin altındaki künye (6 Kasım'a
      kadar sağ üstteydi; üst künye yok). */
  stamp: string;
  /** Kaydın kendi tarihi: "1 Ağustos Cumartesi" ya da "28.07 – 01.08". */
  dateLabel: string;
  /** Telefonun kısa tarihi ("31 Ara"): künye tek satıra sığsın. */
  dateShort: string;
  /** Kayıt güncel değilse uyarı cümlesi; günceldeyse null. */
  staleNote: string | null;
  /** Kayıt okunan dilde değilse dil notu; çeviri varsa null. */
  langNote: string | null;
  /** Kayıt bu döneme mi ait — rozet bunun için. */
  current: boolean;
  archiveHref: string;
};

type BriefSwitchLabels = {
  tabs: Record<BriefPeriod, string>;
  titles: Record<BriefPeriod, string>;
  empty: Record<BriefPeriod, string>;
  currentBadge: Record<BriefPeriod, string>;
  periodLabel: string;
  archive: string;
};

export function BriefSwitch({
  daily,
  weekly,
  dailyBody,
  weeklyBody,
  labels,
}: {
  daily: BriefView | null;
  weekly: BriefView | null;
  /**
   * Gövdeler SUNUCUDA çizilip buraya slot olarak geliyor.
   *
   * Eskiden ham markdown metinleri prop olarak geçiyor ve `BriefBody`
   * (191 satırlık mini ayrıştırıcı) bu istemci bileşeninden import edildiği
   * için o da istemci demetine giriyordu. Yani ekranda tek seferde biri
   * görünen iki metnin TAMAMI indiriliyor ve ayrıştırma tarayıcıda
   * yapılıyordu — ana sayfa bu kartı her açılışta basıyor.
   *
   * İkisi de props içinde hazır olduğu için sekme geçişinde yine ağ isteği
   * yok; değişen tek şey hangi ağacın çizildiği.
   */
  dailyBody?: ReactNode;
  weeklyBody?: ReactNode;
  labels: BriefSwitchLabels;
}) {
  const [period, setPeriod] = useState<BriefPeriod>("daily");
  const pillId = useId();
  /* GEÇİŞİN YÖNÜ — yalnızca okuyucu sekme değiştirdiğinde dolu. Kart ana
     sayfanın ilk ekranında; ilk çizimde animasyon oynasaydı sunucunun tam
     boyadığı metin yüklenirken kayıp soluklaşırdı (23 Eylül kuralı:
     ilk ekran hidrasyonda kımıldamaz). Haftalık sağdaki sekme, içerik
     oradan geliyor; Günlük'e dönüşte soldan. */
  const [direction, setDirection] = useState<"next" | "prev" | null>(null);
  const choose = (next: BriefPeriod) => {
    if (next === period) return;
    setDirection(next === "weekly" ? "next" : "prev");
    setPeriod(next);
  };

  /**
   * Ok tuşlarıyla sekme gezinmesi (ARIA "tabs" kalıbı).
   *
   * Yeni sekme seçildiğinde odak da ona taşınıyor: gezici sekme sırasında
   * eski sekme `tabIndex={-1}` oluyor ve odak hiçbir yere tutunmadan
   * gövdeye düşerdi.
   */
  function sekmeTusu(olay: React.KeyboardEvent<HTMLButtonElement>) {
    const sira = ["daily", "weekly"] as const;
    const simdi = sira.indexOf(period);
    let hedef = simdi;
    if (olay.key === "ArrowRight" || olay.key === "ArrowDown") {
      hedef = (simdi + 1) % sira.length;
    } else if (olay.key === "ArrowLeft" || olay.key === "ArrowUp") {
      hedef = (simdi - 1 + sira.length) % sira.length;
    } else if (olay.key === "Home") {
      hedef = 0;
    } else if (olay.key === "End") {
      hedef = sira.length - 1;
    } else {
      return;
    }
    olay.preventDefault();
    choose(sira[hedef]);
    olay.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`#brief-tab-${sira[hedef]}`)
      ?.focus();
  }
  const brief = period === "daily" ? daily : weekly;
  const body = period === "daily" ? dailyBody : weeklyBody;

  const tabs = (
    <div
      role="tablist"
      aria-label={labels.periodLabel}
      /* Sekmeler de aralık anahtarıyla aynı dilde: ray + hap
         (`components/ui/primitives.tsx` → Segment). Kenarlıklı kutuydu ve
         sayfadaki öteki iki denetimden (Günlük/Haftalık anahtarı, tema
         anahtarı) farklı görünüyordu.

         SEKME SÖZLEŞMESİ: ok tuşları, Home ve End sekmeler arasında
         geziyor; sekme sırası GEZİCİ (yalnızca seçili sekme Tab sırasında).
         Rolü ilan edip davranışını vermemek, hiç ilan etmemekten kötü.
         Ray kuyu, hap bir basamak yüksek — Segment ile aynı (3 Kasım). */
      className="inline-flex gap-0.5 rounded-full bg-surface-elevated p-[3px] text-small shadow-(--shadow-well)"
    >
      {(["daily", "weekly"] as const).map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={`brief-tab-${key}`}
          aria-controls="brief-panel"
          aria-selected={period === key}
          tabIndex={period === key ? 0 : -1}
          onKeyDown={sekmeTusu}
          onClick={() => choose(key)}
          className={cn(
            /* Telefonda 44px: 34px'lik sekmeler dokunma eşiğinin altındaydı
               ve bunlar bültenin tek denetimi. Masaüstünde imleç hassas,
               orada 34px yeterli. */
            "relative min-h-11 rounded-full px-3.5 transition-colors sm:min-h-8 sm:px-4",
            period === key
              ? "font-semibold text-on-primary"
              : "text-body hover:text-strong",
          )}
        >
          {/* HAP KAYIYOR (14 Ekim). Dolgu her düğmenin kendi arka planıydı:
              seçim değişince bir düğmede sönüp ötekinde beliriyordu, oysa
              hemen altındaki panel YÖNLÜ kayıyor (`brief-enter-next/prev`)
              ve sitenin öteki seçim işaretleri kayarak gider (SectionNav
              göstergesi, TabUnderline). Hap `layoutId` ile sekmeden sekmeye
              yolculuk ediyor; yolu panelin kayış yönünü önceden söylüyor.
              Azaltılmış harekette MotionConfig (reducedMotion="user")
              yerleşim animasyonunu zaten kapatıyor. */}
          {period === key && (
            <motion.span
              aria-hidden="true"
              layoutId={`${pillId}-brief-pill`}
              className="absolute inset-0 rounded-full bg-primary shadow-(--shadow-raised)"
              transition={SELECTION_TRANSITION}
            />
          )}
          <span className="relative">{labels.tabs[key]}</span>
        </button>
      ))}
    </div>
  );

  return (
    /* Zemin BEYAZ BELGE, tint değil.
       Panel bir süre mavi degrade taşıdı ve sayfadaki en uzun metin onun
       üstünde duruyordu: tint, gövde metninin kontrastını düşürüyor ve
       "okunacak yer" yerine "vurgulanmış kutu" gibi okunuyordu. Accent
       kenarlık kalıyor — bültenin günün başyazısı olduğu oradan belli.

       DENETİMLER METNİN ÜSTÜNDE, HER GENİŞLİKTE (24 Eylül). ≥1200'de
       künye, sekmeler ve arşiv sağda yapışkan bir raydaydı; bülten
       kaydırıldıkça ray kayıyor ve metnin sağında hep bir sütunluk boşluk
       varmış gibi duruyordu. Gerekçe BriefSwitch.module.css'te. */
    <section aria-label={labels.titles[period]} className={cn("rounded-xl border border-primary-faint bg-surface-solid p-5", styles.card)}>
      {/* ÜST SATIRDA YALNIZ DENETİM (6 Kasım). "Claude · 17:00" künyesi
          burada, sekmelerin solunda duruyordu; üst künye/kicker 9 Ekim'de
          kalktı (`PageHeader` yorumu) ve başlığa ait bilgi başlığın ALTINA
          iner. Tarih, "Bugün" rozeti ve imza artık manşetin altında tek
          künye satırı; ray yalnız sekmeler ve arşiv bağlantısı. */}
      <div className={styles.rail} data-empty={!brief || undefined}>
        <div className={cn("flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-2", styles.railControls)}>
          {tabs}
          {/* Oksuz `PanelLink` (1 Ocak 2027): başka sayfaya giden bağlantı
              sitenin her kartında aynı görünür. */}
          {brief && <PanelLink href={brief.archiveHref}>{labels.archive}</PanelLink>}
        </div>
      </div>

      <div
        /* Anahtar dönem: yeni sekmede panel yeniden kuruluyor ve giriş
           animasyonu baştan oynuyor. Sekmeler panelin DIŞINDA, odak
           kaybolmuyor. */
        key={period}
        id="brief-panel"
        role="tabpanel"
        aria-labelledby={`brief-tab-${period}`}
        data-enter={direction ?? undefined}
        className={cn(styles.main, styles.panelEnter)}
      >
        {brief ? (
          <>
            {/* MANŞET KENDİ YÜZEYİNDE (2 Ocak 2027, sahibinin sözü: "başlık
                ve yazı birbirinden ayrılmalı"): sekmeler, manşet ve künye
                açık mavi başlık yüzeyinde, veriler ve metin altındaki beyazda. */}
            <div className={styles.head}>
            {/* MANŞET GERÇEKTEN MANŞET — mercek manşetiyle aynı basamak;
                `max-w-[34ch]` satırı iki-üç satıra indiriyor, `text-balance`
                yetim kelime bırakmıyor.
                MAVİ DEGRADE, SATIR SATIR (24 Eylül). Düz mürekkepteydi:
                iki-üç satırlık metinde degrade kutu boyunca yayılıyor ve
                ikinci satır başka bir tonda başlıyordu. `data-ink="lines"`
                degradeyi başlığın içindeki satır içi kutuya taşıyor ve
                `box-decoration-break: clone` her satıra kendi degradesini
                veriyor (globals.css). */}
            <h2 data-ink="lines" className={cn(styles.headline, "max-w-[34ch] text-balance text-heading font-semibold leading-[1.16] tracking-[var(--track-display)] text-strong sm:text-subdisplay")}>
              <span className="ink-line">{brief.headline}</span>
            </h2>
            {/* KÜNYE MANŞETİN ALTINDA: kaydın günü ve imza, düz metin
                (1 Ocak 2027). Dolu mavi "Bugün" hapı ve 3 piksellik nokta
                kalktı: 390'da satır hapın ardından kırılıp yetim bir nokta
                bırakıyordu. Telefonda güncel kaydın tarihi yazılmaz ("Bugün"
                yeter), eskisinin kısası yazılır. */}
            <div className={styles.meta}>
            <div className="min-w-0">
            <p className={cn("numeral", styles.byline)}>
              {brief.current && <span>{labels.currentBadge[period]}</span>}
              <span className={brief.current ? "max-sm:hidden" : undefined}>
                {brief.current && " · "}
                <span className="sm:hidden">{brief.dateShort}</span>
                <span className="max-sm:hidden">{brief.dateLabel}</span>
              </span>
              {" · "}
              {brief.stamp}
              {/* Uyarı metnin ÜSTÜNDE: aşağıdaki cümleleri hangi günün
                  gözüyle okuyacağını önce söylemek gerekiyor.
                  KÜNYEYE KATILDI (29 Kasım, Görsel Tur 9; sahibinin sözü:
                  "burası da daha iyi durmalı"). Gri kutu ("Bu, 28 Kasım
                  Cumartesi tarihli özet. Günlük özet her gün saat 17:00
                  civarında yayımlanır.") hemen üstündeki künyenin tarihini
                  ikinci kez söylüyordu ve 390'da 62 piksel tutuyordu. Tarih
                  künyede zaten var ve "Bugün" rozeti yok; kutunun tek yeni
                  bilgisi sıradaki özetin saati, o da künyenin altında tek kısa satır
                  ("Sıradaki 17:00 Civarı"). Cümle, rutin gecikse de doğru
                  kalan "her gün şu saatte" kipini koruyor (tr.ts yorumu). */}
            </p>
            {/* Künyenin altında kendi kısa satırı: künyeye noktayla eklenince
                390'da alt satıra kırılıp satır sonunda yetim bir nokta
                bırakıyordu (bakıldı). */}
            {brief.staleNote && <p className={cn("numeral", styles.bylineNext)}>{brief.staleNote}</p>}
            {/* Dil notu da aynı gerekçeyle metnin önünde. */}
            {brief.langNote && (
              <p className={styles.bylineNext}>
                {brief.langNote}
              </p>
            )}
            </div>
            {/* Bültenin minyatürü: Mercek kapağı ve kahraman ziliyle aynı aile. */}
            <Image src="/art/bulten.webp" alt="" width={480} height={360} unoptimized draggable={false} className={styles.art} />
            </div>
            </div>
            {body}
          </>
        ) : (
          <EmptyState title={labels.empty[period]} />
        )}
      </div>
    </section>
  );
}
