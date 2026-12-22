/**
 * `planStatus` ad alanı — teknik planın DURUMU: liste sayfasının açılış
 * listesindeki etiket, kartın durum cümlesi ve fiyat şeridinin etiketleri
 * (19 Aralık 2026, Mobil Tur 3; gerekçe `lib/technical-plan-status.ts`).
 * Ayrı dosyada: paralel paketler sözlüğün ortasına anahtar serpiştirmesin.
 *
 * Cümle parçaları kodla birleşir: `{price}`, `{zone}`, `{level}` para,
 * `{n}`/`{t}`/`{s}` işaretsiz yüzde. Yön kelimesi ("üstünde", "altında")
 * değerin İŞARETİNDEN seçilir, yüzde hiçbir zaman eksi taşımaz.
 */

export const planStatusTr = {
  /* Açılışın tek cümlesi: sayfa ne yapıyor. */
  purpose: "Claude'un her işlem günü üç kez, takip edilen her hisse için çıkardığı teknik plan: alım bölgesi, hedef ve stop.",
  listTitle: "Planların Durumu",
  /* {date}: "18 Ara", {time}: "22:45 TR". */
  edition: "Son Yayın {date} · {time}",
  next: "Sıradaki {time}",
  label: {
    inZone: "Alım Bölgesinde",
    nearZone: "Bölgeye Yakın",
    aboveZone: "Bölgenin Üstünde",
    belowZone: "Bölgenin Altında",
    nearTarget: "Hedefe Yakın",
    targetHit: "Hedefe Ulaştı",
    nearStop: "Stopa Yakın",
    belowStop: "Stopun Altında",
    noBuy: "Alım Yok",
    noData: "Veri Yok",
  },
  sentence: {
    inZone: "Fiyat {price}, alım bölgesinin ({zone}) içinde",
    aboveZone: "Fiyat {price}, alım bölgesinin ({zone}) {n} üstünde",
    belowZone: "Fiyat {price}, alım bölgesinin ({zone}) {n} altında",
    tailBoth: "; hedefe {t}, stopa {s} uzaklıkta.",
    tailTarget: "; hedefe {t} uzaklıkta.",
    tailStop: "; stopa {s} uzaklıkta.",
    tailNone: ".",
    belowStop: "Fiyat {price}, stopun ({level}) {n} altında; plan bozuldu, sonraki yayın yeni seviye kurar.",
    targetHit: "Fiyat {price}, {level} hedefinin {n} üstünde",
    targetNext: "; sıradaki hedefe {t} uzaklıkta.",
    targetDone: "; planın bütün hedefleri geçildi.",
    noBuyHold: "Bu yayında alım bölgesi yok.",
    noBuySell: "Görüş SAT, alım planı yok.",
    sides: "Fiyat {price}; {legs} uzaklıkta.",
    leg: {
      support: "desteğe ({level}) {n}",
      resistance: "dirence ({level}) {n}",
      target: "hedefe ({level}) {n}",
      sellLevel: "tepki seviyesine ({level}) {n}",
    },
    at: {
      support: "Fiyat {price}, {level} desteğinde.",
      resistance: "Fiyat {price}, {level} direncinde.",
      target: "Fiyat {price}, {level} hedefinde.",
      sellLevel: "Fiyat {price}, {level} tepki seviyesinde.",
    },
    beyond: {
      support: "Fiyat {price}, {level} desteğinin {n} altında.",
      resistance: "Fiyat {price}, {level} direncinin {n} üstünde.",
      target: "Fiyat {price}, {level} hedefinin {n} üstünde.",
      sellLevel: "Fiyat {price}, {level} tepki seviyesinin {n} üstünde.",
    },
    priceOnly: "Fiyat {price}.",
    noPrice: "Fiyat alınamadı; seviyeler yayındaki hâliyle aşağıda.",
    noLevels: "Bu yayında plan seviyesi yok.",
  },
  /* Şeridin doğrudan etiketleri. */
  band: {
    price: "Fiyat",
    zone: "Alım Bölgesi",
    stop: "Stop",
    target: "Hedef",
  },
  /* Alım Yok kartında planın kendi gerekçesi görünür durur. */
  whyNoBuy: "Neden Alım Yok",
  /* 21 Aralık 2026: gerekçe her kartta görünür (alım planı olan kartta da). */
  reason: "Planın Gerekçesi",
  /* Uzaklık karolarının etiketleri (`planDistances`); değer altında "%4,4". */
  distance: {
    toTarget: "Hedefe",
    toStop: "Stopa",
    toZone: "Bölgeye",
    aboveZone: "Bölgenin Üstünde",
    belowZone: "Bölgenin Altında",
    belowStop: "Stopun Altında",
    pastTarget: "Hedefin Üstünde",
    toNextTarget: "Sıradaki Hedefe",
    toSupport: "Desteğe",
    belowSupport: "Desteğin Altında",
    toResistance: "Dirence",
    aboveResistance: "Direncin Üstünde",
    toSellLevel: "Tepki Seviyesine",
    aboveSellLevel: "Tepkinin Üstünde",
  },
  /* Açılış panosu: sütun künyeleri ve görüş sayımı. */
  boardCount: "{n} Hisse",
  /* Gruplu pano (22 Aralık 2026; gerekçe `groupByStatus`). Başlık durumu
     söyler, ipucu tek cümleyle ne demek olduğunu. */
  group: {
    stop: "Stop Uyarısı",
    inZone: "Alım Bölgesinde",
    target: "Hedefe Yakın veya Ulaştı",
    waiting: "Beklemede",
    noBuy: "Alım Planı Yok",
  },
  groupHint: {
    stop: "Fiyat stopa çok yakın ya da stopun altında.",
    inZone: "Fiyat planın alım bölgesinin içinde.",
    target: "Fiyat ilk hedefe yaklaştı ya da geçti.",
    waiting: "Fiyat alım bölgesinin dışında; bölgeye dönmesi bekleniyor.",
    noBuy: "Bu yayında alım bölgesi yazılmadı.",
  },
  /* Satırdaki görüş hapının önündeki künye. */
  view: "Görüş",
  /* Şeridin lejantı ve görüşle durumun farkı. */
  legend: {
    stop: "Stop",
    zone: "Alım Bölgesi",
    target: "Hedef",
    price: "Son Fiyat",
    note: "Görüş (AL, TUT, SAT) Claude'un genel teknik değerlendirmesidir; TUT'ta alım bölgesi “buraya gelirse” seviyesidir. Gruplar fiyatın plana göre yerini gösterir.",
  },
};

