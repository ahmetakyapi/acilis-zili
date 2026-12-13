"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  Check,
  LinkSimple,
  LinkedinLogo,
  ShareNetwork,
  WhatsappLogo,
  XLogo,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

/* --------------------------------------------------------------------------
   Paylaş — yazının kendi düğmesi.

   İKİ AYRI DÜNYA, TEK DÜĞME. Telefonda paylaşmanın doğru yolu işletim
   sisteminin kendi sayfası: okuyucunun WhatsApp'ı, Notlar'ı, AirDrop'u orada
   ve biz onun hangisini kullandığını bilemeyiz. `navigator.share` varsa
   düğme doğrudan onu açar — bizim çizdiğimiz hiçbir liste o sayfadan iyi
   olamaz.

   Masaüstünde o sayfa çoğu tarayıcıda yok ve tek başına "bağlantı
   kopyalandı" zayıf bir cevap: okuyucu yazıyı bir yere GÖNDERMEK istiyor.
   Bu yüzden orada küçük bir panel açılıyor — üç hedef ve bağlantıyı kopyala.

   ADRES SUNUCUDAN GELİYOR, `window.location`dan değil. Paylaşılan bağlantı
   sayfanın CANONICAL adresi olmalı: adres çubuğunda ne varsa onu kopyalamak,
   yazının bağlantısına `?sembol=` gibi filtre kalıntılarını ve çapa
   parçalarını da iliştiriyor. Sunucu zaten dili biliyor ve o dilin adresini
   üretiyor (`absoluteUrl`) — Türkçe okuyan `/mercek/...`, İngilizce okuyan
   `/en/mercek/...` paylaşıyor.
   -------------------------------------------------------------------------- */

type ShareLabels = {
  /** Düğmenin kendi metni — "Paylaş". */
  action: string;
  /** Panelin başlığı — "Bu Yazıyı Paylaş". */
  title: string;
  copyLink: string;
  copied: string;
  onX: string;
  onLinkedIn: string;
  onWhatsApp: string;
};

/** "Kopyalandı" onayının ekranda kalma süresi. */
const COPIED_MS = 2400;

