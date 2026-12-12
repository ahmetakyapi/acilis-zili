"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { MagnifyingGlass, Plus, X } from "@phosphor-icons/react";
import type { SearchHit } from "@/app/api/search/route";
import { startRouteProgress } from "@/components/layout/RouteProgress";
import { useCompareOptional } from "@/components/markets/CompareLive";
import { compareSearch, type CompareResponse } from "./compare-search";
import { compareHref } from "@/lib/compare";
import { cn } from "@/lib/utils";

/**
 * Karşılaştırma ekranına sembol EKLEME yolu.
 *
 * Hazır setler yalnızca liste boşken çiziliyordu; bir sembol seçildikten
 * sonra ekranda yalnızca ÇIKARMA vardı ve ekleme için tek yönlendirme bir
 * cümleydi: "bir hisse sayfasından Karşılaştır'a bas". Yani kullanıcı
 * sayfayı terk edip başka bir ekrana gidip geri gelmek zorundaydı. Dörtten
 * üçe düşen dördüncüyü geri koyamıyor, ikiden bire düşen tek sembolle
 * karşılaştırma ekranında sıkışıp kalıyordu.
 *
 * SEÇİM URL'DE YAŞIYOR, istemci durumunda değil: sonuç tıklanınca yeni
 * adrese gidiliyor ve sunucu geri kalanını yapıyor. Buradaki tek istemci
 * durumu arama kutusunun kendisi.
 */
