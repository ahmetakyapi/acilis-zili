import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
/* Yalnızca TİP: derlemede siliniyor. drizzle-kit bu dosyayı `@/` takma
   adlarını çözmeden yüklüyor, yani buradan bir DEĞER içe aktarılamaz. */
import type { TechnicalCopy, TechnicalSnapshot } from "./technical";
import type { StoredMetrics } from "./scorecard";
import type { ProbabilitySnapshot } from "./probabilities";
import type { Condition as RiskCondition } from "./risk/rules";

/* ==========================================================================
   Kullanıcı ve takip listeleri
   ========================================================================== */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    locale: text("locale").notNull().default("tr"),
    theme: text("theme").notNull().default("dark"),
    /**
     * "user" | "admin" — yönetim ekranının tek kapısı.
     *
     * Yetki env değişkeninde DEĞİL veritabanında: bir kullanıcıyı yönetici
     * yapmak ya da yetkisini almak yeniden deploy gerektirmemeli, ve iki
     * ayrı yerde tutulan bir yetki listesi er geç birbirinden ayrı düşer.
     * Varsayılan "user"; yükseltme elle SQL ile yapılır (scripts/make-admin.mts).
     *
     * Rol JWT'ye de basılır (auth.ts) — her istekte kullanıcıyı yeniden
     * okumamak için. Yetki alındığında oturum token'ı yenilenene kadar
     * (updateAge: 1 gün) açık kalabilir; bu yüzden yazan uçlar rolü
     * TOKEN'DAN DEĞİL veritabanından doğrular (lib/admin.ts).
     */
    role: text("role").notNull().default("user"),
    /**
     * Son başarılı giriş anı.
     *
     * NEDEN: panel üye SAYISINI biliyordu ama kaçının hâlâ kullandığını
     * bilmiyordu — otuz kayıtlı hesabın yirmi beşi bir daha hiç girmediyse
     * "toplam üye" sayısı bir şey anlatmıyor. Ölçü hesabı olan, yani kimliği
     * zaten bilinen kişilere ait; anonim ziyaretçi ölçümüne dokunmuyor.
     *
     * Yalnızca GİRİŞTE yazılıyor, her istekte değil: her sayfa isteğinde bir
     * UPDATE atmak Neon'da istek başına fazladan bir tur demek ve "son
     * giriş" sorusunun cevabı zaten girişte belli.
     *
     * KVKK metnindeki üye verisi tablosuna da eklendi — kaydedilen her alan
     * orada sayılı olmak zorunda.
     */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_username_key").on(t.username),
    uniqueIndex("users_email_key").on(t.email),
  ],
);

/**
 * Profil ikonu — kullanıcının kendi seçtiği karo (26 Eylül).
 *
 * NEDEN `users` TABLOSUNDA BİR SÜTUN DEĞİL. Migration'lar dağıtımda
 * uygulanmıyor, elle uygulanıyor (deploy.yml `db:migrate` çalıştırmıyor).
 * `users`a sütun eklenseydi, migration canlıya inmeden push edilen kod
 * her `select().from(users)` sorgusunda o sütunu isteyecek ve GİRİŞİ
 * kıracaktı. Ayrı tablo bu bağı koparıyor: onu okuyan tek yer
 * (`lib/avatar-data.ts`) tablo yokken sessizce baş harflere düşüyor, yani
 * kod migration'dan önce de güvenle yayında durabiliyor.
 *
 * `icon` ve `color` ANAHTAR (`lib/avatars.ts`), çizim ya da hex değil;
 * hesap silinince satır da gidiyor. KVKK metnindeki üye verisi tablosunda
 * sayılı. İkisi de boş olabiliyor (0019): renk seçip baş harflerde kalmak
 * mümkün.
 */
