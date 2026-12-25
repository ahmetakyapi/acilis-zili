import { MotionExperience, ScrollProgress } from "@/components/motion/PremiumMotion";
import polish from "@/components/motion/UtilityExperience.module.css";
import { redirect } from "next/navigation";
import {
  BellRinging,
  CalendarCheck,
  CaretRight,
  CheckCircle,
  DeviceMobile,
  EnvelopeSimple,
  ListBullets,
  Percent,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { auth } from "@/auth";
import { markInboxReadAction } from "@/app/actions/inbox";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { InboxFilterProvider, InboxFilterRail, InboxFilterScope } from "@/components/notifications/InboxFilter";
import { InboxItemLink, InboxNewDot, InboxSummary } from "@/components/notifications/InboxLatch";
import styles from "@/components/notifications/InboxList.module.css";
import { MarkInboxRead } from "@/components/notifications/MarkInboxRead";
import { Button, EmptyState, LogoTile, PageHeader, Panel, PanelHeader } from "@/components/ui/primitives";
import { getEmailPrefs } from "@/lib/email-notify";
import { getI18n } from "@/lib/i18n";
import { groupOf, INBOX_GROUPS, readInboxItem } from "@/lib/inbox-view";
import { getInbox, type NotificationKind } from "@/lib/notifications";
import { pageMetadata } from "@/lib/page-meta";
import { getUserSubscriptions } from "@/lib/push";
import { displayZone, formatInZone } from "@/lib/session-clock";
import { groupByDay } from "@/lib/feed-visuals";
import { cn } from "@/lib/utils";

/* Kişisel ekran — dizine girmez (künye + NOINDEX_PATHS). */
export const generateMetadata = pageMetadata({
  path: "/bildirimler",
  robots: { index: false, follow: false },
  tr: { title: "Bildirimler", description: "Alarmların, bilanço hatırlatmaların ve yazılarınla ilgili gelişmeler." },
  en: { title: "Notifications", description: "Your alerts, earnings reminders and post updates." },
});

/**
 * Bildirim merkezi — gerekçe lib/schema.ts → notifications. Renk yalnız
 * "geri gönderildi"de uyarı (down), kalanı nötr — bildirim bir yön değil
 * (CLAUDE.md renk kuralı).
 *
 * GÖRSEL TUR 5 (28 Kasım 2026; sahibinin sözü: "bildirimler kısmını da
 * iyileştirelim … çok daha iyi durabilir"). Önceki hâl, 1440'ta ölçüldü:
 * başlık kartı 155 piksel ve tek cümle, hemen altında yine "Bildirimler"
 * başlıklı panel (tekrar); her satırda tür ÜÇ kez (ikon karosu, "Bilanço
 * Yarın" başlığı, "Bilanço · 23:00" künyesi), sembolün logosu yok; gün
 * başlıkları tam genişlik gri bant ve sağında yalnız "1"; satır 1320 piksel,
 * metin solda ~560 pikselde bitiyor. Şimdi:
 * - Başlık kartı iş görüyor: açıklama yerine kutunun durumu ("3 okunmamış
 *   bildirimin var…"), künye satırında türe göre SÜZGEÇ (InboxFilter.tsx).
 *   Panelin ikinci "Bildirimler" başlığı kalktı; panelin başlıkları gün
 *   başlıkları (`h2`).
 * - Satır: logo (alarmda yoldan, bilançoda gövdeden — lib/inbox-view.ts) +
 *   kalın sembol + kısa cümle; gerekçe sönük ikinci satır; tür bir kez,
 *   sağdaki künyede saatle birlikte. Tek sembollü bilanço hatırlatması
 *   şirketin bilanço sayfasına gider.
 * - Okunmamış: dolu "Yeni" hapı yerine sol kenarda ince nokta + kalın başlık.
 * - Gün başlıkları bant değil künye; sayaç yok (arayuz.md → "katlıyken
 *   başlık sayacı yazılmaz" ruhu: sayı satırların kendisi).
 * - ≥ 1024'te iki kolon: liste + "Nereye Gelir" kartı (push cihazı,
 *   e-posta alarmı, saklama süresi) — sağ-sol denge; altta yüzen push
 *   cümlesi bu karta taşındı.
 */
const KIND_ICON: Record<NotificationKind, typeof BellRinging> = {
  alert: BellRinging,
  percent: Percent,
  earnings: CalendarCheck,
  post_approved: CheckCircle,
  post_rejected: WarningCircle,
};

/** Çok sembollü bilanço hatırlatmasında çip tavanı; yazma yolu da en çok altı sembol yazar (LISTED_SYMBOLS). */
const VISIBLE_SYMBOLS = 6;

export default async function InboxPage() {
  const [session, { locale, t }] = await Promise.all([auth(), getI18n()]);
  if (!session?.user?.id) redirect("/giris?devam=/bildirimler");

  const L = t.inbox;
  const F = t.feedVisuals.inbox;
  const [inbox, push, email] = await Promise.all([
    getInbox(session.user.id),
    getUserSubscriptions(session.user.id),
    getEmailPrefs(session.user.id),
  ]);
  const unread = inbox.items.filter((item) => !item.read).length;
  const zone = displayZone(locale);
  /* GÜN GÜN (25 Ekim): liste okurun dilimindeki gün başlıklarına bölünür,
     satırda yalnız saat kalır. */
  const days = groupByDay(inbox.items, zone);
  const groups = INBOX_GROUPS.map((key) => ({
    key,
    label: L.groups[key],
    count: inbox.items.filter((item) => groupOf(item.kind) === key).length,
  })).filter((group) => group.count > 0);
  const dateFormat = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const dayDate = (day: string) => dateFormat.format(new Date(`${day}T12:00:00Z`));
  const relative = (offset: number) => (offset === 0 ? F.today : offset === -1 ? F.yesterday : null);

  const hasItems = inbox.available && inbox.items.length > 0;
  const summary = hasItems
    ? (unread > 0 ? F.summary : F.summaryRead).replace("{n}", String(inbox.items.length)).replace("{unread}", String(unread))
    : L.subtitle;

  const devices = push.subscriptions.length;
  const settingsHref = push.available ? "/ayarlar#bildirimler" : email.available ? "/ayarlar#e-posta" : null;
  const emailState = !email.alerts ? L.channelOff : email.confirmed ? L.channelOn : email.pending ? L.channelPending : L.channelUnconfirmed;

  return (
    <MotionExperience className={polish.page}>
      <ScrollProgress />
      <MarkInboxRead unread={unread} />
      <InboxFilterProvider key={groups.map((group) => group.key).join("-")}>
        <PageHeader
          title={L.title}
          subtitle={<InboxSummary unread={unread} text={summary} />}
          action={
            unread > 0 ? (
              <form action={markInboxReadAction}>
                <Button type="submit" variant="ghost">
                  {L.markAll}
                </Button>
              </form>
            ) : undefined
          }
          /* Tek tür varsa süzgeç bir şey süzmez — basılmaz. */
          strip={
            hasItems && groups.length > 1 ? (
              <InboxFilterRail
                label={L.filterLabel}
                options={[{ key: "all", label: L.filterAll, count: inbox.items.length }, ...groups]}
              />
            ) : undefined
          }
        />

        {!inbox.available ? (
          <EmptyState title={L.unavailableTitle} hint={L.unavailable} />
        ) : (
          <div className={styles.layout}>
            {inbox.items.length === 0 ? (
              /* Boş kutu da kartta: kanal kartının yanında zeminde yüzmesin (sağ-sol denge). */
              <Panel aria-label={L.title}>
                <EmptyState scene="heroSleep" title={L.emptyTitle} hint={L.emptyHint} />
              </Panel>
            ) : (
              <InboxFilterScope className={styles.scope}>
                <Panel aria-label={L.title} className={styles.list}>
                  {days.map((group) => {
                    const near = relative(group.dayOffset);
                    const present = [...new Set(group.items.map((item) => groupOf(item.kind)))].join(" ");
                    return (
                      <section key={group.day} aria-labelledby={`gun-${group.day}`} data-group={present} className={styles.day}>
                        <h2 id={`gun-${group.day}`} data-ink="plain" className={styles.dayHead}>
                          {near ?? dayDate(group.day)}
                          {near && <span className={styles.dayDate}>{dayDate(group.day)}</span>}
                        </h2>
                        <ul className={styles.rows}>
                          {group.items.map((item) => {
                            const read = readInboxItem(item);
                            const Icon = KIND_ICON[item.kind] ?? BellRinging;
                            const isPost = groupOf(item.kind) === "posts";
                            return (
                              <li key={item.id} data-group={groupOf(item.kind)}>
                                <InboxItemLink href={read.href} isNew={!item.read} className={styles.row}>
                                  <InboxNewDot isNew={!item.read} label={L.newDot} className={styles.dot} />
                                  {read.symbol ? (
                                    <LogoTile symbol={read.symbol} size="lg" className="max-sm:size-9" />
                                  ) : (
                                    <span aria-hidden className={styles.kindTile} data-tone={item.kind === "post_rejected" ? "down" : undefined}>
                                      <Icon size={20} weight="duotone" />
                                    </span>
                                  )}
                                  <span className={styles.body}>
                                    <span className={styles.head}>
                                      {read.ticker && <span className={styles.ticker}>{read.ticker}</span>}
                                      {read.text}
                                    </span>
                                    {read.detail && <span className={styles.detail}>{read.detail}</span>}
                                    {read.symbols.length > 0 && (
                                      <span className={styles.chips}>
                                        {read.symbols.slice(0, VISIBLE_SYMBOLS).map((symbol) => (
                                          <span key={symbol} className={styles.chip}>
                                            <LogoTile symbol={symbol} size="xs" />
                                            {symbol}
                                          </span>
                                        ))}
                                        {read.more + Math.max(0, read.symbols.length - VISIBLE_SYMBOLS) > 0 && (
                                          <span className={cn(styles.chip, styles.chipMore)}>
                                            +{read.more + Math.max(0, read.symbols.length - VISIBLE_SYMBOLS)}
                                          </span>
                                        )}
                                      </span>
                                    )}
                                  </span>
                                  <span className={styles.meta}>
                                    {!isPost && (
                                      <span className={styles.tag}>
                                        <Icon size={13} weight="bold" aria-hidden />
                                        {L.kinds[item.kind]}
                                      </span>
                                    )}
                                    <time dateTime={item.createdAt.toISOString()} className={cn("numeral", styles.time)}>
                                      {formatInZone(item.createdAt, zone)}
                                    </time>
                                  </span>
                                  <CaretRight aria-hidden size={14} weight="bold" className={styles.caret} />
                                </InboxItemLink>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </Panel>
              </InboxFilterScope>
            )}

            {/* NEREYE GELİR: altta yüzen push cümlesinin yerini aldı; kanal
                durumu eldeki veriden (push cihazları, e-posta tercihi). */}
            <aside className={styles.aside}>
              <Panel>
                <PanelHeader title={L.channelsTitle} />
                <ul className={styles.channels}>
                  <li className={styles.channel}>
                    <ListBullets aria-hidden size={18} weight="duotone" className={styles.channelIcon} />
                    <span className={styles.channelName}>{L.channelInbox}</span>
                    <span className={styles.state} data-on>
                      {L.channelInboxOn}
                    </span>
                  </li>
                  {push.available && (
                    <li className={styles.channel}>
                      <DeviceMobile aria-hidden size={18} weight="duotone" className={styles.channelIcon} />
                      <span className={styles.channelName}>{L.channelPush}</span>
                      <span className={styles.state} data-on={devices > 0 || undefined}>
                        {devices > 0 ? (devices === 1 ? L.channelPushOnOne : L.channelPushOn).replace("{n}", String(devices)) : L.channelOff}
                      </span>
                    </li>
                  )}
                  {email.available && (
                    <li className={styles.channel}>
                      <EnvelopeSimple aria-hidden size={18} weight="duotone" className={styles.channelIcon} />
                      <span className={styles.channelName}>{L.channelEmail}</span>
                      <span className={styles.state} data-on={(email.alerts && email.confirmed) || undefined}>
                        {emailState}
                      </span>
                    </li>
                  )}
                </ul>
                <div className={styles.channelFoot}>
                  {push.available && devices === 0 && <p>{L.pushHint}</p>}
                  {settingsHref && (
                    <Link href={settingsHref} className={styles.settingsLink}>
                      {L.pushLink}
                      <CaretRight aria-hidden size={13} weight="bold" />
                    </Link>
                  )}
                  <p className={styles.retention}>{L.retention}</p>
                </div>
              </Panel>
            </aside>
          </div>
        )}
      </InboxFilterProvider>
    </MotionExperience>
  );
}
