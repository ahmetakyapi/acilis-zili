import { verdictLabel, verdictOf, type VerdictKey } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Quote } from "@/lib/providers/types";
import type { TechnicalAnalysisRow } from "@/lib/schema";
import { formatRange, technicalHref } from "@/lib/technical";
import { planFacts, planStatusTone } from "@/lib/technical-plan-status";
import { atlasGeometry, atlasSentence, domainFraction, type AtlasSummary } from "@/lib/technical-visuals";
import { formatPercent, formatPercentPlain, formatPrice } from "@/lib/utils";
import { PlanAtlasView, type AtlasGroup, type AtlasRowView } from "./PlanAtlasView";

type PlanAtlasItem = {
  row: TechnicalAnalysisRow;
  quote: Quote | null;
  company: string | null;
  /** Kotasyon varken etiket (`livePriceLabel`, kartla aynı). */
  priceLabel: string;
};

const GROUP_ORDER: readonly VerdictKey[] = ["buy", "hold", "sell"];

/**
 * İMZA GÖRSELİ: "16 Hisse, Tek Harita" (25 Ekim, görsel zirve turu).
 *
 * Pano on altı kartı alt alta diziyordu ve "hangisi alım bölgesine yakın"
 * sorusu on altı rozetin tek tek okunmasıydı (telefonda ~9.000 piksel). Bu
 * panel aynı soruyu tek ekranda cevaplıyor: her hisse bir satır, ölçek
 * ortak (stop = 0, ilk hedef = 1; gerekçe `lib/technical-visuals.ts`),
 * satırlar fiyatın plandaki yerine göre sıralı — çubuklar kısadan uzuna
 * bir merdiven kuruyor ve merdivenden kopan satır kendini gösteriyor
 * (10 Kasım: fiyat noktası yerine stoptan fiyata uzanan kalın çubuk;
 * gerekçe `PlanAtlasView`).
 *
 * VERİ KARTLA AYNI KAYNAKTAN. Fiyat kartın fiyatı (canlı kotasyon, yoksa
 * analiz anı), durum kartın ve açılış listesinin `planFacts`ı, tepedeki
 * cümle aynı durumları sayan `atlasSummary`den. Kotasyonu olmayan satırın
 * çubuğu içi boş (yalnız kenar) ve künyesi "Analiz Anında": eski bir fiyat seans
 * içi gibi basılmıyor (CLAUDE.md, veri dürüstlüğü 4).
 *
 * Sunucu bileşeni: bütün sayılar burada biçimleniyor; istemci adası
 * (`PlanAtlasView`) yalnız hangi satırın açık olduğunu tutuyor.
 */
