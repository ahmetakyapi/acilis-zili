"use client";

import { useState } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { CaretDown, Clock, MoonStars, Sun, SunHorizon } from "@phosphor-icons/react/dist/ssr";
import { LogoTile } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { earningsHref } from "@/lib/earnings-company";
import styles from "./AlsoReporting.module.css";

/* --------------------------------------------------------------------------
   "Ayrıca bugün açıklayanlar" — açılana kadar ÇİZİLMEYEN sembol kalabalığı.

   21 Aralık 2026'dan beri YALNIZ haftalık sekme (`week/WeekSchedule.tsx`)
   kullanıyor. Takvim sekmesinin gün gün listesi çip kümelerini bıraktı
   (sahibinin sözü: "Buralar falan da cok kotu … hepsi tekrar
   kurgulanmali"); kalanlar orada `DayMore` açılırında logolu sade satır.
   Aşağıdaki "kart ızgarasının son karosu" anlatısı o eski takvim düzenine
   ait; karo ızgara dışında düz bölüm olarak çalışmaya devam ediyor.

   Bu blok bir `<details>` idi: kapalı görünüyor ama içindeki her çip tam
   hâliyle sunucuda çiziliyor, HTML'e yazılıyor ve tarayıcıya gönderiliyordu.
   Ölçüm: haftalık görünümde 1.354 gizli çip, 1,13 MB HTML ve 3.523 DOM
   düğümünün yaklaşık %40'ı. Telefondaki okuyucu, hiç açmayacağı bir listenin
   tamamını indiriyor ve tarayıcısı onu yerleştiriyordu — "kalabalık ilk
   bakışta görünmez" tasarım kararının bedeli, kalabalığın yine de taşınması
   olmuştu.

   Çözüm çipleri istemciye VERİ olarak geçirmek: bir sembol dizisi birkaç
   kilobayt, aynı sembollerin HTML'i yüz kilobaytlarca. Açılınca çiziliyor,
   kapalıyken ne DOM'da ne de yükte yer kaplıyor.

   `<details>` yerine düğme kullanmanın bedeli, JS gelmeden bloğun
   açılamaması. Kabul edilebilir: bu bir kademeli açılım öğesi, sayfanın
   çekirdek içeriği değil — günün önemli şirketleri zaten üstteki iki katmanda
   sunucuda çizilmiş durumda.

   KATLAMA BİR KARO (14 Kasım, görsel tur). Düğme soluk tek satırdı ("⌄ Diğer
   Açıklayanlar (101)"): içinde ne olduğu okunmuyor, kart ızgarasının altında
   sayfanın artığı gibi duruyordu. Şimdi kapalıyken de içeriğini SÖYLEYEN bir
   karo: kaç şirket (büyük sayı), pencerelere dağılımı (tek kulvarda üç
   dilim + sayıları) ve en büyüklerinin sembolleri. Karo kart ızgarasının
   son hücresi olur ve satırın kalanını doldurur (`EarningsCalendar` →
   "SABİT SÜTUN"); ızgara yoksa tam genişlik bir şerit. Dar karoda bilgiler
   alt alta, geniş karoda yan yana (kap sorgusu, modülde). Açılan panel
   ızgaranın tam genişliğinde, karonun hemen altında. Yük gerekçesi aynen
   duruyor: karoya yalnız birkaç sembol adı iniyor, çipler yine açılınca.

   PENCERE BAŞINA TEK SATIR (29 Kasım 2026, Tur 9; sahibinin sözü, telefon
   ekran görüntüsüyle: "Burası bana çok karmaşık geliyor"). Karo aynı
   bilgiyi üç biçimde söylüyordu: büyük sayı, üç dilimli dağılım çubuğu, aynı
   üç pencerenin lejantı ve sayıları; altında "En Büyükleri" başlığıyla
   uzun fon adlı (Liberty All-Star Equity Fund) ikinci bir liste. Gri
   çukur zemin de telefonda sayfanın en ağır bloğuydu. Şimdi:
   - Pencere başına bir satır: ikon (güneş / ay / saat; saat karosuyla aynı
     dil) + pencerenin adı + sayısı, altında (geniş karoda yanında) o
     pencerenin en büyük `PREVIEW` şirketi logolu ya da sembollü çip ve
     "+N". Sayı bir kez, satırda; çubuk ve lejant kalktı.
   - Çipler bilanço sayfasına giden bağlantı (eskiden karo tek büyük
     düğmeydi, içindeki semboller tıklanmıyordu).
   - "Tümünü Aç" satırları yerinde açar: her pencerenin bütün çipleri.
     Toplam sayı anahtarın üstünde (katlıyken başlık sayacı yazılmaz,
     arayuz.md "Yoğunluk ve tekrar"). Kapalıyken DOM'da yalnız önizleme
     çipleri; yük gerekçesi yukarıda, aynen.
   - Kutu yok: ızgara dışında (telefonda hep) başlıklı düz bölüm; kart
     ızgarasının hücresiyken yalnız ince kenarlı, zeminsiz karo.
   Açılınca içerik düğmenin ÜSTÜNDE uzar; bastığın yer kaymasın diye
   kaydırma çapası kabukta kapanır (`ExpandInPlace`, `aria-expanded`).
   KALKAN ESKİ KARARLAR (kayıt için): `previewItems` (29 Kasım; en büyükler
   çip yerine sembol · ad · piyasa değeri satırı, kartını kaybeden logosuz
   şirketler için) ve açılan ayrı `Panel`; çip ölçüleri korunuyor (en az 32
   yüksek, 44 geniş, `tap-44`; sıralar arası 12 — eski açık satırda 14).
   -------------------------------------------------------------------------- */

