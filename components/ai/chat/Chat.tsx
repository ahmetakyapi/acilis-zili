"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { ArrowClockwise, ArrowRight, ArrowUp, Check, Copy, Sparkle, WarningCircle } from "@phosphor-icons/react";
import { LoadingMark } from "@/components/ui/LoadingState";
import { cn } from "@/lib/utils";
import styles from "./Chat.module.css";

/**
 * ORTAK SOHBET BİLEŞENLERİ (11 Kasım) — dev-starter `snippets/ui/chat-thread`
 * + `chat-composer`ın uyarlaması (farklar Chat.module.css başında). Portföy
 * danışmanı (/portfoy/analiz) ve "Bu Hisseye Sor" (şirket detayı) aynı
 * kalıbı kullanır.
 *
 * `ChatThread`: mesaj listesi (`role="log"`, yanıt beklerken `aria-busy`),
 * kullanıcı balonu sağda, asistan metni balonsuz ve Claude imiyle; her
 * mesajın başında gizli "Sen:" / "Claude:" etiketi (konum tek işaret değil).
 * Yeni mesajda liste yalnız kullanıcı zaten sondaysa kayar.
 * `SuggestionChips`: öneri ve takip soruları; metin olduğu gibi gönderilir.
 * `ChatComposer`: görünür etiketli, büyüyen metin alanı; Enter gönderir,
 * Shift+Enter satır açar, IME bileşimi sırasında göndermez.
 *
 * 2 Aralık 2026 (sahibinin isteği: "düşünme animasyonunu iyi yapan… chat
 * kısmı çok daha iyi ve tutarlı olsun") — iki sohbet artık aynı davranışı
 * bu dosyadan alır:
 * - `ThinkingSteps`: bekleme göstergesi GERÇEK adımları gösterir (sunucunun
 *   akıttığı ilerleme olayları, lib/ai-progress.ts): biten adım onay imiyle,
 *   süren adım sitenin tek döngüsel imiyle (`LoadingMark`, etiketi süren
 *   adım; `aria-live` ile okunur). Adım gelmezse eski tek satır.
 * - `ChatMessage.copyText`: asistan yanıtının altında "Kopyala" (yanıtın düz
 *   metni panoya; iki saniye "Kopyalandı").
 * - `ChatNotice`: hata satırı ve "Yeniden Dene" (iki sohbette aynı çizim).
 */

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: ReactNode;
  /** Asistan yanıtının düz metni — verilirse altında kopyala butonu. */
  copyText?: string;
};

/** Görünen en çok adım (en yenileri); eskiler "+n adım" olarak sayılmaz, yalnız düşer — liste uzamasın. */
const STEPS_SHOWN = 5;

/**
 * Düşünme göstergesi: biten adımlar (onay imi) ve süren adım (`LoadingMark`).
 * Metin kaymaz (`.claude/rules/hareket.md`); yalnız onay imi bir kez
 * yerine oturur (globals.css → `.check-pop`, "Kopyalandı onayı"; yeni keyframes yok).
 */
export function ThinkingSteps({ steps, fallback, label }: { steps: readonly string[]; fallback: string; label: string }) {
  const current = steps.at(-1) ?? fallback;
  const done = steps.slice(Math.max(0, steps.length - STEPS_SHOWN), -1);
  return (
    <div className={styles.steps}>
      {done.length > 0 && (
        <ol className={styles.stepList} aria-label={label}>
          {done.map((step, i) => (
            <li key={`${steps.length - done.length + i}-${step}`} className={styles.step}>
              <span className={cn(styles.stepCheck, "check-pop")} aria-hidden>
                <Check size={11} weight="bold" />
              </span>
              {step}
            </li>
          ))}
        </ol>
      )}
      <LoadingMark label={current} compact />
    </div>
  );
}

/** Yanıtın altındaki kopyala butonu. */
function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className={styles.copy}
      data-copied={copied || undefined}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(
          () => setCopied(true),
          () => {},
        );
      }}
    >
      {copied ? <Check size={14} weight="bold" aria-hidden className="check-pop" /> : <Copy size={14} weight="bold" aria-hidden />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}

