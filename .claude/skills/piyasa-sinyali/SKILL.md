---
name: piyasa-sinyali
description: Bir dil modelinin piyasa metnini (haber, bilanço, KAP/SEC belgesi, analist notu) okuyup puan, sinyal, yorum ya da al/sat görüşü ürettiği her özellikte kullan — tasarlarken, istemini değiştirirken, sonucunu "işe yarıyor" diye sunmadan önce. Modelin işi okumak ve puanlamaktır; büyüklüğü, riski ve emri kod belirler. "Haber skoru", "duygu analizi", "sinyal", "AI analist", "backtest", "isabet oranı", "bu model para kazandırır mı" dendiğinde ve Açılış Zili'nin site içi Claude yollarında.
---

<!-- Tek kaynak dev-starter deposu: machine/skills/piyasa-sinyali/SKILL.md. Değişiklik orada yapılır, buraya kopyalanır. -->

# Piyasa Sinyali — Model Okur, Sayılar Karar Verir

Bir sohbet botuna "yarın yükselir mi" diye sorulunca iki saniyede akıcı bir
cevap gelir. Analiz gibi durur ama modelin pozisyonu, geçmiş kaydı ve yanılma
bedeli yoktur. Model yine de değerlidir: insanın okuyamayacağı kadar metni
okur, yorulmaz, aynı kuralı on bin belgeye uygular. Bu skill, modeli o işe
koşup sonucu küçük sayılarla ölçmenin yöntemidir.

Kaynak: dışarıdan gelen bir yapay zekâ ile işlem rehberi (19 Aralık 2026,
Ahmet paylaştı); sayılar oradaki örneklerdir, piyasa verisi değildir.
Yatırım tavsiyesi değildir; üyeye yön veren metin projenin tavsiye
denetiminden geçer (Açılış Zili: `lib/advice-guard.ts`).

## 1. Modele İş Ver, Kehanet Değil

Zincir dört halkadır: veri → sinyal → risk → emir. Model ilk ikisinde güçlü,
son ikisinde tehlikelidir.

| Halka | Kim | Neden |
|---|---|---|
| Veri | Model okur | Okumanın doğru cevabı vardır, denetlenir |
| Sinyal | Model puanlar | Sabit ölçekli sayı test edilebilir |
| Risk | Kod karar verir | Büyüklük formülle, duyguyla değil |
| Emir | Kod gönderir | Sınırlar modelin dokunamadığı kodda |

Kural: modele ne alınacağını sorma; okut, sırala, puanlat, sonra puanın bir
şey öngörüp öngörmediğini test et. "Fiyat nereye gider" denetlenemez;
"bu 500 başlığı sırala" denetlenir.

Araç seçimi: metin dil modeline, sayı tablosu küçük modele (kural, ağaç).
Önce işi yapabilecek en basit araç. İyi kurulum çoğu zaman ikisini birleştirir:
dil modeli metni sayıya çevirir, basit kural o sayıyı fiyat, hacim ve
oynaklıkla karıştırır.

## 2. Metni Sayıya Çevir

Görüş test edilemez, sayı edilir. Sabit ölçek, sabit biçim, bir seferde tek
belge:

```text
Bu metni {varlık} için −2 ile +2 arasında puanla. Yalnız metni kullan.
Varlık geçmiyorsa 0 döndür. Dört alan döndür: score, relevance (0–1),
novelty (0–1) ve kanıt olarak metinden birebir bir alıntı.
```

