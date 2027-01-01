import { SymbolRun } from "@/components/today/home/SymbolRun";
import { LogoTile, Panel, PanelHeader, PanelLink } from "@/components/ui/primitives";
import { getHolidays, getSymbolNames } from "@/lib/data";
import { technicalCompanyName } from "@/components/technical/directory-data";
import { todayEt } from "@/lib/market-hours";
import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { indexMemberOf } from "@/db/seed/indices";
import { ALL_SYMBOL_SEEDS } from "@/db/seed/symbols";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { shortCompanyName } from "@/lib/seo-titles";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { verdictLabel, verdictOf, type VerdictKey } from "@/lib/analysis";
import {
  TECHNICAL_SYMBOLS,
  editionClock,
  editionTime,
  newestEdition,
  nextEdition,
  pendingSymbols,
  slotLabel,
  stanceChangeLabel,
  technicalHref,
} from "@/lib/technical";
import { getTechnicalBoard } from "@/lib/technical-data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { technicalStatus, technicalStatusText } from "@/lib/technical-status";
import { cn, formatEtDateCompact, formatPercent, formatPercentPlain } from "@/lib/utils";
import styles from "./TechnicalPanel.module.css";

const VERDICTS: readonly VerdictKey[] = ["buy", "hold", "sell"];

/* ==========================================================================
   Teknik görünüm
   ========================================================================== */

/**
 * Teknik analiz paneli — yan kolonda (gerekçe ve ölçüm yerleşim yorumunda).
 * Pano boşsa hiç basılmıyor. 14 Kasım'dan beri dağılımı dizin sayfasının
 * bileşeni (`TechnicalPulse variant="panel"`) değil bu dosyadaki
 * `TechnicalPanelView` çiziyor; veri aynı pano.
 */
export async function TechnicalPanel({ locale, t }: { locale: Locale; t: Dictionary }) {
  /* OKUMALAR BİRLİKTE BAŞLIYOR. Pano, tatiller, künye ve kotasyon paketi
     sırayla bekleniyordu ve hiçbiri panoya bağlı değil: panel sayfanın en
     son çözülen sınırıydı ve akışın sonunu tutuyordu (üretimde on sıcak
     koşunun onunda en son, 288–381 ms; soğuk önbellekte 809 ms, akış sonu
     841). Pano boşsa kaybolan tek şey önbellekli bir künye sorgusu. */
  const [board, holidays, meta] = await Promise.all([
    getTechnicalBoard(),
    getHolidays(),
    getSymbolNames([...TECHNICAL_SYMBOLS]),
  ]);
  if (board.length === 0) return null;
  // Adı yalnızca balona saklamıyoruz. Künye servisi yanıt vermezse de
  // sembolün altında aynı sembolü tekrarlamak yerine yerel adı kullan.
  function companyName(symbol: string) {
    for (const raw of [technicalCompanyName(symbol, meta[symbol]?.name), indexMemberOf(symbol)?.name, ALL_SYMBOL_SEEDS.find((row) => row.symbol === symbol)?.name]) {
      const name = shortCompanyName(raw);
      if (name && name.toUpperCase() !== symbol) return name;
    }
    return "";
  }
  const next = nextEdition(new Date(), holidays);
  /* Bekleyenler panelde de sayılıyor: iki ekran aynı listeyi anlatıyor ve
     biri on iki, öteki on beş deseydi okuyucu hangisine inanacağını
     bilemezdi. Künye `TECHNICAL_SYMBOLS`in tamamı için isteniyor (bekleyenler
     14 Kasım'dan beri logosuz tek künye satırı; adlar erişilebilir etikette). */
  const pending = pendingSymbols(board.map(({ row }) => row.symbol));
  /* PANEL ARTIK KOTASYON PAKETİNİ BEKLEMİYOR (14 Kasım, görsel tur).
     Logoların açtığı şirket balonu canlı fiyatı hareket panelinin
     paketinden okuyordu (`indexSnapshot`) ve panel o büyük çekime bağlıydı.
     Yeni düzen (aşağıda, `TechnicalPanelView`) balonu taşımıyor: hücre
     doğrudan hissenin analizine gider, fiyat orada. Panel üç yerel
     okumayla çözülüyor. */
  const latest = newestEdition(board);
  return (
    <TechnicalPanelView
      locale={locale}
      t={t}
      groups={VERDICTS.map((verdict) => ({
        verdict,
        items: board
          .filter(({ row }) => verdictOf(row.stance) === verdict)
          .map(({ row, previousStance }) => {
            /* BUGÜNKÜ DURUM YAYININ FOTOĞRAFINDAN (24 Kasım; kural
               lib/technical-status.ts). Yüzde `snapshot.changePct`: yazma
               ucu onu yalnız kotasyon o seansın işlemiyse yazıyor
               (`sessionQuote`, lib/technical.ts), açılış öncesi yayında null
               ve "–" basılır — dünkü hareket bugünün diye görünmez. */
            const status = technicalStatus({
              price: row.snapshot.price,
              entryLow: row.entryLow,
              entryHigh: row.entryHigh,
              stop: row.stop,
              supports: row.supports,
              resistances: row.resistances,
              rsi: row.snapshot.rsi14,
            });
            return {
              symbol: row.symbol,
              name: companyName(row.symbol),
              logoUrl: meta[row.symbol]?.logoUrl ?? null,
              changed: stanceChangeLabel(verdict, previousStance, t),
              changePct: row.snapshot.changePct,
              status: status ? technicalStatusText(status, t.technical.status, (abs) => formatPercentPlain(abs, locale, 1)) : null,
              alert: status?.kind === "stopBroken" || status?.kind === "stop",
              rank: highlightRank(status?.kind ?? null, previousStance !== null && previousStance !== verdict),
              verdict,
            };
          }),
      }))}
      pending={pending.map((symbol) => ({
        symbol,
        name: companyName(symbol),
        logoUrl: meta[symbol]?.logoUrl ?? null,
        changed: null,
        changePct: null,
        status: null,
        alert: false,
        rank: null,
        verdict: null,
      }))}
      latest={
        latest
          ? `${slotLabel(latest.slot, t)} · ${formatEtDateCompact(latest.sessionDate, locale)} · ${editionTime(latest.sessionDate, latest.slot, locale)}`
          : null
      }
      next={
        next
          ? `${slotLabel(next.slot, t)} · ${editionClock(next.at, locale)}${todayEt(next.at) !== todayEt() ? ` · ${formatEtDateCompact(todayEt(next.at), locale)}` : ""}`
          : null
      }
    />
  );
}