/** Kapalıyken pencere başına basılan en çok çip.
    ÇİP DUVARI KATLANIR (19 Aralık 2026, mobil tur). Kartsız günde (`inline`)
    pencerenin bütün çipleri açık basılıyordu: canlıda 21 Aralık "Saati
    Belirsiz 21" 390'da beş sıra düzensiz çip, ardından aynı günün öteki
    penceresi. Şimdi her pencere iki sıra (telefonda dört sütunlu ızgarada sekiz
    hücre: yedi çip + "+N"), fazlası "Tümünü Aç" ile yerinde; kartlı günde
    tek sıra (üç çip + "+N"). Tek fazlalık "+1" yazılmaz, çipin kendisi basılır.
    Çipler eşit hücreli ızgarada: semboller aynı x'te başlar, göz sütun
    sütun tarar (eski düzensiz çip satırı her sırada başka hizadaydı). */
const PREVIEW = 3;
const PREVIEW_INLINE = 7;
const WINDOW_ICON = { pre: SunHorizon, day: Sun, post: MoonStars, neutral: Clock } as const;


type ReportingGroup = {
  label: string;
  tone: keyof typeof WINDOW_ICON;
  /** Sembol, takip bayrağı ve (varsa) depodaki logo — çipin ihtiyacı olan her şey. */
  symbols: { symbol: string; watched: boolean; logo?: string | null }[];
};

export function AlsoReporting({
  label,
  groups,
  total,
  inline = false,
  labels,
}: {
  label: string;
  groups: ReportingGroup[];
  total: number;
  /**
   * SEYREK GÜN (10 Kasım, görsel kalite turu): günün görünür katmanında
   * hiç kart yoksa bu liste günün TAMAMI; kapalı bir katlama bölümü boş
   * gösteriyordu. `inline` iken pencere başına iki sıra (`PREVIEW_INLINE`)
   * açık başlar, fazlası anahtarla (19 Aralık; önce bütün çipler açıktı ve
   * `SPARSE_INLINE_MAX` sembole kadar düzensiz bir çip duvarı oluyordu).
   */
  inline?: boolean;
  labels: { open: string; close: string };
}) {
  const [open, setOpen] = useState(false);

  if (total === 0) return null;

  const filled = groups.filter((group) => group.symbols.length > 0);
  const limit = inline ? PREVIEW_INLINE : PREVIEW;
  const expanded = open;
  /* Tek fazlalık "+1" hücresi yerine çipin kendisi (aynı yer). */
  const cut = (count: number) => (count > limit + 1 ? limit : count);
  const foldable = filled.some((group) => cut(group.symbols.length) < group.symbols.length);

  return (
    /* `display: contents`: karo kart ızgarasının DOĞRUDAN hücresi olur;
       ızgara dışında düz bölüm. */
    <div className={styles.wrap}>
      <section className={styles.tile} aria-label={label}>
        {/* İç sarmalayıcı: kap sorgusu kabın KENDİSİNİ biçimleyemez. */}
        <div className={styles.inner}>
        <span className={styles.label}>{label}</span>
        <ul className={styles.windows}>
          {filled.map((group) => {
            const Icon = WINDOW_ICON[group.tone];
            const shown = expanded ? group.symbols : group.symbols.slice(0, cut(group.symbols.length));
            const more = group.symbols.length - shown.length;
            return (
              <li key={group.label} className={styles.window}>
                <span className={styles.windowHead}>
                  <Icon aria-hidden weight="bold" className={styles.windowIcon} />
                  <span className={styles.windowName}>{group.label}</span>
                  <b className="figure">{group.symbols.length}</b>
                </span>
                <span className={styles.chips}>
                  {shown.map((item) => (
                    <Link
                      key={item.symbol}
                      /* Takvimin bütün girişleri şirketin bilanço sayfasına
                         (24 Ekim, gerekçe EarningsCalendar hero kartı). */
                      href={earningsHref(item.symbol)}
                      prefetch={false}
                      className={cn("tap-44", styles.chip)}
                      data-watched={item.watched || undefined}
                      data-logo={item.logo ? "" : undefined}
                    >
                      {item.logo && <LogoTile symbol={item.symbol} logoUrl={item.logo} size="xs" />}
                      {item.symbol}
                    </Link>
                  ))}
                  {more > 0 && <span className={cn("figure", styles.more)} aria-hidden>+{more}</span>}
                </span>
              </li>
            );
          })}
        </ul>
        {foldable && (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className={cn("tap-44", styles.action)}
          >
            {open ? labels.close : labels.open}
            {!open && <span className={cn("figure", styles.actionCount)}>({total})</span>}
            <CaretDown weight="bold" size={13} aria-hidden className={cn(styles.caret, open && styles.caretOpen)} />
          </button>
        )}
        </div>
      </section>
    </div>
  );
}
