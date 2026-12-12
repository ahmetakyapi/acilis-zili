import { NextResponse } from "next/server";
import { desc, inArray } from "drizzle-orm";
import { checkBearer, type AuthOutcome } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { earningsAnalyses, symbols } from "@/lib/schema";
import { storedUsdCap } from "@/lib/market-cap-sql";
import { addEtDays, todayEt } from "@/lib/market-hours";
import { sectorGroupOf } from "@/lib/sectors";
import { SPOTLIGHT_SYMBOLS } from "@/lib/spotlight";
import { getExtrasCoverage } from "@/lib/earnings-extras";
import { getEarningsWithOverrides, sourceFields } from "@/lib/earnings-overrides";

/**
 * Analiz rutini için bağlam paketi.
 *
 * Rutin bu ucu çeker ve iki soruyu cevaplar:
 *   1. Son günlerde hangi BÜYÜK şirketler bilanço açıkladı?
 *   2. Hangilerini zaten yazdım, hangi dilde eksiğim var?
 *
 * Uç bir sıra ÖNERİR ama seçmez: aday listesi piyasa değerine göre sıralı
 * gelir, hangisinin yazılacağına rutin karar verir. Talimatı
 * docs/claude-rutinler.md § 4'te.
 *
 * Rakamlar burada YALNIZCA takvimin bildiği kadarıyla var (sağlayıcının
 * beklenti/gerçekleşen alanları); rutin bunları başlangıç noktası sayar ve
 * gerçek verileri şirketin resmi bülteninden doğrular.
 */

function authorized(request: Request): AuthOutcome {
  return checkBearer(request, process.env.BRIEF_SECRET);
}

/**
 * Aday havuzunun eşikleri — tek sayı değil, iki kademe.
 *
 * Teknoloji ve altyapı tarafında evren daha hızlı değişiyor: 100–200 milyar
 * bandındaki bir yarı iletken, veri merkezi ya da güç altyapısı şirketinin
 * çeyreği, aynı büyüklükteki bir perakendecininkinden çok daha fazla şey
 * anlatıyor. Öteki sektörlerde aynı bandın çoğu "sıradan iyi çeyrek"
 * oluyor ve analiz yazmaya değmiyor.
 */
const CAP_TECH_INFRA = 100e9;
const CAP_GENERAL = 200e9;

/**
 * Eşiğe bakılmaksızın aday sayılan şirketler.
 *
 * Liste burada DURMUYOR: aynı adlar bilanço takviminde ve gün şeridinde de
 * eşiği atlıyor ve üç kopya hâlinde yaşadıklarında biri güncellenip ötekiler
 * unutuluyordu. Tek kaynak `lib/spotlight.ts`; gerekçenin tamamı orada.
 */
const ALWAYS_ELIGIBLE = new Set(SPOTLIGHT_SYMBOLS);

/**
 * "Teknoloji ve altyapı" kümesi.
 *
 * İki sektör grubu doğrudan giriyor; kalanı endüstri adıyla ekleniyor çünkü
 * GICS taksonomisi bu kategoriyi tam karşılamıyor — Rocket Lab "Aerospace &
 * Defense", Bloom Energy "Electrical Equipment", Constellation Energy
 * "Utilities" altında duruyor ve üçü de bu işin altyapısı.
 */
const TECH_INFRA_GROUPS = new Set(["teknoloji", "yari-iletken"]);
const TECH_INFRA_INDUSTRIES = new Set([
  // Uzay ve savunma
  "Aerospace & Defense",
  // Güç ve elektrik ekipmanı
  "Electrical Equipment",
  "Electrical Components & Equipment",
  "Heavy Electrical Equipment",
  // Elektrik üretimi — veri merkezi talebinin ucu buraya çıkıyor
  "Utilities",
  "Electric Utilities",
  "Multi-Utilities",
  "Independent Power Producers & Energy Traders",
  "Renewable Electricity",
  // Şebekeyi ve veri merkezini fiziksel olarak kuranlar
  "Construction & Engineering",
  // Bağlantı katmanı
  "Communications",
  "Telecommunication",
  "Alternative Carriers",
  "Integrated Telecommunication Services",
  "Wireless Telecommunication Services",
  // Veri merkezinin kendisi
  "Data Center REITs",
]);