export function ShareButton({
  url,
  title,
  labels,
  preview,
  className,
  align = "right",
  compact = false,
  compactOnMobile = false,
}: {
  /** Yazının tam adresi — sunucudan, dili taşıyan canonical hâliyle. */
  url: string;
  /** Paylaşım metnindeki başlık — yazının kendi manşeti. */
  title: string;
  labels: ShareLabels;
  preview?: React.ReactNode;
  className?: string;
  /** Masaüstü panelinin hangi kenara yaslanacağı. Düğme kapağın SOLUNDA
      duruyorsa (`PageShare`) panel sola açılır; sağa yaslı açılsa 284
      piksellik kutu ekranın sol kenarından taşardı. */
  align?: "left" | "right";
  /** Yalnızca simge (32 piksel, dokunma hedefi 44): hisse başlığında
      kalbin yanında metinli düğme kimliğin önüne geçerdi. Ad `aria-label`. */
  compact?: boolean;
  compactOnMobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const manualLink = useRef<HTMLInputElement>(null);
  /* ODAK TETİKLEYİCİYE GERİ DÖNER. Panel kapanınca odak hiçbir yere
     konmuyordu: Escape'e basan ya da bir paylaşım bağlantısı seçen
     klavye kullanıcısı `<body>`de kalıyor ve Tab'a devam ettiğinde
     sayfanın en başından sıralanıyordu — oysa okuduğu yer yazının
     üstündeki denetim satırıydı. ARIA kalıbının kendi kuralı da bu:
     `aria-haspopup="dialog"` açan düğme, diyalog kapanınca odağı geri
     almalı. */
  const triggerRef = useRef<HTMLButtonElement>(null);
  const kapat = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  // Kartlardaki overflow ve katman sırası menüyü kesebiliyor. Paneli
  // tarayıcının üst katmanına taşı, butonun görünen tarafına sığdır.
  useLayoutEffect(() => {
    const menu = panel.current;
    const trigger = triggerRef.current;
    if (!open || !menu || !trigger || !menu.showPopover) return;
    menu.showPopover();
    const position = () => {
      const box = trigger.getBoundingClientRect();
      const x = align === "left" ? box.left : box.right - menu.offsetWidth;
      const below = box.bottom + 8;
      const above = box.top - menu.offsetHeight - 8;
      const y = below + menu.offsetHeight > innerHeight - 12 && above >= 12 ? above : below;
      menu.style.left = Math.max(12, Math.min(x, innerWidth - menu.offsetWidth - 12)) + "px";
      menu.style.top = Math.max(12, Math.min(y, innerHeight - menu.offsetHeight - 12)) + "px";
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(menu);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector("a")?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") kapat();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, kapat]);

  useEffect(() => {
    if (!manual) return;
    manualLink.current?.focus();
    manualLink.current?.select();
  }, [manual]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setManual(false);
      return;
    } catch {
      /* Pano API'si yalnızca güvenli bağlamda ve izin verildiğinde çalışıyor;
         reddedildiğinde okuyucuya sessizce hiçbir şey olmamış gibi
         görünmesin diye eski yol deneniyor. */
    }
    /* execCommand hata fırlatmadan false dönebilir. İki yol da
       reddedilirse "Kopyalandı" yerine seçilebilir adresi sun. */
    if (!panel.current) return;
    const area = document.createElement("textarea");
    const focused = document.activeElement;
    let success = false;
    try {
      area.value = url;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      panel.current.appendChild(area);
      area.select();
      success = document.execCommand("copy");
    } catch {
      success = false;
    } finally {
      area.remove();
      if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    }
    setCopied(success);
    setManual(!success);
  }, [url]);

  const onClick = useCallback(async () => {
    if (open) {
      setOpen(false);
      return;
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        /* Okuyucu vazgeçtiyse hiçbir şey açılmaz — panel açmak, kapattığı
           şeyi başka biçimde geri getirmek olurdu. */
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    setManual(false);
    setOpen(true);
  }, [open, title, url]);

  const encoded = encodeURIComponent(url);
  const targets = [
    {
      key: "x",
      tone: "bg-surface-sunken text-strong",
      href: `https://x.com/intent/post?url=${encoded}&text=${encodeURIComponent(title)}`,
      icon: XLogo,
      label: labels.onX,
    },
    {
      key: "linkedin",
      tone: "bg-primary-wash text-primary-ink",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`,
      icon: LinkedinLogo,
      label: labels.onLinkedIn,
    },
    {
      key: "whatsapp",
      tone: "bg-up-wash text-up",
      href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
      icon: WhatsappLogo,
      label: labels.onWhatsApp,
    },
  ] as const;

  return (
    <div
      className={cn("relative", compactOnMobile && "share-responsive", className)}
      onBlur={(event) => {
        if (open && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={onClick}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        aria-label={compact || compactOnMobile ? (copied ? labels.copied : labels.action) : undefined}
        title={compact ? labels.action : undefined}
        className={compact ? cn(
          "tap-44 inline-flex size-8 items-center justify-center rounded-sm transition-colors",
          copied ? "text-up" : "text-muted hover:bg-surface-elevated hover:text-soft",
        ) : cn(
          /* Yanındaki "Mercek'e Dön" bağlantısıyla aynı ağırlıkta duruyor:
             ikisi de yazının çevresindeki sessiz denetimler, hiçbiri
             metinden önce görülmemeli. Dokunma hedefi yine de 32px. */
          "tap-44 -my-2 inline-flex min-h-8 items-center gap-1.5 rounded-md py-2 pl-2 pr-2.5 text-small font-semibold transition-colors",
          copied
            ? "text-up"
            : "text-muted hover:bg-primary-tint hover:text-primary",
        )}
      >
        {copied ? (
          <Check weight="bold" size={19} aria-hidden className="check-pop" />
        ) : (
          <ShareNetwork weight="duotone" size={19} aria-hidden />
        )}
        {!compact && <span className="share-label">{copied ? labels.copied : labels.action}</span>}
      </button>

      {open && (
        <>
          <span
            aria-hidden
            onClick={kapat}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div
            id={panelId}
            ref={panel}
            role="dialog"
            popover="manual"
            aria-label={labels.title}
            className={cn(
              align === "left" ? "left-0" : "right-0",
              "absolute top-[calc(100%+8px)] z-20 m-0 max-h-[calc(100dvh-24px)] w-[min(284px,100vw-24px)] overflow-y-auto rounded-xl border border-line bg-overlay-surface p-0 shadow-(--shadow-floating) [&:popover-open]:fixed [&:popover-open]:inset-auto",
            )}
          >
            <div className="flex items-center gap-2 border-b border-line-soft px-4 py-3">
              {preview}
              <div className="min-w-0 text-left">
                <p className="plate text-nano">{labels.title}</p>
                <p className="mt-1 text-small leading-snug font-bold text-strong [overflow-wrap:anywhere]">{title}</p>
              </div>
            </div>
            <div className="flex flex-col p-2">
              {targets.map((target) => {
                const Icon = target.icon;
                return (
                  <a
                    key={target.key}
                    href={target.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={kapat}
                    className="flex min-h-11 items-center gap-2.5 rounded-md px-2 text-base font-semibold text-strong transition-colors hover:bg-surface focus-visible:bg-primary-tint"
                  >
                    <span
                      aria-hidden
                      className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", target.tone)}
                    >
                      <Icon weight="regular" size={19} />
                    </span>
                    {target.label}
                  </a>
                );
              })}
              <button
                type="button"
                onClick={() => void copy()}
                className="flex min-h-11 items-center gap-2.5 rounded-md px-2 text-left text-base font-semibold text-strong transition-colors hover:bg-surface focus-visible:bg-primary-tint"
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    copied
                      ? "bg-up-wash text-up"
                      : "bg-primary-wash text-primary-ink",
                  )}
                >
                  {copied ? (
                    <Check weight="bold" size={19} className="check-pop" />
                  ) : (
                    <LinkSimple weight="bold" size={19} />
                  )}
                </span>
                <span aria-live="polite">{copied ? labels.copied : labels.copyLink}</span>
              </button>
              {manual && (
                <input
                  ref={manualLink}
                  readOnly
                  aria-label={labels.copyLink}
                  value={url}
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-h-11 min-w-0 rounded-md border border-line bg-surface-sunken px-2 text-small text-strong"
                />
              )}
            </div>
          </div>
        </>
      )}

      {/* Kopyalama görsel bir değişiklik: ekran okuyucu onu ancak
          duyurulursa fark eder. */}
      <span aria-live="polite" className="sr-only">
        {copied ? labels.copied : ""}
      </span>
    </div>
  );
}
