import { test } from "node:test";
import assert from "node:assert/strict";
import { isMissingSymbol } from "../lib/missing-symbol";

const ok = { ok: true } as const;
const fail = (reason: string) => ({ ok: false, reason }) as const;

test("profil ve fiyat yoksa sembol yok sayılır", () => {
  assert.equal(isMissingSymbol(fail("not-found"), fail("not-found")), true);
  assert.equal(isMissingSymbol(fail("not-found"), fail("empty")), true);
});

test("tek kaynak varsa sayfa açılır (profilsiz fon, fiyatsız yeni halka arz)", () => {
  assert.equal(isMissingSymbol(fail("not-found"), ok), false);
  assert.equal(isMissingSymbol(ok, fail("not-found")), false);
});

test("kota ve ağ hatası 404'e çevrilmez", () => {
  for (const r of ["rate-limited", "network", "upstream-error", "missing-key"]) {
    assert.equal(isMissingSymbol(fail(r), fail("not-found")), false, `profil ${r}`);
    assert.equal(isMissingSymbol(fail("not-found"), fail(r)), false, `fiyat ${r}`);
  }
  assert.equal(isMissingSymbol(fail("empty"), fail("empty")), false, "eski profil kaydı");
});
