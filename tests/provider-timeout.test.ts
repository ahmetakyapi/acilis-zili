import assert from "node:assert/strict";
import test from "node:test";
import { TimeoutError, withTimeout, withScreenBackup, optionalDisplayPart } from "../lib/providers/timeout";

const after = <T,>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

test("withTimeout: süre içinde gelen sonuç aynen döner", async () => {
  assert.equal(await withTimeout(after(5, "canlı"), 200), "canlı");
});

test("withTimeout: süre dolunca TimeoutError — getQuotesWithin bunu yedeğe çeviriyor", async () => {
  await assert.rejects(withTimeout(after(200, "geç"), 10), (error) => error instanceof TimeoutError);
});

test("withTimeout: alttaki hata TimeoutError değildir, olduğu gibi geçer", async () => {
  await assert.rejects(withTimeout(Promise.reject(new Error("sağlayıcı")), 200), (error) => !(error instanceof TimeoutError));
});

test("Ekran hızlı ana yanıt için veritabanı okumaz", async () => {
  let reads = 0;
  assert.equal(await withScreenBackup(Promise.resolve("ana"), 1, async () => { reads++; return "yedek"; }), "ana");
  assert.equal(reads, 0);
});

test("Ekran yalnız geciken ana okumada geçerli yedeği kullanır", async () => {
  assert.equal(await withScreenBackup(new Promise<string>(() => {}), 0, async () => "yedek"), "yedek");
});

test("Yedek okunurken ana yanıt yetişirse onu hemen döndürür", async () => {
  let finish!: (value: string) => void;
  const primary = new Promise<string>((resolve) => { finish = resolve; });
  assert.equal(await withScreenBackup(primary, 0, async () => {
    finish("ana");
    return new Promise<string>(() => {});
  }), "ana");
});

test("Eksik veya hatalı yedek sağlıklı yanıtın yerini almaz", async () => {
  for (const read of [async () => null, async () => { throw new Error("veritabanı yok"); }]) {
    const primary = new Promise<string>((resolve) => setTimeout(() => resolve("ana"), 10));
    assert.equal(await withScreenBackup(primary, 0, read), "ana");
  }
});

test("Şeritte yalnız geciken grup atlanır ve gerçek hata yutulmaz", async () => {
  const groups = await Promise.all([optionalDisplayPart(after(20, 85), 1), optionalDisplayPart(Promise.resolve(0), 10)]);
  assert.deepEqual(groups, [null, 0]);
  await assert.rejects(optionalDisplayPart(Promise.reject(new Error("test")), 1), /test/);
});
