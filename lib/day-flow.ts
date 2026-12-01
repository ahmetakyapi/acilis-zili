/** Serializable day-flow contract, shared by the server and interactive rail. */
export type FlowStatus = "scheduled" | "released" | "analyzed";
/** Açıklanan sayının beklentiye göre yeri; yüzde sunucuda biçimlenir. */
export type FlowSurprise = {
  direction: "beat" | "miss" | "inline";
  /** "+%3,4" — beklenti bir sentin altındaysa ya da eşitse yok, yön kalır. */
  pct?: string;
};
export type FlowMember = {
  symbol: string;
  logoUrl: string | null;
  /** Kısa şirket adı ("Dell Technologies"); başlıktaki "Sıradaki" kartları
      okur (24 Kasım). Bilinmiyorsa ya da eski önbellekte yok: sembol yeter. */
  name?: string;
  watched: boolean;
  /** Piyasa değeri, USD (`symbols.market_cap`); bilinmiyorsa `null`. Eksen
      imindeki logonun boyu ve çok şirketli pencerede imde duran şirket
      bundan (`capTier`, `leadMember`; lib/flow-axis.ts). */
  marketCap: number | null;
  /** Şirketin alt sektörü, ekranın dilinde ("Yarı İletkenler"); yoksa GICS
      sektörü. Az olaylı günün öne çıkan kartı okur (DayFlow → "AZ OLAYLI
      GÜN", 1 Aralık 2026). Zaten yüklü künyeden (`getSymbolNames`); yeni
      sorgu yok. */
  industry?: string;
  status: FlowStatus;
  href: string;
  eps?: string;
  revenue?: string;
  /* BEKLENTİLER VE SÜRPRİZ (1 Ekim, sahibinin isteği). Satır yalnızca
     açıklanan EPS'yi yazıyordu: açıklanmadan önce boş, açıklandıktan sonra
     neyle kıyaslanacağı belirsiz bir sayı. Beklentiler bilanço takviminin
     aynı satırından (`earnings_calendar`, sağlayıcı önce), sürpriz haftalık
     takvimle aynı fonksiyondan (`epsSurprise`, `revenueSurprise`). */
  epsEstimate?: string;
  revenueEstimate?: string;
  epsSurprise?: FlowSurprise;
  revenueSurprise?: FlowSurprise;
  /** SEC'e yatırılan sonuç bildirimi (8-K / 2.02) — `lib/providers/sec-edgar.ts`.
      Etiket sunucuda biçimli: "SEC Bildirimi · 23:02 TR". */
  filing?: { label: string; url: string; acceptedAt: string | null };
};
/** Açıklanan verinin beklentiye (yoksa önceki değere) göre yeri — sunucuda
    ham değerlerden hesaplanır (`flowDeviation`, lib/release-deviation.ts). */
export type FlowDeviation = {
  base: "forecast" | "previous";
  direction: "above" | "below" | "inline";
  /** Çizgideki yer, −0,84…0,84; 0 = sıfır (rayın ortası). */
  actualAt: number;
  previousAt: number | null;
  /** "Beklentinin 15 Bin Üstünde" — Title Case künye. */
  verdict: string;
  /** "Öncekinin 89 Bin Altında" — yalnız sıfır beklentiyken ve önceki biliniyorsa. */
  versus?: string;
};
export type FlowEvent = {
  id: string;
  timeEt: string | null;
  scheduledAt: string | null;
  title: string;
  kind: "event" | "earnings";
  importance: "high" | "medium" | "low";
  status: FlowStatus | "partial";
  approx?: boolean;
  detail?: string;
  actual?: string;
  forecast?: string;
  previous?: string;
  href: string;
  source: string;
  updatedAt: string;
  /** SAYISAL SONUCU OLMAYAN olayın bitişi (Fed Başkanı'nın basın
      toplantısı; 28 Ekim). Sunucu bunu yalnız toplantının gerçekleştiği
      doğrulandığında yazar (Fed kararı yayımlandı, `lib/providers/fed.ts`);
      istemci saatle "Sürüyor" → "Gerçekleşti" der, "Sonuç Bekleniyor" demez. */
  endsAt?: string;
  members?: FlowMember[];
  /** Gerçekleşenin beklentiye göre yeri; düz sayı olmayan sonuçta yok. */
  deviation?: FlowDeviation;
  /** Olayın NE OLDUĞUNU düz Türkçeyle söyleyen tek cümle; sözlükten gelir. */
  note?: string;
};
export type DayFlowSnapshot = {
  dateEt: string;
  asOf: string;
  events: FlowEvent[];
  initialNowMinutes: number;
  tradingDay: boolean;
  closeMinutes: number;
  offsets: { primary: number; secondary: number };
  tags: { primary: string; secondary: string };
  pollAfterMs: number;
  sourceDelayed: boolean;
  /** Akışın 50 milyar dolar eşiğiyle göstermediği bugünkü bilanço sayısı.
      Boş akış bunu bilmeden "açıklama yok" diyemez (bkz. day-flow-data). */
  hiddenEarnings: number;
  /** "Piyasa Değeri" sözcüğü — öne çıkan kartın ölçüsünün adı (1 Aralık
      2026). Akışın kendi sözlük ad alanında (`dayFlow`) karşılığı yok ve o
      dosya bu turda ortak; sunucu `market.marketCap`ı buraya koyuyor. Yoksa
      (eski görüntü) ölçü basılmaz. */
  capLabel?: string;
  /** Bugünün ET tarihi — `dateEt` bundan farklıysa akış başka bir günü gösteriyor. */
  today: string;
  /** Okların gideceği önceki/sonraki işlem günü; pencere dışındaysa `null`. */
  prevDate: string | null;
  nextDate: string | null;
};

