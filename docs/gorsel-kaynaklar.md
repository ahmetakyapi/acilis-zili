# Açılış Zili Görselleri

İki çalışma da yerleşik ImageGen aracıyla üretildi. Piyasa verileri görsellerin parçası değildir. Fiyat, seans durumu ve saatler sayfada güncel veriyle ayrıca yazılır.

## Açılış Zili

[Zil görseli](../public/art/acilis-zili.webp) 512 × 512 piksel boyutunda. Giriş, kayıt ve uzun süren sayfa geçişlerinde kullanılır. [Sekme simgesi](../app/icon.svg) aynı çizimin küçük boylar için sadeleştirilmiş vektör karşılığıdır. Üst çubuk ile paylaşım kartlarının vektör şekli [BellMark](../components/brand/BellMark.tsx) içinde yer alır.

Sekme çizimi değişirse `npm run build:favicon` ve `npm run build:email` komutlarıyla türevleri üret. Her iki komut da aynı vektörü okur. Bildirim simgesi yalnız alfa kanalını kullanır. Ana ekranın maskeli sürümünde zil merkezdeki güvenli alan içinde kalır.

### Üretim İstemi

```text
Use case: logo-brand. Design one original signature app icon for Açılış Zili, an elegant financial markets product. One centered front-facing sculptural opening bell, bold broad silhouette, beautifully flared sides and a slightly floating luminous warm brass gold clapper. Bell body is clean ivory white porcelain, with one decisive diagonal light blue upward sweeping cut rising from lower left to upper right across its lower third, evoking a rising stock move in the negative space. Simple white hanger at top. Precious satin gold lip. App icon is a full-bleed deep cobalt blue square, lighter ultramarine top left and midnight-blue lower right, subtle glints and physically precise relief at edges, no outer border. Square 1:1 straight-on orthographic frontal design. Large shape centered on square, balanced 14 percent padding, superb silhouette, striking high contrast, readable at tiny scales. No rounded corners or margin outside the square, no extra strokes, stars, arrows, letters, typography, people, text, frames, numbers, words, watermark or second object. Just the bell and deep blue square, luxurious tactile material quality, precise geometric brand design. Entire artwork fills the canvas to all four corners.
```

## Wall Street Minyatürü

[Şeffaf illüstrasyon](../public/art/acilis-zili-wall-street.webp) 570 × 380 piksel boyutunda. Piyasalar başlığındaki bağlantı ile ABD Borsası Saatleri ekranında kullanılır. Boyutlar ilk HTML'de ayrılır. Bağlantıya odaklanıldığında zilin iki yanındaki yaylar bir kez görünür. Hareket azaltıldığında çizim sabit kalır.

### Üretim İstemi

```text
Use case: stylized-concept. Create an original wide landscape 3:2 transparent-background editorial illustration, a single collectible miniature architectural relief of Wall Street at the opening bell, for a polished bilingual Turkish finance website. The focal point is an iconic neoclassical New York stock exchange facade with six ivory limestone columns, a sculpted triangular pediment and dark cobalt inset glass, seen from slightly above in a gentle three-quarter perspective. Behind the facade a restrained stepped cluster of three Manhattan towers in translucent ink blue and luminous azure, with a single warm pale gold rising sun disk partially hidden behind them. A beautiful small polished brass trading bell rests in the right foreground on the same stepped base, clearly readable full silhouette. Design like a meticulously art-directed architectural model made of stacked fine ceramic and translucent cobalt acrylic with satin brass, crisp bevels, sharply separated planes, subtle contact shadow on the plinth, exquisite indirect light from upper left. Wide low composition with skyline and sun concentrated on the right, the left tapering lower, no empty margins except 5 percent safety clearance, entire miniature and base within the image with absolutely no cropping. Gentle navy-blue rim for definition on a white page. Selective detail, beautiful and simple at 220px wide. Palette deep midnight navy, azure, porcelain white, restrained gold. Completely transparent outside the freestanding composition. No background, sky, backdrop, plain ground, cast shadows outside the model, people, numbers, lettering, signage, flags, logos, text of any kind, watermark, charts or UI.
```
