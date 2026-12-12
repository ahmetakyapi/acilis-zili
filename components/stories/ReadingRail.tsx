"use client";

import { useEffect, useRef } from "react";
import { CaretDown } from "@phosphor-icons/react";
import detail from "./StoryDetail.module.css";
import type { SectionItem } from "@/components/article/ArticleBody";
import styles from "./ReadingRail.module.css";

/**
 * KENAR OKUMA RAYI (5 Kasım 2026, sahibinin "alanı doğru kullan" isteği).
 *
 * 1440'ta 1040'lık yazı kartının iki yanında 200'er piksel boş kenar vardı
 * ve 6–9 bin piksellik yazıda okuyucu nerede olduğunu yalnız tepedeki ince
 * ilerleme çizgisinden okuyordu. Ray o kenarı kullanıyor ama DÜZENE
 * dokunmuyor: 23 Eylül'de geri alınan iki kolonlu düzenin aksine metin
 * kapağın altında tek kolon, aynı genişlikte kalıyor (StoryDetail.module.css
 * → "Gövde"). Ray kartın DIŞINDA, kenarın içinde yüzüyor; 1360 pikselin
 * altında kenar 150 pikselin altına düştüğü için hiç basılmıyor ve
 * oradaki okur yerini gövdenin başındaki "Bu Yazıda" kutusundan buluyor.
 *
 * Her bölüm bir numara ve bir kulvar: kulvar bölümün OKUNAN payı kadar
 * dolar (çizgi, sayı değil — CLAUDE.md "veri bir çizimle okunur"), okunup
 * geçilmiş bölüm soluk dolu kalır, okunan bölümün adı rayın dibinde
 * yazılır. Numara metindeki `h2::before` sayacıyla aynı ("01"): okuyucu
 * raydaki 03'ü gövdede de görüyor.
 *
 * KULVARIN BOYU BÖLÜMÜN BOYU (10 Kasım 2026). Beş kulvar eşit uzunluktaydı:
 * 300 piksellik kapanış bölümü ile 2.400 piksellik ana bölüm rayda aynı
 * görünüyor, "ne kadar kaldı" sorusu kulvar sayarak cevaplanamıyordu. Kulvar
 * artık en uzun bölüme oranla kısalıyor (taban %28: en kısa bölüm de
 * tıklanabilir bir çizgi kalsın); ray yazının küçük bir haritası. Oran
 * yalnız boyut değişince yazılıyor (`--w`), kaydırmada değil.
 *
 * KALAN SÜRE. Rayın dibinde, okunan bölümün adının altında "~3 Dk Kaldı":
 * yazının okuma süresi (künyedeki sayı, `readMinutes`) × gövdenin okunmamış
 * payı. Yeni veri yok; aynı sayının kaydırmayla azalan hâli. Gövde bitince
 * "Okundu". Metin yalnız değer değişince yazılıyor (dakikada bir-iki kez).
 *
 * Kaydırma başına React durumu YOK: ilerleme CSS değişkeni olarak doğrudan
 * öğeye yazılıyor, etkin bölüm yalnız değişince `data-state`; dinleyici
 * pasif ve kare başına bir kez (rAF). Bağlantılar düz `#çapa`: JavaScript
 * olmadan da çalışır (ray yine de yalnız istemcide anlamlı, sunucu HTML'i
 * ilk durumuyla gelir).
 */
/**
 * İçindekiler — özet kutusunun altında, kapalı bir kutu; her genişlikte.
 *
 * Bir dönem geniş ekranda metnin SAĞINDA yapışkan bir ray vardı (metin
 * solda, içindekiler ve şirket kartları sağda). Sahibi istemedi: yazı eski
 * düzeninde, kapağın altında tek kolon kalsın (23 Eylül). Kapalı kutu tek
 * satır yer kaplıyor ve yazının şeklini isteyene veriyor; JavaScript
 * olmadan da açılıyor (yerel <details>).
 */
/* 12 Aralık. Mercek'teki kutu ve Rehber'in dar ekranda görünmeyen
   içindekiler listesi aynı özete taşındı. Özet içerikle birlikte ilerler.
   Ekte, kaynaklarda ve öteki yazılarda görünmez. */
