import { sql } from "drizzle-orm";
import { DEPOSITARY_NAME, FOREIGN_CAP_USD_SINCE, PROFILE_CAP_DAYS } from "./market-cap";
import { symbols } from "./schema";

/** Sıralama ve eşik sorguları da usdMarketCapInputs ile aynı USD yedeğini
 * kabul eder: saklı değer dolardır, yabancı satırda ancak çeviri geldikten
 * sonra yazıldıysa. PostgreSQL NaN'ı bütün sayılardan büyük sıralar, üst sınır
 * da gerekli. */
export const storedUsdCap = sql<number | null>`case when (
    (upper(trim(${symbols.country})) = 'US' and upper(trim(${symbols.currency})) = 'USD'
      and ${symbols.name} !~* ${DEPOSITARY_NAME})
    or (upper(trim(${symbols.country})) <> 'US' and trim(${symbols.country}) <> ''
      and trim(${symbols.currency}) <> '' and ${symbols.updatedAt} >= ${FOREIGN_CAP_USD_SINCE}::timestamptz)
  )
  and ${symbols.updatedAt} between now() - ${PROFILE_CAP_DAYS} * interval '1 day' and now()
  and ${symbols.marketCap} > 0 and ${symbols.marketCap} < 'Infinity'::float8
  then ${symbols.marketCap} else null end`;
