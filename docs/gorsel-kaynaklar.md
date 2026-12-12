# Açılış Zili Görselleri

Çizimler yerleşik ImageGen aracıyla üretildi. Piyasa verileri görsellerin parçası değildir. Fiyat, seans durumu ve saatler sayfada güncel veriyle ayrıca yazılır.

## Açılış Zili

[Zil görseli](../public/art/acilis-zili.webp) 512 × 512 piksel boyutunda. Giriş ve kayıt ekranlarında kullanılır. [Sekme simgesi](../app/icon.svg) aynı çizimin küçük boylar için sadeleştirilmiş vektör karşılığıdır. Üst çubuk ile paylaşım kartlarının vektör şekli [BellMark](../components/brand/BellMark.tsx) içinde yer alır.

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

## Bölüm Çizimleri

ImageGen ile şeffaf zeminde üretilen çizimler sitede WebP olarak kullanılır. Her görselin altında üretim istemi yer alır. Yükleme çizimlerinin boyutları ve ışık noktaları [loader-art.ts](../components/ink/loader-art.ts) içindedir. Seans Zili'nin saati, renkli dilimleri ve seçili dakikası [seans takviminden](../components/figures/session-bell/schedule.ts) gelir.

### Seans Zili

[seans-zili.webp](../public/art/seans-zili.webp) · 600 × 500 px

```text
Use case: premium stylized 3D editorial illustration for a Turkish finance product, cutout on TRUE transparent background. One compact freestanding New York stock exchange opening bell sculpture in a beautiful weighty dark cobalt enamel arch on an extremely shallow two-tier midnight blue elliptical plinth edged with a fine warm gold line. A single large luminous brushed BRASS trading bell with a heavy flared gold lip and centered round golden clapper hangs motionless from the overhead crossbar, in the absolute center of the arch, fully visible, occupying most of the open space, graceful pear silhouette, lit from top left. Two elegant fluted cobalt columns have thin satin brass details, fine ivory inlays. Distinct open negative space around the bell, perfect front-on balanced symmetrical elevation with very slight overhead view of the base. A boutique collectible, convincing ceramic texture, softly reflected highlights, crisp contrast even as a thumbnail. Wide 6:5 composition framed tightly with about 5 percent safe margin on all sides. No background, no ground plane, no drop shadow outside the base, no clock, no numbers, no text, no lettering, no watermark, no figures, no scattering objects, no motion lines, no halo, no glow around the silhouette. Isolate the model with full alpha transparency in open areas.
```

### Şirketler

[sirketler.webp](../public/art/sirketler.webp) · 480 × 360 px

```text
Use case: stylized editorial miniature, alpha cutout designed to read at 120px width in a premium financial dashboard. A SINGLE compact architectural maquette of a corporate business district. Three elegant tightly clustered modern skyscrapers of different, irregular heights on a low ivory porcelain chamfered rectangular city block with a slim dark blue rim and satin brass line. A dominant tall jewel-like cobalt glass office tower with thin vertical brass fins in the center, a short ivory stone corporate headquarters on the left, a lighter translucent azure rounded office tower on the right. A tiny pair of sculpted dark jade street trees at the base. Three-quarter perspective orthographic, top slightly visible. Art directed, calm, high craft architectural model made of deep blue translucent glass, rich cobalt enamel, fine warm ivory ceramic, brushed gold details. Softbox from upper left, luminous materials, sharp uncluttered silhouette, exquisite highlights. Landscape 4:3, fills 90% of the frame. True transparent background including between objects. All corners fully inside image. No sky or ground plane, no cast shadow outside model, no people, cars, billboards, text, signage, charts, steps like a bar chart, arrows, logos, letters, numbers or watermark.
```

### Mercek

[mercek.webp](../public/art/mercek.webp) · 480 × 360 px

```text
Use case: premium editorial 3D icon for a research dashboard, isolated on a truly transparent background. A single collectible miniature of a large elegant round magnifying glass with a thick satin brass rim, slightly blue transparent convex lens, short deep cobalt enamel handle pointing down right. The glass is resting diagonally across a small stack of premium ivory financial report sheets in a midnight cobalt blue document folder. Just three subtle embossed dark-blue horizontal strokes on the paper, the lens enlarges one embossed stroke; no legible writing or data. Tight balanced silhouette. Soft three-quarter top-down product view. Deep blue polished ceramic, brushed gold and porcelain, tactile beveled edges, crisp soft-box reflections, warm highlights from top left, luminous cyan glints. Boutique, iconic, very readable as small as 96px. Landscape 4:3, fills 90 percent of the frame with comfortable margin. No desk, no additional props, no cast shadow outside the object, no scenery, no charts, no actual text, no letters, no numbers, no brands, no watermark, no flat background color. Alpha transparency.
```

### Takvim

[takvim.webp](../public/art/takvim.webp) · 288 × 216 px

