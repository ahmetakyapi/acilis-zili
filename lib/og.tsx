import { THEME_PALETTE } from "@/lib/theme-palette";
import type { VerdictKey } from "@/lib/analysis";
import type { Locale } from "@/lib/i18n";
import { createElement } from "react";
import sharp from "sharp";
import { sectionImage, type Section } from "@/components/brand/section-art";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SESSION_BOUNDS } from "@/lib/market-hours";
import {
  bellShape,
  BELL_VIEWBOX,
} from "@/components/brand/BellMark";

/**
 * Paylaşım görsellerinin ortak dili.
 *
 * Her rota kendi `opengraph-image.tsx`'ini yazıyor ama hepsi buradaki
 * çerçeveyi kullanıyor: aynı zemin, aynı marka kilidi, aynı alt şerit.
 * WhatsApp'ta bir bilanço linki ile bir rehber linki farklı şeyler
 * gösteriyor ama ikisi de aynı siteye ait olduğu bir bakışta belli.
 *
 * SATORI'NİN SINIRLARI — buradaki her tuhaflığın sebebi bu:
 * - CSS değişkeni çözmez. `var(--primary)` çalışmaz, renkler aşağıda SABİT
 *   yazılıyor ve kaynağı `app/globals.css` `:root` (ışık paleti).
 * - Birden fazla çocuğu olan her düğümde `display` açıkça yazılmalı.
 * - `gap` çalışır, `grid` çalışmaz; her şey flex.
 * - Font gömülü olmalı; sistem fontuna düşerse marka tipografisi kaybolur.
 *
 * Bölüm kartlarında dil artık adreste (/paylasim/[dil]/[bolum]).
 * Aşağıdaki dosya tabanlı adres kısıtı ayrıntı kartları için sürüyor.
 *
 * BİLİNEN SINIR — İNGİLİZCE PAYLAŞIM KARTI. Kart metinleri artık sözlükten
 * geliyor ve istek `/en/...` altından gelirse İngilizce çiziliyor. Ama
 * sayfanın kendi `og:image` etiketi ÖNEKSİZ adresi yazıyor: dosya tabanlı
 * OG kuralında adresi Next üretiyor ve o, proxy'nin yeniden yazdığı iç yolu
 * (`/hisse/NVDA/opengraph-image-<id>`) kullanıyor. Yani `/en/hisse/NVDA`
 * paylaşıldığında tarayıcı önekSİZ adresi çekiyor ve Türkçe kartı alıyor.
 *
 * Denendi, olmadı: `metadataBase`i `/en` ile kurmak canonical'ı da
 * bozuyor (alternates göreli yol veriyor, taban iki kez ekleniyor);
 * `openGraph.images`i elle yazmak ise Next'in ürettiği `<id>` ve karma
 * sorgusunu bilmeyi gerektiriyor. Gerçek çözüm OG rotalarını `/en` altında
 * ikilemek; maliyeti faydasının şu an üstünde. Sayfanın BAŞLIĞI ve
 * AÇIKLAMASI iki dilli, doğru olmayan tek şey kartın içindeki metin.
 *
 * SONUCU: KART ROTALARI DİLİ İSTEKTEN OKUMUYOR.
 *
 * Yukarıdaki sınır yüzünden dört dinamik kart rotası (`hisse/[symbol]`,
 * `mercek/[slug]`, `rehber/[slug]`, `bilancolar/[symbol]/[period]`)
 * `getI18n()` çağırdığı hâlde ondan hiçbir zaman `en` alamıyordu: istek
 * öneksiz geliyor, paylaşım tarayıcısı da çerez taşımıyor. Yani çağrı
 * çıktıyı hiç değiştirmiyordu.
 *
 * Bu yüzden dört rota artık dili sabit alıyor (`DEFAULT_LOCALE`): çıktı bit
 * bit aynı, yalnızca istek başına yapılan iki gereksiz okuma (`headers()`,
 * `cookies()`) kalkıyor.
 *
 * ÖNBELLEK DENENDİ, İŞE YARAMADI — not düşülüyor ki bir daha denenmesin.
 * `export const revalidate` eklendi ve ölçüldü: dört rota derleme
 * çıktısında `prerender-manifest.json` → `dynamicRoutes` altına HİÇ
 * girmiyor, üretim sunucusunda yanıtlarda `x-nextjs-cache` başlığı hiç
 * çıkmıyor (öneksiz kardeşleri, ör. `/piyasalar/opengraph-image`, `HIT`
 * veriyor). Sebebi dinamik segment: Next, metadata görsel rotalarını üst
 * sayfanın `generateStaticParams`ından türetmiyor — `/rehber/[slug]`
 * sayfasının bu fonksiyonu VAR ve OG rotası yine önceden üretilmiyor.
 * Yani `revalidate` burada ölü yapılandırmaydı; kaldırıldı.
 *
 * Kart gerçekten önbelleklenecekse iki yol var: OG rotasının KENDİSİNE
 * `generateStaticParams` yazmak (hisse için 800 sembol × PNG, canlı fiyat
 * gösteren bir kartta anlamsız) ya da kartı bir Route Handler'a taşıyıp
 * `Cache-Control`ü elle vermek. İkisi de bugünkü faydanın üstünde.
 *
 * Kartların gerçekten İngilizcesi istendiğinde çözüm yine burada değil:
 * dilin adrese girmesi gerekiyor. O gün geldiğinde `params.locale` bu
 * rotalara kendiliğinden gelir ve sabit dil kaldırılır.
 */

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

