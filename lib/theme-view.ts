/**
 * Tema ekranlarının ÇİZİM hesapları — saf modül, `"use client"` değil.
 *
 * Neden ayrı: ısı haritasının yerleşimi, dağılım şeridinin ölçeği ve renk
 * kademesi sunucuda hesaplanıyor ve hem dizin hem detay sayfası okuyor.
 * İstemciye tek satır JS inmiyor; `tests/theme-view.test.ts` ölçüyor.
 */

/**
 * Isı kademesi — `/piyasalar` ısı haritasıyla AYNI eşikler (0 · 0,5 · 1,5 ·
 * 3 puan). Aynı yüzde iki ekranda iki ayrı tonla boyanırsa okuyucu iki ayrı
 * ölçek öğrenmek zorunda kalırdı.
 */
const HEAT_STEPS = [0.5, 1.5, 3] as const;

export type HeatTone = "up" | "down" | "flat";

export function heatOf(change: number): { tone: HeatTone; level: 0 | 1 | 2 | 3 | 4 } {
  const magnitude = Math.abs(change);
  const tone: HeatTone = change > 0 ? "up" : change < 0 ? "down" : "flat";
  if (magnitude === 0) return { tone, level: 0 };
  const index = HEAT_STEPS.findIndex((step) => magnitude < step);
  return { tone, level: (index === -1 ? 4 : index + 1) as 1 | 2 | 3 | 4 };
}

/**
 * Dağılım şeridinin ORTAK ölçeği (± yüzde puan).
 *
 * Dizindeki on kart aynı ölçeği paylaşıyor: her kart kendi en büyük
 * hareketine göre ölçeklenseydi %1'lik bir günün şeridi %8'lik bir günün
 * şeridiyle aynı genişlikte yayılır ve kartlar arası karşılaştırma yalan
 * söylerdi. Tavan okunur bir sayıya yuvarlanıyor (künyede yazıyor); en az
 * 2 puan, sakin bir günde ±0,3'lük hareketler şeridin iki ucuna yapışmasın.
 *
 * TAVAN EN BÜYÜK HAREKET DEĞİL, YÜZDE 90'LIK DİLİM (28 Eylül, ölçüldü).
 * İlk hâl en büyük mutlak hareketi kullanıyordu; yüzü aşkın çentikten
 * tek bir hissenin 8 puanı aşan günü ölçeği ±10'a açtı ve ötekilerin
 * neredeyse hepsi şeridin ortadaki beşte birine sıkıştı: yayılım
 * okunmuyordu. Artık uçtaki
 * yüzde onluk dilim ölçeği belirlemiyor; o üyeler şeridin ucuna yapışıyor
 * (`spreadPosition`) ve uçta durdukları zaten "en çok oynayanlar" demek.
 */
const SCALE_STEPS = [2, 3, 5, 8, 10, 15, 20, 30, 50] as const;
const SCALE_QUANTILE = 0.9;

export function spreadScale(values: readonly number[]): number {
  const sorted = values.map((value) => Math.abs(value)).sort((a, b) => a - b);
  const peak = sorted.length === 0 ? 0 : sorted[Math.max(0, Math.ceil(sorted.length * SCALE_QUANTILE) - 1)];
  return SCALE_STEPS.find((step) => peak <= step) ?? SCALE_STEPS[SCALE_STEPS.length - 1];
}

/**
 * MEDYAN ÇUBUĞUNUN ÖLÇEĞİ (10 Kasım). Şerit artık üye çentiklerini değil
 * yalnız temanın medyanını (ve ölçüt fonunu) çiziyor; üyelerin %90'lık
 * dilimine göre kurulan `spreadScale` (en az ±%2) medyan çubuklarını kısa
 * bırakırdı (±%0,8'lik medyan kulvarın beşte ikisi). Ölçek en büyük mutlak
 * değerin oturduğu ilk basamak; en küçük basamak ±%0,5.
 */
const BAR_STEPS = [0.5, 1, 2, 3, 5, 8, 10, 15, 20, 30, 50] as const;