export function hasActual(value: string | number | null | undefined): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  return typeof value === "string" && value.trim() !== "" && !/^(?:[-—–.]|n\/?a|nan|null)$/i.test(value.trim());
}

export function earningsStatus(eps: number | null, revenue: number | null, analysisExists: boolean): FlowStatus {
  if (analysisExists) return "analyzed";
  return hasActual(eps) || hasActual(revenue) ? "released" : "scheduled";
}

export function groupStatus(members: Pick<FlowMember, "status">[]): FlowEvent["status"] {
  if (members.length && members.every((member) => member.status === "analyzed")) return "analyzed";
  if (members.length && members.every((member) => member.status !== "scheduled")) return "released";
  if (members.some((member) => member.status !== "scheduled")) return "partial";
  return "scheduled";
}

/** Passing the scheduled time is never evidence that results were released.
    Sonucu olmayan olay (`endsAt`) beklemez: başladıysa sürüyor, bittiyse gerçekleşti. */
export function displayFlowStatus(event: Pick<FlowEvent, "status" | "scheduledAt" | "endsAt">, nowMs: number) {
  if (event.status !== "scheduled") return event.status;
  const started = !!event.scheduledAt && new Date(event.scheduledAt).getTime() <= nowMs;
  if (!started) return "scheduled";
  if (event.endsAt) return new Date(event.endsAt).getTime() <= nowMs ? "held" : "live";
  return "awaiting";
}

/** A revision of an older observation must not masquerade as today's release. */
export function isNewObservation(currentDate: string | undefined, previousDate: string | undefined) {
  return !!currentDate && !!previousDate && currentDate > previousDate;
}

/** Result identity excludes provider check timestamps, avoiding false alerts. */
export function flowResultSignature(events: FlowEvent[]) {
  return JSON.stringify(events.map(({ id, title, status, actual, forecast, previous, members }) =>
    ({ id, title, status, actual, forecast, previous, members })));
}

/** Değeri tanımsız anahtarları atar — `preserveConfirmedResults` için. */
function defined<T extends Record<string, unknown>>(entries: T): Partial<T> {
  return Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined)) as Partial<T>;
}

/**
 * A temporary provider gap does not un-publish a confirmed numeric result.
 * New values and calendar corrections still win; analysis URLs always come
 * from the latest database snapshot so withdrawn reports cannot stay linked.
 */
