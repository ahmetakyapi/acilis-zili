"use client";

import { useEffect, useState } from "react";
import { BELL_RANG_EVENT, bellTransition } from "./bell-event";
import { COUNTDOWN_UNITS, countdownUnits, splitRemaining } from "./countdown-units";
import styles from "./Countdown.module.css";

/** Son kaç saniye "geri sayım" gibi atıyor. */
const FINAL_SECONDS = 10;
/** Sıfırdan sonra zilin çalmaya devam ettiği süre. */
const RING_MS = 4_000;

type Units = { d: string; h: string; m: string; s: string };

/**
 * Geri sayım kahramanın ana okuması. Gömülü sayaçta saniye her zaman
 * görünür; kahramanda (`secondsWithin`) yalnız son saatte — 19 Aralık
 * 2026, gerekçe countdown-units.ts.
 * Başlangıçta dört sabit sütundu. Artık tam gün kalmadığında gün grubu hiç
 * basılmaz; kalan üç birim satırı birlikte kullanır.
 * Önceki üç birimli görünüm gün varken saniyeyi gizlediği için dakikada bir
 * yenileniyordu. Saniye artık görünür; tek saniyelik zamanlayıcı yalnızca
 * bu küçük yaprağı yeniler ve gizli sekmede durur. Seansın hedefini yine
 * market-hours belirler, sınırı geçince SessionRefresh yeni hedefi alır.
 *
 * KUTU YOK, İKİ NOKTA YOK (22 Eylül). Üç kutulu görünüm bir form alanı gibi
 * okunuyordu ve rakamı 59 punto ile sınırlıyordu. Şimdi tek bir rakam
 * satırı: dev rakamın yanında küçük harfli birim ("02 sa 11 dk 29 sn") —
 * CLAUDE.md'deki bilinçli tipografik karar. Birim `aria-hidden`; ekran
 * okuyucu için tam ad (`units`) görünmez bir metin olarak grubun içinde.
 */
export function Countdown({
  targetIso,
  initialNowMs,
  units,
  unitsShort,
  label,
  className,
  expandedUnits = false,
  ring = false,
  secondsWithin,
}: {
  /** Saniye yalnız kalan bu kadar saniyenin altına inince görünür; gün
   *  varken birimler Gün · Saat · Dakika. Yalnız kahraman verir — gerekçe
   *  countdown-units.ts. Verilmezse saniye her zaman görünür. */
  secondsWithin?: number;
  /** Sayaç sıfırlandığında yanında zil çalsın mı — yalnızca kahramanda. */
  ring?: boolean;
  /** Ana sayfada birimi rakamın altında tam adıyla göster. */
  expandedUnits?: boolean;
  targetIso: string;
  initialNowMs: number;
  /** Ekran okuyucunun duyduğu tam ad: "Saat". */
  units: Units;
  /** Rakamın yanında görünen kısa birim: "sa". */
  unitsShort: Units;
  label: string;
  className?: string;
}) {
  const targetMs = new Date(targetIso).getTime();
  // Aynı sunucu damgası hidratasyonda da kullanılır; saniye sınırında
  // farklı düğüm ağacı veya metin oluşmaz. JS yokken ilk okuma görünürdür.
  const [nowMs, setNowMs] = useState(initialNowMs);

  useEffect(() => {
    let timer = 0;
    function tick() {
      if (document.hidden) return;
      setNowMs(Date.now());
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 15);
    }
    function resume() {
      window.clearTimeout(timer);
      if (!document.hidden) tick();
    }
    timer = window.setTimeout(tick, 0);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);

  // Son saniye dolmadan 00 görünmesin. Vuruşla ekran aynı anı izler.
  const remaining = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  const values = splitRemaining(remaining);
  const shown = countdownUnits(remaining, secondsWithin);

  /* ZİL ANI. Sitenin adı bu an ve sayaç ona saniye saniye sayıyordu, ama
     sıfıra varınca hiçbir şey olmuyordu: rakamlar "00" olup sayfa
     tazelenene kadar donuk kalıyordu. Son on saniyede saniye rakamı her
     tikte bir kalp gibi atıyor (`data-phase="final"`); sıfırda rakamlar
     dört saniye pirince dönüyor ve ZİL OLAYI yayınlanıyor. Sıfır anı
     render sırasında yakalanıyor — SessionRefresh yeni hedefi getirince
     sayaç yeniden saymaya başlasa da faz kendi süresini tamamlıyor, çünkü
     bileşen aynı yerde kalıyor ve bu durum onunla yaşıyor.

     ÇALAN ZİL RAKAMLARIN YANINDAN KALKTI (14 Ekim). Sıfırda yanda beliren
     BellLoader sonsuz döngülü bir BEKLEME göstergesiydi ve o anda kahraman
     zili `visibility:hidden` ile tek karede gizleniyordu: kutlama anında
     iki zil birbirinin yerine ışınlanıyordu. Şimdi sayaç `BELL_RANG_EVENT`
     yayınlıyor, çalan şey kahramanın KENDİ mürekkep zili (HeroBell —
     tıklamayla aynı `heroTap` sahnesi). Gömülü sayfada `ring` verilmiyor,
     orada olay da yok. */
  const [rangAt, setRangAt] = useState<number | null>(null);
  /* GEÇİŞ, DURUM DEĞİL (8 Kasım). Tetik "kalan 0, zil kurulu ve ilk kare
     değil"di; gizli sekmeden ya da BFCache'ten hedef çoktan geçmişken
     dönüldüğünde ilk tik 0 görüp zili geç çalıyordu. Şimdi önceki tikin
     anı "önceki prop" kalıbıyla saklanıyor ve zil yalnız sınır bu iki tik
     arasında, az önce geçildiyse çalıyor (`bellTransition`, bell-event.ts).
     İlk önceki tik sunucu damgası: hedefi geçmiş önbellekli HTML susar. */
  const [prevNowMs, setPrevNowMs] = useState(initialNowMs);
  if (nowMs !== prevNowMs) {
    setPrevNowMs(nowMs);
    if (bellTransition(prevNowMs, nowMs, targetMs)) setRangAt(nowMs);
  }
  useEffect(() => {
    if (!ring || rangAt === null) return;
    window.dispatchEvent(new CustomEvent(BELL_RANG_EVENT));
  }, [ring, rangAt]);
  const ringing = rangAt !== null && nowMs - rangAt < RING_MS;
  /* Eskiden burada "zil sustu ve yeni hedef uzakta: bir sonraki sıfır için
     yeniden kur" adımı vardı (`rangAt`i null'a çeken). Geçiş modelinde
     kurmaya gerek yok: her geçiş yeni bir `rangAt` (o tikin anı) yazar,
     olay efekti de o değişimle bir kez yayınlanır. */
  const phase = ringing
    ? "rang"
    : remaining > 0 && remaining <= FINAL_SECONDS
      ? "final"
      : undefined;

  return (
    <div
      role="timer"
      aria-label={label}
      aria-live="off"
      data-days={values.d > 0}
      data-groups={shown.length}
      data-phase={phase}
      data-expanded={expandedUnits || undefined}
      className={[styles.countdown, className].filter(Boolean).join(" ")}
    >
      {/* Anahtar birimin kendisi: saat birimi düşüp saniye gelince (son
          saat) kalan grupların rakam yuvası yerinde kalır, yeniden doğmaz.
          `data-unit` saniyenin mavisini ve son on saniyenin atışını taşır
          (eskiden `:last-child`; saniyesiz sayaçta son grup dakika). */}
      {COUNTDOWN_UNITS.filter((unit) => shown.includes(unit)).map((unit) => (
        <span className={styles.group} key={unit} data-unit={unit}>
          <span className={styles.numberWindow}>
            {String(values[unit])
              .padStart(2, "0")
              .split("")
              .map((digit, place) => (
                <RollingDigit key={place} digit={digit} />
              ))}
          </span>
          <span className={styles.suffix} aria-hidden="true">{expandedUnits ? units[unit] : unitsShort[unit]}</span>
          <span className="sr-only">{units[unit]}</span>
        </span>
      ))}
    </div>
  );
}

