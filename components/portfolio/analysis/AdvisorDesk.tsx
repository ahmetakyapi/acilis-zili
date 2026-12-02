"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowsSplit,
  Binoculars,
  Minus,
  Plus,
  ShieldCheck,
  Sparkle,
  Umbrella,
  Warning,
} from "@phosphor-icons/react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { AnswerText } from "@/components/ai/chat/AnswerText";
import { AdvisorAnswer } from "@/components/ai/chat/AdvisorAnswer";
import { ChatComposer, ChatNotice, ChatThread, FollowUps, SuggestionChips, type ChatMessage } from "@/components/ai/chat/Chat";
import { useAskStream } from "@/components/ai/chat/useAskStream";
import { viewText } from "@/lib/advisor-answer";
import { isRepeat } from "@/lib/chat-follow-ups";
import type { PortfolioStarter } from "@/lib/portfolio-question-suggest";
import { ChangePill, Panel, Skeleton } from "@/components/ui/primitives";
import type { PortfolioAskAnswer, PortfolioTurn } from "@/lib/portfolio-question";
import type { AllocationView } from "@/lib/portfolio-question-budget";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { AdvisorReport } from "@/lib/portfolio-advisor";
import type { AdvisorActionKind, AdvisorHorizon } from "@/lib/portfolio-advisor-model";
import { cn, formatPercentText } from "@/lib/utils";
import styles from "./AdvisorDesk.module.css";

/**
 * KİŞİSEL DANIŞMAN — arayüz (11 Kasım). Gerekçe lib/portfolio-advisor*.ts;
 * yalnız site sahibine basılır (sayfa `getAdmin` ile seçer).
 *  - `AdvisorDesk`: /portfoy/analiz'de Günlük | Aylık sekmeli panel —
 *    başlık + özet, öncelik sıralı eylem karoları (tür ikonu ve rengi:
 *    azalt/çeşitlendir/sınırla sıcak, ekle yeşil, koru/izle nötr), riskler,
 *    önümüzdeki dönem; aylıkta 21 seansın karnesi (portföy vs S&P 500,
 *    getiriyi taşıyan/götüren pozisyonlar, katkı şeridi).
 *  - Ana sayfa portföy kartındaki özet (`AdvisorBrief`) 28 Kasım 2026'da
 *    silindi; o kartı artık `ClaudeBrief` çiziyor.
 * Sekme ilk açılışta istenir; ikincisi tıklanınca (aylık not ayda bir
 * yazılır, sonrası önbellekten).
 *
 * Ölçüm (geçici önizleme, sahte yanıt, beş eylem, iki tema): 1180 kapta
 * günlük 899 / aylık 1.162, 358'de 1.539 / 1.885 piksel; ana sayfa özeti
 * 420'de 205, 358'de 226. Yatay taşma, kutudan taşan öğe ve kırpılan
 * metin 0.
 */

type Labels = Dictionary["portfolioAdvisor"];
type Entry = { status: "loading" | "done" | "failed"; report?: AdvisorReport };

const KIND_ICON: Record<AdvisorActionKind, typeof Plus> = {
  trim: Minus,
  add: Plus,
  diversify: ArrowsSplit,
  hedge: Umbrella,
  hold: ShieldCheck,
  watch: Binoculars,
};

function fetchReport(horizon: AdvisorHorizon, locale: Locale): Promise<Entry> {
  return fetch(`/api/ai/portfoy-danisman?ufuk=${horizon === "monthly" ? "aylik" : "gunluk"}&dil=${locale}`)
    .then((r) => r.json() as Promise<{ ok: boolean; report?: AdvisorReport }>)
    .then((d) => (d.ok && d.report ? { status: "done" as const, report: d.report } : { status: "failed" as const }))
    .catch(() => ({ status: "failed" as const }));
}

function useVisible<T extends HTMLElement>(onVisible: () => void) {
  const ref = useRef<T>(null);
  const fired = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || fired.current) return;
    const fire = () => {
      if (fired.current) return;
      fired.current = true;
      onVisible();
    };
    if (typeof IntersectionObserver === "undefined") return fire();
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (io.disconnect(), fire()), { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);
  return ref;
}