- `sinyal = puan × ilgi × yenilik`. Dünkü haberin +2'si sıfıra yakındır.
- **Alıntı ucuz yalan dedektörüdür**: kaynağı düz kodla ara; yoksa model
  uydurmuştur, puan çöpe. (Açılış Zili'nin "çıktıdaki her sayı girdide
  geçmeli" kuralı — `lib/ai-grounding.ts` — aynı fikrin sayı hali.)
- İstemi, model sürümünü ve her puanın zamanını kaydet. İstemde bir kelime
  değişince yeni bir sinyalin olur, eski test onu kapsamaz: tek ölçek, tek
  istem, tek model sürümü; biri değişirse test baştan başlar. (Projede istem
  değişince önbellek anahtar sürümü de artar.)

## 3. Kâr Etmeden Önce Başabaş

Kazanç W, kayıp L, maliyet c (komisyon + makas + kayma), isabet p:

```text
EV        = p·W − (1 − p)·L − c
başabaş p = (L + c) / (W + L)
```

%1 kazanç, %1 kayıp, %0,10 maliyetle gereken isabet %50 değil **%55**'tir; o
beş puan her botun asıl rakibidir. %65 isabetli bot, kaybı kazancının iki
katıysa para kaybeder. Kural: bir şey kurmadan başabaşı hesapla; model
kâğıt üstünde geçemiyorsa orada dur.

## 4. Model Geleceği Okumuş Olabilir

Model, eğitim kesim tarihine kadar olan metinle eğitildi. O tarihten önceki
haberle test edersen hikâyenin sonunu biliyor olabilir: tahmin etmiyor,
hatırlıyor.

- Yalnız eğitim kesiminden **sonraki** sonuçlar sayılır; öncesi alıştırmadır.
- Adları, sembolleri ve tarihleri gizleyip testi yinele. Ad gidince avantaj
  gidiyorsa ezberdi.

## 5. On Cevap On Görüş Değildir

Aynı soruyu on kez sormak gürültüyü biraz azaltır ama koşular tek beyni
paylaşır. Hataların korelasyonu ρ ise `n_etkin = n / (1 + (n − 1)ρ)`;
ρ = 0,7'de on koşu ≈ 1,4 görüş. Aynı modelde tartışan beş ajan da öyle.
Tekrarlı koşuyu emin olmak için değil, **belirsiz vakayı bulmak** için kullan:
koşular bölünüyorsa metin belirsizdir, atlamak bedavadır. Gerçek ikinci görüş
farklı veriden gelir.

## 6. Güvenine Güvenme — Kalibre Et

"%90 eminim" bir sıklık değil, bir ifadedir. Geçmiş çağrıları beyan edilen
güvene göre grupla, her grubun gerçekte ne sıklıkla tuttuğunu say (örnek:
90 diyen grup %60 tuttu). Beyan edilen sayının yerine ölçüleni koy ve
başabaş formülüne onu ver. Büyüklük her grubun ölçülen isabetinden gelir;
beyan edilen güven yalnız bir etikettir.

## 7. Zamana Göre Böl, Asla Karıştırma

Satırları karıştırıp test etmek makine öğrenmesinde olağandır; piyasada
yarını düne sızdırır. Geçmişte eğit, sonraki blokta test et, ileri kaydır
(walk-forward). İki blok arasında en az bir işlem tutma süresi kadar **boşluk**
bırak; yoksa eğitimde açılan işlem testte kapanır ve cevabı taşır. Tek bir
karışık satır girdiyse sonucu at.

## 8. Fazla Girdi, Fazla Yanılsama

Her ek girdi modele gürültüyü ezberlemenin bir yolunu daha verir (saf rastgele
50 girdiyle eğitim verisinde Sharpe 6,5, yeni veride ≈ 0). Girdiyi ancak neden
çalışması gerektiğini tek cümlede söyleyebiliyorsan ekle; yalnız yeni veride
yargıla.

## 9. Aptal Bir Tabanı Yen

%54 isabet kanıt gibi görünür; önce önemsiz bir yöntemin aynı günlerde ne
aldığını sor. En az üç taban: yazı tura, al-ve-tut, on satırda yazılabilecek
en basit kural (ör. iyi/kötü kelime sayımı → %53,5). Ham puanı değil, en iyi
tabanın üstündeki **farkı** raporla; fark sıfırsa tabanı kullan.

## 10. Küçük Avantaj, Çok Bahis

Bilgi katsayısı (IC) puanla sonraki getiri arasındaki korelasyondur; gerçek
değerler küçüktür, 0,05 zaten iyidir. `IR ≈ IC × √N` (N: yılda bağımsız
bahis). Modelin yeri burası: insan on varlığı dikkatle izler, model bini her
gün aynı küçük avantajla puanlar. Ama birlikte hareket eden elli varlık elli
değil bir bahse yakındır. Kusursuz tek çağrı arama; gerçekten farklı bahislerde
tekrar eden küçük avantaj ara.

## 11. Hız Pahalıdır

Fiyat hareketi zamanın kareköküyle büyür, maliyet sabit kalır. %50 yıllık
oynaklık ve %0,10 maliyette maliyet, hareketin 1 dakikada %145'ini, 1 günde
%4'ünü yer. Model saniyelerle cevap verir; mikrosaniye yarışını kazanamaz.
Saatler ya da günler süren tutma süreleriyle başla; ölçülen maliyet yer
bırakınca hızlan.

## 12. Büyüklük Oynaklıktan, Frenler Dışarıda

- `pozisyon = hedef oynaklık / varlık oynaklığı` (%10 hedef, %50 oynaklık →
  hesabın %20'si; oynaklık iki katına çıkınca pozisyon yarıya iner). Yönü
  model seçer, büyüklüğü formül; kendinden emin bir paragraf pozisyonu asla
  büyütmez.
- İşlem yapabilen ajan sayıyı yanlış okuyabilir, emri tekrarlayabilir ya da
  bir web sayfasına gizlenmiş düşmanca cümleye uyabilir. "Dikkatli ol" diyen
  istem bir kontrol değildir. Akış: **model önerir → sabit kod denetler →
  borsa**; reddedilen kaydedilir.
- Sınırlar modelin düzenleyemediği kodda: en büyük pozisyon, günlük kayıp
  durdurma, saatte emir sayısı, izinli varlık listesi, çekim yetkisi **yok**.
  Anahtarlar işlem yapabilir ama asla para çekemez.

## 13. Hatalar Çarpılır

Okuyan, düşünen, araç çağıran ve emir veren ajan bir zincirdir; her adım q
olasılıkla doğruysa k adımın hepsi `q^k`. %95'lik on adım yalnız %60 eder.
Daha iyi istem az, daha az adım çok kazandırır; adımlar arasında zinciri
durduran bir kontrol de öyle. Düz kodla değiştirilebilen her adımı kes; geri
kalanı emir çıkmadan denetle.

## 14. Her Avantaj Söner

Başkaları aynı deseni bulur, sağlayıcı modeli günceller, piyasa değişir.
100 işlemde şans tek başına isabeti ±10 puan oynatır; %55'ten %50'ye düşüşü
makul güvenle görmek ≈ 620 işlem ister. Çıkışı ilk gün yaz: botu kapatan
düşüş ya da isabet eşiği. Sonra onunla pazarlık etme.

## 15. İyi Bot Bozuk Görünür

Gerçek avantajı olan bot da (%58 isabet, maliyet sonrası %0,90 kazanç / %1,10
kayıp) 500 işlemlik simülasyonlarda 20'de bir −%8 biter; medyan en kötü düşüş
%15'tir. Aynı avantaj dâhi de çöp de görünebilir. Kötü her haftadan sonra
istemi yeniden yazıyorsan şansa uyduruyorsun. Canlıya çıkmadan kötü koşuları
simüle et; sistemi canı yandığında değil, o aralığın dışına çıktığında değiştir.

## 16. Gerçek Büyüklükten Önce Dört Basamak

Her basamak bir öncekinden yavaş ve kandırması zor:

1. **Backtest** — ucuz ve kolay kandırılır; kötü fikri öldürür, iyisini kanıtlamaz.
2. **Kesim sonrası** — model bu cevapları hatırlayamaz; ilk dürüst test.
3. **Kâğıt üstünde işlem** — gecikme, kesinti ve bozuk veriyi gösterir; gerçek dolumu göstermez.
4. **Küçük gerçek para** — gerçek dolum, gerçek ücret, gerçek sinir; hepsini sınayan tek basamak.

Birer basamak çık; bir basamak düşerse in, atlama.

## Bütün Sistem Tek Sayfada — Kontrol Listesi

Metin → Puan → Test → Sınır → İşlem; her sonucu kaydet, yeniden puanla.

- [ ] Model dar bir okuma işi ve sabit ölçek aldı; istem ve sürüm kayıtlı.
- [ ] Test yalnız eğitim kesiminden sonra, zamanda ileri, boşluklu, adlar gizli.
- [ ] Gerçek maliyet düşüldü; ölçülen isabet başabaşla karşılaştırıldı.
- [ ] Üç tabana karşı fark raporlandı (ham puan değil).
- [ ] Büyüklük oynaklıktan; sınırlar modelin dokunamadığı kodda.
- [ ] Her puan ve sonuç kayıtlı; ilk gün yazılan seviyede kapat.

Çoğu bot için en iyi yükseltme daha akıllı model değil, **hiçbir şey yapmama
iznidir**: yalnız en güçlü puan grubunu tutmak, %54 isabetli ve maliyet
sonrası −%0,02 kaybeden botu %58 isabetli, +%0,06 kazanan bota çevirir.

## Projeye Uygularken

- **Açılış Zili** (`.claude/rules/site-ici-claude.md`): notlar yazma
  katmanıdır, işlem yapmaz; bu skill'den gelen kısıt (1) her puanlı/sinyalli
  çıktıya alıntı ya da sayı kanıtı, (2) istem + model sürümü önbellek
  anahtarında, (3) "AI analist" görüşü üyede tavsiye denetiminden geçer, sahip
  istisnasında seviyeler yalnız sunucu hesabından. Yeni bir "isabet" ya da
  "sinyal başarısı" gösterilecekse taban farkı ve örneklem boyu yanında yazar.
- **Yeni finans projesi**: önce başabaş ve taban tablosu, sonra özellik.
  Gerçek para akışı açılacaksa 12. bölümün sınır tablosu koddan önce yazılır
  ve ayrı onay ister (`AGENT_PROTOCOL.md` → Onay Noktaları).
