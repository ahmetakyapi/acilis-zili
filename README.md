<div align="center">

<a href="https://aciliszili.com"><img src="docs/acilis-zili.png" alt="Açılış Zili · Zil Çalmadan Önce Bugünü Gör" width="100%"></a>

# Açılış Zili · Opening Bell

**ABD borsaları için Türkçe günlük takip platformu. Zil çalmadan önce bugünü gör.**

[**aciliszili.com**](https://aciliszili.com) · [English](https://aciliszili.com/en) · [Rehber](https://aciliszili.com/rehber) · [Mercek](https://aciliszili.com/mercek)

![Next.js 16](https://img.shields.io/badge/Next.js-16-0b0f19?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19.2-0d74c4?logo=react&logoColor=white)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-0d74c4?logo=typescript&logoColor=white)
![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-0d74c4?logo=tailwindcss&logoColor=white)
![PostgreSQL + Drizzle](https://img.shields.io/badge/PostgreSQL_%2B_Drizzle-ORM-0d74c4?logo=postgresql&logoColor=white)
![Reklamsız](https://img.shields.io/badge/reklams%C4%B1z-%C3%BCcretsiz-a4720f)

</div>

---

Açılış Zili'nin tek derdi, ABD borsasını Türkiye'den **doğru takip
edebilmek**. Doğru takip dört şey demek: **doğru saatte** (İstanbul saatiyle,
yaz saati kaymalarıyla birlikte), **doğru günde** (ekrandaki her sayı hangi
seansı anlattığını bilir), **doğru sırayla** (bir işlem gününün ritmi, bilanço
ve veri takviminin akışı) ve **eksiksiz bağlamla** (fiyatın yanında takvim,
bilanço, makro veri, haber ve kendi takip listen).

Bunun için bir araya gelen parçalar: ekonomik takvim, bilanço tarihleri,
gecikmeli ama damgalı fiyat, grafikler, makro göstergeler, haber akışı ve
kişisel takip listeleri. Hepsi **Türkiye saatiyle** ve tek ekranda. Üstüne her
gün yazılan bir bülten, olayların arkasındaki mekanizmayı anlatan uzun
yazılar, bilanço analizleri ve günde üç kez yenilenen teknik analizler.

İki dil (TR/EN), açık ve koyu tema, telefondan geniş ekrana tam uyum.
Ücretsiz, reklamsız, açık kaynak.

<!-- Sayılar 2 Ocak 2027'de kaynaktan sayıldı; yeniden saymanın komutları
     docs/ROUTEMAP.md → "Canlıda ne var". Sahne sayısı: lib/ink/scenes.ts → INK_SCENES. -->
<table>
<tr>
<td align="center"><b>91</b><br><sub>sayfa rotası</sub></td>
<td align="center"><b>63</b><br><sub>API ucu</sub></td>
<td align="center"><b>61</b><br><sub>veritabanı tablosu</sub></td>
<td align="center"><b>14</b><br><sub>veri sağlayıcısı</sub></td>
<td align="center"><b>6</b><br><sub>içerik rutini</sub></td>
<td align="center"><b>20</b><br><sub>mürekkep sahnesi</sub></td>
<td align="center"><b>2</b><br><sub>dil, her sayfada</sub></td>
</tr>
</table>

## İçindekiler

- [Ne Yapar](#ne-yapar)
- [Bir İşlem Günü: Siteyi Nasıl Kullanırsın](#bir-i̇şlem-günü-siteyi-nasıl-kullanırsın)
- [Doğru Takip Ne Demek](#doğru-takip-ne-demek)
- [Mimari](#mimari)
- [Teknoloji](#teknoloji)
- [Hareket ve Mürekkep](#hareket-ve-mürekkep)
- [Veri Modeli](#veri-modeli)
- [Sağlayıcılar](#sağlayıcılar)
- [İçerik Üretimi](#i̇çerik-üretimi)
- [Görsel Dil](#görsel-dil)
- [Erişilebilirlik](#erişilebilirlik)
- [Performans](#performans)
- [Gizlilik](#gizlilik)
- [Ekranlar](#ekranlar)
- [Geliştirme](#geliştirme)
- [Deploy](#deploy)
- [Dizin Yapısı](#dizin-yapısı)
- [Bilinen Sınırlar](#bilinen-sınırlar)

---

## Ne Yapar

Sekiz konu başlığı var ve her biri ayrı bir soruya cevap veriyor.

| | Soru | Nerede |
|---|---|---|
| <img src="public/art/acilis-zili-wall-street.webp" alt="" width="84"> | **Piyasa bugün nerede?** Endeksler (S&P 500, Nasdaq 100, Dow, Russell 2000), açılışa geri sayım ve seans şeridi, günün en çok yükselen ve düşenleri, piyasa genişliği ve bileşenlerin ısı haritası, tahvil faizleri ve getiri eğrisi, VIX, dünya piyasaları. Bileşenleri ekranda açık duran bir Piyasa Nabzı, on bir SPDR fonuyla sektör performansı, emtia ve kripto fonları. | `/` · `/piyasalar` |
| <img src="public/art/sirketler.webp" alt="" width="84"> | **Bu şirket nasıl gidiyor?** Gün içinden beş yıla grafik (alan ya da mum; USD, TL ya da Reel TL), profil, değerleme ve risk ölçüleri, sektör yüzdelikli skor kartı, 52 hafta bandı, analist dağılımı ve aydan aya değişimi, içeriden işlemler, bilanço öncesi beklenen hareket, temettü, haberler, geçmiş bilanço sürprizleri. 1.000'i aşkın şirket sektör şeridiyle ve sıralanabilir bir dizinde; iki ile dört hisse **aynı ölçekte** yan yana, yirmi hazır çift ve on tematik liste. | `/sirketler` · `/hisse/NVDA` · `/karsilastir` · `/temalar` |
| <img src="public/art/bilancolar.webp" alt="" width="84"> | **Kim ne zaman bilanço açıklıyor?** Açılış öncesi mi kapanış sonrası mı, analist EPS ve gelir beklentisi ne, gerçekleşen ne çıktı. Takvim `.ics` olarak kendi takvimine eklenebiliyor, haftası paylaşılabilir bir görsel olarak iniyor. Açıklanan çeyrekler için skorlu uzun analizler, başında "30 Saniyede" özeti, segment ve KPI verisi. | `/bilancolar` · `/bilancolar/hafta` |
| <img src="public/art/teknik-analiz.webp" alt="" width="84"> | **Teknik olarak nereden alınır, nerede vazgeçilir?** Takip listesindeki hisselerin (`lib/technical.ts` → `TECHNICAL_SYMBOLS`) her işlem günü üç kez yenilenen analizi: görüş (Al/Tut/Sat), alım bölgesi, hedefler, stop, destek ve direnç, senaryolar. Listede olmayan hisselerde yorumsuz bir teknik fotoğraf. | `/teknik-analiz` |
| <img src="public/art/yatirimcilar.webp" alt="" width="84"> | **Ünlü yatırımcılar ne alıp satıyor?** Buffett, Burry, Ackman, Cathie Wood, Dalio ve on bir ismin SEC 13F bildirimlerinden portföyü, bu çeyrek yeni aldıkları, artırdıkları, azalttıkları ve tamamen sattıkları (adet farkıyla, bölünme ayıklanarak); Nancy Pelosi'nin Kongre işlem bildirimleri tutar aralığıyla. Hisse sayfasında "bu hisseyi kim tutuyor". | `/yatirimcilar` |
| <img src="public/art/makro.webp" alt="" width="84"> | **Ekonomi ne diyor?** CPI, FOMC, istihdam, PCE; takvimde saatleriyle, beklenti ve gerçekleşenle. On bir FRED serisi, sonraki FOMC kararı, halka arz ve temettü takvimi. | `/makro` · `/takvim` |
| <img src="public/art/haberler.webp" alt="" width="84"> | **Bugün ne konuşuluyor, neden?** Siteden çıkmadan okunan haber akışı, her gün yazılan bülten, olayın **mekanizmasını** anlatan Mercek yazıları, her işlem günü tek grafikle anlatan Günün Grafiği, borsayı sıfırdan öğreten sıralı bir rehber ve yüz elli terimlik bir sözlük. | `/haberler` · `/bulten` · `/mercek` · `/gunun-grafigi` · `/rehber` · `/sozluk` |
| <img src="public/art/vergi.webp" alt="" width="84"> | **Türkiye'den yatırım yapınca lirada ne kaldı?** TCMB kuruyla TL ve (EVDS anahtarı varsa) enflasyondan arındırılmış Reel TL getirisi; yurt dışı hisse vergisi hesaplayıcısı (satış kazancı, Yİ-ÜFE endekslemesi, temettü ve stopaj mahsubu) ve TL maliyetli portföy. | `/vergi` · `/portfoy` |

Bir de kişisel taraf var: çoklu takip listeleri, renkli etiketler, ana sayfada
kendi listenin özeti, yalnızca senin izlediklerinin bilanço takvimi,
alış günü kuruyla TL kâr/zarar tutan bir portföy, hesabındaki her şeyi tek
dosyada indiren "Verilerimi İndir" ve hesabını gösteren, sitenin kendi
çizdiği on altı profil ikonundan biri ve yedi renkten biri. İstersen bir de
herkese açık profilin var (`/uye/kullanıcı-adın`): varsayılan gizli, açarsan
tanıtımın, rozetlerin ve seçtiğin bloklar — takip listelerin ve tutar
içermeyen portföy dağılımın, sitenin kendi hesapladığı "doğrulanmış
getiri"yle — görünür.

---

## Bir İşlem Günü: Siteyi Nasıl Kullanırsın

Site bir işlem gününün ritmine göre kuruldu. Saatler Türkiye saati; ABD'ye
bağlı olanlar ABD yaz saatiyle kayıyor (ilk değer yaz, ikincisi kış:
Kasım başından Mart ortasına) ve ekranda her zaman o günün tarihiyle
hesaplanıyor.

| Saat (TR, yaz · kış) | Ne oluyor | Nereye bakarsın |
|---|---|---|
| **08:30 · 09:30** | Dün açıklanan bilançoların analizleri yayında: skor, görüş, hedef fiyat, güçlü yönler ve riskler. | Bilançolar → Analizler |
| **09:15 · 09:15** | Dünkü seansın Günün Grafiği: tek grafik ve ~100 kelime (rutin kapanıştan hemen sonraya alınınca 23:25 · 00:25). | Günün Grafiği |
| **11:30 · 12:30** | Günün ilk Mercek yazısı: bir olayın arkasındaki mekanizma, metinden çizilen grafik ve rakam bloklarıyla. | Mercek |
| **15:45 · 16:45** | Açılış öncesi teknik analiz: takip listesindeki hisselerin planı güncellendi. | Teknik Analiz |
| **16:00 · 17:00** | Günün bülteni: bugün neye bakmalı, takvimde ne var. | Ana sayfa → Günün Özeti |
| **16:30 · 17:30** | 🔔 **Açılış zili.** Geri sayım sıfırlanır ve zil çalar; endeks kartları, hareket paneli ve gün akışı canlıya geçer. | Ana sayfa |
| **19:30 · 20:30** | Açılış öncesi açıklanan bilançoların ilk analizleri. | Bilançolar → Analizler |
| **19:45 · 20:45** | Seans içi teknik analiz. | Teknik Analiz |
| **21:45 · 22:45** | Kapanışa doğru teknik analiz. | Teknik Analiz |
| **23:00 · 00:00** | Kapanış zili. Kapanış sonrası bilançolar bu pencerede açıklanır. | Bilançolar |
| **23:30 · 00:30** | Günün ikinci Mercek yazısı. | Mercek |

Pazartesi sabahı 09:30'da bir de haftalık bülten yayımlanıyor.

**Birkaç kısayol:**

- **`⌘K` / `Ctrl K`**: her yerden sembol, şirket, teknik analiz ve yazı arama. Ana sayfa arka plandaki sekmede kalırsa sekme başlığı zile kalan süreyi gösterir.
- **Kalp ikonu**: bir hisseyi takip listene ekler; ana sayfada listenin özeti
  ve Bilançolar → Takip Ettiklerim'de yalnızca senin şirketlerin çıkar.
- **Takvime Ekle**: bir bilançoyu `.ics` olarak telefonunun takvimine atar.
- **`/en/...`**: her sayfanın İngilizcesi aynı adreste, önekli.
- **Tema düğmesi**: yeni tema tıkladığın yerden bir mürekkep lekesi gibi yayılır.

---

## Doğru Takip Ne Demek

Ürünün geri kalanı bu dört karardan türüyor. Canlı fiyat bunların yalnızca
bir parçası, hem de en küçüğü; mesele fiyatı görmek değil, piyasayı doğru
zamanda, doğru günde ve eksiksiz izleyebilmek.

### Doğru Saat: Türkiye Saatiyle

Bütün kaynaklar New York saatiyle yayın yapıyor. Bir bilançonun "after the
close" açıklanacağını bilmek yetmiyor; okuyucunun bunu kafasında 23:00'a
çevirmesi gerekiyor ve ABD yaz saati kaydıkça bu dönüşüm yılda iki kez
değişiyor. Bu üründe **birincil saat İstanbul**, New York künyede durur;
İngilizceye geçince sıra tersine döner. Hiçbir yere sabit saat yazılmaz. Tek
kaynak `lib/session-clock.ts`; ET↔UTC dönüşümünün tamamı `lib/market-hours.ts`te.

### Doğru Gün: Takvim Günü Değil, Seans Günü

Cumartesi açılan ekran cumayı anlatır; New York'ta çarşamba gecesi 02:00'de
hâlâ salı seansı konuşulur; tatil olan pazartesi önceki cumayı taşır. Ekranın
hangi işlem gününü anlattığı tek bir alandan okunur (`status.sessionDate`,
`lib/market-hours.ts`) ve her yüzde, her grafik, her hacim o güne ait olduğunu
göstermek zorundadır. Gösteremiyorsa dünün sayısı "seans içi" künyesiyle
basılmaz; kart boş kalır ya da "güncel olmayabilir" der. Kodun tarafı
aşağıda, Üç Katmanlı Veri'de.

### Doğru Sıra: Bir İşlem Gününün Ritmi

Takip bir anlık görüntü değil, gün boyu süren bir akış: sabah önceki günün
bilanço analizleri, öğleden sonra bülten, 16:30'da zil ve canlı ekran,
kapanıştan sonra bilançolar, gece Mercek. Site bu ritme göre kuruldu;
yukarıdaki tablo bir işlem gününün tamamı. Bilanço takvimi `.ics` olarak
telefona iniyor, fiyat alarmı Web Push ile geliyor: takip etmek için sitede
oturmak gerekmiyor.

### Eksiksiz Bağlam: Fiyat Tek Başına Durmaz

Bir hissenin sayfasında fiyatın yanında bilanço tarihi ve beklentisi,
analist dağılımı, haberler, içeriden işlemler ve o hisseyi hangi ünlü
yatırımcının tuttuğu var. Takip listesi kurduğunda ana sayfa yalnızca senin
şirketlerinin bilanço takvimini öne çıkarır. Türkiye'den yatırım yapan biri
için TL maliyet, kur etkisi ve vergi de bağlamın parçası; portföy ve vergi
hesaplayıcısı bu yüzden sitenin içinde.

### Dürüst Ekran: Uydurma Sayı Yok

Doğru takip güvenilir bir ekran ister. Ücretsiz sağlayıcılar dünyayı yarım
gösteriyor ve bu proje eksik veriyi gizlemek yerine **söylemeyi** seçiyor. Veri yoksa kart boş durur. Her kartın
altında `kaynak · saat` damgası vardır. Gecikmeli besleme gecikmeli olduğunu
yazar. Sağlayıcı dakika vermiyorsa saat `~` ile yaklaşık yazılır ve hangi
pencere olduğu adıyla söylenir. Bir metrik dürüstçe gösterilemiyorsa hiç
gösterilmez: Brent kartı bu yüzden kaldırıldı.

Bu ilke animasyona kadar iniyor. Fiyat grafiğinin ucundaki atan nokta
"fiyat hâlâ oynuyor" demek; o yüzden yalnızca seans açıkken ve çizilen gün
seans günüyse atıyor.

---

## Mimari

```mermaid
flowchart LR
  subgraph Kaynaklar
    AL[Alpaca<br/>fiyat · bar]
    FH[Finnhub<br/>profil · haber · bilanço]
    FR[FRED<br/>makro · faiz · VIX]
    TC[TCMB<br/>USD/TRY · arşiv · EVDS]
  end

  subgraph Sunucu["Next.js 16 · kendi sunucusu"]
    PL["Sağlayıcı katmanı<br/>canlı → yedek → son bilinen"]
    RSC["Sunucu bileşenleri<br/>istek başına çizim"]
    API["Korumalı yazma uçları<br/>/api/brief · mercek · analiz · teknik · grafik"]
    CW["lib/content-write.ts<br/>tek doğrulama + tek yazma yolu"]
    CRON["/api/cron/daily<br/>takvim · haber · FRED · profil"]
  end

  DB[(PostgreSQL · VPS<br/>Drizzle ORM)]
  RT["claude.ai rutinleri<br/>bülten · mercek · analiz · teknik · grafik"]
  U((Okuyucu))

  AL & FH & FR & TC --> PL
  PL <--> DB
  PL --> RSC
  RT -- "BRIEF_SECRET" --> API --> CW --> DB
  CRON --> DB
  DB --> RSC --> U
```

### Sunucuda İçerik Üreten Model Çağrısı Yok

Sitenin yazılı içeriğini (bülten, Mercek yazıları, bilanço ve teknik
analizler, Günün Grafiği) claude.ai üzerindeki zamanlanmış rutinler üretir ve korumalı
uçlara **yazar**. Sunucu yalnızca veritabanından okur. Yayın gecikirse ekran
en son yazılanı gösterir ve yenisinin ne zaman geleceğini söyler.

Rutin sayı üretmez, yorum yazar: teknik analizde göstergeleri (ortalamalar,
RSI, MACD, hacim, pivotlar) site kendi fiyat verisinden hesaplar ve rutine
verir; gösterge fotoğrafını yazma ucu kendisi çıkarır.

Sunucunun kendi model çağrıları içerik üretmez, okurun önündeki ekrana not
düşer ve hepsi anahtara bağlı, isteğe bağlıdır: haber başlığı çevirisi (önce
Claude, DeepL yedek), hisse/haber/portföy notları ve Bu Hisseye Sor (ortak
günlük bütçe `lib/claude-budget.ts`; çıktıdaki her sayı girdide geçmek zorunda,
`lib/ai-grounding.ts`) ve yetkili hesabın istediği Claude analizi
(`docs/claude-analysis.md`).

### İçeriğin Tek Yazma Yolu

Doğrulama şeması, sürüm fotoğrafı ve upsert `lib/content-write.ts`te.
Rutinlerin uçları da yönetim panelinin editörleri de oradan geçer. Panelden
yeni kayıt üretilmez, yalnızca var olan düzeltilir; üzerine yazılan hâlin
fotoğrafı `story_revisions`a düşer. Yeni ya da değişen Mercek, bülten ve
Günün Grafiği adresi aynı yoldan IndexNow ile Bing/Yandex'e bildirilir
(`lib/indexnow.ts`; yalnız dizine açık üretimde, yanıt beklenmez).

### Üç Katmanlı Veri

Her sağlayıcı çağrısı sırayla üç kapıdan geçer: **canlı sağlayıcı → yedek
sağlayıcı → veritabanındaki son bilinen değer.** Hiçbir aşamada uydurma değer
üretilmez. Sağlayıcı fonksiyonları `throw` etmez, hatayı değer olarak
döndürür; kart "veri alınamadı" der ve sayfanın geri kalanı çalışmaya devam
eder.

"Doğru gün" kuralının kodu burada: bir yüzde hangi seansı anlattığını
**kanıtlamak** zorunda. Kotasyon ancak
işlem günü `status.sessionDate`e eşitse ve yeterince tazeyse "bugün" sayılır.
Ekran katmanı bayat veriyi künyesiyle gösterebilir; **yazma katmanı
gösteremez.** Bülten, Mercek ve teknik uçlar bayat kotasyonu hiç kullanmaz,
çünkü oradan çıkan sayı metne geçip kalıcı olur.

### Önbellek Sunucuda Paylaşımlı

Kotasyon tazeliği seansa göre değişir: seans içinde 15 saniye, uzatılmış
seansta 60, kapalıyken 15 dakika. Önbellek ziyaretçi başına değil sunucuda
olduğu için sağlayıcıya giden istek trafikle artmıyor.

İstek içinde `cache()` ile tekilleştirme var ve anahtar **sıralanmış sembol
dizesi**: iki panel aynı listeyi sorduğunda sağlayıcıya bir kez gidilir. Bu
hız kadar doğruluk meselesi; ayrı çekilselerdi aynı ekranda aynı hissenin iki
farklı yüzdesi durabilirdi.

### Görseli Metin Çiziyor

Yazıların fotoğrafı yok. Görsel dil, metinden çizilen `:::` bloklarıdır:
model yalnızca satırları yazar, çizimi site yapar.

```
::: sayilar Rakamlarla
%5,31 | 30 yıllık faiz, pazartesi
2007 | bu seviyenin son görüldüğü yıl
:::
```

Yedi görsel blok (`sayilar` · `bar` · `pay` · `akis` · `oncesi` · `zaman` ·
`grafik`) ve dört metin kutusu (`ornek` · `dikkat` · `ozet` · `tanim`) var.
Kazanç üç: telif riski yok, görsel barındırmak gerekmiyor, her temada
tutarlı. Elimizdeki gerçek görsel kaynağı şirket logoları.

Tek belgeli istisna ünlü yatırımcıların portreleri. Önce Wikimedia
Commons'taki kamu malı ya da CC BY / CC BY-SA lisanslı dosyalar
kullanılıyor, lisansları tek tek okunarak. Özgür portresi olmayan kişilerin
karesi, sahibinin telif riskini bilerek kabul etmesiyle, kurumlarının ya da
kendilerinin herkese açık sayfalarından alındı; künyede lisans değil
yalnızca yayımlayan ve kaynak yazıyor. Hepsi kare kırpılıp
`public/investors/` altında yerelde barındırılıyor (kayıt
`lib/investors.ts` → PORTRAITS). Karesi olmayan ya da kaldırılan kişi,
hikâyesinden gelen bir amblem karosuyla çiziliyor; fotoğraf üretilmiyor.

### Ölçmeden Düzen Değişmiyor

Yerleşim kararları tahminle değil ölçümle veriliyor ve ölçüm kod yorumunda
kalıyor: hangi genişlikte kaç piksel taştığı, hangi CLS değerinin nereden
geldiği, hangi kontrast oranının kaça çıktığı. Kod içi Türkçe yorumlar birer
**karar kaydıdır**: ne yapıldığını değil, neden yapıldığını ve hangi somut
hatanın onu doğurduğunu anlatırlar.

---

## Teknoloji

| Katman | Seçim | Neden |
|---|---|---|
| Framework | **Next.js 16.2** · App Router · Turbopack | Sunucu bileşenleri, akışlı Suspense, sunucu eylemleri |
| UI | **React 19.2** | `useOptimistic`, `useActionState`, form eylemleri |
| Dil | **TypeScript 5**, `strict` | `en` sözlüğü `tr` tipinden türer; eksik çeviri derlenmez |
| Stil | **Tailwind CSS v4** | `tailwind.config` yok; tokenlar `app/globals.css` içindeki `@theme inline` bloğunda |
| Hareket | **Motion 13** (`motion/react`) + Web Animations API + CSS | Panel girişleri, düzen geçişleri, logo uçuşu |
| Çizim | **Canvas 2D** mürekkep motoru (`lib/ink/`) | Tohumlu, deterministik, kare kare saf fonksiyon |
| Grafik | **lightweight-charts 5** (hisse) · elle çizilen SVG (sparkline, karşılaştırma, makale blokları) | |
| Veritabanı | **PostgreSQL** (VPS'te yerel, `pg`; Neon günlük yedek, `@neondatabase/serverless`) + **Drizzle ORM 0.45** | Sürücü adresten seçilir (`lib/db-driver.ts`); migration'lar `drizzle/` altında, yalnızca eklenir |
| Doğrulama | **Zod 4** | İçerik yazma yolu ve API uçları |
| Auth | **next-auth v5** · Credentials + bcrypt · JWT | Yönetim yetkisi veritabanında |
| İkon | **Phosphor** (duotone) + sitenin kendi çizdiği profil ikonları | |
| Yazı | **Google Sans Flex**, tek aile, değişken ağırlık ve optik boyut | Ayrım punto ve ağırlıkla |
| Tema | Custom `data-theme` + `az-theme` çerezi | `next-themes` yok; ilk karede doğru tema |
| Barındırma | Oracle Cloud Always Free · `next start` + systemd · Caddy (TLS) | Her push GitHub Actions ile deploy |
| Doğrulama araçları | `tsx --test` (`tests/*.test.ts`) · başsız Chrome (`puppeteer-core`) duman testi ve ölçüm betikleri | |

---

## Hareket ve Mürekkep

Animasyon süs için değil, okumayı kolaylaştırmak için var ve her hareketin
bir işi var. Hepsi `prefers-reduced-motion`a saygı gösterir: azaltılmış
harekette son kare tek seferde basılır.

**Mürekkep sahneleri** (`lib/ink/`, `components/ink/`). Fotoğraf yerine
çizimin ikinci ayağı. Canvas 2D motoru fırça, damla, sıçrama ve kuru fırça
dokusunu tohumlu ve deterministik çiziyor; her sahne `render(ctx, t)` saf
fonksiyonu. Karakter markanın zili: gözleri ve gülümsemesi var. Renkler
temadan (mürekkep ve pirinç). Sahneler görünüme girince bir kez oynar ve
oturur. Sahnelerin başlıca yerleri:

- oturumun ilk açılışındaki kısa film
- gezinme beklemesinde hedef sayfaya göre değişen sahne
- 404'te kaybolan zil, hata ekranında devrilen zil
- giriş sayfasında selam veren zil, gün şeridi ve kendini çizen form çerçevesi
- boş durumlar
- Mercek ve rehber yazısının bitiş işareti

Yükleme işareti de aynı zil: iş bitene kadar sallanıp çalıyor, çevresinde
fırçayla çizilmiş pirinç bir yörünge dönüyor ve her vuruşta kıvılcım
sıçrıyor. Gezinme bekleyişinin kartı marka adıyla açılıyor.

**Geçişler.**

- **Logo uçuşu:** bir şirket kartına tıklandığında logo yeni sayfanın
  başlığına kavisli bir yolla uçar ve şirket adı onun inişini bekler.
- **Logo:** başlıktaki zilin üzerine gelince zil sallanır ve iki yanında
  bir ses dalgası büyüyüp söner.
- **Tema değişimi:** yeni tema tıklanan noktadan pürüzlü bir mürekkep lekesi
  olarak yayılır (View Transitions + SVG maske).
- **Veri girişi:** grafik çizgileri kırpmayla açılır, çubuklar sıfırdan uzar,
  halka dilimleri çizilir. Geri sayımın rakamları yuvarlanır, son on saniyede
  atar ve sıfırda zil çalar.

İlk ekranda görünen hiçbir şey hidrasyonda sönüp yeniden gelmez. Bunun
ölçümü `components/motion/PremiumMotion.tsx`te.

---

## Veri Modeli

61 tablo (`lib/schema.ts`). "Kim yazar" sütunu önemli: bir tablonun tazeliği onu yazanın
ritmine bağlı.

| Tablo | Ne tutar | Kim yazar |
|---|---|---|
| `users` · `watchlists` · `watchlist_items` | Hesap, takip listeleri ve sembolleri | Kullanıcı eylemleri |
| `user_avatars` | Seçilen profil ikonu ve rengi (anahtar olarak) | Kullanıcı eylemi (Ayarlar) |
| `user_profiles` | Herkese açık profil: tanıtım + görünürlük anahtarları (varsayılan gizli) | Kullanıcı eylemi (Ayarlar) |
| `percent_alerts` | Günlük yüzde değişim alarmları (eşik + yön, tek seferlik) | Kullanıcı eylemi (hisse sayfası) |
| `price_alert_state` · `percent_alert_state` | Alarm başına devreye giriş anı ve bildirim durumu (bildirildi, deneme sayısı); tablo yokken eski davranış | `lib/alert-state.ts` (yeniden kurma eylemi + alarm taraması) |
| `notification_prefs` | Hesap genelinde bildirim anahtarları (bilanço hatırlatması) | Kullanıcı eylemi (Ayarlar) |
| `push_preferences` · `push_sends` | Push tür tercihleri (fiyat alarmı varsayılan açık; haftalık portföy özeti kapalı, site sahibinde açık — satır yalnız değiştirilince) ve zamanlanmış push'un tekrar defteri (okur + hafta anahtarı, 60 gün); tablolar yokken alarm push'u eskisi gibi, özet hiç gitmez | Kullanıcı eylemi (Ayarlar) + `/api/cron/portfoy-ozeti` |
| `price_alerts` | Hedef fiyat alarmları (yön, hedef, kurulduğu andaki fiyat) | Kullanıcı eylemi; tetiği alarm taraması (`/api/cron/alarmlar`) yazar |
| `push_subscriptions` | Web Push abonelikleri, cihaz başına bir satır | `lib/push.ts` |
| `email_prefs` · `email_log` | E-posta tercihleri ve adres onayı; gönderim defteri (tekrar anahtarı ve günlük bütçe, alıcı adresi yazılmaz, 90 gün) | `lib/email-notify.ts` |
| `password_resets` | Şifre sıfırlama bağlantılarının SHA-256 özeti (30 dakika, tek kullanım) | `lib/password-reset.ts` |
| `claude_spend` | Site içi Claude çağrılarının genel günlük sayacı (UTC günü başına tek satır); artış tek deyimde ve koşullu, iki süreç birlikte de tavanı aşamaz; tablo yokken ya da veritabanı düşünce bütçe bellek sayacına iner | `lib/claude-budget.ts` → `reserveCall` / `releaseCall` (`lib/claude-spend-store.ts`) |
| `user_posts` | Topluluk yazıları: taslak → kuyruk → yayın/red durum makinesi | Kullanıcı eylemi (editör) + moderasyon |
| `puzzle_players` · `puzzle_runs` | Hisseyi Bil sıralaması: takma ad, tahminler ve süre | Bulmaca uçları (`lib/puzzle-board-data.ts`) |
| `earnings_votes` | "Beklentiyi Geçer mi?" oyları (üye × sembol × çeyrek); sonuç saklanmaz, takvimden okunur | Kullanıcı eylemi (bilanço sayfası) |
| `notifications` | Bildirim kutusu: alarm, bilanço ve moderasyon bildirimlerinin kalıcı kaydı (90 gün) | `lib/notifications.ts` → `notifyUser` (cron + moderasyon) |
| `symbols` | Sembol künyesi: ad, borsa, sektör, logo, piyasa değeri, hisse sayısı | Tohum + cron + sayfa isteği |
| `quotes_cache` | Son bilinen fiyat; sağlayıcı düşünce gösterilecek yedek | Sayfa isteği |
| `candles_cache` | Aralık başına bar dizisi | Sayfa isteği |
| `earnings_calendar` | Bilanço takvimi + beklenti/gerçekleşen | Cron |
| `earnings_overrides` | Bilanço tarihi ve penceresinin elle düzeltmesi; sağlayıcının önüne geçer | claude.ai rutini (`/api/takvim/bilanco`) |
| `economic_events` | Ekonomik takvim (ET tarih + saat) | Tohum + cron |
| `market_holidays` | NYSE/Nasdaq tatilleri, yarım günde erken kapanış | Yalnız tohum |
| `macro_series` | FRED serisi + son 60 gözlem + sonraki yayın | Tohum + cron |
| `news` | Haber akışı + çevirisi | Cron + hisse sayfası |
| `daily_briefs` | Günlük ve haftalık bülten | claude.ai rutini |
| `stories` | Mercek yazıları | claude.ai rutini |
| `story_revisions` | Düzeltilen içeriğin önceki hâli (son on sürüm) | İçerik yazma yolu |
| `earnings_analyses` | Bilanço analizleri; sayılar **ham** (8.97e9), sunum biçimlendirir | claude.ai rutini |
| `technical_analyses` | Sembol × gün × yayın başına tek satır; metin `copy.{tr,en}`, göstergeler `snapshot` | claude.ai rutini |
| `daily_charts` | Günün Grafiği: seans × dil başına başlık, tek grafik bloğu, kısa metin | claude.ai rutini; yedeği `/api/cron/grafik` |
| `analyst_targets` | Ortalama analist hedef fiyatı, kaynağıyla, gün başına satır | claude.ai rutini (`/api/hedef`) |
| `ai_analysis_access` · `ai_analysis_requests` · `ai_analysis_audit` | Claude analizi: erişim ve günlük kota, raporlar ve token kullanımı, yetki değişikliklerinin kaydı | Yönetim (`/admin/ai`) + `/api/ai/analysis` |
| `probability_snapshots` | Piyasa olasılıklarının günlük anlık görüntüsü | `/api/cron/olasiliklar` |
| `risk_access` · `risk_rules` · `risk_alerts` | Risk Masası: erişim, kullanıcının kuralları, tetiklenen uyarılar | Yönetim + kullanıcı eylemi + `/api/cron/risk` |
| `page_views` | Çerezsiz sayfa ölçümü | İstemci beacon |
| `symbol_metrics` | Finnhub `/stock/metric` fotoğrafı + GICS sektörü; skor kartının sektör yüzdelikleri buradan | Cron (koşum başına 15 sembol) + sayfa isteği |
| `portfolio_positions` | Portföy pozisyonu: adet, USD maliyet, alış günü, not | Kullanıcı eylemi (Portföy) |
| `portfolio_sales` | Satış kayıtları: tüketilen alış partisi başına bir satır (FIFO) | Kullanıcı eylemi (Portföy) |
| `portfolio_order` | Pozisyonların okurun seçtiği sırası | Kullanıcı eylemi (Portföy) |
| `portfolio_split_marks` | Partinin hangi güne kadarki hisse bölünmelerini yansıttığı (bölünme uygulanınca ya da parti elle düzeltilince); tablo yokken düzeltme işi boş döner | `/api/cron/bolunme` + kullanıcı eylemi (Portföy) |
| `earnings_analysis_extras` | Bilanço analizinin ekleri: "30 Saniyede" özeti, segmentler ve kaynağı, KPI'lar | claude.ai rutini (`/api/analiz` ile aynı gövde) |
| `investor_filings` · `investor_holdings` | Ünlü yatırımcıların 13F dosyaları (asıl bildirim ve düzeltmeler ayrı satır) ve dosya başına CUSIP × pozisyon türü toplanmış satırlar; değer her zaman dolar (bin dolar yazan dosya çevrilir) | Cron (0b adımı, bütçeli) + `scripts/sync-investors.ts` |
| `cusip_tickers` | CUSIP → sembol eşlemesi (OpenFIGI); çözülemeyen `null` ve yeniden deneme zamanı | Cron + betik |
| `congress_filings` · `congress_trades` | İşlenmiş Kongre PTR'leri ve tekil işlemler (tutar alt/üst uç, sahip, işlem ve bildirim tarihi) | Cron + betik |
| `ark_holdings` | ARK ETF'lerinin günlük pozisyon dosyaları | Cron (`lib/ark-sync.ts`) |
| `tax_tariffs` | GİB'den okunan gelir vergisi tarifeleri; yalnız `lib/tax.ts`te olmayan yıllar | Cron (`lib/tax-tariff-sync.ts`) |
| `app_errors` | Gün × tür × rota × parmak izi başına hata sayacı; kullanıcı kimliği, IP ve tarayıcı künyesi yok | Sunucu (`instrumentation.ts`) ve istemci (`/api/hata`) hata kaydı; 30 günden eskisini cron siler |
| `telegram_posts` | Kaldırılan Telegram kanalının gönderim defteri; artık yazılmıyor, tablo duruyor | — |

Migration disiplini: şema değişince **yeni** migration dosyası üretilir,
eskisi düzenlenmez. Migration'lar deploy'da çalışmaz, elle uygulanır. Bu
yüzden yeni bir özellik mümkünse var olan tabloya sütun eklemek yerine kendi
tablosunu alır: `user_avatars` tablo yokken sessizce baş harflere düşüyor,
yani kod migration'dan önce de güvenle yayında durabiliyor. Migration 0020'nin
dört tablosu da aynı kalıpta: tablo yokken skor kartı "Hazırlanıyor" der,
portföy "şu an açılamıyor" der, bilanço ekleri basılmaz ve hata kaydı
sessizce yazmaz (panelde ise "tablo yok" diye ayrıca söylenir).

---

## Sağlayıcılar

| Sağlayıcı | Ne verir | Not |
|---|---|---|
| **Alpaca** | Fiyat (`/snapshots`, `delayed_sip`), tarihsel barlar (`/bars`, `sip`), kurumsal işlemler (`/v1/corporate-actions`: nakit temettü) ve opsiyon anlık görüntüleri (`feed=indicative`) | 200 istek/dk. Uzun bar cevaplarında `next_page_token` izlenir |
| **Finnhub** | Profil, haber, bilanço takvimi, halka arz, EPS sürprizi, analist dağılımı, metrikler (`/stock/metric`), insider işlemleri ve insider duyarlılığı, arama | 60 istek/dk. Grafik barları buradan **alınmaz** |
| **FRED** | Makro seriler, tahvil faizleri, VIX, yüksek getirili tahvil farkı, aylık USD/TRY ortalaması | Yayın kimlikleri seri kimliğinden çalışma anında türetilir |
| **TCMB** | USD/TRY: günün bülteni ve günlük arşiv XML'i (`kurlar/YYYYMM/DDMMYYYY.xml`) | Anahtarsız; günde tek bülten, veri bülten tarihini taşır. Hafta sonu sorulan gün cuma bültenine düşer ve ekran bunu yazar |
| **SEC EDGAR** | 13F-HR dosya listesi (`data.sec.gov/submissions`), kapak ve bilgi tablosu XML'i | Kimlik başlığı (`User-Agent`) şart; ortak sıra, çalışma zamanı başına ≤ 4 istek/sn (sayfa + `/api` birlikte ≤ 8, `lib/providers/sec-gate.ts`). Bazı yöneticiler değeri hâlâ bin dolar yazıyor, dosya bazında algılanıyor |
| **OpenFIGI** | CUSIP → ABD sembolü (harfle başlayan kimlik CINS olarak sorulur) | Anahtarsız 25 istek/dk × 10 kayıt; `OPENFIGI_API_KEY` ile 100 kayıt |
| **House Clerk** | Yıllık bildirim indeksi (ZIP, bağımlılıksız açılır) ve PTR PDF'leri (`pdfjs-dist` ile metne) | Tutar yalnızca aralık; tek sayı üretilmez |
| **TCMB EVDS** (isteğe bağlı) | Aylık TÜFE (`TP.TUKFIY2025.GENEL`) ve Yİ-ÜFE (`TP.TUFE1YI.T1`) | `EVDS_API_KEY` ister. Yoksa Reel TL düğmesi basılmaz, vergi hesaplayıcısı Yİ-ÜFE'yi okuyucudan ister |
| **Cboe · ABD Hazinesi** | VIX kapanışı (Cboe) ve 2/5/10/30 yıllık tahvil faizleri (Hazine XML'i) | Anahtarsız; günlük kapanış için FRED'le karşılaştırılır (`lib/providers/daily-markets.ts`) |
| **Federal Reserve** | FOMC karar bültenleri (RSS + bülten sayfası) | Anahtarsız (`lib/providers/fed.ts`) |
| **Kalshi** | Fed kararı, Kongre ve resesyon olasılıkları | Anahtarsız; günde bir anlık görüntü (`lib/providers/kalshi.ts`) |
| **Fon ihraççıları** | ETF içerikleri (State Street, Global X, Roundhill, VanEck…; QQQ için SEC N-PORT) ve ARK'ın günlük pozisyonları | Anahtarsız (`lib/providers/etf-holdings.ts`, `lib/providers/ark.ts`) |
| **GİB** | Yıllık gelir vergisi tarifesi (PDF) | Anahtarsız; sağlamadan geçmeyen tarife yazılmaz (`lib/providers/gib-tariff.ts`) |

Alpaca'ya geçiş ölçülerek yapıldı. Bir dönem IEX beslemesi kullanıldı: gerçek
zamanlıydı ama konsolide hacmin yalnızca %2–7'sini görüyordu ve **ön seansta
hiç işlem akmıyordu**. Karşılığında 15 dakikalık gecikme kabul edildi ve
ekranda damgalanıyor.

Finnhub'ın üç tuzağı kodda kayıtlı: `marketCapitalization` milyon cinsinden
ama ana borsanın parasında; `/stock/recommendation` karşılık kotasyonu
döndürebiliyor (TSM → "2330.TW"); hazır `peTTM` geriden gelen bir fiyattan
hesaplandığı için kullanılmıyor. Ücretsiz katmanda kapalı uçlar da kayıtlı
(28 Eylül'de denendi, 403): not değişiklikleri, hedef fiyat, temettü ve gelir
kırılımı. Temettü bu yüzden Alpaca'dan geliyor, ötekileri isteyen panel yok.

Ücretsiz katmanda karşılığı olmayan veri elle tohumlanıyor: NYSE tatilleri,
FOMC/CPI/istihdam takvimi, sembol listesi ve endeks bileşimleri.

---

## İçerik Üretimi

| Rutin | Ne zaman (New York / TR) | Nereye |
|---|---|---|
| Günlük bülten | her gün 08:55 NY (yazın ~16:00, kışın ~17:00 TR) | `POST /api/brief` → ana sayfa · Günün Özeti |
| Haftalık bülten | pazartesi 09:30 TR | `POST /api/brief` (`period: weekly`) → `/bulten` |
| Mercek yazısı | her gün 04:30 ve 16:30 NY | `POST /api/mercek` → `/mercek` |
| Bilanço analizi | her gün 01:30, 12:30, 16:30, 18:30 NY | `POST /api/analiz` → `/bilancolar/analizler` |
| Teknik analiz | işlem günleri 08:45, 12:45, 14:45 NY | `POST /api/teknik` → `/teknik-analiz` |
| Günün Grafiği | şimdilik Salı–Cumartesi 09:15 TR (önceki seans); hedef işlem günleri 16:25 NY | `POST /api/grafik` → `/gunun-grafigi` |

Uçların hepsi `BRIEF_SECRET` ile korunuyor ve yazdığını geri okuyabiliyor
(`?date=`, `?slug=`, `?symbol=&period=`, `?symbol=&date=&slot=`); her yazma
ucunun `/context` eşi rutine ham veri ve aday listesi veriyor. Dört yazı
rutini ortak yazım kurallarını her koşunun başında `/api/kurallar` ile okur
(`content/kurallar/*.md`): kural değişikliği bir sonraki koşuda geçerli olur,
prompt'u yeniden yapıştırmak gerekmez. İki rutin içerik yazmaz: Görev
Kontrolü düşen koşuyu bir kez yeniden çalıştırır ve yayın boşluğunu
bildirir, Haftalık Kalite Denetimi geçen haftanın çıktısını kurallara göre
denetler. Prompt'ların canlı kopyası, cron'ları ve modelleri
`docs/claude-rutinler.md` içinde. Rutinler koddan kurulmaz, claude.ai
arayüzünden elle kurulur. Günün Grafiği rutini düşerse sunucunun yedeği
(`/api/cron/grafik`) o seansı şablonla yazar.

Bilanço rutininin gövdesi dört isteğe bağlı alan taşıyor ve bunlar
`earnings_analysis_extras`e yazılıyor: `takeaways` (sayfanın başındaki
"30 Saniyede" özeti, tam üç madde), `segments` (segment gelirleri),
`segments_source` (segment verildiyse zorunlu; yalnızca şirketin kendi
belgesi: bülten, 10-Q, 10-K) ve `kpis` (şirkete özgü ölçüler, en fazla sekiz,
sayılar ham). Alanı göndermeyen bir POST eki temizler; düzeltme akışı "GET ile
oku, düzenle, geri gönder" olduğu için okunan paket ekleri de taşıyor.

---

## Görsel Dil

Bölümün minyatürü sayfa başlığında, menüde, yükleme ekranında ve paylaşım
kartında aynı [görsel kaydından](components/brand/section-art.ts) gelir.
Ana sayfada zile dokunarak çalabilirsin. Süre bitince aynı zil çalar.
Geri sayımda gün, saat, dakika ve saniye canlı metin olarak güncellenir.

[Yeni bir görsel üretmek için ImageGen adımlarını](.claude/skills/imagegen/SKILL.md)
ve [üretim metinlerini](docs/gorsel-kaynaklar.md) kullan. README kapağı
`npx tsx .claude/skills/imagegen/readme.ts` ile yenilenir. Paylaşım kartları
1200 × 630 PNG olarak üretilir.

- **Derinlik tonla kurulur, gölgeyle değil.** Kartlar zeminden saydamlık ve
  tek hairline ile ayrılır; glass ve blur yok.
- **Hardcoded renk yok.** Her renk bir CSS değişkeni; açık ve koyu tema aynı
  token adlarını farklı değerlerle doldurur. Varsayılan tema açık.
- **Tek yazı ailesi.** Ayrım punto ve ağırlıkla. Sayılar için ayrı bir mono
  aile denendi ve geri alındı.
- **Renk anlam taşır.** Yeşil ve kırmızı yalnızca yön söyler; profil
  ikonlarında bile kullanılmaz, çünkü kırmızı bir karo "düşüşte" diye okunur.
- **Görüş renkleri her ekranda aynı üçlü.** Al yumuşak yeşil, Tut pirinç,
  Sat yumuşak kırmızı; analist kovaları, teknik ve Claude raporları, bilanço
  karnesi ve paylaşım görselleri aynı kaynaktan okur. Mavi hiçbir görüşte yok.
- **Büyüklük yumuşak mavi, etkileşim doygun mavi.** Büyüklük çubukları
  `--bar-soft`, kulvar kalınlığı tek ölçü `--lane-h` (5 px); doygun `--primary`
  yalnız bağlantı, seçili satır ve etkileşimde. Ekranlar renksiz değil:
  renk korunur, anlamı tutarlı tutulur.
- **Geniş ekranda çerçeve büyür.** İçerik çerçevesi
  `components/layout/frame.ts`te `clamp(1400px, 100% − 240px, 1920px)`;
  1640 px ve altı sabit, ızgaralar geniş ekranda sütun açar, okuma metni
  satır boyunu korur.
- **Karşılaştırılan her büyüklük bir de çizgi olarak okunur.** Piyasa değeri,
  değişim ve F/K gibi sütunların altında ince bir ölçek çubuğu var. Hisse
  fiyatı gibi karşılaştırılamayan bir ölçüde ise çubuk hiç basılmaz.
- **Her ekran aynı sırada:** başlık → künye → ana görsel → ölçü ızgarası →
  metin → künye ve uyarılar → veri damgası.
- **Degrade metin belgeli bir istisna:** yalnızca kısa display metninde,
  `@supports` korumalı ve solid fallback'li.
- **Türkçe Title Case.** Cümle olmayan her metin Title Case. `capitalize`
  yasak, çünkü `i`yi `I` yapıyor, `İ` değil.

---

## Erişilebilirlik

Kod içinde WCAG kriter numaraları geçiyor ve her biri gerçek bir düzeltmeye
bağlı:

- **2.1.1**: yatay kayan tablo kapları klavyeyle odaklanabilir.
- **2.4.1**: atlama bağlantısı ve `<main tabIndex={-1}>`.
- **2.4.11**: sabit katmanlar odağı örtmesin diye `scroll-padding`. Ölçüldü:
  `/haberler`de 99 odaklanabilir öğenin 62'sinin halkası kırpılıyordu.
- **2.5.3**: kısaltmalı denetimlerde erişilebilir ad görünen etiketi kapsar.
- **AA kontrast**: `--text-muted` 3,50 → 5,28; wash üzerine yazılan metin için
  ayrı `--primary-ink` (4,14 → 4,86).
- **Renk tek taşıyıcı değil**: yön her zaman işaretle de söylenir (▲/▼, +/−).
- **Dokunma hedefi** telefonda 44 piksel (`.tap-44` ya da gerçek yükseklik).
- **Canlı bölgeler**: form hataları, kayıt sonuçları ve yükleme durumu ekran
  okuyucuya duyurulur.
- **Hareket**: azaltılmış hareket tercihine saygı; piyasa şeridinde ayrıca
  açık bir duraklat düğmesi.

---

## Performans

- **CLS yapıyla düşürüldü.** Ana sayfanın mobil CLS'i 0,25'ti; dokuz Suspense
  sınırı tek bir elle yazılmış yüksekliği paylaşıyordu. Yer tutucular artık
  yükseklikle değil **yapıyla** eşleşiyor.
- **Boşluk esnetilmez, doldurulur.** İki kolonlu ana sayfada kısa kalan kolon,
  sunucunun `hidden` bastığı yedek satırları tarayıcının ölçümüyle açarak
  dengeleniyor. JavaScript kapalıyken taban satır sayısı kalıyor.
- **Kökte `:has()` yok.** Geri sayım her saniye DOM'a dokunduğu için belge
  kökündeki bir `:has()` 4x yavaş CPU'da yükleme boyunca 2,1 saniye stil
  hesabı yapıyordu (ölçüldü).
- **Canlı veri yalnızca görünen dilime.** Şirketler dizininde piyasa değeri
  sırasında kotasyon bin sembol için değil, görünen dilim artı bir pay için
  çekiliyor.

---

## Gizlilik

Sayfa ölçümü çerezsiz. IP, tam referrer, kullanıcı ajanı ve kullanıcı kimliği
tutulmuyor; günlük dönen bir ziyaretçi özeti saklanıyor ve 180 gün sonra
siliniyor. Üçüncü taraf analitik yok. Kaydedilen her üye alanı
[KVKK metninde](https://aciliszili.com/kvkk) sayılı.

**Hata kaydı da kendi sunucumuzda** (`app_errors`) ve bir arızanın izini
sürmek için var, okuyucunun değil: kullanıcı kimliği, IP ve tarayıcı künyesi
hiçbir sütunda yok, mesajdaki e-posta ve IP biçimli parçalar yazılmadan önce
örtülüyor, istemci hatasının yığını hiç alınmıyor. Kayıtlar 30 gün sonra
günlük cron'la siliniyor. Üçüncü taraf hata izleme servisi yok.

**Verilerimi İndir.** Ayarlar'daki iki bağlantı hesabın künyesini, dil ve
tema tercihini, takip listelerini (sembolleri ve notlarıyla), portföy
pozisyonlarını ve profil ikonunu tek dosyada indiriyor
(`/api/hesap/verilerim`). JSON tam kopya; CSV takip listelerinin tablo
biçimi, portföy yalnızca JSON'da.
Şifre özeti bilerek dışarıda. Yalnızca oturum sahibi; yanıt hiçbir ara katmanda
saklanmıyor (`private, no-store`).

---

## Ekranlar

Rota listesinin **tek kaynağı** burası. Sayfalar istek başına sunucuda
çiziliyor; kaç tane olduklarını kaynak söyler (`find app -name page.tsx`,
yönetim için `find app/admin -name page.tsx`). Her sayfa `/en/...` önekiyle
İngilizce de açılıyor; önek sunucuda sökülüyor ve adres çubuğunda kalıyor.

### Ana Akış

| Rota | Cevapladığı soru |
|---|---|
| `/` | Zil çalmadan önce bugün ne var: geri sayım, endeksler, gün akışı, bülten, Mercek, teknik görünüm, bilançolar, favoriler, haberler |
| `/piyasalar` | Piyasanın nabzı: endeksler, tahvil faizleri, VIX, piyasa genişliği ve ısı haritası, gün içi hareket, endeks bileşenleri; Piyasa Nabzı (bileşenleri ve ham değerleri ekranda duran 0–100 bileşik ölçü, ağırlıksız), Sektör Performansı (on bir SPDR sektör fonu), Emtia (altın, gümüş, petrol, doğal gaz, bakır, tarım ve Bitcoin/Ether fonları) |
| `/piyasalar/[endeks]` | Endeks bileşen sayfası: `/piyasalar/sp-500`, `/piyasalar/nasdaq-100`, `/piyasalar/dow-jones` — Piyasalar ekranının o endeksle açılmış hâli, kendi başlığı ve sayıyla başlayan ilk cümlesiyle; eski `?endeks=` adresleri 308 ile buraya gider (`lib/index-pages.ts`) |
| `/sirketler` | Hangi şirket hangi sektörde, ne kadar ediyor: sektör şeridi + sıralanabilir dizin (`?sektor=` ile süzülür); Sektör Dağılımı paneli şirket sayısı payı ile piyasa değeri payını iki bağlı şeritte gösterir |
| `/tarama` | Hangi hisse şu süzgeçten geçiyor: GICS'li endeks üyeleri temel ölçülerle (canlı fiyattan kurulan F/K, gelir büyümesi, net marj, ROE, borç/özkaynak) süzülüp sıralanır; hazır süzgeçler (Değer, Büyüme, Kârlılık, Sağlam Bilanço) ölçütünü künyede söyler. **Düz cümleyle tarama:** okurun cümlesini Claude tarayıcının süzgeç modeline çevirir (`lib/screen-query.ts`); belirsiz sözcüklerin eşiği koddaki tablodan gelir, model yalnız cümlede geçen sayıyı kullanabilir, süzülemeyen istek okura gösterilir; sonuç adrese yazılır. **Sonucun görünümü:** tepe cümlesi, sektör şeridi (basınca süzer) ve sıralanan ölçünün nokta kümesi; satırda ölçünün tarama evrenindeki yeri, kart/tablo anahtarı (`lib/tool-visuals.ts`) |
| `/hisse/[symbol]` | Bu şirket nasıl gidiyor: canlı grafik (USD · TL · Reel TL), profil, metrikler, analistler, haber, beklenti ile gerçekleşeni aynı sütunda gösteren geçmiş bilançolar. Yeni paneller: Hisse Skor Kartı (beş eksende sektör yüzdeliği; yalnızca GICS sektörü bilinen endeks üyelerinde), Analist Dağılımı Değişimi (dört aylık dağılımın farkı), Teknik Fotoğraf (teknik analiz listesinde olmayan hisselerde, yorumsuz göstergeler), Temettü (hak kesim, yıl toplamları, stopaj künyesi), Beklenen Hareket (sonraki rapora yakınken opsiyonların fiyatladığı hareket ve geçmiş rapor ertesi hareketler), İçeriden İşlemler. **Bu Hisseye Sor:** yalnız sayfanın verisinden yanıt veren soru kutusu; sayı ve tavsiye denetiminden geçmeyen yanıt basılmaz, üyeye günde 10 soru (`lib/stock-question.ts`) |
| `/karsilastir` | İki ile dört hisseden hangisi: aynı ölçekte normalize grafik + tek tablo; getiri USD, TL ya da Reel TL |
| `/karsilastir/[pair]` | Yirmi küratörlü çift (`/karsilastir/nvda-amd`): aynı tahta, başlık ve "neden bu ikisi" paragrafıyla; canonical adres bu (`content/compare-pairs.ts`) |
| `/hisse-secimi` | Bir hisse nasıl seçilir: eleme, büyüme, kârlılık, sağlık, fiyat gücü, sahiplik ve katalizör kuralları, kullanım adımları, teknik analiz listesinin puanları; sembol formu JS'siz (GET → yönlendirme) |
| `/hisse-secimi/[symbol]` | Tek hissenin kural kontrolü: 22 kural sitenin verileriyle ölçülür, kategori puanları, uyum puanı ve bandı, güçlü/zayıf yanlar, sıradaki adımlar. Claude Görüşü kartı Hisse Seçimi Odağındaki son rapora ya da üretime götürür (`components/ai/ClaudeCta.tsx`) |
| `/claude/[symbol]` | Claude bu hisse için ne diyor: iki ayrı rapor türü (Teknik Odak 1–4 hafta, Hisse Seçimi Odağı 3–6 ay), üç sekme (`?sekme=rapor\|yeni\|gecmis`, `?odak=teknik\|secim`, `?rapor=<id>`). Raporları herkes okur, üretim yetkili hesapta ve kişiye bağlı; bugün aynı odakta rapor varsa uyarır. Üretim sırasında hissenin mumları, ortalamaları ve haberleriyle kısa film. Dizine girmez |
| `/temalar` · `/temalar/[slug]` | Tematik listeler (yapay zekâ, yarı iletkenler, katılım uyumlu…): üyeler, günün medyanı, ölçüt fonu (`content/themes.ts`, on tema) |
| `/yatirimcilar` · `/yatirimcilar/[slug]` | Ünlü yatırımcılar kim ne tutuyor: portre mozaiği, çeyreğin ortak hareketleri ("META: 4 Artırdı"), yatırımcı kartları; detayda portföy haritası (alan değer, renk hareket), Yeni/Artırdı/Azalttı/Tamamen Sattı, tam pozisyon tablosu, opsiyonlar (dayanak değer), son sekiz çeyrek. Pelosi sayfası Kongre bildirimi: işlem ve bildirim tarihi, tutar aralığı, sahip, opsiyon ayrıntısı (`lib/investors.ts`, on altı kişi) |
| `/makro` | ABD ekonomisi nerede: on bir FRED serisi (haftalık işsizlik başvuruları, perakende satışlar, M2, Sahm kuralı ve 10Y–3A faiz farkı eklendi), sonraki açıklama, Sonraki FOMC Kararı kartı |
| `/takvim` | Hangi makro veri ne zaman: gün/hafta/ay, önem süzgeci, halka arz takvimi. `?tur=temettu` aynı sayfada temettü takvimi görünümü (Alpaca kurumsal işlemler) |
| `/takvim/[olay]` | Olay sayfaları (küratörlü liste: `fomc`, `tufe`, `tarim-disi-istihdam`, `pce`): ilk cümlede sıradaki tarih ve Türkiye saati, yaklaşan tarihler, son açıklamalarda beklenti ve gerçekleşen; liste dışı adres 404 (`lib/event-pages.ts`) |
| `/abd-borsasi-saatleri` | ABD borsası kaçta açılıyor, şu an açık mı: günün durum cümlesi, ön/asıl/akşam seansı Türkiye ve New York saatiyle, yaz saati geçişleri, yarım günler (`lib/market-answers.ts`) |
| `/abd-borsasi-tatil-gunleri` | NYSE/Nasdaq tatilleri ve yarım günler, yıl yıl; yarım günün Türkiye saatiyle kapanışı, sıradaki tatil |
| `/haberler` · `/haberler/[id]` | Bugün ne konuşuluyor: akış saat duraklarında; tepede veriden kurulan tek cümle ve en çok konuşulan şirketler şeridi (karta basınca `?sembol=` süzgeci), yüzde yalnız kotasyon o seansa aitse basılır. Haber siteden çıkmadan okunur |
| `/seans-silueti` · `/seans-silueti/[tarih]` | Günün Posteri: tamamlanmış bir seans Nasdaq 100'ün şehir silueti olarak, Alpaca gün barlarından; her şirket bir bina (genişlik piyasa değerinin karekökü, boy günlük değişim, ufkun üstü yükselen), binalar GICS sektör mahallelerinde güçlüden zayıfa; günün cümlesi QQQ, genişlik ve mahallelerden. Yerleşim saf modül (`lib/day-skyline.ts`), sahne `components/day-poster/Skyline.tsx`; arşivde her kart siluetin minyatürü ve genişlik şeridi. Ana sayfada bugünün panellerinin ardındaki "Son Seansın Silueti" şeridi (`components/today/home/SkylineStrip.tsx`) son tamamlanmış seansı "Dünkü Seans" gibi göreli gün künyesiyle gösterir; seans sürerken zil dünün verisiyle çalmaz (`components/today/day-tile.ts`, `lib/day-poster*.ts`) |
| `/gunun-grafigi` · `/gunun-grafigi/[tarih]` | Günün Grafiği: her işlem günü tek grafik ve ~100 kelime; rutin `/api/grafik` ile yazar (`docs/claude-rutinler.md` § 7), metindeki her sayı bağlam paketinde geçmek zorunda |
| `/bulmaca` · `/bulmaca/arsiv` · `/bulmaca/[gun]` | Hisseyi Bil: günlük hisse bulmacası. Her tahmin dört karşılaştırma karosu taşır (sektör, piyasa değeri, halka arz, büyüme; karşılaştırma sunucuda), ipuçları altı basamakta genelden özele açılır (siluet, sektör ve temettü, piyasa değeri ve beta, halka arz ve büyüme, endüstri ve marj, harf kutuları), joker bir hakkı harcayıp sıradaki basamağı açar. Başta iki basamak açık; tahmin kutusu açılmış ipuçlarına uyan adayları öne alır (`candidatesFor`). Geçmiş günler arşivden oynanır, seriye sayılmaz; oyun şeridi (`GameNav`) önceki/sonraki bulmacaya geçer. Giriş yapmış okur günün sıralamasına girer (tahmin sayısı, sonra süre; tahminler sunucuda sırayla kaydedilir, takma ad isteğe bağlı — `lib/puzzle-board.ts`). Cevap istemciye yalnız bitmiş bulmacada gider; ilerleme tarayıcıda ve `az-bulmaca` çerezinde |
| `/bulmaca/hangisi-buyuk` | Hangisi Büyük?: iki şirketten sağdakinin piyasa değeri büyük mü küçük mü; bildikçe eşleşmeler yakınlaşır, en iyi skor tarayıcıda (`lib/bigger-game.ts`) |
| `/olasiliklar` | Piyasa ne bekliyor: Fed'in sıradaki kararı, 3 Kasım ara seçiminde Kongre'nin kontrolü ve resesyon için piyasa olasılıkları, son 30 günün çizgisiyle. Kaynak tahmin piyasalarının herkese açık verisi (`lib/providers/kalshi.ts`); ekran kaynağı adıyla değil "Piyasa Olasılıkları" diye anar, bahis ya da işlem bağlantısı yok. Günde bir anlık görüntü `probability_snapshots` tablosuna (`/api/cron/olasiliklar`); tablo yoksa ekran sessizce canlı veriye düşer |

### Bilançolar

Sekme çubuğu paylaşılan bir layout'ta değil, her sayfa kendi basıyor; detay
sayfası aynı segmentin altında ve orada sekme istenmiyor. Haftalık görünüm
dördüncü bir sekme değil: Takvim'in seçilmiş bir haftası, çubukta Takvim
etkin görünür.

| Rota | Soru |
|---|---|
| `/bilancolar` | Haftanın Bilanço Ufku beş işlem gününü yan yana gösterir. Günü seçerek seansları, logoya dokunarak şirketi inceleyebilir ve aşağı kaydırarak tüm listeye ulaşabilirsin. |
| `/bilancolar/analizler` | Okunmuş çeyrekler: skor, görüş, hedef fiyat |
| `/bilancolar/takip` | Benim izlediklerimin bilançoları |
| `/bilancolar/hafta` | Haftalık sekme (`?hafta=YYYY-MM-DD`): En Çok Beklenenler ızgarası (günler × açılış öncesi/kapanış sonrası, karo boyu piyasa değeri), altında gün gün tam takvim — beklenti, gerçekleşen EPS ve sapma; paylaşım görselleri |
| `/bilancolar/[symbol]` | Şirketin sıradaki bilançosu ne zaman: tarih ve Türkiye saatiyle pencere, Beklenti Karnesi, okunmuş çeyrekler. **Beklentiyi Geçer mi?** üyelerin EPS oyu (`earnings_votes`); oy açıklama anında kilitlenir, dağılım yalnız oy verene görünür, sonuç takvimdeki gerçekleşenden |
| `/bilancolar/[symbol]/[period]` | Bu çeyrek ne anlattı: tam analiz; rutin yazdıysa başında "30 Saniyede" özeti, sonunda Segment ve KPI Verisi |
| `/bilancolar/[symbol]/[period]/hikaye` | Analizin beş kartlık paylaşım hâli (beklenti ve gerçekleşen, rehberlik, rapor ertesi tepkiler, 30 Saniyede, skor); her kartın dikey ve yatay görseli |

### Teknik Analiz

Başlıkta Piyasalar'dan hemen sonra; mobilde Menü'den.

| Rota | Soru |
|---|---|
| `/teknik-analiz` | Takip listesindeki hisseler (`TECHNICAL_SYMBOLS`), adetli Al, Tut ve Sat filtreleri, plan şeridi ve risk/getiri rayı |
| `/teknik-analiz/[symbol]` | Nereden alınır, nerede satılır, nerede vazgeçilir: plan, fiyat haritası, gösterge panelleri, senaryolar, görüş geçmişi |

### Okuma

| Rota | Soru |
|---|---|
| `/mercek` · `/mercek/[slug]` | Olayın arkasındaki mekanizma neydi |
| `/rehber` · `/rehber/[slug]` | Borsayı nereden öğrenirim: sıralı müfredat (Türkiye'den yatırım için pratik yazılar dahil: W-8BEN, aracı kurum, vergi, kesirli hisse, SPK'nın 17 Haziran 2026 kararıyla bankadan aracı kuruma geçiş, İrlanda ETF'i mi ABD ETF'i mi). Kapak başlığı, birincil eylemi ve dört bölüm durağını tek kartta taşır. Her bölümün kimlik rengi `components/guide/chapter-tone.ts`'ten gelir; durak, bölüm başlığı, yazı kartı ve yazı sonu paneli aynı tonu kullanır. Okunan yazılar yalnız okurun tarayıcısında tutulur, yazı sayfası bölümdeki yeri gösterir |
| `/sozluk` · `/sozluk/[terim]` | Bu terim ne demek: yüz elli terim, sekiz kategoride, iki dilde. Mercek, rehber ve bilanço analizlerinde terimin ilk geçişi buraya kendiliğinden bağlanıyor. Tanımı bir işlem olan terimler formülüyle, osilatörler eşikli kadranla çizilir (`content/glossary/formulas.ts`) |
| `/bulten` · `/bulten/[tarih]` · `/bulten/haftalik` · `/bulten/haftalik/[tarih]` | Dünkü ya da geçen haftaki bülten; her sayının kalıcı adresi var |
| `/yenilikler` | Sitede ne değişti: okura dönük değişiklik geçmişi, en yenisi üstte; her yeni özellik "Dene" bağlantısıyla açılır. Üstte sürüm şeridi (nokta boyu = madde sayısı), son sürüm alanlara (`area`) göre gruplu tek satırlık karolar (`short`, en çok 36 karakter), eski sürümler katlı tek satır. İçerik `content/changelog.ts`te (TR'ye eklenen giriş EN'de de yazılmazsa derleme kırılır); görülmemiş giriş varsa menüde "Yeni" rozeti, ayrı RSS `/yenilikler/feed.xml` |

### Topluluk

Üyelik varsayılan olarak görünmezdir: profil yalnızca sahibi Ayarlar'dan
açarsa yayımlanır ve kapattığı an adres yeniden 404 olur.

| Rota | Soru |
|---|---|
| `/uye/[username]` | Bu üye kim: profil karosu, rozetler (Erken Üye, üyelik yılı, Yazar), tanıtım, yayındaki yazıları; sahibi açtıysa takip listeleri (notlar asla) ve tutar içermeyen portföy dağılımı — ağırlık yüzdeleri, sitenin alış günlerinden kendisi hesapladığı Doğrulanmış Getiri ve aynı dönemde SPY kıyası |
| `/topluluk` | Üyeler ne yazdı: moderasyondan geçmiş yazıların akışı, yazar künyesiyle |
| `/topluluk/[slug]` | Tek topluluk yazısı: Mercek'le aynı ::: blok çizimi, yazar imzası, sorumluluk notu ve bildirim bağlantısı |

### Hesap

`/giris` · `/kayit` · `/sifremi-unuttum` · `/sifre-sifirla` (e-postayla tek kullanımlık, 30 dakikalık bağlantı; yalnızca e-posta servisi bağlıyken — `lib/email.ts`, `lib/password-reset.ts`) · `/e-posta/onay` (alarm postası için adres onayı, 48 saatlik tek kullanımlık bağlantı; onay düğmeyle verilir) · `/e-posta/ayril` (girişsiz abonelikten çıkış: alarm postası, pazar özeti ya da ikisi; ikisi de dizine girmez) · `/favoriler` (fiyatlar USD ya da TL; Fiyat ve yüzde alarmları paneli — hisse sayfasındaki zil düğmesiyle kurulur (hedef fiyat ya da günlük değişim eşiği), siteyi açtığında ve seans boyunca beş dakikada bir sunucuda güncel fiyatla kontrol edilir, ana sayfada "Hedefe Ulaştı" şeridi; `lib/price-alerts.ts`, `lib/alert-sweep.ts`) · `/ayarlar` (profil
ikonu ve rengi, herkese açık profil — tanıtım + görünürlük anahtarları,
varsayılan gizli —, tema, dil, şifre değiştirme, cihaz başına Web Push bildirimleri ve hesap genelinde bilanço hatırlatması — `lib/push.ts`, `public/sw.js`, `app/api/cron/bilanco` —, e-posta bildirimleri (alarm postası varsayılan kapalı ve adres çift onaylı; pazar özeti varsayılan açık, onaysız — `lib/email-notify.ts`), Verilerimi İndir, hesap silme) · `/bildirimler` (bildirim kutusu: alarm, bilanço ve moderasyon bildirimleri; başlıktaki zil okunmamışları sayar, push kapalı cihazda da kayıt kalır. Oturum ister, dizine girmez) · `/yazilarim` (topluluk yazıların: taslak, kuyruk, yayın; editör şablonlarla açılır (`?sablon=`), ::: blokları ve yanında canlı önizleme — `/yazilarim/yeni` ve `/yazilarim/[id]`. Oturum ister, dizine girmez) · `/zil-raporu` (Zil Raporu: üyelik, seans sayısı, takip, alarm, portföy getirisi vs SPY ve yazılar — bölüm bölüm kayan kişisel özet, her sayı hesabın kendi verisinden; tutar yok. Oturum ister, dizine girmez) · `/analizlerim` (kendi topluluk yazıların ve Claude ile ürettiğin kayıtlı raporlar; rapor kartında görüş, puan, vade ve Rapordan Bugüne fiyat değişimi, kart raporu `/claude/[symbol]?rapor=` ile açar; menüde yalnız analiz erişimi olan hesaplarda, dizine girmez) · `/risk-masasi` (Risk Masası: kişiye özel portföy ve rejim ekranı — rejim kartı, pozisyon kartları, ana göstergeler, geriye dönük test ve kullanıcının kendi kuralları; kural tetiklenince Web Push (`/api/cron/risk`). Erişimi olmayana başlık dahil 404, menüde yalnız erişimi olana görünür, dizine ve site haritasına girmez; al/sat demez) · `/menu` · `/kvkk` ·
`/hakkinda` (Hakkında ve Metodoloji: kim yapıyor, sayılar nereden geliyor,
yazıları kim yazıyor; gömme kodları da burada)

### Türkiye'den Yatırım

| Rota | Soru |
|---|---|
| `/vergi` | Yurt dışı hisse kazancım için ne kadar vergi: satış kazancı (alış ve satış günlerinin TCMB kuru), Yİ-ÜFE endekslemesi, temettü beyan sınırı, ABD stopajının mahsubu. Hesap tümüyle tarayıcıda; kurallar ve kaynaklar `lib/tax.ts`. Sonuç maliyetten matraha bir şelale ve dilim bandı olarak çizilir; hesap mantığı `lib/tax.ts`te |
| `/araci-kurumlar` | Hangi aracı kurum ne alıyor: ABD tarifeleri yan yana, her hücre kurumun resmî kaynağına ve okunduğu güne bağlı (`content/brokers.ts`); bulunamayan bilgi "Belirtilmemiş" yazar. Kurum önermez, yönlendirme bağlantısı yok |
| `/portfoy/analiz` | Portföyüm ne kadar riskli: sektör dağılımı S&P 500 ile, yoğunlaşma (HHI, etkin pozisyon sayısı), bugünkü ağırlıklarla geçen yılın oynaklığı, betası, korelasyonu ve en büyük düşüşü, kur etkisi, temettü tahmini, bilanço haftaları; sektör fonu senaryosu ve Claude'un risk okuması. Al/sat önermez; tavsiye ve sayı denetiminden geçmeyen metin basılmaz (`lib/portfolio-risk.ts`, `lib/advice-guard.ts`). Oturum ister. Yoğunlaşma ağırlık şeridi ve etkin pozisyon halkasıyla, korelasyon en büyük altı pozisyonun ısı matrisiyle çizilir; tepedeki cümle yalnız ölçüyü söyler |
| `/portfoy` | Neyim var ve lirada ne kazandırdı: pozisyon başına alış günü kuruyla TL maliyet, bugünün kuruyla TL değer, sektör ağırlığı; seansı kanıtlanan kotasyondan günlük değişim; FIFO ile satış kaydı ve Gerçekleşen Kâr/Zarar (dolar ve iki günün kuruyla lira, yıl toplamları; vergi hesaplayıcısına satışlarıyla aktarılır). `?ekle=SEMBOL` ekleme penceresini o sembolle açar (hisse sayfasındaki çanta). Oturum ister, dizine girmez |

### Gömülü Parçalar ve Görseller

`/gomulu/*` sitenin kabuğunun dışında, dizine kapalı ve çerçeveye izin verilen
**tek** yol (`next.config.ts`); gömme kodları `/hakkinda`da.

| Rota | Ne |
|---|---|
| `/gomulu/geri-sayim` | Sıradaki zile geri sayım, Türkiye saatiyle; ana sayfadaki sayacın kendisi |
| `/gomulu/bilancolar` | Haftanın öne çıkan altı bilançosu; satırlar sitede yeni sekmede açılır |
| `/seans-silueti/[tarih]/kart` | Günün paylaşılabilir kartı (1200×630; `?bicim=dikey` 1080×1350; `/seans-silueti/bugun/kart`). `/api` altında değil, çünkü `robots.txt` onu engelliyor ve kart botları ona uyuyor |
| `/bilancolar/hafta/gorsel` | Haftalık bilanço takviminin görseli (`?boyut=yatay\|dikey&hafta=`) |
| `/seans-silueti/[tarih]/gorsel` · `/seans-silueti/[tarih]/minyatur/[tema]` | Günün Posteri'nin paylaşım görseli (1200×630; `?bicim=dikey` 1080×1350) ve arşiv kartının metinsiz SVG minyatürü (`/acik`, `/koyu`) |
| `/paylasim/[dil]/[bolum]` | Bölüm ve sekme önizlemeleri. Örneğin [Temalar](https://aciliszili.com/paylasim/tr/temalar.png) ve [Earnings](https://aciliszili.com/paylasim/en/bilancolar.png) |
| `/gunun-grafigi/[tarih]/gorsel` | Günün Grafiği'nin paylaşım görseli (`?boyut=yatay\|dikey`) |
| `/bilancolar/[symbol]/[period]/hikaye/gorsel` | Analiz hikâyesinin kart görselleri (dikey ve yatay) |
| `/feed.xml` · `/yenilikler/feed.xml` | Mercek ve bülten RSS akışı; Yenilikler'in ayrı akışı |
| `/llms.txt` | Yapay zekâ asistanlarına sitenin haritası, düz Markdown; `/en/llms.txt` İngilizce |
| `/news-sitemap.xml` | Google Haberler site haritası: son 48 saatin mercek yazıları, bilanço analizleri ve bültenleri, iki dil tek dosyada (`lib/news-sitemap.ts`). `robots.txt` ana haritayla birlikte gösteriyor |

### API Uçları

Rutin uçları (`brief`, `mercek`, `analiz`, `teknik`, `grafik`, `hedef`,
`takvim/beklenti`, `takvim/bilanco`, `kurallar` ve `context` eşleri)
`BRIEF_SECRET`, cron `CRON_SECRET`, Verilerimi İndir oturum ister;
genel okuma uçları herkese açık ve IP başına oran sınırlı. AI analizin okuma
ve yazma uçları ayrıca oturum, admin tarafından atanmış erişim ve günlük kota ister.

| Uç | Ne |
|---|---|
| `/api/chart/[symbol]` · `/api/karsilastir` · `/api/endeks` · `/api/day-flow` · `/api/search` | Ekranların istemci tarafı okumaları: bar, toplu bar, endeks paketi, gün akışı, ⌘K arama |
| `/api/takvim` | Tek olayın `.ics` dosyası ("Takvime Ekle"): `?tip=bilanco&sembol=&tarih=` ya da `?tip=olay&slug=` |
| `/api/takvim/akis` | Takvim aboneliği, canlı `.ics` akışı (Google/Apple Takvim): `?tur=makro[&onem=high\|medium\|low]` ekonomik takvim, `?tur=bilanco&semboller=NVDA,AAPL` verilen sembollerin (en çok 40) yaklaşan bilançoları; `dil=tr\|en`. Herkese açık, belirteçsiz; saati bilinmeyen bilanço tüm gün etkinliği. Geçersiz girdi 400, okunamayan takvim 503 (boş takvim değil); `ETag` + bir saatlik paylaşılan önbellek (`lib/ics.ts`, `lib/calendar-feed.ts`) |
| `/api/kur` · `/api/kur/yol` · `/api/kur/endeks` | TCMB günlük kuru (tek ya da toplu gün), iki gün arasındaki USD/TRY yolu (TL ve Reel TL görünümü), EVDS aylık endeksi (Yİ-ÜFE/TÜFE; anahtar yoksa `missing-key`) |
| `/api/health/live` | Canlılık yoklaması (Caddy, mavi-yeşil geçiş): yalnız süreç ayakta mı, veritabanına dokunmaz |
| `/api/health` | Dış izleyici için sağlık: veritabanı yanıt veriyorsa 200, vermiyorsa 503; geciken rutin gövdede `degraded`; sağlayıcı kotası ve son başarılı çekme `providers.usage`ta (süreç belleği). Önbelleksiz |
| `/api/hata` | İstemci hata sınırlarının bildirimi; her durumda gövdesiz 204 |
| `/api/hesap/verilerim` | Verilerimi İndir (`?bicim=json\|csv`); yalnızca oturum sahibi |
| `/api/ai/analysis` | GET: kendi analiz geçmişi ve kota; POST: güncel verilerle yeni Claude raporu. Günlük varsayılan 5, başarısız işte iade, aynı requestId için tek iş |
| `/api/olcum` | Çerezsiz sayfa ölçümü |
| `/api/brief` · `/api/mercek` · `/api/analiz` · `/api/teknik` (+ `/context`) | İçerik rutinlerinin yazma ve geri okuma uçları; `/api/brief/list?from=&to=` yazılmış bültenlerin listesi |
| `/api/hedef` (+ `/context`) | Ortalama analist hedef fiyatı: günlük bülten rutini kaynağıyla toplu yazar, her kalem doğrulanır (`lib/analyst-targets.ts`); GET `?symbol=` son on kayıt |
| `/api/takvim/beklenti` · `/api/takvim/bilanco` | Rutinin takvime yazdığı düzeltmeler: ekonomik olay beklentisi; bilanço tarihi ve penceresi (elle kayıt sağlayıcının önüne geçer, sağlayıcı aynısını söyleyince kapanır — `lib/earnings-overrides.ts`) |
| `/api/kurallar?gorev=` | Rutinlerin ortak kuralları + göreve özgü ek (`content/kurallar/*.md`), `text/markdown`, sürüm `X-Kurallar-Surum` başlığında |
| `/api/cron/daily` · `/api/auth/[...nextauth]` · `/api/debug/providers` | Günlük cron, oturum, sağlayıcı anahtar kontrolü (yalnızca geliştirmede; üretimde 404) |
| `/api/cron/alarmlar` | Alarm taraması (fiyat hedefi + günlük yüzde): 5 dakikada bir, piyasa kapalıyken ya da paket bayatken hiçbir şey yazmaz; tetiklenen alarmı abone cihazlara Web Push ile, tercihi açıp adresini onaylayanlara e-postayla bildirir (`CRON_SECRET`) |
| `/api/cron/haftalik-posta` | Pazar özeti postası: pazar 07:00–11:00 UTC (ilk koşu 10:00 TR) saatte bir, göndermeden önce geçen haftanın bilanço gerçekleşenlerini tazeler; geçen haftanın endeksleri, bilançoları ve öne çıkanları, bu haftanın bilanço ve veri takvimi. Her alıcı defterle sahiplenilir, ikinci koşu yalnız eksikleri tamamlar; günlük bütçe `EMAIL_DAILY_BUDGET` (UTC günü — pazar bütçeye takılanları pazartesi 07:00 UTC telafi koşusu, bütçenin en çok yarısıyla gönderir; tek koşu kilitli) (`CRON_SECRET`) |
| `/api/ai/hisse-notu` | Hisse sayfasının Claude notları: `?sembol=&tur=hareket` (Bu Hafta Neden Hareket Etti — son beş tamamlanmış seans, S&P 500 ve haberler) ve `tur=bilanco` (son 10 günde açıklanan bilançonun kısa notu). Panel görünüme girince istemci ister; botlar ve bilinmeyen sembol geri çevrilir, not sembol + seans anahtarıyla 36 saat önbellekte, günlük çağrı tavanı `INSIGHT_DAILY_CAP` (`lib/stock-insights.ts`) |
| `/api/cron/haberler` | Haber tazeleme + Türkçeleştirme: her gün 05:35, 11:35, 17:35 UTC; piyasa haberlerini çeker, çevrilmemişleri Claude ile çevirir (`ANTHROPIC_API_KEY`, yoksa `CLAUDE_ANALYSIS_API_KEY`; Claude anahtarı yoksa DeepL). Çeviri tabloda kalır (`CRON_SECRET`) |
| `/api/ai/haber-notu` · `/api/ai/veri-notu` · `/api/ai/karsilastirma-notu` · `/api/ai/portfoy-taramasi` · `/api/ai/bilanco-masasi` | Öteki Claude notları: Günün Gündemi ve Bu Haber Ne Anlatıyor (`?tur=gundem`, `?id=`), takvimdeki açıklanmış verinin notu, karşılaştırma ekranının notu, günlük portföy taraması (oturum ister, önbelleğe alınmaz; site sahibine ek olarak kişisel plan), Bilanço Masası (portföyde önümüzdeki/son üç seansta bilanço varsa okur başına günde tek not; masa boşsa Claude çağrılmaz; sahibe bilanço görüşü). Panel görünüme girince istemci ister; botlara kapalı, IP başına sınırlı, ortak Claude bütçesinden düşer |
| `/api/ai/tarama-cumlesi` · `/api/ai/takip-notu` · `/api/ai/hisse-sor` · `/api/ai/portfoy-analizi` | Sayfanın içindeki Claude: düz cümleyle tarama (köken denetimi, 2 KB gövde tavanı), Takip Listem Bugün, Bu Hisseye Sor, portföy risk okuması. Botlara kapalı, oran ve günlük sınırlı, ortak Claude bütçesinden düşer |
| `/api/ai/portfoy-sor` · `/api/ai/portfoy-danisman` | Portföyüne Sor (POST, oturum ister, üyeye günde 5 soru — `lib/portfolio-question.ts`) ve yalnız site sahibine açık portföy danışmanı notu (`lib/portfolio-advisor.ts`) |
| `/api/bulmaca` | Hisseyi Bil: GET günün siluetini, POST tahmini değerlendirip açılan ipucunu döndürür; cevap yalnız oyun bitince |
| `/api/bulmaca/siralama` | Hisseyi Bil günün sıralaması: GET tablo ve okurun sırası; POST saati başlatır (`start`) ya da takma adı yazar (`nickname`); oturum ister |
| `/api/grafik` (+ `/context`) | Günün Grafiği'nin yazma ve geri okuma ucu (`BRIEF_SECRET`); POST yalnız tamamlanmış seansı (kapanış + 20 dk) ve bağlamda geçen sayıları kabul eder |
| `/api/cron/grafik` | Günün Grafiği yedeği: hafta içi 22:30 UTC ve her sabah 11:45 UTC (`deploy/cron-grafik.sh`); son tamamlanmış seansın hiç kaydı yoksa bağlam paketinden şablonla iki dilde yazar (`generatedBy: "auto"`, model yok — `lib/daily-chart-fallback.ts`), rutin gelince üstüne yazılır (`CRON_SECRET`) |
| `/api/bildirimler/sayi` | Başlıktaki zilin okunmamış sayısı; görünürlük ve sayfa değişince, beş dakikada bir sorulur (oturum) |
| `/api/push/yenile` | Service worker'ın `pushsubscriptionchange` olayında aboneliği yenilemesi (oturum çereziyle) |
| `/api/e-posta/ayril` | Tek tıkla çıkış (RFC 8058, `List-Unsubscribe-Post`): yalnız POST, girişsiz, IP başına sınırlı |
| `/api/cron/bilanco` | "Bilanço yarın" hatırlatması: günde bir, tercihi açan hesaplara takip listelerindeki yarınki bilançoları tek bildirimde gönderir (`CRON_SECRET`) |
| `/api/cron/portfoy-ozeti` | Cuma portföy özeti push'u: 05:07 ve 07:07 UTC (salı–cumartesi) ile 18:37 UTC (hafta içi) çağrılır; haftanın son işlem gününün barı kesinleşince (tatil/yarım gün dahil), Türkiye'de gece değilse (23:00–08:00 TR sabaha kayar) tercihi açık ve portföyü olan okura haftalık yüzde + en çok etkileyen pozisyon, tutar yok; tekrarı `push_sends` önler, Claude yok (`lib/portfolio-week-push.ts`, `CRON_SECRET`) |
| `/api/cron/bolunme` | Portföyde hisse bölünmesi düzeltmesi: hafta içi 14:45 UTC (ex günü açılıştan sonra) ve her sabah 11:20 UTC; Alpaca bölünme/birleşme kayıtlarıyla bölünmeden önce girilmiş partinin adedini çarpar, maliyetini böler (toplam aynı), `portfolio_split_marks` tekrarı önler, Claude yok (`lib/portfolio-splits.ts`, `CRON_SECRET`) |
| `/api/cron/risk` | Risk Masası kuralları: 21:40 UTC (kapanıştan sonra) ve 11:15 UTC (FRED gelince) aynı tamamlanmış seansı değerlendirir; kural yalnız tetiklendiği gün Web Push gönderir, e-posta yok (`CRON_SECRET`) |
| `/api/cron/fiyatlar` | Fiyat ısıtma: sunucu cron'u dakikada dört kez çağırır; çekirdek evreni (endeks fonları + dolar hacmine göre en likit hisseler, 800 sembol) normal seansta 15 saniyede, ön seans ve kapanış sonrasında dakikada, piyasa kapalıyken 15 dakikada bir sorar, belleğe ve `quotes_cache`e yazar. Sayfalar fiyatı bellekten ya da veritabanından okur; sağlayıcıya giden istek kullanıcı sayısından bağımsız (gerekçe `lib/quote-warm.ts`, `CRON_SECRET`) |
| `/api/cron/temizlik` | Gece 04:25 UTC: 30 gündür tazelenmeyen `candles_cache` satırlarını siler; üye verisine dokunmaz (`CRON_SECRET`) |
| `/api/cron/olasiliklar` | Olasılıkların günlük anlık görüntüsü: saatte bir çağrılır (`deploy/cron-olasiliklar.sh`), günde bir yazar; seçim gecesi ve Fed saatinde sıklaşır. `KALSHI_API_BASE` isteğe bağlı (`CRON_SECRET`) |

### Yönetim

Kabuğun dışında: `/admin`, `/admin/trafik`, `/admin/uyeler`,
`/admin/icerik`, `/admin/moderasyon` ve detayı `/admin/moderasyon/[id]`
(topluluk yazılarının onay kuyruğu: gövde yayındaki çizimle okunur, onay
okunan sürüme bağlanır, red gerekçe ister), `/admin/ai` (Claude analiz erişimi, kotalar ve token kullanımı),
`/admin/onizleme` (yayındaki bir sayfanın telefonda ve masaüstünde yan yana
önizlemesi; durum adreste, `?yol=&tema=&dil=` — çerçeve yasağı yalnız aynı
köke ve yalnız yöneticiye gevşer, `lib/preview.ts`), `/admin/sistem` (verinin durumu ve son 30 günün hata
kaydı), `/admin/yazilar`, `/admin/yazilar/bulten` ve iki editör
(`/admin/yazilar/mercek/[slug]`, `/admin/yazilar/bulten/[tarih]`). Panel
sekmelerinden **İçerik ölçer, Yazılar değiştirir.** Yetki veritabanında;
yetkisiz istek **404** görür, çünkü "yetkiniz yok" demek panelin varlığını ele
verirdi.

Editörler yazarken önizliyor: gövde yayındaki çizimin kendisiyle sunucuda
çiziliyor, başlık ve giriş tuşa basıldığı an önizlemenin başında değişiyor.
Tarih alanları tarayıcının yerel takvimi yerine sitenin kendi seçicisini
kullanıyor (klavyeyle gezilebilir, aralık dışı günler seçilemez).

---

## Geliştirme

```bash
npm install
cp .env.example .env.local   # değerleri doldur, aşağıya bak
npm run db:migrate           # şemayı DATABASE_URL'deki veritabanına uygula
npm run db:seed              # takvim + tatil + sembol tohumları
npm run build                # ilk kez: route tiplerini üretir
npm run dev
```

**Temiz bir kopyada önce `npm run build` çalıştır.** `PageProps` ve
`RouteContext` tipleri `.next/types` altına üretiliyor; build almadan
`typecheck` onlarca yanlış hata verir.

<details>
<summary><b>Ortam değişkenleri</b></summary>

| Değişken | Zorunlu | Nereden |
|---|---|---|
| `DATABASE_URL` | evet | Etkin veritabanı. Üretimde yerel Postgres (`postgresql://…@127.0.0.1:5432/acilis_zili`); ana bilgisayar `*.neon.tech` ise Neon HTTP sürücüsü, değilse node-postgres (`lib/db-driver.ts`, 4 Aralık 2026) |
| `DATABASE_URL_LOCAL` | sunucuda | Yerel Postgres adresi; `deploy/postgres-setup.sh` üretir (Database → `setup`) |
| `NEON_BACKUP_URL` | sunucuda | Eski Neon adresi = günlük yedek hedefi ve arıza geçişi (`deploy/db-backup.sh`, `db-switch.sh neon`) |
| `DB_READ_ONLY` | hayır | `1` → yazma deyimleri gönderilmeden reddedilir, cron uçları atlar (Neon'a arıza geçişi; `db-switch.sh neon --read-only`) |
| `DB_POOL_MAX` / `DB_STATEMENT_TIMEOUT_MS` | hayır | node-postgres havuzu: süreç başına bağlantı (6) ve deyim süre sınırı (25000) |
| `AUTH_SECRET` | evet | `openssl rand -base64 32` |
| `ALPACA_API_KEY_ID` + `ALPACA_API_SECRET_KEY` | fiyat için | [alpaca.markets](https://alpaca.markets) (paper yeterli) |
| `FINNHUB_API_KEY` | profil/haber için | [finnhub.io](https://finnhub.io) |
| `FRED_API_KEY` | makro için | [fred.stlouisfed.org](https://fred.stlouisfed.org/docs/api/api_key.html) |
| `CRON_SECRET` | üretimde | `openssl rand -hex 32`; cron ucunun `Bearer` anahtarı |
| `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` | bildirim için | `npx web-push generate-vapid-keys`; ücretsiz, üçüncü taraf hesap yok. Yoksa Ayarlar'daki bildirim paneli "bu sunucuda kapalı" der. Anahtar değişirse eski abonelikler geçersizleşir |
| `RESEND_API_KEY` + `EMAIL_FROM` | şifre sıfırlama ve bildirim postası için | [resend.com](https://resend.com) ücretsiz katman (ayda 3.000, günde 100 e-posta); `EMAIL_FROM` doğrulanmış alan adından, ör. `"Açılış Zili <hesap@alanadi.com>"`. Yoksa "Şifremi Unuttum" hiç görünmez |
| `BREVO_API_KEY` · `EMAIL_PROVIDER` | isteğe bağlı | ikinci e-posta servisi (Brevo, günde 300); anahtar tanımlıysa ve `EMAIL_PROVIDER=brevo` ya da Resend anahtarı yoksa posta Brevo'dan gider (`lib/email.ts`) |
| `VAPID_SUBJECT` | isteğe bağlı | `mailto:` adresi; bildirim servisinin sorun olduğunda yazacağı yer. Yoksa site adresi |
| `BRIEF_SECRET` | içerik için | `openssl rand -hex 32`; rutin uçlarının kapısı |
| `NEXT_PUBLIC_SITE_URL` | üretimde | yayın adresi (OG görselleri, sitemap) |
| `AUTH_TRUST_HOST` | üretimde | ters vekil arkasında `true` |
| `SITE_INDEXABLE` | ikinci kopyada | canlıda `true`, ikinci kopyada `false` |
| `SEC_USER_AGENT` | isteğe bağlı | `"Ad e-posta"`; boşsa koddaki varsayılan (`lib/investors.ts` → `secUserAgent`) — 13F, Form 4 ve anlık bilanço bildirimi |
| `DEEPL_API_KEY` | opsiyonel | haber başlığı çevirisi (Claude anahtarı yoksa; `lib/translate.ts`) |
| `ANTHROPIC_API_KEY` | opsiyonel | site içi Claude notları ve haber başlığı çevirisi (yoksa `CLAUDE_ANALYSIS_API_KEY`; `lib/claude-key.ts`) |
| `TRANSLATE_MODEL` | opsiyonel | çeviri modeli (varsayılan `claude-haiku-5-5`, `lib/translate.ts`) |
| `CLAUDE_INSIGHT_MODEL` · `INSIGHTS_DISABLED` | opsiyonel | hisse sayfası notlarının modeli ve acil durdurma (`lib/stock-insights.ts`); günlük tavan `INSIGHT_DAILY_CAP` |
| `CLAUDE_OWNER_MODEL` · `OWNER_DAILY_CALLS` | opsiyonel | site sahibinin danışman yollarının modeli (danışmanla sohbet ve danışman notu) ve pazar özeti yorumunun modeli (varsayılan `claude-opus-5-6`, `lib/claude-models.ts` → `ownerModel`) ve sahibin ayrı günlük çağrı kasası (varsayılan 400, genel tavana yazılmaz; `lib/claude-budget.ts`) |
| `PORTFOLIO_WEEKLY_NOTE_CAP` | opsiyonel | pazar özetindeki portföy notlarının koşu başına Claude tavanı (varsayılan 40, `lib/portfolio-weekly-note.ts`) |
| `WATCHLIST_NOTE_CAP` | opsiyonel | pazar özetindeki takip notlarının koşu başına Claude tavanı (varsayılan 60, `lib/watchlist-note.ts`) |
| `CLAUDE_ANALYSIS_API_KEY` | AI analiz için | sunucuda saklanan ayrı Claude anahtarı; erişim yalnız admin atamasıyla. Kurulum ve prompt: `docs/claude-analysis.md` |
| `CLAUDE_ANALYSIS_MODEL` · `CLAUDE_ANALYSIS_DISABLED` | opsiyonel | varsayılan `claude-sonnet-5-6`; `DISABLED=1` analiz üretimini kapatır |
| `ANALYTICS_SALT` | opsiyonel | ziyaretçi özetinin tuzu; yoksa `AUTH_SECRET` |
| `EVDS_API_KEY` | opsiyonel | [evds3.tcmb.gov.tr](https://evds3.tcmb.gov.tr) → üye ol → profil → API anahtarı; Reel TL ve vergi hesaplayıcısının Yİ-ÜFE endekslemesi. Yoksa ikisi de okuyucuya açık alan bırakır |

E-posta ve Web Push anahtarları (`RESEND_API_KEY`, `EMAIL_FROM`, `VAPID_*`) GitHub Secrets'ta da tutulabilir: tanımlı olanları her deploy sunucudaki `/etc/acilis-zili.env`e yazar, tanımsız olan sunucudaki değerini korur (`deploy/sync-app-env.sh`, yalnız izinli anahtarlar). Deploy beklemeden aktarmak için Actions → "Sync App Env".

Anahtarlar olmadan da uygulama açılır; ilgili kartlar "veri alınamadı" der ve
sayfa çökmez. Kontrol için `/api/debug/providers`. Korumalı uçlar yerelde
secret boşsa açıktır; **üretimde secret yoksa uç 503 döner.**

</details>

<details>
<summary><b>Komutlar</b></summary>

```bash
npm run dev            # geliştirme (3000 doluysa 3001)
npm run build          # üretim derlemesi
npm run typecheck      # tsc --noEmit (önce iCloud kopyalarını temizler)
npm run lint           # eslint
npm test               # birim testleri (tsx --test)
npm run check          # typecheck + lint + test (build'den sonra)
npm run smoke          # duman testi: çalışan bir kopyayı başsız Chrome'la gezer
npm run db:generate    # şema değişti → YENİ migration dosyası
npm run db:migrate     # migration'ları uygula
npm run db:seed        # idempotent tohum (kullanıcı verisine dokunmaz)
npm run db:seed:events # yalnız ekonomik takvim — takvimi tazelemek için
npm run db:studio      # Drizzle Studio
npm run build:favicon  # .ico ve PWA ikonlarını marka işaretinden üret
npm run build:email    # posta bant GIF'i (public/email/hero.gif)
```

</details>

### Doğrulama

1. **`build` + `npm run check`** (typecheck, lint, test): temiz olmadan commit
   yok; aynı denetimler deploy'un kapısı. Commit kancası
   (`.githooks/pre-commit`, `npm ci` kurar) eklenen satırda sır ve geçici
   işaret (`console.log`, `debugger`, `TMP…`) arar.
2. **Birim testleri** (`tests/*.test.ts`, deploy betikleri için
   `tests/deploy/`). Kotasyon tazeliği ve paket
   yaşı, önbellek süreleri, rutin ve teknik yayın saatleri, rutin gecikmesi,
   karşılaştırma ölçeği, gün akışı, mali çeyrek hesabı, rota sahneleri,
   vergi ve kur hesabı, portföy, temettü, Piyasa Nabzı, skor kartı ve
   beklenen hareket, otomatik bağlantı, hata kaydının örtmesi, veri dışa
   aktarımı gibi saf mantığı sınıyor.
3. **Duman testi** (`npm run smoke`, `scripts/smoke.mjs`): çalışan bir kopyaya
   (`BASE_URL`, varsayılan `http://localhost:3000`) başsız Chrome ile gidip
   ana rotaları iki dilde ve iki genişlikte (390, 1280) açar; HTTP kodunu
   (olmayan adres gerçekten 404 mü), konsol hatasını ve yatay taşmayı sorar.
   Bir kontrol düşerse çıkış kodu 1. Kayıt → giriş → favori → hesap silme
   akışı veritabanına gerçek hesap yazdığı için yalnızca
   `SMOKE_ALLOW_WRITES=1` ile koşar. GitHub Actions'ta PR'ın tek iş akışı
   (`.github/workflows/ci.yml`; lint, birim testleri, build ve typecheck'ten
   sonra) her hazır PR'da derlenmiş uygulamayı sırsız ve veritabanısız ayağa kaldırıp testi
   `SMOKE_DEGRADED_OK=1` ile koşar (veri yokken kendi uçlarımızın 503'ü
   sözleşme, hata değil). Bir uyarı kanalı, dağıtım kapısı değil: deploy'u
   bekletmez.
4. **Ölçüm**: başsız Chrome rota × genişlik matrisini (360 / 390 / 768 / 1280 /
   1440) tarıyor; yatay taşma, konsol hatası ve düzen gerçek piksellerle
   ölçülüyor ve sonuç kod yorumuna yazılıyor. Bu betikler `.tmp-*.mjs`
   deseniyle yazılır ve commit'lenmez.

---

## Deploy

Site kendi sunucusunda yayında: [aciliszili.com](https://aciliszili.com).
Tam yol `docs/deploy-vps.md`'de, sunucu dosyaları `deploy/` altında.

1. `main`'e her push **GitHub Actions**'ı tetikler
   (`.github/workflows/deploy.yml`): runner'da build + typecheck + lint +
   birim testleri.
2. Geçerse sunucuda `deploy/update.sh` çalışır. Derlemeden önce
   `deploy/disk-guard.sh` yer açar (Turbopack önbellekleri, ortak
   `fetch-cache`in büyük kayıtları, npm önbelleği); yetmezse neyin yer
   kapladığını basıp derlemeye girmeden durur. Yeni sürüm
   `releases/<zaman>-<sha>` altına derlenir, `current` bağı ancak sağlık
   kontrolü geçince çevrilir. Derleme sürerken canlı sürüm ayakta kalır,
   sağlık geçmezse bağ öncekine döner.
3. Günlük cron (`/api/cron/daily`, hafta içi 10:30 UTC) sunucunun crontab'ından
   tetiklenir. Yüz saniyelik bir bütçesi var; dolarsa kalan adımları atlar ve
   neyi atladığını raporlar. Tahvil (2/5/10/30 yıl) ve VIX kapanışları ilk
   adımda Cboe / U.S. Treasury ve FRED üzerinden önbelleksiz kontrol edilir;
   en yeni gözlem tarihi seçilir, aynı tarihte doğrudan kaynak tercih edilir; başarılı serilerin ekran önbelleği
   geçersizleştirilir, son gözlem tarihleri cron raporuna yazılır. Sayfa
   isteklerinde bu günlük serilerin önbellek süresi 1 saat; aylık makro
   serilerinki 6 saattir. Bu süreler kaynak yayın tarihini değiştirmez.
4. Fiyat alarmı taraması (`/api/cron/alarmlar`) beş dakikada bir aynı
   crontab'dan. Satırların listesi `deploy/cron-install.sh`te; `update.sh`
   her sürümde yeni sürümün kopyasıyla onu çağırıyor ve eksik satırı
   ekliyor.

Migration'lar deploy'da **uygulanmaz**; şema değişikliği GitHub Actions →
"Migrate DB" (`migrate.yml`: önce `check`, sonra `apply`) ile üretim
veritabanına uygulanır.

İkinci bir kopya açılırsa iki kural: **cron tek yerde çalışır** (Finnhub'ın
dakikalık kotası) ve **ikinci kopya indekslenmez** (`SITE_INDEXABLE=false`).

---

## Dizin Yapısı

```
app/
  (app)/             # sayfalar: bugün, piyasalar, şirketler, hisse, karşılaştır,
                     #   takvim, bilançolar, teknik, mercek, rehber, bülten, haberler, hesap
  admin/             # yönetim: kabuğun dışında, yetkisizde 404
  actions/           # sunucu eylemleri: auth, takip listesi, içerik, profil ikonu
  api/               # okuma, rutin (brief, mercek, analiz, teknik, grafik, hedef,
                     #   kurallar + context), ai notları, cron; liste: § API Uçları
  gomulu/            # başka sitelere gömülen parçalar: kabuğun dışında, dizine kapalı
  seans-silueti/[tarih]/kart/  # günün paylaşılabilir görseli
components/
  article/           # ArticleBody: ::: blok ailesi burada çizilir
  brand/             # BellMark (marka işareti) · AvatarIcon (profil ikonları)
  ink/               # InkCanvas, açılış, yükleme ve sahne yerleşimleri
  motion/            # görünüme girme sistemi, logo uçuşu, sayfa geçişleri
  layout/            # AppShell, başlık, alt sekme çubuğu, piyasa şeridi, arama
  today/             # geri sayım, gün akışı, bülten, kolon doldurucu
    home/            # ana sayfanın panelleri (yeni panel buraya)
  markets/           # karşılaştırma, ölçek çubukları, piyasa nabzı, fon panoları
  earnings/report/   # bilanço analizi sayfasının panelleri
  earnings/week/     # haftalık bilanço takvimi
  glossary/ themes/ tax/ portfolio/ calendar/ macro/ seo/
  stock/ stories/ technical/ watchlist/ auth/ ui/
lib/
  ink/               # mürekkep motoru (engine) + sahneler (scenes) + rota haritası
  market-hours.ts    # ET↔UTC, seans durumu, önbellek süreleri
  session-clock.ts   # dile göre birincil saat dilimi (TR/NY)
  content-write.ts   # içeriğin tek doğrulama ve yazma yolu
  compare.ts         # karşılaştırma ekranının ortak sözleşmesi
  technical*.ts      # teknik analiz: semboller, göstergeler, yazma yolu
  avatars.ts         # profil ikonu ve renk anahtarları
  providers/         # alpaca (+ kurumsal işlemler, opsiyon) · finnhub (+ derinlik)
                     #   · fred · tcmb (+ arşiv) · evds · fx-history
  tax.ts             # vergi kuralları, yıllık eşikler ve kaynakları
  fx.ts              # TL ve Reel TL çevirisi (saf)
  autolink.ts        # yazı gövdelerinde sözlük ve sembol bağlantısı
  i18n/              # tr + en sözlükleri (en, tr tipinden türer)
content/guide/       # rehber yazıları: meta + tr + en
content/glossary/    # sözlük: meta + tr/ + en/ (kategori başına dosya)
content/themes.ts    # tematik listeler (elle bakılır)
content/compare-pairs.ts  # küratörlü karşılaştırma çiftleri (elle bakılır)
db/seed/             # tatiller, ekonomik takvim, semboller, endeks bileşimleri
content/kurallar/    # rutinlerin ortak yazım kuralları (/api/kurallar okur)
docs/                # rutin prompt'ları (canlı kopya), deploy, durum, arşiv
drizzle/             # migration'lar: elle düzenlenmez, yenisi eklenir
tests/               # birim testleri (tsx --test)
scripts/smoke.mjs    # duman testi (npm run smoke)
```

---

## Bilinen Sınırlar

- **Fiyatlar 15 dakika gecikmeli.** Alpaca'nın ücretsiz katmanı konsolide
  tape'i (SIP) gecikmeli veriyor; ekranda damgalanır.
- **Endeksler ETF üzerinden izlenir** (SPY/QQQ/DIA/IWM) ve arayüzde yazılır.
- **Dünya piyasaları MSCI ülke fonları üzerinden.** Yön aynı, yüzde kur ve
  seans farkıyla ayrışabilir.
- **Emtia ve kripto fon üzerinden izlenir** (GLD, SLV, USO, UNG, CPER, DBA,
  IBIT, ETHA). Ücretsiz sağlayıcıların hiçbirinde canlı emtia spotu yok; fon
  vadeli sözleşme ya da fiziki varlık taşıdığı için yüzdesi spottan
  ayrışabilir (özellikle USO ve UNG'de vade yenileme maliyeti). Panel künyesi
  bunu yazar.
- **Tek tek analist not değişiklikleri yok.** Finnhub'ın ilgili uçları
  ücretsiz katmanda 403 dönüyor; ekranda aylık dağılım ve değişimi var, tek
  tek notlar uydurulmuyor. Ortalama hedef fiyat sağlayıcıdan değil, günlük
  bülten rutininin kaynağıyla yazdığı değerden gelir (`/api/hedef`,
  `lib/analyst-targets.ts`).
- **Opsiyon verisi gösterge beslemesi** (`indicative`): OPRA'nın kendisi
  değil, ondan türetilmiş kotasyon. Beklenen hareket bu yüzden geniş alış-satış
  aralıklı kontratları eler ve künyesinde bunu söyler.
- **Geçmiş bilanço tarihleri ücretsiz katmanda yok.** Beklenen hareketin
  "geçmiş rapor ertesi hareket" ortalaması yerel takvim tablosundan (Temmuz
  2026'dan beri birikiyor) ve analiz kayıtlarından besleniyor; veri
  biriktikçe görünür, en az iki ölçüm olmadan ortalama yazılmaz.
- **Reel TL ve Yİ-ÜFE endekslemesi `EVDS_API_KEY` ister.** Anahtar yoksa
  Reel TL düğmesi basılmaz, vergi hesaplayıcısı Yİ-ÜFE değerlerini okuyucudan
  ister. FRED'deki Türkiye TÜFE serisi Nisan 2025'te kesiliyor; o yüzden
  kaynak EVDS.
- **Bilanço saatleri yaklaşık.** Sağlayıcı yalnızca pencereyi veriyor.
- **Ekonomik takvim tohumlanır** ve FRED'in yayın takvimiyle ileriye uzatılır.

---

<div align="center">

Kişisel bir proje. **Yatırım tavsiyesi değildir.** Veriler üçüncü taraf
sağlayıcılardan gelir, gecikmeli ya da hatalı olabilir; ekrandaki hiçbir sayı
bir alım satım kararının tek dayanağı olacak şekilde tasarlanmadı.

[aciliszili.com](https://aciliszili.com) · [Ahmet Akyapı](https://ahmetakyapi.com)

</div>