export function barScale(values: readonly number[]): number {
  const peak = values.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  return BAR_STEPS.find((step) => peak <= step) ?? BAR_STEPS[BAR_STEPS.length - 1];
}

/** Pano ekseninin en dar aralığı, yüzde puan: sakin günde ±%0,05'lik
    medyanlar sütunun ucuna kadar uzayıp büyük bir gün gibi görünmesin. */
export const BOARD_MIN_SPAN = 0.5;

/**
 * Temalar panosunun ekseni (`components/themes/ThemeBoard.tsx`): sıfırın
 * sütundaki yeri ve bir puanın genişliği (ikisi de sütunun yüzdesi).
 * Simetrik ±ölçek yerine günün aralığı: bütün medyanlar artıdaysa sıfır sol
 * kenarda ve sütunun tamamı çubuğa kalıyor; −%0,35 … +%0,83'lük günde sıfır
 * soldan üçte birde, en uzun çubuk sütunun ucuna dayanıyor.
 *
 * 10 Kasım (gece): `ThemeBoard.tsx`ten buraya taşındı (bileşen dosyasından
 * dışa aktarılan saf hesap testsizdi; çizim hesaplarının yeri burası).
 */
export function boardAxis(medians: readonly number[]): { zero: number; unit: number; neg: boolean; pos: boolean } {
  const pos = medians.reduce((max, value) => Math.max(max, value), 0);
  const neg = medians.reduce((max, value) => Math.max(max, -value), 0);
  const total = pos + neg;
  return {
    zero: total === 0 ? 50 : (neg / total) * 100,
    unit: 100 / Math.max(total, BOARD_MIN_SPAN),
    neg: neg > 0,
    pos: pos > 0,
  };
}

/** Değerin şeritteki yeri, 0-100 (50 sıfır). Tavanı aşan uca yapışır. */
export function spreadPosition(value: number, scale: number): number {
  const clamped = Math.max(-scale, Math.min(scale, value));
  return 50 + (clamped / scale) * 50;
}

/* --------------------------------------------------------------------------
   Kare haritası (squarified treemap — Bruls, Huizing, van Wijk 2000)

   Karolar piyasa değeriyle orantılı ALANDA. Algoritma satırları, içindeki
   karoların en/boy oranı en kötü hâlinde bile kareye en yakın kalacak
   şekilde dolduruyor; yüzde olarak döndüğü için kabın gerçek piksel boyunu
   bilmesi gerekmiyor, yalnızca ORANINI (`aspect` = genişlik / yükseklik).
   -------------------------------------------------------------------------- */

type TreemapRect = {
  index: number;
  /** Kabın yüzdesi olarak. */
  x: number;
  y: number;
  w: number;
  h: number;
};

export function squarify(weights: readonly number[], aspect: number): TreemapRect[] {
  const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0);
  if (total <= 0 || weights.length === 0) return [];

  /* Hesap, alanı `aspect × 1` olan bir dikdörtgende yapılıyor; en sonda
     yüzdeye çevriliyor. */
  const items = weights
    .map((weight, index) => ({ index, area: (Math.max(0, weight) / total) * aspect }))
    .filter((item) => item.area > 0)
    .sort((a, b) => b.area - a.area);

  const rects: TreemapRect[] = [];
  let x = 0;
  let y = 0;
  let width = aspect;
  let height = 1;

  const worst = (row: readonly { area: number }[], side: number) => {
    const sum = row.reduce((acc, item) => acc + item.area, 0);
    const max = Math.max(...row.map((item) => item.area));
    const min = Math.min(...row.map((item) => item.area));
    return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
  };

  const layout = (row: readonly { index: number; area: number }[]) => {
    const sum = row.reduce((acc, item) => acc + item.area, 0);
    if (width >= height) {
      /* Satır solda dikey bir sütun olarak diziliyor. */
      const columnWidth = sum / height;
      let offset = y;
      for (const item of row) {
        const itemHeight = item.area / columnWidth;
        rects.push({ index: item.index, x, y: offset, w: columnWidth, h: itemHeight });
        offset += itemHeight;
      }
      x += columnWidth;
      width -= columnWidth;
    } else {
      const rowHeight = sum / width;
      let offset = x;
      for (const item of row) {
        const itemWidth = item.area / rowHeight;
        rects.push({ index: item.index, x: offset, y, w: itemWidth, h: rowHeight });
        offset += itemWidth;
      }
      y += rowHeight;
      height -= rowHeight;
    }
  };

  let row: { index: number; area: number }[] = [];
  for (const item of items) {
    const side = Math.min(width, height);
    if (row.length === 0 || worst([...row, item], side) <= worst(row, side)) {
      row.push(item);
    } else {
      layout(row);
      row = [item];
    }
  }
  if (row.length > 0) layout(row);

  return rects.map((rect) => ({
    index: rect.index,
    x: (rect.x / aspect) * 100,
    y: rect.y * 100,
    w: (rect.w / aspect) * 100,
    h: rect.h * 100,
  }));
}

