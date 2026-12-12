import styles from "../stock.module.css";
import { ChangePill, DataError } from "@/components/ui/primitives";
import { getStatus } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getDisplayBars, getDisplayQuote } from "@/lib/providers";
import { hareketliOrtalama } from "@/lib/utils";
import { AveragesChart } from "./AveragesChart";
import craft from "./craft.module.css";
import depth from "./depth.module.css";

/**
 * Hareketli ortalamalar — 50, 100 ve 200 günlük.
 *
 * NE SÖYLER: fiyatın kendi son elli/yüz/iki yüz günlük ortalamasına göre
 * nerede durduğu. Teknik analizin en yaygın üç penceresi; sitenin geri
 * kalanı gibi burada da bir tavsiye yok, yalnızca hesaplanmış bir ölçü.
 *
 * VERİ: `getDisplayBars(symbol, "1Y")` — 254 günlük bar (ölçüldü), 200'lük
 * pencere oradan doluyor. "5Y" KULLANILMIYOR: o aralık topluşturulmuş
 * (5 yıl için yalnızca 262 bar) ve barları günlük değil.
 *
 * FİYAT KOTASYONDAN, son bardan değil. Sayfa başlığı, grafik okuması ve bu
 * panel aynı sayıyı yazsın diye — aynı gerekçe grafik künyesinde de yazılı;
 * son barın kapanışı ile son işlem tanımı gereği farklı sayılar.
 *
 * PENCERE DOLMAZSA SATIR "—". Yeni halka arz olmuş bir şirkette 200 günlük
 * geçmiş yok ve yarım pencereden "200 günlük ortalama" üretmek uydurma
 * kesinlik olurdu (bkz. lib/utils.ts → `hareketliOrtalama`).
 */
