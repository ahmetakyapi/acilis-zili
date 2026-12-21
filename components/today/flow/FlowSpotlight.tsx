"use client";

import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { ArrowUpRight, Buildings, ChartLineUp, Check } from "@phosphor-icons/react";
import { LogoTile } from "@/components/ui/primitives";
import type { Dictionary, Locale } from "@/lib/i18n";
import { displayFlowStatus, type FlowEvent, type FlowMember } from "@/lib/day-flow";
import type { FlowLead } from "@/lib/flow-axis";
import { cn, formatMoneyCompact } from "@/lib/utils";
import { FlowFigures } from "../FlowFigures";
import styles from "./FlowSpotlight.module.css";

type Labels = Dictionary["dayFlow"];

/** Öne çıkan düzenin taşıyabileceği en çok olay; fazlası eski "Sıradaki" bloğu + eksen. */
export const SPOTLIGHT_MAX_EVENTS = 3;
/** Öne çıkan olayın en çok bu kadar şirketi kartta tek tek yazılır. */
const FEATURE_MEMBERS = 3;
const DONE = new Set(["released", "analyzed", "held"]);

/** Az olaylı gün mü — DayFlow ile ölçüm aynı kuralı okusun diye tek yerde. */
export function spotlightFits(events: FlowEvent[], leadEvent: FlowEvent | null): boolean {
  return !!leadEvent && events.length > 0 && events.length <= SPOTLIGHT_MAX_EVENTS
    && (leadEvent.members?.length ?? 0) <= FEATURE_MEMBERS;
}

type Props = {
  events: FlowEvent[];
  lead: FlowLead;
  leadEvent: FlowEvent;
  labels: Labels;
  locale: Locale;
  nowMs: number;
  /** "~00:00" ya da "Saat Belirtilmedi" — DayFlow'un `timeOf`u. */
  timeOf: (event: FlowEvent) => string;
  zoneTag: string;
  remainingBits: (minutes: number) => [number, string][];
  remainingText: (minutes: number) => string;
  /** "Piyasa Değeri" — sunucudan (`DayFlowSnapshot.capLabel`); yoksa ölçü basılmaz. */
  capLabel?: string;
  openId: string | null;
  onPick: (id: string) => void;
};

/**
 * AZ OLAYLI GÜNÜN ÖNE ÇIKAN DÜZENİ (1 Aralık 2026, sahibinin sözü: "tek bir
 * şey olunca böyle kesilmiş gibi; ya tekli için ayrı tasarım, belki Marvell
 * hakkında bilgi, beklentiler falan; 2-3 tane olursa başka tasarım gibi
 * zenginleştirir misin"). Gerekçe ve ölçüm `FlowSpotlight.module.css`.
 *
 * - KART: sıradaki olay. Künye + kalan süre (panelin en büyük puntosu) +
 *   kimlik (logo 56, ad, sembol · alt sektör, pencere) + ölçü ızgarası
 *   (gelir ve EPS beklentisi, açıklandıysa sonuç ve sürprizi, piyasa
 *   değeri); ekonomik veride gerçekleşen / beklenti / önceki ve "bu da ne?"
 *   cümlesi. Hepsi eldeki görüntüden; yeni sağlayıcı çağrısı yok. Beklenti
 *   karnesi (son dört çeyrek) ufkun ayrı, sağlayıcıya giden turunda
 *   (`loadHorizonKarne`) — akışın 30 saniyelik yoklamasına girmedi.
 * - YAN KARTLAR: günün öbür olayları (en çok iki), saati belirsiz olanlar
 *   da "Saat Belirtilmedi" künyesiyle. Kısa beklenti; basınca eksenin
 *   altındaki ayrıntı kartı o olayla açılır (bayrağa basmakla aynı).
 * - Kartın içindeki bağlantı şirkete / takvime gider; kart bir buton
 *   DEĞİL (bağlantı butonun içine giremez, ayrıntı zaten kartın kendisi).
 */
