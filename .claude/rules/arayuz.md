---
paths:
  - "app/**/*.tsx"
  - "app/**/*.css"
  - "components/**"
  - "lib/ink/**"
  - "lib/article-blocks.ts"
  - ".impeccable/**"
---

<!-- Yol kapsamlı kural: eşleşen bir dosya okunduğunda/düzenlendiğinde yüklenir. Kaynak: kök CLAUDE.md'den taşındı (8 Kasım 2026); kural metni aynen korundu. -->

## Ekran Düzeni: Her Ekranda Aynı Sıra

1. **Başlık** — `PageHeader`: ad, tek cümle açıklama, sağda tek denetim.
   **Üst künye/kicker YOK** (sahibinin isteği, 9 Ekim 2026: "hem okunmuyor
   hem kötü görünüyor"). Başlığa ait bilgi (tarih, kurum, kategori) başlığın
   ALTINA iner. Gerekçe `components/ui/primitives.tsx` → `PageHeader`.
2. **Künye/seçim şeridi** — şirket kimliği, seçili semboller, kapak.
3. **Ana görsel** — tek grafik/harita; ikincisi ölçü ızgarasının altına.
4. **Ölçü ızgarası** — yan yana ölçüler AYNI HATTA biter; birim sayıdan
   kopmaz (`MONEY_GAP`, `tieFigures` — `lib/utils.ts`).
5. **Metin** — yorum, değerlendirme, senaryo.
6. **Künyeler/uyarılar** — panelin İÇİNDE, hairline ile ayrılmış düz
   paragraf; uyarı için yeni kutu açılmaz.
7. **`DataStamp`**, sonra **`GuideHint`**.

- **Her panelin `h2`si var** — kalıp `PanelHeader` (kutu değil, ton).
- **Karşılaştırılan büyüklük bir de ÇİZGİ olarak okunur**
  (`components/markets/CompareScale.tsx`). Çubuk büyüklüktür, yargı değil:
  renk yalnız işaretten gelir; karşılaştırılamayan ölçüde (farklı hisse
  fiyatları) çubuk HİÇ basılmaz.
- **Tablo telefonda YATAY KAYMAZ** (sahibinin sözü, 10 Kasım: "listeleri
  kaydırmadan kullanalım, kompakt olsun, yeterli bilgi gözüksün; tablolar
  sağa sola kaymasın"). Üç düzen: < 640 kompakt liste satırı (kimlik + en
  önemli iki sayı + kalın çubuk; sıralanan ölçü öne çıkar — `phoneSlots`;
  sıralama başlık satırı yerine `BoardSortMenu`; satırın tamamı ayrıntı
  sayfasına gider), 640–1023 yalnız sığan sütunlarla tablo,
  ≥ 1024 tam tablo. Her kırılımda tablo kabında `scrollWidth − clientWidth`
  ≤ 1 ölçülür. Sığmayan tablo `table-fixed` ile kaba zorlanmaz (değer komşu
  hücreye biner); sütun düşer. Kaydırma yalnız tablo olmayan şeritlerde
  (çip/sekme, grafik, zaman çizelgesi) kalır. Eski "taban genişlik +
  kaydırma + sabit etiket sütunu" kuralı bu tarihte kalktı.
- **Büyük sayfalar panellere bölünür**, yeni panel kendi dosyasında:
  `app/(app)/hisse/[symbol]/_panels/`, `components/today/home/`,
  `components/earnings/report/`.

## Düzen: Ölçmeden Değiştirme

- Boşluk/yerleşim kararı tahminle verilmez: ölç, değiştir, **ölçümü yoruma
  yaz**. Kalıcı tarama `npm run smoke` (390/1280, iki dil); geçici ölçüm
  betikleri `.tmp-*.mjs` (gitignore'da, commit'lenmez). Yatay taşma düzenli
  kontrol edilir.
- **Başsız Chrome CSS animasyonunu yanlış yakalar:** `el.screenshot()` çalışan
  `animation`ı başa sarılmış karede çeker (10 Ekim, sektör silueti basık
  göründü). Yerleşimi `prefers-reduced-motion: reduce` taklidiyle ya da
  `headless: false` ile çek; animasyonu sayıyla (`getAnimations()`) doğrula,
  görüntüyle değil.
- **İki kolona `justify-between` konmaz** — fark panel aralarına dağılır,
  aralık öteki kolonun boyuna bağlanır. Aralık hep `gap-5`.
- **Boşluk esnetilmez, doldurulur** — iki yönlü: sunucu tavan kadar satır
  basar, fazlası `hidden` + `data-fill`; `components/today/FillColumn.tsx`
  kısa kolonu ölçüp sığanı açar. JS kapalıyken taban liste kalır.
- **Kolonun dibi kutusunun dibi değil, SON ÇOCUĞUN dibi** (ızgara satırı
  kolonları eşit gerer). Aynı nedenle gözlemci kolonu değil PANELLERİ izler;
  yoksa sonradan inen panelde `ResizeObserver` hiç ateşlenmez.
- **Kökte `:has()` yok** — `html:has()` her DOM değişikliğinde tüm belgeyi
  yeniden hesaplatır (geri sayım saniyede bir). Sayfa kendisi basar ya da
  `<html>` özniteliği taşır (bkz. `app/admin/layout.tsx`).
- Mobilde sabit katmanlar `env(safe-area-inset-*)` taşır (`viewport-fit=cover`).

## Ortak Dil (1 Ocak 2027)

Sahibinin sözü: "çok karışık duruyor, hiç premium bir hissiyat yok; Apple,
Google nasıl yapardı diye düşün". Karışıklık taşmadan değil çeşitlilikten
geliyordu. Aynı rol her ekranda aynı biçimi alır; sayım
`.claude/skills/gorsel-tur/dil.mjs`:

- **Başlık:** telefonda her bölüm ve kart başlığı 22/500 (`h2.text-lead`,
  `--section-title`), altında en çok bir künye satırı (13, `text-muted`).
- **Devamı:** başka sayfaya giden `PanelLink`, oksuz düz metin; yerinde açan
  `FoldToggle` görünümü (14/500 mavi metin + chevron). "+", çerçeveli ya da
  haplı "devamı", metnin yanında ↗/→ yok. Dolu mavi buton ekranda bir tane.
- **Kutu içinde kutu yok:** kart içi ayrım boşlukla ya da tek saç çizgisiyle.
  Kartsız bölümün telefonda üst çizgisi olmaz.
- **Liste satırı** 56–64 piksel: logo 36–40, iki satır, sağda sağa yaslı
  sayı. Yön ya hapla ya renkli sayıyla; kartta tek hap çeşidi.
- **Özet önce:** kart tek cevabı verir, ayrıntı katlanır; aynı sayı sayfada
  bir kez. Açıklama paragrafı tek cümleye ya da katlamaya iner (tavsiye
  uyarısı ve veri künyesi kaybolmaz).
- **Sayfa boyu ölçülür:** telefonda ana sayfa ve şirket sayfası ~8.000,
  `/piyasalar` ~5.000 piksel. Yeni panel eklerken bir şey katlanır.
- **Renk kahramanda kalır:** sakinleştirirken ekranın tek kahramanı marka
  mavisini korur (geri sayım `--count-gradient`; "biraz renk eksik gibi").
- **Bölüm başlığı mavi degrade, kart içi ad mürekkep** (2 Ocak 2027, "başlıklar
  daha vurgulu ve mavi gradient olmalı"): `h2` her puntoda `--display-gradient`
  (telefonda 22), `h3` sıkı degrade ya da düz. Vurgu ağırlıktan gelmez.
- **Manşet ile metin ayrı yüzeyde:** okuma kartında başlık kendi zemininde
  (Mercek `.cover`, bülten `.head`) ya da gövdeden belirgin büyük (`.lede`);
  özet altında, kart zemininde.
- **Telefon kahramanı tek eksen:** zil yayı (`BellArc`) → başlık → sayaç →
  cümle, ortalı. Yaya ikinci bir zaman çizelgesi eklenmez.

## Öne Çıkan Sayı ve Ölçek (29 Aralık 2026)

Sahibinin sözü: "her satır her detay her kart section çok görsel olmalı,
alanları doğru kullanmalı, gerekli kısım ön plana çıkmalı" ve "tekrar tekrar
bakmaya gerek duymadan". Yeni ya da değişen her kart bu listeden geçer:

- **Kart tek soruya cevap verir, cevap en büyük puntodur.** Hareket kartında
  yüzde (26–28), fiyat ikinci (15–18), ad 14–15, künye 13. Aynı kartta iki
  sayı aynı boyda durmaz. Örnek: `components/today/IndexLive.tsx`.
- **Yüzde sayının yanında, sığmazsa altında** (sahibinin sözü: "yüzdesel
  değişim alt satıra kayıyor, yer varsa başlığın yanında yazabilir"): fiyat ile
  değişim tek sarma satırıdır (`flex-wrap`), kolon akışı yüzdeyi zorla alta
  indirmez. Örnek: `components/markets/IndexCover.module.css` (`.quoteLine`).
  Seçici ve oklar da başlığın yanında durur, uzun başlık kalan yere sarar.
- **Logosuz harf karoları üst üste binmez** (harf örtülür); bindirme yalnız
  gerçek logoda.
- **Saat okunur:** TR saati 32, New York 20; zil karosunda 24
  (`LiveClock.module.css`, `BellLedger.module.css`). Tablette 26 / 14; telefonda karşılamada
  yalnız NY saati küçük durur (19 Aralık kararı sürüyor).
- **Alan dolar, boşluk ayırır.** Kart uzarsa çizim uzar (`flex:1`, `max-height`
  yok); boş günün, eksik verinin hakkı tek satırdır; tek kalan karo satırı
  kaplar. Boş hücre ve ortası boş satır hatadır.
- **Sayının yanında çizimi vardır** (eğri, şerit, kulvar, halka) ama çizim
  yalnız elde olan veriden: veri yoksa süs çizgisi konmaz.
- **Renk görünen sayıdan gelir:** "%0,0" nötrdür. Bir kartta yüzde, şerit ve
  çizgi aynı yönü söyler (`shownDirection`). Kahraman yüzdede işaret yeter,
  ayrıca ok konmaz; satır içindeki `ChangePill`in oku kalır.
- **Değişim hapı üç boy** (`ChangePill`): `sm` sık listede, `md` satırda,
  `lg` hap kartın cevabıysa.
- **Punto basamakları:** `tiny` 13 künye · `small` 14 ikincil · `base` 15
  gövde · `read` 16 okuma · `lead` 18 · `title` 21 · `heading` 25. Modülde px
  yazılan metin aynı basamaktan, kahraman sayı 20–32 arası; ağırlık 400/500/600.
- **Boşluk basamakları:** 4 · 8 · 12 · 16 · 24 · 32. İlişkili iki öğe arası ≤ 8,
  kart içi bloklar 12–16, kartlar arası 20 (`gap-5`).
- **Koyu temada katman AÇILIR** (sayfa → panel → iç yüzey), açıkta iç yüzey
  soğuk griye iner. Etkileşim mavisi iki temada da gerçek mavidir (#2453c6 /
  #8fb4ff); gri-maviye dönülmez. Palet `lib/theme-palette.ts` ile
  eş, kontrast `tests/theme-contrast.test.ts` ile denetlenir.

Dayanak (sistemlerin kendi belgeleri, 29 Aralık 2026'da okundu): gövde 14–16 ve
künye 12 (IBM Carbon, Atlassian, GitHub Primer); büyük ölçü 28/32 yarı kalın ya
da kalın (Atlassian "metric"); "en önemli veri en yüksek kontrastı ve en geniş
alanı alır" (Carbon dashboards); koyu temada her katman bir kademe açılır
(Carbon themes); renk tek işaret olmaz, metin 4,5:1, çizim 3:1 (Atlassian,
Cloudscape, Stripe); 2 px sparkline, eksensiz (Tremor). Ölçü disiplini alınır,
görünüş kopyalanmaz: mavi kimlik, zil ve tek font bizimdir.

## Görsel Dil

**Çıta: her ekran Awwwards ödüllü bir ürünün işçiliğinde** (sahibinin
isteği, 30 Ekim: "bir şey yaparken, düzeltirken, eklerken hep görsel olarak
çok iyi şeyler yapmalıyız"). Düzeltme de yeni özellik de "çalışıyor" ile
bitmez: veri bir çizimle okunur (şerit, halka, ölçek, yaprak), renk anlam
taşır, hiyerarşi tek bakışta seçilir, iki temada ve 390/1440'ta ekran
görüntüsüyle bakılır. Yerleşik dil: kart zemini nötr, durum/görüş kartın
tepesindeki 3 piksellik şeritte (teknik ve risk kartları; bilançoda 1 Ocak 2027’de kalktı, sapma çizimi aynı şeyi söylüyor);
noktalı rozet yerine ikonlu hap (`VerdictPill`); uyarı hap yığını değil
ikonlu satır. Arayüz işinde `design-taste-frontend` önce çağrılır (pano
ekranlarında yalnız zanaat kuralları).

Token'lar `app/globals.css` → `@theme inline` (tek kaynak; ölçülmüş
kontrastlar sahibinin makinesindeki `~/dev-starter/knowledge/themes/acilis-zili.md`te
— bulut oturumunda yok, token'a bak).

- **Derinlik tonla**, gölgeyle değil: `surface` → `surface-sunken` →
  `premium-surface`. Panel gölge taşımaz; kenarı üstten ışıklı
  (`--edge-top/side/bottom`, `.edge-lit`). Gölge yalnız merdivende
  (3 Kasım, sahibinin isteği — gerekçe globals.css "GÖLGE MERDİVENİ"):
  `--shadow-raised` rayın içindeki hap, `--shadow-floating` açılır menü ve
  ipucu, `--shadow-overlay` diyalog/⌘K; dolgulu birincil buton
  `--shadow-button`, alan ve ray `--shadow-well`, metin alanı odağı
  `--shadow-focus` (odak çizgisinin YANINA). Katmanlı, negatif yayılmalı;
  tek geniş gölge yazma. Cam, blur, ışıma YOK.
- **Renk anlam taşır, süs değil:** mavi etkileşim, `up`/`down` yön. Veri
  panelinde mavi sayı ya da yeşil başlık gördüysen hata vardır. Hardcoded
  renk yasak.
- **Degrade:** kısa display başlık (`.display-ink`), birincil eylem, marka
  karosu ve bekleme filmleri/sahneleri (21 Ekim, sahibinin isteği). Veri
  panelleri ve gövde metni taşımaz.
- **Grafik dili ince:** kulvar (`--line-soft`) üstünde 5 piksellik şerit,
  sıfır çizgisi `--line-strong`; dolu ağır bloklar "tablo programı" gibi
  duruyor (10 Ekim, sahibinin itirazı — `MarketTexture.module.css`).
- **Tek font** (Schibsted Grotesk, değişken 400–900; 1 Ocak 2027'de bir gün
  Google Sans Flex denendi, sahibi geri istedi: "eski fonta dönelim, sadece
  gereksiz koyu olanları düzeltelim"; gerekçe `app/layout.tsx`). Harf aralığı yalnız iki
  jetondan: `--track-display`, `--track-title`; modülde em değeri yazılmaz.
  İşaret sayıya bitişik ("−%1,06", `SIGN_GAP`). Şirket/fon sembolü ve
  dizin numarası da ana fontta, 500 (sahibinin sözü, 1 Aralık 2026:
  "şirketlerin isminin yazdığı fontu hiç beğenmedim, daha net okunabilsin");
  `--font-mono` yeni kullanım açmaz.
- **Eğri:** her geçiş `--ease-brand` (JS'te `lib/motion.ts` → `EASE_BRAND`;
  `element.animate` CSS değişkenini çözmüyor). Hedefini aşıp geri oturan
  `--ease-spring` / `--ease-spring-soft` YALNIZ tek küçük öğenin geri
  bildiriminde (sayaç rakamı, saat kolu, onay işareti); panel, sayfa ve metin
  girişinde asla. Elle `cubic-bezier(...)` yazılmaz.
  Hangi yardımcıyla, ne zaman: `.claude/rules/hareket.md` (katalog).
- **Display başlığın yanındaki metin 0,12em kalkar.** Degrade başlıklar Ü/İ/Ö
  imleri kesilmesin diye 0,12em yukarı açılıp `translate` ile geri kalkıyor
  (globals.css, "ÜSTTEKİ İMLER"); yanındaki künye 2–5 piksel aşağıda görünür.
  Yanındaki öğeye `translate: 0 calc(<başlık puntosu> * -.12)` ver (örnek
  `components/today/home/MarketTexture.module.css` → `.bandHead`,
  `.partHead`). Başlığa `inline-flex` verme; taban çizgisini içi boş bir
  `::before` imi belirliyor.
- **Görüş hapı tek bileşen:** AL/TUT/SAT her yerde `VerdictPill`
  (`components/ui/VerdictPill.tsx`; yön ikonu, skor varsa mini halka),
  analize giden hap `AnalysisBadge`. Elle `verdictPillClass` hapı yazma.
  Hap/çip SABİT genişlikli sütuna konmaz: sütun `max-content` (gerekçe
  `EarningsToday` → subgrid); sıkışan hap duman testinde düşer.
- **Ortak ölçüler** (10 Kasım tutarlılık denetimi: dört ekranda aynı role
  dört ayrı ölçü vardı). Modülde yenisini uydurma, bunları kullan:
  panel yarıçapı `--radius-panel` (öne çıkan tek yüzey `--radius-feature`);
  paneller arası `--page-section-gap`; kutusuz bölüm başlığı ve metni her
  genişlikte kutulu panelin metin hattından başlar: yatay iç pay
  `--panel-inset` (17, ≥ 640'ta 21; kapak/çerçeve payı ondan türer; sahibinin
  isteği, 29 Kasım: "hepsi aynı padding'le olmalı, tutarlı olmalılar", 1
  Aralık'ta masaüstüne genişledi: "bazı şeyler solda, bazıları ondan biraz
  daha dışarda başlıyor"); panel `h2` `PanelHeader` ölçüsü
  (`text-lead`, 18/500; ana sayfanın ≥1280 ana kolonunda 21, rayda 18),
  küçük kart başlığı 14/500, bölüm başlığı `clamp(25px,2.8vw,36px)`/500,
  ana sayfanın bant başlıkları tek jeton `--section-title` (23–28); display sayı 500–600, harf aralığı `--track-display`;
  ağırlıklar 400 gövde/künye/etiket, 500 ad, sayı, başlık ve eylem, 600 yalnız
  ekranın kahraman sayısı; 700 yok, satırda en çok bir kalın öğe (1 Ocak 2027,
  sahibinin sözü: "gereksiz bir kalınlıkta, göz yoruyor"; Tailwind `semibold`
  ve `bold` = 500, globals.css); metin tabanı 13
  piksel, `text-xs` de 13 (1 Aralık 2026'da 12'den bir kademe büyüdü: "bir tık fontları
  arttırarak daha okunabilir"; basamaklar globals.css → `--text-*`, modülde
  px yazılırsa aynı merdivenden); şerit 5 piksel, uçlar 999, kulvar `--line-soft`, dolgu opak;
  değerin çubuğu ortak sınıflarla — `value-lane` (5) / `value-bar` (8) /
  `value-notch` (2), globals.css → "DEĞER ÇUBUĞU"; modülde kopyası yazılmaz; mini
  grafik çizgisi 2 piksel; halka 6 piksel; etiket çipi 22/12/500 dolgu 8;
  zaman çipi `TimingChip`, değişim hapı `ChangePill`, karne
  `components/earnings/KarneStrip.tsx`; boş değer "–" + `text-muted`.
- **Büyüklük KALIN YATAY ŞERİTLE okunur, nokta/çentik bulutuyla değil**
  (sahibinin sözü, 10 Kasım: "böyle nokta nokta ne anlatıyor anlamıyorum;
  yatayda uzun kalın çizgi seviyorum"). Bir satırın tek bir değeri varsa
  (medyan, değişim, pay) sıfırdan o değere uzanan dolu çubuk çizilir (8
  piksel, yönü renginde; kulvar 5; satırın kahramanıysa 12–14 piksele
  çıkar — `components/themes/ThemeBoard.tsx`). Dağılım çentikleri, onluk eksende nokta,
  düğmeli im gibi okurun çözmesi gereken çizimler kullanılmaz; ayrıntı
  tabloya ya da haritaya gider. Piyasa değeri gibi büyüklükler doğrudan
  YAZILIR (aynı gün, Endeks Bileşenleri). Örnek `components/themes/ThemeStrip.tsx`.
- **Yoğunluk ve tekrar** (28 Kasım, Görsel Tur 3; sahibinin sözü: "bazı
  ekranlarda çok bilgi yoğunluğu var… mavi gradient temayı bozmayalım,
  logolar gözüksün, görsel geçişler olsun, tekrar eden şeylerden
  uzaklaşalım, sağ-sol dengeleri koruyalım"). Uzun liste ilk 5–10 satır +
  yerinde açılan katlama (`FoldToggle` / `ExpandInPlace`); katlıyken başlık
  sayacı yazılmaz, sayıyı anahtar söyler. Aynı künye kartlarda tekrarlanmaz,
  hepsi aynıysa başlık satırına bir kez çıkar (`IndexLive`). Satır vurgu
  zemini (dolu yeşil/kırmızı satır) yok; yön çubukta ve hapta. Aynı "satır +
  çubuk + yüzde" kalıbı bir bölümde yinelenmez; pay yarım ay ölçerle
  (yay `lib/half-arc.ts`, halka 6 piksel, dilim ucu düz), sıra logo
  boyuyla, karne halkayla da okunabilir. En büyük punto sonuca gider
  (bilanço sayfasında "4 Gün Önce" değil EPS sürprizi). Örnekler:
  `components/today/home/MarketTexture.tsx` (`SectorGauge`),
  `components/markets/IndexSelection.tsx`, `QuarterLedger.tsx`
  (`KarneRing` — yalnız bu ekranda; ikinci ekran isterse ortak bileşene
  terfi eder ve `KarneStrip` satırının yanına girer).
- **Görselin etrafında çerçeve yok** — görsel kutunun kendisi
  (`overflow-hidden` + yarıçap). Kenarlık yalnız yer tutucularda.
- **Tema** next-themes değil: `data-theme` + `az-theme` çerezi.
- **Marka işareti tek kaynak** `components/brand/BellMark.tsx`
  (`--mark-*`); `app/icon.svg`, `app/apple-icon.tsx`, `lib/og.tsx` aynı
  sabitleri okur. Mavi degrade karo iki temada aynı.
- `.impeccable/config.json` tasarım denetçisinin istisnalarıdır; yeni
  istisna ancak kod içi karar yorumuna işaret eden bir `reason` ile.

### Yazı Görselleri: `:::` Blokları

- **Yazılarda fotoğraf yok.** Görsel, metinden çizilen `:::` bloklarıdır
  (`stories.image_url` 0004'te eklendi, 0005'te kaldırıldı — `lib/schema.ts`).
  **Tek belgeli istisna:** yatırımcı portreleri (`public/investors/`, özgür
  lisanslı; kaynak ve lisans `lib/investors.ts` → `PORTRAITS`). Yeni fotoğraf
  ancak o kadar sağlam bir lisans kaydıyla.
- Bloklar: `sayilar` · `bar` · `pay` · `akis` · `oncesi` · `zaman` · `grafik`
  + metin kutuları `ornek` · `dikkat` · `ozet` · `tanim`. Kutuda `**Etiket:**`
  ile başlayan satır tanım listesine dönüşür (yapıdır, süs değil).
- **Yeni blok = BEŞ yer:** ayrıştırıcı (`components/article/parse-blocks.ts`
  → `Block`, `parseBlocks`, kutuda `CALLOUT_LABELS`; testi
  `tests/article-parse.test.ts`), çizici (`ArticleBody.tsx`), editoryal stil
  (`components/article/ArticleEditorial.module.css`), rutin prompt'u
  (`docs/claude-rutinler.md` § 3) ve editör çipleri
  (`lib/article-blocks.ts` → `BLOKLAR`; StoryEditor ve topluluk
  PostEditor'ü aynı listeyi basar).
- Mercek ve rehber `variant="editorial"` ile çizilir; KVKK ve panel önizlemesi
  varsayılanla, piksel piksel aynı kalır. Blok rolleri CSS `:has()` ile değil
  TS'te `blockRoles` ile (`parse-blocks.ts`). Okuma ızgarası iki hat:
  yüzeyler 1040'lık kartın kenarında, metin `--read-inset` (36 / 640–767'de 20 / telefonda `--panel-inset` 17)
  içeride. Metni ayrı dar sütuna almak denendi ve geri alındı
  (`components/stories/StoryDetail.module.css`).

### Mürekkep Sahneleri ve Zil

- `lib/ink/scenes.ts` → `INK_SCENES`, `components/ink/`: Canvas 2D, tohumlu,
  deterministik, saf `render(ctx, t)`; hareketi azaltana son kare. Renk
  temadan, mavi degrade dilinde (`--mark-gradient`, `--display-gradient`,
  `--primary*`, `--brass` vurgusu; eski "mavi yok" kuralı 21 Ekim'de
  sahibinin isteğiyle kalktı). Açık temada film açık kalır, koyu temada
  koyu.
- Sahne DÖNMEZ, bir kez oynar — tek istisna `LoadingMark`'ın `ringing`
  döngüsü. Rota beklemesi `lib/ink/route-scenes.ts`; sayfa düzeyi boş durum
  `EmptyState scene=`; panel içi tek satırlık boş duruma sahne konmaz. Yeni
  sahneyi `.tmp-*` önizlemede kare kare, iki temada gözle kontrol et.
  Açılış `InkSplash` botlara ve hareketi azaltana hiç açılmaz.
- **Kahraman zili bir düğme** (`components/today/HeroBell.tsx`): basınca
  `heroTap` sahnesi `key` remount'uyla yeniden oynar; geri sayım sıfırlanınca
  `Countdown` `az:bell-rang` yayar, zil kendiliğinden çalar — olay adı tek
  kaynak `components/today/bell-event.ts`. Zil animasyonu için ikinci bir
  bileşen AÇMA (eski `BellLoader`/`BellMood` bu yüzden silindi, 14 Ekim).