/**
 * KİLOMETRE SAYACI — yalnızca DEĞİŞEN rakam yuvarlanır.
 *
 * Bütün sayı her saniye yeniden doğuyordu (`key={value}`): "11"den "10"a
 * geçerken değişmeyen onlar basamağı da solup yeniden geliyordu ve göz
 * saniyede bir tüm grubu kıpırdarken görüyordu. Şimdi her basamak kendi
 * penceresinde: eski rakam yukarı çıkıp giderken yenisi alttan gelip
 * oturuyor, sayfa bir sayaç gibi dönüyor. Dakika döndüğünde saniye
 * basamaklarıyla birlikte dakika da yuvarlanıyor — zamanın "tıkladığı"
 * an görünür oluyor.
 *
 * Önceki rakam render sırasında türetiliyor (React'in "önceki prop'u
 * saklama" kalıbı): efekt yok, fazladan çizim turu yok. Giden rakam
 * `aria-hidden`; ekran okuyucu grubun tam adını ve yalnızca güncel rakamı
 * duyuyor.
 *
 * İLK KARE (`digitBoot`): sayfa açılırken her basamak kendi penceresinde
 * alttan yerine oturuyor, gruplar soldan sağa kademeli — sayaç "kuruluyor".
 * Yalnızca CSS ve sunucu HTML'inde: hidratasyonu beklemiyor, ilk tikte
 * değişen basamak zaten `digitIn`e geçiyor. Gerekçe ve ölçü
 * Countdown.module.css → "AÇILIŞTA KURULUR".
 */
function RollingDigit({ digit }: { digit: string }) {
  const [current, setCurrent] = useState(digit);
  const [previous, setPrevious] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  if (digit !== current) {
    setPrevious(current);
    setCurrent(digit);
    setTurn((value) => value + 1);
  }
  return (
    <span className={styles.digit}>
      {previous !== null && (
        <span key={`out-${turn}`} className={styles.digitOut} data-c={previous} aria-hidden="true" />
      )}
      <span key={`in-${turn}`} className={turn ? styles.digitIn : styles.digitBoot}>
        {current}
      </span>
    </span>
  );
}