```text
Use case: premium editorial 3D miniature designed to be crystal clear at 64px in a bilingual stock market product. One single collectible object cut out on a fully transparent background. A sophisticated color family of lustrous rich COBALT BLUE ceramic enamel, ivory white porcelain and thin satin brass GOLD details. Soft studio product lighting from upper left, real depth, bright highlights, beveled edges. No human, watermark, charts, logo, numerals, writing or visible text, no letters or numbers of any kind, no background, no floor, no cast shadow outside the model. 4:3 landscape aspect ratio. Silhouette centered within a 7 percent safety margin and large in frame. A substantial, simple silhouette. Focus on one beautiful freestanding desk calendar in slight three-quarter perspective looking from slightly above. Two chunky shiny gold binder rings at the top, midnight blue wedge stand, cobalt blue horizontal top strip. On front, one ivory flip page embossed with a simple minimal grid of blue rounded squares for dates, NO DIGITS, just ONE inlaid gold square, with the bottom right corner slightly curling to reveal a second sheet. No clock or additional props. It must look unmistakably like a ring-bound calendar.
```

### Portföy

[portfoy.webp](../public/art/portfoy.webp) · 288 × 216 px

```text
Use case: premium editorial 3D miniature designed to be crystal clear at 64px in a bilingual stock market product. One single collectible object cut out on a fully transparent background. A sophisticated color family of lustrous rich COBALT BLUE ceramic enamel, ivory white porcelain and thin satin brass GOLD details. Soft studio product lighting from upper left, real depth, bright highlights, beveled edges. No human, watermark, charts, logo, numerals, writing or visible text, no letters or numbers of any kind, no background, no floor, no cast shadow outside the model. 4:3 landscape aspect ratio. Silhouette centered within a 7 percent safety margin and large in frame. A substantial, simple silhouette. Focus on a single premium miniature briefcase for an investment portfolio. A compact standing rigid cobalt enamel executive briefcase, sturdy curved dark blue handle attached by two polished brass hinges, ivory pinstripe piping along flap, single statement satin brass rectangular clasp. At its lower right, one small tidy stack of three plain GOLD coins that partially overlaps the briefcase. No markings, no patterns on coins, absolutely no currency symbols, just the clean gold edges. Three-quarter front view slightly turned to show a little of the right side and top. Balanced luxurious product composition, no scenery.
```

### Teknik Analiz

[pusula.webp](../public/art/pusula.webp) · 288 × 216 px

```text
Use case: premium editorial 3D miniature designed to be crystal clear at 64px in a bilingual stock market product. One single collectible object cut out on a fully transparent background. A sophisticated color family of lustrous rich COBALT BLUE ceramic enamel, ivory white porcelain and thin satin brass GOLD details. Soft studio product lighting from upper left, real depth, bright highlights, beveled edges. No human, watermark, charts, logo, numerals, writing or visible text, no letters or numbers of any kind, no background, no floor, no cast shadow outside the model. 4:3 landscape aspect ratio. Silhouette centered within a 7 percent safety margin and large in frame. A substantial, simple silhouette. Focus on a single round nautical compass with a luxurious thick lapis blue lacquer case, polished brass bezel, little keyring loop, convex glass with sharp curved reflections, warm porcelain white face with just eight small blue radial tick marks, central gold hub and very clear two-ended cobalt blue and gold diamond shaped needle pointing northeast and southwest. No cardinal letters or numbers. Visually unmistakable as an elegant pocket compass for finding direction. High three-quarter top view, near circular, tilted back slightly, dynamic, chunky, clean and not busy. No chains or additional props.
```

## Mercek · Manhattan

[Manhattan gravürü](../public/art/mercek-manhattan.webp) · ImageGen · 860 × 257 WebP. Öne çıkan yazının altındaki dekoratif görsel.

```text
Use case: editorial illustration. Create an original exceptionally refined wide panoramic 3:1 landscape illustration for a Turkish financial magazine's feature on economic stories, designed to sit as a narrow illustrated footer inside an article card. An architectural engraved line print of Lower Manhattan stretching across the canvas from lower left to right, a few ivory sails on the river, the Brooklyn Bridge in the foreground with exquisitely fine cables and a cluster of sculptural skyscrapers slightly right of center. In the sky behind the center-right towers a single flat round muted golden sunrise partially obscured by rooftops. Sparse horizontal hand-engraved ripples at the bottom. Authentic banknote etching with restrained hatchwork and generous negative space, contemporary editorial screenprint, ink in dusty steel blue, navy and pale cornflower blue with touches of brass, limited spot colors, high contrast so the lit outlines and darker areas read well over a black or white page. Distinct foreground and background. Isolated cutout against a completely TRANSPARENT background including all sky and much of water, no rectangular background, wispy engraved edges taper away gracefully to transparency on left and right, no surrounding frame. Keep skyline low and horizontally elongated. No text, no numbers, no typography, no letters, no logos, no charts, no financial symbols, no interface, no mockup, no people.
```