export function PlanAtlas({
  items,
  summary,
  locale,
  t,
}: {
  items: readonly PlanAtlasItem[];
  summary: AtlasSummary;
  locale: Locale;
  t: Dictionary;
}) {
  const v = t.technicalVisuals;
  const money = (value: number) => formatPrice(value, locale, { currency: true });

  const rows: (AtlasRowView & { sortKey: number })[] = items.map(
    ({ row, quote, company, priceLabel }) => {
      const verdict = verdictOf(row.stance);
      const price = quote?.price ?? row.snapshot.price;
      const fromSnapshot = !quote;
      const drawn = atlasGeometry({
        verdict,
        price,
        entryLow: row.entryLow,
        entryHigh: row.entryHigh,
        stop: row.stop,
        targets: row.targets,
        supports: row.supports,
        resistances: row.resistances,
      });
      /* Plansız TUT satırı grubun ekseninde (stop → hedef) çizilemez; seviye
         ölçeğiyle çizmek aynı eksende başka bir şey göstermek olurdu. */
      const geometry = verdict !== "sell" && drawn?.scale === "levels" ? null : drawn;
      /* DURUM KARTLA VE AÇILIŞ LİSTESİYLE AYNI HESAPTAN (19 Aralık 2026,
         birleştirme incelemesi): satırın etiketi ve tonu `planFacts`in
         `kind`ı; eski `planPosition` + `planPositionLabel` ikilisi aynı
         hisseye listeden farklı bir ad veriyordu ("Bölgenin %0,6 Altında"
         ↔ "Stopa Yakın"). */
      const facts = planFacts(verdict, price, row);
      const planned = facts.kind !== "noBuy" && facts.kind !== "noData";
      const statusTone = planStatusTone(facts.kind);
      const tone: AtlasRowView["distanceTone"] = statusTone === "up" || statusTone === "down" ? statusTone : undefined;

      /* Sağ sütun: fiyatın ölçeğin referansına göre yeri, işaretli. Plan
         ölçeğinde referans alım bölgesi (kart cümlesinin sayısı), seviye
         ölçeğinde 1'deki seviye. Renk durumun tonundan. */
      let distance = "";
      let distanceTone: AtlasRowView["distanceTone"];
      if (geometry?.scale === "plan" && planned && facts.side !== null) {
        distanceTone = tone;
        if (facts.kind === "belowStop") distance = v.belowStop;
        else if (facts.kind === "nearStop" && facts.side === "inZone") distance = t.planStatus.label.nearStop;
        else if (facts.side === "inZone") distance = v.inZone;
        else distance = formatPercent(facts.side === "above" ? facts.zonePct ?? 0 : -(facts.zonePct ?? 0), locale, 1);
      } else if (geometry && price !== null) {
        distance = formatPercent(((price - geometry.unit) / geometry.unit) * 100, locale, 1);
      }

      /* Ayrıntı satırları — kartın üç hücresinin sayıları, aynı biçimle. */
      const lines: AtlasRowView["facts"] = [];
      if (geometry?.scale === "plan" && row.entryLow !== null && row.entryHigh !== null) {
        lines.push({ label: t.technical.entryZone, value: formatRange(row.entryLow, row.entryHigh, locale) });
        const targets = [...row.targets].sort((a, b) => a - b);
        targets.forEach((target, index) =>
          lines.push({ label: t.technical.target.replace("{n}", String(index + 1)), value: money(target), tone: "up" }),
        );
        if (row.stop !== null) {
          lines.push({ label: t.technical.stop, value: money(row.stop), tone: "down" });
          if (price !== null && price > row.stop) {
            lines.push({ label: v.distanceStop, value: formatPercentPlain(((price - row.stop) / price) * 100, locale, 1) });
          }
        }
        /* Risk/getiri kartla aynı kaynaktan: plan bozulmuşken ya da hedef
           geçilmişken yazılmaz (`planFacts` → `ratio: null`). */
        if (facts.ratio !== null) {
          lines.push({
            label: t.technical.riskReward,
            value: t.technical.riskRewardValue.replace("{n}", formatPrice(facts.ratio, locale, { digits: 1 })),
          });
        }
      } else if (geometry && price !== null) {
        lines.push({
          label: verdict === "sell" ? v.axisSell : t.technical.planNearestResistance,
          value: money(geometry.unit),
          tone: verdict === "sell" ? "down" : undefined,
        });
        lines.push({ label: t.technical.planNearestSupport, value: money(geometry.base) });
        lines.push({
          label: verdict === "sell" ? v.distanceSell : t.technical.planToResistance,
          value: formatPercentPlain(((geometry.unit - price) / price) * 100, locale, 1),
        });
        lines.push({ label: v.distanceSupport, value: formatPercentPlain(((price - geometry.base) / price) * 100, locale, 1) });
      }

      return {
        symbol: row.symbol,
        company,
        verdict,
        stance: verdictLabel(verdict, t),
        href: technicalHref(row.symbol),
        geometry,
        fromSnapshot,
        priceText: formatPrice(price, locale, { currency: true }),
        priceLabel: fromSnapshot ? t.technical.atAnalysis : priceLabel,
        positionText: planned && facts.price !== null ? t.planStatus.label[facts.kind] : null,
        distance,
        distanceTone,
        facts: lines,
        /* OKUMA PANELİ GEREKÇEYİ DE TAŞIYOR (10 Kasım). Panel yalnız
           sayılardı ve 1440'ta 372 piksel tutuyordu, yanındaki 16 satırlık
           çizim 650: altında ~280 piksel boş kalıyordu (ölçüldü). Kartın
           gerekçe cümlesi (kayıttaki `copy.headline`, yeni veri değil) panele
           indi: okur satırın üstüne gelince sayıyla birlikte NEDENİ de
           okuyor. Çevirisi yoksa kartla aynı kural: orijinal metin. */
        headline: (locale === "en" ? (row.copy.en ?? row.copy.tr) : row.copy.tr).headline,
        headlineLang: locale === "en" && !row.copy.en ? "tr" : locale,
        /* Plansız ya da çizilemeyen satır grubun sonunda. */
        sortKey: geometry ? geometry.norm : Number.POSITIVE_INFINITY,
      };
    },
  );

  const groups: AtlasGroup[] = GROUP_ORDER.flatMap((verdict) => {
    const members = rows.filter((row) => row.verdict === verdict).sort((a, b) => a.sortKey - b.sortKey);
    if (members.length === 0) return [];
    /* Grubun ekseni: AL/TUT plan ölçeğinde, SAT seviye ölçeğinde. Alım
       planı olmayan TUT satırı seviye ölçeğine düşmüyor (`atlasGeometry`
       çağrısının yanı) — iki ölçek aynı grupta karışmasın. */
    const planScale = verdict !== "sell";
    return [
      {
        verdict,
        label: verdictLabel(verdict, t),
        count: members.length,
        axisStart: planScale ? v.axisStop : v.axisSupport,
        axisEnd: planScale ? v.axisTarget : v.axisSell,
        column: planScale ? v.columnPlan : v.columnLevels,
        note: planScale ? null : v.sellScaleNote,
        rows: members,
      },
    ];
  });

  /* Fiyat künyesi: satırların hepsi aynı etiketi taşıyorsa o; karışıksa
     en temkinlisi ("Son Fiyat") — hiçbir satırı olduğundan taze göstermez. */
  const quoted = rows.filter((row) => !row.fromSnapshot).map((row) => row.priceLabel);
  const basis = quoted.length === 0
    ? t.technical.atAnalysis
    : quoted.every((label) => label === quoted[0])
      ? quoted[0]
      : t.market.lastPrice;

  const sentence = atlasSentence(summary, {
    zoneSome: v.sentenceZoneSome,
    zoneNone: v.sentenceZoneNone,
    nearOne: v.sentenceNearOne,
    nearMany: v.sentenceNearMany,
    stopOne: v.sentenceStopOne,
    stopMany: v.sentenceStopMany,
    stopNone: v.sentenceStopNone,
    belowOne: v.sentenceBelowOne,
    belowMany: v.sentenceBelowMany,
  });

  return (
    <PlanAtlasView
      title={v.atlasTitle.replace("{n}", String(items.length))}
      sentence={sentence}
      basis={`${v.priceBasis}: ${basis}`}
      groups={groups}
      anySnapshot={rows.some((row) => row.fromSnapshot)}
      /* 0 ve 1'in eksendeki yeri — her satırda kılavuz çizgisi. */
      axis={{ zero: domainFraction(0), one: domainFraction(1) }}
      copy={{
        label: v.atlasLabel,
        scaleNote: v.scaleNote,
        legendZone: v.legendZone,
        legendPrice: v.legendPrice,
        legendSnapshot: v.legendSnapshot,
        legendStop: v.legendStop,
        legendTarget: v.legendTarget,
        noLevels: v.noLevels,
        noPlan: v.noPlan,
        details: v.details,
        openPlan: v.openPlan,
        hint: v.hint,
        thesis: t.technical.thesisLabel,
      }}
    />
  );
}