/** Hata satırı + isteğe bağlı "Yeniden Dene" (iki sohbetin ortak çizimi). */
export function ChatNotice({ text, retryLabel, onRetry, disabled }: { text: string; retryLabel?: string; onRetry?: () => void; disabled?: boolean }) {
  return (
    <div className={styles.notice} role="alert">
      <WarningCircle size={16} weight="fill" aria-hidden className={styles.noticeIcon} />
      <p className={styles.noticeText}>{text}</p>
      {onRetry && retryLabel && (
        <button type="button" className={styles.retry} onClick={onRetry} disabled={disabled}>
          <ArrowClockwise size={14} weight="bold" aria-hidden />
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export function ChatThread({
  messages,
  thinking = false,
  thinkingLabel,
  label,
  youLabel,
  assistantLabel,
  contained = false,
  className,
  steps = [],
  stepsLabel,
  copyLabel,
  copiedLabel,
}: {
  messages: readonly ChatMessage[];
  thinking?: boolean;
  thinkingLabel: string;
  /** Sunucunun akıttığı gerçek adımların metinleri (lib/ai-progress.ts → `stepLabel`). */
  steps?: readonly string[];
  stepsLabel?: string;
  copyLabel?: string;
  copiedLabel?: string;
  label: string;
  youLabel: string;
  assistantLabel: string;
  /** Liste kendi kutusunda kayar (24 Kasım, Bu Hisseye Sor: "sol taraf çok
      uzuyor, scrollu olsun"). Yükseklik sınırı çağıranın CSS'inde; burada
      yalnız kaydırma kabı ve kendi içinde kaydırma. */
  contained?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const count = messages.length;
  useEffect(() => {
    if (count === 0) return;
    if (contained) {
      /* Kutunun içinde kayar, sayfa yerinde kalır. Beklerken dibe (soru ve
         bekleme imi görünsün); yanıt gelince SON SORUNUN başına: yanıt
         baştan okunur, dibine atlanmaz (sohbet uygulamalarının davranışı). */
      const el = box.current;
      if (!el) return;
      const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      if (thinking) {
        el.scrollTo({ top: el.scrollHeight, behavior });
        return;
      }
      const asked = el.querySelectorAll<HTMLElement>("[data-chat-user]");
      const last = asked[asked.length - 1];
      el.scrollTo({ top: last ? Math.max(0, last.offsetTop - 4) : el.scrollHeight, behavior });
      return;
    }
    const el = end.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    /* Yalnız son mesaj görünür alanın hemen altına düşüyorsa kaydır. */
    if (rect.top > window.innerHeight - 40 && rect.top < window.innerHeight + 600) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [count, thinking, contained]);
  return (
    <div ref={box} className={cn(styles.thread, contained && styles.contained, className)} role="log" aria-label={label} aria-busy={thinking || undefined}>
      {messages.map((m) =>
        m.role === "user" ? (
          <div key={m.id} className={styles.user} data-chat-user="">
            <div className={styles.userBubble}>
              <span className="sr-only">{youLabel}: </span>
              {m.content}
            </div>
          </div>
        ) : (
          <div key={m.id} className={styles.assistant}>
            <span className={styles.avatar} aria-hidden>
              <Sparkle size={15} weight="duotone" />
            </span>
            <div className={styles.assistantBody}>
              <span className="sr-only">{assistantLabel}: </span>
              {m.content}
              {m.copyText && copyLabel && copiedLabel && (
                <div className={styles.tools}>
                  <CopyButton text={m.copyText} label={copyLabel} copiedLabel={copiedLabel} />
                </div>
              )}
            </div>
          </div>
        ),
      )}
      {thinking && (
        <div className={styles.thinking}>
          <ThinkingSteps steps={steps} fallback={thinkingLabel} label={stepsLabel ?? thinkingLabel} />
        </div>
      )}
      <div ref={end} aria-hidden />
    </div>
  );
}

export function SuggestionChips({
  items,
  onPick,
  disabled,
  label,
  variant = "pill",
  kickers,
  className,
}: {
  items: readonly string[];
  onPick: (text: string) => void;
  disabled?: boolean;
  label: string;
  /** "card": boş sohbetin açılış kartları — konu künyesi + soru + ok, tam
      genişlik satır (24 Kasım). "pill": yanıt altındaki takip hapları. */
  variant?: "pill" | "card";
  /** Kart başına konu künyesi (Title Case), `items` ile aynı sırada. */
  kickers?: readonly (string | undefined)[];
  className?: string;
}) {
  if (items.length === 0) return null;
  if (variant === "card") {
    return (
      <ul className={cn(styles.cards, className)} aria-label={label}>
        {items.map((item, index) => (
          <li key={item}>
            <button type="button" className={styles.card} onClick={() => onPick(item)} disabled={disabled}>
              <span className={styles.cardIcon} aria-hidden>
                <Sparkle size={14} weight="fill" />
              </span>
              <span className={styles.cardText}>
                {kickers?.[index] && <span className={styles.cardKicker}>{kickers[index]}</span>}
                <span className={styles.cardQuestion}>{item}</span>
              </span>
              <ArrowRight size={15} weight="bold" className={styles.cardArrow} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={cn(styles.suggestions, className)} aria-label={label}>
      {items.map((item) => (
        <li key={item}>
          <button type="button" className={styles.suggestion} onClick={() => onPick(item)} disabled={disabled}>
            <Sparkle size={13} weight="fill" aria-hidden />
            {item}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ChatComposer({
  onSend,
  label,
  placeholder,
  sendLabel,
  disabled = false,
  busy = false,
  maxLength = 500,
  foot,
  className,
  defaultValue = "",
}: {
  onSend: (text: string) => void;
  label: string;
  placeholder: string;
  sendLabel: string;
  disabled?: boolean;
  busy?: boolean;
  maxLength?: number;
  foot?: ReactNode;
  className?: string;
  /** Kutuya YAZILI gelen ilk metin, gönderilmez (11 Kasım, Bu Hisseye Sor:
      girişten dönen okurun seçtiği öneri). Yalnız ilk çizimde okunur. */
  defaultValue?: string;
}) {
  const id = useId();
  const [text, setText] = useState(defaultValue);
  const ref = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && !busy && text.trim().length > 0;
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText("");
    /* Odak alanda kalır (2 Aralık 2026): gönder butonuna basınca odak
       devre dışı kalan butonla kayboluyor, ikinci soru için alana yeniden
       tıklamak gerekiyordu. */
    ref.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };
  /* `field-sizing` desteklemeyen tarayıcıda yükseklik içerikten. */
  useEffect(() => {
    const el = ref.current;
    if (!el || CSS.supports?.("field-sizing", "content")) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 208)}px`;
  }, [text]);
  return (
    <form className={cn(styles.composer, className)} onSubmit={submit}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.row}>
        <textarea
          ref={ref}
          id={id}
          rows={1}
          className={styles.field}
          value={text}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className={styles.send} disabled={!canSend} aria-label={sendLabel}>
          <ArrowUp size={18} weight="bold" aria-hidden />
        </button>
      </div>
      {foot && <div className={styles.foot}>{foot}</div>}
    </form>
  );
}

/** Yanıtın altındaki takip soruları — iki sohbette aynı yer ve görünüm (2 Aralık 2026). */
export function FollowUps({ items, label, onPick, disabled }: { items: readonly string[]; label: string; onPick: (text: string) => void; disabled?: boolean }) {
  if (items.length === 0) return null;
  return (
    <div className={styles.followUps}>
      <p className={styles.followLabel}>{label}</p>
      <SuggestionChips items={items} label={label} onPick={onPick} disabled={disabled} />
    </div>
  );
}
