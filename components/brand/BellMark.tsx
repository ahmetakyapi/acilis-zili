import { cn } from "@/lib/utils";

/**
 * 13 Aralık. Kobalt karoda porselen gövde, gökyüzü mavisi kuşak ve
 * pirinç ağız. ImageGen görselinin küçük boy için optik çizimi. Kuşak
 * fiyata bağlı bir grafik değil, sabit marka çizgisi. Önceki tercihler
 * ve eski ölçüler aşağıdaki tasarım kaydında.
 *
 * KLASİK TÖREN ZİLİ (24 Eylül). Dört seçenek yan yana çizildi ("Zil İşareti
 * Seçenekleri" artifact'i): bugünkü kubbe, 1 · Klasik Tören Zili, 2 · Çalan
 * Zil, 3 · Gece Mavisi. 23 Eylül'de 3 seçildi — lacivert karo, beyaz zil,
 * marka mavisi ağız çubuğu; gerekçesi açık mavi degradenin yanındaki seçili
 * sekme ve birincil düğmelerle karışmasıydı. Bir gün sonra sahibi 1'e
 * döndü: karo açık maviden gece mavisine iner (#5cc4ff → #1f86e0 →
 * #0b3f86, eski degradeden bir kademe derin), üst yarıda beyaz bir
 * parlaklık taşır, zil ağız çubuğuyla birlikte bütünüyle beyazdır. Sitenin
 * ve paylaşım kartlarının kimliği eski degradenin ailesinde kalıyor.
 *
 * İki tema, TEK işaret: sekme ikonu, ana ekran ikonu ve paylaşım kartı
 * temayı bilemiyor, yani iki işaret bir yerde mutlaka yan yana düşerdi.
 * Koyu temada karonun koyu köşesi zemine yaklaşıyor; onu ayıran beyaz iç
 * kenar (`--mark-edge`) koyu temada bir kademe daha belirgin.
 *
 * Renkler token: `--mark-gradient` (karo), `--mark-edge` (iç kenar),
 * `--mark-ink` (zil) ve `--mark-lip` (ağız çubuğu). `--on-primary` KULLANILMAZ:
 * o accent üzerine basılan metnin rengi ve koyu temada koyu lacivert —
 * işaret bir dönem koyu temada siyah zille çiziliyordu.
 */

/**
 * Zil geometrisi — TÖREN ZİLİ, bildirim zili değil.
 *
 * Dört parça: tepede askı, omuzlu ve eteği açılan kubbe, altında ağız
 * çubuğu ve ondan kopuk yuvarlak tokmak. Önceki çizim düz kenarlı bir
 * kubbeydi; 16 pikselde bir kutuya dönüşüyordu. Omuz ve açılan etek o boyda
 * da zil diye okunuyor.
 *
 * Ağız çubuğunun kendi token'ı var (`--mark-lip`) ama bugün zille aynı
 * beyaz: Gece Mavisi seçeneğinde marka mavisindeydi, mavi karoda o renk
 * zemine karışıyor.
 */
// Tuvaldeki karakterin askı ve etek kutuları animasyonun bağlantı
// noktalarıdır (lib/ink/analysis-film.ts). Marka eğrileri ayrıdır.
export const BELL_HANGER = { x: 118, y: 36, width: 20, height: 20, rx: 8 };
export const BELL_BODY_PATH =
  "M128 49c-34 0-49 21-52 51-3 29-11 45-24 61q76-12 152 0c-13-16-21-32-24-61-3-30-18-51-52-51Z";
export const BELL_LIP = { x: 44, y: 168, width: 168, height: 17, rx: 8 };
export const BELL_CLAPPER = { cx: 128, cy: 204, r: 16 };
export const BELL_VIEWBOX = "12 7 232 232";

/** Satori svg içinde yalnız yerleşik öğeleri destekler. Yardımcı doğrudan
 * g döndürür. Sekme karşılığı app/icon.svg. */
export function bellShape({ ink, lip, ribbon }: { ink: string; lip: string; ribbon: string }) {
  return (
    <g fill={ink}>
      <path d="M108 57V46a20 20 0 0 1 40 0v11h-12V46a8 8 0 0 0-16 0v11Z" />
      <path d={BELL_BODY_PATH} />
      <path d="M56 156c34-28 106-30 125-49l3 15c-21 21-90 21-128 34Z" fill={ribbon} />
      <path d="M49 170q79-12 158 0a9 9 0 0 1-2 18q-77-11-154 0a9 9 0 0 1-2-18Z" fill={lip} />
      <circle {...BELL_CLAPPER} fill={lip} />
    </g>
  );
}

export function BellMark({
  size = 27,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0", className)}
      style={{
        width: size,
        height: size,
        // Köşe yarıçapı sekme ikonuyla aynı oranda.
        borderRadius: size * (72 / 256),
        background: "var(--mark-gradient)",
        /* İç kenar, oturma gölgesiyle aynı listede: ayrı bir katman
           span'ine gerek yok. */
        boxShadow: "var(--mark-shadow), inset 0 0 0 1px var(--mark-edge)",
      }}
    >
      <svg width={size} height={size} viewBox={BELL_VIEWBOX}>
        {bellShape({ ink: "var(--mark-ink)", lip: "var(--mark-lip)", ribbon: "var(--mark-ribbon)" })}
      </svg>
    </span>
  );
}

/**
 * Marka adı — DEGRADE MASKE YOK.
 *
 * Ad bir dönem `display-ink` ile çiziliyordu: `-webkit-background-clip: text`
 * harfleri bir maskeye çeviriyor ve maskeli metin alt piksel yumuşatması
 * ALAMIYOR, gri tonlamalı çiziliyor. Telefonda üst çubuğun "hafif bulanık"
 * okunmasının asıl sebebi buydu — `backdrop-filter` kaldırıldıktan sonra da
 * kalan buydu. Marka kimliğini zil işareti (SVG, maskeye ihtiyacı yok) ve
 * ikinci kelimenin accent mürekkebi taşıyor.
 *
 * Bölme SON BOŞLUKTAN: "Açılış Zili" ve "Opening Bell" ikisi de doğru
 * ayrılıyor, ad sözlükten geldiği için sabit yazılamaz.
 *
 * KELİME ARALIĞI DAR (23 Eylül). Boşluk yazının fontundaki sıradan boşluktu:
 * 19 puntoda 3,4 piksel (0,18 em). Harf aralığı -0,03 em'e sıkıldığı için
 * harfler birbirine yaklaşmış, boşluk yerinde kalmıştı; üstüne ş'nin sağ
 * payı ve Z'nin sol payı eklenince iki kelime ayrı ayrı duruyordu. Aralık
 * 0,07 em daraltıldı. Boşluk karakteri YERİNDE — seçip kopyalayan
 * "AçılışZili" almasın, ekran okuyucu iki kelime okusun.
 */
export function BrandWord({
  name,
  className,
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const cut = name.lastIndexOf(" ");
  const head = cut > 0 ? name.slice(0, cut) : name;
  const tail = cut > 0 ? name.slice(cut + 1) : "";
  return (
    <span
      className={cn(
        "w-fit font-[600] tracking-[var(--track-display)] [word-spacing:-0.07em] text-strong",
        className,
      )}
      style={style}
    >
      {head}
      {tail && <span className="text-primary"> {tail}</span>}
    </span>
  );
}
