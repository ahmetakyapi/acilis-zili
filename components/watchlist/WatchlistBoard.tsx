"use client";

import { EASE_BRAND_POINTS, exitOf } from "@/lib/motion";

import { InkCanvas } from "@/components/ink/InkCanvas";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowsLeftRight,
  CaretDown,
  CaretUp,
  DotsSixVertical,
  MagnifyingGlass,
  Plus,
  Trash,
  PencilSimple,
  NotePencil,
  X,
} from "@phosphor-icons/react/dist/ssr";
import {
  addSymbolToList,
  createWatchlist,
  deleteWatchlist,
  renameWatchlist,
  removeSymbolFromList,
  reorderWatchlistItems,
  setWatchlistNote,
} from "@/app/actions/watchlist";
import { ChangePill, LogoTile, Button } from "@/components/ui/primitives";
import { compareSearch, type CompareResponse } from "@/components/markets/compare-search";
import type { Locale } from "@/lib/i18n/config";
import { compareHref, MAX_COMPARE_SYMBOLS } from "@/lib/compare";
import { cn, formatEtDateCompact, formatPercent, formatPrice, NO_VALUE } from "@/lib/utils";
import { formatLira } from "@/lib/fx";
import { Sparkline } from "@/components/ui/Sparkline";
import { RangeTrack } from "@/components/markets/CompareScale";
import type { watchReading } from "./session";
import type { YearRange } from "@/lib/watchlist-visuals";
import visualStyles from "@/components/watchlist/WatchlistVisuals.module.css";

/**
 * Favoriler panosu.
 * - Sembol ekleme: satır içi arama (komut paletiyle aynı uç), tıkla-ekle.
 * - Sıralama: masaüstünde sürükle-bırak, dokunmatikte ↑/↓ okları; sıra
 *   iyimser uygulanır ve sunucuya yazılır.
 * - Liste durumu props'tan gelir; yalnızca sıra farkı yerel tutulur, yenile
 *   sonrası kimlik eşlemesiyle birleşir (efektsiz, deterministik).
 */

type BoardItem = { id: string; symbol: string; note?: string | null };
type BoardList = {
  id: string;
  name: string;
  color: string;
  items: BoardItem[];
};
/* `changePct` NULL OLABİLİR: sağlayıcı önceki kapanışı vermediğinde değişim
   "sıfır" değil "bilinmiyor". `ChangePill` bu durumu zaten nötr basıyor. */
export type BoardQuote = ReturnType<typeof watchReading> & {
  price: number;
  /** Fiyatın lira karşılığı — TCMB döviz alış kuruyla, sunucuda çevrilmiş.
   *  Kur alınamadıysa yok; satır yalnızca doları yazar. */
  priceTl?: number | null;
  /** 52 haftalık aralık ve fiyatın oradaki yeri (`yearRange`). */
  range?: YearRange | null;
};

export type BoardLabels = {
  newList: string;
  newListName: string;
  listNamePlaceholder: string;
  createList: string;
  deleteList: string;
  /** Satırdaki çöp kutusu — listeyi değil YALNIZCA o sembolü çıkarır. */
  removeSymbol: string;
  /** "“{name}” listesi silinsin mi?" — satır içi onayın sorusu. */
  deleteListQuestion: string;
  /** "{n}" yer tutuculu ipucu; liste boşsa `deleteListHintEmpty`. */
  deleteListHint: string;
  deleteListHintEmpty: string;
  colorLegend: string;
  colorNames: Record<string, string>;
  addSymbol: string;
  symbolPlaceholder: string;
  empty: string;
  emptyAll: string;
  emptyAllHint: string;
  noResults: string;
  /** İstek uçarken — "sonuç yok" demeden önce. */
  searching: string;
  /** Arama ucu düştüğünde; "sembol yok" DEĞİL. */
  searchFailed: string;
  moveUp: string;
  moveDown: string;
  cancel: string;
  compare: string;
  choose: string;
  alreadyInList: string;
  /** Liste tavana (200 sembol) dayandı. */
  listFull: string;
  listsFull: string;
  listNameEmpty: string;
  noteAdd: string;
  noteEdit: string;
  notePlaceholder: string;
  noteSave: string;
  noteFailed: string;
  /** Eylem düştü ya da fırladı (create/rename/add) — sessiz donma yerine. */
  actionFailed: string;
  renameList: string;
  save: string;
  /* Tutamağın fare balonu — sabit Türkçe yazılıydı; görsel arayüzde
     çevrilmiş metinlerin yanında durduğu için gözden kaçmıştı. */
  dragHint: string;
  /** "{low}", "{high}", "{pos}" — 52 hafta rayının balonu ve ekran okuyucu metni. */
  rangeTitle: string;
  /** "{symbol}" — günün çizgisinin erişilebilir adı. */
  sparkTitle: string;
  /** Düzenle kipinin düğmesi: "Düzenle" / "Bitti"; "{name}" erişilebilir ad. */
  edit: string;
  editDone: string;
  editLabel: string;
};

const LIST_COLOR_CLASS: Record<string, string> = {
  primary: "bg-primary",
  brass: "bg-brass",
  up: "bg-up",
  down: "bg-down",
  flat: "bg-flat",
};

const QUICK_PICKS = ["NVDA", "AAPL", "MSFT", "TSLA", "AMD", "MU"] as const;

