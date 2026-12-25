import type { NextReport } from "@/lib/data";
import { getNextReportFor } from "@/lib/earnings-next";
import { CalendarBlank, Stack, TreeStructure, UsersThree } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import { DOW_MEMBERS, NDX_MEMBERS, SPX_MEMBERS, indexMemberOf, peersOf } from "@/db/seed/indices";
import { getHolidays, getSymbolNames } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { sectorLabel } from "@/lib/sectors";
import { subIndustryName } from "@/db/seed/sub-industries";
import { cn, formatEtDateLong } from "@/lib/utils";
import { earningsWindow } from "./earnings-time";
import cover from "./cover.module.css";

/**
 * Şirket özeti — sağlayıcı verisinin üstüne sitenin KENDİ cümleleri.
 *
 * NEDEN. Sayfanın metni bir dönem tümüyle sağlayıcı verisiydi: rakamlar,
 * tablolar, grafik. Arama motoru için bu, binlerce benzer sayfadan biri;
 * okuyucu için de "bu şirket nerede duruyor" sorusunun cevabı dağınık
 * (endeks üyeliği hiçbir yerde yazmıyordu, sonraki bilanço profil kartının
 * bir satırıydı). Özet yalnızca BİLDİĞİMİZİ yazıyor ve her cümle bir
 * kaynaktan: endeks tohumu (üyelik, GICS), takvim tablosu (sonraki rapor),
 * rehber (bağlantılar). Uydurma yok: bilinmeyen parça cümleden düşüyor.
 *
 * Aynı parçalar `generateMetadata` açıklamasına da giriyor (`summaryFacts`).
 *
 * KÜNYE, CÜMLE DEĞİL (28 Eylül). Panel Gündem bölümünün başında tam
 * genişlikte tek bir cümle bloğuydu ve 1860 piksellik bir kutunun yarısında
 * iki satır metin duruyordu. Artık ilk ekranın hemen altında, tam genişlikte (page.tsx);
 * bildiklerimiz ikonlu bir künye ızgarası (endeks, sektör, alt sektör,
 * sonraki bilanço, aynı alt sektör) ve alt sektörün en büyük beş şirketinin
 * logo şeridi. Cümleler arama motoru ve ekran okuyucu için duruyor, künyenin
 * altında. Izgaranın son satırında tek kalırsa panel tam genişliğe yayılıyor
 * ve künye sütunları çoğalıyor (depth.module.css).
 *
 * PANEL KALKTI, KÜNYE PROFİLDE (21 Aralık 2026): künye artık profil
 * kartının içinde (`CompanyFacts`, gerekçesi aşağıda); bu dosyanın
 * `summaryFacts`/`metaExtras` dışa aktarımları generateMetadata için duruyor.
 */
/** Logo şeridindeki en büyük alt sektör şirketi.
 *  5 → 8 (28 Kasım 2026, görsel tur 3): Sektör hücresi kalkınca (aşağıda)
 *  künye dört hücreye indi ve son hücre 1440'ta ~310 piksele genişledi;
 *  beş logo hücrenin yarısında bitiyordu. Sekiz logo (8 × 32) hücreye
 *  sığıyor, telefonda iki satıra sarar. Sahibinin sözü: "logolar gözükmeye
 *  devam etsin".
 *  21 Aralık 2026: blok profil kartına girince logolar 26 → 32 piksel (`md`);
 *  sekiz logo kartın genişliğinde sayının yanında tek satır, telefonda sarar.
 *  Teknik kartlı sembolde (`compact`) CSS altıda keser. */
const PEER_LOGOS = 8;

const INDEX_NAMES = [
  { name: "S&P 500", members: SPX_MEMBERS },
  { name: "Nasdaq 100", members: NDX_MEMBERS },
  { name: "Dow Jones", members: DOW_MEMBERS },
] as const;

function indexListOf(symbol: string): string[] {
  return INDEX_NAMES.filter((index) => index.members.some((member) => member.symbol === symbol)).map(
    (index) => index.name,
  );
}