type PanelItem = {
  symbol: string;
  name: string;
  logoUrl: string | null;
  changed: string | null;
  /** Yayın anındaki günlük değişim; seans işlemi yoksa null. */
  changePct: number | null;
  /** "Dirence %1,2" — lib/technical-status.ts; veri yoksa null. */
  status: string | null;
  /** Stop yakın ya da kırılmış: durum sözü koyu (renk hapta). */
  alert: boolean;
  /** "Öne Çıkanlar" sırası (küçük önce); sıradan durum null. */
  rank: number | null;
  verdict: VerdictKey | null;
};

/** Katlanmadan görünen satır (gerekçe `TechnicalPanelView`). */
const OPEN_ROWS = 4;

/**
 * Hangi durum "öne çıkan" sayılır, hangi sırayla: stop kırıldı → stopa
 * yakın → alım bölgesinde → görüş döndü → RSI uçta. En yakın destek/direnç
 * her hissede var, sıradan; yalnız erişilebilir etikette ve analizde.
 */
function highlightRank(kind: string | null, turned: boolean): number | null {
  if (kind === "stopBroken") return 0;
  if (kind === "stop") return 1;
  if (kind === "zone") return 2;
  if (turned) return 3;
  if (kind === "overbought" || kind === "oversold") return 4;
  return null;
}

