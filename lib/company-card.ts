import "server-only";

import type { CompanyCardRecord } from "@/components/ui/CompanyCard";
import { indexMemberOf } from "@/db/seed/indices";
import { companySector } from "@/lib/company-sector";
import { dayRangeZone, rangePosition } from "@/lib/day-range";
import { liveMarketCap, type SymbolMeta } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { logoSrc } from "@/lib/logos";
import { displayBasis, quoteBasis, isSessionTrade, todayEt, type MarketStatus } from "@/lib/market-hours";
import type { Quote } from "@/lib/providers/types";
import { industryLabel } from "@/lib/sectors";
import { ordinarySharesPerAds } from "@/lib/market-cap";
import { formatEtDateCompact, formatMoneyCompact, formatPercent, formatPrice, SIGN_GAP } from "@/lib/utils";

/**
 * Şirket kartının kaydı — SUNUCUDA, biçimlenmiş dizelerle.
 *
 * Neden sunucuda: sektör server-only endeks tohumundan (`companySector`),
 * piyasa değeri canlı hesaptan (`liveMarketCap`), künye seans mantığından
 * (`quoteBasis`) geliyor. İstemciye yalnızca sonuç dizeleri iniyor.
 */

/** Yüzeyin kayda eklediği ya da değiştirdiği alanlar. */
export type CompanyCardExtra = {
  /** Dizin hesapladıysa kart aynı değeri kullanır. Açık null da korunur. */
  marketCap?: number | null;
  /**
   * Fiyatı YÜZEY veriyor (teknik fotoğrafın fiyatı gibi) — kotasyon yerine.
   * `basis` o fiyatın künyesi ("Analiz Anında"); verilmezse künye yok.
   */
  price?: { value: number | null; changePct: number | null; change?: number | null; basis?: string; live?: boolean };
  badge?: CompanyCardRecord["badge"];
  facts?: [string, string][];
  foot?: string;
};

type CompanyCardContext = {
  names: Record<string, SymbolMeta>;
  /** Sayfanın KENDİ kotasyon paketi; null ise kartta fiyat yok. */
  quotes: Record<string, Quote> | null;
  /** Paket bugüne ait ama YAŞLI (`QuoteResult.stale`, bkz. `packCurrent`). */
  stale: boolean;
  status: MarketStatus;
  locale: Locale;
  t: Dictionary;
};

/** Sektör ve varsa alt sektör: "Bilgi Teknolojisi · Yarı İletkenler". */
function sectorLine(symbol: string, meta: SymbolMeta | undefined, locale: Locale): string | null {
  const sector = companySector(symbol, meta?.industry, locale);
  const sub = industryLabel(indexMemberOf(symbol)?.sub, locale);
  if (sector && sub && sub !== sector) return `${sector} · ${sub}`;
  return sector ?? sub;
}

function signedMoney(value: number, locale: Locale): string {
  const body = formatPrice(value, locale, { currency: true });
  return value > 0 ? `+${SIGN_GAP}${body}` : body;
}

/** Aynı enstrüman etiketini dizin, hisse başlığı ve balon paylaşır.
 * ABD fiyatının birimi ADS. Oran fiyatın kendisine uygulanmaz. */
export function adsUnit(symbol: string, t: Dictionary, locale: Locale) {
  const ratio = ordinarySharesPerAds(symbol);
  return ratio === null ? null : t.companyCard.adsUnit.replace("{n}", ratio.toLocaleString(locale));
}

