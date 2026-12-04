import { sql, type SQL } from "drizzle-orm";
import { users, watchlists } from "@/lib/schema";

/**
 * HESAP + İLK LİSTE TEK İFADEDE — kayıt eyleminin yazma deyimi (4 Aralık
 * 2026'da `app/actions/auth.ts`ten buraya alındı; gerekçe orada, `signUpAction`
 * → "HESAP VE İLK LİSTE TEK İFADEDE"). Ayrı modül, çünkü aynı deyimi sahibin
 * hesabını sunucuda açan betik de kullanıyor (`scripts/create-admin.mts`,
 * Database iş akışı → create-admin): ana veritabanı boş yerel Postgres'e
 * taşınınca sahip yeniden kayıt olmak yerine hesabını betikle açtırdı ve iki
 * yol aynı satırları (kullanıcı + varsayılan takip listesi) yazmalı.
 * Kayıtta başka yan kayıt YOK: pazar özeti üyeliğini cron yazar
 * (`enrollWeeklyDefault`), bildirim tercihleri ilk değişiklikte açılır.
 *
 * Girdiler zaten doğrulanmış ve normalize edilmiş olmalı (kullanıcı adı
 * `normalizeUsername`, e-posta küçük harf, parola bcrypt özeti — maliyet 12).
 * `role` yalnız betikten "admin" gelir; kayıt formu hep "user".
 */
export type NewAccount = {
  username: string;
  email: string;
  passwordHash: string;
  locale: "tr" | "en";
  role?: "user" | "admin";
};

/** Bcrypt maliyeti — kayıt, şifre değiştirme ve sıfırlamada aynı. */
export const PASSWORD_HASH_COST = 12;

export function firstListName(locale: "tr" | "en"): string {
  return locale === "tr" ? "Takip listem" : "My watchlist";
}

export function createAccountSql(account: NewAccount): SQL {
  return sql`
      with yeni_kullanici as (
        insert into ${users} (username, email, password_hash, locale, role)
        values (${account.username}, ${account.email}, ${account.passwordHash}, ${account.locale}, ${account.role ?? "user"})
        returning id
      ), ilk_liste as (
        insert into ${watchlists} (user_id, name, color, sort_order)
        select id, ${firstListName(account.locale)}, 'primary', 0 from yeni_kullanici
      )
      select id from yeni_kullanici
    `;
}