export function ReadingRail({
  items,
  label,
  navLabel,
  lang,
  containerId,
  minutes,
  remainingLabel,
  doneLabel,
}: {
  items: SectionItem[];
  /** Rayın başlığı ("Bu Yazıda"). */
  label: string;
  /** `nav` için erişilebilir ad ("İçindekiler"). */
  navLabel: string;
  lang: string;
  /** Bölümlerin bittiği kap; son bölüm onun dibinde biter. */
  containerId: string;
  /** Yazının okuma süresi (dakika); verilmezse kalan süre basılmaz. */
  minutes?: number;
  /** "~{count} Dk Kaldı" şablonu. */
  remainingLabel?: string;
  /** Gövde bittiğinde basılan söz ("Okundu"). */
  doneLabel?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const compact = useRef<HTMLDetailsElement>(null);
  const compactCurrent = useRef<HTMLSpanElement>(null);
  const compactRemaining = useRef<HTMLSpanElement>(null);
  const currentRef = useRef<HTMLParagraphElement>(null);
  const remainingRef = useRef<HTMLParagraphElement>(null);
  const ids = items.map((item) => item.id).join("\n");

  useEffect(() => {
    const nav = ref.current;
    const container = document.getElementById(containerId);
    if (!nav || !container) return;
    const headings = ids
      .split("\n")
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    const rows = Array.from(nav.querySelectorAll<HTMLLIElement>("li[data-id]"));
    const toc = compact.current;
    const links = toc?.querySelectorAll<HTMLAnchorElement>("a");
    if (!headings.length || rows.length !== headings.length) return;

    let frame = 0;
    let active = -1;
    let widths = "";
    let remaining = "";
    const update = () => {
      frame = 0;
      /* Okuma çizgisi ekranın üçte biri: bölüm başlığı oraya varınca
         bölüm "okunuyor" sayılır (SectionNav'ın %30 çizgisiyle aynı aile). */
      const line = window.innerHeight * 0.33;
      const box = container.getBoundingClientRect();
      const end = box.bottom;
      let next = -1;
      const spans: number[] = [];
      /* Her başlık yalnız bir kere okunur. Stil yazımlarını ölçümlerin
         arasına sokmak kaydırmada gereksiz düzen hesapları doğuruyordu. */
      const starts = headings.map((heading) => heading.getBoundingClientRect().top);
      starts.forEach((start, index) => {
        const stop = starts[index + 1] ?? end;
        const span = Math.max(1, stop - start);
        spans.push(span);
        const progress = Math.min(1, Math.max(0, (line - start) / span));
        rows[index].style.setProperty("--read", progress.toFixed(3));
        if (progress > 0) next = index;
      });
      /* Kulvar boyları: yalnız oranlar değişince (yeniden boyutlanma, geç
         inen grafik) yazılır; kaydırma bu dalı tetiklemez. */
      const longest = Math.max(...spans);
      const ratios = spans.map((span) => Math.max(0.28, span / longest).toFixed(2));
      const key = ratios.join(",");
      if (key !== widths) {
        widths = key;
        rows.forEach((row, index) => row.style.setProperty("--w", ratios[index]));
      }
      const read = Math.min(1, Math.max(0, (line - box.top) / Math.max(1, box.height)));
      toc?.style.setProperty("--progress", read.toFixed(3));
      if (remainingRef.current && minutes && remainingLabel) {
        const left = Math.ceil(minutes * (1 - read));
        const text = read >= 1 || left <= 0 ? doneLabel ?? "" : remainingLabel.replace("{count}", String(left));
        if (text !== remaining) {
          remaining = text;
          remainingRef.current.textContent = text;
          if (compactRemaining.current) compactRemaining.current.textContent = text;
        }
      }
      if (next !== active) {
        active = next;
        rows.forEach((row, index) => {
          row.dataset.state = index < next ? "read" : index === next ? "current" : "ahead";
          for (const link of [row.querySelector("a"), links?.[index]]) {
            if (index === next) link?.setAttribute("aria-current", "location");
            else link?.removeAttribute("aria-current");
          }
        });
        const text = next >= 0 ? rows[next].dataset.label ?? "" : "";
        if (currentRef.current) currentRef.current.textContent = text;
        if (compactCurrent.current) compactCurrent.current.textContent = text || label;
        nav.dataset.started = next >= 0 ? "true" : "false";
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const outside = (event: PointerEvent) => {
      if (toc?.open && event.target instanceof Node && !toc.contains(event.target)) toc.open = false;
    };
    update();
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(container);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resize.disconnect();
    };
  }, [ids, label, containerId, minutes, remainingLabel, doneLabel]);

  return (
    <>
      <details
        ref={compact}
        className={detail.tocBox}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }}
        onBlur={(event) => {
          if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}
      >
        <summary aria-label={navLabel}>
          <span ref={compactCurrent} lang={lang}>{label}</span>
          {minutes && remainingLabel ? (
            <span ref={compactRemaining}>{remainingLabel.replace("{count}", String(minutes))}</span>
          ) : null}
          <CaretDown size={16} weight="bold" aria-hidden />
        </summary>
        <nav aria-label={navLabel}>
          <ol lang={lang}>
            {items.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={() => { if (compact.current) compact.current.open = false; }}
                >
                  <span aria-hidden>{String(item.number).padStart(2, "0")}</span>
                  <span>{item.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </details>
      <div className={styles.lane}>
        <nav ref={ref} aria-label={navLabel} className={styles.rail} data-started="false" lang={lang}>
          <p className={styles.label} aria-hidden>{label}</p>
          <ol className={styles.list}>
            {items.map((item) => (
              <li key={item.id} data-id={item.id} data-label={item.label} data-state="ahead">
                <a href={`#${item.id}`} aria-label={item.label} title={item.label}>
                  <span className={styles.number}>{String(item.number).padStart(2, "0")}</span>
                  <span className={styles.track} aria-hidden>
                    <span className={styles.fill} />
                  </span>
                </a>
              </li>
            ))}
          </ol>
          {/* Okunan bölümün adı: ekran okuyucu bunu bağlantının
              `aria-current`ından zaten alıyor, burada yalnız göz için. */}
          <p ref={currentRef} className={styles.current} aria-hidden />
          {/* Kalan süre: sunucu yazının tam süresini basar (JS'siz ilk kare
              doğru: hiçbir şey okunmadı), istemci kaydırdıkça azaltır. */}
          {minutes && remainingLabel ? (
            <p ref={remainingRef} className={styles.remaining} aria-hidden>
              {remainingLabel.replace("{count}", String(minutes))}
            </p>
          ) : null}
        </nav>
      </div>
    </>
  );
}