export function companyCardRecord(
  symbol: string,
  ctx: CompanyCardContext,
  extra: CompanyCardExtra = {},
): CompanyCardRecord {
  const { names, quotes, stale, status, locale, t } = ctx;
  const meta = names[symbol];
  const candidate = quotes?.[symbol];
  const quote = candidate?.symbol === symbol && Number.isFinite(candidate.price) && candidate.price > 0 ? candidate : null;
  const inSession = isSessionTrade(quote?.tradedAt, status);
  const card: CompanyCardRecord = { symbol };

  const unit = adsUnit(symbol, t, locale);
  if (unit) card.unit = unit;
  if (meta?.name) card.name = meta.name;
  /* Depoda logosu olan sembolde adres yazılmıyor: `LogoTile` onu sembolden
     buluyor. Yalnızca uzak adrese düşen sembol adres taşıyor. */
  const local = logoSrc(symbol, null);
  const remote = logoSrc(symbol, meta?.logoUrl ?? null);
  if (!local && remote) card.logo = remote;

  const sector = sectorLine(symbol, meta, locale);
  if (sector) card.sector = sector;

  /* Piyasa değeri sayfanın kotasyonuyla CANLI hesaplanıyor — aynı şirket
     iki ekranda iki piyasa değeri taşımasın (`/sirketler`, tema ekranı
     aynı fonksiyonu kullanıyor). Yalnızca USD; yabancı para biriminde
     `SymbolMeta.marketCap` zaten null. */
  const cap = extra.marketCap !== undefined
    ? extra.marketCap
    : liveMarketCap(meta, inSession && !stale ? quote?.price : null);
  if (cap !== null && cap > 0) card.cap = formatMoneyCompact(cap, locale);

  const tone = (changePct: number | null, session: boolean) => {
    /* YÖN RENGİ YALNIZCA BU SEANSTA (Veri dürüstlüğü 4). Son kapanışı
       anlatan değişim nötr yazılıyor, künyesi adıyla söylüyor: yeşil ve
       kırmızı "bugün" der. Renk yalnızca işaretten — bir yargı değil. */
    if (!session || changePct === null || changePct === 0) return;
    card.dir = changePct > 0 ? "up" : "down";
  };

  if (extra.price) {
    const { value, changePct, change, basis, live } = extra.price;
    if (value !== null && Number.isFinite(value) && value > 0) {
      card.price = formatPrice(value, locale, { currency: true });
      if (changePct !== null) card.pct = formatPercent(changePct, locale);
      if (change !== null && change !== undefined) card.amount = signedMoney(change, locale);
      if (basis) card.basis = basis;
      tone(changePct, live ?? false);
    }
  } else if (quote) {
    /* KÜNYE SEANSI KANITLIYOR (CLAUDE.md "Veri dürüstlüğü" 4). Hangi seansı
       anlattığına `quoteBasis` karar veriyor — `isSessionTrade` üzerine
       kurulu tek kaynak; yeni bir kural yazılmıyor. */
    const basis = quoteBasis(quote, status);
    card.price = formatPrice(quote.price, locale, { currency: true });
    if (inSession && quote.changePct !== null && Number.isFinite(quote.changePct)) card.pct = formatPercent(quote.changePct, locale);
    if (inSession && quote.change !== null && Number.isFinite(quote.change)) card.amount = signedMoney(quote.change, locale);
    /* KÜNYE "ŞİMDİ"Yİ DE KANITLIYOR (28 Eylül denetimi): seans kapandıktan
       sonra "Seans İçi" yerine "Seans Kapanışı", yaşlı pakette "Son Fiyat"
       ve yön rengi yok — gerekçe `displayBasis` üzerinde. */
    const shown = displayBasis(basis, stale, status);
    card.basis =
      shown === "session"
        ? t.companyCard.session
        : shown === "sessionClose"
          ? t.companyCard.sessionClose
          : shown === "pre-market"
            ? t.companyCard.preMarket
            : shown === "after-hours"
              ? t.companyCard.afterHours
              : shown === "lastPrice"
                ? t.market.lastPrice
                : t.companyCard.lastClose;
    if (quote.tradedAt && Number.isFinite(quote.tradedAt.getTime())) {
      card.date = formatEtDateCompact(todayEt(quote.tradedAt), locale);
    }
    if (inSession && quote.prevClose !== null && quote.prevClose > 0 && Number.isFinite(quote.prevClose)) {
      card.previous = [t.companyCard.previousClose, formatPrice(quote.prevClose, locale, { currency: true })];
    }
    tone(quote.changePct, inSession && shown !== "lastClose" && shown !== "lastPrice");
  }

  /* Gün aralığı çizgisi — kotasyonun kendi gün barından (açılış öncesinde
     `snapshotToQuote` bu alanları boşaltıyor, yani dünün aralığı bugünün
     fiyatıyla eşleşmez). Fiyat aralığın dışındaysa (seans dışı işlem)
     çizgi basılmıyor: imleç kulvarın dışında bir şey söyleyemez.
     21 Aralık 2026 (sahibinin sözü: "konum kismi mesela anlasilir degil"):
     "Konum %84,3" yerine bölge sözü (`dayRangeZone`), iki uç adıyla ve
     birimiyle, fiyat imin üstünde; önceki kapanış aralığın içindeyse
     kulvarda ince çentik. */
  if (!extra.price && inSession && quote && quote.low !== null && quote.low > 0 && quote.high !== null && Number.isFinite(quote.high) && quote.high > quote.low) {
    const pos = rangePosition(quote.price, quote.low, quote.high);
    if (pos !== null) {
      card.range = {
        pos,
        zone: t.companyCard.rangeZone[dayRangeZone(pos)],
        price: card.price ?? formatPrice(quote.price, locale, { currency: true }),
        low: formatPrice(quote.low, locale, { currency: true }),
        high: formatPrice(quote.high, locale, { currency: true }),
        lowLabel: t.companyCard.rangeLow,
        highLabel: t.companyCard.rangeHigh,
        label: t.companyCard.dayRange,
      };
      const prev = card.previous ? rangePosition(quote.prevClose, quote.low, quote.high) : null;
      if (prev !== null) card.range.prev = prev;
    }
  }

  if (extra.badge) card.badge = extra.badge;
  if (extra.facts?.length) card.facts = extra.facts;
  if (extra.foot) card.foot = extra.foot;
  return card;
}