/**
 * Haritaya karo olarak sığmayan küçük üyeler (28 Eylül).
 *
 * NEDEN GRUPLAMA, NEDEN TABAN KARO DEĞİL: karoya en küçük bir boy vermek
 * alanların oranını bozar; 20 × 4 piksellik SPCE'yi okunur yapmak için
 * büyütmek, onun piyasa değerini haritada olduğundan büyük göstermek
 * demek. Gruplamada oran korunuyor: küçükler TEK karoda, alanı TOPLAM
 * piyasa değerleri kadar ("Diğer N") ve her biri haritanın altında adıyla
 * listeleniyor. Karonun içinde yazı olmayan tek bir üye kalmıyor.
 *
 * Tek bir küçük üye gruplanmıyor: "Diğer 1" karosu, üyenin kendi karosuyla
 * aynı alanı kaplayıp adını saklamaktan başka bir şey yapmazdı.
 *
 * `minShare` piksel eşiğinden türüyor (ThemeTreemap → LAYOUTS): karonun
 * sembolü okunacak en küçük alanın, yerleşimin en dar kabına oranı.
 */
export function splitSmall(
  weights: readonly number[],
  minShare: number,
): { kept: number[]; grouped: number[] } {
  const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0);
  const all = weights.map((_, index) => index).filter((index) => weights[index] > 0);
  if (total <= 0) return { kept: all, grouped: [] };
  const grouped = all
    .filter((index) => weights[index] / total < minShare)
    .sort((a, b) => weights[b] - weights[a]);
  if (grouped.length < 2) return { kept: all, grouped: [] };
  return { kept: all.filter((index) => !grouped.includes(index)), grouped };
}

/**
 * ÜYE KAROLARININ SIRASI (22 Aralık 2026, sahibinin sözü: "Yuzde degeri
 * yazmiyor anlasilmiyor degerleri iyi durmuyor daha iyi hale getirelim").
 * Temalar panosunda her üye artık sembolü ve yüzdesiyle kendi karosunda
 * (`components/themes/ThemeBoard.tsx`); renkli ama yazısız ısı karoları
 * kalktı. Sıra TEMANIN YÖNÜNDE: artıdaki temada en güçlüden en zayıfa,
 * eksidekinde en zayıftan en güçlüye. Küçük kart yalnız sığan kadar karo
 * gösteriyor ("+N"); görünen ilk karolar temayı o yöne taşıyan üyeler olsun,
 * eksi temanın düşenleri "+N"in arkasına saklanmasın. Medyanı olmayan
 * (yedek ya da ölçek dışı) temada sıra editoryal kalır. Yüzdesi olmayan üye
 * sonda, `change: null` (karo nötr, "–").
 */
export type MemberTile = { symbol: string; logoUrl: string | null; change: number | null };