export const userAvatars = pgTable("user_avatars", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** Boşsa karo baş harfleri basıyor — renk seçip ikon seçmemek mümkün. */
  icon: text("icon"),
  /** `lib/avatars.ts` → AVATAR_COLORS; boşsa ikonun varsayılan rengi. */
  color: text("color"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * HERKESE AÇIK PROFİL (15 Ekim) — /uye/[username] sayfasının ayarları.
 *
 * VARSAYILAN GİZLİ: satır yoksa ya da `is_public` false ise profil sayfası
 * 404 verir — "kullanıcı var ama gizli" ile "kullanıcı yok" dışarıdan
 * ayırt edilemez (kullanıcı adı sayım orakülü bilinçli kapalı, bkz.
 * app/actions/auth.ts → DUMMY_HASH; profil sayfası onu yeniden açmamalı).
 *
 * Bloklar ayrı bayrak: profil açıkken bile takip listeleri ve portföy
 * dağılımı tek tek açılır. KVKK'da görünürlük AÇIK RIZA satırı olarak
 * sayılı (content/legal.ts); kaydedilen her alan o tabloda.
 *
 * KENDİ TABLOSU, `users`a SÜTUN DEĞİL — migration'lar deploy'da
 * uygulanmıyor (user_avatars kuralı, yukarıda). Okuyan tek yol
 * (lib/profile-data.ts) tablo yokken sessizce `null` döner: profil
 * "gizli" varsayılana düşer, Ayarlar paneli "şu an kaydedilemiyor" der.
 * Hesap silinince CASCADE ile düşer (deleteAccountAction listesi).
 */
export const userProfiles = pgTable("user_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** Tek nefeslik tanıtım; sınır lib/profiles.ts → BIO_MAX. Boşsa null. */
  bio: text("bio"),
  isPublic: boolean("is_public").notNull().default(false),
  showWatchlists: boolean("show_watchlists").notNull().default(false),
  showPortfolio: boolean("show_portfolio").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const watchlists = pgTable(
  "watchlists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Token adı ("primary" | "brass" | "up" | ...), hex değil. */
    color: text("color").notNull().default("primary"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("watchlists_user_idx").on(t.userId, t.sortOrder)],
);

export const watchlistItems = pgTable(
  "watchlist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    watchlistId: uuid("watchlist_id")
      .notNull()
      .references(() => watchlists.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    note: text("note"),
    sortOrder: integer("sort_order").notNull().default(0),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("watchlist_items_unique").on(t.watchlistId, t.symbol),
    index("watchlist_items_symbol_idx").on(t.symbol),
  ],
);

/**
 * Portföy pozisyonları — `/portfoy`.
 *
 * NEDEN AYRI TABLO, `watchlist_items`a sütun DEĞİL: migration'lar deploy'da
 * uygulanmıyor ve canlıdaki kod migration'dan önce yayına inebiliyor. Var
 * olan bir tabloya eklenen sütun, migration inene kadar favoriler
 * sorgusunu kırardı (26 Eylül'deki `user_avatars` dersi). Kendi tablosu
 * olan özellik tablo yokken sessizce düşüyor (`lib/portfolio-data.ts`).
 *
 * Takip listesi "neye bakıyorum", portföy "neyim var": adet ve maliyet
 * olmadan TL kâr/zarar ve vergi hesabı kurulamıyor.
 *
 * `cost_usd` HİSSE BAŞI alış fiyatı (dolar), toplam değil: kullanıcı aracı
 * kurumun ekstresinde bu sayıyı görüyor. `numeric` — kesirli adet (0,125
 * hisse) ve kuruşun altındaki fiyatlar kayan noktada yuvarlanmasın; sürücü
 * dize döndürüyor, okuyan taraf sayıya çeviriyor.
 *
 * Hesap silinince CASCADE ile düşüyor (bkz. `deleteAccountAction`).
 */
export const portfolioPositions = pgTable(
  "portfolio_positions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    quantity: numeric("quantity", { precision: 20, scale: 8 }).notNull(),
    costUsd: numeric("cost_usd", { precision: 20, scale: 6 }).notNull(),
    /** Alış günü — TL maliyeti o günün TCMB döviz alış kuruyla kuruluyor. */
    boughtAt: date("bought_at").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("portfolio_positions_user_idx").on(t.userId, t.boughtAt),
    /* ADET POZİTİF (14 Kasım, 0046; sahibinin onayı). Eşzamanlı satış adedi
       eksiye düşürebiliyordu; kod tarafı `lib/portfolio-write.ts`te kapandı
       (parti hiç sıfıra inmez, tükenince silinir), bu kısıt son savunma.
       Migration `NOT VALID` ekler ve var olan satırlarda ihlal YOKSA
       doğrular: veri silmez, eski bir eksi satır migration'ı düşürmez. */
    check("portfolio_positions_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

/**
 * Portföy sıralaması — okuyucunun elle verdiği sıra (2 Ekim).
 *
 * KENDİ TABLOSU. Sıra `portfolio_positions`a bir sütun olarak eklenmedi:
 * migration'lar deploy'da uygulanmıyor ve o tabloya eklenen bir sütun,
 * migration inene kadar portföyün HER okumasını kırardı (CLAUDE.md,
 * "Bilinmesi gerekenler"). Bu tablo yokken okuma sessizce düşüyor ve liste
 * varsayılan sırayla (en büyük pozisyon üstte) çiziliyor.
 *
 * Kullanıcı başına tek satır, pozisyon kimlikleri sırayla. Satır yoksa
 * varsayılan; "En Büyük Üstte" satırı siliyor. Listede olmayan pozisyon
 * (sıra verildikten sonra eklenen) sona, kendi içinde büyükten küçüğe;
 * silinmiş pozisyonun kimliği okumada atlanıyor.
 */
/**
 * FİYAT ALARMLARI (8 Ekim) — "NVDA 250 doları geçerse haber ver".
 *
 * Favorilerde not vardı ama hedef yoktu: okuyucu beklediği fiyatı aklında
 * tutup her gün sayfayı açıp bakıyordu. Satır bir hedef ve yön (`above`:
 * hedefin üstüne çıkarsa, `below`: altına inerse); yön kurulurken o anki
 * fiyattan türetiliyor ve `ref_price` olarak saklanıyor ki ekran "kurduğundan
 * beri ne kadar yol aldı" diyebilsin.
 *
 * TETİK GÖRÜLDÜĞÜ AN, GERÇEKLEŞTİĞİ AN DEĞİL. Elimizde gün içi bir izleyici
 * yok (cron günde bir); alarm, okuyucunun sitede güncel bir kotasyon
 * gördüğü sayfada değerlendiriliyor ve `triggered_at` o kontrolün anı.
 * Arayüz bunu böyle yazıyor ("… Kontrolde Görüldü"), "şu saatte geçti"
 * demiyor — veri dürüstlüğü kuralı 1. Bayat kotasyon (`stale`) alarmı
 * tetiklemiyor: önbellekteki dünkü fiyat bugünün hedefini geçmiş saymaz.
 *
 * KENDİ TABLOSU, `users`a SÜTUN DEĞİL — migration deploy'da uygulanmıyor
 * (CLAUDE.md). Tablo yokken okuyan boş liste döner, yazan "kurulamadı" der
 * (lib/price-alerts.ts).
 */
export const priceAlerts = pgTable(
  "price_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    /** "above" | "below" */
    direction: text("direction").notNull(),
    target: numeric("target", { precision: 20, scale: 6 }).notNull(),
    /** Kurulduğu andaki fiyat; yoksa (sağlayıcı düşük) boş. */
    refPrice: numeric("ref_price", { precision: 20, scale: 6 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Hedefin geçildiğinin GÖRÜLDÜĞÜ kontrol; boşsa bekliyor. */
    triggeredAt: timestamp("triggered_at", { withTimezone: true }),
    triggeredPrice: numeric("triggered_price", { precision: 20, scale: 6 }),
  },
  (t) => [
    index("price_alerts_user_idx").on(t.userId, t.createdAt),
    index("price_alerts_user_symbol_idx").on(t.userId, t.symbol),
  ],
);

/**
 * YÜZDE ALARMLARI (15 Ekim) — "NVDA günde %5'ten çok düşerse haber ver".
 *
 * Fiyat alarmı SEVİYE bekliyor; buradaki satır GÜNLÜK HAREKET bekliyor:
 * eşik yüzde ve yön (`down`: gün içi değişim −eşiğin altına inerse,
 * `up`: +eşiğin üstüne çıkarsa). Tek seferlik — tetiklenince durur,
 * okuyucu yeniden kurar (fiyat alarmının kalıbı; gün-kapsamlı tekrar
 * bilinçli yok: her sabah kendiliğinden kurulan alarm bildirim gürültüsüne
 * döner).
 *
 * Değerlendirme YALNIZCA sunucu taramasında (5 dakikalık cron): fiyat
 * alarmının sayfa-içi değerlendirmesi push yokken yazılmıştı; yüzde alarmı
 * push varken doğdu, ikinci bir değerlendirme yolu açmanın karşılığı yok.
 * Tetik anı yine "eşiğin geçildiğinin GÖRÜLDÜĞÜ kontrol"; bayat paket
 * tetiklemez ve changePct'i null olan sembol atlanır (null "sıfır" değil
 * "önceki kapanış bilinmiyor" demek — lib/providers notu).
 *
 * KENDİ TABLOSU, `price_alerts`e sütun DEĞİL: migration'lar deploy'da
 * uygulanmıyor ve `getUserAlerts` tam satır `select()` yapıyor — oraya
 * eklenen sütun, migration inene kadar alarmların HER okumasını kırardı.
 * Tablo yokken okuma `available: false`, tarama `skipped: no-table`.
 */
export const percentAlerts = pgTable(
  "percent_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    /** "up" | "down" — günlük değişimin yönü. */
    direction: text("direction").notNull(),
    /** Eşik, yüzde puanı (5 = %5). Sınırlar app/actions/alerts.ts'te. */
    thresholdPct: numeric("threshold_pct", { precision: 6, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Eşiğin geçildiğinin GÖRÜLDÜĞÜ kontrol; boşsa bekliyor. */
    triggeredAt: timestamp("triggered_at", { withTimezone: true }),
    triggeredPct: numeric("triggered_pct", { precision: 8, scale: 4 }),
  },
  (t) => [index("percent_alerts_user_idx").on(t.userId, t.createdAt)],
);

/**
 * ALARM DURUMU (8 Kasım) — "devreye giriş" ve "bildirildi", alarm başına
 * bir satır. Denetimin 8. bulgusu: tetik ile bildirim tek durumdaydı
 * (`triggered_at`), bildirim düşünce alarm "tetiklendi" görünüyor ama okura
 * hiçbir şey ulaşmıyor ve tarama onu bir daha okumuyordu; yüzde alarmında
 * `created_at` hem kuruluş tarihi hem devreye giriş anıydı (yeniden kurma
 * onu seans sonuna ileri çekiyordu, liste sırası ve "{date}'den beri"
 * künyesi kayıyordu).
 *
 * KENDİ TABLOSU, alarm tablosuna sütun DEĞİL: migration'lar deploy'da
 * uygulanmıyor ve `getUserAlerts`/`getUserPercentAlerts` tam satır
 * `select()` yapıyor — eklenen sütun migration inene kadar alarmların HER
 * okumasını kırardı. Okuma/yazma tek modülde (lib/alert-state.ts): tablo
 * yokken eski davranış (devreye giriş = `created_at`, bildirim durumu
 * bilinmez, yeniden deneme yok).
 *
 * İKİ TABLO, çünkü iki alarm tablosu var ve tek FK iki tabloya bağlanamaz;
 * sütunlar bilerek aynı (tek yardımcı ikisini de okur). Fiyat alarmında
 * `armed_at` bugün yazılmıyor — yeniden kurma orada kuruluşu da yeniliyor
 * (refPrice, yön), ayrım gerekmiyor. Alarm silinince satır da gider.
 *
 * - `armed_at`: boşsa `created_at` geçerli (lib/alert-phase.ts).
 * - `notified_at`: en az bir kanal (gelen kutusu, push, posta) teslim etti.
 * - `notify_attempts`: bu tetik için bildirim denemesi; tarama 2'den
 *   azsa ve tetik 15 dk'dan yeniyse bir kez daha dener
 *   (lib/alert-state.ts → pickNotifyRetries).
 */
const alertStateColumns = {
  armedAt: timestamp("armed_at", { withTimezone: true }),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  notifyAttempts: integer("notify_attempts").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const priceAlertState = pgTable("price_alert_state", {
  alertId: uuid("alert_id")
    .primaryKey()
    .references(() => priceAlerts.id, { onDelete: "cascade" }),
  ...alertStateColumns,
});

export const percentAlertState = pgTable("percent_alert_state", {
  alertId: uuid("alert_id")
    .primaryKey()
    .references(() => percentAlerts.id, { onDelete: "cascade" }),
  ...alertStateColumns,
});

/**
 * BİLDİRİM TERCİHLERİ (15 Ekim) — hesap genelinde anahtarlar.
 *
 * İlk anahtar bilanço hatırlatması: "takip ettiklerimden birinin bilançosu
 * yarınsa akşamdan haber ver" (cron günde bir, app/api/cron/bilanco).
 * Cihaz başına değil HESAP başına: tercih içeriğe dair, cihaza değil;
 * gönderim zaten hesabın tüm abone cihazlarına gidiyor (sendToUser).
 *
 * KENDİ TABLOSU (user_avatars kuralı). Satır yokken tercih kapalı sayılır;
 * tablo yokken Ayarlar'daki anahtar basılmaz ve cron sessizce atlar.
 * KVKK tablosunda açık rıza satırı olarak sayılı.
 */
export const notificationPrefs = pgTable("notification_prefs", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  earningsReminder: boolean("earnings_reminder").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * BİLDİRİM MERKEZİ (15 Ekim) — uygulama içi gelen kutusu.
 *
 * Web Push cihaza bağlı ve izin ister; bildirimi açmamış okuyucu tetiklenen
 * alarmı, yarınki bilançoyu ya da yazısının onaylandığını hiç öğrenmiyordu.
 * Her olay buraya da bir satır düşer; başlıktaki zil okunmamış sayısını
 * gösterir, /bildirimler listesi açılınca okundu sayılır.
 *
 * Metin YAZILIRKEN hesabın diliyle kurulur (users.locale) — satır
 * şablon anahtarı değil, okunacak cümle; sözlük değişse de geçmiş
 * bildirimin anlamı kaymaz. Push metni ise cihazın dilinde (ayrı yol).
 *
 * KENDİ TABLOSU; tablo yokken yazma sessizce düşer, zil sayısı 0 döner.
 * Satırlar 90 gün sonra günlük cron'la silinir (cron/daily).
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** alert | percent | earnings | post_approved | post_rejected */
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    /** Dilsiz yerel yol ("/hisse/NVDA"); okurken dile göre öneklenir. */
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/**
 * PORTFÖY SATIŞLARI (9 Ekim) — gerçekleşen kâr/zarar.
 *
 * Satış kaydı yoktu: kısmi satışı kaydetmenin tek yolu pozisyonun adedini
 * elle düşürmekti ve satılan kısmın dolar/lira kârı, vergi hesaplayıcısının
 * ihtiyaç duyduğu geçmişle birlikte kayboluyordu.
 *
 * SATIR SATIŞ DEĞİL, TÜKETİLEN PARTİ. Satış sembol bazında İLK GİREN İLK
 * ÇIKAR ile en eski alış partilerinden düşülüyor (Türkiye'de menkul kıymet
 * kazancının yöntemi; vergi hesaplayıcısı da aynısını yapıyor) ve her
 * tüketilen parti kendi maliyeti ve alış günüyle ayrı satır. Böylece
 * gerçekleşen lira kârı alış gününün kuruyla kurulabiliyor ve satışı geri
 * almak partileri birebir iade ediyor. Bir satışın satırlarını `sale_id`
 * bağlıyor.
 *
 * KENDİ TABLOSU — migration deploy'da uygulanmıyor (CLAUDE.md); tablo yokken
 * okuma boş döner ve satış düğmesi basılmaz (lib/portfolio-sales.ts).
 */
export const portfolioSales = pgTable(
  "portfolio_sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Aynı satışın partilerini bağlar. */
    saleId: uuid("sale_id").notNull(),
    symbol: text("symbol").notNull(),
    quantity: numeric("quantity", { precision: 20, scale: 8 }).notNull(),
    /** Hisse başı satış fiyatı, dolar. */
    priceUsd: numeric("price_usd", { precision: 20, scale: 6 }).notNull(),
    soldAt: date("sold_at").notNull(),
    /** Tüketilen partinin hisse başı alış fiyatı ve günü. */
    costUsd: numeric("cost_usd", { precision: 20, scale: 6 }).notNull(),
    boughtAt: date("bought_at").notNull(),
    /** Partinin notu — satış geri alınırsa pozisyona geri yazılıyor. */
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("portfolio_sales_user_idx").on(t.userId, t.soldAt),
    index("portfolio_sales_sale_idx").on(t.saleId),
  ],
);

/**
 * ŞİFRE SIFIRLAMA BAĞLANTILARI (9 Ekim) — "Şifremi Unuttum".
 *
 * Şifre sıfırlama yoktu ve KVKK metni "şifreni unutursan e-posta adresin
 * hesabını geri getirmez" diyordu. E-posta (Resend, ücretsiz katman)
 * bağlanınca okuyucu adresine tek kullanımlık, 30 dakikalık bir bağlantı
 * istiyor.
 *
 * Satırda bağlantının KENDİSİ değil SHA-256 özeti duruyor: veritabanını
 * okuyan biri (yedek, sızıntı) açık bir bağlantıyla herhangi bir hesabın
 * şifresini değiştiremesin. Bağlantı yalnızca e-postada.
 *
 * KENDİ TABLOSU — migration deploy'da uygulanmıyor; tablo yokken istek
 * eylemi sessizce "gönderildi" deyip hiçbir şey yazmıyor, sayfa çökmüyor
 * (lib/password-reset.ts).
 */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("password_resets_token_idx").on(t.tokenHash),
    index("password_resets_user_idx").on(t.userId),
  ],
);

/**
 * E-POSTA TERCİHLERİ (16 Ekim) — alarm e-postası ve pazar özeti.
 *
 * 17 Ekim'den beri PAZAR ÖZETİ bütün üyelere VARSAYILAN AÇIK ve onaysız
 * (sahibinin kararı; lib/email-notify.ts → enrollWeeklyDefault — `weekly`
 * sütununun false varsayılanı yalnız eski satırlar için anlamlı). Alarm
 * postası varsayılan kapalı, açık rızayla açılır (KVKK metni). Adres
 * ÇİFT ONAYLI (alarm postası için): kayıtta adres doğrulanmıyor, yani başkasının adresiyle hesap
 * açan biri ona bülten yağdırabilirdi. Anahtar açılınca adrese onay
 * bağlantısı gider (`confirmTokenHash`, 48 saat); gönderim yalnızca
 * `confirmedEmail` hesabın BUGÜNKÜ adresine eşitken yapılır — adres
 * değişirse onay kendiliğinden düşer.
 *
 * `unsubToken` girişsiz çıkış bağlantısının anahtarı (postadaki "Abonelikten
 * Çık" ve `List-Unsubscribe`); tahmin edilemez, satır başına sabit.
 *
 * KENDİ TABLOSU — `notification_prefs`e sütun eklenseydi, migration canlıya
 * inmeden yayımlanan kod o tabloyu okuyan her sorguyu kırardı (CLAUDE.md).
 * Tablo yokken Ayarlar'daki e-posta paneli basılmaz, gönderici sessizce düşer.
 */
export const emailPrefs = pgTable(
  "email_prefs",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    alerts: boolean("alerts").notNull().default(false),
    weekly: boolean("weekly").notNull().default(false),
    confirmedEmail: text("confirmed_email"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmTokenHash: text("confirm_token_hash"),
    confirmExpiresAt: timestamp("confirm_expires_at", { withTimezone: true }),
    unsubToken: text("unsub_token").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("email_prefs_unsub_key").on(t.unsubToken),
    uniqueIndex("email_prefs_confirm_key").on(t.confirmTokenHash),
  ],
);

/**
 * GÖNDERİM KAYDI (16 Ekim) — bildirim postalarının defteri.
 *
 * İki işi var: (1) TEKRARSIZLIK — `dedupeKey` benzersiz ("weekly:2026-10-19:
 * <kullanıcı>", "alert:<alarm>:<tetik anı>"); cron yeniden koşunca aynı
 * posta ikinci kez gitmez, satır ÖNCE yazılır (sahiplenme), gönderim düşerse
 * silinir. (2) BÜTÇE — Resend'in ücretsiz katmanı günde 100 e-posta; bugünkü
 * satır sayısı `EMAIL_DAILY_BUDGET`ı aşınca bildirim postası durur, şifre
 * sıfırlamaya pay kalır (lib/email-notify.ts). 20 Ekim'den beri sıfırlama
 * postası da buraya yazılıyor ve kendi payına sayılıyor (`resetShare`).
 * Alıcı adresi YAZILMAZ.
 * 90 gün sonra günlük cron'la silinir.
 */
export const emailLog = pgTable(
  "email_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** confirm | alert | weekly | enroll (bütçe dışı işaret) | reset (20 Ekim: şifre sıfırlama, kendi payı) */
    kind: text("kind").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("email_log_dedupe_key").on(t.dedupeKey),
    index("email_log_sent_idx").on(t.sentAt),
    index("email_log_user_idx").on(t.userId, t.sentAt),
  ],
);

/**
 * BİLDİRİM ABONELİKLERİ (9 Ekim) — Web Push, cihaz başına bir satır.
 *
 * Fiyat alarmı yalnızca okuyucu siteyi açınca görünüyordu. Web Push ücretsiz
 * ve üçüncü taraf hesap istemiyor: tarayıcının kendi bildirim servisi
 * (Chrome'da FCM, Firefox'ta Mozilla, Safari'de Apple) şifreli yükü cihaza
 * taşıyor, içeriği okuyamıyor. Satır o servisin verdiği uç adres ve iki
 * şifreleme anahtarı; uç benzersiz (aynı tarayıcı ikinci kez abone olursa
 * satır yenileniyor). Servis 404/410 dönerse abonelik ölmüştür ve satır
 * siliniyor (lib/push.ts).
 *
 * KENDİ TABLOSU — migration deploy'da uygulanmıyor; tablo yokken ayarlardaki
 * bildirim paneli basılmıyor ve gönderici sessizce düşüyor.
 */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    /** Ayarlarda cihazı tanımak için kısa ad ("Chrome · macOS"). */
    device: text("device"),
    /** Bildirimin dili — aboneliği açan sayfanın dili ("tr" | "en"). */
    locale: text("locale").notNull().default("tr"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("push_subscriptions_endpoint_idx").on(t.endpoint),
    index("push_subscriptions_user_idx").on(t.userId),
  ],
);

/**
 * PUSH TÜR TERCİHLERİ (11 Kasım) — hangi bildirim türü cihazlara gitsin.
 *
 * Cihaz kaydı tek bir onaydı ve push'un ana türü (fiyat/yüzde alarmı) ona
 * bağlıydı; cuma portföy özeti gelince "alarmlar gelsin, özet gelmesin"
 * (ya da tersi) seçilebilmeli. Satır yalnız okur anahtarı DEĞİŞTİRİNCE
 * yazılır; satır yoksa varsayılan (lib/push-prefs-model.ts →
 * defaultPushPref: fiyat alarmı açık — eski davranış; haftalık özet
 * kapalı, site sahibinde açık). `kind` modeldeki listeden; okunurken
 * bilinmeyen tür yok sayılır.
 *
 * KENDİ TABLOSU (user_avatars kuralı): `notification_prefs`e sütun
 * eklenmedi — migration deploy'da uygulanmıyor, tablo yokken Ayarlar'daki
 * anahtarlar basılmaz, alarm push'u eskisi gibi gider, özet hiç gitmez.
 */
export const pushPreferences = pgTable(
  "push_preferences",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    enabled: boolean("enabled").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind] })],
);

