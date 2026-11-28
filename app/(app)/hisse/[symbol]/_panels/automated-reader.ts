import { headers } from "next/headers";
import { isBot } from "@/lib/analytics";

/**
 * Bu isteği bir bot mu açtı? Uçla AYNI ölçü (`isBot`, lib/analytics.ts).
 *
 * NEDEN (28 Kasım 2026, Görsel Tur 5): `/api/ai/hisse-notu` botu kullanıcı
 * ajanından tanıyıp 403 dönüyor (site-ici-claude.md: "not istemciden
 * istenir, botlara açılmaz"). Kart ise isteği HER okura atıyordu; JS
 * çalıştıran tarayıcılı botlar (Googlebot'un çizicisi, başsız Chrome,
 * Lighthouse) her açılışta 403 alıp konsola hata yazıyordu. Denetimin
 * "oturumsuz okurda 403" bulgusu buydu: oturumla ilgisi yok, uç oturumsuz
 * insan okura not veriyor (anonim pay, lib/claude-budget.ts); 403 yalnız
 * bota. Karar sunucuda veriliyor ki istek hiç atılmasın: kart botta notsuz
 * kalır ve haftanın Claude'suz okumasını basar (WeekMoveCard
 * `noteEnabled`). Sayfa zaten isteğe bağlı (kota başlığı okuyor), ek
 * dinamiklik yok.
 */
export async function automatedReader(): Promise<boolean> {
  const store = await headers();
  return isBot(store.get("user-agent") ?? "");
}
