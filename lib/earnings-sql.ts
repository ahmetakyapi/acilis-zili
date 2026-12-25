import { sql } from "drizzle-orm";
import { earningsCalendar } from "./schema";

/**
 * REVİZE EDİLMİŞ TARİHİN ESKİ SATIRINI ELER.
 *
 * Tablonun tekil anahtarı `(symbol, report_date)`. Sağlayıcı bir şirketin
 * beklenen rapor tarihini değiştirdiğinde (sık oluyor: "27 Ağustos" derken
 * "20 Ağustos"a çekiyor) upsert eski satırı GÜNCELLEMİYOR, yenisini
 * ekliyor — eskisi tabloda ölü olarak kalıyor. Ölçüldü: 566 sembol-çeyrek
 * çifti birden fazla tarihte duruyordu. Takvimde aynı şirket aynı çeyrek
 * için iki kez görünüyor, hatta sağlayıcının artık söylemediği bir tarihte
 * tek başına görünüyordu.
 *
 * Hangisi doğru: cron her koşuda sağlayıcının O AN söylediği satırları
 * yazıyor, yani `updated_at` en yeni olan güncel olan. Ölçüldü: 566 çiftin
 * 566'sında en yeni damga TEK, yani beraberlik yok.
 *
 * Çeyreği bilinmeyen satır elenmez — gruplanacak bir anahtarı yok.
 */
export const guncelBilanco = sql`(
  ${earningsCalendar.quarter} is null
  or ${earningsCalendar.year} is null
  or ${earningsCalendar.updatedAt} = (
    select max(u.updated_at) from earnings_calendar u
    where u.symbol = ${earningsCalendar.symbol}
      and u.quarter = ${earningsCalendar.quarter}
      and u.year = ${earningsCalendar.year}
  )
)`;
