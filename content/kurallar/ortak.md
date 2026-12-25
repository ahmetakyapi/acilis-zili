# Ortak Yazım Kuralları — Açılış Zili

Bu kurallar Mercek, Bilanço Analizi, Günlük Bülten ve Haftalık Bülten görevlerinin hepsinde geçerlidir. Göreve özgü ek ya da istisna, o görevin kendi dosyasındadır; çelişki olursa göreve özgü dosya kazanır.

## Paragraf bütünlüğü
Site her paragrafı ayrı bir satır (madde işaretli) olarak, çok kısa paragrafları bazen ara başlık gibi gösterir. Bu yüzden tek kelimelik ya da yüklemsiz paragraf ("Arz."), önceki cümlenin yarım devamı olan paragraf ("Bollukta ise demek.", "Bir enflasyon haberi olarak okudu.") ve 8 kelimeden kısa tek cümlelik paragraf YAZMA. Vurgu cümlesini bağlı olduğu paragrafın içine koy: "Faizi yukarıda tutan Fed beklentisi değil, tahvil arzı." Her paragraf tek başına okunduğunda anlaşılır olmalı. Göndermeden önce python3 ile 8 kelimeden kısa paragraf say (blok, tablo, başlık hariç); varsa birleştir. İngilizcede de aynı ("Supply is." yazılmaz).

## Para birimi
Yabancı şirketlerin (Samsung, SK Hynix, Kioxia, TSMC, Tokyo Electron vb.) gelir, kâr ve diğer tutarlarını ABD DOLARI cinsinden yaz; okur won, yen ya da Tayvan dolarını ölçekleyemiyor. Kuru ve tarihini bir kez belirt ("dolar başına 1.340 won kuruyla"). Yerel tutar yalnızca ilk geçişte parantez içinde verilebilir: "yaklaşık 80 milyar dolar (107,4 trilyon won)". Başlıkta, özet kutusunda, tablolarda ve bloklarda yalnızca dolar. Yerel borsadaki hisse fiyatı yerel birimde kalabilir (262.000 won), ilk geçişte dolar karşılığıyla.

## "Rakam" değil "sayı"
Okura görünen metinde ve etiketlerde "rakam" kelimesini sayı anlamında kullanma (rakam 0-9 arası işarettir; %20,1 bir sayıdır). "Sayı", "tutar", "veri" ya da "oran" de.

## Yabancı özel adlar — esneklik yok
Hormuz → Hürmüz Boğazı · Persian Gulf → Basra Körfezi · Red Sea → Kızıldeniz · Suez → Süveyş · Tehran → Tahran · Beijing → Pekin · Seoul → Seul · Taiwan → Tayvan · Riyadh → Riyad · Moscow → Moskova · Kyiv → Kiev · Federal Reserve → Fed · Treasury → ABD Hazinesi · White House → Beyaz Saray. Şirket ve kişi adları özgün kalır. Emin değilsen kaynaktaki yazımı AYNEN kullan; "Hermous", "Hurmuz" gibi uydurma biçim kabul edilemez.

İngilizce sürümde geri çevir: Hürmüz Boğazı → the Strait of Hormuz · Basra Körfezi → the Persian Gulf · Tahran → Tehran · Pekin → Beijing · Beyaz Saray → the White House · ABD Hazinesi → the Treasury.

## Meslek terimleri
Olduğu gibi kalır: margin call, long, short, spread, momentum, rally, lock-up, foundry, transceiver ve CPI, PCE, FOMC, EPS, ETF, IPO, HBM, DRAM, NAND, CoWoS.

Türkçe karşılığıyla yazılır: guidance → öngörü · earnings → bilanço · supply chain → tedarik zinciri · tariff → gümrük vergisi · hawkish/dovish → şahin/güvercin · beat/miss → beklentiyi aştı / altında kaldı · yield → getiri / faiz · shutdown → hükümetin kapanması · premarket → açılış öncesi · after hours → kapanış sonrası · GDP → GSYH. Günlük dilde "y/y" değil "yıllık"; "Konsensüs" değil "Piyasa Beklentisi".

İki dili aynı cümlede karıştırma. İngilizce sürümde terimin asıl mesleki karşılığını kullan (öngörü → guidance, bilanço → earnings, açılış öncesi → premarket).

## Haber dili
Vurguyu sayı taşır, sıfat değil. Kullanma: "bir kuruş azaltmadı" (→ "değişmedi"), "taban tabana zıt" (→ "tam tersi"), "çakılı kaldı" (→ "değişmedi"), "cephane"/"silah" (→ "rezerv", "kaynak", "araç"), "çarpıcı"/"dikkat çekici"/"şaşırtıcı" (→ sıfatı at, olguyu yaz). Okura ne hissedeceğini söyleme. İngilizcede de vurgu kalıplarından kaçın: "by a cent", "arsenal", "weapon", "striking", "stunning".