export function WatchlistBoard({
  lists,
  quotes,
  names,
  logos,
  locale,
  labels,
}: {
  lists: BoardList[];
  quotes: Record<string, BoardQuote>;
  names: Record<string, string>;
  logos: Record<string, string>;
  locale: Locale;
  labels: BoardLabels;
}) {
  return (
    <div className="flex flex-col gap-5">
      <NewListForm labels={labels} />
      {lists.length === 0 ? (
        <section className="panel">
          {/* Boş durumun başlığı panelin h2'si ("her panelin bir h2'si
              var"); gövdesi cümle. İkisi de gri 12-14 piksellik satırlardı
              ve hangisinin başlık olduğu okunmuyordu. */}
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            {/* Uyuyan zil MÜREKKEP sahnesi (14 Ekim). BellMood sonsuz
                döngüyle sallanıyordu — döngü yalnız yükleme göstergesinin
                hakkı (lib/ink/scenes.ts başı, WCAG 2.2.2) ve geometrik karo
                sitenin mürekkep boş-durum diliyle çelişiyordu. `heroSleep`
                bir kez oynayıp uyuyakalıyor; "z"ler son karede duruyor. */}
            <span className="mb-3">
              <InkCanvas scene="heroSleep" seed={5} className="h-[104px] w-[111px]" />
            </span>
            <h2 className="text-read font-semibold tracking-[-0.01em] text-strong">
              {labels.emptyAll}
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-body">
              {labels.emptyAllHint}
            </p>
          </div>
        </section>
      ) : (
        lists.map((list) => (
          <ListPanel
            key={list.id}
            list={list}
            quotes={quotes}
            names={names}
            logos={logos}
            locale={locale}
            labels={labels}
          />
        ))
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Yeni liste — tek dokunuşla açılan satır içi form
   -------------------------------------------------------------------------- */

/**
 * Liste adını ve rengini yerinde düzenler.
 *
 * `NewListForm` ile aynı desen; ayrı bir ekran ya da diyalog açmıyor çünkü
 * düzeltilen şey tek bir satır. Renk de burada: rengi değiştirmek için de
 * tek yol listeyi silip yeniden kurmaktı.
 */
function RenameListForm({
  list,
  labels,
  onDone,
}: {
  list: BoardList;
  labels: BoardLabels;
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      /* FIRLAYAN EYLEM YAKALANIYOR (20 Ekim). Form eylemindeki yakalanmamış
         hata en yakın hata sınırına gidip bütün /favoriler sayfasını
         değiştiriyordu — her sürümden sonra açık kalan sekmede "Failed to
         find Server Action" (kalıp PortfolioWorkbench → `settle`). Başarıda
         `router.refresh()` YOK: eylemin `revalidatePath`i güncel ağacı
         yanıtla getiriyor, ikinci çağrı sayfayı sunucuda bir kez daha
         çizdiriyordu. */
      action={async (formData: FormData) => {
        let result: Awaited<ReturnType<typeof renameWatchlist>>;
        try {
          result = await renameWatchlist(formData);
        } catch {
          setError(labels.actionFailed);
          return;
        }
        if (!result.ok) {
          setError(result.reason === "empty" ? labels.listNameEmpty : labels.actionFailed);
          return;
        }
        onDone();
      }}
      className="flex flex-wrap items-end gap-3 border-b border-line-soft px-4 py-3 sm:px-5"
    >
      <input type="hidden" name="listId" value={list.id} />
      <label className="flex min-w-40 flex-1 flex-col gap-1.5">
        <span className="text-xs font-semibold text-body">
          {labels.newListName}
        </span>
        <input
          name="name"
          required
          autoFocus
          maxLength={40}
          defaultValue={list.name}
          className="h-11 rounded-(--radius-md) border border-line bg-surface-elevated px-3.5 text-[16px] text-strong sm:text-sm outline-none transition-colors placeholder:text-muted focus:border-line-focus"
        />
      </label>
      <fieldset className="flex items-center gap-1.5 pb-2">
        <legend className="sr-only">{labels.colorLegend}</legend>
        {Object.entries(LIST_COLOR_CLASS).map(([value, cls]) => (
          <label key={value} className="cursor-pointer">
            <input
              type="radio"
              name="color"
              value={value}
              defaultChecked={list.color === value}
              aria-label={labels.colorNames[value] ?? value}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={cn(
                "block size-6 rounded-full ring-2 ring-transparent transition peer-checked:ring-line-strong peer-focus-visible:ring-line-focus",
                cls,
              )}
            />
          </label>
        ))}
      </fieldset>
      <div className="flex items-center gap-2 pb-1">
        <Button type="submit" size="lg">
          {labels.save}
        </Button>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex h-11 items-center rounded-(--radius-md) px-3 text-sm font-medium text-muted transition-colors hover:text-strong"
        >
          {labels.cancel}
        </button>
      </div>
      {error && <p role="alert" className="basis-full text-small text-down">{error}</p>}
    </form>
  );
}

function NewListForm({ labels }: { labels: BoardLabels }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  if (!open) {
    return (
      <button
        ref={triggerRef}
        type="button"
        data-new-list
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-(--radius-md) border border-dashed border-line-strong px-4 text-sm font-medium text-soft transition-colors hover:border-primary hover:bg-primary-tint hover:text-primary"
      >
        <Plus weight="bold" size={16} />
        {labels.newList}
      </button>
    );
  }

  return (
    <section className="panel p-4 sm:p-5">
      <form
        /* Fırlayan eylem yakalanıyor — gerekçe RenameListForm (20 Ekim). */
        action={async (formData: FormData) => {
          let result: Awaited<ReturnType<typeof createWatchlist>>;
          try {
            result = await createWatchlist(formData);
          } catch {
            setError(labels.actionFailed);
            return;
          }
          if (!result.ok) {
            setError(
              result.reason === "full"
                ? labels.listsFull
                : result.reason === "empty"
                  ? labels.listNameEmpty
                  : labels.actionFailed,
            );
            return;
          }
          setError(null);
          close();
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="flex min-w-48 flex-1 flex-col gap-1.5">
          <span className="text-xs font-semibold text-body">
            {labels.newListName}
          </span>
          <input
            name="name"
            required
            autoFocus
            maxLength={40}
            placeholder={labels.listNamePlaceholder}
            className="h-11 rounded-(--radius-md) border border-line bg-surface-elevated px-3.5 text-[16px] text-strong sm:text-sm outline-none transition-colors placeholder:text-muted focus:border-line-focus"
          />
        </label>
        <fieldset className="flex items-center gap-1.5 pb-2">
          <legend className="sr-only">{labels.colorLegend}</legend>
          {Object.entries(LIST_COLOR_CLASS).map(([value, cls], index) => (
            <label key={value} className="cursor-pointer">
              {/* ERİŞİLEBİLİR AD. Etiketin metin içeriği boştu (içinde yalnızca
                  `sr-only` bir radio ve renkli bir daire vardı), dolayısıyla
                  beş seçenek de "seçenek düğmesi, işaretli değil" diye
                  okunuyor ve aralarında hiçbir ayrım kalmıyordu. `title`
                  yardımcı teknolojide güvenilir bir ad değil ve zaten iç
                  anahtarı ("primary", "brass") gösteriyordu. */}
              <input
                type="radio"
                name="color"
                value={value}
                defaultChecked={index === 0}
                aria-label={labels.colorNames[value] ?? value}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "block size-6 rounded-full border-2 border-transparent transition-[border-color,box-shadow] peer-checked:border-(--text-strong) peer-focus-visible:ring-2 peer-focus-visible:ring-(--line-focus)",
                  cls,
                )}
              />
            </label>
          ))}
        </fieldset>
        <div className="flex items-center gap-2 pb-0.5">
          <Button type="submit" size="lg" className="px-5">
            {labels.createList}
          </Button>
          <button
            type="button"
            onClick={close}
            className="inline-flex size-11 items-center justify-center rounded-(--radius-md) text-muted transition-colors hover:bg-surface-elevated hover:text-strong"
            aria-label={labels.cancel}
          >
            <X size={16} />
          </button>
        </div>
        {error && <p role="alert" className="basis-full text-small text-down">{error}</p>}
      </form>
    </section>
  );
}

/* --------------------------------------------------------------------------
   Liste silme onayı — başlığın yerinde, satır içi
   -------------------------------------------------------------------------- */

/**
 * Yeniden adlandırma formu gibi başlığın YERİNE geçiyor: hangi listenin
 * gittiği başlığın durduğu yerde yazıyor, sayfa kaymıyor. Odak önce
 * "İptal"de — klavyede Enter'a basan okuyucu yanlışlıkla silmesin;
 * Escape de vazgeçer. Silme sürerken iki düğme de kilitli. Ölçüldü (yerel
 * fikstür, 390 ve 1440, iki tema): iki düğme de 44 piksel, yatay taşma yok,
 * giriş bitince satırda dönüşüm kalmıyor (`transform: none`).
 */
function DeleteListConfirm({
  list,
  labels,
  onCancel,
  onDeleted,
}: {
  list: BoardList;
  labels: BoardLabels;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const [pending, setPending] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const questionId = `liste-sil-${list.id}`;
  const hintId = `liste-sil-ipucu-${list.id}`;
  const count = list.items.length;

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <motion.div
      role="group"
      aria-labelledby={questionId}
      aria-describedby={hintId}
      aria-busy={pending || undefined}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE_BRAND_POINTS }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !pending) {
          event.stopPropagation();
          onCancel();
        }
      }}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line-soft bg-down-wash px-4 py-3 sm:px-5"
    >
      <div className="min-w-0 flex-1 basis-56">
        <p id={questionId} className="text-read font-semibold tracking-[-0.01em] text-strong [overflow-wrap:anywhere]">
          {labels.deleteListQuestion.replace("{name}", list.name)}
        </p>
        <p id={hintId} className="mt-0.5 text-small text-body">
          {count > 0
            ? labels.deleteListHint.replace("{n}", String(count))
            : labels.deleteListHintEmpty}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button ref={cancelRef} type="button" variant="ghost" size="lg" disabled={pending} onClick={onCancel}>
          {labels.cancel}
        </Button>
        <Button
          type="button"
          size="lg"
          disabled={pending}
          className="bg-down text-page hover:bg-down/85"
          onClick={async () => {
            setPending(true);
            const fd = new FormData();
            fd.set("listId", list.id);
            /* Eylem düştüyse ya da tazelemeden döndüyse (kova, 20 Ekim)
               liste yerinde duruyor; onay açık kalıyor ki okuyucu yeniden
               deneyebilsin ya da vazgeçebilsin. */
            let ok = false;
            try {
              ok = (await deleteWatchlist(fd)).ok;
            } catch {
              ok = false;
            }
            if (!ok) {
              setPending(false);
              return;
            }
            onDeleted();
          }}
        >
          <Trash weight="bold" size={15} aria-hidden />
          {labels.deleteList}
        </Button>
      </div>
    </motion.div>
  );
}