export function CompareAdd({
  symbols,
  rangeParam,
  defaultOpen = false,
  wide = false,
  labels,
}: {
  symbols: string[];
  /** Boş ekranda kutu AÇIK başlar — orada eklemekten başka yapılacak yok. */
  defaultOpen?: boolean;
  /**
   * Kutu kabının TAMAMINI kaplar — boş ekranın kahraman bloğunda.
   *
   * Sabit `w-40 sm:w-48` giriş, şeritteki satır içi çip için doğru ölçü ama
   * ortalanmış bir kahraman bloğunun içinde minik bir kutu olarak duruyordu:
   * ekranın tek eylemi, ekranın en küçük öğesiydi.
   */
  wide?: boolean;
  /* Adres SUNUCUDAN GELEN FONKSİYONLA değil, veriyle kuruluyor: sunucu
     bileşeninden istemci bileşenine fonksiyon geçilemiyor. Seçili aralık
     varsayılan değilse korunuyor, değilse parametre hiç yazılmıyor. */
  rangeParam: string | null;
  labels: {
    add: string;
    placeholder: string;
    cancel: string;
    noResults: string;
    /** İstek uçarken — "sonuç yok" demeden önce. */
    searching: string;
    /** Arama ucu düştüğünde; "sembol yok" DEĞİL. */
    searchFailed: string;
  };
}) {
  const router = useRouter();
  /* ARALIK CANLI OKUNUYOR. `rangeParam` sunucudan gelen bir fotoğraf ve
     aralık artık istemcide değişiyor (`CompareLive`): 1Y'ye geçip sembol
     ekleyen okuyucu 6A'ya geri düşüyordu. Sağlayıcı yoksa (boş ekran) prop
     geçerli kalır. */
  const compare = useCompareOptional();
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  /* ARAMA DURUMU TÜRETİLİYOR, SAKLANMIYOR.
     "Sonuç yok" ile "henüz bakmadık" ayrı şeyler. `hits` boş başlıyor ve
     liste yalnızca uzunluğa bakıyordu: kutuya bir harf yazan okuyucu,
     200 ms'lik gecikme artı ağ turu boyunca "Bu sembol bulunamadı" cümlesini
     okuyordu — daha hiçbir yere sorulmamışken. İstek DÜŞTÜĞÜNDE de aynı
     cümle çıkıyordu (`!res.ok` sessizce dönüyordu), yani sağlayıcı hatası
     "böyle bir sembol yok" diye yazılıyordu. Aynı sınıf hata halka arz
     takviminde ve şirket haberlerinde de vardı; oradaki düzeltmenin emsali.

     Ayrı bir `durum` state'i denendi ve LİNT REDDETTİ: "aranıyor"u yazmanın
     tek yeri efekt gövdesiydi, o da `react-hooks/set-state-in-effect`e
     takılıyor. Kural yerinde — bu dosyanın kendi künyesi de "setState
     yalnızca zamanlayıcı/ağ callback'inde" diyor. Bilgi zaten elimizde:
     sonucu HANGİ TERİM için tuttuğumuzu saklarsak, "aranıyor" bunun
     yokluğundan çıkıyor. */
  const [sonuc, setSonuc] = useState<CompareResponse | null>(null);
  const listId = useId();
  const addRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const term = query.trim();

  const reset = useCallback(() => {
    setOpen(false);
    setQuery("");
    setSonuc(null);
  }, []);

  function cancel() {
    reset();
    window.requestAnimationFrame(() => addRef.current?.focus());
  }

  // Debounce'lu arama — setState yalnızca zamanlayıcı/ağ callback'inde.
  useEffect(() => {
    if (!open) return;
    if (!term) return;
    const controller = new AbortController();
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("search");
        const data = (await res.json()) as { hits?: SearchHit[] };
        if (!controller.signal.aborted) setSonuc({ term, hits: data.hits ?? [] });
      } catch {
        /* İPTAL HATA DEĞİL. Her tuş vuruşu bir öncekini iptal ediyor;
           onu "hata" saymak yazarken kutuyu kırmızıya boyardı. */
        if (!controller.signal.aborted) setSonuc({ term, hits: null });
      }
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(id);
    };
  }, [term, open]);

  const pick = useCallback(
    (symbol: string) => {
      reset();
      const next = [...symbols, symbol];
      /* GEZİNME ÇUBUĞU ELLE YAKILIYOR. `RouteProgress` yalnızca `<a>`
         tıklamalarını yakalıyor; buradaki `router.push` onun göremediği bir
         gezinme ve okuyucu sonucu seçtikten sonra hiçbir işaret almadan
         bekliyordu. Aralık denetimi de bu bayrağa bakıp kendini kapatıyor —
         sığ adres güncellemesi uçuştaki bu gezinmeyi iptal ediyor. */
      startRouteProgress();
      router.push(
        compare
          ? compareHref(next, compare.range, compare.currency)
          : `/karsilastir?semboller=${next.join(",")}${
              rangeParam ? `&aralik=${rangeParam}` : ""
            }`,
      );
    },
    [compare, rangeParam, reset, router, symbols],
  );

  if (!open) {
    return (
      <button
        ref={addRef}
        type="button"
        onClick={() => {
          setOpen(true);
          window.setTimeout(() => inputRef.current?.focus(), 20);
        }}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3.5 text-small font-semibold text-soft transition-colors hover:border-primary hover:bg-primary-tint hover:text-primary sm:min-h-9"
      >
        <Plus weight="bold" size={13} />
        {labels.add}
      </button>
    );
  }

  /* Sonucu hangi terim için tuttuğumuz belli; "aranıyor" onun yokluğu. */
  /* Zaten seçili olan sembol sonuçlarda GÖRÜNMEZ: tıklanınca aynı listeyi
     üreteceği için hiçbir şey olmuyormuş gibi görünürdü. */
  const { state, hits: shown } = compareSearch(term, sonuc, symbols);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
      return;
    }
    if (event.target === inputRef.current && event.key === "Enter") {
      event.preventDefault();
      /* Yalnızca listeden seçilen eklenir — yazılan metin sembol
         sayılmaz; olmayan bir sembol tabloya "—" olarak girerdi. */
      if (shown[0]) pick(shown[0].symbol);
      return;
    }
    if (!shown.length || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("li button"));
    const index = event.target instanceof HTMLButtonElement ? options.indexOf(event.target) : -1;
    if (index === -1 && event.target !== inputRef.current) return;
    event.preventDefault();
    const next = index + (event.key === "ArrowUp" ? -1 : 1);
    if (next < 0) inputRef.current?.focus();
    else options[next]?.focus();
  }

  return (
    <div className={cn("relative", wide && "w-full")} onKeyDown={navigate}>
      <div className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-3 focus-within:border-(--line-focus) focus-within:shadow-(--shadow-focus) sm:min-h-9">
        <MagnifyingGlass weight="duotone" size={14} className="shrink-0 text-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            if (event.target.value.trim() !== term) setSonuc(null);
            setQuery(event.target.value);
          }}
          aria-controls={term ? listId : undefined}
          placeholder={labels.placeholder}
          /* YER TUTUCU ERİŞİLEBİLİR AD DEĞİL. Kutunun görünen tek açıklaması
             `placeholder`dı ve o, yazmaya başlayınca KAYBOLUYOR; ekran
             okuyucu desteği de tutarsız. Sonuç, alanın adsız duyurulmasıydı
             ("düzenleme, boş"). Aynı yerde ⌘K paleti bunu doğru yapıyor
             (`SearchCommand` → `aria-label={placeholder}`); bu kutu ve
             favorilerdeki eşi atlanmış. Görünür etiket EKLENMİYOR: kutu bir
             büyüteç ikonuyla birlikte tek satırlık bir çip ve üstüne etiket
             koymak düzeni bozardı — ad erişilebilirlik ağacında duruyor. */
          aria-label={labels.placeholder}
          className={cn(
            /* KUTU HAPIN BOYUNU ALIR. Sabit `h-8` ile giriş 32 piksel kalıyordu
               ama hap mobilde 44 (`min-h-11`); aradaki 6'şar piksellik bant
               sarmalayıcıya düşüyor ve o bir `label` olmadığı için dokunuş
               kutuyu odaklamıyordu. `self-stretch` ile giriş hapın iç
               yüksekliğine uzuyor: dokunulabilir alan hapın kendisi. */
            /* Hapın 1 piksellik kenarı girişi 42'de bırakıyordu (canlı ölçüm,
               29 Kasım, 390): telefonda giriş kenarın üstüne 1'er piksel
               taşar, dokunma alanı 44. */
            "self-stretch bg-transparent text-sm text-strong outline-none placeholder:text-muted max-sm:-my-px max-sm:min-h-11",
            wide ? "w-full min-w-0 flex-1" : "w-40 sm:w-48",
          )}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={cancel}
          aria-label={labels.cancel}
          className="tap-44 -mr-1 flex size-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-strong"
        >
          <X size={13} />
        </button>
      </div>

      {query.trim() && (
        /* LİSTE MOBİLDE KIRPILMIYOR. `left-0 w-64` sabitti: düğme satırın
            sağ yarısındayken 256 piksellik liste sayfanın dışına taşıyor ve
            `html { overflow-x: clip }` yüzünden kaydırılamıyordu — sonuçlar
            görünmez oluyordu. Dar ekranda liste iki kenara yaslanıyor,
            geniş ekranda eski davranış.
            Zemin `--overlay-surface`: katman üstü için tanımlı ve iki temada
            da OPAK; `--surface-elevated` saydam ve altındaki grafik
            sonuçların içinden okunuyordu. */
        <ul
          id={listId}
          aria-busy={state === "loading"}
          className={cn(
            "absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[50dvh] overflow-y-auto overscroll-contain rounded-(--radius-md) border border-line bg-overlay-surface shadow-(--shadow-floating)",
            /* Geniş kutuda liste de kutu kadar: kahraman bloğunda 256
               piksellik bir liste, altında durduğu alanın yarısı kadardı. */
            !wide && "sm:left-0 sm:right-auto sm:w-64",
          )}
        >
          {shown.length === 0 ? (
            <li className="px-3 py-2.5 text-small text-muted">
              <span role="status">
                {state === "loading" ? labels.searching : state === "error" ? labels.searchFailed : labels.noResults}
              </span>
            </li>
          ) : (
            shown.map((hit) => (
              <li key={hit.symbol}>
                <button
                  type="button"
                  onClick={() => pick(hit.symbol)}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-primary-wash focus-visible:bg-primary-wash focus-visible:-outline-offset-2"
                >
                  {/* Rozet satırın yüksekliğini o belirliyor: `h-5` ile
                      satır 10+20+10 = 40 piksel kalıyordu. `h-6` onu 44'e
                      çıkarıyor ve aynı listeyi kuran kardeşiyle hizalıyor
                      (WatchlistBoard, `h-6 w-14`). Burada `.tap-44`
                      ÇALIŞMAZ: kapsayıcı liste kaydırma alanı taşıyor
                      (ortak yuvarlak köşe onu gerektiriyor) ve sözde öğeyle
                      yapılan genişletme kırpılır. */}
                  <span className="numeral flex h-6 min-w-12 shrink-0 items-center justify-center rounded bg-primary-tint px-1 text-tiny font-semibold text-primary-ink">
                    {hit.symbol}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-small text-body">
                    {hit.name}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