function isTechInfra(industry: string | null): boolean {
  if (industry && TECH_INFRA_INDUSTRIES.has(industry)) return true;
  return TECH_INFRA_GROUPS.has(sectorGroupOf(industry).key);
}

/** Geriye bakış penceresi — bir haftadan eski bilanço artık haber değil. */
const LOOKBACK_DAYS = 7;
/** `next_window`: rutin yoğun günü önceden görsün diye ileriye bakış. */
const LOOKAHEAD_DAYS = 7;

export async function GET(request: Request) {
  const auth = authorized(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get("days"));
  const lookback =
    Number.isFinite(daysParam) && daysParam > 0 && daysParam <= 60
      ? Math.floor(daysParam)
      : LOOKBACK_DAYS;

  const today = todayEt();
  const from = addEtDays(today, -lookback);

  /* Elle düzeltilmiş takvim (`lib/earnings-overrides.ts`) — sağlayıcının
     yanlış tarihi aday listesini de kaydırıyordu. Geçmiş ve gelecek tek
     sorguda; ikiye `today` sınırında bölünüyor. */
  const calendar = await getEarningsWithOverrides(from, addEtDays(today, LOOKAHEAD_DAYS));
  const reported = calendar.filter((row) => row.reportDate <= today).reverse();
  const ahead = calendar.filter((row) => row.reportDate > today);

  const symbolList = [...new Set(calendar.map((row) => row.symbol))];

  const [profiles, existing, coverage] = await Promise.all([
    symbolList.length > 0
      ? db
          .select({
            symbol: symbols.symbol,
            name: symbols.name,
            exchange: symbols.exchange,
            industry: symbols.industry,
            marketCap: storedUsdCap,
            currency: symbols.currency,
          })
          .from(symbols)
          .where(inArray(symbols.symbol, symbolList))
      : Promise.resolve([]),
    db
      .select({
        id: earningsAnalyses.id,
        symbol: earningsAnalyses.symbol,
        period: earningsAnalyses.period,
        periodLabel: earningsAnalyses.periodLabel,
        locale: earningsAnalyses.locale,
        reportDate: earningsAnalyses.reportDate,
        verdict: earningsAnalyses.verdict,
        score: earningsAnalyses.score,
        quarterlyRevenue: earningsAnalyses.quarterlyRevenue,
        guidance: earningsAnalyses.guidance,
      })
      .from(earningsAnalyses)
      .orderBy(desc(earningsAnalyses.reportDate))
      .limit(400),
    /* Ek tablosu ayrı sorgu: migration inmeden `null` döner ve bu uç yine
       çalışır (lib/earnings-extras.ts). */
    getExtrasCoverage(),
  ]);

  const profileOf = new Map(profiles.map((row) => [row.symbol, row]));

  /* Aynı analiz iki dilde iki satır — rutin için analiz başına TEK kayıt ve
     dillerin listesi kullanışlı: "hangisinin İngilizcesi eksik" tek bakışta
     görünür, geri doldurma da buradan beslenir. */
  const grouped = new Map<
    string,
    {
      symbol: string;
      period: string;
      period_label: string;
      report_date: string;
      verdict: string;
      score: number;
      locales: string[];
      /* Grafik alanları sonradan eklendi; onlardan önce yazılmış analizler
         sayfada metin yığını olarak duruyor. Rutin bu bayrağa bakıp eski
         kayıtları tamamlıyor. */
      has_charts: boolean;
      /* "30 Saniyede" özeti ve segment tablosu — § 4'ün yeni alanları.
         İki dilden birinde yoksa false; ek tablosu okunamıyorsa null
         ("bilinmiyor", eksik değil). */
      has_summary: boolean | null;
      has_segments: boolean | null;
      has_kpis: boolean | null;
      /** Dil başına segment sayısı — eşlik denetimi için. */
      segment_counts: Record<string, number>;
    }
  >();
  for (const row of existing) {
    const key = `${row.symbol}:${row.period}`;
    const held = grouped.get(key);
    const charts =
      (row.quarterlyRevenue?.length ?? 0) > 0 && (row.guidance?.length ?? 0) > 0;
    const covered = coverage?.get(row.id);
    const summary = coverage ? Boolean(covered?.takeaways) : null;
    const segments = coverage ? Boolean(covered?.segments) : null;
    const kpis = coverage ? Boolean(covered?.kpis) : null;
    if (held) {
      if (!held.locales.includes(row.locale)) held.locales.push(row.locale);
      /* İki dilden biri grafiksizse analiz eksik sayılır. */
      held.has_charts = held.has_charts && charts;
      held.has_summary = held.has_summary === null ? null : held.has_summary && Boolean(summary);
      held.has_segments =
        held.has_segments === null ? null : held.has_segments && Boolean(segments);
      held.has_kpis = held.has_kpis === null ? null : held.has_kpis && Boolean(kpis);
      held.segment_counts[row.locale] = covered?.segmentCount ?? 0;
    } else {
      grouped.set(key, {
        symbol: row.symbol,
        period: row.period,
        period_label: row.periodLabel,
        report_date: row.reportDate,
        verdict: row.verdict,
        score: row.score,
        locales: [row.locale],
        has_charts: charts,
        has_summary: summary,
        has_segments: segments,
        has_kpis: kpis,
        segment_counts: { [row.locale]: covered?.segmentCount ?? 0 },
      });
    }
  }

  /* ÖLÇÜT PENCERE, SEMBOL DEĞİL. Bayrak `existing.map(row => row.symbol)`
     ile kuruluyordu ve `existing` sorgusu TARİHE BAKMIYOR (son 400 analiz,
     aylar geriye gidiyor). Sonuç: bir kez analiz edilmiş her şirket, YENİ
     çeyreğini açıkladığında da "zaten analiz edildi" görünüyordu — rutin onu
     bir daha hiç aday listesine almıyordu. Aynı dosyadaki `grouped` haritası
     doğru granülerliği (`sembol:dönem`) zaten kullanıyor; ikisi çelişiyordu.

     Anahtar olarak `sembol:reportDate` seçilmedi: analizin `report_date`i
     takvimden türemiyor, rutinin POST gövdesinde elle yazılıyor ve uç
     yalnızca biçimini doğruluyor. Takvimle bir gün oynadığında bayrak bu kez
     YANLIŞ NEGATİF verir ve aynı çeyrek ikinci kez yazılır.

     Aday penceresi daha dayanıklı: aday listesi zaten `from`–`today`
     aralığında bilanço açıklamış şirketler, yani o pencerede tarihi olan bir
     analiz o çeyreğe ait demektir. Bir gün kayması pencereyi değiştirmiyor. */
  const analyzed = new Set(
    existing
      .filter((row) => row.reportDate >= from)
      .map((row) => row.symbol),
  );

  const candidates = reported
    .flatMap((row) => {
      const profile = profileOf.get(row.symbol);
      /* Piyasa değeri yalnızca USD cinsinden karşılaştırılabilir; yabancı
         para birimli profiller elenir (TSM/TWD gibi). */
      const marketCap =
        profile?.currency === "USD" ? (profile.marketCap ?? null) : null;
      const industry = profile?.industry ?? null;
      const techInfra = isTechInfra(industry);
      const watched = ALWAYS_ELIGIBLE.has(row.symbol);
      const threshold = techInfra ? CAP_TECH_INFRA : CAP_GENERAL;
      if (!watched && (marketCap ?? 0) < threshold) return [];

      return [{
        symbol: row.symbol,
        company: profile?.name ?? null,
        exchange: profile?.exchange ?? null,
        industry,
        market_cap: marketCap,
        /* Adayın hangi kapıdan girdiği: eşiği geçtiği için mi, yoksa adı
           listede olduğu için mi. Rutin sıralama kararını buna bakarak
           veriyor. */
        tier: watched
          ? ("izlenen" as const)
          : techInfra
            ? ("teknoloji-altyapi" as const)
            : ("genel" as const),
        threshold: watched ? null : threshold,
        report_date: row.reportDate,
        timing: row.hour,
        quarter: row.quarter,
        year: row.year,
        eps_estimate: row.epsEstimate,
        eps_actual: row.epsActual,
        revenue_estimate: row.revenueEstimate,
        revenue_actual: row.revenueActual,
        ...sourceFields(row),
        already_analyzed: analyzed.has(row.symbol),
      }];
    })
    .sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0));

  return NextResponse.json({
    today_et: today,
    window_et: { from, to: today },
    thresholds: {
      "teknoloji-altyapi": CAP_TECH_INFRA,
      genel: CAP_GENERAL,
      izlenen: [...ALWAYS_ELIGIBLE],
    },
    /* Son bir haftada açıklamış, eşiği geçen ya da adı listede olan
       şirketler; piyasa değerine göre sıralı. `already_analyzed` true
       olanlar atlanır ya da güncellenir. */
    candidates,
    /* Zaten yazılmış analizler — `locales` hangi dillerin mevcut olduğunu
       söyler; "en" eksikse çevirisi bekleniyor. `missing` eksik alanların
       listesi (gerekçe `missingFields`); boş dizi "tam", ek tablosu
       okunamıyorsa ek alanları listede yer almaz. */
    existing_analyses: [...grouped.values()].map(({ segment_counts, ...entry }) => ({
      ...entry,
      missing: missingFields(entry, segment_counts),
    })),
    /* Önümüzdeki yedi günün büyük bilançoları — aynı eşik ve aynı
       `izlenen` kapısı; rutin yoğun günü önceden görür. */
    next_window: {
      from: addEtDays(today, 1),
      to: addEtDays(today, LOOKAHEAD_DAYS),
      items: ahead.flatMap((row) => {
        const profile = profileOf.get(row.symbol);
        const marketCap = profile?.currency === "USD" ? (profile.marketCap ?? null) : null;
        const watched = ALWAYS_ELIGIBLE.has(row.symbol);
        const threshold = isTechInfra(profile?.industry ?? null) ? CAP_TECH_INFRA : CAP_GENERAL;
        if (!watched && (marketCap ?? 0) < threshold) return [];
        return [{
          symbol: row.symbol,
          company: profile?.name ?? null,
          market_cap: marketCap,
          report_date: row.reportDate,
          timing: row.hour,
          ...sourceFields(row),
        }];
      }),
    },
  });
}