/**
 * ZAMANLANMIŞ PUSH DEFTERİ (11 Kasım) — aynı özetin ikinci kez gitmemesi.
 *
 * Cuma özetinin ucu günde birkaç kez çağrılıyor (yaz/kış saati ve yarım
 * gün aynı satırlarla kapsansın diye, deploy/cron-install.sh). Gönderimden
 * ÖNCE `(user_id, key)` satırı açılır (anahtar `portfolio-week:<pazartesi>`);
 * açılamazsa o hafta o okura gitmiş demektir. Hiçbir cihaza ulaşamayan
 * gönderimin satırı geri silinir, sonraki koşu yeniden dener. Tablo yoksa
 * özet HİÇ gitmez (tekrarı engelleyemeyen gönderim okuru her koşuda
 * öttürürdü). 60 günden eski satırları özetin kendi koşusu siler.
 */
export const pushSends = pgTable(
  "push_sends",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

export const portfolioOrder = pgTable("portfolio_order", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  positionIds: jsonb("position_ids").$type<string[]>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * BÖLÜNME İŞARET DEFTERİ (24 Kasım, 0047) — partinin hangi güne kadarki
 * hisse bölünmelerini zaten yansıttığı. Kural ve gerekçe
 * lib/portfolio-splits.ts; yazan lib/portfolio-split-apply.ts (bölünme
 * uygulanınca) ve app/actions/portfolio.ts → `updatePosition` (okur partiyi
 * elle düzeltince: rakamları kurumun bugünkü hâli sayılır).
 *
 * KENDİ TABLOSU, `portfolio_positions`a sütun DEĞİL: migration deploy'da
 * uygulanmıyor, o tabloya eklenen sütun migration inene kadar portföyün
 * her okumasını kırardı (aynı gerekçe `portfolioOrder`). Tablo yokken
 * düzeltme işi hiçbir şey yazmadan döner.
 */
export const portfolioSplitMarks = pgTable("portfolio_split_marks", {
  positionId: uuid("position_id")
    .primaryKey()
    .references(() => portfolioPositions.id, { onDelete: "cascade" }),
  /** ET günü: bu güne kadar (dahil) ex günü olan bölünmeler partide yansımış. */
  through: date("through").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * KULLANICI YAZILARI (15 Ekim) — topluluk katmanı: /yazilarim (editör),
 * /topluluk (yayın akışı), /admin/moderasyon (kuyruk).
 *
 * `stories`dan AYRI tablo: Mercek sitenin kendi yazdığı, kaynak künyeli
 * editoryal içerik; burası okuyucunun imzasıyla yayımlanan içerik. İkisini
 * tek tabloda ayırt etmeye çalışmak (kolon bayrakları, yazar null'ları)
 * content-write'ın tek yazma yolunu da bulandırırdı. Görsel dil AYNI:
 * gövde Markdown + ::: blokları, çizim ArticleBody.
 *
 * YAYIN MODERASYONDAN GEÇER: durum makinesi draft → pending → published |
 * rejected. Yayımlanmış yazının düzenlenmesi yazıyı pending'e GERİ düşürür
 * — herkese açık içerik her an "onaylanmış son hâl"dir, onaysız fark
 * yayında duramaz. Red gerekçesi `review_note` ile yazara görünür.
 *
 * Sürüm fotoğrafı tablosu BİLEREK YOK (story_revisions'ın aksine): yazar
 * kendi metninin tek sahibi, rutin üzerine yazmıyor; "yanlış düzenlemeden
 * dönüş" ihtiyacı yok. Hesap silinince yazılar da CASCADE ile gider —
 * "sildim" demek silmek demektir (deleteAccountAction kuralı).
 *
 * Slug KÜRESEL benzersiz (adres /topluluk/[slug]) ve başlıktan bir kez
 * türetilir, sonradan değişmez — paylaşılmış adres kırılmaz.
 */
export const userPosts = pgTable(
  "user_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    locale: text("locale").notNull().default("tr"),
    title: text("title").notNull(),
    /** Tek cümlelik giriş — kartta ve sayfa başında (stories.dek kalıbı). */
    dek: text("dek").notNull(),
    bodyMd: text("body_md").notNull(),
    /** Yazıda geçen semboller — ilgili hisselere bağlanır (≤12). */
    symbols: jsonb("symbols").$type<string[]>(),
    /** draft | pending | published | rejected — lib/user-posts.ts. */
    status: text("status").notNull().default("draft"),
    /** Moderasyon notu — red gerekçesi, yazara görünür. */
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Kuyruğa son giriş anı — moderasyon sırası bunu okur. */
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    /** İlk onay anı — listede ve künyede görünen yayın tarihi. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("user_posts_slug_key").on(t.slug),
    index("user_posts_user_idx").on(t.userId, t.updatedAt),
    index("user_posts_status_idx").on(t.status, t.submittedAt),
    index("user_posts_published_idx").on(t.status, t.publishedAt),
  ],
);

/* ==========================================================================
   Sembol meta verisi ve fiyat önbelleği
   Sağlayıcı düşerse "son bilinen değer" buradan gösterilir.
   ========================================================================== */

export const symbols = pgTable("symbols", {
  symbol: text("symbol").primaryKey(),
  name: text("name").notNull(),
  exchange: text("exchange"),
  sector: text("sector"),
  industry: text("industry"),
  logoUrl: text("logo_url"),
  description: text("description"),
  country: text("country"),
  currency: text("currency").default("USD"),
  marketCap: doublePrecision("market_cap"),
  shareOutstanding: doublePrecision("share_outstanding"),
  ipoDate: date("ipo_date"),
  weburl: text("weburl"),
  /** Endeks/ETF proxy'leri (SPY, QQQ, DIA) ayrı işaretlenir. */
  isIndexProxy: boolean("is_index_proxy").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const quotesCache = pgTable("quotes_cache", {
  symbol: text("symbol").primaryKey(),
  price: doublePrecision("price"),
  change: doublePrecision("change"),
  changePct: doublePrecision("change_pct"),
  open: doublePrecision("open"),
  high: doublePrecision("high"),
  low: doublePrecision("low"),
  prevClose: doublePrecision("prev_close"),
  volume: doublePrecision("volume"),
  /** Sağlayıcının bildirdiği işlem anı. */
  tradedAt: timestamp("traded_at", { withTimezone: true }),
  source: text("source").notNull().default("alpaca"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Grafik barları — aralık başına tek satır, jsonb dizi. */
export const candlesCache = pgTable(
  "candles_cache",
  {
    symbol: text("symbol").notNull(),
    timeframe: text("timeframe").notNull(),
    bars: jsonb("bars").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.symbol, t.timeframe] })],
);

/* ==========================================================================
   Takvimler
   ========================================================================== */

export const earningsCalendar = pgTable(
  "earnings_calendar",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    reportDate: date("report_date").notNull(),
    /** bmo = açılış öncesi, amc = kapanış sonrası, dmh = seans içi */
    hour: text("hour"),
    epsEstimate: doublePrecision("eps_estimate"),
    epsActual: doublePrecision("eps_actual"),
    revenueEstimate: doublePrecision("revenue_estimate"),
    revenueActual: doublePrecision("revenue_actual"),
    quarter: integer("quarter"),
    year: integer("year"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("earnings_symbol_date_key").on(t.symbol, t.reportDate),
    index("earnings_date_idx").on(t.reportDate),
  ],
);

/**
 * Bilanço tarihinin ELLE DÜZELTMESİ — sağlayıcının boş ya da yanlış bıraktığı
 * tarih/pencere için rutinin yazdığı kayıt (`POST /api/takvim/bilanco`).
 *
 * NEDEN AYRI TABLO, `earnings_calendar`a satır değil: cron o tabloyu her
 * koşuda sağlayıcıdan üzerine yazıyor ve revize edilmiş tarihin "ölü"
 * satırını siliyor; elle girilen satır orada ilk koşuda ya ezilir ya
 * silinirdi. Burada sağlayıcının dokunmadığı bir katman var, okuma yolu
 * (`lib/earnings-overrides.ts`) ikisini birleştiriyor.
 *
 * Durum: `active` → sağlayıcının önüne geçiyor. `closed` → sağlayıcı aynı
 * tarihi ve pencereyi döndürdü, düzeltmeye gerek kalmadı (ya da tarih
 * geçti / yenisi yazıldı — `closedReason`). `conflict` → sağlayıcı FARKLI
 * bir tarih ya da pencere söylüyor; elle girilen yine öne geçiyor ama
 * bağlam ucu çelişkiyi açıkça yazıyor ki rutin kaynağı yeniden doğrulasın.
 */
export const earningsOverrides = pgTable(
  "earnings_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    reportDate: date("report_date").notNull(),
    /** bmo | amc — sağlayıcının `hour` alanıyla aynı sözlük. */
    timing: text("timing").notNull(),
    sourceUrl: text("source_url").notNull(),
    /** active | closed | conflict */
    status: text("status").notNull().default("active"),
    /** provider-match | replaced | past */
    closedReason: text("closed_reason"),
    /** Son uzlaştırmada sağlayıcının aynı rapor için söylediği. */
    providerDate: date("provider_date"),
    providerHour: text("provider_hour"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("earnings_overrides_symbol_date_key").on(t.symbol, t.reportDate),
    index("earnings_overrides_status_idx").on(t.status),
  ],
);

/**
 * Ekonomik takvim.
 * Tarih ve saat New York saatiyle (ET) tutulur — kaynaklar bu şekilde yayınlar.
 * UTC dönüşümü lib/market-hours.ts içinde yapılır.
 */
export const economicEvents = pgTable(
  "economic_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventDate: date("event_date").notNull(),
    /** "HH:mm" ET. Saati ilan edilmemiş olaylarda null. */
    eventTimeEt: text("event_time_et"),
    /** Aynı olayın tekrarlarını eşleştiren sabit anahtar: "cpi", "fomc-rate". */
    slug: text("slug").notNull(),
    titleTr: text("title_tr").notNull(),
    titleEn: text("title_en").notNull(),
    /** high | medium | low */
    importance: text("importance").notNull().default("medium"),
    actual: text("actual"),
    forecast: text("forecast"),
    previous: text("previous"),
    unit: text("unit"),
    /** Gerçekleşen değeri çekmek için FRED serisi. */
    fredSeriesId: text("fred_series_id"),
    source: text("source").notNull().default("seed"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("economic_events_slug_date_key").on(t.slug, t.eventDate),
    index("economic_events_date_idx").on(t.eventDate),
  ],
);

export const marketHolidays = pgTable("market_holidays", {
  /** NYSE/Nasdaq tatili, ET tarihi. */
  date: date("date").primaryKey(),
  nameTr: text("name_tr").notNull(),
  nameEn: text("name_en").notNull(),
  /** Yarım gün ise erken kapanış saati "HH:mm" ET, tam tatilse null. */
  earlyCloseEt: text("early_close_et"),
});

/* ==========================================================================
   Makro seriler, haberler, günlük özet
   ========================================================================== */

export const macroSeries = pgTable("macro_series", {
  /** FRED serisi: CPIAUCSL, UNRATE, FEDFUNDS ... */
  seriesId: text("series_id").primaryKey(),
  slug: text("slug").notNull(),
  titleTr: text("title_tr").notNull(),
  titleEn: text("title_en").notNull(),
  latestValue: doublePrecision("latest_value"),
  prevValue: doublePrecision("prev_value"),
  unit: text("unit"),
  /** Verinin ait olduğu dönem: "2026-06" */
  periodLabel: text("period_label"),
  /** Son 60 gözlem — sayfa grafiği bunu kullanır. */
  observations: jsonb("observations"),
  nextReleaseAt: date("next_release_at"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const news = pgTable(
  "news",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Sağlayıcı kimliği — mükerrer kaydı engeller. */
    providerId: text("provider_id").notNull(),
    headline: text("headline").notNull(),
    summary: text("summary"),
    /** Claude çevirisi — anahtar yoksa null kalır, orijinal gösterilir. */
    headlineTr: text("headline_tr"),
    summaryTr: text("summary_tr"),
    url: text("url").notNull(),
    imageUrl: text("image_url"),
    source: text("source"),
    category: text("category"),
    symbols: text("symbols").array(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("news_provider_id_key").on(t.providerId),
    index("news_published_idx").on(t.publishedAt),
    /* Haber detayı her açılışta "bu görsel kaç haberde geçiyor" diye
       sayıyor (isGenericNewsImage — kaynak logosunu elemek için) ve o sorgu
       indekssiz kalınca tüm tabloyu tarıyordu. Tablo 90 günlük pencerede
       binlerce satır taşıyor; sayfa açılışına eklenen tarama boşuna.
       Kısmi indeks: satırların çoğunda görsel yok, onları taşımaya gerek
       yok — sorgu da zaten yalnızca dolu bir adresle geliyor. */
    index("news_image_url_idx")
      .on(t.imageUrl)
      .where(sql`${t.imageUrl} is not null`),
  ],
);

export const dailyBriefs = pgTable(
  "daily_briefs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Günlükte o gün; haftalıkta haftanın PAZARTESİsi (dönemin çapası). */
    briefDate: date("brief_date").notNull(),
    locale: text("locale").notNull(),
    /** "daily" | "weekly" — aynı tarihe iki farklı dönem yazısı düşebilir. */
    period: text("period").notNull().default("daily"),
    headline: text("headline").notNull(),
    bodyMd: text("body_md").notNull(),
    /** "rules" | "claude" — özetin nasıl üretildiği ekranda belirtilir. */
    generatedBy: text("generated_by").notNull().default("rules"),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("daily_briefs_date_locale_period_key").on(
      t.briefDate,
      t.locale,
      t.period,
    ),
  ],
);

/**
 * Mercek yazıları — tek bir olayı uzun uzun anlatan yazılar.
 *
 * Haber tablosundan ayrı duruyor çünkü farklı bir şey: `news` sağlayıcıdan
 * gelen ham akış (başlık + iki cümle özet + kaynak linki), `stories` ise
 * kendi yazdığımız, kaynaklarını künyesinde sayan uzun metin. Ömürleri de
 * farklı: haber bir gün sonra ölür, dosya arşivde kalır.
 *
 * Rehber yazıları (ETF nedir, kaldıraç nedir...) bilinçli olarak burada
 * DEĞİL — onlar depoda `content/guide/` içinde yaşıyor. Gerekçe: rehber
 * içeriği durağan ve editoryal, kod incelemesinden geçmesi iyi; dosyalar
 * ise her akşam üretiliyor ve deploy beklemeden yazılabilmeli.
 */
export const stories = pgTable(
  "stories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    locale: text("locale").notNull().default("tr"),
    title: text("title").notNull(),
    /** Başlığın altındaki tek cümlelik giriş — kart ve sayfa başında. */
    dek: text("dek").notNull(),
    bodyMd: text("body_md").notNull(),
    /** Olayın yaşandığı gün (ET). Yayın tarihinden farklı olabilir. */
    eventDate: date("event_date").notNull(),
    /** Yazıda geçen semboller — ilgili hisselere bağlanır. */
    symbols: jsonb("symbols").$type<string[]>(),
    /* Kapak görseli alanı KASTEN YOK. Bir kez eklendi (0004) ve hemen geri
       alındı (0005): yazıların görsel dili metinden çizilen `:::` blokları —
       pay, akis, oncesi, bar, sayilar, zaman, grafik. Hepsi telifsiz, her
       temada tutarlı ve hiçbir yerde görsel barındırmayı gerektirmiyor.
       Haber fotoğrafı bunların hiçbirini sağlamıyordu. */
    /** [{ label, url }] — künyede kaynak listesi olarak basılır. */
    sources: jsonb("sources").$type<{ label: string; url?: string }[]>(),
    /** Okuma süresi dakika; yoksa gövdeden hesaplanır. */
    readMinutes: integer("read_minutes"),
    generatedBy: text("generated_by").notNull().default("claude"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("stories_slug_locale_key").on(t.slug, t.locale),
    index("stories_event_date_idx").on(t.eventDate),
  ],
);

/**
 * Mercek yazısının ÖNCEKİ hâlleri — üzerine yazılmadan önce alınan fotoğraf.
 *
 * NEDEN VAR: `stories` upsert'ü gövdeyi geçmişsiz eziyordu. Rutin aynı
 * slug'a ikinci kez yazdığında ya da panelden bir düzeltme yapıldığında eski
 * metin kayboluyor, yanlış bir düzenlemeden dönmenin hiçbir yolu kalmıyordu.
 * Panelden yazı düzenlemek açıldığı anda bu bir kayıp değil, bir risk oldu.
 *
 * FOTOĞRAF JSONB: satırın yazılmadan önceki hâli olduğu gibi saklanıyor.
 * Sütun sütun açmak, `stories` şeması her değiştiğinde bu tabloyu da
 * değiştirmek demekti; geri yükleme zaten fotoğrafı doğrulama şemasından
 * geçirip normal yazma yoluna veriyor, yani alanları burada tanımanın bir
 * faydası yok.
 *
 * SAYI SINIRLI: slug+dil başına son on sürüm tutuluyor, fazlası yazma
 * sırasında budanıyor. Sınırsız geçmiş, bir düzeltme aracının ödemesi
 * gereken bir bedel değil.
 */
export const storyRevisions = pgTable(
  "story_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    locale: text("locale").notNull(),
    /** Yazılmadan ÖNCEKİ satır — geri yükleme bunu okuyor. */
    snapshot: jsonb("snapshot").notNull(),
    /** Bu fotoğrafın üzerine kimin yazdığı: "claude" ya da "admin". */
    replacedBy: text("replaced_by").notNull(),
    replacedAt: timestamp("replaced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("story_revisions_key_idx").on(t.slug, t.locale, t.replacedAt)],
);

/**
 * Bilanço analizleri — açıklanmış bir çeyreğin okunmuş hâli.
 *
 * `earnings_calendar` ne zaman açıklanacağını söyler; bu tablo açıklandıktan
 * SONRA ne anlama geldiğini. İkisi ayrı duruyor çünkü ömürleri ve kaynakları
 * ayrı: takvim sağlayıcıdan gelir ve her gün senkronlanır, analiz bir kez
 * yazılır ve arşivde kalır. Takvim satırına bağlamak için yabancı anahtar da
 * yok — sağlayıcı satırı silip yeniden yazabiliyor; eşleşme sembol + tarih
 * üzerinden kuruluyor.
 *
 * Sayılar HAM tutulur (8.97e9), biçimlenmiş metin değil: aynı kayıt iki dilde
 * de gösteriliyor ve "8,97 Mr $" ile "$8.97B" arasındaki fark sunum katmanına
 * ait. Yalnızca kaynağı serbest metin olan alanlar (öne çıkan metrikler,
 * CEO alıntısı) dile göre yazılır.
 *
 * Mercek yazılarındaki gibi dil başına bir satır: aynı `symbol + period`
 * için `tr` ve `en` iki kayıt. Çeviri henüz yoksa sayfa orijinali not düşerek
 * gösterir, boş kalmaz.
 */
export const earningsAnalyses = pgTable(
  "earnings_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    /** URL parçası — küçük harf + tire: "4c-fy2026", "2c-2026". */
    period: text("period").notNull(),
    locale: text("locale").notNull().default("tr"),
    /** Ekranda görünen dönem adı: "4Ç FY2026" / "Q4 FY2026". */
    periodLabel: text("period_label").notNull(),
    company: text("company").notNull(),
    exchange: text("exchange"),
    sector: text("sector"),
    /** Bilançonun açıklandığı gün (ET). */
    reportDate: date("report_date").notNull(),
    /** bmo | amc | dmh — takvimdeki `hour` ile aynı sözlük. */
    timing: text("timing"),
    nextPeriodLabel: text("next_period_label"),
    /** "~Ekim 2026" gibi yaklaşık pencere; kesin tarih verilmez. */
    nextReportEstimate: text("next_report_estimate"),

    /** 0–100. Görüşün kendisi değil, gerekçesinin yoğunluğu. */
    score: integer("score").notNull(),
    /** buy | hold | sell — ekranda AL/TUT/SAT olarak yazılır. */
    verdict: text("verdict").notNull(),
    /** Kartlarda görünen tek cümlelik hikâye. */
    headline: text("headline").notNull(),

    price: doublePrecision("price"),
    /** Bilanço sonrası seans dışı tepki, yüzde. */
    reactionPct: doublePrecision("reaction_pct"),
    marketCap: doublePrecision("market_cap"),
    return1yPct: doublePrecision("return_1y_pct"),
    targetPrice: doublePrecision("target_price"),
    upsidePct: doublePrecision("upside_pct"),
    analystCount: integer("analyst_count"),

    revenue: doublePrecision("revenue"),
    revenueYoyPct: doublePrecision("revenue_yoy_pct"),
    /** Gelirin piyasa beklentisi, dolar (21 Aralık 2026). Analizin metniyle
     *  aynı konsensüs; takvim sağlayıcısınınki başka an ve tanım olabildiği
     *  için ondan alınmaz. Boşsa kart gelirde yıllık büyümeyi gösterir. */
    revenueEstimate: doublePrecision("revenue_estimate"),
    eps: doublePrecision("eps"),
    /** Açıklanan EPS'in piyasa beklentisinden sapması, yüzde. */
    epsSurprisePct: doublePrecision("eps_surprise_pct"),

    /* ----------------------------------------------------------------
       Değerleme girdileri

       ORAN DEĞİL GİRDİ yazılır. Alanlar `pe_ratio`/`pb_ratio` olarak da
       açılabilirdi ama olmadı: bir oranın payı fiyattır ve fiyat her gün
       değişiyor. Analiz yazıldığı gün doğru olan F/K, üç hafta sonra
       sayfanın en üstünde duran canlı fiyatla çelişiyor — aynı sayfada iki
       fiyat, hangisinin hangisi olduğu söylenmeden. Ölçtük: sağlayıcının
       hazır F/K'si tam bu yüzden SNDK'da %5,6 sapıyordu.

       Bölenler burada, oranı sunum katmanı sayfadaki fiyatla kuruyor. Böylece
       okuyucu çarpıp doğrulayabiliyor.

       İkisi de İSTEĞE BAĞLI; yazılmayan oran hiç gösterilmez.

       PD/DD'nin böleni (`book_value_per_share`) bir süre buradaydı ve
       migration 0012 ile geri alındı. Sektöre bağlı bir ölçüydü: bankada
       ve GYO'da fiyatın kurulduğu yer, yarı iletkende gürültü — ve "bu
       şirkette anlamlı mı" kararı her analizde yeniden verilmesi gereken
       bir yargı çağrısıydı.
       ---------------------------------------------------------------- */

    /** Son dört çeyreğin toplam hisse başı kârı — F/K'nin böleni. */
    epsTtm: doublePrecision("eps_ttm"),
    /**
     * PEG'in böleni — beklenen yıllık kâr büyümesi, yüzde (18.4).
     *
     * `growthBasis` OLMADAN KULLANILMAZ. PEG'in tek sorunu hangi büyümenin
     * bölündüğünün söylenmemesi: aynı gün aynı şirket için iki kaynak, biri
     * ileriye dönük öteki son on iki ay üzerinden, üç kat farklı PEG
     * veriyordu (MU: 0,04 ile 0,12). Sayı tek başına yazılırsa okuyucunun
     * doğrulama şansı kalmıyor.
     */
    growthPct: doublePrecision("growth_pct"),
    /** Büyümenin tanımı — "ileriye dönük 3 yıl", "son 12 ay". Ekranda yazılı. */
    growthBasis: text("growth_basis"),

    /** 3 paragraflık özet. */
    summary: jsonb("summary").$type<string[]>().notNull(),
    /** Detaylı değerlendirme — her biri kalın mini başlıkla açılan bölümler. */
    analysis: jsonb("analysis")
      .$type<{ title: string; body: string }[]>()
      .notNull(),
    strengths: jsonb("strengths").$type<string[]>(),
    risks: jsonb("risks").$type<string[]>(),
    /** "Katalizörler" değil: Beklenen Gelişmeler. Tarih taşır. */
    upcoming: jsonb("upcoming").$type<string[]>(),
    /** Altı metrik kartı — etiketi de değeri de serbest metin, çünkü hangi
        ölçünün öne çıkacağı şirkete göre değişiyor (bankada net faiz marjı,
        bellekte brüt marj). `note` değerin altındaki renkli bağlam satırı. */
    highlights: jsonb("highlights").$type<
      { label: string; value: string; note?: string | null; tone?: string | null }[]
    >(),
    /**
     * Çeyreklik gelir serisi — sayfadaki sütun grafiği.
     *
     * Sağlayıcıdan çekilmiyor, analizle birlikte yazılıyor: mali yıl
     * takvimi şirkete göre kayıyor ("4Ç FY2026" kimi şirkette Temmuz'da
     * biter) ve doğru çeyrek etiketini yalnızca bilançoyu okuyan bilir.
     * `projected` işaretli son öğe gelecek çeyrek öngörüsüdür ve kesikli
     * çizilir; `note` varsa sütunun üstünde onun metni yazılır ("10,3–10,8").
     */
    quarterlyRevenue: jsonb("quarterly_revenue").$type<
      {
        label: string;
        value: number;
        projected?: boolean | null;
        note?: string | null;
      }[]
    >(),
    /**
     * Grafiklerin altındaki üçlü mini künye şeridi.
     *
     * Karnede olan ama sayfada olmayan parça buydu: sütun grafiğinin altında
     * "Yıllık Gelir Büyümesi · Veri Merkezi Payı · Tüketici Segmenti",
     * öngörü kartının altında "Faaliyet Gideri · Hisse Sayısı · Yatırım
     * Harcaması". Grafiği tamamlayan bağlam; onsuz kart yarım duruyor.
     */
    revenueFooter: jsonb("revenue_footer").$type<
      { label: string; value: string; note?: string | null; tone?: string | null }[]
    >(),
    guidanceFooter: jsonb("guidance_footer").$type<
      { label: string; value: string; note?: string | null; tone?: string | null }[]
    >(),
    /**
     * Gelecek çeyrek şirket öngörüsü — aralık barları.
     *
     * Her satır bir ölçü: şirketin verdiği alt–üst bandı dolu bar, piyasa
     * beklentisi onun üstündeki nokta. "Konsensüs" kelimesi hiçbir yerde
     * geçmez; `note` satırı bandın beklentiye göre nerede durduğunu yazar.
     */
    guidance: jsonb("guidance").$type<
      {
        label: string;
        low: number;
        high: number;
        consensus?: number | null;
        unit?: string | null;
        note?: string | null;
        evaluation?: string | null;
        tone?: string | null;
      }[]
    >(),
    /** `topics`: CEO'nun çağrıda vurguladığı 2-3 konu, hap rozet olarak
        basılır. jsonb içinde olduğu için şema değişikliği gerektirmedi. */
    ceoQuote: jsonb("ceo_quote").$type<{
      quote: string;
      name: string;
      title: string;
      topics?: string[] | null;
    }>(),
    /* Alanların hepsinde `| null` var: giriş şeması `.nullish()` kabul
       ediyor (GET boş alanları `null` döndürüyor ve o gövde geri
       gönderilebilmeli), dolayısıyla jsonb içinde de null durabiliyor. */
    sources: jsonb("sources").$type<{ label: string; url?: string | null }[]>(),

    generatedBy: text("generated_by").notNull().default("claude"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("earnings_analyses_key").on(t.symbol, t.period, t.locale),
    index("earnings_analyses_report_idx").on(t.reportDate),
    index("earnings_analyses_symbol_idx").on(t.symbol),
  ],
);

/** Bir faaliyet segmentinin çeyrek geliri — ham dolar, yıllık değişim yüzde. */
export type AnalysisSegment = {
  name: string;
  revenue: number;
  yoyPct?: number | null;
  note?: string | null;
};

/**
 * Şirkete özgü bir ölçü (abone sayısı, teslimat, ARPU…).
 *
 * `unit` üç sözlükten biri ya da serbest bir sayma birimi: "USD" para
 * olarak, "%" yüzde olarak biçimlenir; başka her değer sayının arkasına
 * yazılan birimdir ("abone", "araç"). `source` bir SÖZLÜK, serbest metin
 * değil (bkz. `lib/earnings-extras.ts` → KPI_SOURCES).
 */
export type AnalysisKpi = {
  name: string;
  value: number;
  unit: string;
  yoyPct?: number | null;
  source: string;
};

/**
 * Bilanço analizinin İSTEĞE BAĞLI ekleri — "30 Saniyede" özeti, segment
 * gelirleri ve şirkete özgü ölçüler.
 *
 * AYRI TABLO, SÜTUN DEĞİL. `earnings_analyses`ta yeni alanları taşıyacak
 * esnek bir jsonb YOK: her jsonb sütunun tek bir anlamı var (özet
 * paragrafları, metrik kartları, CEO alıntısı…) ve oraya ilgisiz bir alan
 * gömmek, o sütunun tipini ve rutinin okuduğu gövdeyi bozmak demekti
 * (`ceo_quote.topics` bir istisnaydı: alıntının kendi parçası). Sütun
 * eklemek de olmaz: migration'lar deploy'dan SONRA elle uygulanıyor ve
 * `earnings_analyses`a eklenen bir sütun, migration inene kadar o tablonun
 * HER `select()`ini — detay sayfası, rutin ucu, panel — kırardı
 * (`user_avatars` kuralı, CLAUDE.md "Bilinmesi gerekenler").
 *
 * Anahtar analiz satırının kimliği: analiz dil başına bir satır ve
 * eklerin metni (segment adları, özet maddeleri) de dile göre. Upsert
 * (`onConflictDoUpdate`) satırın `id`sini korur, yani rutinin bir analizi
 * düzeltmesi ekleri koparmaz; analiz silinirse ekler de gider.
 *
 * Okuyan ve yazan her yol tablo yokken SESSİZCE düşer
 * (`lib/earnings-extras.ts`): sayfa eski hâliyle çizilir, rutin ucu ana
 * kaydı yazar ve yanıtında eklerin yazılamadığını söyler.
 */
export const earningsAnalysisExtras = pgTable("earnings_analysis_extras", {
  analysisId: uuid("analysis_id")
    .primaryKey()
    .references(() => earningsAnalyses.id, { onDelete: "cascade" }),
  /** Tam üç madde — sayfanın başındaki "30 Saniyede" özeti. */
  takeaways: jsonb("takeaways").$type<string[]>(),
  segments: jsonb("segments").$type<AnalysisSegment[]>(),
  /** Segment rakamlarının belgesi — KPI kaynaklarıyla aynı sözlük. */
  segmentsSource: text("segments_source"),
  kpis: jsonb("kpis").$type<AnalysisKpi[]>(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Teknik analizler — takip listesindeki hisselerin her işlem günü üç kez
 * yazılan görüşü (liste `lib/technical.ts` → TECHNICAL_SYMBOLS).
 *
 * Kaynak `lib/technical.ts` (liste, göstergeler) ve rutin
 * (docs/claude-rutinler.md § 5). Anahtar `symbol + session_date + slot`:
 * her işlem günü iki analiz, açılış öncesi ve seans içi. Aynı üçlü ikinci
 * kez gelirse ÜZERİNE yazılır — rutin bir analizi düzeltebilir.
 *
 * DİL BAŞINA SATIR DEĞİL, TEK SATIR. Mercek ve bilanço analizi dil başına
 * ayrı satır tutuyor; burada o düzen bir tutarsızlığa kapı açardı: görüş
 * ve seviyeler DİLDEN BAĞIMSIZ sayılar ve iki ayrı gönderim, İngilizcede
 * farklı bir stop ya da farklı bir görüş taşıyabilirdi. Sayılar satırda bir
 * kez, iki dilin metni `copy` içinde. İngilizce yoksa sayfa Türkçesini not
 * düşerek gösterir.
 *
 * `snapshot` göstergelerin YAZMA ANINDAKİ fotoğrafı; gerekçesi
 * `TechnicalSnapshot` yorumunda. Uç onu rutinden almıyor, kendisi
 * hesaplıyor — gövdede sayı göndermek sayıyı değiştirmek demek olurdu.
 */
export const technicalAnalyses = pgTable(
  "technical_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    /** Analizin ait olduğu işlem günü (ET). */
    sessionDate: date("session_date").notNull(),
    /** premarket | midsession — açılış öncesi ya da seans içi. */
    slot: text("slot").notNull(),
    /** buy | hold | sell — ekranda AL/TUT/SAT; bilanço görüşüyle aynı sözlük. */
    stance: text("stance").notNull(),
    /** Alım bölgesi. İkisi birlikte gelir; tek seviye verilirse ikisi aynı. */
    entryLow: doublePrecision("entry_low"),
    entryHigh: doublePrecision("entry_high"),
    /** Bunun altında kapanış senaryoyu bozar. */
    stop: doublePrecision("stop"),
    /** Kâr alma / satış seviyeleri — fiyatın ÜSTÜNDE, yakından uzağa. */
    targets: jsonb("targets").$type<number[]>().notNull(),
    supports: jsonb("supports").$type<number[]>().notNull(),
    resistances: jsonb("resistances").$type<number[]>().notNull(),
    copy: jsonb("copy")
      .$type<{ tr: TechnicalCopy; en?: TechnicalCopy | null }>()
      .notNull(),
    snapshot: jsonb("snapshot").$type<TechnicalSnapshot>().notNull(),
    generatedBy: text("generated_by").notNull().default("claude"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("technical_analyses_key").on(t.symbol, t.sessionDate, t.slot),
    index("technical_analyses_session_idx").on(t.sessionDate),
  ],
);


/* ==========================================================================
   Ölçüm — birinci taraf, çerezsiz sayfa görüntülemeleri
   ========================================================================== */

/**
 * Sayfa görüntülemeleri.
 *
 * NEDEN KENDİ TABLOMUZ: Vercel Web Analytics sayfa sayılarını veriyor ama bu
 * ürünün asıl soruları onun kırılımıyla cevaplanmıyor — "hangi hisse sayfası
 * okunuyor", "hangi analiz okundu", "İngilizce tarafa kim geliyor". Yol
 * şablonunu ve dili kendimiz yazdığımız için bu sorular tek SQL sorgusu.
 *
 * NE TUTULMUYOR — liste kısa olsun diye değil, tutulmadığı için:
 *   · IP adresi. Hiçbir sütunda yok, ham hâliyle bir yere yazılmıyor.
 *   · User-Agent metni. Yalnızca "mobil / tablet / masaüstü" üçlüsüne indirgenir.
 *   · Tam yönlendiren adres. Yalnızca alan adı; sorgu dizesi ve yol atılır
 *     (arama terimleri ve özel bağlantılar oraya sızıyor).
 *   · Kullanıcı kimliği. `signedIn` yalnızca evet/hayır — kim olduğu değil.
 *
 * `visitorHash` GÜNLÜK DÖNER: girdisi (IP + tarayıcı künyesi + O GÜNÜN
 * tarihi + sunucu sırrı) ve sonuç 16 karaktere kırpılır. Aynı ziyaretçi gün
 * içinde aynı özeti üretir — tekil ziyaretçi bu yüzden sayılabiliyor — ama
 * ertesi gün başka bir özet üretir ve iki gün birbirine bağlanamaz. Geri
 * döndürülemez; sır olmadan üretilemez.
 *
 * SAKLAMA SÜRESİ 180 GÜN. Günlük cron daha eskisini siler; tablo sonsuza
 * kadar büyümez ve panelin ihtiyacı olan pencere zaten altı ay.
 */
export const pageViews = pgTable(
  "page_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Ziyaret edilen yol, sorgu dizesi atılmış: "/hisse/AAPL". */
    path: text("path").notNull(),
    /** Rota şablonu: "/hisse/[symbol]". Toplamlar bunun üzerinden alınır. */
    route: text("route").notNull(),
    locale: text("locale").notNull(),
    /** Yalnızca alan adı — "google.com". Site içi gezinmede null. */
    referrerHost: text("referrer_host"),
    /** "mobile" | "tablet" | "desktop" */
    device: text("device").notNull(),
    /** Giriş yapmış bir okuyucu mu — kim olduğu değil. */
    signedIn: boolean("signed_in").notNull().default(false),
    /** Günlük dönen tuzlu özet; gerekçesi tablo yorumunda. */
    visitorHash: text("visitor_hash").notNull(),
    /** ET takvim günü — panelin bütün toplamları bu sütuna göre. */
    viewedOn: date("viewed_on").notNull(),
    viewedAt: timestamp("viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("page_views_day_idx").on(t.viewedOn),
    index("page_views_route_idx").on(t.viewedOn, t.route),
    index("page_views_path_idx").on(t.viewedOn, t.path),
    index("page_views_visitor_idx").on(t.viewedOn, t.visitorHash),
    /* Bölümler listesi (gün × rota × tekil ziyaretçi) yalnız dizinden
       okunsun (28 Kasım, 0048): bot dalgasıyla tablo günde ~44.000 satır
       büyüyor; yönetim paneli ham satırları tarıyordu (lib/admin-data.ts). */
    index("page_views_day_route_visitor_idx").on(t.viewedOn, t.route, t.visitorHash),
  ],
);

/**
 * Sembol başına temel ölçüler — hisse skor kartının sektör karşılaştırması
 * için (28 Eylül).
 *
 * NEDEN TABLO. Bir şirketi sektörüne göre konumlamak sektördeki HER
 * şirketin ölçüsünü istiyor: Bilgi Teknolojileri'nde ~70 şirket, yani sayfa
 * başına 70 Finnhub isteği — dakikada 60 sınırını tek sayfa aşardı. Ölçüler
 * burada birikiyor: günlük cron en eski güncellenenden başlayarak küçük bir
 * paket tazeliyor (`lib/symbol-metrics.ts`), bir hisse sayfası açıldığında
 * da o hissenin satırı zaten çekilmiş metrikten yazılıyor (ek istek yok).
 *
 * `sector` GICS ana sektörü (endeks tohumu), `metrics` seçilmiş alanlar —
 * seçim ve gerekçesi lib/scorecard.ts → `StoredMetrics`. Yabancı anahtar
 * yok: sembol `symbols`ta olmasa da ölçüsü tutulabilir ve silinecek bir
 * ebeveyn yok. Okuyan ve yazan her yer tablo yokken sessizce düşüyor —
 * migration'lar elle uygulanıyor (`user_avatars` ile aynı desen).
 */
export const symbolMetrics = pgTable(
  "symbol_metrics",
  {
    symbol: text("symbol").primaryKey(),
    sector: text("sector"),
    /** Raporlama para birimi — hisse başı tutarlar yalnızca USD'de kullanılır. */
    currency: text("currency"),
    metrics: jsonb("metrics").$type<StoredMetrics>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("symbol_metrics_sector_idx").on(t.sector),
    index("symbol_metrics_updated_idx").on(t.updatedAt),
  ],
);

/* ==========================================================================
   Ünlü yatırımcılar — SEC 13F bildirimleri ve Kongre işlem bildirimleri
   ========================================================================== */

/**
 * Bir 13F dosyası — SEC'e verilen tek bir bildirim (28 Eylül).
 *
 * DOSYA, DÖNEM DEĞİL. Aynı dönem için birden çok dosya olabiliyor: asıl
 * bildirim (13F-HR), onu baştan yazan düzeltme (13F-HR/A, RESTATEMENT) ve
 * gizli tutulup süresi dolunca eklenen pozisyonlar (13F-HR/A, NEW
 * HOLDINGS — Berkshire'ın 2025 1. çeyreği böyle tamamlandı). Dönemin
 * portföyü okuma anında bu dosyalardan kuruluyor (lib/investor-view.ts →
 * `periodHoldings`); tablo SEC'in söylediğini olduğu gibi tutuyor.
 *
 * `investor` bir slug (lib/investors.ts), yabancı anahtar değil: yatırımcı
 * listesi kodda duruyor, veritabanında değil. Bir yatırımcının İKİ CIK'i
 * olabiliyor (Ackman, 2026 2. çeyrekten itibaren yeni şirket); `cik`
 * hangisinin dosyası olduğunu söylüyor.
 *
 * `value_scaled`: bu dosya değerleri BİN DOLAR yazmış ve okurken 1000 ile
 * çarpıldı. Kural 2023'ten beri dolar ama Baupost ve Duquesne hâlâ bin
 * yazıyor; algılama dosya bazında (lib/providers/sec-13f.ts →
 * `detectValueScale`). Tablodaki `value` her zaman DOLAR.
 *
 * Migration elle uygulanıyor; tablo yokken okuyan kod sessizce boş dönüyor
 * (`user_avatars` ile aynı desen).
 */
export const investorFilings = pgTable(
  "investor_filings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    investor: text("investor").notNull(),
    cik: integer("cik").notNull(),
    accession: text("accession").notNull(),
    /** "13F-HR" | "13F-HR/A" */
    form: text("form").notNull(),
    /** Düzeltmenin türü: "restatement" | "new-holdings"; asıl bildirimde null. */
    amendment: text("amendment"),
    /** Bildirimin anlattığı çeyrek sonu. */
    period: date("period").notNull(),
    filedAt: date("filed_at").notNull(),
    /** Dolar, ölçek düzeltmesinden sonra. Opsiyonların dayanak değeri dahil. */
    valueTotal: doublePrecision("value_total").notNull(),
    entryCount: integer("entry_count").notNull(),
    valueScaled: boolean("value_scaled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("investor_filings_accession_unique").on(t.accession),
    index("investor_filings_investor_period_idx").on(t.investor, t.period),
  ],
);

/**
 * 13F dosyasının satırları, CUSIP + pozisyon türüne göre toplanmış.
 *
 * Aynı CUSIP birden çok satırda gelebiliyor (fonun alt yöneticileri ayrı
 * satır yazıyor); ekranda tek pozisyon olmalı, o yüzden yazarken
 * toplanıyor. `position` "long" | "call" | "put" — opsiyon satırındaki
 * değer PRİM değil DAYANAK hissenin değeri, ekranda ayrı duruyor.
 * `amount_type` "SH" (hisse) ya da "PRN" (tahvil anaparası).
 *
 * Dosya silinirse satırları da gider (ON DELETE CASCADE).
 */
export const investorHoldings = pgTable(
  "investor_holdings",
  {
    filingId: uuid("filing_id")
      .notNull()
      .references(() => investorFilings.id, { onDelete: "cascade" }),
    cusip: text("cusip").notNull(),
    position: text("position").notNull(),
    issuer: text("issuer").notNull(),
    titleOfClass: text("title_of_class"),
    amount: doublePrecision("amount").notNull(),
    amountType: text("amount_type").notNull(),
    /** Dolar. */
    value: doublePrecision("value").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.filingId, t.cusip, t.position] }),
    index("investor_holdings_cusip_idx").on(t.cusip),
  ],
);

/**
 * CUSIP → borsa sembolü, OpenFIGI'den (28 Eylül).
 *
 * SEC sembol vermiyor; 13F satırında yalnızca CUSIP ve şirket adı var.
 * Eşleme kalıcı: bir CUSIP bir kez sorulur. Çözülemeyen CUSIP (tahvil,
 * yurt dışı hisse, kapanmış şirket) `ticker` null ile yazılıyor ve
 * `tried_at` yeniden denemenin takvimini tutuyor — ekranda ad görünür,
 * UYDURMA sembol basılmaz.
 */
export const cusipTickers = pgTable("cusip_tickers", {
  cusip: text("cusip").primaryKey(),
  ticker: text("ticker"),
  figi: text("figi"),
  name: text("name"),
  securityType: text("security_type"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  triedAt: timestamp("tried_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * İşlenmiş Kongre bildirimleri (PTR) — PDF'i bir kez okumak için.
 *
 * İşlem satırı olmayan bir bildirim de (taranmış kâğıt, metin katmanı yok)
 * burada `trade_count = 0` ile durur; yoksa her gün yeniden indirilirdi.
 */
export const congressFilings = pgTable("congress_filings", {
  docId: text("doc_id").primaryKey(),
  member: text("member").notNull(),
  filedAt: date("filed_at").notNull(),
  tradeCount: integer("trade_count").notNull(),
  parsedAt: timestamp("parsed_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Kongre üyesinin (ve eşinin) bildirdiği tekil işlemler.
 *
 * TUTAR ARALIK: bildirim tek bir sayı değil bir aralık veriyor ("$1,000,001
 * - $5,000,000"); iki uç ayrı sütunda, ekranda da aralık olarak yazılıyor.
 * Tek sayı uydurulmuyor. `owner` SP (eş), JT (ortak), DC (bakmakla yükümlü
 * çocuk) ya da null (üyenin kendisi). İşlem tarihi ile bildirim tarihi
 * ayrı: yasa 45 güne kadar gecikmeye izin veriyor.
 *
 * `row_no` bildirimin içindeki sıra; (doc_id, row_no) tekil, yani aynı
 * PDF'i yeniden okumak satır çoğaltmıyor. Bildirim silinirse işlemleri de
 * gider (ON DELETE CASCADE).
 */
export const congressTrades = pgTable(
  "congress_trades",
  {
    docId: text("doc_id")
      .notNull()
      .references(() => congressFilings.docId, { onDelete: "cascade" }),
    rowNo: integer("row_no").notNull(),
    member: text("member").notNull(),
    ticker: text("ticker"),
    asset: text("asset").notNull(),
    /** ST hisse, OP opsiyon, AB, OT… — bildirimin kendi kodu. */
    assetType: text("asset_type"),
    /** "P" alış, "S" satış, "S (partial)" kısmi satış, "E" değişim. */
    txType: text("tx_type").notNull(),
    txDate: date("tx_date").notNull(),
    notifiedDate: date("notified_date"),
    amountLow: doublePrecision("amount_low"),
    amountHigh: doublePrecision("amount_high"),
    owner: text("owner"),
    description: text("description"),
  },
  (t) => [
    primaryKey({ columns: [t.docId, t.rowNo] }),
    index("congress_trades_member_date_idx").on(t.member, t.txDate),
    index("congress_trades_ticker_idx").on(t.ticker),
  ],
);

/**
 * ARK ETF'lerinin günlük pozisyon dosyaları (28 Eylül).
 *
 * Cathie Wood'un 13F'i çeyreklik ve 45 gün gecikmeli; ARK ise altı ETF'sinin
 * elindeki hisseleri HER GÜN yayımlıyor. İki ardışık günün farkı ARK'ın bir
 * önceki işlem günündeki alım ve satımları (hesap `lib/ark-view.ts`, pay
 * yaratma/iade etkisi orada ayıklanıyor). Satırlar dosyadaki gibi; fark
 * okuma anında hesaplanıyor.
 *
 * `as_of` dosyanın kendi tarihi. Son `ARK_KEEP_DAYS` gün tutuluyor, eskisi
 * günlük cron'da siliniyor. Ayrı tablo, yabancı anahtar yok: migration
 * elle uygulanıyor, tablo yokken okuyan kod sessizce boş dönüyor.
 */
export const arkHoldings = pgTable(
  "ark_holdings",
  {
    asOf: date("as_of").notNull(),
    fund: text("fund").notNull(),
    cusip: text("cusip").notNull(),
    ticker: text("ticker"),
    company: text("company").notNull(),
    shares: doublePrecision("shares").notNull(),
    /** Dolar. */
    marketValue: doublePrecision("market_value").notNull(),
    /** Yüzde (9,12 → 9.12). */
    weight: doublePrecision("weight").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.asOf, t.fund, t.cusip] }),
    index("ark_holdings_ticker_idx").on(t.ticker),
  ],
);

/**
 * GİB'den otomatik okunan gelir vergisi tarifeleri (28 Eylül).
 *
 * Günlük cron GİB portalının tarife listesine bakıyor; yeni bir yıl
 * belirince PDF'i okuyup SAĞLAMASINI yapıyor (lib/providers/gib-tariff.ts)
 * ve buraya yazıyor. Sağlamadan geçmeyen tarife yazılmıyor. Koddaki elle
 * doğrulanmış yıllar (lib/tax.ts → TAX_YEARS) her zaman önce gelir; bu tablo
 * yalnızca kodda olmayan yılları doldurur. Tablo yokken okuyan kod sessizce
 * yalnızca koddaki yıllarla çalışır.
 */
export const taxTariffs = pgTable("tax_tariffs", {
  year: integer("year").primaryKey(),
  /** [{ upTo: number | null, ratePct: number }] — ücret dışı tarife. */
  brackets: jsonb("brackets").notNull(),
  sourceUrl: text("source_url").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ==========================================================================
   Uygulama hataları — kendi barındırdığımız hata günlüğü
   ========================================================================== */

/**
 * Sunucu ve istemci hataları, gün başına toplanmış (28 Eylül).
 *
 * NEDEN KENDİ TABLOMUZ. Sunucu hataları yalnızca systemd günlüğüne
 * düşüyordu ve okuyucunun hata ekranında gördüğü kimliği (`digest`) oraya
 * SSH atmadan aramanın yolu yoktu; tarayıcıda doğan hatalar ise hiçbir
 * yere yazılmıyordu. Üçüncü taraf bir hata servisi README'deki "üçüncü
 * taraf analitik yok" sözünü bozardı.
 *
 * NE TUTULMUYOR: kullanıcı kimliği, IP, tarayıcı künyesi. Rota ŞABLON
 * olarak (`/hisse/[symbol]`), mesaj e-posta ve IP biçimli parçaları
 * örtülüp kırpılarak (lib/error-log-core.ts). Yığın yalnızca sunucu
 * hatasında — istemcinin yığını küçültülmüş paket satırları, okunmuyor.
 *
 * GÜN BAŞINA TEK SATIR: aynı rota + aynı parmak izi (sunucuda `digest`)
 * bir günde bir satır, tekrarı `count`u artırıyor. Bir sağlayıcı bir saat
 * düşünce binlerce satır değil bir satır ve bir sayı.
 *
 * AYRI TABLO, YABANCI ANAHTAR YOK. Migration elle uygulanıyor; tablo
 * yokken yazan da okuyan da sessizce düşüyor (lib/error-log.ts). 30 günde
 * siliniyor (`purgeOldErrors`, günlük cron).
 */
export const appErrors = pgTable(
  "app_errors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** ET takvim günü — tekilleştirmenin penceresi. */
    day: date("day").notNull(),
    /** "server" | "client" */
    kind: text("kind").notNull(),
    /** Rota şablonu: "/hisse/[symbol]", "/en/teknik-analiz/[symbol]". */
    route: text("route").notNull(),
    /** Next'in hata kimliği — okuyucunun hata ekranında gördüğü değer. */
    digest: text("digest"),
    /** Tekilleştirme anahtarı: digest ya da mesajın ilk satırının özeti. */
    fingerprint: text("fingerprint").notNull(),
    message: text("message").notNull(),
    /** Yalnızca sunucu hatasında, kırpılmış. */
    stack: text("stack"),
    count: integer("count").notNull().default(1),
    /** Günün ilk görülmesi. */
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    /** Günün son görülmesi. */
    lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("app_errors_unique").on(t.day, t.kind, t.route, t.fingerprint),
    index("app_errors_last_idx").on(t.lastAt),
  ],
);

/**
 * CLAUDE GÜNLÜK HARCAMA SAYACI (14 Kasım güvenlik denetimi) — site içi
 * Claude çağrılarının GENEL günlük tavanı (`lib/claude-budget.ts`).
 *
 * Sayaç süreç belleğindeydi: her deploy ve her yeniden başlatma sıfırlıyor,
 * "günlük tavan" fiilen "süreç ömrü başına tavan" oluyordu (günde birkaç
 * deploy tavanı katlar; mavi-yeşil geçişte iki süreç ayrı ayrı sayar).
 * Gün başına TEK satır; artış tek deyimde ve koşullu
 * (`lib/claude-spend-store.ts`), yani iki süreç birlikte de tavanı aşamaz.
 * `day` UTC günü (bellekteki pencereyle aynı: `toISOString().slice(0, 10)`).
 *
 * Kimlik başına sayaçlar (istemci, üye, sahip) burada DEĞİL, bellekte
 * kalır: kişisel veri tutmamak ve her çağrıda ikinci yazmayı önlemek için.
 * Kullanıcıya bağlı olmadığından yabancı anahtarı yok. Tablo yokken
 * (migration uygulanmadan yayına inen kod) bütçe sessizce bellek sayacına
 * düşer. Eski günlerin satırı kalır: yılda 365 satır, harcama geçmişi.
 */
export const claudeSpend = pgTable("claude_spend", {
  day: date("day").primaryKey(),
  n: integer("n").notNull().default(0),
});

/* ==========================================================================
   Çıkarsanan tipler
   ========================================================================== */

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Watchlist = typeof watchlists.$inferSelect;
export type WatchlistItem = typeof watchlistItems.$inferSelect;
export type PortfolioPositionRow = typeof portfolioPositions.$inferSelect;
export type SymbolRow = typeof symbols.$inferSelect;
export type QuoteRow = typeof quotesCache.$inferSelect;
export type EarningsRow = typeof earningsCalendar.$inferSelect;
export type EconomicEventRow = typeof economicEvents.$inferSelect;
export type MacroSeriesRow = typeof macroSeries.$inferSelect;
export type NewsRow = typeof news.$inferSelect;
export type DailyBriefRow = typeof dailyBriefs.$inferSelect;
export type StoryRow = typeof stories.$inferSelect;
export type MarketHolidayRow = typeof marketHolidays.$inferSelect;
export type EarningsAnalysisRow = typeof earningsAnalyses.$inferSelect;
export type EarningsAnalysisExtrasRow = typeof earningsAnalysisExtras.$inferSelect;
export type TechnicalAnalysisRow = typeof technicalAnalyses.$inferSelect;
export type PageViewRow = typeof pageViews.$inferSelect;
export type SymbolMetricsRow = typeof symbolMetrics.$inferSelect;

/** Kullanıcı rolleri — "admin" yönetim ekranını açar, başka ayrıcalığı yok. */
export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** AL / TUT / SAT — kayıtta İngilizce anahtar, ekranda dile göre yazılır. */
export type Verdict = "buy" | "hold" | "sell";

/**
 * ORTALAMA ANALİST HEDEF FİYATI — günlük, kaynaklı (2 Ekim).
 *
 * Finnhub'ın `/stock/price-target` ucu ücretsiz katmanda kapalı (403) ve
 * bilanço analizindeki `target_price` yalnızca analizin yazıldığı günün
 * hedefi (MU'da üç ay önceki 1.502 $). Günlük bülten rutini takip edilen
 * hisselerin güncel ortalamasını kaynaklarından doğrulayıp
 * `/api/hedef`e yazıyor; doğrulama ve korumalar `lib/analyst-targets.ts`te.
 *
 * KENDİ TABLOSU: migration'lar deploy'da uygulanmıyor (CLAUDE.md) ve okuyan
 * kod tablo yokken sessizce analizin hedefine düşüyor
 * (`lib/analyst-target-data.ts`). Satır gün başına — geçmiş kendiliğinden
 * birikiyor; ekran en yenisini okuyor. Sayılar HAM ve hisse başına, kotasyon
 * parasında (ADR'de dolar).
 */
export const analystTargets = pgTable(
  "analyst_targets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    /** Kaynağın verdiği günün ET tarihi. */
    asOf: date("as_of").notNull(),
    mean: doublePrecision("mean").notNull(),
    median: doublePrecision("median"),
    high: doublePrecision("high"),
    low: doublePrecision("low"),
    analystCount: integer("analyst_count"),
    /** Kaynağın adı ("MarketBeat", "Nasdaq"…) — ekranda künyede. */
    source: text("source").notNull(),
    sourceUrl: text("source_url"),
    /** Yazma anındaki canlı fiyat — makullük kontrolünün dayanağı. */
    priceAtWrite: doublePrecision("price_at_write"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("analyst_targets_symbol_day_key").on(t.symbol, t.asOf),
    index("analyst_targets_symbol_idx").on(t.symbol),
  ],
);

/** Ücretli analiz hakkı admin rolünden bağımsızdır. Tablo yokken erişim kapalı. */
export const aiAnalysisAccess = pgTable("ai_analysis_access", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  /** null: sınırsız; kullanıcı adı yerine kalıcı hesap kimliğine atanır. */
  dailyLimit: integer("daily_limit").default(5),
  usedDay: date("used_day"),
  usedCount: integer("used_count").notNull().default(0),
  lockId: uuid("lock_id"),
  lockUntil: timestamp("lock_until", { withTimezone: true }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export const aiAnalysisRequests = pgTable("ai_analysis_requests", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),
  horizon: text("horizon").notNull(),
  locale: text("locale").notNull(),
  status: text("status").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  result: jsonb("result").$type<import("./ai-analysis").SavedAnalysis>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("ai_analysis_requests_user_created_idx").on(t.userId, t.createdAt)]);
export const aiAnalysisAudit = pgTable("ai_analysis_audit", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  adminId: uuid("admin_id").references(() => users.id, { onDelete: "set null" }),
  enabled: boolean("enabled").notNull(),
  dailyLimit: integer("daily_limit"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---- Telegram kanalı ---- */

/* 4 Aralık 2026: gönderici (lib/telegram*.ts, /api/cron/telegram) ve cron
   satırı KALDIRILDI (sahibinin kararı; beş dakikalık yoklama Neon'un işlem
   kotasını bitiriyordu). Tablo ve tanımı BİLEREK duruyor: DROP veri silen
   migration, sahibine sorulur; tanım silinirse `db:generate` onu üretirdi. */

/**
 * TELEGRAM GÖNDERİM DEFTERİ (24 Ekim) — kanala giden her mesajın satırı.
 *
 * Gönderici (`lib/telegram.ts`, `/api/cron/telegram`) beş dakikada bir koşan
 * bir durum makinesi; aynı mesajı iki kez atmaması bu tablonun benzersiz
 * `dedupeKey`ine bağlı (`telegram:{tür}:{anahtar}:{dil}` — tür `acilis`,
 * `kapanis`, `mercek`, `makro`). Satır GÖNDERİMDEN ÖNCE yazılır
 * (sahiplenme; e-posta defteri `email_log` ile aynı kalıp), gönderim düşerse
 * silinir ki sonraki koşu yeniden denesin.
 *
 * KENDİ TABLOSU, VE TABLO YOKKEN HİÇ GÖNDERİLMEZ: migration deploy'da
 * uygulanmıyor ve defter yokken gönderici neyi attığını bilemez — beş
 * dakikada bir aynı mesajı kanala basardı. Kanal sessizliği tekrardan iyi.
 *
 * `messageId` Telegram'ın verdiği kimlik (yönetim ekranında iz, ileride
 * düzeltme için `editMessageText`); `status` `claimed` → `sent`.
 */
export const telegramPosts = pgTable(
  "telegram_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dedupeKey: text("dedupe_key").notNull(),
    /** acilis | kapanis | mercek | makro */
    kind: text("kind").notNull(),
    locale: text("locale").notNull(),
    /** claimed | sent */
    status: text("status").notNull().default("claimed"),
    messageId: integer("message_id"),
    /** Yönetim ekranındaki satırın adı — mesajın ilk satırı, kısaltılmış. */
    summary: text("summary"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("telegram_posts_dedupe_key").on(t.dedupeKey),
    index("telegram_posts_created_idx").on(t.createdAt),
  ],
);

/* ---- Bilanço Sezonu: "Beklentiyi Geçer mi?" oylaması ---- */

/**
 * Okurun bilanço oyu — yaklaşan raporun EPS beklentisini geçip geçmeyeceği
 * (24 Ekim). Mantık `lib/earnings-vote.ts`, okuma/yazma
 * `lib/earnings-vote-data.ts`, eylem `app/actions/earnings-vote.ts`.
 *
 * KİMLİK `(user, symbol, period)`: `period` sağlayıcının mali çeyreği
 * ("2026Q3"), çeyreği bilinmeyen satırda rapor günü ("d2026-11-19").
 * Rapor tarihi revize edilebildiği için tarihe değil çeyreğe bağlı
 * (gerekçe `votePeriodKey`). `report_date` oyun verildiği gün bilinen
 * tarih: dönem penceresi sorgularının ve "aynı gün" yedeğinin dayanağı.
 *
 * SONUÇ SAKLANMIYOR. Gerçekleşen EPS takvim satırına (`earnings_calendar`)
 * zaten düşüyor ve geçmiş satırlar silinmiyor; burada bir kopyası, aynı
 * bilançonun iki yerde iki sonucu olabilmesi demekti.
 *
 * KENDİ TABLOSU — migration'lar deploy'da uygulanmıyor; tablo yokken
 * okuma `available: false` döner ve bileşen hiç basılmaz.
 */
export const earningsVotes = pgTable(
  "earnings_votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    period: text("period").notNull(),
    reportDate: date("report_date").notNull(),
    /** "beat" | "miss" */
    choice: text("choice").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("earnings_votes_user_target_key").on(t.userId, t.symbol, t.period),
    index("earnings_votes_target_idx").on(t.symbol, t.period),
    index("earnings_votes_report_idx").on(t.reportDate),
    index("earnings_votes_user_report_idx").on(t.userId, t.reportDate),
  ],
);
/* ---- Günün Grafiği ---- */

/**
 * Günün Grafiği — her işlem günü TEK grafik ve ~100 kelimelik açıklama
 * (24 Ekim). Chartr / Bloomberg "Points of Return" kalıbı: paylaşılmak için
 * yapılmış, arşivli; mercekten kısa, bültenden görsel.
 *
 * NEDEN `stories` DEĞİL, KENDİ TABLOSU. Kayıt `stories`in alanlarına
 * oturmuyor: kimliği slug değil SEANS GÜNÜ (gün + dil başına tek kayıt),
 * grafik metinden AYRI bir alan (paylaşım görseli yalnız grafiği çiziyor,
 * ana sayfa kartı yalnız onu küçültüyor) ve `dek` / `symbols` / okuma
 * süresi burada anlamsız. `stories`e sığdırmak iki yol isterdi: ya bir
 * `kind` sütunu — var olan tabloya sütun eklemek, ki yeni özellik bunu
 * yapmıyor (migration deploy'da uygulanmıyor, kod önce iner) — ya da slug
 * öneki ("gunun-grafigi-2026-10-23"): o zaman Mercek arşivi, sayaçları,
 * site haritası, rutin bağlamı ve panel listesi her sorguda öneki süzmek
 * zorunda kalırdı; birini unutan sorgu grafiği mercek yazısı diye basardı.
 *
 * TABLO YOKKEN SESSİZCE DÜŞER: okuyucular (`lib/daily-chart-data.ts`) hatayı
 * yutup "kayıt yok" der, yazma ucu 503 `table-missing` döner. Migration
 * birleştirmede üretilecek.
 *
 * Sürüm geçmişi ayrı tablo AÇMIYOR: `story_revisions`ta `grafik:{gün}`
 * anahtarıyla (bültenin `bulten:` kalıbı; slug şeması iki nokta kabul
 * etmediği için mercekle çakışamaz).
 */
export const dailyCharts = pgTable(
  "daily_charts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Grafiğin anlattığı İŞLEM GÜNÜ (ET) — yayın günü değil. */
    chartDate: date("chart_date").notNull(),
    locale: text("locale").notNull().default("tr"),
    title: text("title").notNull(),
    /** Tek `:::` bloğu (bar · pay · oncesi) — `lib/daily-chart.ts` denetler. */
    chartMd: text("chart_md").notNull(),
    /** ~100 kelimelik açıklama; düz paragraf, blok yok. */
    bodyMd: text("body_md").notNull(),
    /** [{ label, url }] — künyede kaynak listesi. */
    sources: jsonb("sources").$type<{ label: string; url?: string }[]>(),
    generatedBy: text("generated_by").notNull().default("claude"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("daily_charts_date_locale_key").on(t.chartDate, t.locale),
    index("daily_charts_date_idx").on(t.chartDate),
  ],
);

export type DailyChartRow = typeof dailyCharts.$inferSelect;
/* ---- Olasılıklar ---- */

/**
 * Olasılıklar (25 Ekim) — tahmin piyasasının günlük anlık görüntüsü.
 *
 * NEDEN TABLO. Sayfa okuyucu isteğiyle sağlayıcıya gitmiyor: anlık görüntüyü
 * günde bir (`/api/cron/olasiliklar`, `deploy/cron-olasiliklar.sh`; seçim
 * gecesi ve Fed karar saatinde saatte bir) uç alıp buraya yazıyor, sayfa en
 * son satırı okuyor. Bir de sağlayıcı ileride kapanırsa ya da erişim
 * kesilirse son iyi görüntü (künyesindeki tarihiyle, 36 saate kadar)
 * ekranda kalır; daha eskisi gösterilmez (veri dürüstlüğü 2).
 *
 * ŞEKİL TEK SÜTUNDA. `payload` lib/probabilities.ts → `ProbabilitySnapshot`
 * (sürümlü, `v`); olay sayısı ve türü kaynağa bağlı, ilişkisel sütunlara
 * bölmek her yeni olayda migration isterdi.
 *
 * TABLO YOKKEN SESSİZCE DÜŞER: okuma (`lib/probability-data.ts`) hatayı
 * yutup önbellekli canlı okumaya iner; yazma ucu 503 `table-missing` döner.
 * Migration birleştirmede üretilecek.
 */
export const probabilitySnapshots = pgTable(
  "probability_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull(),
    source: text("source").notNull(),
    payload: jsonb("payload").$type<ProbabilitySnapshot>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("probability_snapshots_taken_idx").on(t.takenAt)],
);

/* ---- Risk Masası ---- */

/**
 * Risk Masası (25 Ekim) — kişiye özel erişim, kullanıcının kuralları ve
 * tetiklenen uyarılar. Üç tablo da KENDİ tablosu: `users`a sütun eklenmedi
 * (CLAUDE.md, migration deploy'da uygulanmıyor). Tablo yokken masa
 * yöneticinin dışında herkese kapalı, kural ve uyarı panelleri "henüz
 * kurulmadı" der, cron `table-missing` ile döner (lib/risk/store.ts).
 */

/** Erişim: satır varsa açık. Yönetici satırsız da erişir. */
export const riskAccess = pgTable("risk_access", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  /** Erişimi açan yönetici; hesabı silinirse kayıt kalır, alan boşalır. */
  grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
});

/**
 * Kural: kullanıcının etiketi + tonu + en çok üç koşul (lib/risk/rules.ts →
 * `ConditionSchema`; jsonb okunurken yeniden doğrulanır). `active` son
 * değerlendirmede tetikli miydi — bildirim yalnız yanlıştan doğruya
 * dönüşte gider, koşul sürdükçe her gün yeniden gitmez.
 */
export const riskRules = pgTable(
  "risk_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    /** up | down | buy | hold | sell — etiketin rengi. */
    tone: text("tone").notNull(),
    /** Kural bir sembole bağlıysa; null = portföydeki her pozisyon. */
    symbol: text("symbol"),
    conditions: jsonb("conditions").$type<RiskCondition[]>().notNull(),
    enabled: boolean("enabled").notNull().default(true),
    active: boolean("active").notNull().default(false),
    lastSession: date("last_session"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("risk_rules_user_idx").on(t.userId)],
);

/** Tetiklenen kural — seans başına bir satır (tekrar koşan cron ikinci bildirim atmasın). */
export const riskAlerts = pgTable(
  "risk_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ruleId: uuid("rule_id")
      .notNull()
      .references(() => riskRules.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    session: date("session").notNull(),
    /** Tetikleme anının metni (etiket + koşullar); kural sonradan değişse de kayıt aynı kalır. */
    message: text("message").notNull(),
    symbols: jsonb("symbols").$type<string[]>().notNull(),
    delivered: integer("delivered").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("risk_alerts_rule_session_key").on(t.ruleId, t.session),
    index("risk_alerts_user_idx").on(t.userId, t.createdAt),
  ],
);

/* ---- Hisseyi Bil: günün sıralaması ---- */

/**
 * Giriş yapmış okurun günlük bulmaca oyunu — liderlik tablosunun kaydı
 * (29 Ekim, sahibinin isteği: "leaderboard da koyalım, bu sürede bildi bu
 * kadar ilerledi gibi"). Mantık `lib/puzzle-board.ts`, okuma/yazma
 * `lib/puzzle-board-data.ts`.
 *
 * NEDEN SUNUCUDA SIRALI KAYIT: bulmaca ucu durumsuz ve tek istekte altı
 * uydurma tahmin cevabı açıyor (`lib/stock-puzzle-data.ts`, "DURUMSUZ
 * UCUN BEDELİ"); skor yalnız tarayıcıdayken bu kabul edilebilirdi, sıralama
 * için değil. Kayıt tahminleri TEK TEK ekler: gelen liste kayıttakinin bir
 * fazlasıysa eklenir, aynıysa (geri yükleme) dokunulmaz, başka bir şeyse
 * `flagged` olur ve satır sıralamaya girmez.
 *
 * SÜRE `started_at` → `finished_at`: başlangıç okurun o günün bulmacasını
 * ilk açtığı an (istemci açılınca bir kez bildirir), bitiş sunucunun oyunu
 * bitmiş gördüğü an. Arşiv günleri burada yok — sıralama yalnız günün
 * bulmacası.
 *
 * KENDİ TABLOSU — migration'lar deploy'da uygulanmıyor; tablo yokken
 * okuma `available: false`, yazma sessizce düşer, oyun etkilenmez.
 */
export const puzzleRuns = pgTable(
  "puzzle_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Bulmacanın TR günü, "YYYY-MM-DD". */
    day: date("day").notNull(),
    /** Sunucunun sırayla gördüğü tahminler (joker "*"). */
    guesses: jsonb("guesses").$type<string[]>().notNull().default([]),
    /** "playing" | "won" | "lost" */
    status: text("status").notNull().default("playing"),
    /** Tahminler tek tek gelmediyse (toplu liste) sıralamaya girmez. */
    flagged: boolean("flagged").notNull().default(false),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("puzzle_runs_user_day_key").on(t.userId, t.day),
    index("puzzle_runs_day_idx").on(t.day, t.status),
  ],
);

/**
 * Sıralamadaki takma ad (29 Ekim). VARSAYILAN ANONİM: satır yoksa ya da
 * ad boşsa okur tabloda "Oyuncu 3F2A" gibi kimlikten türeyen bir adla
 * görünür; hesabın kullanıcı adı ya da e-postası ASLA basılmaz. Ad
 * okurun kendi seçimi (`lib/puzzle-board.ts` → `cleanNickname`).
 */
export const puzzlePlayers = pgTable("puzzle_players", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  nickname: text("nickname"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