export function preserveConfirmedResults(previous: DayFlowSnapshot, next: DayFlowSnapshot): DayFlowSnapshot {
  if (previous.dateEt !== next.dateEt) return next;
  let retained = false;
  // Pencere sağlayıcıdan gelir: kesintide amc → unknown'a dönebilir.
  // Sonucun kimliği saat grubu değil, aynı ET günündeki şirkettir.
  const previousMembers = new Map(previous.events.flatMap((event) =>
    (event.members ?? []).map((member) => [member.symbol, member] as const)));
  const events = next.events.map((event) => {
    const old = previous.events.find((item) => item.id === event.id);
    if (event.kind === "event" && old && !hasActual(event.actual) && hasActual(old.actual)) {
      retained = true;
      /* Sapma korunan sonuçla birlikte gelir: geri getirilen gerçekleşenin
         yanında sapmasız bir satır aynı sonucu iki hâlde gösterirdi. */
      return { ...event, actual: old.actual, previous: event.previous ?? old.previous, ...defined({ deviation: old.deviation }), status: "released" as const, source: old.source, updatedAt: old.updatedAt };
    }
    /* Sayısız sonuçlar da geri alınmaz (28 Ekim): Fed bülteniyle "Açıklandı"
       olan projeksiyonlar ve bitişi yazılmış basın toplantısı, Fed'in bir
       turda yanıt vermemesiyle "Sonuç Bekleniyor"a dönmesin. */
    if (event.kind === "event" && old && event.status === "scheduled" && (old.status === "released" || (old.endsAt && !event.endsAt))) {
      retained = true;
      return { ...event, status: old.status, endsAt: old.endsAt, source: old.source, updatedAt: old.updatedAt };
    }
    if (!event.members) return event;
    const members = event.members.map((member) => {
      const oldMember = previousMembers.get(member.symbol);
      if (!oldMember) return member;
      // Her sayı bağımsız korunur. Analiz hâlâ yayımlanmışken veya yalnız
      // gelir gelmişken kaybolan EPS de geçici bir sağlayıcı boşluğudur.
      const restoreEps = !hasActual(member.eps) && hasActual(oldMember.eps);
      const restoreRevenue = !hasActual(member.revenue) && hasActual(oldMember.revenue);
      /* SEC bildirimi de geri alınmaz: yatırılmış bir 8-K geri çekilmiyor,
         kaybolması yalnızca EDGAR'ın o turda yanıt vermemesi. */
      const restoreFiling = !member.filing && !!oldMember.filing;
      if (!restoreEps && !restoreRevenue && !restoreFiling) return member;
      if (!restoreEps && !restoreRevenue) {
        return { ...member, filing: oldMember.filing, status: member.status === "analyzed" ? "analyzed" as const : "released" as const };
      }
      retained = true;
      /* Sürpriz sayısıyla birlikte korunur: geri getirilen EPS'nin yanında
         sürprizi olmayan (ya da yeni snapshot'ın boş bıraktığı) bir satır,
         aynı sonucu iki farklı hâlde gösterirdi. */
      /* Boş alan YAZILMIYOR: `epsSurprise: undefined` gibi anahtarlar
         satırın biçimini değiştiriyor ve sonuç imzası (`flowResultSignature`)
         aynı sonucu farklı sanıyordu. */
      return {
        ...member,
        eps: restoreEps ? oldMember.eps : member.eps,
        revenue: restoreRevenue ? oldMember.revenue : member.revenue,
        ...defined({
          epsSurprise: restoreEps ? oldMember.epsSurprise : member.epsSurprise,
          revenueSurprise: restoreRevenue ? oldMember.revenueSurprise : member.revenueSurprise,
          filing: member.filing ?? oldMember.filing,
        }),
        // Yalnız sayıları sakla; yayından kalkan analizin bağlantısı ve
        // analyzed durumu önceki snapshot'tan asla geri taşınmaz.
        status: member.status === "analyzed" ? "analyzed" as const : "released" as const,
      };
    });
    return { ...event, members, status: groupStatus(members) };
  });
  return { ...next, events, sourceDelayed: next.sourceDelayed || retained };
}

/**
 * Olayın tür anahtarı — tarihi atılmış slug ("fomc-rate-2026-09-16" → "fomc-rate").
 *
 * Şema slug'ı zaten "aynı olayın tekrarlarını eşleştiren sabit anahtar" diye
 * tanımlıyor (`lib/schema.ts`); açıklama metinleri de tekrar başına değil TÜR
 * başına yazılıyor, yani anahtar bu. Sözlükte karşılığı olmayan tür sessizce
 * açıklamasız kalır — uydurma bir cümle basmaktansa hiç basmamak doğru.
 */
export function eventFamily(slug: string): string {
  return slug.replace(/-\d{4}-\d{2}-\d{2}$/, "");
}
