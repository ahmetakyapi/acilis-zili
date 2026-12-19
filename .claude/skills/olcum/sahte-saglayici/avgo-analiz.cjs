/* Ölçüm için uzun künyeli analiz satırı (AVGO 4Ç FY2026, 19 Aralık 2026):
   canlı Broadcom sayfasının yoğunluğu — uzun öngörü ve gelir alt satırları,
   beş öngörü satırı, segment/KPI, CEO, dokuz kaynak. Telefonda kesilen
   künyeleri ve sekme şeridini ölçmek için. `/bilancolar/AVGO/4c-fy2026`.
   Alanların geri kalanı zengin HD satırından (zengin-analiz.cjs) devralınır. */
module.exports = function avgo(zen) {
  const s = (n) => (n === null ? null : String(n));
  const NOW_ISO = zen.updated_at;
  const last = zen.report_date;
  const row = {
    ...zen,
    id: "00000000-0000-4000-8000-0000000000bb",
    symbol: "AVGO", period: "4c-fy2026", period_label: "4Ç FY2026", company: "Broadcom", exchange: "NASDAQ",
    sector: "Yarı İletken · Özel Yapay Zekâ Çipleri ve Altyapı Yazılımı",
    report_date: last, timing: "amc", next_period_label: "1Ç FY27", next_report_estimate: "~Mart 2027",
    score: s(72), verdict: "buy",
    headline: "Broadcom dördüncü çeyrekte 35,44 milyar dolar gelirle piyasa beklentisini %1,6 aştı; yapay zekâ çip geliri yıllık %245 büyüdü. Hisse, 38,7 milyar dolarlık ilk çeyrek öngörüsü beklentinin %4,7 üzerinde kalınca seans dışında yükseldi. Kazanç çağrısında mali 2027 yapay zekâ hedefi 125 milyar dolara çıktı; bakılacak ölçü, ilk çeyrekte %71'e inmesi beklenen brüt marj.",
    price: s(316.37), reaction_pct: s(4.4), market_cap: s(1.87e12), return_1y_pct: s(-22), target_price: s(502.76), upside_pct: s(58.9), analyst_count: s(22),
    revenue: s(35.44e9), revenue_yoy_pct: s(96.7), eps: s(3.91), eps_surprise_pct: s(2.1), eps_ttm: s(11.72), growth_pct: null, growth_basis: null,
    highlights: JSON.stringify([
      { label: "Gelir (4. Çeyrek)", value: "35,44 Mr $", note: "Beklenti 34,89 Mr $ · %1,6 Aştı", tone: "up" },
      { label: "Düzeltilmiş HBK", value: "3,91 $", note: "Beklenti 3,83 $ · %2,1 Aştı", tone: "up" },
      { label: "Yapay Zekâ Yarı İletken Geliri", value: "22,3 Mr $", note: "▲ %245 Yıllık · Gelirin %63'ü", tone: "up" },
      { label: "Düzeltilmiş Brüt Marj", value: "%72,6", note: "Yıllık 5,3 Puan Daralma · 1Ç Öngörü %71", tone: "down" },
      { label: "Serbest Nakit Akışı", value: "13,34 Mr $", note: "▲ %79 Yıllık · Gelirin %38'i", tone: "up" },
      { label: "Hisse Tepkisi", value: "▲ %4,4", note: "Seans Dışı", tone: "up" },
    ]),
    quarterly_revenue: JSON.stringify([
      { label: "4Ç25", value: 18.02e9 }, { label: "1Ç26", value: 19.31e9 }, { label: "2Ç26", value: 22.19e9 }, { label: "3Ç26", value: 29.59e9 }, { label: "4Ç26", value: 35.44e9 }, { label: "1Ç27Ö", value: 38.7e9, projected: true, note: "38,7" },
    ]),
    revenue_footer: JSON.stringify([
      { label: "Yıllık Gelir Büyümesi", value: "▲ %97", tone: "up" },
      { label: "Yarı İletken Payı", value: "%75", note: "%61'den", tone: "up" },
      { label: "Altyapı Yazılımı", value: "▲ %28", note: "8,91 Mr $", tone: "up" },
    ]),
    guidance_footer: JSON.stringify([
      { label: "Çeyreklik Temettü", value: "▲ 0,72 $", note: "%11 Artış · 0,65 $'dan", tone: "up" },
      { label: "Geri Alım Yetkisi", value: "20 Mr $", note: "31 Aralık 2027'ye Kadar" },
      { label: "Yıllık Gelir Büyümesi Öngörüsü", value: "▲ %100", note: "1Ç FY27 · 38,7 Mr $", tone: "up" },
    ]),
    guidance: JSON.stringify([
      { label: "Gelir", low: 38.7, high: 38.7, consensus: 36.98, unit: "Mr $", note: "Yıllık ▲ %100 · Piyasa Beklentisi 36,98", evaluation: "Beklentinin %4,7 Üzerinde ▲", tone: "up" },
      { label: "Yapay Zekâ Yarı İletken Geliri", low: 26, high: 26, unit: "Mr $", note: "4Ç Gerçekleşen 22,3 · Beklenti Bulunamadı", evaluation: "Çeyreklik %16,6 Artış ▲", tone: "up" },
      { label: "Mali 2027 Yapay Zekâ Geliri", low: 125, high: 125, unit: "Mr $", note: "Önceki Hedef 115 · Kazanç Çağrısı", evaluation: "Yukarı Revize %8,7 ▲", tone: "up" },
      { label: "Düzeltilmiş Brüt Marj", low: 71, high: 71, unit: "%", note: "4Ç Gerçekleşen %72,6 · Bir Yıl Önce %77,9", evaluation: "1,6 Puan Daralma ▼", tone: "down" },
      { label: "Düzeltilmiş Faaliyet Marjı", low: 66, high: 66, unit: "%", note: "4Ç Gerçekleşen %66,4", evaluation: "Yatay Seyir", tone: null },
    ]),
    ceo_quote: JSON.stringify({ quote: "Yapay zekâ işimizin temelleri güçlü olmayı sürdürüyor. Dördüncü çeyrekte yapay zekâ yarı iletken geliri yıllık %245 artışla 22,3 milyar dolara ulaştı. Güçlü büyüme 2027'nin ilk çeyreğinde de sürüyor ve 26,0 milyar dolarlık yapay zekâ yarı iletken geliri bekliyoruz.", name: "Hock Tan", title: "Başkan & CEO · Basın Bülteni", topics: ["Mali 2027 Yapay Zekâ Hedefi 125 Mr $", "XPU Bellek İçeriği Marjı Baskılıyor", "Arz Talebin Gerisinde"] }),
    sources: JSON.stringify([
      ["Broadcom 4Ç FY26 Bülteni", "https://investors.broadcom.com/x"], ["Broadcom 4Ç FY26 8-K Eki", "https://www.sec.gov/x"], ["TheStreet Canlı Bilanço Akışı", "https://www.thestreet.com/x"],
      ["Investing.com Seans Dışı Haberi", "https://za.investing.com/x"], ["TipRanks Analist Hedefleri", "https://www.tipranks.com/x"], ["Startup Fortune Hisse Geçmişi", "https://startupfortune.com/x"],
      ["Investing.com Kazanç Çağrısı Dökümü", "https://in.investing.com/x"], ["GuruFocus Marj Hedefleri", "https://www.gurufocus.com/x"], ["HuggingNews Yapay Zekâ Hedefi", "https://huggingnews.com/x"],
    ].map(([label, url]) => ({ label, url }))),
  };
  const extras = {
    analysis_id: row.id,
    takeaways: JSON.stringify([
      "Gelir 35,44 Mr $ ile beklentinin %1,6, düzeltilmiş HBK 3,91 $ ile beklentinin %2,1 üzerinde geldi.",
      "İlk çeyrek gelir öngörüsü 38,7 Mr $ ile beklentiyi %4,7 aştı; mali 2027 yapay zekâ hedefi 125 Mr $'a yükseltildi.",
      "Hisse, müşteri endişeleriyle geçen bir ayın ardından güçlü öngörüyle seans dışında %4,4 yükseldi.",
    ]),
    segments: JSON.stringify([{ name: "Yarı İletken Çözümleri", revenue: 26.53e9, yoyPct: 140 }, { name: "Altyapı Yazılımı", revenue: 8.91e9, yoyPct: 28 }]),
    segments_source: "press-release",
    kpis: JSON.stringify([
      { name: "Faaliyetlerden Nakit Akışı", value: 14.29e9, unit: "USD", yoyPct: 85, source: "press-release" },
      { name: "Stok", value: 5.73e9, unit: "USD", yoyPct: 153, source: "press-release" },
      { name: "Nakit ve Nakit Benzerleri", value: 28.62e9, unit: "USD", source: "press-release" },
      { name: "Uzun Vadeli Borç", value: 57.22e9, unit: "USD", yoyPct: -7.7, source: "press-release" },
    ]),
    updated_at: NOW_ISO,
  };
  return { row, extras };
};
