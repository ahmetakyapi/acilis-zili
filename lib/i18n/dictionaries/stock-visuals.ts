/**
 * `stockVisuals` ad alanı — hisse sayfası ve kural kontrolünün görsel
 * katmanı (25 Ekim, görsel zirve turu): Temel Göstergeler'in sektör
 * kulvarı, analist dağılımının yığılı sütunları, ünlü yatırımcıların
 * portföy payı şeridi ve "Kural Kural" eşik kulvarı. Ayrı dosyada:
 * birleştirmede iki büyük sözlükte çakışma alanı küçük kalsın
 * (stock-entry.ts ile aynı gerekçe).
 */

export const stockVisualsTr = {
  /* ---- Temel Göstergeler: sektör kulvarı ---- */
  /** `{ek}` lib/scorecard.ts → trAblative ("'inden", "'sinden"). */
  peerAbove: "Sektörün %{p}{ek} Yüksek",
  peerBelow: "Sektörün %{p}{ek} Düşük",
  /** Kahraman şeridin çentiğinin üstü (29 Kasım 2026). */
  medianTag: "Medyan {v}",
  /** Ekran okuyucu: kulvarın tamamı tek cümlede. */
  peerAria: "{metric} {v}; sektör medyanı {m}, {n} şirketle karşılaştırıldı, {pos}.",

  /* ---- Analist Görüşleri Nasıl Değişti ---- */
  shiftDown: "Al tarafının payı {m} ayda {d} puan azaldı: %{a}\u00a0→\u00a0%{b}.",
  shiftUp: "Al tarafının payı {m} ayda {d} puan arttı: %{a}\u00a0→\u00a0%{b}.",
  shiftFlat: "Al tarafının payı {m} ayda değişmedi: %{b}.",
  stackLabel: "Aylara Göre Dağılım",
  /** Sütunun ekran okuyucu adı ve dokunuşta açılan ayrıntının başlığı. */
  columnAria: "{month}: {n} analist, al tarafı %{share}",
  analysts: "{n} Analist",
  tableShow: "Sayılarla Tablo",

  /* ---- Ünlü Yatırımcılar: portföy payı ---- */
  weightNote:
    "Şerit hissenin yatırımcının portföyündeki payı; ölçek listedeki en büyük pay ({max}). Pay, son 13F bildirimindeki uzun pozisyonların toplam değerine oranla.",


  /* ---- Hareketli Ortalamalar: tek cümlelik okuma (29 Kasım 2026) ---- */
  maAboveAll: "Fiyat üç ortalamanın da üstünde.",
  maBelowAll: "Fiyat üç ortalamanın da altında.",
  /** `{list}`: "50 ve 100" — pencereler `maJoin` ile. */
  maAbove: "Fiyat {list} günlük ortalamanın üstünde",
  maBelow: "{list} günlüğün altında",
  maBelowLead: "Fiyat {list} günlük ortalamanın altında",
  maJoin: " ve ",
  maSep: ", ",

  /* ---- Bölüm başlıklarının veri satırı (10 Kasım 2026) ---- */
  /** Değerleme bölümünün satırı (29 Kasım 2026; gerekçe ChapterDeks.tsx). */
  dekValuationAbove: "F/K Sektör Medyanının {p} Üstünde",
  dekValuationBelow: "F/K Sektör Medyanının {p} Altında",
  dekValuationEqual: "F/K Sektör Medyanıyla Aynı",
  dekEarningsIn: "Sonraki Rapora {n} Gün",
  dekEarningsTomorrow: "Sonraki Rapor Yarın",
  dekEarningsToday: "Rapor Günü Bugün",
  dekHolders: "{n} Ünlü Yatırımcının Portföyünde",
  dekStories: "{n} Mercek Yazısı",

  /** Pozisyonun hisse adedi: "228 Mn Adet". */
  sharesUnit: "{n} Adet",
  /* ---- Kural Kural: eşik kulvarı ---- */
  colGauge: "Eşik ve Değer",
  gaugeAria: "Eşik {t}, değer {v}",
  gaugeNote:
    "Kulvarda koyu çentik kuralın eşiği; çubuk eşikten hissenin değerine uzanır, boyu aradaki fark, rengi kuralın durumu. Piyasa değeri, fiyat ve hacimde ölçek logaritmik: bir aralık on kat. Ucu aşan değerde çubuk kulvarın sonuna kadar gider; sayı yanında yazılı.",
  /** Halkanın dilim ayrıntısı (dokunuşta, `title`). */
  sliceTitle: "{name}: {score} Puan, Ağırlık %{w}",
  dialCaption: "Halkanın dilimleri kategoriler: boyu ağırlık, dolu kısmı puan.",

  /* ---- Temel Göstergeler: sakin satırların künyeleri (26 Kasım 2026; şeritleri 29 Kasım'da kalktı) ---- */
  gaugeFwdBelow: "F/K'dan %{p} Düşük",
  gaugeFwdAbove: "F/K'dan %{p} Yüksek",
  gaugeFwdEqual: "F/K ile Aynı",
  gaugeFwdAria: "İleri F/K {v}, bugünkü F/K {r}: {pos}.",
  gaugeBeta: "Piyasa %1 Oynarken Ortalama %{v}",
  gaugeBetaAria: "Beta {v}: piyasa %1 oynadığında hisse geçmişte ortalama %{v} aynı yönde oynadı. Hissenin kendi haberleriyle yaptığı hareketi anlatmaz.",
  peLoss: "Zararda",
  peLossNote: "Kâr Yok, F/K Hesaplanmaz",
  gaugeVolAbove: "Ortalamadan %{p} Fazla",
  gaugeVolBelow: "Ortalamadan %{p} Az",
  gaugeVolEqual: "Ortalamayla Aynı",
  gaugeVolAria: "Hacim {v}; son 20 seansın ortalaması {r}: {pos}.",
  gaugeVolLive: "Seans sürüyor, hacim gün sonuna dek artar.",
  gaugeBook: "Defter Değeri {v}",
  gaugeBookAria: "Hisse başına defter değeri {v}; PD/DD fiyatın bu değere oranı.",
  gaugeEarningsYield: "Kâr Getirisi {v}",
  gaugeEarningsYieldAria: "Kâr getirisi {v}: son dört çeyreğin hisse başına kârı fiyatın bu kadarı (F/K'nın tersi).",
  gaugeNetDividend: "Stopaj Sonrası {v}",
  gaugeNetDividendAria: "W-8BEN formuyla %{w} stopaj kesildikten sonraki verim {v}.",
  /* ---- Temettü verimi (24 Aralık 2026; yazım components/stock/dividend-copy.ts) ---- */
  dividendNone: "Ödemiyor",
  dividendStopped: "Son Ödeme {month}",
  dividendTimes: "{rate} × {n}",
  dividendPerYear: "Yılda {v}",
  dividendTrailing: "Son 12 Ayın Toplamı",
  dividendTrailingAria: "Son on iki ayda hisse başına {v} ödendi; verim bu toplamın bugünkü fiyata oranı.",
  dividendTrailingForeign: "Son 12 Ay, Kaynak Vergisi Sonrası",
  dividendTrailingForeignAria:
    "Son on iki ayda hisse başına {v} hesaba geçti; tutarlar şirketin ülkesindeki vergi kesildikten sonradır.",
  dividendTrailingSum: "Son 12 Ay {v}",
  dividendSourceNet: "Kaynak Vergisi Sonrası {v}",
  dividendSourceNetAria: "Şirketin merkez ülkesinde %{w} kesildikten sonraki verim {v}.",
};

