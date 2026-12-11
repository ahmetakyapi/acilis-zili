import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { isUuid } from "../lib/utils";

/**
 * Biçimsiz girdi 500 üretmemeli (11 Aralık 2026 güvenlik taraması).
 *
 * Sunucu eylemleri kendi uç noktalarıdır: argümanları istemciden gelir ve
 * herhangi bir JSON değeri olabilir. Formdan gelen kimlik doğrudan uuid
 * sütununa verilince Postgres sorguyu düşürüyor, `null` argüman da özellik
 * okumada TypeError fırlatıyordu; ikisi de 500 ve hata tablosunda bir satır.
 */

const ROOT = process.cwd();

test("isUuid yalnız uuid biçimini kabul eder", () => {
  assert.equal(isUuid("3f2504e0-4f89-11d3-9a0c-0305e82c3301"), true);
  assert.equal(isUuid("3F2504E0-4F89-11D3-9A0C-0305E82C3301"), true);
  for (const value of ["", "abc", "3f2504e0-4f89-11d3-9a0c-0305e82c330", "3f2504e0-4f89-11d3-9a0c-0305e82c3301 ", "' or 1=1 --", null, undefined, 42, {}, []]) {
    assert.equal(isUuid(value), false, JSON.stringify(value));
  }
});

/** Bir eylemin gövdesi: dosyada `export async function <ad>`dan sıradakine. */
function actionSource(file: string, name: string): string {
  const source = readFileSync(path.join(ROOT, file), "utf8");
  const start = source.indexOf(`export async function ${name}`);
  assert.ok(start !== -1, `${name} bulunamadı`);
  const end = source.indexOf("export async function", start + 1);
  return source.slice(start, end === -1 ? undefined : end);
}

test("favori eylemleri kimliği veritabanından önce doğrular", () => {
  const checks: [string, string][] = [
    ["renameWatchlist", "isUuid(listId)"],
    ["deleteWatchlist", "isUuid(listId)"],
    ["addSymbolToList", "isUuid(listId)"],
    ["reorderWatchlistItems", "isUuid(listId)"],
    ["removeSymbolFromList", "isUuid(itemId)"],
    ["setWatchlistNote", "isUuid(itemId)"],
  ];
  for (const [name, guard] of checks) {
    const body = actionSource("app/actions/watchlist.ts", name);
    const at = body.indexOf(guard);
    assert.ok(at !== -1, `${name}: ${guard} yok`);
    const query = body.search(/await db\b/);
    assert.ok(query !== -1 && at < query, `${name}: denetim sorgudan önce olmalı`);
  }
});

test("nesne argümanlı eylemler null'da fırlatmaz", () => {
  const restore = actionSource("app/actions/portfolio.ts", "restorePositionAction");
  const guard = restore.indexOf('typeof position !== "object" || position === null');
  assert.ok(guard !== -1 && guard < restore.indexOf("safeParse(position.id)"), "restorePositionAction: nesne denetimi position.id'den önce");

  const subscribe = actionSource("app/actions/notifications.ts", "subscribePushAction");
  assert.ok(subscribe.includes('typeof device === "string"'), "subscribePushAction: cihaz etiketi dize denetimi");
});

test("sıralama ucu gövdeyi parseBoardAction'dan geçirir", () => {
  const source = readFileSync(path.join(ROOT, "app/api/bulmaca/siralama/route.ts"), "utf8");
  assert.ok(source.includes("parseBoardAction(body)"));
  assert.ok(!/body\.action/.test(source), "gövde alanı doğrudan okunmamalı");
});
