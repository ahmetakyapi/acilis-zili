-- Yayındaki metinlerde veriyle çelişen sayılar (sahibinin onayıyla, 25 Aralık 2026).
-- Her satır yalnız yanlış metni TAM olarak taşıyorsa değişir: ikinci koşu ve
-- panelden düzeltilmiş satır etkilenmez. Silinen satır yok.

-- QQQ 4 Aralık'ta 672,16'dan 654,41'e indi: −%2,64 (metin %3,65 diyordu).
UPDATE "daily_briefs" SET "body_md" = replace("body_md", 'QQQ %3,65', 'QQQ %2,64')
WHERE "period" = 'daily' AND "locale" = 'tr' AND "brief_date" IN ('2026-12-05', '2026-12-06') AND strpos("body_md", 'QQQ %3,65') > 0;--> statement-breakpoint
UPDATE "daily_briefs" SET "body_md" = replace("body_md", 'fell 3.65%', 'fell 2.64%')
WHERE "period" = 'daily' AND "locale" = 'en' AND "brief_date" IN ('2026-12-05', '2026-12-06') AND strpos("body_md", 'fell 3.65%') > 0;--> statement-breakpoint
UPDATE "daily_briefs" SET "headline" = replace("headline", '%3,65', '%2,64')
WHERE "period" = 'weekly' AND "locale" = 'tr' AND "brief_date" = '2026-11-30' AND strpos("headline", 'QQQ''yu %3,65') > 0;--> statement-breakpoint
UPDATE "daily_briefs" SET "headline" = replace("headline", 'QQQ 3.65%', 'QQQ 2.64%')
WHERE "period" = 'weekly' AND "locale" = 'en' AND "brief_date" = '2026-11-30' AND strpos("headline", 'QQQ 3.65%') > 0;--> statement-breakpoint

-- QQQ 18 Aralık'ta 667,39'dan 677,90'a çıktı: +%1,57 (metin %1,78 diyordu).
UPDATE "daily_briefs" SET "body_md" = replace("body_md", 'QQQ %1,78', 'QQQ %1,57')
WHERE "period" = 'daily' AND "locale" = 'tr' AND "brief_date" = '2026-12-19' AND strpos("body_md", 'QQQ %1,78') > 0;--> statement-breakpoint
UPDATE "daily_briefs" SET "body_md" = replace("body_md", 'QQQ 1.78%', 'QQQ 1.57%')
WHERE "period" = 'daily' AND "locale" = 'en' AND "brief_date" = '2026-12-19' AND strpos("body_md", 'QQQ 1.78%') > 0;--> statement-breakpoint

-- Mercek: grafikler her gün ilerliyor, cümle yazıldığı günkü hâlini anlatıyordu.
-- Yerine tarihi ve kapanışı belli olan sayı (10 Aralık: QQQ −%3,23, SPY −%2,93).
UPDATE "stories" SET "updated_at" = now(), "body_md" = replace("body_md",
  'Nasdaq 100 fonu QQQ''nun son bir ayı, Asya''daki satışın kaynağı olan ABD teknoloji hisselerindeki gerilemeyi gösteriyor.',
  'Grafik Nasdaq 100 fonu QQQ''nun son bir ayını gösteriyor; fon Asya''daki satıştan bir gün önce, 10 Aralık''ta %3,23 geriledi.')
WHERE "slug" = 'kospi-yuzde-5-36-yabanci-satti-bireysel-aldi' AND "locale" = 'tr'
  AND strpos("body_md", 'Nasdaq 100 fonu QQQ''nun son bir ayı, Asya''daki satışın kaynağı olan ABD teknoloji hisselerindeki gerilemeyi gösteriyor.') > 0;--> statement-breakpoint
UPDATE "stories" SET "updated_at" = now(), "body_md" = replace("body_md",
  'The chart of QQQ over the past month shows the slide in US tech stocks that set off the selling in Asia.',
  'The chart shows the past month of QQQ, the Nasdaq 100 fund; it fell 3.23% on December 10, the day before the selling in Asia.')
WHERE "slug" = 'kospi-yuzde-5-36-yabanci-satti-bireysel-aldi' AND "locale" = 'en'
  AND strpos("body_md", 'The chart of QQQ over the past month shows the slide in US tech stocks that set off the selling in Asia.') > 0;--> statement-breakpoint
UPDATE "stories" SET "updated_at" = now(), "body_md" = replace("body_md",
  '10 Aralık düşüşü sağ uçtaki son mumdur.',
  'S&P 500 fonu SPY 10 Aralık''ı %2,93 düşüşle kapattı.')
WHERE "slug" = 'sp500-yuzde-2-9-dustu-enflasyon-nscale-nvidia' AND "locale" = 'tr'
  AND strpos("body_md", '10 Aralık düşüşü sağ uçtaki son mumdur.') > 0;--> statement-breakpoint
UPDATE "stories" SET "updated_at" = now(), "body_md" = replace("body_md",
  'the December 10 drop is the last candle on the right.',
  'the S&P 500 fund SPY closed December 10 down 2.93%.')
WHERE "slug" = 'sp500-yuzde-2-9-dustu-enflasyon-nscale-nvidia' AND "locale" = 'en'
  AND strpos("body_md", 'the December 10 drop is the last candle on the right.') > 0;--> statement-breakpoint

-- COST 1Ç FY2027: gerçekleşen (GAAP 5,66 $) düzeltilmiş beklentiyle (4,92 $)
-- kıyaslanıyordu. Beklentiyle aynı tanım: 0,73 $ tek seferlik hariç 4,93 $,
-- sürpriz (4,93 − 4,92) ÷ 4,92 = %0,2. GAAP rakamı etikette ve metinde kalır.
UPDATE "earnings_analyses" SET
  "highlights" = (
    SELECT jsonb_agg(
      CASE
        WHEN item->>'label' = 'GAAP HBK' AND item->>'value' = '5,66 $' THEN item || jsonb_build_object(
          'label', 'Düzeltilmiş HBK (GAAP 5,66 $)', 'value', '4,93 $', 'note', 'Beklenti 4,92 $ · %0,2 Aştı')
        WHEN item->>'label' = 'GAAP EPS' AND item->>'value' = '$5.66' THEN item || jsonb_build_object(
          'label', 'Adjusted EPS (GAAP $5.66)', 'value', '$4.93', 'note', 'Estimate $4.92 · Beat by 0.2%')
        ELSE item
      END ORDER BY ord)
    FROM jsonb_array_elements("highlights") WITH ORDINALITY AS cards(item, ord)),
  "eps" = 4.93,
  "eps_surprise_pct" = 0.2,
  "updated_at" = now()
WHERE "symbol" = 'COST' AND "report_date" = '2026-12-10' AND "eps" = 5.66 AND jsonb_typeof("highlights") = 'array'
  -- Kart ile sayı birlikte değişir: beklenen kart yoksa satıra hiç dokunulmaz.
  AND ("highlights" @> '[{"label": "GAAP HBK", "value": "5,66 $"}]' OR "highlights" @> '[{"label": "GAAP EPS", "value": "$5.66"}]');