/**
 * Teknik panelin saf görünümü — veri `TechnicalPanel`de (`olcum` skill'i).
 *
 * KÜME = SAYI + ŞERİT + ADLI LOGOLAR (14 Kasım, görsel tur). Panel bir halka
 * ("16 Takipte"), yanında iki satır lejant ve altında iki sıra ADSIZ logo
 * karosu taşıyordu (canlı, 1440: 411 piksel): halka ile lejant aynı payı iki
 * kez söylüyor, karolar ise hangi hissenin hangi görüşte olduğunu ancak
 * logoyu tanıyana söylüyordu. Şimdi üç kat, yukarıdan aşağı:
 *   1. ÜÇ SAYI: AL / TUT / SAT — panelin en büyük puntosu (28/700) en
 *      anlamlı değerde; boş görüş de yerinde ("AL 0", soluk).
 *   2. TEK KALIN ŞERİT (12 piksel): üç görüşün ve bekleyenlerin payı; sayı
 *      sütunlarıyla aynı sırada, renk yalnız görüşten.
 *   3. GÖRÜŞ KÜMELERİ: hap + hisse sayısı, altında logo + SEMBOL hücreleri.
 *      Görüşü bu yayında değişen hissenin sembolü altında "Sata Döndü"
 *      yazısı (eldeki `previousStance`; yeni veri yok). Bekleyenler tek
 *      künye satırı.
 * Hücrenin tamamı analize giden bağlantı, 52 × 56 piksel (dokunma hedefi
 * ≥ 44; eski karo 35 × 35'ti). Şirket balonu (`CompanyCards`) kalktı:
 * balon fiyatı ve görüşü ikinci kez yazıyordu, hücre zaten analize gidiyor.
 * Çizim: şerit dilimleri `bar-fill` + `data-draw` ile soldan bir kez dolar.
 * Ölçüm TechnicalPanel.module.css başında.
 * 1 OCAK 2027: sayı karoları ve görüş kümeleri tek şerit + tek listeye indi
 * (gerekçe gövdede, "TEK LİSTE, DÖRT SATIR").
 */