/* --------------------------------------------------------------------------
   Liste paneli — başlık + sıralanabilir satırlar + sembol ekleme
   -------------------------------------------------------------------------- */

function ListPanel({
  list,
  quotes,
  names,
  logos,
  locale,
  labels,
}: {
  list: BoardList;
  quotes: Record<string, BoardQuote>;
  names: Record<string, string>;
  logos: Record<string, string>;
  locale: Locale;
  labels: BoardLabels;
}) {
  /* TEK KİP (8 Kasım, durum makinesi denetimi § 13). `renaming`,
     `confirming` ve `editing` üç ayrı bayraktı ve birbirini dışlamaları
     yalnız render önceliğine bağlıydı. Yeniden adlandırma ve silme onayı
     düzenle kipinin İÇİNDEN açılır ve kapanınca ona döner; satırlar bu
     iki alt kipte de düzenleme düğmelerini gösterir (`editing`). */
  const [mode, setMode] = useState<"view" | "compare" | "edit" | "rename" | "confirmDelete">("view");
  const comparing = mode === "compare";
  const editing = mode !== "view" && !comparing;
  // Seçim kişisel listeye yazılmaz. Sıralama ve notlar değişmeden kalır.
  const [picked, setPicked] = useState<string[]>([]);
  const selected = picked.filter((symbol) => list.items.some((item) => item.symbol === symbol));
  const endComparison = () => {
    setPicked([]);
    setMode("view");
    // Uzun listede Escape odağı ekran dışında bırakmasın.
    requestAnimationFrame(() => compareTriggerRef.current?.focus());
  };
  const compareTriggerRef = useRef<HTMLButtonElement>(null);
  /* DÜZENLE KİPİ (25 Ekim). Sıralama okları, not, çıkarma ve listenin
     adını değiştirme/silme her satırda duruyordu: 390'da düğmeler satırın
     ~%45'ini alıp şirket adını "S…"ye düşürüyordu (ölçüldü). Okuma kipinde
     satır yalnız kimlik, çizgi ve fiyat; düzenleme düğmeleri kipe girince
     açılıyor ve orada hep görünür (imleç beklemiyor, 44 piksel). */
  const renameTriggerRef = useRef<HTMLButtonElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    /* `group/list`: liste başlığındaki silme düğmesi de satırlardaki gibi
       imleç kartın üstündeyken çıkıyor. Kart başına bir tane olduğu için
       satırlardaki kadar gürültülü değildi ama yıkıcı bir eylemin sürekli
       ekranda durması için de bir sebep yok. */
    <section
      id={`liste-${list.id}`}
      className="panel group/list"
      onKeyDown={(event) => { if (comparing && event.key === "Escape") endComparison(); }}
    >
      {mode === "confirmDelete" ? (
        <DeleteListConfirm
          list={list}
          labels={labels}
          onCancel={() => {
            setMode("edit");
            /* Vazgeçen okuyucu açtığı düğmeye döner (yeniden adlandırma
               formuyla aynı kural). */
            requestAnimationFrame(() => deleteTriggerRef.current?.focus());
          }}
          onDeleted={() => {
            /* Odak, silinen listenin yerine gelen listenin başına ya da
               "Yeni Liste" düğmesine — DOM'dan giden düğmede kalmasın. */
            const panel = document.getElementById(`liste-${list.id}`);
            const next = (panel?.nextElementSibling ?? panel?.previousElementSibling) as HTMLElement | null;
            (next?.querySelector<HTMLElement>("button, a") ?? document.querySelector<HTMLElement>("[data-new-list]"))?.focus({ preventScroll: true });
            /* `router.refresh()` yok (20 Ekim): eylemin `revalidatePath`i
               güncel ağacı zaten getirdi — gerekçe RenameListForm. */
          }}
        />
      ) : mode === "rename" ? (
        <RenameListForm
          list={list}
          labels={labels}
          onDone={() => {
            setMode("edit");
            // Like symbol search, closing an inline editor returns to its
            // opener. The authenticated audit found focus falling to body.
            requestAnimationFrame(() => renameTriggerRef.current?.focus());
          }}
        />
      ) : (
      <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3 sm:px-5">
        <h2 className="flex min-w-0 flex-1 items-center gap-2.5 text-read font-semibold tracking-[-0.01em] text-strong">
          <span
            aria-hidden
            className={cn(
              "size-2.5 shrink-0 rounded-full",
              LIST_COLOR_CLASS[list.color] ?? "bg-primary",
            )}
          />
          {/* A valid 40-character name measured 349px and pushed both
              controls outside 320/390px screens. Wrap the name while the
              color, count and editing controls keep their own space. */}
          <span className="min-w-0 [overflow-wrap:anywhere]">{list.name}</span>
          {/* Sayaç çıplak bir rakamdı ve liste adının devamı gibi
              okunuyordu ("Semiconductors 9"). Kendi hapına girdi. */}
          <span className="numeral shrink-0 rounded-full bg-surface-elevated px-2 py-[2px] text-tiny font-semibold text-muted">
            {list.items.length}
          </span>
        </h2>
        {/* DOKUNMA HEDEFİ 44 (25 Ekim). Düğmeler 32×32'ydi (UX denetimi,
            390). Telefonda kutu 44'e büyüyor, ikon ve satır yüksekliği
            aynı: başlık satırı 56 piksel (py-3 + 32), `-my-1.5` büyüyen 12
            pikseli satırın kendi dolgusuna yediriyor. `-mr-2` sağdaki
            ikonu panel kenarından eskisi gibi ~30 piksel uzakta tutuyor
            (32 → 30). 640 üstünde imleç hassas, kutu 32 kalıyor. */}
        <div className="flex shrink-0 items-center gap-0.5 max-sm:-mr-2 max-sm:gap-0">
        {editing && (
          <>
        {/* YIKICI OLMAYAN DÜZELTMENİN YOLU. `renameWatchlist` eylemi ve
            sözlük anahtarı yazılıydı ama onu çağıran hiçbir düğme yoktu:
            liste adını yanlış yazan ya da kapsamı değişen kullanıcının tek
            seçeneği listeyi SİLMEKTİ — ve silme, cascade ile içindeki bütün
            sembolleri de götürüyordu. */}
        <button
          ref={renameTriggerRef}
          type="button"
          onClick={() => setMode("rename")}
          aria-label={`${labels.renameList}: ${list.name}`}
          title={labels.renameList}
          className="inline-flex size-8 items-center justify-center rounded-(--radius-sm) text-muted transition max-sm:-my-1.5 max-sm:size-11 hover:bg-primary-wash hover:text-primary-ink [@media(hover:none)]:size-11"
        >
          <PencilSimple weight="duotone" size={14} />
        </button>
        <button
          ref={deleteTriggerRef}
          type="button"
          /* ONAY TARAYICININ KUTUSUNDA DEĞİL (14 Ekim). `window.confirm`
             sitenin dışından bir pencereydi: dili tarayıcının, düğmeleri
             "Tamam / İptal", hangi listenin silineceğini söylemiyordu ve
             telefonda sayfanın üstünü kapatıyordu. Onay artık listenin
             kendi başlığında açılıyor (`DeleteListConfirm`). */
          onClick={() => setMode("confirmDelete")}
          aria-label={`${labels.deleteList}: ${list.name}`}
          title={labels.deleteList}
          /* `opacity-100` ile `opacity-0` aynı sınıf dizesinde duruyordu ve
             hangisinin kazandığı sınıf sırasına değil stil sayfasındaki
             sıraya bağlıydı: silme düğmesi hep görünürken yanına eklenen
             kalem düğmesi yalnızca imleçle çıkıyordu — aynı yerdeki iki
             düğme farklı davranıyordu. Tek kural: ikisi de imleçle çıkar. */
          className="inline-flex size-8 items-center justify-center rounded-(--radius-sm) text-muted transition max-sm:-my-1.5 max-sm:size-11 hover:bg-down-wash hover:text-down [@media(hover:none)]:size-11"
        >
          <Trash weight="duotone" size={14} />
        </button>
          </>
        )}
        {!editing && (list.items.length >= 2 || comparing) && (
          <button
            ref={compareTriggerRef}
            type="button"
            className={visualStyles.compareTrigger}
            aria-label={comparing ? labels.cancel : labels.compare}
            aria-expanded={comparing}
            aria-controls={comparing ? `karsilastir-${list.id}` : undefined}
            title={comparing ? labels.cancel : labels.compare}
            onClick={() => comparing ? endComparison() : setMode("compare")}
          >
            {comparing ? <X weight="bold" size={18} aria-hidden /> : <ArrowsLeftRight weight="bold" size={18} aria-hidden />}
            <span>{comparing ? labels.cancel : labels.compare}</span>
          </button>
        )}
        {!comparing && (list.items.length > 0 || editing) ? (
          <button
            type="button"
            onClick={() => setMode((current) => (current === "view" ? "edit" : "view"))}
            aria-pressed={editing}
            title={labels.editLabel.replace("{name}", list.name)}
            className={cn(
              "inline-flex min-h-8 items-center rounded-(--radius-sm) px-3 text-small font-semibold transition-colors max-sm:-my-1.5 max-sm:min-h-11 [@media(hover:none)]:min-h-11",
              editing
                ? "bg-primary text-on-primary hover:bg-primary-hover"
                : "text-primary-ink hover:bg-primary-wash",
            )}
          >
            {editing ? labels.editDone : labels.edit}
          </button>
        ) : null}
        </div>
      </div>
      )}

      {/* Ekleme kutusu listenin başında durur; eklenen sembol sona yazılır. */}
      {comparing ? (
        <div id={`karsilastir-${list.id}`} className={visualStyles.compareTray}>
          <button type="button" aria-label={labels.cancel} onClick={endComparison}>
            <X size={17} weight="bold" aria-hidden />
          </button>
          <span role="status" aria-atomic="true">
            {selected.length ? selected.join(" · ") : labels.choose}
            <span className="numeral">{selected.length}/{MAX_COMPARE_SYMBOLS}</span>
          </span>
          {selected.length >= 2 && (
            <Link href={compareHref(selected)} prefetch={false}>{labels.compare}</Link>
          )}
        </div>
      ) : <AddSymbolRow listId={list.id} labels={labels} />}

      {list.items.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted">{labels.empty}</p>
      ) : (
        <SortableRows
          list={list}
          quotes={quotes}
          names={names}
          logos={logos}
          locale={locale}
          labels={labels}
          editing={editing}
          selected={comparing ? selected : null}
          toggleSymbol={(symbol) => {
            if (selected.includes(symbol)) setPicked(selected.filter((key) => key !== symbol));
            else if (selected.length < MAX_COMPARE_SYMBOLS) setPicked([...selected, symbol]);
          }}
        />
      )}
    </section>
  );
}