/* ---- Işık paleti (app/globals.css `:root`) ---- */
const light = THEME_PALETTE.light;
export const C = {
  page: light.page,
  surface: light.card,
  strong: light.strong,
  body: light.body,
  muted: light.muted,
  primary: light.accent,
  primaryDeep: "#0a5a9a",
  primarySoft: "#3a93d6",
  primaryWash: "#e7f1fa",
  primaryTint: "#f2f7fc",
  primaryFaint: "#c4dcf0",
  up: light.up,
  upWash: "#e4f4ee",
  down: light.down,
  downWash: "#fae7eb",
  line: "#e5eaf0",
  lineSoft: "#eef2f6",
} as const;

/**
 * GÖRÜŞ ÜÇLÜSÜ, sabit renkle (25 Ekim, site geneli renk kararı). Satori CSS
 * değişkeni okumuyor; değerler sitenin AÇIK temasındaki karşılıkları:
 * - `ink`: halka/şerit — `--verdict-*` (app/globals.css) beyaz zeminde
 *   çözülmüş hâli (AL `--up` %74, TUT `--brass` %85, SAT `--down` %74).
 * - `fg`: kelime — `verdictTextClass` (AL/SAT kartın yön mürekkebi `C.up` /
 *   `C.down`, TUT `--brass-ink`).
 * - `wash`: rozet zemini — `--up-wash` / `--brass-wash` / `--down-wash`.
 * Önceden bilanço görseli TUT'u gri, hikâye görseli MAVİ, teknik görseli
 * görüş çipini mavi basıyordu. Görüş sabiti yalnız burada.
 * Ölçüldü (beyaz zemin): `fg` AL 4,09, TUT 5,81 (31 Ekim altın sarısı), SAT 5,36 (≥ 22 piksel
 * kalın, büyük metin); `ink` AL 3,47, TUT 3,28, SAT 4,01.
 */
export const VERDICT_OG: Record<VerdictKey, { fg: string; ink: string; wash: string }> = {
  buy: { fg: C.up, ink: "#4b977e", wash: C.upWash },
  hold: { fg: "#7a6300", ink: "#a8890f", wash: "#f4f0dc" },
  sell: { fg: C.down, ink: "#d0566f", wash: C.downWash },
};

/** Accent degradesi — kartın altındaki gün şeridinin seans bandı. */
export const BRAND_GRADIENT =
  "linear-gradient(145deg, #6fd0ff 0%, #2f95e8 46%, #124f9e 100%)";

/**
 * Marka işareti — mavi degrade karo, üstte parlaklık, beyaz zil.
 * Sitedeki `--mark-*` token'larının açık tema değerleri; Satori CSS
 * değişkeni okumuyor. Kaynak ve gerekçe: components/brand/BellMark.tsx
 */
export const MARK = {
  tile:
    "linear-gradient(180deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(150deg, #1764ed 0%, #103ab3 48%, #071857 100%)",
  edge: "rgba(255, 255, 255, 0.18)",
  ink: "#ffffff",
  lip: "#ffcf69",
  ribbon: "#38b5ff",
} as const;