export function memberTiles(
  members: readonly { symbol: string; logoUrl: string | null }[],
  points: readonly { symbol: string; change: number }[],
  median: number | null,
): MemberTile[] {
  const logo = new Map(members.map((member) => [member.symbol, member.logoUrl]));
  if (median === null) return members.map((member) => ({ symbol: member.symbol, logoUrl: member.logoUrl, change: null }));
  const sign = median < 0 ? 1 : -1;
  const moved = [...points]
    .filter((point) => Number.isFinite(point.change))
    .sort((a, b) => sign * (a.change - b.change) || a.symbol.localeCompare(b.symbol))
    .map((point) => ({ symbol: point.symbol, logoUrl: logo.get(point.symbol) ?? null, change: point.change }));
  const seen = new Set(moved.map((tile) => tile.symbol));
  return [
    ...moved,
    ...members.filter((member) => !seen.has(member.symbol)).map((member) => ({ symbol: member.symbol, logoUrl: member.logoUrl, change: null })),
  ];
}

/* Kahraman karo ızgarasının sütun sayısı (22 Aralık 2026). `auto-fill`
   son satırda tek karo bırakıyordu (9 üyede 4+4+1, 21'de 5×4+1). Sığan en
   çok sütundan (`max`) iki eksiğine kadar bakılır; son satırdaki boş yuvası
   en az olan seçilir, eşitlikte geniş olan. Örnek, max 4: 9 → 3 (3×3),
   21 → 3 (7×3), 17 → 3, 5 → 3 (3+2), 8 → 4. */
export function balancedColumns(count: number, max: number): number {
  const top = Math.max(1, Math.floor(max));
  if (count <= top) return Math.max(1, count);
  let best = top;
  let bestEmpty = Infinity;
  for (let c = top; c >= Math.max(2, top - 2); c--) {
    const empty = Math.ceil(count / c) * c - count;
    if (empty < bestEmpty) { best = c; bestEmpty = empty; }
  }
  return best;
}

/**
 * KARTIN İLK GÖRÜNEN ÜYE SAYISI (22 Aralık 2026, sahibinin sözü: "Temalarda
 * sag sol dengesi cok olmus 9 taneden sonra devamini gor falan ciksin").
 * Kahramanlar bütün üyelerini basınca 9 üyeli tema ile 21 üyeli tema yan
 * yana iki ayrı boyda kalıyordu. Kahraman ve küçük kart ilk 9 üyeyi
 * gösterir, kalanı "Devamını Gör" ile açılır.
 */
export const MEMBER_PREVIEW = 9;

/**
 * ÜYE SAYIMI (22 Aralık 2026, sahibinin sözü: "12 1 falan da okunakli
 * olmamis daha iyi yapalim buralari da").
 *
 * NEDEN AYRI HESAP: kartta "↑ 12 ↓ 1" yazarken üye sayısı 20'ydi; sayım
 * yalnız medyana giren üyelerin yüzdelerinden (`lib/theme-board.ts`, `up` /
 * `down` = `values` içinde > 0 / < 0) kuruluyordu. Medyana girmeyen üye
 * (fiyatı yok ya da yüzdesi başka seansı anlatıyor: `sameSessionMoves`,
 * lib/theme-stats.ts) ve yüzdesi tam sıfır olan üye hiçbir yerde
 * sayılmıyordu; okur aradaki farkı açıklayamıyordu. Şimdi her üye tam bir
 * kovaya düşer: up + down + flat + missing = total. `measured` medyanın
 * kaç şirket üzerinden hesaplandığı (up + down + flat).
 */
export type MemberTally = { up: number; down: number; flat: number; missing: number; measured: number; total: number };

export function memberTally(
  members: readonly { symbol: string }[],
  points: readonly { symbol: string; change: number }[],
): MemberTally {
  const change = new Map<string, number>();
  for (const point of points) if (Number.isFinite(point.change)) change.set(point.symbol, point.change);
  const tally: MemberTally = { up: 0, down: 0, flat: 0, missing: 0, measured: 0, total: 0 };
  const seen = new Set<string>();
  for (const member of members) {
    if (seen.has(member.symbol)) continue;
    seen.add(member.symbol);
    tally.total += 1;
    const value = change.get(member.symbol);
    if (value === undefined) tally.missing += 1;
    else if (value > 0) tally.up += 1;
    else if (value < 0) tally.down += 1;
    else tally.flat += 1;
  }
  tally.measured = tally.up + tally.down + tally.flat;
  return tally;
}