export const planStatusEn: typeof planStatusTr = {
  purpose: "Claude's technical plan for every stock we follow, three times each trading day: entry zone, target and stop.",
  listTitle: "Where Each Plan Stands",
  edition: "Latest Edition {date} · {time}",
  next: "Next {time}",
  label: {
    inZone: "In Entry Zone",
    nearZone: "Near the Zone",
    aboveZone: "Above the Zone",
    belowZone: "Below the Zone",
    nearTarget: "Near Target",
    targetHit: "Target Reached",
    nearStop: "Near Stop",
    belowStop: "Below Stop",
    noBuy: "No Entry",
    noData: "No Data",
  },
  sentence: {
    inZone: "Price {price} is inside the entry zone ({zone})",
    aboveZone: "Price {price} is {n} above the entry zone ({zone})",
    belowZone: "Price {price} is {n} below the entry zone ({zone})",
    tailBoth: "; {t} from the target, {s} from the stop.",
    tailTarget: "; {t} from the target.",
    tailStop: "; {s} from the stop.",
    tailNone: ".",
    belowStop: "Price {price} is {n} below the stop ({level}); the plan is broken and the next edition sets new levels.",
    targetHit: "Price {price} is {n} above the {level} target",
    targetNext: "; {t} from the next target.",
    targetDone: "; every target in the plan has been passed.",
    noBuyHold: "No entry zone in this edition.",
    noBuySell: "The view is SELL, so there is no entry plan.",
    sides: "Price {price}; {legs} away.",
    leg: {
      support: "support ({level}) {n}",
      resistance: "resistance ({level}) {n}",
      target: "target ({level}) {n}",
      sellLevel: "rebound level ({level}) {n}",
    },
    at: {
      support: "Price {price} is at the {level} support.",
      resistance: "Price {price} is at the {level} resistance.",
      target: "Price {price} is at the {level} target.",
      sellLevel: "Price {price} is at the {level} rebound level.",
    },
    beyond: {
      support: "Price {price} is {n} below the {level} support.",
      resistance: "Price {price} is {n} above the {level} resistance.",
      target: "Price {price} is {n} above the {level} target.",
      sellLevel: "Price {price} is {n} above the {level} rebound level.",
    },
    priceOnly: "Price {price}.",
    noPrice: "No price available; the levels below are as published.",
    noLevels: "This edition has no plan levels.",
  },
  band: {
    price: "Price",
    zone: "Entry Zone",
    stop: "Stop",
    target: "Target",
  },
  whyNoBuy: "Why No Entry",
  reason: "Why This Plan",
  distance: {
    toTarget: "To Target",
    toStop: "To Stop",
    toZone: "To Zone",
    aboveZone: "Above Zone",
    belowZone: "Below Zone",
    belowStop: "Below Stop",
    pastTarget: "Past Target",
    toNextTarget: "To Next Target",
    toSupport: "To Support",
    belowSupport: "Below Support",
    toResistance: "To Resistance",
    aboveResistance: "Above Resistance",
    toSellLevel: "To Rebound Level",
    aboveSellLevel: "Above Rebound",
  },
  boardCount: "{n} Stocks",
  group: {
    stop: "Stop Warning",
    inZone: "In Entry Zone",
    target: "Near or At Target",
    waiting: "Waiting",
    noBuy: "No Entry Plan",
  },
  groupHint: {
    stop: "Price is very close to the stop or below it.",
    inZone: "Price is inside the plan's entry zone.",
    target: "Price has neared or passed the first target.",
    waiting: "Price is outside the entry zone; waiting for it to come back.",
    noBuy: "This edition has no entry zone.",
  },
  view: "View",
  legend: {
    stop: "Stop",
    zone: "Entry Zone",
    target: "Target",
    price: "Last Price",
    note: "The view (BUY, HOLD, SELL) is Claude's overall technical read; on HOLD the entry zone is an “if it gets there” level. Groups show where the price sits against the plan.",
  },
};
