import { isDbUnavailable } from "./db-errors";

/**
 * PAYLAŞILAN OKUMA NOTU — yazınca düşen süreç içi önbellek (4 Aralık 2026).
 *
 * NEDEN. Neon'un ücretsiz planında işlem birimi 5 dakika boşta kalınca
 * uyuyor ve aylık işlem süresi kotalı. 4 Aralık'ta kota bitti: sitenin
 * "herkese aynı" okumaları (takvim, bilanço listesi, son haberler, bülten,
 * Mercek listesi) her sayfa çiziminde yeniden soruluyordu — ana sayfa ılık
 * önbellekte 14, hisse sayfası 18 sorgu (sahte sağlayıcının `MOCK_SQL_LOG`u,
 * 4 Aralık ölçümü) — ve yoklayan cron uçları beş dakikada bir veritabanına
 * gidiyordu. Bu not o okumaları süreç belleğinde tutar.
 *
 * NEDEN `unstable_cache` DEĞİL.
 *   - Dönen satırlarda `Date` var; `unstable_cache` JSON'a çeviriyor ve
 *     `Date` metin olarak geri geliyor (çağıranlar `.toISOString()` çağırıyor).
 *   - Next'in dosya önbelleğinde etiket kaydı sürecin belleğinde, kayıt
 *     dağıtımlar arası ORTAK diskte (app/actions/auth.ts → revalidateTag
 *     notu): yeni süreç eski sürecin geçersizlediği kaydı taze sanar. Alarm
 *     listesi gibi "eksik satır = kaçan bildirim" olan okumada kabul edilemez.
 *   - Süreç notu süreçle ölür; mavi-yeşil geçişte yeni süreç boş başlar.
 *
 * NE ZAMAN DÜŞER. Her not okuduğu TABLOLARI bildirir. `lib/db.ts` her
 * yazma sorgusunun (`insert into` / `update` / `delete from`) tablosunu
 * buraya bildirir (`noteTableWrite`) ve o tabloya bağlı her not geçersiz
 * olur — yazan yolun bir şey çağırmayı UNUTMASI mümkün değil. Bu süreçte
 * yazmayan yazarlar (tohumlama betiği, elle SQL) için `ttlMs` tavanı var.
 * Not yükleme sürerken gelen yazma da yakalanır: kuşak yüklemenin
 * BAŞINDA okunur, yükleme bittiğinde kuşak ilerlemişse sonraki çağrı
 * yeniden yükler.
 *
 * HATA NOTLANMAZ (CLAUDE.md "İstekler arası önbellek"): yükleyici
 * fırlatırsa kayıt silinir. TEK İSTİSNA — veritabanına ULAŞILAMIYORSA
 * (kota, bağlantı, süre: `isDbUnavailable`) ve elde son iyi değer varsa
 * (`staleMs`, varsayılan 24 saat) o değer döner: kota dolduğunda sayfa
 * boş değil eski içerikle çizilir. Yazma katmanı bu notu KULLANMAZ
 * (veri dürüstlüğü 5): yalnız ekran okumaları.
 *
 * KİŞİSEL VERİ BURAYA GİRMEZ. Anahtar herkes için aynı okumanın adı ve
 * argümanları; kullanıcıya özgü okuma (favoriler, portföy) notlanmaz.
 *
 * Dönen dizi her çağrıda SIĞ KOPYA: çağıranın `sort`u paylaşılan notu
 * bozmasın (satır nesneleri paylaşılır; okuyucular onları değiştirmiyor).
 */

type Entry = {
  at: number;
  tables: readonly string[];
  gens: number[];
  value?: unknown;
  hasValue: boolean;
  pending?: Promise<unknown>;
  pendingGens?: number[];
};

type Store = { gen: Map<string, number>; entries: Map<string, Entry> };

const shared = globalThis as typeof globalThis & { __azSharedMemo?: Store };
const MAX_ENTRIES = 500;
const DEFAULT_STALE_MS = 24 * 3_600_000;

function store(): Store {
  shared.__azSharedMemo ??= { gen: new Map(), entries: new Map() };
  return shared.__azSharedMemo;
}

/** Testler için. */
export function resetSharedMemo(): void {
  shared.__azSharedMemo = undefined;
}

function gensOf(tables: readonly string[]): number[] {
  const { gen } = store();
  return tables.map((table) => gen.get(table) ?? 0);
}