export function FlowSpotlight({ events, lead, leadEvent, labels, locale, nowMs, timeOf, zoneTag, remainingBits, remainingText, capLabel, openId, onPick }: Props) {
  const others = events.filter((event) => event.id !== leadEvent.id);
  const members = leadEvent.members ?? [];
  const single = members.length === 1 ? members[0]! : null;
  const status = displayFlowStatus(leadEvent, nowMs);
  const leadKind = lead.kind === "next" || lead.kind === "live" || lead.kind === "awaiting" || lead.kind === "first" ? lead.kind : "last";
  const kicker = (
    <p className={styles.kicker}>
      <span>{leadEvent.detail ?? (leadEvent.kind === "earnings" ? labels.earnings : labels.economic)}</span>
      {/* Künye zaten "Sonuç Bekleniyor" / "Sürüyor" diyorsa durum ikinci kez yazılmaz. */}
      {status !== "scheduled" && !(leadKind === "awaiting" && status === "awaiting") && !(leadKind === "live" && status === "live") && <span className={styles.state} data-status={status}>{DONE.has(status) && <Check size={12} weight="bold" aria-hidden />}{labels[status]}</span>}
    </p>
  );
  /* KAYNAK VE BAĞLANTI BAŞLIKTA (2 Aralık 2026; sahibinin sözü: "takvimde
     gör ve kaynak bu kadar büyük olmasın, kartın üstünde, başlığın en
     sağında olabilir"). Kartın dibinde tam genişlikte bir satırdı. */
  const meta = (
    <p className={styles.meta}>
      <span className="max-sm:hidden">{labels.source}: {leadEvent.source}</span>
      {single ? (
        <Link href={single.href} prefetch={false}>{single.status === "analyzed" ? labels.readAnalysis : labels.viewCompany}<ArrowUpRight size={13} weight="bold" aria-hidden /></Link>
      ) : (
        <Link href={leadEvent.href} prefetch={false}>{labels.calendar}<ArrowUpRight size={13} weight="bold" aria-hidden /></Link>
      )}
    </p>
  );
  const hasFacts = single
    ? Boolean(single.eps || single.epsEstimate || single.revenue || single.revenueEstimate || (capLabel && single.marketCap))
    : leadEvent.kind === "event" && Boolean(leadEvent.actual || leadEvent.forecast || leadEvent.previous);
  const capOf = (member: FlowMember) => (capLabel && member.marketCap ? [{ key: "cap", name: capLabel, value: formatMoneyCompact(member.marketCap, locale) }] : []);
  return (
    <div className={styles.frame}>
    <div className={styles.spot} data-spot data-others={others.length}>
      <article className={styles.feature} data-spot-feature data-no-facts={!hasFacts || undefined} data-kind={leadEvent.kind} data-multi={members.length > 1 || undefined} aria-label={`${labels.axis.lead[leadKind]}: ${leadEvent.title}`}>
        <div className={styles.when}>
          <span className={styles.label} data-kind={leadKind}>{labels.axis.lead[leadKind]}</span>
          {lead.kind === "next" ? (
            <span className={styles.clock}>
              <span className="sr-only">{remainingText(lead.minutes)} {labels.axis.remaining}</span>
              <span className={styles.digits} aria-hidden="true">{remainingBits(lead.minutes).map(([value, unit]) => <span key={unit}><b className="numeral">{value}</b><small>{unit}</small></span>)}</span>
              <em>{labels.axis.remaining} · <span className="numeral">{timeOf(leadEvent)} {leadEvent.timeEt ? zoneTag : ""}</span></em>
            </span>
          ) : leadEvent.timeEt ? (
            <span className={styles.clock}>
              <span className={styles.digits}><span><b className="numeral">{timeOf(leadEvent)}</b><small>{zoneTag}</small></span></span>
            </span>
          ) : (
            <span className={styles.clock}><em>{labels.timeUnknown}</em></span>
          )}
          {members.length > 1 && kicker}
          {meta}
        </div>

        <div className={styles.who}>
          {/* Çok şirketli olayda künye listenin ÜSTÜNDE (satırlar tabloya
              benzer; künye onların başlığı). */}
          {single ? (
            <div className={styles.identity}>
              <LogoTile symbol={single.symbol} logoUrl={single.logoUrl} size="xl" />
              <div className={styles.identityText}>
                <strong>{single.name ?? single.symbol}</strong>
                <span className={styles.sub}><b className="numeral">{single.symbol}</b>{single.industry && <> · {single.industry}</>}</span>
              </div>
            </div>
          ) : members.length > 1 ? (
            <ul className={styles.memberRows}>
              {members.map((member) => (
                <li key={member.symbol}>
                  <LogoTile symbol={member.symbol} logoUrl={member.logoUrl} size="md" />
                  <span className={styles.memberText}><b>{member.name ?? member.symbol}</b><small className="numeral">{member.symbol}</small></span>
                  <FlowFigures member={member} labels={labels} variant="detail" />
                </li>
              ))}
            </ul>
          ) : (
            <div className={styles.identity}>
              <span className={styles.eventMark} aria-hidden="true"><ChartLineUp size={26} weight={leadEvent.importance === "high" ? "bold" : "regular"} /></span>
              <div className={styles.identityText}><strong>{leadEvent.title}</strong></div>
            </div>
          )}
          {members.length <= 1 && kicker}
          {leadEvent.kind === "event" && leadEvent.note && <p className={styles.note}>{leadEvent.note}</p>}
        </div>

        {hasFacts && (
          <div className={styles.facts}>
            {single ? (
              <FlowFigures member={single} labels={labels} variant="feature" extra={capOf(single)} />
            ) : (
              <EventFacts event={leadEvent} labels={labels} />
            )}
          </div>
        )}
      </article>

      {others.length > 0 && (
        <ul className={styles.side}>
          {others.map((event) => (
            <li key={event.id}>
              <SideCard event={event} rich={others.length === 1} capOf={capOf} labels={labels} nowMs={nowMs} time={event.timeEt ? `${timeOf(event)} ${zoneTag}` : null} open={openId === event.id} onPick={() => onPick(event.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
    </div>
  );
}

/** Ekonomik verinin üç değeri — değeri olmayan basılmaz (ayrıntı kartıyla aynı kural). */
function EventFacts({ event, labels }: { event: FlowEvent; labels: Labels }) {
  const rows = ([["actual", labels.actual, event.actual], ["forecast", labels.forecast, event.forecast], ["previous", labels.previous, event.previous]] as const).filter(([, , value]) => !!value);
  const deviation = event.actual ? event.deviation : undefined;
  if (!rows.length) return null;
  return (
    <>
      <dl className={styles.eventFacts}>
        {rows.map(([key, label, value]) => (
          <div key={key} data-kind={key} data-dir={key === "actual" ? deviation?.direction : undefined}>
            <dt>{label}</dt>
            <dd className="numeral">{value}</dd>
          </div>
        ))}
      </dl>
      {deviation && <p className={styles.verdict} data-dir={deviation.direction}>{deviation.verdict}</p>}
    </>
  );
}

/**
 * YAN KART — günün öbür olayı. Üstte im (şirket logosu ya da veri simgesi),
 * ad ve saat; altta en çok iki kısa ölçü (beklenti ya da sonuç). Saatsiz
 * olayın saat yerinde "Saat Belirtilmedi" künyesi: bilinmeyen dakika
 * uydurulmaz (Veri Dürüstlüğü 1).
 */
function SideCard({ event, rich, capOf, labels, nowMs, time, open, onPick }: {
  event: FlowEvent;
  /** Tek yan kart: öne çıkan kartın boyunca durur, ölçüleri onunla aynı
      dilde (display sayı, piyasa değeri dahil). İki yan kartta kısa ölçü. */
  rich: boolean;
  capOf: (member: FlowMember) => { key: string; name: string; value: string }[];
  labels: Labels; nowMs: number; time: string | null; open: boolean; onPick: () => void;
}) {
  const members = event.members ?? [];
  const single = members.length === 1 ? members[0]! : null;
  const status = displayFlowStatus(event, nowMs);
  const title = single ? (single.name ?? single.symbol) : members.length > 1 ? members.slice(0, 3).map((member) => member.symbol).join(" · ") + (members.length > 3 ? ` +${members.length - 3}` : "") : event.title;
  const sub = single ? [single.symbol, single.industry].filter(Boolean).join(" · ") : event.detail ?? (event.kind === "earnings" ? labels.earnings : labels.economic);
  const facts = event.kind === "event"
    ? ([["actual", labels.actual, event.actual], ["forecast", labels.forecast, event.forecast], ["previous", labels.previous, event.previous]] as const).filter(([, , value]) => !!value).slice(0, 2)
    : [];
  const groupFacts = members.length > 1 ? members.filter((member) => member.eps || member.epsEstimate).slice(0, 3) : [];
  return (
    <div className={styles.card} data-open={open || undefined} data-rich={rich || undefined}>
      <span className={styles.cardHead}>
        {members.length > 0 ? (
          <span className={styles.cardLogos} aria-hidden="true">
            {members.slice(0, 3).map((member) => <LogoTile key={member.symbol} symbol={member.symbol} logoUrl={member.logoUrl} size="md" />)}
          </span>
        ) : (
          <span className={styles.cardMark} aria-hidden="true">{event.kind === "earnings" ? <Buildings size={17} /> : <ChartLineUp size={17} weight={event.importance === "high" ? "bold" : "regular"} />}</span>
        )}
        <span className={styles.cardTitle}>
          {/* Kartın tamamı bu butonun alanı (`::after`, kartı örter): ölçü
              listesi (`dl`) butonun içine giremez, kart yine tek dokunuş. */}
          <button type="button" className={styles.cardButton} aria-expanded={open} onClick={onPick} title={event.title}>
            <b>{title}</b>
            <span className="sr-only"> · {time ?? labels.timeUnknown}</span>
          </button>
          <small className={cn(single && "numeral")}>{sub}</small>
        </span>
        <span className={styles.cardTime} data-unknown={time ? undefined : true} aria-hidden="true">
          {time ? <b className="numeral">{time}</b> : <small>{labels.timeUnknown}</small>}
        </span>
      </span>
      {status !== "scheduled" && <span className={styles.state} data-status={status}>{DONE.has(status) && <Check size={11} weight="bold" aria-hidden />}{labels[status]}</span>}
      {single && (single.revenue || single.eps || single.revenueEstimate || single.epsEstimate) ? (
        <div className={styles.cardFacts}>{rich
          ? <FlowFigures member={single} labels={labels} variant="feature" extra={capOf(single)} />
          : <FlowFigures member={single} labels={labels} />}</div>
      ) : groupFacts.length > 0 ? (
        <div className={styles.cardFacts}>
          {/* Çok şirketli pencere: tek künye, şirket başına bir sayı (EPS;
              açıklandıysa sonuç, değilse beklenti). */}
          <p className={styles.miniHead}>{groupFacts.every((member) => member.eps) ? labels.eps : labels.epsEstimate}</p>
          <dl className={styles.miniFacts}>
            {groupFacts.map((member) => <div key={member.symbol}><dt className="numeral">{member.symbol}</dt><dd className="numeral">{member.eps ?? member.epsEstimate}</dd></div>)}
          </dl>
        </div>
      ) : facts.length > 0 ? (
        <div className={styles.cardFacts}>
          <dl className={styles.miniFacts}>
            {facts.map(([key, label, value]) => <div key={key}><dt>{label}</dt><dd className="numeral">{value}</dd></div>)}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
