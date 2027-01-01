"use client";

import { startTransition, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { Button, ButtonLink, Panel } from "@/components/ui/primitives";
import { reportClientError } from "@/lib/error-report";

/**
 * Yönetim ekranı çöktüğünde.
 *
 * `app/(app)/error.tsx` bu segmenti KAPSAMIYOR: `/admin` kendi kök
 * layout'unun altında, uygulama kabuğunun rota grubunda değil. Yani buradaki
 * bir hata doğrudan `global-error.tsx`e düşüyordu ve o ekran kabuksuz,
 * çıkışsız bir sayfa — yönetim ekranının yarısı çalışırken tamamını
 * kaybediyorduk.
 *
 * Burada olması gereken fark: yönetici, hatayı okumaya yetkili tek kişi.
 * Yine de mesaj gövdesi gösterilmiyor — `digest` yeterli ve sunucu hata
 * metinleri sorgu/dosya yolu taşıyabiliyor. Fark, çıkış yolunun yönetim
 * ekranına dönmesi: buradan ana siteye atmak yanlış olurdu.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  /* "Tekrar Dene" gerçekten yeniden çeker: Next'in `reset()`i yalnızca hata
     durumunu temizliyor, ağa çıkmıyor. Gerekçenin tamamı app/(app)/error.tsx
     başındaki notta. */
  const tekrarDene = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  useEffect(() => {
    console.error("Yönetim ekranı hatası:", error);
    /* Tarayıcıda doğan hata panelin hata listesine (lib/error-report.ts);
       sunucudakini instrumentation.ts zaten yazdı. */
    reportClientError(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 py-14 text-center sm:py-20">
      <span
        aria-hidden
        className="flex size-14 items-center justify-center rounded-xl bg-down-wash text-down"
      >
        <WarningCircle weight="duotone" size={30} />
      </span>

      <div className="flex flex-col gap-2.5">
        {/* `h1` — sayfa başlığını her bölüm kendisi basıyor (layout artık
            `h1` taşımıyor) ve hata ekranı o sayfanın YERİNE geliyor. */}
        <h1 className="text-title font-bold tracking-[var(--track-display)] text-strong">
          Panel Yüklenemedi
        </h1>
        <p className="text-base leading-relaxed text-body">
          Bu ekranın verisi çekilemedi. Çoğu zaman veritabanı bağlantısı geçici
          olarak düşmüştür; tekrar denemek genellikle yeter.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <Button type="button" onClick={tekrarDene}>
          <ArrowClockwise weight="bold" size={15} />
          Tekrar Dene
        </Button>
        {/* Elden yazılmış 40 piksellik düğme yerine primitif: yanındaki
            "Tekrar Dene" ile aynı yükseklik ve aynı dokunma hedefi. */}
        {/* Özetin kendisindeyken "Panele Dön" aynı sayfaya gidiyordu. */}
        {pathname !== "/admin" && (
          <ButtonLink href="/admin" variant="ghost">
            Özete Dön
          </ButtonLink>
        )}
      </div>

      {error.digest && (
        <Panel className="w-full px-4 py-3">
          <p className="text-tiny text-muted">
            Sunucu kaydında bu kimlikle duruyor:{" "}
            <code className="numeral rounded-xs bg-surface-elevated px-1.5 py-0.5 font-bold text-strong">
              {error.digest}
            </code>
          </p>
        </Panel>
      )}
    </div>
  );
}