function joinList(items: readonly string[], t: Dictionary): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")}${t.stockDepth.listJoin}${items.at(-1)}`;
}

type SummaryFacts = {
  name: string;
  indices: string[];
  sector: string | null;
  sub: string | null;
  next: NextReport | null;
};

/** Özetin ve künyenin ortak girdisi — yerel okuma; sıradaki bilanço yerelde yoksa sağlayıcı (6 saat önbellekli). */
export async function summaryFacts(symbol: string, locale: Locale): Promise<SummaryFacts> {
  const [meta, next] = await Promise.all([getSymbolNames([symbol]), getNextReportFor(symbol)]);
  const member = indexMemberOf(symbol);
  return {
    name: meta[symbol]?.name ?? member?.name ?? symbol,
    indices: indexListOf(symbol),
    sector: sectorLabel(member?.sector, locale),
    sub: member?.sub ? subIndustryName(member.sub, locale) : null,
    next,
  };
}

/** `generateMetadata` açıklamasının ek cümleleri — endeks ve sonraki bilanço. */
export function metaExtras(facts: SummaryFacts, locale: Locale, t: Dictionary): string {
  const parts: string[] = [];
  if (facts.indices.length > 0) parts.push(t.stockDepth.metaIndex.replace("{list}", joinList(facts.indices, t)));
  if (facts.next) parts.push(t.stockDepth.metaNext.replace("{date}", formatEtDateLong(facts.next.date, locale)));
  return parts.join(" ");
}


/* ŞİRKET ÖZETİ PANELİ PROFİL KARTINA GİRDİ (21 Aralık 2026; sahibinin sözü:
   "gereksiz bosluklar gereksiz detaylar var alanlari daha iyi kullansin ve
   cok daha gorsel olsun"). Tam genişlikteki panel 1900 piksellik şeritte
   üç seyrek sütundu (endeks, alt sektör, aynı alt sektör + logolar) ve hemen
   üstündeki profil kartının alt yarısı boştu (ALAB, sahibinin ekran
   görüntüsü). Künye artık profil kartının içinde, düz künyenin altında
   kompakt bir blok (`CompanyFacts`): bilgi kaybolmadı, yeri değişti; ayrı
   panel ve onun 180 piksellik yedeği kalktı. Endeks hücresi kartın sıra
   satırı ("Nasdaq 100'deki 90 Şirket İçinde") o endeksi zaten adıyla
   söylüyorsa yalnız ÖTEKİ endeksleri gösteriyor (`namedIndex`). Cümleler
   (`summaryFacts` → `metaExtras`) arama motoru açıklamasında yaşıyor. */
