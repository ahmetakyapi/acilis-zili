import type { NextReport } from "@/lib/data";
import { getNextReportFor } from "@/lib/earnings-next";
import type { ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { LogoTile } from "@/components/ui/primitives";
import { DOW_MEMBERS, NDX_MEMBERS, SPX_MEMBERS, indexMemberOf, peersOf } from "@/db/seed/indices";
import { getHolidays, getSymbolNames } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { sectorLabel } from "@/lib/sectors";
import { subIndustryName } from "@/db/seed/sub-industries";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { cn, formatEtDateLong } from "@/lib/utils";
import { earningsWindow } from "./earnings-time";
import company from "./company.module.css";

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
/** Logo şeridindeki en büyük alt sektör şirketi; TEK satır, gerisi "+N"
 *  (1 Ocak 2027). Sekiz logo telefonda iki satıra sarıyor ve ikinci satırda
 *  iki öksüz logo kalıyordu; altı logo (6 × 36) + sayaç 360'ta da sığıyor. */
const PEER_LOGOS = 6;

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
/** Telefonda açık duran künye hücresi. */
const FACTS_FOLD = 2;

/* TEK LİSTE (1 Ocak 2027, sahibinin sözü: "çok karışık duruyor"). Kartın alt
   yarısı üç ayrı dildeydi: yan yana akan düz künye, ikonlu gri karolar,
   gri logo bandı (kutu içinde kutu). Hepsi tek iki sütunlu etiket-değer
   listesi; ikon, karo ve ikinci zemin yok. */
export type CompanyFactRow = { label: string; value: ReactNode; meta?: ReactNode; /** Satırı kaplar (uzun değer). */ wide?: boolean };

export async function CompanyFacts({
  symbol,
  locale,
  t,
  rows = [],
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
  /** Sağlayıcının künyesi (borsa, ülke, halka arz, site); düşerse boş. */
  rows?: CompanyFactRow[];
}) {
  const d = t.stockDepth;
  const peers = peersOf(symbol);
  const [facts, holidays, peerMeta] = await Promise.all([
    summaryFacts(symbol, locale),
    getHolidays(),
    getSymbolNames(peers.map((peer) => peer.symbol)),
  ]);
  const when = facts.next ? earningsWindow(facts.next.date, facts.next.hour, holidays, locale, t) : null;

  /* Logo şeridi piyasa değerine göre: alt sektörü en çok temsil edenler.
     Değeri bilinmeyen sona. */
  const topPeers = [...peers]
    .sort((a, b) => (peerMeta[b.symbol]?.marketCap ?? -1) - (peerMeta[a.symbol]?.marketCap ?? -1))
    .slice(0, PEER_LOGOS);
  const restPeers = peers.length - topPeers.length;

  /* SEKTÖR SATIRI YOK (28 Kasım 2026): kapağın kimlik satırında yazılı. */
  const list: CompanyFactRow[] = [
    ...(facts.sub ? [{ label: d.sumFactSub, value: facts.sub }] : []),
    ...(facts.next && when
      ? [{
          label: d.sumFactNext,
          /* Bölüme BAĞLANTI (30 Eylül): ayrıntı Bilançolar bölümünde. */
          value: (
            <a href="#stock-earnings" className="numeral tap-44 text-primary hover:text-primary-hover">
              {formatEtDateLong(facts.next.date, locale)}
            </a>
          ),
          meta: (
            <span className="numeral">
              {when.approx ?? when.window}
              {!facts.next.confirmed && ` · ${t.earningsSeason.company.estimatedTag}`}
            </span>
          ),
        }]
      : []),
    ...rows,
    /* Endeksler SONDA: üç üyelik yarım sütunda üç satıra kırılıyordu;
       birden çoksa satırı kaplar (`wide`). */
    ...(facts.indices.length > 0 ? [{ label: d.sumFactIndex, value: facts.indices.map((name) => name.replace(" ", "\u00a0")).join(" · "), wide: facts.indices.length > 1 }] : []),
  ];
  if (list.length === 0 && peers.length === 0) return null;

  return (
    <section className={company.facts} aria-label={d.sumTitle}>
      {/* TELEFONDA İKİ HÜCRE, GERİSİ AÇILIR (1 Ocak 2027; "çok karışık
          duruyor"). Alt sektör ve sonraki bilanço görünür; borsa, ülke, halka
          arz, site, endeks ve aynı alt sektörün logoları tek anahtarda. 640
          ve üstünde hepsi yerinde. */}
      <FoldToggle
        id={`kunye-${symbol}`}
        phone
        hiddenCount={Math.max(0, list.length - FACTS_FOLD) + (list.length > 0 && peers.length > 0 ? 1 : 0)}
        more={d.detailsMore}
        less={d.detailsLess}
      >
      {list.length > 0 && (
        <dl className={company.list} data-sparse={peers.length === 0 || undefined}>
          {list.map((row, i) => (
            <div key={row.label} data-wide={row.wide || undefined} data-fold={i >= FACTS_FOLD ? "" : undefined}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
              {row.meta && <dd className={company.meta}>{row.meta}</dd>}
            </div>
          ))}
        </dl>
      )}
      {peers.length > 0 && (
        <div>
        <div className={company.peers} data-fold={list.length > 0 ? "" : undefined}>
          <p>{d.sumFactPeers}</p>
          <span className={company.logos}>
            {topPeers.map((peer) => (
              <Link
                key={peer.symbol}
                href={`/hisse/${peer.symbol}`}
                prefetch={false}
                aria-label={peerMeta[peer.symbol]?.name ?? peer.symbol}
                className="tap-44"
                /* Şirket kartı; kaydı Benzer Şirketler paneli bırakıyor (PeersCard). */
                data-cc={peer.symbol}
              >
                <LogoTile symbol={peer.symbol} logoUrl={peerMeta[peer.symbol]?.logoUrl ?? null} size="md" className={company.logo} />
              </Link>
            ))}
            {restPeers > 0 && (
              <span className={cn("numeral", company.rest)} title={d.sumPeerCount.replace("{n}", String(peers.length))}>
                +{restPeers}
              </span>
            )}
          </span>
        </div>
        </div>
      )}
      </FoldToggle>
    </section>
  );
}