/* --------------------------------------------------------------------------
   Sıralanabilir satırlar
   -------------------------------------------------------------------------- */

function applyOrder(items: BoardItem[], order: string[] | null): BoardItem[] {
  if (!order) return items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const inOrder = order
    .map((id) => byId.get(id))
    .filter((item): item is BoardItem => Boolean(item));
  const rest = items.filter((item) => !order.includes(item.id));
  return [...inOrder, ...rest];
}

/** Yukarı/Aşağı dokunuş dizisinin kaydı, son dokunuştan bu kadar sonra
    gider (gerekçe `SortableRows` → `bekleyen`). */
const NUDGE_SETTLE_MS = 600;

function SortableRows({
  list,
  quotes,
  names,
  logos,
  locale,
  labels,
  editing,
  selected,
  toggleSymbol,
}: {
  list: BoardList;
  quotes: Record<string, BoardQuote>;
  names: Record<string, string>;
  logos: Record<string, string>;
  locale: Locale;
  labels: BoardLabels;
  /** Düzenle kipi — sıralama, not ve çıkarma düğmeleri yalnız burada (ListPanel). */
  editing: boolean;
  selected: string[] | null;
  toggleSymbol: (symbol: string) => void;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<string[] | null>(null);
  /* Silinmekte olan satırlar — sunucu dönene kadar tonu düşük (aşağıda). */
  const [removing, setRemoving] = useState<ReadonlySet<string>>(() => new Set());
  /* Notu düzenlenen satır — aynı anda tek satır. */
  const [noting, setNoting] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);
  /* Sürükleme BAŞLARKENKİ sıra — geri alma hedefi bu. `onDragOver` yerel
     sırayı adım adım değiştiriyor, yani bırakma anındaki `order` artık
     "önceki" değil. */
  const dragOncesi = useRef<string[] | null>(null);

  const ordered = useMemo(
    () => applyOrder(list.items, order),
    [list.items, order],
  );

  /* İYİMSER SIRA GERİ ALINIYOR. Çağrı `void` ile atılıyordu: eylem
     başarısız olduğunda ekrandaki sıra olduğu gibi kalıyor, veritabanı eski
     sırayı koruyor ve okuyucu yalanı ancak tam sayfa yenilemede görüyordu.
     `applyOrder` yerel sırayı sunucudan gelen listenin ÜSTÜNE katladığı için
     yalan, başka eylemlerin tetiklediği tazelemelerden bile sağ çıkıyordu.

     `.catch()` tek başına yetmezdi — eylemin erken dönüşleri fırlatmıyor,
     `{ ok: false }` dönüyor. Bu yüzden iki yol da kapatılıyor: yanıt
     olumsuzsa ya da çağrı fırlarsa önceki sıraya dönülüyor ve sunucudan
     taze veri isteniyor, yani ekran her hâlde veritabanıyla aynı şeyi
     gösteriyor. */
  const persist = useCallback(
    (ids: string[], previous: string[] | null) => {
      const geriAl = () => {
        setOrder(previous);
        router.refresh();
      };
      reorderWatchlistItems(list.id, ids)
        .then((sonuc) => {
          if (!sonuc?.ok) geriAl();
        })
        .catch(geriAl);
    },
    [list.id, router],
  );

  const moveTo = useCallback(
    (fromId: string, toId: string) => {
      const ids = ordered.map((item) => item.id);
      const from = ids.indexOf(fromId);
      const to = ids.indexOf(toId);
      if (from === -1 || to === -1 || from === to) return null;
      ids.splice(to, 0, ...ids.splice(from, 1));
      return ids;
    },
    [ordered],
  );

  /* OKLAR TOPLANIYOR (20 Ekim). Her Yukarı/Aşağı dokunuşu ayrı bir eylem
     çağrısıydı: 45. satırı başa almak 44 çağrı, her biri `/favoriler`i
     tazeleyip sayfayı yeniden çizdiriyordu; dokunmatikte (oklar orada hep
     açık) listeyi düzenleyen okuyucu oran kovasına dayanıyor ve sırası
     sessizce geri sarılıyordu (kova: app/actions/watchlist.ts → "ORAN
     KOVASI"). Dokunuş yerelde hemen uygulanıyor, kayıt son dokunuştan
     `NUDGE_SETTLE_MS` sonra TEK çağrıyla gidiyor. Geri alma hedefi dizinin
     İLK dokunuşundaki sıra: her dokunuşta alınsaydı başarısız kayıt yalnız
     son adımı geri alırdı. Sürükleme başlarken ve bileşen kalkarken
     bekleyen kayıt hemen gönderiliyor — sürüklemenin kaydını sonradan gelip
     ezmesin, uygulama içinde başka sayfaya geçen okuyucunun sırası
     kaybolmasın. Next eylemleri istemcide sırayla işliyor
     (app-router-instance → `runRemainingActions`), yani iki kayıt
     karışmıyor.

     SEKME GİDERKEN DE (20 Ekim). Bileşenin kalkması yalnız uygulama içi
     gezinmeyi yakalıyordu: sekmeyi kapatan ya da yenileyen okuyucuda React
     ağacı sökülmüyor, zamanlayıcı hiç ateşlenmiyor ve son 600 ms'nin
     dokunuşları kayboluyordu. Bekleyen kayıt artık `visibilitychange`
     (hidden) ve `pagehide`da da gönderiliyor; hangisi önce gelirse o.
     `hidden` sekme değiştirmede, mobilde uygulamadan çıkışta ve sekme
     kapanırken sayfa hâlâ canlıyken gelir — mobilde çoğu zaman son
     güvenilir an. Yenilemede ve aynı sekmede dış adrese gidişte sayfa
     görünürken söküldüğü için önce `pagehide` gelir. `unload` değil: o
     geri/ileri önbelleğini kapatıyor. Eylem `keepalive`sız bir `fetch`
     (Next'in eylem istemcisi), yani tam söküm anında isteğin varması
     garanti değil — en iyi çaba. Çift gönderim yok: `flushNudges` bekleyeni
     göndermeden ÖNCE boşaltıyor, iki olay + kalkma + zamanlayıcı aynı kaydı
     bir kez yolluyor. */
  const bekleyen = useRef<{
    ids: string[];
    previous: string[] | null;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  const flushNudges = useCallback(() => {
    const pending = bekleyen.current;
    if (!pending) return;
    bekleyen.current = null;
    clearTimeout(pending.timer);
    persist(pending.ids, pending.previous);
  }, [persist]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushNudges();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushNudges);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushNudges);
      flushNudges();
    };
  }, [flushNudges]);

  const nudge = useCallback(
    (id: string, delta: -1 | 1) => {
      const ids = ordered.map((item) => item.id);
      const from = ids.indexOf(id);
      const to = from + delta;
      if (from === -1 || to < 0 || to >= ids.length) return;
      ids.splice(to, 0, ...ids.splice(from, 1));
      const pending = bekleyen.current;
      if (pending) clearTimeout(pending.timer);
      const previous = pending ? pending.previous : order;
      setOrder(ids);
      bekleyen.current = {
        ids,
        previous,
        timer: setTimeout(() => {
          bekleyen.current = null;
          persist(ids, previous);
        }, NUDGE_SETTLE_MS),
      };
    },
    [order, ordered, persist],
  );

  /* LİSTE HAREKETİ (26 Eylül). Üç an kesme gibiydi: sıralamada satırlar yeni
     yerlerine bir karede atlıyor, silmede satır sunucu dönene kadar hiç
     tepki vermeyip birden yok oluyor ve alttakiler sıçrıyor, eklenen hisse
     sessizce beliriyordu.

     - SIRALAMA: satırlar yeni yerlerine KAYIYOR (`layout="position"`, yay).
       Oklarla da sürüklerken de; sürükleme sırasında öteki satırlar yol
       açıyor.
     - SİLME: basınca satır hemen tonunu kaybediyor (iyimser); sunucu
       dönünce sağa kayıp sönüyor ve alttakiler yukarı kayıyor.
       `popLayout`: çıkan satır akıştan hemen çekiliyor, yani komşuların
       kayması çıkışın bitmesini beklemiyor.
     - EKLEME: yeni satır üstten iniyor ve bir an `--primary-wash` tonuyla
       "buraya geldi" diyor.

     İLK ÇİZİMDE HİÇBİRİ YOK (`initial={false}`): liste yüklenirken
     kımıldamıyor, hareket yalnızca okuyucunun eyleminde. "Hareketi azalt"
     açıkken kabuğun MotionConfig'i dönüşüm ve yerleşim animasyonlarını
     kapatıyor, yalnızca opaklık kalıyor.

     `motion.li` YALNIZCA HAREKETİ taşıyor, sürüklenen öğe içindeki düz
     `div`: Motion `onDragStart` gibi adları kendi jest sistemine ayırıp
     DOM'a geçirmiyor — bu dinleyiciler `motion.li`ye konsaydı yerel
     sürükle-bırak sessizce kırılırdı. */
  return (
    <ul className="relative divide-y divide-line-soft">
      <AnimatePresence mode="popLayout" initial={false}>
        {ordered.map((item, index) => {
          const quote = quotes[item.symbol];
          return (
            <motion.li
              data-draw
              key={item.id}
              layout="position"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 28, transition: ROW_EXIT }}
              transition={ROW_MOTION}
              className="relative"
            >
              <motion.span
                aria-hidden
                /* Son satırda kartın iç köşesini alıyor: dikdörtgen ton
                   kartın yuvarlak alt köşelerinden taşıyordu (ölçüldü).
                   Kart `overflow-hidden` yapılamıyor — içindeki sembol
                   arama listesi kırpılırdı. */
                className="pointer-events-none absolute inset-0 bg-primary-wash [li:last-child>&]:rounded-b-[calc(var(--radius-panel,var(--radius-xl))_-_1px)]"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={ROW_LANDED}
              />
              <div
                draggable={editing}
                onDragStart={(event) => {
                  if (!editing) return;
                  flushNudges();
                  dragId.current = item.id;
                  dragOncesi.current = order;
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  const from = dragId.current;
                  if (!from || from === item.id) return;
                  const ids = moveTo(from, item.id);
                  if (ids) setOrder(ids);
                }}
                onDrop={(event) => event.preventDefault()}
                onDragEnd={() => {
                  dragId.current = null;
                  if (order) persist(order, dragOncesi.current);
                  dragOncesi.current = null;
                }}
                className={cn(
                  "group relative flex items-center gap-2 px-2 py-2.5 transition-[background-color,opacity] hover:bg-primary-tint sm:px-3",
                  removing.has(item.id) && "pointer-events-none opacity-45",
                )}
                aria-busy={removing.has(item.id) || undefined}
              >
                {selected && (
                  <label className={visualStyles.compareCheck}>
                    <input
                      type="checkbox"
                      aria-label={`${labels.compare} · ${item.symbol}`}
                      checked={selected.includes(item.symbol)}
                      disabled={selected.length >= MAX_COMPARE_SYMBOLS && !selected.includes(item.symbol)}
                      onChange={() => toggleSymbol(item.symbol)}
                    />
                  </label>
                )}
                {/* Tutamak yalnızca imleç satırın üstündeyken görünür. Dokuz
                    satırın hepsinde sürekli duran gri bir nokta ızgarası, listenin
                    sol kenarında ikinci bir sütun gibi okunuyordu. */}
                {editing && (
                  <span
                    aria-hidden
                    className="hidden cursor-grab touch-none text-muted sm:block"
                    title={labels.dragHint}
                  >
                    <DotsSixVertical weight="duotone" size={15} />
                  </span>
                )}

                <Link
                  href={`/hisse/${item.symbol}`}
                  prefetch={false}
                  className="flex min-w-0 flex-1 items-center gap-2.5"
                >
                  <LogoTile
                    symbol={item.symbol}
                    logoUrl={logos[item.symbol]}
                    size="sm"
                  />
                  {/* Sembol telefonda SABİT GENİŞLİKTE DEĞİL. `w-14` (56px) her
                      ekranda duruyordu ve dar telefonda satırın sabit sütunları
                      (fiyat 92 + değişim 86 + oklar 24 + sil 28 + boşluklar)
                      yeri bitirince bu kutu daralmıyor, TAŞIYORDU: sembol fiyatın
                      üstüne biniyor, şirket adı sıfır genişliğe düşüp tamamen
                      kayboluyordu. Sabit genişliğin işi geniş ekranda sütunları
                      hizalamak; telefonda hizalanacak yer zaten yok. */}
                  {/* At 320px the company name had only 12–23px beside the
                      symbol. Stack the identity on phones; desktop retains
                      the aligned symbol and name columns through contents. */}
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:contents">
                    <span className="numeral shrink-0 text-sm font-semibold text-strong sm:w-14">
                      {item.symbol}
                    </span>
                    {/* Düzenle kipinde telefonda ad iki satıra iner ve görsel
                        çekilir: düğmeler yer alınca ad 100 piksele düşüp
                        kesiliyordu (ölçüldü). */}
                    <span
                      className={cn(
                        /* Telefonda ad sarar, kesilmez (19 Aralık 2026, mobil tur 2): kimlik
                           sütunu dikey, adın tam hâli satırda başka yerde yok. */
                        "min-w-0 text-xs text-soft [text-wrap:pretty] sm:w-[clamp(180px,26%,300px)] sm:flex-none sm:truncate",
                        editing && "max-sm:line-clamp-2 max-sm:whitespace-normal",
                      )}
                    >
                      {names[item.symbol] ?? ""}
                    </span>
                    {/* SATIR GÖRSELLERİ (25 Ekim): günün çizgisi ve altında 52
                        haftalık ray — ana sayfanın takip özetiyle aynı dil
                        (`WatchlistSummary`), aynı veriden. Sütun SABİT GENİŞLİKTE
                        (geniş ekranda 96) ki dokuz satırın çizgileri
                        alt alta karşılaştırılabilsin. Çizgi yönün rengini taşıyor
                        (yüzdeyle aynı işaret), ray nötr. Ne anlattıkları sayfanın
                        tepesindeki anahtarda yazılı.
                        TELEFONDA KİMLİK SÜTUNUNUN ÜÇÜNCÜ SATIRI: ayrı bir
                        sütun olarak 390 pikselde sembolü 40 piksele sıkıştırıp
                        çizgiyle çakıştırıyordu (ölçüldü), şirket adı "S…"ye
                        düşüyordu. Geniş ekranda `sm:contents` kimliği açınca
                        sağa yaslı ayrı sütun. */}
                    {quote && (quote.spark || quote.range) && (
                      <span
                        className={visualStyles.rowVisual}
                        data-editing={editing || undefined}
                        title={
                          quote.range
                            ? labels.rangeTitle
                                .replace("{low}", formatPrice(quote.range.low, locale))
                                .replace("{high}", formatPrice(quote.range.high, locale))
                                .replace("{pos}", String(Math.round(quote.range.position * 100)))
                            : undefined
                        }
                      >
                        {quote.spark ? (
                          <Sparkline
                            points={quote.spark.map((value) => ({ value }))}
                            title={labels.sparkTitle.replace("{symbol}", item.symbol)}
                            tone={
                              quote.changePct === null || quote.changePct === 0
                                ? "flat"
                                : quote.changePct > 0
                                  ? "up"
                                  : "down"
                            }
                            width={96}
                            height={24}
                            strokeWidth={1.5}
                            baseline={quote.baseline}
                            showArea={false}
                            className={visualStyles.spark}
                          />
                        ) : (
                          <span className={visualStyles.sparkGap} />
                        )}
                        {quote.range && (
                          <>
                            <RangeTrack position={quote.range.position} />
                            <span className="sr-only">
                              {labels.rangeTitle
                                .replace("{low}", formatPrice(quote.range.low, locale))
                                .replace("{high}", formatPrice(quote.range.high, locale))
                                .replace("{pos}", String(Math.round(quote.range.position * 100)))}
                            </span>
                          </>
                        )}
                      </span>
                    )}
                  </span>
                </Link>

                {/* Fiyat SABİT GENİŞLİKTE bir sütun. Genişlik içeriğe bağlıydı
                    ("539,58" ile "1.211,61" arasında yirmi piksel fark var) ve
                    sayılar sağdan hizasız duruyordu; okuyucu dokuz satırı
                    karşılaştıramıyordu. Ayrıca fiyat gövde mürekkebindeydi ve
                    yanındaki renkli yüzde rozeti onu gölgede bırakıyordu — oysa
                    satırın ana sayısı fiyat. */}
                {/* Fiyat ve değişim TELEFONDA ALT ALTA, geniş ekranda yan yana.
                    İkisi de sabit genişlikte sütun olarak yan yana dururken satır
                    320-360px'te yeri bitiriyordu: sembol fiyatın üstüne biniyor,
                    şirket adı sıfır genişliğe düşüyordu. Alt alta almak seksen
                    piksel kazandırıyor ve iki sayı zaten aynı şeyin iki yüzü —
                    sağ kenarda hizalı bir blok olarak da doğru okunuyor. */}
                {/* Düzenle kipinde telefonda fiyat yerini düğmelere bırakır:
                    sıralarken okunan şey sembol, fiyat değil. */}
                <span className={cn("flex shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-2", editing && "max-sm:hidden")}>
                  {/* LİRA KARŞILIĞI DOLARIN ALTINDA, küçük puntoda. Fiyat
                      sütununun genişliği değişmiyor (92 piksel; en uzun
                      tutar "₺1.234.567,00" ~80 piksel) ve satırın ana
                      sayısı hâlâ dolar — kur bir künye, ikinci bir fiyat
                      değil. Kur ve bülten günü sayfanın altında yazılı. */}
                  <span className="flex flex-col items-end sm:w-[92px]">
                    <span className="numeral text-right text-sm font-semibold text-strong">
                      {quote ? formatPrice(quote.price, locale) : NO_VALUE}
                    </span>
                    {typeof quote?.priceTl === "number" && (
                      <span className="numeral text-right text-nano leading-tight text-muted">
                        {formatLira(quote.priceTl, locale)}
                      </span>
                    )}
                  </span>
                  <span className="flex justify-end sm:w-[86px]">
                    {quote && !quote.session && quote.date && quote.changePct !== null ? (
                      <span className={visualStyles.prior}>
                        <b className="numeral">{formatPercent(quote.changePct, locale)}</b>
                        {formatEtDateCompact(quote.date, locale)}
                      </span>
                    ) : quote ? (
                      <ChangePill
                        changePct={quote.changePct}
                        locale={locale}
                        size="sm"
                      />
                    ) : (
                      <span className="text-xs text-muted">{NO_VALUE}</span>
                    )}
                  </span>
                </span>

                {/* Sıralama okları ve silme, İMLEÇ SATIRDAYKEN çıkar.
                    Üç ikon her satırda sürekli duruyordu: dokuz satırlık bir
                    listede yirmi yedi düğme, üstelik biri yıkıcı.

                    KOŞUL GENİŞLİK DEĞİL, İMLEÇ VARLIĞI — ve kural CASCADE
                    SIRASINA göre kuruldu. Önce `sm:opacity-0` yazılmıştı: geniş
                    ekranlı bir dokunmatik cihazda (tablet) düğmeler gizleniyor
                    ve onları geri getirecek hover olayı hiç gelmiyordu.

                    İkinci deneme `[@media(hover:hover)]:opacity-0` idi ve
                    üretilen CSS ölçülünce o da yanlış çıktı: Tailwind serbest
                    varyantları en sona basıyor, yani gizleyen kural gösterenden
                    SONRA geliyor ve aynı özgüllükte olduğu için hover hiç
                    çalışmıyordu.

                    Doğrusu ters kurmak: taban gizli, hover ve klavye açıyor,
                    DOKUNMATİK için `[@media(hover:none)]` sonda geldiği için
                    tabanı eziyor ve orada düğmeler hep açık kalıyor.

                    Klavyeyle gezen okuyucu için `group-focus-within` var: sekme
                    tuşu satıra girdiğinde hepsi görünür oluyor. */}
                {editing && (
                <span className="flex shrink-0 flex-row sm:flex-col">
                  <button
                    type="button"
                    onClick={() => {
                      if (index === 0) return;
                      nudge(item.id, -1);
                    }}
                    /* `disabled` DEĞİL: satır uca taşınınca odaklı düğme
                       devre dışı kalıyor ve tarayıcı odağı <body>'ye
                       düşürüyordu (FavoriteToggle'daki aynı tuzak). */
                    aria-disabled={index === 0}
                    aria-label={`${labels.moveUp}: ${item.symbol}`}
                    className="flex size-11 items-center justify-center rounded text-muted transition-colors hover:bg-surface-elevated hover:text-strong aria-disabled:opacity-25 sm:h-5 sm:w-6 [@media(hover:none)]:size-11"
                  >
                    <CaretUp weight="duotone" size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (index === ordered.length - 1) return;
                      nudge(item.id, 1);
                    }}
                    /* `disabled` DEĞİL: satır uca taşınınca odaklı düğme
                       devre dışı kalıyor ve tarayıcı odağı <body>'ye
                       düşürüyordu (FavoriteToggle'daki aynı tuzak). */
                    aria-disabled={index === ordered.length - 1}
                    aria-label={`${labels.moveDown}: ${item.symbol}`}
                    className="flex size-11 items-center justify-center rounded text-muted transition-colors hover:bg-surface-elevated hover:text-strong aria-disabled:opacity-25 sm:h-5 sm:w-6 [@media(hover:none)]:size-11"
                  >
                    <CaretDown weight="duotone" size={13} />
                  </button>
                </span>
                )}

                {editing && !item.note && (
                  <button
                    type="button"
                    onClick={() => setNoting(item.id)}
                    aria-label={`${labels.noteAdd}: ${item.symbol}`}
                    title={labels.noteAdd}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-(--radius-sm) text-muted transition hover:bg-surface-elevated hover:text-strong sm:size-7 [@media(hover:none)]:size-11"
                  >
                    <NotePencil weight="duotone" size={13} />
                  </button>
                )}
                {editing && (
                <button
                  type="button"
                  onClick={async (event) => {
                    /* ODAK KOMŞUYA. Silinen satırın düğmesi DOM'dan gidince
                       klavye odağı sayfanın başına düşüyordu; komşu satırın
                       silme düğmesine (yoksa listenin sembol ekleme
                       düğmesine) geçiyor. */
                    const row = event.currentTarget.closest("li");
                    const neighbor = (row?.nextElementSibling ?? row?.previousElementSibling) as HTMLElement | null;
                    const target =
                      neighbor?.querySelector<HTMLElement>(`button[aria-label^="${labels.removeSymbol}"]`) ??
                      row?.closest("section")?.querySelector<HTMLElement>("[data-add-symbol]") ??
                      null;
                    target?.focus({ preventScroll: true });
                    setRemoving((current) => new Set(current).add(item.id));
                    const fd = new FormData();
                    fd.set("itemId", item.id);
                    let ok = false;
                    try {
                      ok = (await removeSymbolFromList(fd)).ok;
                    } catch {
                      ok = false;
                    }
                    if (!ok) {
                      // Silinemedi: satır tonuna geri dönüyor, liste yerinde.
                      setRemoving((current) => {
                        const next = new Set(current);
                        next.delete(item.id);
                        return next;
                      });
                    }
                    /* Başarıda `router.refresh()` yok (20 Ekim): eylemin
                       `revalidatePath`i güncel ağacı zaten getirdi. */
                  }}
                  aria-label={`${labels.removeSymbol}: ${item.symbol}`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-(--radius-sm) text-muted transition hover:bg-down-wash hover:text-down sm:size-7 [@media(hover:none)]:size-11"
                >
                  <Trash weight="duotone" size={13} />
                </button>
                )}
              </div>
              <ItemNote
                item={item}
                labels={labels}
                editing={noting === item.id}
                onEdit={() => setNoting(item.id)}
                onDone={() => setNoting(null)}
              />
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

/** Satır hareketi: kayma bir yay (sürüklerken takip eder, taşmaz), giriş
 *  marka eğrisi. */
const ROW_MOTION = {
  layout: { type: "spring", stiffness: 520, damping: 42, mass: 0.8 },
  duration: 0.3,
  ease: EASE_BRAND_POINTS,
} as const;
/** Çıkış hızlı ve hızlanarak — giden satır gözü tutmamalı. */
const ROW_EXIT = exitOf(ROW_MOTION.duration);
/** Yeni satırın "buraya geldi" tonu: satır indikten sonra yavaşça söner. */
const ROW_LANDED = { duration: 1.4, delay: 0.2, ease: EASE_BRAND_POINTS } as const;

/* --------------------------------------------------------------------------
   Sembol ekleme — satır içi arama
   -------------------------------------------------------------------------- */

function AddSymbolRow({
  listId,
  labels,
}: {
  listId: string;
  labels: BoardLabels;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  /* ARAMA DURUMU TÜRETİLİYOR — gerekçe ve lint kısıtı
     components/markets/CompareAdd.tsx künyesinde: "sonuç yok" ile "henüz
     bakmadık" ayrı şeyler, istek düşünce sağlayıcı hatası "böyle bir sembol
     yok" diye yazılıyordu, ve ayrı bir `durum` state'i efekt gövdesinde
     yazılamıyor (`react-hooks/set-state-in-effect`). */
  const [sonuc, setSonuc] = useState<CompareResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  /** "Bu sembol listede zaten var" — sonuç listesinin yerinde görünür. */
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setOpen(false);
    setQuery("");
    setSonuc(null);
    setBusy(false);
    setNotice(null);
    /* ODAK "SEMBOL EKLE" DÜĞMESİNE DÖNER. Kutu kapanınca odak hiçbir yere
       konmuyordu: sembol ekleyen, Escape'e basan ya da vazgeçen klavye
       kullanıcısı `<body>`de kalıyor ve Tab'a devam ettiğinde panelin
       başından değil SAYFANIN başından sıralanıyordu. Düğme kapanışın
       ardından yeniden çiziliyor, o yüzden odak bir sonraki kareye
       bırakılıyor — kutuyu AÇARKEN kullanılan kalıbın aynısı. */
    window.setTimeout(() => triggerRef.current?.focus(), 20);
  }, []);

  // Debounce'lu arama — setState yalnızca zamanlayıcı/ağ callback'inde.
  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (!term) return;
    const controller = new AbortController();
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        const data = res.ok ? await res.json() : null;
        if (!controller.signal.aborted) setSonuc({ term, hits: data?.hits ?? null });
      } catch {
        /* İptal hata değil — her tuş vuruşu bir öncekini iptal ediyor. */
        if (!controller.signal.aborted) setSonuc({ term, hits: null });
      }
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(id);
    };
  }, [query, open]);

  const add = useCallback(
    async (symbol: string) => {
      setBusy(true);
      setNotice(null);
      const fd = new FormData();
      fd.set("listId", listId);
      fd.set("symbol", symbol);
      /* FIRLAYAN EYLEM KUTUYU DONDURMUYOR (20 Ekim). Çağrı yakalanmıyordu:
         sürüm sonrası bayat sekmede eylem fırlayınca `busy` açık kalıyor,
         kutu salt okunur, sonuç ve hızlı seçim düğmeleri tıklamayı
         yutuyordu. Sonucu olmayan dönüş (geçersiz sembol, başka sekmede
         silinmiş liste) ve kova da başarı sayılmıyor. Başarıda
         `router.refresh()` yok: eylemin `revalidatePath`i güncel ağacı
         zaten getirdi. */
      let result: Awaited<ReturnType<typeof addSymbolToList>>;
      try {
        result = await addSymbolToList(fd);
      } catch {
        result = undefined;
      }
      /* Zaten ekliyse kutu KAPANMIYOR: okuyucu ne olduğunu görsün ve
         isterse başka bir sembol arasın. */
      if (result?.duplicate) {
        setBusy(false);
        setNotice(labels.alreadyInList);
        return;
      }
      if (result?.full) {
        setBusy(false);
        setNotice(labels.listFull);
        return;
      }
      if (!result?.ok) {
        setBusy(false);
        setNotice(labels.actionFailed);
        return;
      }
      reset();
    },
    [labels.actionFailed, labels.alreadyInList, labels.listFull, listId, reset],
  );

  if (!open) {
    return (
      <div className="border-b border-line-soft px-4 py-2.5 sm:px-5">
        <button
          ref={triggerRef}
          type="button"
          data-add-symbol
          onClick={() => {
            setOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 20);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-(--radius-md) px-2 sm:min-h-[38px] text-sm font-medium text-primary-ink transition-colors hover:bg-primary-wash"
        >
          <Plus weight="bold" size={15} />
          {labels.addSymbol}
        </button>
      </div>
    );
  }

  const aranan = query.trim();
  // Yeni yanıta kadar eski sonuç Enter ile eklenemez. Listeye zaten
  // eklenmiş sembolleri süzmüyoruz, eylem bunlar için uyarı veriyor.
  const { state, hits: shownHits } = compareSearch(aranan, sonuc, []);

  return (
    <div className="border-b border-line-soft px-4 py-3 sm:px-5">
      <div className="flex items-center gap-2">
        <MagnifyingGlass weight="duotone" size={15} className="shrink-0 text-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setNotice(null);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") reset();
            if (event.key === "Enter") {
              event.preventDefault();
              /* YALNIZCA LİSTEDEN SEÇİLEN EKLENİR. Eskiden sonuç yoksa
                 yazılan metin sembol sanılıp doğrudan ekleniyordu: listede
                 var olmayan bir satır kalıcı olarak "—" fiyatla duruyordu ve
                 kullanıcı onu silmekten başka bir şey yapamıyordu. */
              const pick = shownHits[0]?.symbol;
              if (pick && !busy) void add(pick);
            }
          }}
          placeholder={labels.symbolPlaceholder}
          /* Yer tutucu erişilebilir ad değil — gerekçe
             components/markets/CompareAdd.tsx künyesinde; iki arama kutusu
             da aynı kusuru taşıyordu. */
          aria-label={labels.symbolPlaceholder}
          /* `disabled` DEĞİL `readOnly`. Kalp düğmesindekiyle aynı tuzak:
             odaklı bir alan `disabled` olduğu anda tarayıcı odağı
             `<body>`ye düşürüyor. Burada ekleme isteği uçarken kutu bir an
             devre dışı kalıyor ve klavyeyle sembol ekleyen okuyucu, istek
             dönünce kutuya değil sayfanın başına düşüyordu — üstelik
             arkasından açılan sonuç listesini de kaybediyordu.
             `readOnly` yazmayı aynı şekilde engelliyor ama odağı ve
             `aria-disabled` ile durumu koruyor. */
          readOnly={busy}
          aria-disabled={busy}
          className="h-11 min-w-0 flex-1 rounded-(--radius-sm) bg-transparent text-[16px] text-strong placeholder:text-muted sm:h-10 sm:text-sm"
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={reset}
          aria-label={labels.cancel}
          className="flex size-11 shrink-0 items-center justify-center rounded-(--radius-sm) text-muted transition-colors hover:bg-surface hover:text-strong sm:size-8"
        >
          <X size={15} />
        </button>
      </div>

      {/* Sonuçlar ya da hızlı öneriler */}
      {notice && (
        <p role="alert" className="mt-2 text-small text-brass-ink">
          {notice}
        </p>
      )}

      {shownHits.length > 0 ? (
        <ul className="mt-2 overflow-hidden rounded-(--radius-md) border border-line-soft">
          {shownHits.map((hit) => (
            <li key={hit.symbol}>
              <button
                type="button"
                /* `disabled` DEĞİL — odaklı düğme devre dışı kalınca odak
                   `<body>`ye düşüyor. "Zaten ekli" dalında kutu AÇIK
                   kalıyor, yani okuyucu uyarıyı görüyor ama odağını
                   kaybetmiş oluyordu. Gerekçe components/stock/
                   FavoriteToggle.tsx künyesinde. */
                aria-disabled={busy}
                onClick={(event) => {
                  if (busy) {
                    event.preventDefault();
                    return;
                  }
                  void add(hit.symbol);
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-primary-wash focus-visible:-outline-offset-2 aria-disabled:opacity-50"
              >
                <span className="numeral flex h-6 w-14 shrink-0 items-center justify-center rounded bg-primary-tint text-xs font-semibold text-primary-ink">
                  {hit.symbol}
                </span>
                <span className="min-w-0 flex-1 text-sm text-body [text-wrap:pretty]">
                  {hit.name}
                </span>
                <Plus weight="bold" size={14} className="shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim() ? (
        <p role="status" className="mt-2 px-1 text-xs text-muted">
          {state === "loading"
            ? labels.searching
            : state === "error"
              ? labels.searchFailed
              : labels.noResults}
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_PICKS.map((symbol) => (
            <button
              key={symbol}
              type="button"
              aria-disabled={busy}
              onClick={(event) => {
                if (busy) {
                  event.preventDefault();
                  return;
                }
                void add(symbol);
              }}
              className="numeral min-h-[32px] rounded-full border border-line bg-surface px-3 text-xs font-semibold text-strong transition-colors hover:border-line-strong hover:bg-primary-tint aria-disabled:opacity-50"
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * FAVORİ NOTU (9 Ekim) — satırın altında, sembolün hizasında küçük eğik bir
 * künye. "Neden takip ediyorum" sorusunun cevabı fiyatın yanında dursun.
 * Not yoksa satır yalnızca imleçle (dokunmatikte her zaman) görünen bir
 * "Not Ekle" bağlantısı taşıyor; liste sakin kalıyor. Düzenleme satır
 * içinde: Enter kaydeder, Escape vazgeçer, boş bırakmak notu siler.
 */
function ItemNote({
  item,
  labels,
  editing,
  onEdit,
  onDone,
}: {
  item: BoardItem;
  labels: BoardLabels;
  editing: boolean;
  onEdit: () => void;
  onDone: () => void;
}) {
  const [value, setValue] = useState(item.note ?? "");
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    onDone();
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  if (editing) {
    return (
      <form
        className="flex flex-wrap items-center gap-2 px-2 pb-2.5 sm:pl-[4.25rem] sm:pr-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (saving) return;
          setSaving(true);
          const fd = new FormData();
          fd.set("itemId", item.id);
          fd.set("note", value);
          let ok = false;
          try {
            ok = (await setWatchlistNote(fd)).ok;
          } catch {
            ok = false;
          }
          setSaving(false);
          if (!ok) {
            setFailed(true);
            return;
          }
          setFailed(false);
          /* `router.refresh()` yok (20 Ekim): eylemin `revalidatePath`i
             güncel ağacı zaten getirdi. */
          close();
        }}
      >
        <input
          autoFocus
          value={value}
          maxLength={200}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setValue(item.note ?? "");
              close();
            }
          }}
          placeholder={labels.notePlaceholder}
          aria-label={`${labels.noteEdit}: ${item.symbol}`}
          className="h-9 min-w-48 flex-1 rounded-(--radius-md) border border-line bg-surface-elevated px-3 text-sm text-strong outline-none placeholder:text-muted focus:border-line-focus"
        />
        <Button type="submit" size="sm" aria-disabled={saving}>
          {labels.noteSave}
        </Button>
        <button
          type="button"
          onClick={() => {
            setValue(item.note ?? "");
            close();
          }}
          className="inline-flex h-9 items-center rounded-(--radius-md) px-2 text-sm font-medium text-muted hover:text-strong"
        >
          {labels.cancel}
        </button>
        {failed && (
          <p role="alert" className="basis-full text-small text-down">
            {labels.noteFailed}
          </p>
        )}
      </form>
    );
  }

  /* Not yoksa satır hiçbir şey basmıyor: "Not Ekle" satırın imleçle çıkan
     düğmelerinde (çöp kutusunun yanında); her satıra boş bir şerit
     eklemek listeyi uzatırdı. */
  if (item.note) {
    return (
      <div className="flex items-start gap-1.5 px-2 pb-2.5 sm:pl-[4.25rem] sm:pr-3">
        <p className="min-w-0 flex-1 text-tiny italic leading-snug text-body">{item.note}</p>
        <button
          ref={triggerRef}
          type="button"
          onClick={onEdit}
          aria-label={`${labels.noteEdit}: ${item.symbol}`}
          title={labels.noteEdit}
          className="tap-44 inline-flex size-6 shrink-0 items-center justify-center rounded-(--radius-sm) text-muted transition-colors hover:bg-surface-elevated hover:text-strong"
        >
          <PencilSimple weight="duotone" size={12} />
        </button>
      </div>
    );
  }

  return null;
}
