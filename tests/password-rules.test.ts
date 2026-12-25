import test from "node:test";
import assert from "node:assert/strict";
import { weakPasswordReason } from "../lib/password-rules";
import { isReservedUsername } from "../lib/reserved-usernames";

/** Şifre kuralı (lib/password-rules.ts): kayıt, değiştirme ve sıfırlama aynı işlevi çağırır. */

const reason = (password: string) => weakPasswordReason(password, "mavi_okur", "mavi@example.com");

test("herkesin denediği şifreler reddedilir", () => {
  for (const password of [
    "12345678", "87654321", "password", "Password1!", "aaaaaaaa", "        ", "12341234", "qwertyui",
    "qwerty123", "abc12345", "Şifre1234", "ŞİFRE2026", "galatasaray1905", "1q2w3e4r", "abababab",
    "Aa123456", "123456Aa", "1234qwer", "11223344", "asdasd123", "qwerty12", "123456789a",
  ]) {
    assert.equal(reason(password), "common", password);
  }
});

test("kimlik içeren şifre ayrı sebeple reddedilir", () => {
  assert.equal(reason("xx-mavi_okur-9"), "identity");
  assert.equal(reason("MAVI-deniz-77"), "identity");
});

test("sıradan güçlü şifreler geçer", () => {
  for (const password of ["Deneme-12345-x", "kahve saat dokuz", "tR7!kLmQ", "istanbulda yagmur", "gK4-pencere-22", "Master-58301946!27", "borsa#7391!4820$66", "test8374629105837", "çilek*Tarla8"]) {
    assert.equal(reason(password), null, password);
  }
});

test("siteyi ya da yönetimi temsil eden kullanıcı adı verilmez", () => {
  for (const name of ["admin", "acilis_zili", "admin2026", "destek_"]) assert.equal(isReservedUsername(name), true, name);
  for (const name of ["mavi_okur", "zilan", "adminton", "destekci"]) assert.equal(isReservedUsername(name), false, name);
});
