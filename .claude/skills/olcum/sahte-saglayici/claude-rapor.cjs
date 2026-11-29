/* Ölçüm için TAM Claude raporları (29 Kasım 2026, Görsel Tur 9): `/claude/NVDA`.
   Canlı NVDA raporunun yoğunluğu — on bir seviyeli fiyat haritası (pivotlar,
   ortalamalar, üç aylık bant, iki tetik), dört puan, RSI, iki senaryo,
   üç izleme maddesi, dörder gerekçe/risk, dokuz kaynaktan beşi atıflı (biri
   çok uzun başlıklı), göstergeler. Üç rapor: Teknik Odak TUT 46 (2 saat önce,
   seçili), Teknik Odak TUT 52 (dün), Hisse Seçimi AL 78 (kategori ve ölçülü).
   Şema `lib/ai-analysis.ts` → `SavedAnalysis`; alanlar bileşenlerin okuduğu
   kadar (`components/ai/AnalysisReport.tsx`, `PriceMap.tsx`, `AnalysisVisuals.tsx`). */
const { rng, uid } = require("./ortak.cjs");

const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();

function chart(seed, end, n = 63) {
  const r = rng(seed); const out = []; let p = end * 1.04;
  for (let i = 0; i < n; i++) { p *= 1 + (r() - 0.5) * 0.045 + (i > n - 8 ? -0.006 : 0.001); out.push(p); }
  const k = end / out[n - 1];
  const start = new Date(Date.now() - n * 1.45 * 864e5);
  return out.map((c, i) => ({ date: new Date(start.getTime() + i * 1.45 * 864e5).toISOString().slice(0, 10), close: Math.round(c * k * 100) / 100 }));
}

const SOURCES = [
  { headline: "Indexes slide on hot inflation print as AI trade cools; NVDA leads chipmakers lower", source: "Yahoo", h: 9 },
  { headline: "Microsoft unveils in-house AI accelerator, raising questions for Nvidia's data center share", source: "Reuters", h: 14 },
  { headline: "ByteDance nears MediaTek deal on AI data center chips", source: "Bloomberg", h: 20 },
  { headline: "Nvidia's Reflection AI bet reshapes the open-weight model story", source: "Yahoo", h: 30 },
  { headline: "History says Nvidia tends to rise in the fourth quarter: 20 of the last 27 years, and analysts at three major brokerages now argue the seasonal pattern could repeat despite the recent pullback", source: "MarketWatch", h: 34 },
  { headline: "Options traders brace for wider swings in megacap tech", source: "Yahoo", h: 40 },
  { headline: "Supermicro shares jump after guidance", source: "Reuters", h: 48 },
  { headline: "Semiconductor ETF flows turn negative for the week", source: null, h: 60 },
  { headline: "TSMC monthly sales beat estimates", source: "Bloomberg", h: 70 },
].map((s, i) => ({ headline: s.headline, url: `https://example.com/haber/${i}`, source: s.source, publishedAt: ago(s.h) }));

const NEWS = [
  { sourceIndex: 0, title: "Endeksler sıcak enflasyon verisi ve yapay zekâ satışıyla düştü: NVDA odakta", impact: "Enerji kaynaklı yüksek enflasyon piyasa genelinde risk iştahını azaltıyor. Bu, NVDA'daki son düşüşü açıklıyor ve kısa vadede baskıyı sürdürebilir." },
  { sourceIndex: 1, title: "Microsoft yeni yapay zekâ çipini tanıttı: 'Nvidia katili' olabilir mi?", impact: "Büyük müşterilerin kendi çiplerini geliştirmesi rekabet endişesini artırıyor; kısa vadede doğrudan satış etkisi belirsiz." },
  { sourceIndex: 2, title: "ByteDance'in MediaTek ile yapay zekâ veri merkezi çipi anlaşmasına yaklaştığı bildirildi", impact: "Özel yapay zekâ çipi rekabetinin büyüdüğünü gösteriyor. Duygu üzerinde hafif olumsuz, ancak haber henüz raporlama düzeyinde." },
  { sourceIndex: 3, title: "NVIDIA'nın Reflection AI üzerinden açık ağırlıklı yapay zekâ hamlesi hikâyesini değiştiriyor mu?", impact: "İş ortaklarının NVIDIA GPU ve yazılımını veri merkezi tasarımlarına gömmesi ekosistem gücünü destekliyor. Etkisi dengeleyici ama kısa vadeli fiyat için sınırlı." },
  { sourceIndex: 4, title: "Tarih, Nvidia hissesinin dördüncü çeyrekte genelde yükseldiğini söylüyor: 27 yılın 20'sinde", impact: "Görüş niteliğinde bir yazı; mevsimsellik olumlu duygu verse de 1-2 haftalık fiyat hareketi için kanıt sayılmaz." },
];

function snapshot(price) {
  return {
    asOf: ago(2), lastSession: "2026-11-25", sessions: 250, price, prevClose: 189.9, changePct: -1.84,
    sma20: 189.2, sma50: 184.75, sma100: 176.3, sma200: 168.9, rsi14: 43.9,
    macd: { macd: -1.258, signal: -0.62, histogram: -0.638, crossSessions: 2 }, atr14: 5.83,
    avgVolume20: 108e6, lastVolume: 119.4e6, todayVolume: null, high52: 212.4, low52: 132.1,
    pivots: { p: 187.9, r1: 192.35, r2: 197.8, s1: 183.1, s2: 179.62 }, cross: null,
    swingHighs: [192.35, 201.4], swingLows: [179.62, 172.06],
  };
}

