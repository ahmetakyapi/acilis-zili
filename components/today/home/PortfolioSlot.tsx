import type { CSSProperties } from "react";
import { ArrowRight, CaretRight, Plus } from "@phosphor-icons/react/dist/ssr";
import { auth } from "@/auth";
import { HomePulse } from "@/components/today/home/HomePulse";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { Money } from "@/components/portfolio/Money";
import { ClaudeBrief } from "@/components/portfolio/ClaudeBrief";
import { getAdmin } from "@/lib/admin";
import { PrivacyToggle } from "@/components/portfolio/PrivacyToggle";
import { ButtonLink, ChangePill, DataStamp, LogoTile, Panel, PanelLink } from "@/components/ui/primitives";
import { formatLira } from "@/lib/fx";
import type { Dictionary, Locale } from "@/lib/i18n";
import { panelModel } from "@/lib/portfolio-panel";
import { loadPortfolio, loadPortfolioSnapshot, type PortfolioSnapshot } from "@/lib/portfolio-snapshot";
import { getPrivacy } from "@/lib/privacy-server";
import { dayName } from "@/lib/portfolio";
import { cn, directionOf, directionText, formatPercent, formatPercentPlain, formatPrice, plural } from "@/lib/utils";
import styles from "./PortfolioSlot.module.css";

/** Sunucunun bastığı en çok pozisyon satırı; TABANDAN sonrası `hidden` + `data-fill`. */
const MAX_ROWS = 8;
/** Pay ailesi — /portfoy'un halkasıyla AYNI tonlar (`--share-1..4`, `--share-rest`):
 *  okur MU'yu iki ekranda aynı renkte görür. Yön anlamı taşımaz. */
const SHARE_TOKENS = ["var(--share-1)", "var(--share-2)", "var(--share-3)", "var(--share-4)"] as const;
/** JS kapalıyken ve dar ekranda görünen satır sayısı: dağılım şeridinde
 *  ADIYLA renklenen dilim sayısı kadar (10 Kasım, sahibinin isteği: "4 tane
 *  hissemizi de yazalım"). Üçtü; şerit ve lejant dört isim sayarken liste
 *  dördüncüyü (MRVL %7) göstermiyordu. Beşinci ve sonrası lejantta "Diğer". */
const BASE_ROWS = SHARE_TOKENS.length;
const REST_TOKEN = "var(--share-rest)";

/**
 * Ana sayfanın portföy yuvası (28 Eylül; yeniden tasarım 10 Kasım gecesi).
 *
 * PORTFÖYÜ OLANA PORTFÖYÜ, MİSAFİRE NABIZ. Sahibinin isteği iki şeyi birden
 * çözüyordu: portföy tutan okuyucu ana sayfada kendi sayısını görsün, ve
 * sağ kolon sol kolondan uzun kalmasın (ölçüldü, misafir: 1024'te 45,
 * 1280'de 100, 1440'ta 117 piksel; oturumlu okuyucuda favoriler paneli
 * uzadıkça fark büyüyor). Misafire aynı yerde kompakt Piyasa Nabzı basılıyor.
 * 10 KASIM GECESİ: giriş yapmış ama pozisyonu olmayan okura nabız yerine
 * DAVET KARTI (sahibinin brifi: "pozisyon ekle"). Nabız ona da gidiyordu ve
 * panel portföyün bu sayfada yaşadığını hiç söylemiyordu. Tablo okunamazsa
 * (migration yok, veritabanı düştü) eskisi gibi nabız.
 *
 * Sayılar /portfoy ile AYNI zincirden (`loadPortfolioSnapshot`); panelin
 * kendi hesabı `lib/portfolio-panel.ts`te (sembol başına satır, dağılım,
 * bugünü en çok taşıyan, yoğunlaşma).
 */
export async function PortfolioSlot({ locale, t }: { locale: Locale; t: Dictionary }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return <HomePulse locale={locale} t={t} />;
  const [snapshot, privacy] = await Promise.all([loadPortfolioSnapshot(userId), getPrivacy()]);
  /* Site sahibinde kartın altında danışmanın günlük özeti (11 Kasım). */
  const owner = snapshot ? (await getAdmin())?.userId === userId : false;
  if (snapshot) return <PortfolioSummary snapshot={snapshot} privacy={privacy} locale={locale} t={t} owner={owner} />;
  /* `loadPortfolio` istek içinde önbellekli: ikinci soru ücretsiz. */
  const data = await loadPortfolio(userId);
  if (!data.ok) return <HomePulse locale={locale} t={t} />;
  return <PortfolioInvite t={t} />;
}