/* ==========================================================================
   Font
   ========================================================================== */

/**
 * Marka fontu DEPODA (`assets/fonts`), Google'dan çekilmiyor.
 *
 * Çalışma anında `fonts.gstatic.com`'a gitmek her soğuk render'a bir ağ
 * turu ekliyor ve o istek başarısız olduğunda kart sessizce sistem fontuna
 * düşüyordu — yani paylaşım görseli, ağın keyfine göre başka bir yazı
 * karakteriyle çıkıyordu.
 *
 * Google Sans Flex (1 Ocak 2027): site fontu değişti, kart onunla aynı dili
 * konuşsun. Statik 400/700 kesimi ₺ ve → ↑ ↓ taşımıyor; Satori eksik işareti
 * listedeki sonraki fonttan alıyor, bu yüzden Schibsted yalnız yedek olarak
 * duruyor (`OG_FONT_STACK`).
 */
const OG_FONT = "Google Sans Flex";
export const OG_FONT_STACK = `${OG_FONT}, Schibsted`;

let cached: { name: string; data: ArrayBuffer; weight: 400 | 700 }[] | null =
  null;

export async function ogFonts() {
  if (cached) return cached;
  const dir = join(process.cwd(), "assets", "fonts");
  const [regular, bold, markRegular, markBold] = await Promise.all([
    readFile(join(dir, "GoogleSansFlex-Regular.ttf")),
    readFile(join(dir, "GoogleSansFlex-Bold.ttf")),
    readFile(join(dir, "SchibstedGrotesk-Regular.ttf")),
    readFile(join(dir, "SchibstedGrotesk-Bold.ttf")),
  ]);
  cached = [
    { name: OG_FONT, data: regular.buffer as ArrayBuffer, weight: 400 },
    { name: OG_FONT, data: bold.buffer as ArrayBuffer, weight: 700 },
    { name: "Schibsted", data: markRegular.buffer as ArrayBuffer, weight: 400 },
    { name: "Schibsted", data: markBold.buffer as ArrayBuffer, weight: 700 },
  ];
  return cached;
}

/* ==========================================================================
   Parçalar
   ========================================================================== */

/**
 * Zil işareti — icon.svg ile aynı çizim, Satori'nin anladığı sadelikte.
 * `size` KARONUN boyu: görüş kutusu zili karonun içine kendisi yerleştiriyor
 * (BELL_VIEWBOX), çağıran ayrıca oran hesaplamıyor.
 */
function BellGlyph({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox={BELL_VIEWBOX} fill={MARK.ink}>
      {bellShape(MARK)}
    </svg>
  );
}

/* BÜYÜK HARF YOK (26 Eylül). Künyeler burada `upper()` ile büyük harfe
   çevriliyordu ("ABD PİYASA TAKİBİ", "AÇILIŞ"). Sitenin kuralı ise
   cümle olmayan her metnin Title Case yazılması; `.plate` da 24 Eylül'de
   büyük harften çıkmıştı ve kart onun gerisinde kalmıştı. Sözlükteki
   değerler zaten Title Case, kart onları olduğu gibi basıyor. Fonksiyonun
   dile göre büyütme notu (Türkçede `i`nin büyüğü `İ`) artık gereksiz. */