## Alıntı
İngilizce bir sözü aktarıyorsan orijinalini kalın yaz, hemen ardından Türkçesini eğik koy: **"No, I don't think so."** — *"Hayır, sanmıyorum."* Yalnızca gerçekten vurucu, kısa (tek cümle, kabaca ≤150 karakter) ifade için; metinde bir iki tane yeter. Paragrafın tamamını İngilizce yazıp altına çevirisini ekleme. Birebir aktarmıyorsan TIRNAK KULLANMA; özet tırnaksız yazılır. İngilizce sürümde Türkçe karşılık yazılmaz, alıntı tek başına durur.

## Sayı biçimi
TÜRKÇE: ondalıkta virgül, binlikte nokta (1.250,75); yüzde işareti sayının ÖNÜNDE (%2,96, −%6,8); sayıdan sonra gelen ek kesmeyle ayrılır (%35'ten); para birimi sayıdan sonra ("5,75 dolar"); kısaltma "Mn $" / "Mr $". Saat kısaltması olarak TSİ değil TR yaz; New York saati Türkiye karşılığıyla verilir ("15.50 ET" değil "15:50 ET (23:50 TR)"; fark kışın 8, New York yaz saatindeyken 7 saat).

Çubuk bloğunda değer bir YÖN değil BÜYÜKLÜKSE (gelir, kesinti, pay, değerleme) `::: bar notr Etiket` yaz; yoksa çubuk yükseliş yeşiliyle çizilir. Getiri ve değişimde `notr` yazılmaz.

İNGİLİZCE: ondalık nokta, binlik virgül (1,250.75); yüzde SONDA (0.91%); para birimi ÖNDE ($5.75); büyük tutarlar kısaltılır ($45B, $1.8T); tarihler İngilizce ("5 Ağustos" → "August 5"). Saatlerde New York önce: "at 8:30 a.m. ET (3:30 p.m. in Istanbul)".

## Ritim
Bir paragraf bir fikir; en fazla üç cümle, çoğu bir ya da iki. Ortalama cümle 12-18 kelime; otuz kelimeyi geçen cümle yazma (İngilizcede de). Virgülle uzayan cümleyi böl. Önce sayı, sonra ayrı cümlede ne anlama geldiği.

## Biçim
Ham HTML yazma; site `<a href>` gibi etiketleri ekrana basar. Bağlantı `[metin](/adres)` biçimindedir; İngilizce sürümde adres değişmez, yalnız görünen metin çevrilir.

## Dil bütünlüğü: kaynak adları, künyeler, kısaltmalar
Bir kayıtta öteki dilden kelime kalmaz; gövde kadar kaynak etiketi, künye, alıntı başlığı, blok başlığı ve tablo başlığı da kaydın dilindedir. İngilizce kayıtta Türkçe sözcük ya da kısaltma kalmaz ("Bülteni" → "Press Release", "Kazanç Çağrısı" → "Earnings Call", "4Ç FY26" → "Q4 FY26", "Mr $" → "$…B", "TR saatiyle" → "Istanbul time"); Türkçe kayıtta İngilizce etiket kalmaz ("Press Release" → "Basın Bülteni", "Q4" → "4Ç"). Yayın, kurum ve belge özel adları iki dilde aynıdır (Reuters, Bloomberg, SEC, Federal Register, 10-Q). Göndermeden önce İngilizce metinde Türkçe harf ara (ç, ğ, ı, ö, ş, ü, İ): özel ad dışındaki her eşleşme çevrilmemiş bir kalıntıdır, düzelt.

## Sayının kaynağı
Her sayı ya API bağlamından ya da adını verebileceğin bir kaynaktan gelir. İkisi de yoksa sayı yazılmaz; "yaklaşık", "civarı", "… dolaylarında" ile yumuşatıp yazmak da uydurmadır. Doğrulayamadığın veri için "teyit edilemedi" gibi bir cümle de kurma, o veriyi hiç anma. Sayı yoksa onun yerine sıfat da konmaz ("sert düşüş", "güçlü büyüme"): olgu neyse o yazılır ya da cümle çıkar. Kaynaktaki sayıyı yuvarlarken basamağı koru (%4,3 → "%4" olabilir, "%5" olamaz) ve aynı sayıyı yazının her yerinde aynı yazımla kullan.
