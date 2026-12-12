# Açılış Zili Tasarım Belleği

Bu dosya tasarım kararlarının uygulamadaki yerini gösterir. Kararların gerekçeleri bileşenlerde, çalışma kuralları `CLAUDE.md` ve alan dosyalarında kalır.

## Hangi Saati Gösteriyoruz?

- `lib/market-hours.ts` içindeki `marketPhase`, Nasdaq ve NYSE Arca için işlem gününü, mevcut evreyi, sonraki evreyi ve onun gerçek başlangıç anını verir. Ana zil hep normal seansın açılışına veya kapanışına sayar. `nextTransition` sayfa tazelemesini de kapsar. New York gece yarısında bu iki hedef farklı olabilir.
- Gece işlemleri sonraki işlem gününe yazılır. Fiyat kaydının doğrulandığı gün `sessionDate`, New York takvimi `etDate`. Bir piyasanın açık olması o saatin fiyatının geldiği anlamına gelmez. `quoteBasis` ve `isSessionTrade` fiyatı kendi işlem anıyla eşleştirir. Gecenin son kapanıştan ayrımı `components/stock/quote-session.ts` içinde.
- Türkiye ve New York saati `lib/session-clock.ts` üzerinden hesaplanır. Her günün tatil ve erken kapanış kaydı farklı olabilir. `sessionWindows` çağrısında o günün kapanışı ile tatil listesini birlikte ver. Aranın gösterimi için takip eden işlem günü de önemlidir.
- Gece, ara, hafta sonu, tatil ve yaz saati örnekleri `tests/trading-phase.test.ts` içinde. Kaynaklar [Nasdaq duyurusu](https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2026-77), [NYSE Arca işlem saatleri](https://www.nyse.com/trade/equities/extended-hours-trading) ve [tatil takvimi](https://www.nyse.com/trade/hours-calendars).

## Fiyat ve Şirket Büyüklüğü

- ABD fiyatı, ana borsadaki adi paydan farklı bir aracı temsil edebilir. [TSMC'nin SEC belgesinde](https://www.sec.gov/Archives/edgar/data/1046179/000162828026025362/exhibit21.htm) bir TSM ADS'si beş payı, [SK hynix izahnamesinde](https://www.sec.gov/Archives/edgar/data/2120882/000119312526299963/d32785d424b4.htm) bir SKHY ADS'si payın onda birini temsil eder. Bu nedenle iki şirketin adi pay adedi aynı yönde dönüştürülmez. Güncel fiyat veya piyasa değeri koda yazılmaz.
- `lib/market-cap.ts` profilin ülkesini, parasını ve bilinen ADS oranını denetler. Geçmişte tohumun USD varsayımı güncellemede kalmıştı. Yerel tutar ve yanlış pay adedi sıralamayı da bozuyordu. Geçersiz kayda güvenilmez. `lib/data.ts` içindeki `getStalestSymbols` bu profillere günlük bütçede öncelik verir.
- Doğrulama için `tests/market-cap.test.ts` iki ters oranı ve hatalı USD etiketini, `tests/quote-snapshot.test.ts` işlem zamanını, `tests/realtime-overlay.test.ts` sınıf ve fiyat eşlemesini sınar. Ayrıntılar `.claude/rules/veri-ve-onbellek.md` içindedir.

## Görsel Kararlar

- Teknik Analiz’de `DistributionView` bütün takip listesini sayfalamasız gösterir. Yüzdelerin dayanağı ortaksa bir kez, farklıysa kendi hissesinde yazılır. Kısa şirket adının tam karşılığı erişilebilir etikette ve bilgi kartında kalır.
- Koyu temada başlık ve geniş yüzeyler düşük doygunlukta. Renk değişince `tests/theme-contrast.test.ts` ile kart, sabit sütun, seçili alan ve açılır paneli birlikte denetle.
- `public/art/` çizimlerinin etrafında gerçek veriyi HTML ile göster. `GuideHint` için kapak görselini `headerArt` ile belirt. Seans Zili’nde ortak takvimi, sayfa geçişinde tek `InkLoader` kullan.

- Ana sayfadaki tek eksen `components/today/hero-timeline.ts`. Taralı kısım işlem yapılmayan zamanı, renkli bantlar gerçek seansları gösterir. Uzun bekleme sıkıştırılabilir. Aynı günün işlem saatleri ortak ölçektedir.
- Mini grafiğin ekseni ve dolgusunu `components/ui/Sparkline.tsx` kurar. Metindeki çubuklarla günün grafiği `components/article/bar-scale.ts` içindeki sıfırı paylaşır. Karşılaştırma için aynı seans ve aynı birim gerekir. Kaybolan veri sıfır getirisi olan bir gözlem sayılmaz.
- `components/portfolio/allocation.ts` halka paylarını ve merkez sayısını aynı fiyatlı pozisyon kümesinden üretir. Aynı sembolün alımları birleşir. Halkanın seçimi klavyeden ve lejanttan yönetilir.
- Renklerin kaynağı `app/globals.css`. CSS okuyamayan çıktılarla iki temanın yan yana önizlemesi `lib/theme-palette.ts` içindeki aynı paleti kullanır. `tests/theme-contrast.test.ts` eşleşmeyi, metin ile yön renklerinin kontrastını ve hızlı tema seçimini sınar. Sunucuda dil ve tarayıcı çubuğu rengini de sınamak için görsel turda `--temalar` kullan.
- Çizim yardımcıları `.claude/rules/hareket.md` kataloğundadır. Ortak çizim kapısı `components/motion/DrawGate.tsx` akışla eklenen öğeleri de izler.
- Tarayıcı kullanılamayan ortamda `.claude/skills/gorsel-tur/SKILL.md` içindeki sunucu taraması sayfa bazında çalışır. Oturumlu ekranlar için yalnız yerel sahte sağlayıcı kullanılır. Bu yöntemle ölçülemeyen taşma, odak akışı ve gerçek hareket ayrı raporlanır.
- Marka işareti ve açılış çizimlerinin kaynakları, üretim istemleri ve küçük ikonların yeniden üretim adımları `docs/gorsel-kaynaklar.md` içinde. Ekrana sabit piyasa sayısı taşıyan görsel koyma. `components/ink/InkSplash.tsx` oturumun ilk açılışında yalnız başlığın zilini etkinleştirir. Sayfa ve kartların üstüne ikinci bir yükleme katmanı ekleme.
