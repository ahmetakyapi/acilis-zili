import type { Theme } from "@/lib/i18n/config";

/** İki ayrı denetim (ayarlar, hesap) aynı bekleyen seçimi paylaşır.
 * İlk görüntü kaydedilene dek DOM eski temadadır. Arada geri dönülürse
 * bu seçimi yok sayma, sıradaki eski geri çağrıyı geçersiz kıl. */
export function createThemeChange() {
  let pending: { theme: Theme } | null = null;
  return (current: Theme, next: Theme, update: () => void) => {
    if ((pending?.theme ?? current) === next) return null;
    const choice = { theme: next };
    pending = choice;
    return () => {
      if (pending !== choice) return;
      pending = null;
      update();
    };
  };
}