/** Marka kilidi — karo + ad. Her kartın sol üstünde aynı yerde. */
export function BrandLock({ label, brand = "Açılış Zili" }: { label?: string; brand?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 18.67,
          display: "flex",
          backgroundImage: MARK.tile,
          boxShadow: `inset 0 0 0 1px ${MARK.edge}`,
        }}
      >
        <BellGlyph size={56} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span
          style={{
            fontSize: 27,
            fontWeight: 700,
            letterSpacing: "-0.015em",
            color: C.strong,
          }}
        >
          {brand}
        </span>
        {label && (
          <span
            style={{
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.01em",
              color: C.primary,
            }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Gün şeridi — ürünün imzası.
 *
 * Kartın altında ince bir seans çizgisi: kapalı uçlar sessiz, seans bandı
 * accent. Sitedeki gün şeridinin (`components/today/DayFlow.tsx`) tek satıra
 * indirilmiş hâli; kartı marka olarak tanınır kılan şey bu.
 */
export function DayRailMark() {
  /* GERÇEK ORANLAR (26 Eylül). Şerit 150/640/250 piksellik keyfi parçalarla
     çiziliyordu; ana kartın etiketli rayı ise seansın gerçek oranlarını
     (ET 04:00–20:00 penceresinde açılış %34,4, kapanış %75) kullanıyor.
     İki kart aynı günü anlatsın diye bu şerit de aynı oranlarda. */
  const start = SESSION_BOUNDS.preMarketOpen;
  const span = SESSION_BOUNDS.afterHoursClose - start;
  const open = ((SESSION_BOUNDS.regularOpen - start) / span) * 100;
  const close = ((SESSION_BOUNDS.regularClose - start) / span) * 100;
  return (
    <div style={{ display: "flex", alignItems: "center", height: 8 }}>
      <div
        style={{
          width: `${open}%`,
          height: 8,
          borderTopLeftRadius: 99,
          borderBottomLeftRadius: 99,
          background: C.line,
        }}
      />
      <div style={{ width: `${close - open}%`, height: 8, backgroundImage: BRAND_GRADIENT }} />
      <div
        style={{
          width: `${100 - close}%`,
          height: 8,
          borderTopRightRadius: 99,
          borderBottomRightRadius: 99,
          background: C.line,
        }}
      />
    </div>
  );
}

/**
 * Yön üçgeni — ÇİZİLİYOR, yazılmıyor.
 *
 * Sitede yön `▲`/`▼` karakterleriyle veriliyor ama kart fontları bu
 * geometrik şekilleri içermiyor: karta basınca yerine tofu kutusu (□)
 * çıkıyordu. Satori eksik glifi başka bir fonttan tamamlamıyor, o yüzden
 * şekil metin değil vektör.
 */
export function Tri({ up, color }: { up: boolean; color: string }) {
  return (
    <svg width="16" height="14" viewBox="0 0 16 14" fill={color}>
      <path d={up ? "M8 1l7 12H1z" : "M8 13L1 1h14z"} />
    </svg>
  );
}

/** Künye çipi — kartın alt satırındaki küçük etiketler. */
export function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "primary" | "up" | "down" | VerdictKey;
}) {
  const map = {
    neutral: { bg: C.surface, fg: C.body, bd: C.line },
    primary: { bg: C.primaryWash, fg: C.primary, bd: C.primaryFaint },
    up: { bg: C.upWash, fg: C.up, bd: C.upWash },
    down: { bg: C.downWash, fg: C.down, bd: C.downWash },
    /* Görüş rozeti — sitedeki `verdictPillClass` (wash zemin, metin tonu). */
    buy: { bg: VERDICT_OG.buy.wash, fg: VERDICT_OG.buy.fg, bd: VERDICT_OG.buy.wash },
    hold: { bg: VERDICT_OG.hold.wash, fg: VERDICT_OG.hold.fg, bd: VERDICT_OG.hold.wash },
    sell: { bg: VERDICT_OG.sell.wash, fg: VERDICT_OG.sell.fg, bd: VERDICT_OG.sell.wash },
  }[tone];
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "10px 18px",
        borderRadius: 12,
        background: map.bg,
        border: `1px solid ${map.bd}`,
        color: map.fg,
        fontSize: 22,
        fontWeight: 700,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Kart iskeleti.
 *
 * Zemin sayfa grisi, üstünde beyaz belge yüzeyi — sitedeki karne dokusunun
 * aynısı. Sol üstte marka, ortada içerik, altta gün şeridi. `accent` sağ
 * üstteki büyük ölçüyü (skor halkası, fiyat, sembol) taşır.
 */
export function OgFrame({
  brand,
  eyebrow,
  children,
  accent,
  footer,
  rail,
}: {
  brand?: string;
  eyebrow?: string;
  children: React.ReactNode;
  accent?: React.ReactNode;
  footer?: React.ReactNode;
  /** Alt şeridin yerine geçen ray — ana kart etiketli seans rayını basıyor. */
  rail?: React.ReactNode;
  /** Eski çağrı yerleri dil geçiriyordu; künye artık dönüştürülmediği için
      kullanılmıyor (bkz. yukarıdaki "BÜYÜK HARF YOK"). */
  locale?: Locale;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: C.page,
        padding: 40,
        fontFamily: OG_FONT_STACK,
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: C.surface,
          border: `1px solid ${C.line}`,
          borderRadius: 28,
          padding: "44px 52px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
          }}
        >
          <BrandLock label={eyebrow} brand={brand} />
          {accent}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {children}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {footer && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {footer}
            </div>
          )}
          {rail ?? <DayRailMark />}
        </div>
      </div>
    </div>
  );
}