export const stockVisualsEn: typeof stockVisualsTr = {
  peerAbove: "Above {p}% of Sector",
  peerBelow: "Below {p}% of Sector",
  medianTag: "Median {v}",
  peerAria: "{metric} {v}; sector median {m}, compared with {n} companies, {pos}.",

  shiftDown: "The buy-side share fell {d} points in {m} months: {a}%\u00a0→\u00a0{b}%.",
  shiftUp: "The buy-side share rose {d} points in {m} months: {a}%\u00a0→\u00a0{b}%.",
  shiftFlat: "The buy-side share held steady over {m} months: {b}%.",
  stackLabel: "Distribution by Month",
  columnAria: "{month}: {n} analysts, buy side {share}%",
  analysts: "{n} Analysts",
  tableShow: "Table With Numbers",

  weightNote:
    "The bar is the stock's share of the investor's portfolio; the scale is the largest share in the list ({max}). Share is relative to the total value of long positions in the latest 13F filing.",


  maAboveAll: "Price is above all three averages.",
  maBelowAll: "Price is below all three averages.",
  maAbove: "Price is above the {list}-day average",
  maBelow: "below the {list}-day",
  maBelowLead: "Price is below the {list}-day average",
  maJoin: " and ",
  maSep: ", ",

  dekValuationAbove: "P/E {p} Above the Sector Median",
  dekValuationBelow: "P/E {p} Below the Sector Median",
  dekValuationEqual: "P/E in Line With the Sector Median",
  dekEarningsIn: "Next Report in {n} Days",
  dekEarningsTomorrow: "Next Report Tomorrow",
  dekEarningsToday: "Report Day Is Today",
  dekHolders: "Held by {n} Famous Investors",
  dekStories: "{n} Lens Stories",

  sharesUnit: "{n} Shares",
  colGauge: "Threshold and Value",
  gaugeAria: "Threshold {t}, value {v}",
  gaugeNote:
    "In each lane the dark notch is the rule's threshold; the bar runs from it to the stock's value, its length the gap and its colour the rule's status. Market cap, price and volume use a log scale: one step is ten times. A value beyond the end fills the lane to its edge; the number is written beside it.",
  sliceTitle: "{name}: {score} Points, Weight {w}%",
  dialCaption: "The ring's slices are the categories: length is weight, fill is score.",
  gaugeFwdBelow: "{p}% Below P/E",
  gaugeFwdAbove: "{p}% Above P/E",
  gaugeFwdEqual: "In Line With P/E",
  gaugeFwdAria: "Forward P/E {v}, trailing P/E {r}: {pos}.",
  gaugeBeta: "Avg. {v}% per 1% Market Move",
  gaugeBetaAria: "Beta {v}: when the market moved 1%, the stock moved {v}% in the same direction on average. It does not describe moves on the company's own news.",
  peLoss: "Loss",
  peLossNote: "No Earnings, No P/E",
  gaugeVolAbove: "{p}% Above Average",
  gaugeVolBelow: "{p}% Below Average",
  gaugeVolEqual: "Near Average",
  gaugeVolAria: "Volume {v}; 20-session average {r}: {pos}.",
  gaugeVolLive: "Session in progress, volume keeps building until the close.",
  gaugeBook: "Book Value {v}",
  gaugeBookAria: "Book value per share {v}; P/B is the price divided by it.",
  gaugeEarningsYield: "Earnings Yield {v}",
  gaugeEarningsYieldAria: "Earnings yield {v}: trailing four-quarter EPS as a share of the price (the inverse of P/E).",
  gaugeNetDividend: "After Withholding {v}",
  gaugeNetDividendAria: "Yield after the {w}% withholding with a W-8BEN form: {v}.",
  dividendNone: "None",
  dividendStopped: "Last Paid {month}",
  dividendTimes: "{rate} × {n}",
  dividendPerYear: "{v} a Year",
  dividendTrailing: "Total of the Last 12 Months",
  dividendTrailingAria: "{v} per share was paid over the last twelve months; the yield is that total over today's price.",
  dividendTrailingForeign: "Last 12 Months, After Source Tax",
  dividendTrailingForeignAria:
    "{v} per share was credited over the last twelve months; the amounts are after tax withheld in the company's home country.",
  dividendTrailingSum: "Last 12 Months {v}",
  dividendSourceNet: "After Source Tax {v}",
  dividendSourceNetAria: "Yield after the {w}% withheld in the company's home country: {v}.",
};