function technical(price, seed, verdict, score, hoursAgo) {
  const path = chart(seed, price);
  return {
    output: {
      verdict, overallScore: score, technicalScore: 38, newsScore: 45, confidence: "low", bullLevel: 192.35, bearLevel: 183.1,
      summary: "1-2 haftalık görünüm için TUT. Fiyat bir haftada %6,81 düştü ve 20 günlük (189,20 $) ortalamanın altına indi. RSI 43,9 ve MACD histogramı negatif, yani momentum zayıf. Uzun vadeli yükseliş 100 günlük (176,30 $) ve 200 günlük (168,90 $) ortalamayla hâlâ korunuyor, bu yüzden SAT demek için erken.",
      takeaways: ["Haftalık düşüş %6,81; fiyat 20 günlük ortalamanın altında, momentum zayıf.", "Asıl destek 183,10 $; altında kapanış 179,62 $ desteğine kapı açar.", "192,35 $ üzerindeki günlük kapanış, düşüş eğilimini bozan eşik olur."],
      reasons: ["Fiyat 20 günlük ortalamanın (189,20 $) altında. Son 10 seansta kapanış 199,24 $'dan 186,40 $'a geriledi.", "Momentum zayıf: RSI 43,9, MACD histogramı -0,638 ve çizgi 2 seans önce sinyalin altına geçti.", "Düşüş hacimle geldi: son seansta 119,4 milyon lot işlem gördü, 20 günlük ortalama 108 milyon.", "Orta vadeli trend bozulmadı: fiyat 100 günlük (176,30 $) ve 200 günlük (168,90 $) ortalamanın üzerinde."],
      risks: ["Fiyat pivot desteği S1'e (183,10 $) yakın; altında S2 (179,62 $) ve üç aylık dip (172,06 $) var.", "Günlük oynaklık yüksek: ATR14 5,83 $ (fiyatın yaklaşık %3,1'i).", "Haber akışı karışık: yüksek enflasyon verisi ve yapay zekâ satışı piyasayı aşağı çekti.", "Yakın dirençler art arda sıralı: 189,20 $ ortalama, 192,35 $ R1 ve 197,80 $ R2."],
      bullScenario: "Fiyat önce 20 günlük ortalamayı (189,20 $) geri alır, ardından 192,35 $ üzerinde günlük kapanış yaparsa kısa vadeli düşüş baskısı hafifler. Bu durumda 197,80 $ bir sonraki direnç olur.",
      bearScenario: "183,10 $ desteğinin altında günlük kapanış gelirse satış 179,62 $ desteğine ve üç aylık dibe (172,06 $) doğru derinleşebilir.",
      invalidation: "TUT görüşü, 183,10 $'ın altında hacimli bir günlük kapanışla zayıflar. 192,35 $'ın üzerinde kapanış ve MACD histogramının pozitife dönmesi görüşü olumluya çevirir.",
      watch: ["183,10 $ desteği ve 179,62 $ üzerinde kapanışların korunması", "20 günlük ortalama (189,20 $) yeniden alınabiliyor mu", "Enflasyon verisi sonrası yapay zekâ hisselerindeki satışın sürmesi"],
      news: NEWS,
    },
    snapshot: snapshot(price),
    pricePath: { returnsPct: { w1: -6.81, m1: 4.3, m3: 6.7, m6: 11.3 }, range3m: { high: 212.4, low: 172.06, fromHighPct: -12.2, fromLowPct: 8.3 }, chart: path, recentSessions: [] },
    quotePrice: price, screeningScore: 92, screeningCoverage: 95,
    fundamentals: { earningsInDays: 86 },
    sources: SOURCES, generatedAt: ago(hoursAgo), quoteAt: ago(hoursAgo), quoteSource: "alpaca", realtime: false, newsFetchedAt: ago(hoursAgo), newsAvailable: true,
  };
}

function selection(price) {
  const t = technical(price, "NVDAsec", "buy", 78, 50);
  return { ...t,
    output: { ...t.output, verdict: "buy", overallScore: 78, technicalScore: 41, newsScore: 52, confidence: "medium",
      summary: "3-6 aylık vade için AL. Gelir %85, hisse başı kâr %92 büyüyor; brüt marj %74 ve borç/özkaynak 0,15. İleriye dönük F/K 14,5 ile büyümeye göre ucuz. Teknik görünüm zayıf, giriş zamanlaması 183,10 $ desteğine bağlı." },
    categories: [{ category: "gate", score: 100, weight: 0 }, { category: "growth", score: 94, weight: 25 }, { category: "profitability", score: 97, weight: 20 }, { category: "health", score: 88, weight: 15 }, { category: "strength", score: 41, weight: 15 }, { category: "ownership", score: 72, weight: 15 }, { category: "catalyst", score: null, weight: 10 }],
    fundamentals: { earningsInDays: 86, salesGrowthQ: 85, epsGrowthQ: 92, grossMargin: 74, operatingMargin: 62, forwardPE: 14.47, debtToEquity: 0.15, buyShareNow: 88, upside: 31.4 },
  };
}

module.exports = function claudeRaporlari() {
  const reports = [
    { i: 1, horizon: "short", h: 2, result: technical(186.4, "NVDAt1", "hold", 46, 2) },
    { i: 2, horizon: "short", h: 26, result: technical(189.9, "NVDAt2", "hold", 52, 26) },
    { i: 3, horizon: "medium", h: 50, result: selection(191.2) },
  ];
  return reports.map(({ i, horizon, h, result }) => ({
    id: uid(7, i), user_id: uid(8, 0), username: "deniz_yatirim", symbol: "NVDA", horizon, locale: "tr", status: "completed", model: "claude",
    input_tokens: null, output_tokens: null, result: JSON.stringify(result), created_at: ago(h),
  }));
};