export async function CompanyFacts({
  symbol,
  locale,
  t,
  namedIndex = null,
  compact = false,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
  /** Kartın sıra satırının adıyla andığı endeks; endeks çiplerinden düşer. */
  namedIndex?: string | null;
  /** Teknik kartlı sembol: sağ kolon zaten uzun, blok sıkı kalır (cover.module.css). */
  compact?: boolean;
}) {
  const d = t.stockDepth;
  const peers = peersOf(symbol);
  const [facts, holidays, peerMeta] = await Promise.all([
    summaryFacts(symbol, locale),
    getHolidays(),
    getSymbolNames(peers.map((peer) => peer.symbol)),
  ]);
  const when = facts.next ? earningsWindow(facts.next.date, facts.next.hour, holidays, locale, t) : null;
  const peerCount = peers.length;
  const indices = facts.indices.filter((name) => name !== namedIndex);

  /* Logo şeridi piyasa değerine göre: alt sektörü en çok temsil edenler.
     Değeri bilinmeyen sona. */
  const topPeers = [...peers]
    .sort((a, b) => (peerMeta[b.symbol]?.marketCap ?? -1) - (peerMeta[a.symbol]?.marketCap ?? -1))
    .slice(0, PEER_LOGOS);

  const tiles: { key: string; icon: ReactNode; label: string; value: ReactNode; meta?: ReactNode }[] = [];
  if (indices.length > 0) {
    /* Endeksler çip: üç endeksli şirkette "S&P 500 · Nasdaq 100 · Dow
       Jones" metin olarak satır kırıyordu (14 Kasım kararı); çipler sarar
       ve her biri tek bakışta ayrı bir üyelik. */
    tiles.push({
      key: "index",
      icon: <Stack size={16} weight="duotone" />,
      label: d.sumFactIndex,
      value: (
        <span className={cover.indexChips}>
          {indices.map((name) => (
            <span key={name} className={cover.indexChip}>{name}</span>
          ))}
        </span>
      ),
    });
  }
  /* SEKTÖR HÜCRESİ YOK (28 Kasım 2026, görsel tur 3 — sahibinin sözü:
     "tekrar eden şeylerden uzaklaşalım"). GICS sektörü kapağın kimlik
     satırında zaten yazılı. Alt sektör kalıyor: daha dar ve kimlikte yok. */
  if (facts.sub) {
    tiles.push({ key: "sub", icon: <TreeStructure size={16} weight="duotone" />, label: d.sumFactSub, value: facts.sub });
  }
  if (facts.next && when) {
    tiles.push({
      key: "next",
      icon: <CalendarBlank size={16} weight="duotone" />,
      label: d.sumFactNext,
      /* Bölüme BAĞLANTI (30 Eylül): ayrıntı Bilançolar bölümünde.
         `.tap-44` (14 Ekim): görünür ölçü aynı, dokunma hedefi 44. */
      value: (
        <a href="#stock-earnings" className={cn("numeral tap-44", cover.factLink)}>
          {formatEtDateLong(facts.next.date, locale)}
        </a>
      ),
      meta: (
        <span className="numeral">
          {when.approx ?? when.window}
          {!facts.next.confirmed && ` · ${t.earningsSeason.company.estimatedTag}`}
        </span>
      ),
    });
  }

  if (tiles.length === 0 && peerCount === 0) return null;

  return (
    <section className={cover.facts} data-compact={compact || undefined} aria-label={d.sumTitle}>
      {tiles.length > 0 && (
        <dl className={cover.factTiles} data-motion-stagger>
          {tiles.map((tile) => (
            <div key={tile.key} className={cover.factTile}>
              <dt>
                <span className={cover.factIcon} aria-hidden>{tile.icon}</span>
                <span>{tile.label}</span>
              </dt>
              <dd className={cover.factValue}>{tile.value}</dd>
              {tile.meta && <dd className={cover.factMeta}>{tile.meta}</dd>}
            </div>
          ))}
        </dl>
      )}
      {peerCount > 0 && (
        /* AYNI ALT SEKTÖR TEK SATIR: sayı solda büyük, logolar sağda. Eski
           panelde sayı ve logolar dar bir sütunun altına sıkışıyordu;
           burada kartın tam genişliğinde, logolar kalan yere sarar. */
        <div className={cover.peerBand}>
          <p className={cover.peerHead}>
            <span className={cover.factIcon} aria-hidden><UsersThree size={16} weight="duotone" /></span>
            <span className={cover.peerText}>
              <span className={cover.peerLabel}>{d.sumFactPeers}</span>
              <span className={cn("numeral", cover.peerCount)}>{d.sumPeerCount.replace("{n}", String(peerCount))}</span>
            </span>
          </p>
          <span className={cover.peerLogos}>
            {topPeers.map((peer) => (
              <Link
                key={peer.symbol}
                href={`/hisse/${peer.symbol}`}
                prefetch={false}
                aria-label={peerMeta[peer.symbol]?.name ?? peer.symbol}
                /* Dokunma hedefi (10 Kasım 2026): `tap-44` dikeyde 44 açıyor;
                   telefonda yatay adım cover.module.css'te. */
                className="tap-44"
                /* Şirket kartı; kaydı Benzer Şirketler paneli bırakıyor (PeersCard). */
                data-cc={peer.symbol}
              >
                <LogoTile symbol={peer.symbol} logoUrl={peerMeta[peer.symbol]?.logoUrl ?? null} size="md" />
              </Link>
            ))}
          </span>
        </div>
      )}
    </section>
  );
}
