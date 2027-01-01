---
name: gorsel-tur
description: Bir ya da birkaç ekranı tasarımcı gözüyle baştan sona elden geçirir — canlı siteyi dilimli ekran görüntüsüyle okur, ekran başına bulgu listesi çıkarır, ekranları paralel `ekran-tasarimcisi` ajanlarına dağıtır, birleşik hâli yeniden ölçer. Kullanıcı "görsel kaliteyi artır", "ekranı iyileştir", "tasarımı elden geçir", "karışık duruyor", "Apple/Google gibi olsun", "premium hissettirmiyor" dediğinde ve büyük bir görsel işe başlamadan önce kullan.
---

# Görsel Tur

Çıta ve görsel dil: `.claude/rules/arayuz.md` → Görsel Dil; hareket:
`.claude/rules/hareket.md`. Tek ekranlık küçük düzeltme tur değildir:
doğrudan `olcum`.

## Tarayıcısız Sunucu Taraması

Tarayıcı açılması yasaksa ekranı açan adımları atla. Alan kurallarını,
bileşen yorumlarındaki ölçümleri ve testleri kullan. Üretim derlemesinden
sonra yerelde iki ayrı kabukta aşağıdaki komutları çalıştır. İlk kabuktaki
sahte sağlayıcı dış istekleri engeller. Portu kendi başlattığın sunucuya
ayır. İkinci komut yerel örnek üyeyle giriş yapar.

```bash
MOCK_NOW=2026-11-13T18:00:00Z MOCK_ADMIN=1 AUTH_TRUST_HOST=true AUTH_SECRET=mock \
RESEND_API_KEY=mock EMAIL_FROM=mock@example.com ANTHROPIC_API_KEY=mock \
DATABASE_URL="postgres://u:p@ep-x.mockdb.test/db" FINNHUB_API_KEY=mock \
ALPACA_API_KEY_ID=mock ALPACA_API_SECRET_KEY=mock \
NODE_OPTIONS="--require $PWD/.claude/skills/olcum/sahte-saglayici.cjs" \
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 -p 3110
```

```bash
node .claude/skills/gorsel-tur/sayfalar.mjs 3110 --uc --temalar
```

`.claude/skills/gorsel-tur/sayfalar.mjs` her `page.tsx` dosyasını bulur.
Okur ekranlarında iki dili, yönetim ve gömülü araçlarda varsayılan dili
sınar. `--uc` eksik veri, kısa işlem geçmişi, boş hesap ve farklı içerik
örneklerini ekler. Yeni dinamik rotada örnek tanımsızsa tarama durur.
Beklenmeyen HTTP durumu, eksik ana başlık, geçersiz sayı ve sunucu akış
hatasında sonuç başarısızdır. İskeletler de sayıldığı için başlık sayısı
tek başına görünür tekrar kanıtı sayılmaz. Tarama bitince sunucuyu kapat.

`--temalar` her örneği iki kez gönderir. Yanıttaki dil, kök tema ve tek
`theme-color` etiketinin değeri, o temanın `app/globals.css` içindeki
zeminiyle eşleşmeli. Gömülü araçlarda özellikle ters tema çerezi gönderir,
önceliğin adresteki tema seçimine ait olduğunu sınar. `TEMA` gördüğünde
satırdaki gerçek etiketleri incele. `STİL` sayfanın iki palete ait zemin
renklerini içeren derlenmiş CSS dosyasına bağlanamadığını gösterir.
Tarayıcıda etkileşim, yerleşim ve hareketin denetimi ayrı kalır.

Seans sınırları için `tests/trading-phase.test.ts` ve
`tests/overnight-session.test.ts` içindeki örnekleri kullan. Sonra
diğer yerel Next sunucuları kapalıyken aşağıdaki turu çalıştır.
Python 3.9+ ve saat dilimi verisi gerekir.

```bash
python3 .claude/skills/gorsel-tur/seanslar.py
```

`.claude/skills/gorsel-tur/seanslar.py` her örnek için sahte saatte yerel
sunucu açıp kapatır. Ana sayfa ile saatler ekranının Türkçe ve İngilizce
çıktısında geçiş anını ve duvar saatlerini, gömülü sayaçta zil tarihini
denetler. Saati değiştirince sahte sağlayıcı yerel Next önbelleğini
yeniler. Tüm sayfa taramasıyla aynı anda çalıştırma. Sonuçta hangi
davranışın sunucu yanıtından, hangisinin önceki ölçümlerden geldiğini ve
ekranda açık kalan noktaları bildir.

## 1. Önce Bak (kod okumadan)

Bulut oturumunda yerel sayfalar veri basmaz; ekranın gerçek hâli canlı
sitededir. Dilimli çek ve dilimleri TEK TEK oku (Read):

```bash
NODE_PATH=$(npm root -g) node .claude/skills/gorsel-tur/cek.mjs \
  https://aciliszili.com <scratchpad>/once ana=/ piyasalar=/piyasalar hisse=/hisse/NVDA
```