export async function MovingAverages({
  symbol,
  locale,
  t,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  const status = await getStatus();
  /* 52 hafta bandı (`getKeyMetrics`, `getSymbolNames`) artık burada
     okunmuyor: bandı taşıyan cetvel 29 Kasım 2026'da kalktı (aşağıda). */
  const [barsResult, quoteResult] = await Promise.all([
    getDisplayBars(symbol, "1Y", status),
    getDisplayQuote(symbol, status),
  ]);

  if (!barsResult.ok) return <DataError message={t.data.failed} />;

  const closes = barsResult.data.map((bar) => bar.close);
  const quote = quoteResult.ok ? quoteResult.data : null;
  const price = quote?.price ?? null;

  const pencereler = [50, 100, 200] as const;
  const satirlar = pencereler.map((pencere) => ({
    pencere,
    deger: hareketliOrtalama(closes, pencere),
  }));

  /* Hiçbiri hesaplanamadıysa panel boş bir liste basmıyor: sebebi tek
     satırda söyleniyor.
     SOLA YASLI SAKİN SATIR (29 Kasım 2026, Görsel Tur 9). Ortalanmış boş
     durum kartı (`EmptyState`) panelin ortasında iki satırlık, üstü altı
     geniş boşluklu bir ada basıyordu (sahte ANT, 390: panel 145 piksel);
     komşu Teknik Görünüm ve Katılım Taraması aynı "henüz yok" bilgisini
     panel metninin hattında tek satırla veriyor. Aynı dil: 145 → 114.
     ≥768'de panel kolonun boyuna gerilebiliyor (Değerleme ızgarası), orada
     cümle eskisi gibi ortada (`md:my-auto`): üstte asılı tek satır altında
     yüzlerce piksel boş zemin bırakırdı (sahte ANT 1440, ölçüldü). */
  if (satirlar.every((s) => s.deger === null)) {
    return (
      /* `data-ma-empty`: Değerleme ızgarası seyrek veride bu boş durumu
         görüp ortalamaları iki satıra GERMİYOR (stock.module.css → "SEYREK
         VE BOŞ", 29 Kasım 2026). */
      <p data-ma-empty="" className="px-4 pb-4 text-xs leading-relaxed text-muted sm:px-5 md:my-auto md:py-6 md:text-center">
        {t.stock.movingAveragesShort.replace("{n}", String(closes.length))}
      </p>
    );
  }

  /* TEK CETVEL (24 Eylül) KALKTI (29 Kasım 2026, Görsel Tur 7). Ortalamalar
     ve canlı fiyat tek eksende (`PriceRail`, 52 haftalık bant zeminde)
     çentiklerle çiziliyordu; altında aynı dört sayının tablosu, arada
     çizimin lejantı: kartta her sayı üç kez (sahibinin sözü: "tekrarları
     da azaltalım"; çentik dili de 10 Kasım sözüne ters: "nokta nokta ne
     anlatıyor anlamıyorum"). Kart artık: TEK CÜMLE (fiyat ortalamaların
     neresinde) + üç fark hapı, altında bir yıllık yol ve ortalamaların
     değeri çizginin ucunda (AveragesChart). 52 haftalık bant kapakta
     (Week52Band), burada tekrarlanmıyor. */
  const rows = satirlar
    .map(({ pencere, deger }) => ({
      pencere,
      /* Fark yalnızca İKİSİ de varken; ortalama yoksa kıyaslanacak bir şey yok. */
      fark: deger !== null && price !== null && deger > 0 ? ((price - deger) / deger) * 100 : null,
    }))
    .filter((r): r is { pencere: (typeof pencereler)[number]; fark: number } => r.fark !== null);
  const v = t.stockVisuals;
  const days = (list: typeof rows) =>
    list.map((r) => String(r.pencere)).join(v.maJoin);
  const up = rows.filter((r) => r.fark >= 0);
  const down = rows.filter((r) => r.fark < 0);
  const reading =
    rows.length === 3 && down.length === 0
      ? v.maAboveAll
      : rows.length === 3 && up.length === 0
        ? v.maBelowAll
        : [
            up.length > 0 ? v.maAbove.replace("{list}", days(up)) : null,
            down.length > 0 ? (up.length > 0 ? v.maBelow : v.maBelowLead).replace("{list}", days(down)) : null,
          ]
            .filter(Boolean)
            .join(v.maSep) + ".";
  return (
    /* ÜST DOLGU YOK. Başlığın kendi `py-4` alt dolgusu (16px) buradaki
       `py-3` (12) ve satırın `py-2` (8) ile üst üste biniyordu: başlık
       metniyle ilk ortalama arasında 36 piksel saf boşluk vardı ve kart
       üç satırlık içeriğe göre şişkin duruyordu. Başlık `pb-1.5`e indi,
       gövdenin üst dolgusu tümüyle kalktı; satırın kendi `py-2`si zaten
       nefes alacak kadar. Ölçüldü: kart 245 → 190 piksel. */
    <div className={styles.averagesBody}>
      {/* OKUMA: tek cümle + üç fark hapı (29 Kasım 2026; gerekçe yukarıda).
          Hap `ChangePill`: yön rengi ve oku sitenin her yerindeki dil. */}
      {rows.length > 0 && (
        <div className={craft.maReading}>
          <p>{reading}</p>
          <ul>
            {rows.map((r) => (
              <li key={r.pencere}>
                <span>{t.stock.movingAverageShort.replace("{n}", String(r.pencere))}</span>
                <ChangePill changePct={r.fark} locale={locale} size="sm" />
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* BİR YILLIK YOL (10 Kasım 2026): çizim oraya nasıl gelindiğini
          gösteriyor ve kolonun artan yerini alıyor (gerekçe ve ölçüm
          AveragesChart.tsx). Fon dalında kart tek başına; orada da aynı
          çizim, doğal tabanında. Ortalamaların değerleri çizginin ucunda. */}
      <AveragesChart bars={barsResult.data} price={price} locale={locale} t={t} />
      {/* Açıklama paragrafı katlamada (Temel Göstergeler ve Analist eğilimi
          panelleriyle aynı kalıp): her açılışta okunması gereken bir cümle
          değil, bir kez öğrenilen okuma kuralı. */}
      <details className={depth.how}>
        <summary>{t.stockDepth.howRead}</summary>
        <p>{t.stock.movingAveragesNote}</p>
      </details>
    </div>
  );
}