export function TechnicalPanelView({
  locale,
  t,
  groups,
  pending,
  latest,
  next,
}: {
  locale: Locale;
  t: Dictionary;
  groups: readonly { verdict: VerdictKey; items: readonly PanelItem[] }[];
  pending: readonly PanelItem[];
  latest: string | null;
  next: string | null;
}) {
  // Şeritteki gri payın da adı ve sayısı olmalı. Örneğin 15 hissede
  // yalnız 11 yayın varken kalan dört şirket bir görüşe ait değildir.
  const tallies = groups.map(({ verdict, items }) => ({
    key: String(verdict), label: verdictLabel(verdict, t), count: items.length,
  }));
  if (pending.length) tallies.push({ key: "pending", label: t.technical.pendingLabel, count: pending.length });
  const total = tallies.reduce((sum, group) => sum + group.count, 0);
  const share = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { style: "percent", maximumFractionDigits: 0 });
  const distribution = tallies.map(({ count, label }) => total
    ? `${label} ${count} (${share.format(count / total)})`
    : `${label} ${count}`);
  /* TEK LİSTE, DÖRT SATIR (1 Ocak 2027; sahibinin sözü: "çok karışık
     duruyor"). Panel aynı şeyi üç kez kuruyordu: dört sütunlu sayı karosu,
     şerit, ardından görüş başına kutu (hap başlık + satırlar + kendi
     katlaması); 390'da 838 piksel, 1440'ta 933. Şimdi dağılım tek şerit ve
     tek lejant satırı, hisseler tek listede, görüş satırın hapında.
     AÇIK DÖRT SATIR: her dolu görüşten en az biri (dağılımın üç ucu da
     örneklensin), kalan yer "öne çıkan" sırasına (`highlightRank`). Liste
     görüş sırasında (AL, TUT, SAT) dizilir; gerisi tek katlamada.
     Önceki ölçüler: her hisseye açık satır denendi, 14 satır yan kolonu
     494'ten 1.086 piksele uzatıyordu (24 Kasım); adsız logo ızgarası ve
     "+N" karosu 28 Kasım, görüş kümeleri 13 Aralık 2026 düzeniydi. */
  const all = groups.flatMap((group) => group.items);
  const byRank = [...all].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || 0);
  const open = new Set(groups.flatMap(({ items }) => byRank.find((item) => items.includes(item))?.symbol ?? []));
  for (const item of byRank) {
    if (open.size >= OPEN_ROWS) break;
    open.add(item.symbol);
  }
  return (
    <Panel className="min-w-0">
      <PanelHeader
        title={t.technical.title}
        tone="title"
        action={<PanelLink href="/teknik-analiz">{t.common.showAll}</PanelLink>}
      />
      <div className={styles.body}>
        {/* Şerit ve lejantı: sayı bir kez, oran şeritte. Tam oran
            erişilebilir açıklamada ve imleç altında. */}
        <div className={styles.tally} role="img" aria-label={`${t.technical.distribution}: ${distribution.join(", ")}`}>
          <span className={styles.strip} data-draw aria-hidden="true">
            {tallies.map(({ key, count }, index) =>
              count > 0 ? (
                <i key={key} className="bar-fill" data-verdict={key} style={{ flexGrow: count, "--i": index } as CSSProperties} />
              ) : null,
            )}
          </span>
          <p className={styles.legend} aria-hidden="true">
            {tallies.map(({ key, label, count }, index) => (
              <span key={key} data-verdict={key} data-empty={count === 0 || undefined} title={distribution[index]}>
                {label} <b className="numeral">{count}</b>
              </span>
            ))}
          </p>
        </div>

        <FoldToggle
          id="teknik-satirlari"
          hiddenCount={all.length - open.size}
          more={t.today.technicalMore.replace("{n}", String(all.length - open.size))}
          less={t.today.technicalLess}
          narrow={false}
        >
          <ul className={styles.rows}>
            {all.map((item) => {
              const label = item.verdict ? verdictLabel(item.verdict, t) : "";
              const change = formatPercent(Number.isFinite(item.changePct) ? item.changePct : null, locale);
              /* Hapın altında tek söz: görüş bu yayında döndüyse o, değilse
                 dikkat isteyen durum ("Alım Bölgesinde"), ikisi de yoksa
                 yayın anının yüzdesi. Hep nötr: satırın rengi hapta. */
              const note = item.changed ?? (item.rank !== null ? item.status : null);
              return (
                <li key={item.symbol} data-fold={open.has(item.symbol) ? undefined : ""}>
                  <Link href={technicalHref(item.symbol)} prefetch={false} className={styles.row}
                    aria-label={[item.symbol, item.name, label, item.changed, change, item.status].filter(Boolean).join(" · ")}
                    title={item.status ?? undefined}>
                    <LogoTile symbol={item.symbol} logoUrl={item.logoUrl} size="md" className={styles.logo} />
                    <span className={styles.identity}>
                      <b>{item.symbol}</b>
                      {item.name && <span>{item.name}</span>}
                    </span>
                    <span className={styles.readings}>
                      {item.verdict && <VerdictPill verdict={item.verdict} label={label} size="sm" />}
                      {(note || item.changePct !== null) && (
                        <span className={cn(!note && "numeral", styles.signal)} data-alert={(note && item.alert) || undefined}>
                          {note ?? change}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </FoldToggle>
        {/* BEKLEYENLER TEK SATIR: bir görüş değil bir eksik; logo ızgarası
            yerine künye satırı (yayın yok, hücre gidecek analiz bulamaz).
            Dağılım şeridinde nötr dilim olarak sayılı; telefonda yalnız o
            sayı (1 Ocak 2027). */}
        {pending.length > 0 && (
          <p className={cn(styles.pending, styles.wideOnly)}>
            <span className={styles.pendingTag}>{t.technical.pendingLabel}</span>
            <span className={styles.pendingSymbols}><SymbolRun symbols={pending.map((item) => item.symbol)} /></span>
          </p>
        )}

        {/* Yayın künyesi panelin dibinde, hairline ile ayrık düz satırlar
            (`.claude/rules/arayuz.md` → ekran sırası: künye metinden sonra).
            "Sıradaki Yayın": elindeki görüş ne kadar süre geçerli
            (gerekçe `nextEdition`). */}
        {(latest || next) && (
          <dl className={styles.editions}>
            {latest && (
              <div>
                <dt>{t.technical.latestEdition}</dt>
                <dd className="numeral">{latest}</dd>
              </div>
            )}
            {/* Telefonda yalnız son yayın (22 Aralık 2026): elindeki görüşün
                yaşı kalır, takvimi ve yöntem notu düşer. */}
            {next && (
              <div className={styles.wideOnly}>
                <dt>{t.technical.nextEdition}</dt>
                <dd className="numeral">{next}</dd>
              </div>
            )}
          </dl>
        )}
        {groups.some((group) => group.items.length > 0) && <p className={cn(styles.note, styles.wideOnly)}>{t.technical.statusNote}</p>}
      </div>
    </Panel>
  );
}