Telefon önce ve BÜTÜN: `PAFTA=1 GENISLIKLER=390x844 TEMALAR=light` dörder
dilimi tek görselde yan yana verir. Sahibi siteyi iPhone'da görüyor; ritim,
tekrar ve başlık boyu farkı ancak sayfa bütün görününce seçilir.

Sonra ortak dili say (taşma değil çeşitlilik ölçer; ~10 saniye):

```bash
NODE_PATH=$(npm root -g) node .claude/skills/gorsel-tur/dil.mjs \
  https://aciliszili.com ana=/ piyasalar=/piyasalar hisse=/hisse/MSTR
```

Betik yalnız okur; 1440 ve 390, iki tema, 1800 piksellik dilimler
(`GENISLIKLER`, `TEMALAR`, `DILIM` ortam değişkenleri). Günün saati sonucu
değiştirir: açılış öncesi, seans içi ve kapalı piyasa ayrı boş durumlardır;
hangisinde baktığını bulgu listesine yaz.

## 2. Bulgu Listesi (ekran başına)

Tasarımcı sırasıyla oku ve her bulguyu KONUM + ÖLÇÜYLE yaz ("sağ kartın
altında ~150 piksel boşluk"), sıfat değil:

1. **Ölü boşluk:** yan yana kartlardan kısa kalanın altı, sabit
   `min-height` taşıyan iskelet, yarım genişlik kullanan liste.
2. **Kırık görünen boş durum:** az veriyle çizilen grafik, logosuz karo,
   yüklenemeyen görselin gri kutusu, "–" dolu sütun.
3. **Yanlış büyüklük:** en büyük puntoda anlamsız değer ("0,00 $"),
   başlıktan büyük künye, bölümler arasında tutarsız başlık ölçeği.
4. **Hiza:** yan yana ölçüler aynı hatta mı, hap/sayı/etiket üçlüleri,
   çakışan etiketler.
5. **Yoğunluk ve ritim:** seyrek tablo (sütunlar arası boşluk, satır
   yüksekliği), panel araları, kolon dipleri.
6. **Renk:** anlam taşımayan dolgu (uyarı gibi okunan satır), mavi/yeşil
   kuralı.
7. **Tekrar:** aynı görselin sekiz kez basılması gibi bilgi taşımayan öğe.
8. **Metin ↔ görsel çelişkisi:** açıklamanın söylediğini çizim göstermiyor.
9. **Hareket:** veri çizimi görünüme girince çiziliyor mu, hover/basış
   tutarlı mı, ilk ekran gecikiyor mu.
10. **390:** dokunma hedefi, alt çubukla çakışma, kaydırma işareti.

Bulgu, sahibinin yerleşik bir kararıyla çelişiyorsa (kod içi karar yorumu,
kural dosyası) listeye "karar: dokunma" diye yaz. Tek istisna sahibinin
DAHA YENİ sözü: karmaşayı doğuran eski karar o sözle çelişiyorsa değişir,
yorum tarih ve gerekçeyle güncellenir, rapor "eski karar değişti" der.

**Tasarımcı eleştirisi** (sahibinin isteği, 1 Ocak 2027: "gerçek bir designer
gibi düşün, Apple Google nasıl yapardı"). Sayfanın tamamına bakıp sırayla sor:

1. **Çıkar:** bu kart silinse okur neyi kaybeder? Aynı sayı sayfada ikinci
   kez mi geçiyor (endeksler ana sayfada üç kez basılıyordu)? Çıkarmak ve
   katlamak, yeniden biçimlemekten önce gelir.
2. **Birleştir:** aynı işi gören iki biçim var mı? `dil.mjs` sayar: bölüm
   başlığı tek boy, açma anahtarı tek biçim, `kutu` ve `çerçeve` 0, `ok` 0,
   kart başına hap çeşidi 1, `paragraf` 0. Fazlası birleşir ya da
   gerekçesi rapora yazılır.
3. **Kıs:** telefonda sayfa boyu bir kalite ölçüsüdür. Ekrana BÜTÇE koy
   (`BUTCE=8000`); ana sayfa 12.000 pikselken hiçbir kart tek başına kusurlu
   değildi, toplamı yorucuydu.
4. **Vurgula:** ekranda tek kahraman var mı, rengi var mı? Nötrleştirme
   kahramanı da renksiz bıraktı (geri sayım; "biraz renk eksik gibi"): marka
   mavisi kahramanda ve birincil eylemde kalır, gerisi sakindir.
5. **Canlandır:** ana çizim ekrana girince çiziliyor mu (`hareket.md`)?

Düzeltmeden sonra aynı pafta ve aynı sayım yeniden; en çok üç tur.

**Bir bakış sınavı** (sahibinin isteği, 29 Aralık 2026: "her satır her detay
her kart section çok görsel olmalı"). Her kart ve satır için beş soru; biri
"hayır"sa bulgudur (ölçüler `.claude/rules/arayuz.md` → Öne Çıkan Sayı ve Ölçek):

1. Kartın cevabı hangi sayı, ve kartın en büyük puntosu o mu?
2. Kartta ya da satırda boş kalan bölge var mı (boş hücre, ortası boş satır,
   uzayan kartta uzamayan çizim)? Yüzde ya da buton, yanında yer varken alt
   satıra inmiş mi?
3. Sayının yanında onu anlatan çizim var mı, veri varsa neden yok?
4. Renk, işaret ve çizgi aynı yönü mü söylüyor?
5. İki temada iç yüzey panelden, mavi gövde metninden ayrışıyor mu?

## 3. Dağıt

`ajan-dagitimi` skill'i; ekran başına bir `ekran-tasarimcisi` ajanı
(`.claude/agents/ekran-tasarimcisi.md` — ortak kurallar tanımında, brifte
yinelenmez). Brifte yalnız: ekran, kapsam dizinleri, dokunmayacağı
dizinler, port, "önce" görüntülerinin yolu ve bulgu listesi ("asgari
liste, tavan değil").

**Önce ortak dil, sonra ekran.** Başlık boyu, bağlantı, açma anahtarı gibi
her ekranda geçen kusuru dağıtmadan önce ana oturum ortak dosyada düzeltir;
yoksa dört ajan aynı kusura dört çözüm bulur. Ajanlar tek ağaçta da
çalışabilir (tek sahte sunucu, ayrık dosya listeleri); brife "worktree ve
build adımı yok" yaz.

Ortak dosyalar (`app/globals.css`, `components/ui/primitives.tsx`,
`components/motion/`, `components/layout/`, `lib/motion.ts`) tur boyunca
ANA OTURUMUNDUR: ajan yama önerir, uygulamaz. Aynı ihtiyaç iki ajandan
gelirse ortak bileşene sen terfi ettirirsin (birleştirmeden sonra).

## 4. Birleştir ve Yeniden Bak

1. `ajan-dagitimi` § 3 ile yamaları al; "Ana Oturuma" notlarını uygula.
2. Ajanların bıraktığı tutarsızlığı ara: aynı işi gören iki yeni bileşen
   ya da iki `@keyframes`, farklı süre/gecikme, farklı boş durum dili.
   Tekilleştir (`.claude/rules/hareket.md` kataloğuna işle).
3. `gorsel-denetci` ajanı EKRANLAR ARASI farkı ölçer (kod değiştirmez):
   aynı role farklı ölçü (başlık, yarıçap, hap, şerit), hover dili,
   hareket envanteri (kopya keyframes, süre dağılımı, ekran dışında
   oynayıp biten çizim). Bulguları ekran ekran sahibine dağıt, ortak
   dosyadakini kendin düzelt; kırmızı bulgu kalmayana dek sürdür. Bu
   denetimi ekran ajanları ÇALIŞIRKEN başlat (canlıya bakar, çakışmaz);
   ilk turda sona bırakıldı ve ikinci bir tur gerekti.
4. `rm -rf .next && npm run build && npm run check`, sonra `yayin`.
5. Yayından sonra canlıyı § 1 ile YENİDEN çek, "önce" ile karşılaştır;
   kullanıcıya ekran başına ne değiştiğini ve neye dokunulmadığını yaz.

## 5. Ders

- **Görüntü yanıltır:** boş logo tembel yüklemedir, kök `scroll-behavior:
  smooth` hızlı kaydırmayı yarıda keser (`behavior: "instant"`). Bulguya
  yazmadan önce yakın çekimle doğrula.
- **Aynı aile tek ajana:** iki ajan aynı kusuru zıt dille çözdü; aynı bileşen
  iki ekrandaysa brifte ortak dili ver. Birleştirmede § 4.2 atlanmaz.
- **Uç dağılımlar brifte:** tekrarlı yapı (gün × pencere, kart ızgarası) boş,
  tek hücreye yığılmış ve zirve hâliyle önizlenir; sahibinin iki itirazı
  ("slop gibi", "boş günler kötü") sabit ızgaradan geldi.
- **Telefon sona kalmaz:** altı tur masaüstünde eleştirildi, 28 rotada 116
  küçük metin ve 404 küçük hedef birikti. Brife 390 ve 360'ı SAYIMLA yaz.
- **Brif yazan kararı okur:** ortak brife "başlıklar düz mürekkep" yazıldı,
  oysa degrade sahibinin kararıydı (24 Eylül, 1 Ocak'ta da korundu); hepsi
  geri alındı. Kimlik yönü yazmadan önce `grep -n "sahibinin" app/globals.css`.
- **Sahte veri ortak dosyada:** ajan kendi yamalı kopyasıyla ölçünce birleşik
  hâl 500 döndü. Ek `sahte-saglayici.cjs` yaması olarak verilir.
- **Kimlik yönü belirsizse önce maket:** iki tur HTML maket, koddan ucuz;
  makete gerçek degrade jetonlarını ve `public/logos/` yolunu ver.
- **Birleşince incele:** ekran ajanı kendi ekranını ölçer; ekranlar arası ve
  veri tutarsızlığını (aynı çeyreğe iki EPS sürprizi, üç birincil buton)
  yalnız birleşik hâle bakan inceleme ve canlı denetim buldu.
- **CSS'i `build` ayrıştırır:** `check` bozuk modül CSS'inde geçer. Worktree
  `origin/main`den açılır; brifte SHA yerine `git diff --quiet origin/main`.
