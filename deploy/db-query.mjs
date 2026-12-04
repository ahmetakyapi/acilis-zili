/**
 * Sunucu betiklerinin veritabanı istemcisi — iki sürücü, tek arayüz
 * (4 Aralık 2026).
 *
 * NEDEN. Ana veritabanı VPS'teki yerel Postgres'e taşındı; Neon günlük yedek
 * hedefi (docs/deploy-vps.md → "Veritabanı: VPS Postgres + Neon Yedek").
 * `deploy/remote-migrate.sh` ve `deploy/verify-analysis.mjs` Neon'un HTTP
 * sürücüsünü (`neon()`) doğrudan çağırıyordu; adres yerele dönünce ikisi de
 * HTTP ile 127.0.0.1'e gidip düşerdi. Seçim uygulamadakiyle aynı kural
 * (lib/db-driver.ts → driverFor): ana bilgisayar `*.neon.tech` ise `neon()`,
 * değilse node-postgres. Dönen nesne `neon()`un bu betiklerde kullanılan
 * yüzeyini taşır: etiketli şablon, `.query(metin, parametreler)`,
 * `.transaction([...])` ve `.end()`. Sorgular TEMBEL (await edilince koşar):
 * `transaction` listesi Neon'daki gibi önce kurulup sonra tek işlemde koşar.
 */
import { neon } from "@neondatabase/serverless";

export function isNeonUrl(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "neon.tech" || host.endsWith(".neon.tech");
  } catch {
    return false;
  }
}

/** Etiketli şablonu `$1…` parametreli metne çevirir (saf, test edilir). */
export function templateToQuery(strings, values) {
  let text = strings[0];
  for (let i = 0; i < values.length; i++) text += `$${i + 1}${strings[i + 1]}`;
  return { text, params: values };
}

export async function connectSql(url) {
  if (isNeonUrl(url)) {
    const sql = neon(url);
    sql.end = async () => {};
    return sql;
  }
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: url, statement_timeout: 120_000, application_name: "acilis-zili-betik" });
  await client.connect();
  const lazy = (text, params = []) => {
    let promise = null;
    const run = () => (promise ??= client.query(text, params).then((result) => result.rows));
    return { text, params, then: (ok, fail) => run().then(ok, fail), catch: (fail) => run().catch(fail) };
  };
  const sql = (strings, ...values) => {
    const { text, params } = templateToQuery(strings, values);
    return lazy(text, params);
  };
  sql.query = (text, params) => lazy(text, params ?? []);
  sql.transaction = async (queries) => {
    await client.query("begin");
    try {
      const out = [];
      for (const query of queries) out.push((await client.query(query.text, query.params)).rows);
      await client.query("commit");
      return out;
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw error;
    }
  };
  sql.end = () => client.end();
  return sql;
}