/**
 * Pozisyonu olmayan okura davet. Panel içi tek satırlık boş durum: sahne
 * yok (`.claude/rules/arayuz.md` → Mürekkep Sahneleri), ama boş bir kutu da
 * değil — portföy dolunca burada ne göreceği tek cümlede, eylem tek dolu
 * buton (`/portfoy?ekle=` ekleme penceresini açık getirir).
 * TEK CÜMLE (28 Kasım, Görsel Tur 5): başlık + gövde iki metindi ("Portföyünü
 * Buraya Taşı" + cümle) ve panel `h2`si zaten "Portföyün" diyordu. Şimdi
 * kulvar, tek cümle ve buton; geniş kapta (≥ 560) cümle ile buton aynı
 * hatta, kart 202 → 150 piksel (1440).
 */
function PortfolioInvite({ t }: { t: Dictionary }) {
  const L = t.today;
  return (
    <Panel className={styles.panel}>
      <div className={styles.head}>
        <h2 className="display-ink display-ink-tight w-fit text-lead font-semibold tracking-[var(--track-title)]">{L.portfolioSummary}</h2>
      </div>
      <div className={styles.invite}>
        {/* Boş hâlin çizimi: dağılım şeridinin kulvarı, dolacak yer. */}
        <span className={styles.inviteLane} aria-hidden />
        <p className={styles.inviteBody}>{L.portfolioEmptyBody}</p>
        <ButtonLink href="/portfoy?ekle=" variant="primary">
          <Plus size={16} weight="bold" aria-hidden />
          {L.portfolioEmptyAction}
        </ButtonLink>
      </div>
    </Panel>
  );
}

