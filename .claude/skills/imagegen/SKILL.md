---
name: imagegen
description: Açılış Zili’nde yeni bir ekran açılırken veya bölüm görselleri, menü, paylaşım kartları ve README yenilenirken kullan. Bölüme özgü şeffaf üç boyutlu minyatürü üretir, boyutlandırır ve iki dilde doğrular.
---

# Bölüm Görseli

1. `components/brand/section-art.ts` içindeki dil öneksiz yolları ve `docs/gorsel-kaynaklar.md` içindeki ilgili üretim metnini incele. Benzer konuları ayır. Teknik Analiz için mumlar ve pergel, Hisse Seçimi için pusula, Temalar için çip, yaprak ve bulut, Bilançolar için rapor ve paralar kullan. Mevcut bölümün alt sayfasında aynı motifi koru. Şirket logosunu veya kişisel profil simgesini değiştirme.
2. Yeni bir bölüm için tek bakışta okunabilen farklı bir nesne seç. Kaynaklardaki ortak metni bölümün nesne tarifiyle birleştir. Yerleşik ImageGen ile her nesneyi ayrı, gerçek saydamlıkla (`transparent_background: true`) ve yatay 4:3 kadrajda üret. Kobalt mine, fildişi porselen, pirinç ayrıntılar ve sol üstten yumuşak ışık kullan. Yazı, sayı, logo, zemin veya dış gölge ekleme.
3. Ürünü açık ve koyu zeminde incele. Kesik kenar, sahte dama deseni veya küçük boyda belirsiz siluet varsa yeniden üret. Depo kökünde `node .claude/skills/imagegen/webp.mjs kaynak.png bolum-adi` çalıştır. Betik 480 × 360, 64 KiB altı, saydam WebP yazar. Mevcut dosyayı korur. Yenilemede önce farklı adla üret, kontrol ettikten sonra değiştir.
4. Dosya ve üretim metnini kaynaklara kaydet. Yol eşlemesini `SECTION_ART` içine ekle. Başlığa `section` ver veya özel kapakta `SectionArt` kullan. Dekoratif görselin alternatif metni boş kalır. Menü, paylaşım paneli ve sosyal kart aynı kaynaktan gelir. Kapağı yenilemek için `npx tsx .claude/skills/imagegen/readme.ts` çalıştır.
5. `npx tsx --test tests/brand-assets.test.ts tests/og-image.test.ts` çalıştır. Derleme sonrası `olcum` ile iki dil ve iki temada 320, 360, 390 ve 1440 pikselde ölç. Başlıkta her kelimenin Range.getClientRects() sonucu tek satırda kalmalı. Butonlarla çakışma, üç nokta ve yatay taşma olmamalı. Paylaş panelini aç, HTML'deki og:image ile twitter:image adreslerinin doğru dilde, 1200 × 630 PNG döndürdüğünü sınayıp çıktıyı incele.