const dateOf = (session: string, locale: Locale, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-US" : "tr-TR", { ...opts, timeZone: "UTC" }).format(new Date(`${session}T12:00:00Z`));

function Loading({ labels }: { labels: Labels }) {
  return (
    <div className={styles.loading} aria-hidden>
      <p>{labels.loading}</p>
      <Skeleton className="h-6 w-4/5" />
      <Skeleton className="h-4 w-full" />
      <div className={styles.actions}>
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </div>
  );
}

function Monthly({ report, labels, locale }: { report: AdvisorReport; labels: Labels; locale: Locale }) {
  const m = report.monthly;
  if (!m) return null;
  const scale = Math.max(0.5, ...m.contributions.map((c) => Math.abs(c.points)));
  const tops = m.contributions.filter((c) => c.points > 0).slice(0, 3);
  const bottoms = m.contributions.filter((c) => c.points < 0).slice(-3).reverse();
  const pts = (v: number) => `${formatPercentText(v, locale, 1).replace("%", "")} ${labels.pointsUnit}`;
  const Row = ({ c }: { c: (typeof m.contributions)[number] }) => (
    <li className={styles.contrib}>
      <span className={cn("numeral", styles.contribSymbol)}>{c.symbol}</span>
      <span className={cn("value-lane", styles.contribLane)} data-draw>
        <i
          className="value-bar bar-fill"
          data-end="end"
          data-tone={c.points >= 0 ? "up" : "down"}
          style={{ left: 0, width: `${Math.max(3, (Math.abs(c.points) / scale) * 100)}%` } as CSSProperties}
        />
      </span>
      <b className={cn("numeral", c.points >= 0 ? "text-up" : "text-down")}>{pts(c.points)}</b>
    </li>
  );
  return (
    <section className={styles.monthly} aria-label={labels.monthlyTitle}>
      <h3 className={styles.sectionTitle}>{labels.monthlyTitle}</h3>
      <dl className={styles.versus}>
        <div>
          <dt>{labels.portfolio}</dt>
          <dd><ChangePill changePct={m.portfolio} locale={locale} /></dd>
        </div>
        <div>
          <dt>{labels.sp500}</dt>
          <dd><ChangePill changePct={m.sp500} locale={locale} /></dd>
        </div>
      </dl>
      <div className={styles.contribGrid}>
        {tops.length > 0 && (
          <div>
            <h4>{labels.contributors}</h4>
            <ul>{tops.map((c) => <Row key={c.symbol} c={c} />)}</ul>
          </div>
        )}
        {bottoms.length > 0 && (
          <div>
            <h4>{labels.detractors}</h4>
            <ul>{bottoms.map((c) => <Row key={c.symbol} c={c} />)}</ul>
          </div>
        )}
      </div>
    </section>
  );
}

function Report({ report, labels, locale }: { report: AdvisorReport; labels: Labels; locale: Locale }) {
  const t = report.text;
  return (
    <div className={styles.report}>
      <div className={styles.lead}>
        <h3 className={styles.headline}>{t.headline}</h3>
        <p className={styles.summary}>{t.summary}</p>
      </div>

      {report.horizon === "monthly" && <Monthly report={report} labels={labels} locale={locale} />}

      {t.actions.length > 0 && (
        <section aria-label={labels.actionsTitle}>
          <h3 className={styles.sectionTitle}>{labels.actionsTitle}</h3>
          <ol className={styles.actions}>
            {t.actions.map((a, i) => {
              const Icon = KIND_ICON[a.kind];
              return (
                <li key={i} className={styles.action} data-kind={a.kind}>
                  <div className={styles.actionHead}>
                    <span className={styles.rank}>{i + 1}</span>
                    <span className={styles.kind}>
                      <Icon size={14} weight="bold" aria-hidden />
                      {labels.kinds[a.kind]}
                    </span>
                    {a.symbol && (
                      <Link href={`/hisse/${a.symbol}`} prefetch={false} className={cn("numeral", styles.symbol)}>
                        {a.symbol}
                      </Link>
                    )}
                  </div>
                  <h4 className={styles.actionTitle}>{a.title}</h4>
                  <p className={styles.actionDetail}>{a.detail}</p>
                  {a.level && (
                    <p className={styles.actionLevel}>
                      <span>{labels.levelKinds[a.level.kind] ?? labels.levelLabel}</span>
                      <b className="numeral">{a.level.label}</b>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className={styles.split}>
        {t.risks.length > 0 && (
          <section className={styles.risks} aria-label={labels.risksTitle}>
            <h3 className={styles.sectionTitle}>
              <Warning size={15} weight="duotone" aria-hidden />
              {labels.risksTitle}
            </h3>
            <ul>
              {t.risks.map((r, i) => (
                <li key={i}>
                  <b>{r.title}</b>
                  <span>{r.detail}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {t.outlook && (
          <section className={styles.outlook} aria-label={labels.outlookTitle}>
            <h3 className={styles.sectionTitle}>{labels.outlookTitle}</h3>
            <p>{t.outlook}</p>
          </section>
        )}
      </div>
    </div>
  );
}

/* DANIŞMANLA SOHBET (11 Kasım, sahibinin isteği: "bana öneriler yapsın,
   beraber soru cevap ilerleyelim, kritik yapabilelim; ayrıca kendi
   fikirlerini yapsın"). Notun hemen altında: Claude'un önerdiği sorular
   (danışman çıktısının `followUps`ı; yoksa sabit üç soru), konuşma akışı ve
   giriş kutusu. Uç Portföyüne Sor'un ucu (`/api/ai/portfoy-sor`): sahipte
   açık görüş, senaryo ve bütçe hesabı sunucuda, sayı denetimi açık. Her
   yanıtın altında Claude'un yeni takip soruları. Sohbet oturum boyunca
   durur, sayfa yenilenince sıfırlanır.

   2 Aralık 2026 (sahibinin isteği: "gerçek bir sohbet deneyimi sunsun"):
   - Bağlam son ALTI adım (lib/portfolio-question.ts → MAX_TURNS; gövde
     sınırı uçta orantılı arttı).
   - Yanıt biçimli: paragraf, kısa liste, kalın (AnswerText — güvenli
     çizici). Bütçe sorusunda sunucunun hesabı yanıtın altında katlı tablo
     (`PlanTable`): model sayıyı oradan seçiyor, okur da aynı tabloyu görür.
   - Hata satırında "Yeniden Dene": aynı soru yeniden gider, başarısız tur
     akıştan kalkar (hak düşmemiş hatalar; kota ve uçuştaki soru hariç).
   - Gönderince alan temizlenir ve odak alanda kalır (ChatComposer).
   2 Aralık 2026, üçüncü tur (sahibinin sözü: "düşünme animasyonunu iyi
   yapan… daha okunaklı… grafikli, verili"):
   - Bekleme GERÇEK adımlarla (lib/ai-progress.ts; uç adımları SSE ile
     akıtır): "Portföyüne bakıyor → NVDA teknik analizini okuyor → Bütçeyi
     bölüştürüyor → Sayıları doğruluyor". Metin yine akmaz (aşağıdaki karar).
   - Sahibin yanıtı yapılandırılmış bloklar (components/ai/chat/AdvisorAnswer.tsx):
     özet + görüş hapı, plan ve seviye merdiveni, önce → sonra, gerekçe,
     riskler. Bütçe hesabı katlaması bloklardan sonra, ayrıntı olarak.
   - Takip soruları SON yanıtın altında (Bu Hisseye Sor'la aynı yer);
     açılış soruları notun önerdikleri + portföyün durumundan seçilenler
     (`openingQuestions`; sabit liste kalktı). Kopyala butonu.
   AKIŞ (streaming) BİLEREK YOK: sayı denetimi yanıtın TAMAMINI ister;
   akışla basılan metin denetimden düşünce ekrandan geri alınmak zorunda
   kalırdı ("uydurma sayı bir an göründü"). Bir kez kendini düzeltme de
   ilk yanıtı okura hiç göstermeden ikinciyi yazdırıyor. Bekleme imi
   (`LoadingMark`, "Claude düşünüyor…") ve `aria-busy` bunun yerine. */
type Turn = { id: string; question: string; answer: PortfolioAskAnswer | null; error: string | null; retryable: boolean };

/** Hak düşmeyen ve yeniden denemesi anlamlı hatalar. */
const RETRYABLE = new Set(["unverified", "error", "budget", "rate"]);

function PlanTable({ plan, labels, levelKinds }: { plan: AllocationView; labels: Labels["chat"]["plan"]; levelKinds: Labels["levelKinds"] }) {
  const rows = (list: AllocationView["scenarios"]["equal"]["rows"]) => (
    <ul className={styles.planRows}>
      {list.map((r) => (
        <li key={r.symbol}>
          <b className="numeral">{r.symbol}</b>
          <span className="numeral">{r.amount}</span>
          <span className={styles.planMuted}>{labels.sharesUnit.replace("{n}", r.approxShares)}</span>
          <span className={cn("numeral", styles.planWeight)} title={labels.weightAfter}>
            {r.weightAfter}
          </span>
        </li>
      ))}
    </ul>
  );
  const after = (a: AllocationView["scenarios"]["equal"]["after"]) => (
    <p className={styles.planAfter}>{labels.after.replace("{largest}", a.largest).replace("{top5}", a.top5Weight)}</p>
  );
  const s = plan.scenarios;
  return (
    <details className={styles.plan}>
      <summary>
        <span>{labels.title}</span>
        <b className="numeral">{plan.budget.amount}</b>
        {plan.budget.amountUsd && <span className={cn("numeral", styles.planMuted)}>≈ {plan.budget.amountUsd}</span>}
      </summary>
      <div className={styles.planBody}>
        <section>
          <h5>{labels.equal}</h5>
          {rows(s.equal.rows)}
          {after(s.equal.after)}
        </section>
        <section>
          <h5>{labels.weighted}</h5>
          <p className={styles.planMuted}>{s.weighted.rule}</p>
          {rows(s.weighted.rows)}
          {after(s.weighted.after)}
        </section>
        <section>
          <h5>{labels.staged}</h5>
          <ul className={styles.planStaged}>
            {s.staged.map((st) => (
              <li key={st.symbol}>
                <p className={styles.planStagedHead}>
                  <b className="numeral">{st.symbol}</b>
                  <span className="numeral">{st.amount}</span>
                </p>
                <ol>
                  {st.steps.map((step, i) => (
                    <li key={i}>
                      <span className="numeral">{step.share}</span>
                      <span className="numeral">{step.amount}</span>
                      <span className={styles.planMuted}>{labels.sharesUnit.replace("{n}", step.approxShares)}</span>
                      <span className={styles.planAt}>
                        {step.at}
                        {step.kind && step.kind in levelKinds ? ` · ${levelKinds[step.kind as keyof typeof levelKinds]}` : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        </section>
        {/* Varsayım cümlesi "site tarafından hesaplandı" ile başlıyor; ayrı künye yazılmaz (tekrar). */}
        <p className={styles.planNote}>{plan.assumption}</p>
      </div>
    </details>
  );
}

function AdvisorChat({ locale, labels, seeds }: { locale: Locale; labels: Labels; seeds: { text: string; kicker: string }[] }) {
  const C = labels.chat;
  const common = C.common;
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const { steps, send } = useAskStream(common.steps);
  /* Tur kimliği sayaçtan (render saflığı: `Date.now` derleyicinin kuralına takılıyordu). */
  const seq = useRef(0);
  const ask = async (question: string, replacing?: string) => {
    if (busy) return;
    seq.current += 1;
    const id = `t${seq.current}`;
    const prior = turns.filter((t) => t.id !== replacing);
    /* Bağlam: yapılandırılmış yanıtın düz metni (lib/advisor-answer.ts → `viewText`), yoksa paragraflar. */
    const history: PortfolioTurn[] = prior
      .filter((t) => t.answer && (t.answer.view || t.answer.paragraphs.length))
      .slice(-6)
      .map((t) => ({ question: t.question, answer: answerText(t.answer!).slice(0, 1200) }));
    setTurns([...prior, { id, question, answer: null, error: null, retryable: false }]);
    setBusy(true);
    const { status, body } = await send("/api/ai/portfoy-sor", { question, locale, history });
    const d = (body ?? { ok: false, reason: "error" }) as { ok: boolean; answer?: PortfolioAskAnswer; reason?: string; remaining?: number };
    if (typeof d.remaining === "number") setRemaining(d.remaining);
    const reason = status === 0 ? "error" : (d.reason ?? "error");
    const err =
      d.ok && d.answer
        ? d.answer.kind === "unanswerable"
          ? C.errors.unanswerable
          : d.answer.kind === "scenario-unavailable"
            ? C.errors.scenario
            : null
        : (C.errors[reason as keyof typeof C.errors] ?? C.errors.error);
    const retryable = !d.ok && RETRYABLE.has(reason);
    setTurns((all) => all.map((t) => (t.id === id ? { ...t, answer: d.ok ? (d.answer ?? null) : null, error: err, retryable } : t)));
    setBusy(false);
  };
  const lastAnswered = [...turns].reverse().find((t) => t.answer && !t.error);
  const asked = turns.map((t) => t.question);
  /* Takip soruları yalnız SON yanıtın altında; sorulmuş olan bir daha önerilmez (sunucu da süzer). */
  const nextQuestions = (lastAnswered?.answer?.followUps ?? []).filter((q) => !asked.some((a) => isRepeat(a, q, locale)));
  const messages: ChatMessage[] = turns.flatMap((t) => {
    const out: ChatMessage[] = [{ id: `${t.id}-q`, role: "user", content: t.question }];
    if (t.error)
      out.push({
        id: `${t.id}-e`,
        role: "assistant",
        content: <ChatNotice text={t.error} retryLabel={C.retry} onRetry={t.retryable ? () => void ask(t.question, t.id) : undefined} disabled={busy || remaining === 0} />,
      });
    else if (t.answer && (t.answer.view || t.answer.paragraphs.length))
      out.push({
        id: `${t.id}-a`,
        role: "assistant",
        copyText: answerText(t.answer),
        content: (
          <>
            {t.answer.view ? <AdvisorAnswer view={t.answer.view} labels={common.answer} /> : <AnswerText paragraphs={t.answer.paragraphs} />}
            {t.answer.measures.length > 0 && (
              <ul className={styles.chatMeasures} aria-label={C.measures}>
                {t.answer.measures.map((m) => (
                  <li key={m.id} data-tone={m.tone ?? undefined}>
                    <span>{m.label}</span>
                    <b className="numeral">{m.value}</b>
                  </li>
                ))}
              </ul>
            )}
            {t.answer.plan && <PlanTable plan={t.answer.plan} labels={C.plan} levelKinds={labels.levelKinds} />}
            {t === lastAnswered && !busy && <FollowUps items={nextQuestions} label={C.suggestionsLabel} onPick={(q) => void ask(q)} disabled={remaining === 0} />}
          </>
        ),
      });
    return out;
  });
  return (
    <section className={styles.chat} aria-label={C.title}>
      <div className={styles.chatHead}>
        <h3 className={styles.sectionTitle}>{C.title}</h3>
        <p className={styles.chatIntro}>{C.intro}</p>
      </div>
      {messages.length > 0 ? (
        <ChatThread
          messages={messages}
          thinking={busy}
          thinkingLabel={C.thinking}
          steps={steps}
          stepsLabel={common.stepsLabel}
          copyLabel={common.copy}
          copiedLabel={common.copied}
          label={C.log}
          youLabel={C.you}
          assistantLabel={C.assistant}
        />
      ) : (
        <SuggestionChips
          items={seeds.map((s) => s.text)}
          kickers={seeds.map((s) => s.kicker)}
          variant="card"
          onPick={(q) => void ask(q)}
          disabled={busy || remaining === 0}
          label={C.suggestionsLabel}
        />
      )}
      <ChatComposer
        onSend={(q) => void ask(q)}
        label={C.label}
        placeholder={C.placeholder}
        sendLabel={C.send}
        busy={busy}
        disabled={remaining === 0}
        foot={remaining !== null ? <span>{C.remaining.replace("{n}", String(remaining))}</span> : undefined}
      />
    </section>
  );
}

/** Yanıtın düz metni: sohbet bağlamı ve kopyala. */
const answerText = (answer: PortfolioAskAnswer) => (answer.view ? viewText(answer.view) : answer.paragraphs.join("\n\n"));

/** Açılış soruları: notun önerdikleri (bağlama göre, Claude'un) önce, sonra portföyün o günkü durumundan seçilenler; tekrarsız, en çok dört. */
function openingQuestions(report: AdvisorReport | undefined, starters: readonly PortfolioStarter[], labels: Labels, locale: Locale) {
  const out: { text: string; kicker: string }[] = [];
  const push = (text: string, kicker: string) => {
    if (out.length < 4 && !out.some((o) => isRepeat(o.text, text, locale))) out.push({ text, kicker });
  };
  for (const text of report?.text.followUps ?? []) push(text, labels.chat.starterKickers.note);
  for (const s of starters) push(s.text, labels.chat.starterKickers[s.topic]);
  return out;
}

export function AdvisorDesk({ locale, labels, starters = [] }: { locale: Locale; labels: Labels; starters?: PortfolioStarter[] }) {
  const [tab, setTab] = useState<AdvisorHorizon>("daily");
  const [entries, setEntries] = useState<Partial<Record<AdvisorHorizon, Entry>>>({});
  const load = (horizon: AdvisorHorizon) => {
    setEntries((e) => (e[horizon] ? e : { ...e, [horizon]: { status: "loading" } }));
    fetchReport(horizon, locale).then((entry) => setEntries((e) => ({ ...e, [horizon]: entry })));
  };
  const ref = useVisible<HTMLDivElement>(() => load("daily"));
  const entry = entries[tab];
  const report = entry?.report;
  const meta = report
    ? report.horizon === "daily"
      ? labels.sessionDaily.replace("{date}", dateOf(report.session, locale, { day: "numeric", month: "long" }))
      : labels.sessionMonthly.replace("{month}", dateOf(report.session, locale, { month: "long", year: "numeric" }))
    : null;

  return (
    <Panel id="danisman" className={styles.panel} aria-busy={!entry || entry.status === "loading"}>
      <div ref={ref} className={styles.head}>
        <div className={styles.titleRow}>
          <h2 className={styles.title}>
            <Sparkle size={20} weight="duotone" aria-hidden className={styles.spark} />
            {labels.title}
          </h2>
          <span className={styles.badge}>{labels.badge}</span>
        </div>
        <div className={styles.tabs} role="tablist" aria-label={labels.title}>
          {(["daily", "monthly"] as const).map((h) => (
            <button
              key={h}
              type="button"
              role="tab"
              aria-selected={tab === h}
              className={styles.tab}
              onClick={() => {
                setTab(h);
                if (!entries[h]) load(h);
              }}
            >
              {labels.tabs[h]}
            </button>
          ))}
        </div>
      </div>
      {meta && <p className={styles.meta}>{meta}</p>}
      {(!entry || entry.status === "loading") && <Loading labels={labels} />}
      {entry?.status === "failed" && <p className={styles.unavailable}>{labels.unavailable}</p>}
      {report && <Report report={report} labels={labels} locale={locale} />}
      {entries.daily?.status === "done" && (
        <AdvisorChat locale={locale} labels={labels} seeds={openingQuestions(entries.daily.report, starters, labels, locale)} />
      )}
      <p className={styles.disclosure}>{labels.disclosure}</p>
    </Panel>
  );
}
