import assert from "node:assert/strict";
import { test } from "node:test";
import { DOW_MEMBERS, INDEX_COMPOSITION_DATE, NDX_MEMBERS, SPX_MEMBERS, indexMemberOf, ndxMembersOn } from "../db/seed/indices";

const on = (date: string) => new Set(ndxMembersOn(date).map((member) => member.symbol));

test("geçmiş günün Nasdaq 100 üyeleri o günün listesi", () => {
  const current = on("2026-12-23");
  assert.ok(current.has("ANT") && !current.has("CRWV"));
  const december = on("2026-12-16");
  assert.ok(december.has("CRWV") && !december.has("ANT") && !december.has("KMB"));
  assert.equal(december.size, NDX_MEMBERS.length);
  const august = on("2026-08-03");
  assert.ok(august.has("EA") && august.has("KHC") && august.has("WBD") && !august.has("MRNA"));
});

test("listeler tekil; çıkan ve satın alınan şirket güncel üye değil", () => {
  for (const list of [NDX_MEMBERS, SPX_MEMBERS, DOW_MEMBERS]) assert.equal(new Set(list.map((m) => m.symbol)).size, list.length);
  assert.equal(SPX_MEMBERS.length, 503);
  assert.equal(DOW_MEMBERS.length, 30);
  for (const gone of ["EA", "WBD", "KVUE", "EQR", "PSKY", "AVB"]) assert.ok(!SPX_MEMBERS.some((m) => m.symbol === gone), gone);
  assert.equal(indexMemberOf("TAP")?.sub, "Brewers");
});

/* Liste elle bakılıyor ve bir kez beş ay eskidi. S&P ve Nasdaq her çeyrek
   değişir: 120 gün geçtiyse bu test düşer. Çözüm testi gevşetmek değil,
   listeyi ve `INDEX_COMPOSITION_DATE`i tazelemek (docs/ROUTEMAP.md). */
test("endeks bileşimi 120 günden eski değil", () => {
  const age = (Date.now() - Date.parse(`${INDEX_COMPOSITION_DATE}T00:00:00Z`)) / 86_400_000;
  assert.ok(age <= 120, `${Math.round(age)} gün: db/seed/indices.ts tazelenmeli`);
});