function sameGens(a: readonly number[] | undefined, b: readonly number[]): boolean {
  return !!a && a.length === b.length && a.every((value, index) => value === b[index]);
}

function copy<T>(value: T): T {
  return (Array.isArray(value) ? [...value] : value) as T;
}

/** Bir tabloya yazıldı — o tabloyu okuyan notlar geçersiz. */
export function noteTableWrite(table: string): void {
  const { gen } = store();
  gen.set(table, (gen.get(table) ?? 0) + 1);
}

/**
 * Neon HTTP isteğinin gövdesinden yazılan tablolar (`lib/db.ts`). Gövde
 * `{"query":"insert into \"news\" …"}` ya da toplu `{"queries":[…]}`; JSON
 * içinde tırnaklar kaçışlı. Drizzle'ın ürettiği üç kalıp yeter.
 */
export function writtenTables(body: unknown): string[] {
  if (typeof body !== "string" || body.length === 0) return [];
  const out = new Set<string>();
  const pattern = /"query"\s*:\s*"\s*(?:insert\s+into|update|delete\s+from)\s+(?:\\")?([A-Za-z_][A-Za-z0-9_]*)/gi;
  for (let match = pattern.exec(body); match; match = pattern.exec(body)) out.add(match[1].toLowerCase());
  return [...out];
}

/**
 * Düz SQL metninden yazılan tablo — yerel Postgres yolu (node-postgres,
 * 4 Aralık 2026, lib/db.ts → "İKİ SÜRÜCÜ"): orada gövde JSON değil, deyimin
 * kendisi. Kalıp Neon'unkiyle aynı (deyimin başında üç yazma biçimi), tek
 * fark kaçışsız tırnak.
 */
export function writtenTablesOfSql(text: unknown): string[] {
  if (typeof text !== "string" || text.length === 0) return [];
  const match = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?([A-Za-z_][A-Za-z0-9_]*)/i.exec(text);
  return match ? [match[1].toLowerCase()] : [];
}

export type MemoOptions<T> = {
  /** En uzun ömür — bu süreçte görünmeyen yazarlar (betik, elle SQL) için tavan. */
  ttlMs: number;
  /** Okunan tablolar: birine yazılınca not düşer. */
  tables: readonly string[];
  /** Veritabanına ulaşılamazken son iyi değer en çok bu kadar eski olabilir. */
  staleMs?: number;
  /** Değer notlanmalı mı (ör. yalnız boş sonuç: lib/alert-state.ts). Varsayılan hep. */
  keep?: (value: T) => boolean;
  now?: () => number;
};

export function memoShared<T>(key: string, options: MemoOptions<T>, load: () => Promise<T>): Promise<T> {
  const now = options.now ?? Date.now;
  const { entries } = store();
  const current = gensOf(options.tables);
  const entry = entries.get(key);
  if (entry?.hasValue && sameGens(entry.gens, current) && now() - entry.at < options.ttlMs) {
    return Promise.resolve(copy(entry.value as T));
  }
  if (entry?.pending && sameGens(entry.pendingGens, current)) return entry.pending.then(copy) as Promise<T>;

  const target: Entry = entry ?? { at: 0, tables: options.tables, gens: [], hasValue: false };
  const startedGens = current;
  const pending = load().then(
    (value) => {
      if (target.pending === pending) {
        target.pending = undefined;
        target.pendingGens = undefined;
      }
      if (options.keep && !options.keep(value)) {
        /* Notlanmayan değer eskisini de düşürür: artık doğru değil. */
        target.hasValue = false;
        target.value = undefined;
      } else {
        target.value = value;
        target.hasValue = true;
        target.at = now();
        target.gens = startedGens;
      }
      return value;
    },
    (error: unknown) => {
      if (target.pending === pending) {
        target.pending = undefined;
        target.pendingGens = undefined;
      }
      const staleMs = options.staleMs ?? DEFAULT_STALE_MS;
      if (target.hasValue && isDbUnavailable(error) && now() - target.at < staleMs) return target.value as T;
      if (!target.hasValue && entries.get(key) === target) entries.delete(key);
      throw error;
    },
  );
  target.pending = pending;
  target.pendingGens = startedGens;
  if (!entry) {
    if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!);
    entries.set(key, target);
  }
  return pending.then(copy);
}