/**
 * Bir analizin eksik alanları — rutinin tamamlama nöbeti bu listeyi okur
 * (docs/claude-rutinler.md § 4). Adlar POST gövdesinin alan adları; dil
 * eksikse `locale:en`. Bayrak `null` ise (ek tablosu okunamadı) o alan
 * "eksik" sayılmaz: bilinmeyen eksik değildir.
 */
function missingFields(
  entry: {
    locales: string[];
    has_charts: boolean;
    has_summary: boolean | null;
    has_segments: boolean | null;
    has_kpis: boolean | null;
  },
  segmentCounts: Record<string, number>,
): string[] {
  const missing: string[] = [];
  for (const locale of ["tr", "en"]) {
    if (!entry.locales.includes(locale)) missing.push(`locale:${locale}`);
  }
  if (!entry.has_charts) missing.push("quarterly_revenue", "guidance");
  if (entry.has_summary === false) missing.push("takeaways");
  if (entry.has_segments === false) missing.push("segments");
  if (entry.has_kpis === false) missing.push("kpis");
  /* İki dilde de segment var ama sayıları farklı — eksik değil, uyumsuz. */
  const counts = Object.values(segmentCounts).filter((count) => count > 0);
  if (counts.length > 1 && new Set(counts).size > 1) missing.push("segments:locale-mismatch");
  return missing;
}