/** Başlık — kartın taşıdığı asıl cümle. */
export function OgTitle({
  children,
  size = 66,
}: {
  children: React.ReactNode;
  size?: number;
}) {
  return (
    <div
      style={{
        fontSize: size,
        lineHeight: 1.06,
        fontWeight: 700,
        letterSpacing: "-0.02em",
        color: C.strong,
        display: "flex",
      }}
    >
      {children}
    </div>
  );
}

/** Alt açıklama — iki satırı geçmemeli, Satori kırpmıyor. */
export function OgDek({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 27,
        lineHeight: 1.35,
        color: C.body,
        display: "flex",
        maxWidth: 900,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Uzun metni kartta güvenli uzunluğa indirir.
 *
 * Satori satır kırpma (line-clamp) desteklemiyor: sığmayan metin kutudan
 * taşıp kartı bozuyor. Kesme kelime sınırında yapılıyor, sonuna tek nokta
 * üçlüsü konuyor.
 */
export function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > max * 0.6 ? at : max).trimEnd()}…`;
}

/* ==========================================================================
   Bölüm kartı — tek şablon, her bölüm kendi metnini verir
   ========================================================================== */

/** Satori WebP okuyamıyor. Dosya yolu yalnız bölüm kaydından gelir.
 * Yerel PNG verisini gömünce kartı üretmek için siteye ağ isteği gitmez. */
export async function ogArt(section: Section, width: number) {
  const image = sectionImage(section);
  const png = await sharp(join(process.cwd(), "public", image.src))
    .resize({ width, withoutEnlargement: true }).png().toBuffer();
  return createElement("img", {
    src: `data:image/png;base64,${png.toString("base64")}`,
    width, height: Math.round(width * image.height / image.width), alt: "",
  });
}

/**
 * Piyasalar, Takvim, Şirketler gibi liste ekranlarının kartı.
 *
 * Bu ekranların paylaşımı bir içeriği değil bir BÖLÜMÜ işaret ediyor;
 * hepsi aynı iskeleti kullanıyor ve yalnızca başlık, açıklama ve künye
 * çipleri değişiyor. Her bölüm için ayrı bir tasarım yapmak, aynı sitenin
 * kartlarını birbirine yabancılaştırırdı.
 */
export async function sectionOg({
  section,
  brand,
  eyebrow,
  title,
  dek,
  chips,
  leadVerdict,
}: {
  section: Section;
  brand?: string;
  eyebrow: string;
  title: string;
  dek: string;
  chips?: string[];
  /** İlk çip bir görüşse (teknik): mavi değil görüş üçlüsünün rozeti. */
  leadVerdict?: VerdictKey;
}) {
  return (
    <OgFrame
      eyebrow={eyebrow}
      brand={brand}
      footer={
        chips && chips.length > 0 ? (
          <div style={{ display: "flex", gap: 12 }}>
            {chips.map((c, i) => (
              <Chip key={c} tone={i === 0 ? (leadVerdict ?? "primary") : "neutral"}>
                {c}
              </Chip>
            ))}
          </div>
        ) : undefined
      }
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 650 }}>
          <OgTitle size={title.length > 24 ? 48 : title.length > 16 ? 58 : 68}>{title}</OgTitle>
          <OgDek>{dek}</OgDek>
        </div>
        {await ogArt(section, 330)}
      </div>
    </OgFrame>
  );
}

/* ==========================================================================
   Veri taşıyan parçalar (24 Ekim) — hisse grafiği, yazının rakamları
   ========================================================================== */

/** Yön rengi — renk yalnız işaretten; sıfır ya da bilinmeyen nötr. */
export function signColor(value: number | null | undefined): string {
  if (value === null || value === undefined || value === 0 || Number.isNaN(value)) return C.body;
  return value > 0 ? C.up : C.down;
}

/**
 * Mini grafik — kapanış serisi, sitenin ince grafik dilinde.
 *
 * Kulvar `--line-soft` tonunda (`C.lineSoft`), üstünde 4 piksellik çizgi;
 * kesikli yatay çizgi serinin İLK kapanışı (karşılaştırmanın sıfırı,
 * sitedeki `--line-strong` sıfır çizgisinin karşılığı). Renk yalnız
 * dönemin işaretinden: yükseldiyse yeşil, düştüyse kırmızı. Alan dolgusu,
 * degrade, ızgara yok — kartın 1200 pikselinde bile çizgi tek başına
 * okunuyor. Satori SVG'yi görüntüye çeviriyor: `polyline` ve `circle`
 * destekleniyor, CSS değişkeni desteklenmiyor (renkler `C`den).
 */
export function OgTrend({
  series,
  width = 380,
  height = 132,
}: {
  series: readonly number[];
  width?: number;
  height?: number;
}) {
  const pad = 14;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const x = (index: number) => pad + (index / (series.length - 1)) * (width - pad * 2);
  const y = (value: number) => pad + (1 - (value - min) / span) * (height - pad * 2);
  const points = series.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ");
  const color = signColor(series[series.length - 1] - series[0]);
  const base = y(series[0]);
  const last = series.length - 1;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <rect x={0} y={0} width={width} height={height} rx={18} fill={C.lineSoft} />
      <line x1={pad} x2={width - pad} y1={base} y2={base} stroke={C.line} strokeWidth={2} strokeDasharray="6 6" />
      <polyline points={points} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last)} cy={y(series[last])} r={7} fill={color} stroke={C.surface} strokeWidth={3} />
    </svg>
  );
}

/** Künye — Title Case kısa etiket, kartın küçük gri satırı. */
export function OgKicker({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", fontSize: 20, fontWeight: 700, color: C.muted, letterSpacing: "-0.005em" }}>
      {children}
    </div>
  );
}

/**
 * Yazının rakam şeridi — `::: sayilar` bloğunun ilk dört hücresi.
 * Değer büyük, künyesi altında; hücreler eşit genişlikte, aralarında
 * saç teli. Değer ve künye metinden geldiği gibi (`titleCaseLabel`
 * çağıran tarafta — sitedeki çizimle aynı biçim).
 */
export function OgStats({ items }: { items: { value: string; note: string }[] }) {
  const size = items.length > 3 ? 40 : 46;
  return (
    <div style={{ display: "flex", gap: 0 }}>
      {items.map((item, index) => (
        <div
          key={index}
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minWidth: 0,
            gap: 8,
            paddingLeft: index === 0 ? 0 : 24,
            paddingRight: 16,
            borderLeft: index === 0 ? "none" : `2px solid ${C.line}`,
          }}
        >
          <span style={{ fontSize: size, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.02em", color: C.strong }}>
            {clip(item.value, 14)}
          </span>
          <span style={{ fontSize: 19, lineHeight: 1.3, color: C.body }}>{clip(item.note, 46)}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Yazının çubukları — `::: bar` bloğunun ilk üç satırı. Ad ve değer üstte,
 * altında kulvar (`C.lineSoft`) ve işaret renginde şerit; ölçek gösterilen
 * satırların en büyüğü (sitedeki blokla aynı kural).
 */
/** `neutral`: `::: bar notr` — değer büyüklük, yön değil; renk işaretten gelmez. */
export function OgBars({
  items,
  neutral = false,
}: {
  items: { name: string; value: number; display: string }[];
  neutral?: boolean;
}) {
  const peak = Math.max(...items.map((item) => Math.abs(item.value)), 0.01);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {items.map((item, index) => (
        <div key={index} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 22 }}>
            <span style={{ color: C.body }}>{clip(item.name, 48)}</span>
            <span style={{ fontWeight: 700, color: neutral ? C.strong : signColor(item.value) }}>{item.display}</span>
          </div>
          <div style={{ display: "flex", height: 8, borderRadius: 99, background: C.lineSoft }}>
            <div
              style={{
                width: `${(Math.abs(item.value) / peak) * 100}%`,
                height: 8,
                borderRadius: 99,
                background: neutral ? C.body : signColor(item.value),
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
