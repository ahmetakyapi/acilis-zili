import { notInArray, sql } from "drizzle-orm";
import { DEPOSITARY_NAME, KNOWN_ADS_SYMBOLS, PROFILE_CAP_DAYS } from "./market-cap";
import { symbols } from "./schema";

/** Sıralama ve eşik sorguları da usdMarketCapInputs ile aynı USD yedeğini
 * kabul eder. Burada fiyat yok, dolayısıyla ADS karşılığı hesaplanamaz.
 * PostgreSQL NaN'ı bütün sayılardan büyük sıralar, üst sınır da gerekli. */
export const storedUsdCap = sql<number | null>`case when
  upper(trim(${symbols.currency})) = 'USD'
  and upper(trim(${symbols.country})) = 'US'
  and ${notInArray(symbols.symbol, KNOWN_ADS_SYMBOLS)}
  and ${symbols.name} !~* ${DEPOSITARY_NAME}
  and ${symbols.updatedAt} between now() - ${PROFILE_CAP_DAYS} * interval '1 day' and now()
  and ${symbols.marketCap} > 0 and ${symbols.marketCap} < 'Infinity'::float8
  then ${symbols.marketCap} else null end`;