function PortfolioSummary({
  snapshot,
  privacy,
  locale,
  t,
  owner = false,
}: {
  snapshot: PortfolioSnapshot;
  privacy: boolean;
  locale: Locale;
  t: Dictionary;
  owner?: boolean;
}) {
  const { views, totals, names, quotes, days, day, dayBasis } = snapshot;
  const L = t.today;
  const usd = (value: number, signed = false, digits = 2) =>
    `${signed && value > 0 ? "+" : ""}${formatPrice(value, locale, { currency: true, digits })}`;
  const model = panelModel(views, days);
  const colorOf = (index: number) => (index < SHARE_TOKENS.length ? SHARE_TOKENS[index] : REST_TOKEN);

  const pnlUsdPct = totals.costUsd > 0 ? (totals.pnlUsd / totals.costUsd) * 100 : null;
  const pnlTlPct = totals.pnlTl !== null && totals.costTl ? (totals.pnlTl / totals.costTl) * 100 : null;
  const basisLabel =
    dayBasis === "session"
      ? t.companyCard.session
      : dayBasis === "pre-market"
        ? t.companyCard.preMarket
        : dayBasis === "after-hours"
          ? t.companyCard.afterHours
          : dayBasis === "sessionClose"
            ? t.companyCard.sessionClose
            : null;
  const todayName = dayName(snapshot.sessionDate, snapshot.dayIsToday, locale, L.portfolioToday);
  const showDay = basisLabel !== null && day.covered > 0;
  const rest = model.slices.find((slice) => slice.symbol === null);
  const rows = model.holdings.slice(0, MAX_ROWS);
  /* Parti değil şirket sayılır; Portföy ekranı da öyle (allocation.ts). */
  const count = new Set(views.map((view) => view.symbol)).size;

  /* K/Z ölçüleri: dolar ve lira, yan yana. */
  const tiles = [
    { key: "usd", label: L.portfolioPnlUsd, amount: usd(totals.pnlUsd, true, 0), pct: pnlUsdPct, tone: totals.pnlUsd as number | null },
    { key: "tl", label: L.portfolioPnlTl, amount: formatLira(totals.pnlTl, locale, 0, true), pct: pnlTlPct, tone: totals.pnlTl },
  ];
  const dayTone = showDay ? directionOf(day.changeUsd) : null;
  const totalValue = usd(totals.valueUsd);

  /* YENİDEN TASARIM (10 Kasım, ikinci tur — sahibinin itirazı: "bu çok
     kötü… gerçek bir designer gibi olsun"). Önceki kart bir TABLO gibi
     okunuyordu: üç satırlık ölçü defteri, renk lejantı, sütun başlıklı
     pozisyon ızgarası; gözün duracağı tek bir an yoktu. Kurgu üç katman:
     kahraman, iki K/Z ölçüsü, dağılım şeridi + pozisyonlar.
     ÜÇÜNCÜ TUR (28 Kasım, Görsel Tur 5; sahibinin sözü: "ana sayfadaki
     portföy sayfasını da iyileştir, çok daha iyi durabilir"):
       1. KAHRAMAN BUGÜNÜN DEĞİŞİMİ. Ana sayfaya her sabah gelen okurun
          sorusu "bugün ne yaptı"; toplam değer onun altında ikinci sayı.
          Kahraman yön renginde (degrade değil: veri paneli), yanında yüzde
          hapı. Seans kanıtlanmıyorsa (hafta sonu, bayat paket) kahraman
          eskisi gibi toplam değer, yön rengi yok.
       2. K/Z KAROLARI DÜZ ÖLÇÜYE İNDİ: iki tonlu kutu ve tepe şeritleri
          kahramanla yarışıyordu; şimdi hairline'la ayrılmış iki sütun.
       3. SATIRLARIN PAY ÇUBUĞU KALKTI: aynı pay hem dağılım şeridinde hem
          her satırda çubuk + yüzde olarak çiziliyordu ("aynı satır + çubuk +
          yüzde kalıbı bir bölümde yinelenmez", arayüz kuralı). Satırda
          şeridin rengindeki kare ve payın yüzdesi kaldı; eşleme o kareyle.
          Satırlar tonlu karo değil, hairline'lı düz liste.
       4. Claude bölümünün karo ızgarası (aynı hisselerin ikinci listesi)
          kalktı; tek birincil buton (ClaudeBrief.tsx).
     Ölçüm (sahte sağlayıcı, oturumlu, sekiz sembol, seans içi):
     PortfolioSlot.module.css başında. */
  return (
    <Panel className={styles.panel}>
      {/* BAŞLIK: ad solda; sağda gizleme anahtarı ve "Tümünü Gör". Anahtar
          ikon (görünür 36, hedef 44): dar rayda etiketli düğme başlığı iki
          satıra bölüyordu. */}
      <div className={styles.head}>
        <h2 className="display-ink display-ink-tight w-fit text-lead font-semibold tracking-[var(--track-title)]">{L.portfolioSummary}</h2>
        <div className={styles.headActions}>
          <PrivacyToggle
            initial={privacy}
            compact
            labels={{ hide: t.lira.portfolio.hideAmounts, show: t.lira.portfolio.showAmounts }}
          />
          <PanelLink href="/portfoy">{t.common.showAll}</PanelLink>
        </div>
      </div>

      {/* GENİŞ KAP (10 Kasım, kart sol kolona geçti — page.tsx): ≥ 680
          piksellik kapta iki sütun, özet (kahraman, K/Z, dağılım) solda,
          pozisyonlar sağda; Claude bölümü altta tam genişlik. Dar kapta
          (telefon) iki sarmal da alt alta akar. */}
      <div className={styles.body}>
      <div className={styles.summaryCol}>
      {/* KAHRAMAN: bugünün değişimi (yalnız seansı KANITLANAN kotasyondan),
          kanıt yoksa toplam değer. Künye üstte, sayı panelin en büyük
          puntosu, altında toplam değer ve lira karşılığı. */}
      <div className={styles.hero}>
        {showDay && dayTone ? (
          <>
            <span className={styles.label}>
              {todayName} · {basisLabel}
            </span>
            <p className={styles.heroLine}>
              <strong className={cn("numeral", styles.heroValue, directionText(dayTone))}>
                <Money>{usd(day.changeUsd, true)}</Money>
              </strong>
              <ChangePill changePct={day.changePct} locale={locale} />
            </p>
            <p className={cn("numeral", styles.heroSub)}>
              <span className={styles.heroSubLabel}>{L.portfolioValue}</span>
              <b className={styles.heroTotal}>
                <Money>{totalValue}</Money>
              </b>
              {totals.valueTl !== null && (
                <span className={styles.heroMuted}>
                  <span aria-hidden>· </span>
                  <Money>{formatLira(totals.valueTl, locale, 0)}</Money>
                </span>
              )}
            </p>
          </>
        ) : (
          <>
            <span className={styles.label}>{L.portfolioValue}</span>
            <strong className={cn("numeral", styles.heroValue, styles.heroNeutral)}>
              <Money>{totalValue}</Money>
            </strong>
            {totals.valueTl !== null && (
              <p className={cn("numeral", styles.heroSub)}>
                <span className={styles.heroMuted}>
                  <Money>{formatLira(totals.valueTl, locale, 0)}</Money>
                </span>
              </p>
            )}
          </>
        )}
      </div>

      <dl className={styles.tiles}>
        {tiles.map((tile) => {
          const tone = tile.tone === null ? null : directionOf(tile.tone);
          return (
            <div key={tile.key} className={styles.tile}>
              <dt className={styles.tileLabel}>{tile.label}</dt>
              <dd className={cn("numeral", styles.tileAmount, tone ? directionText(tone) : "text-muted")}>
                <Money>{tile.amount}</Money>
              </dd>
              <dd className={cn("numeral", styles.tilePct, tone ? directionText(tone) : "text-muted")}>
                {formatPercent(tile.pct, locale)}
              </dd>
            </div>
          );
        })}
      </dl>

      {/* DAĞILIM: tek yüzde yüzlük KALIN şerit (12 piksel — panelin
          çizimi, `.claude/rules/arayuz.md` → "Büyüklük kalın yatay
          şeritle"). Renk pay ailesinden, yön değil; dilimler soldan dolar
          (`bar-fill`, kademe `--step`). Lejant yok: her dilimin rengi
          satırın karesinde. Pozisyon sayısı etiket satırının sağında
          (28 Kasım: kahramanın altından buraya; sayı dağılımın künyesi).
          "Diğer"in kimleri kapsadığı şeridin altında düz künye
          (dokunmatikte `title` açılmıyor). Tek sembollü portföyde şerit
          basılmaz. */}
      {model.slices.length > 1 && (
        <div className={styles.weights}>
          <span className={styles.weightsHead}>
            <span className={styles.label}>{L.portfolioWeights}</span>
            <span className={cn("numeral", styles.label)}>
              {plural(count, L.portfolioPositionsOne, L.portfolioPositions).replace("{n}", String(count))}
            </span>
          </span>
          <span className={styles.stack} data-draw role="img" aria-label={model.slices.map((slice) => L.portfolioAria.replace("{symbol}", slice.symbol ?? L.portfolioOther).replace("{pct}", String(Math.round(slice.pct)))).join("; ")}>
            {model.slices.map((slice, index) => (
              <i
                key={slice.key}
                className={cn("bar-fill", styles.slice)}
                style={{ flexGrow: slice.pct, background: slice.symbol ? colorOf(index) : REST_TOKEN, "--i": index } as CSSProperties}
              />
            ))}
          </span>
          {rest && (
            <p className={styles.legendNote}>
              <span className={styles.swatch} style={{ background: REST_TOKEN }} aria-hidden />
              {L.portfolioOtherHint.replace("{symbols}", rest.members.join(", "))}
              <b className="numeral">{formatPercentPlain(rest.pct, locale, 0)}</b>
            </p>
          )}
        </div>
      )}

      </div>

      <div className={styles.positionsCol}>
      {/* POZİSYONLAR — düz liste, sütun başlığı yok. Satır: logo · sembol
          (altında pay karesi, pay yüzdesi ve ad) · bugünün hapı (yalnız
          kanıtlı seans; yoksa basılmaz) · değer (altında toplam K/Z) · ok.
          Taban dört satır (`BASE_ROWS`), sekize kadar yedek `hidden` +
          `data-fill` (`FillColumn` kolon dibine göre açar).
          SATIR BİR BAĞLANTI VE BUNU SÖYLÜYOR (10 Kasım, sahibinin sözü: "bir
          tıkla detaya gitme işi güzel"): hover'da `primary-tint` zemin, sağ
          kenarında iç bağlantı oku (hover'da 3 piksel), basışta 0,992. */}
      <ul className={styles.rows}>
        {rows.map((holding, index) => {
          const sliceIndex = model.slices.findIndex((slice) => slice.symbol === holding.symbol);
          const color = sliceIndex >= 0 ? colorOf(sliceIndex) : REST_TOKEN;
          const name = names[holding.symbol]?.name;
          const totalTone = holding.pnlPct === null ? null : directionOf(holding.pnlPct);
          return (
            <li
              key={holding.symbol}
              className={styles.rowItem}
              hidden={index >= BASE_ROWS || undefined}
              data-fill={index >= BASE_ROWS || undefined}
            >
              <Link href={`/hisse/${holding.symbol}`} prefetch={false} className={styles.row}>
                <LogoTile symbol={holding.symbol} logoUrl={names[holding.symbol]?.logoUrl} size="md" className={styles.logo} />
                <span className={styles.identity}>
                  <span className={cn("numeral", styles.symbol)}>{holding.symbol}</span>
                  <span className={styles.meta}>
                    <span className={styles.swatch} style={{ background: color }} aria-hidden />
                    <span className={cn("numeral", styles.share)}>
                      <span className="sr-only">{L.portfolioWeights}: </span>
                      {formatPercentPlain(holding.weight, locale, holding.weight >= 10 ? 0 : 1)}
                    </span>
                    {name && <span className={styles.name}>{name}</span>}
                  </span>
                </span>
                {model.hasDay && holding.dayPct !== null ? (
                  <span className={styles.day}>
                    <span className="sr-only">{todayName}: </span>
                    <ChangePill changePct={holding.dayPct} locale={locale} size="sm" />
                  </span>
                ) : null}
                <span className={styles.figures}>
                  <span className={cn("numeral", styles.value)}>
                    <Money>{usd(holding.valueUsd, false, 0)}</Money>
                  </span>
                  <span className={styles.total}>
                    <span className={styles.totalLabel}>{L.portfolioColTotal}</span>
                    <b className={cn("numeral", totalTone ? directionText(totalTone) : "text-muted")}>
                      {formatPercent(holding.pnlPct, locale, 1)}
                    </b>
                  </span>
                </span>
                <CaretRight size={14} weight="bold" aria-hidden className={styles.caret} />
              </Link>
            </li>
          );
        })}
      </ul>
      </div>
      </div>

      {/* CLAUDE · BUGÜN (11 Kasım; 28 Kasım kompakt): başlık + özet + tema
          hapları, bilanço çipleri ve tek birincil buton. Gerekçe ve ölçüm
          components/portfolio/ClaudeBrief.tsx. */}
      <ClaudeBrief
        locale={locale}
        owner={owner}
        labels={{ brief: t.claudeBrief, scan: t.portfolioScan, desk: t.earningsDesk, advisor: t.portfolioAdvisor }}
      />

      {/* KÜNYE SADELEŞTİ (10 Kasım, sahibinin sorusu: "kartın altındaki
          bilgilere gerek var mı"). Burada iki ikonlu cümle vardı: "bugün
          portföyü en çok X oynattı" ve yoğunlaşma ("MU tek başına %47…").
          İkisi de kartta zaten okunuyordu — ilki pozisyonların bugünkü
          haplarında, ikincisi dağılım şeridinde ve satırların payında;
          yoğunlaşmanın ayrıntısı alttaki risk okumasında. Yalnız eksik
          fiyat uyarısı kaldı: o başka yerde yazmıyor. Hesap
          `lib/portfolio-panel.ts`te duruyor (testli; /portfoy/analiz da
          aynısını okuyor). 28 Kasım: tur brifi "en çok katkı yapan tek
          satır" istedi; bu kayıtlı karar yüzünden geri gelmedi. */}
      {(totals.partial || (showDay && (day.soldExcluded.length > 0 || !day.salesKnown))) && (
        <div className={styles.notes}>
          {totals.partial && <p className={styles.note}>{L.portfolioPartial}</p>}
          {showDay && day.soldExcluded.length > 0 && (
            <p className={styles.note}>{t.portfolioDay.soldExcluded.replace("{symbols}", day.soldExcluded.join(", "))}</p>
          )}
          {showDay && !day.salesKnown && <p className={styles.note}>{t.portfolioDay.salesUnknown}</p>}
        </div>
      )}

      <div className={styles.foot}>
        {quotes ? (
          <DataStamp quiet labels={t.data} source={quotes.source} at={quotes.fetchedAt} stale={quotes.stale} locale={locale} />
        ) : (
          <span />
        )}
        <Link href="/portfoy/analiz" prefetch={false} className={styles.footLink}>
          {L.portfolioRiskLink}
          <ArrowRight size={13} weight="bold" aria-hidden />
        </Link>
      </div>
    </Panel>
  );
}
