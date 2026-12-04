import test from "node:test";
import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";

/* GERÇEK POSTGRES'LE (isteğe bağlı) — 4 Aralık 2026. `PG_TEST_URL` verilirse
   (migration'ları uygulanmış, BOŞ bir yerel veritabanı; canlıya ASLA) iki
   sürücünün ortak yüzeyi gerçek sunucuda sınanır: portföyün bekçili toplu
   yazımı (`runStatements`), düşen bekçide geri sarma, Drizzle kurucusuyla
   `runBatch`, sonuç biçimi (`rows`, `numeric` metin). CI'da adres yok,
   test atlanır; birim düzeyindeki eşdeğeri tests/db-driver.test.ts.

     PG_TEST_URL=postgres://…@127.0.0.1:5432/bos_db npx tsx --test tests/db-pg-live.test.ts */

const url = process.env.PG_TEST_URL;
if (url) process.env.DATABASE_URL = url;

test("live Postgres: guarded portfolio batch commits, failing guard rolls back", { skip: !url }, async () => {
  const { db, runBatch, runStatements, dbDriver } = await import("../lib/db");
  const { users, portfolioPositions } = await import("../lib/schema");
  const write = await import("../lib/portfolio-write");
  assert.equal(dbDriver(), "pg");

  const username = `canli_test_${Date.now()}`;
  const [user] = await db.insert(users).values({ username, email: `${username}@ornek.test`, passwordHash: "x" }).returning({ id: users.id });
  const userId = user!.id;
  try {
    const rows = [
      { symbol: "NVDA", quantity: "2.5", costUsd: "100.25", boughtAt: "2026-11-01", note: null },
      { symbol: "MSFT", quantity: "1", costUsd: "400", boughtAt: "2026-11-02", note: "not" },
    ];
    const [, counted, inserted] = await runStatements([
      write.positionLockSql(userId),
      write.positionCountSql(userId),
      write.insertPositionsSql(userId, rows, 200),
    ]);
    assert.equal(Number(write.rowsOf(counted)[0]?.total ?? -1), 0);
    assert.equal(write.rowsOf(inserted).length, 2);

    const lots = await db
      .select({ id: portfolioPositions.id, quantity: portfolioPositions.quantity, costUsd: portfolioPositions.costUsd })
      .from(portfolioPositions)
      .where(eq(portfolioPositions.userId, userId))
      .orderBy(portfolioPositions.id);
    assert.equal(lots.length, 2);
    /* `numeric` iki sürücüde de METİN döner (lib/db.ts → "İKİ SÜRÜCÜ"). */
    assert.equal(typeof lots[0]!.quantity, "string");

    /* Bayat parmak iziyle hâl bekçisi sıfıra böler: silme de geri sarılmalı. */
    await assert.rejects(
      runStatements([
        write.positionLockSql(userId),
        write.deleteSymbolLotsSql(userId, "NVDA"),
        write.lotStateGuardSql(userId, "bayat-parmak-izi"),
      ]),
      (error: unknown) => write.isSaleGuardError(error),
    );
    const after = await db.select({ id: portfolioPositions.id }).from(portfolioPositions).where(eq(portfolioPositions.userId, userId));
    assert.equal(after.length, 2, "düşen bekçi silmeyi geri sarmalı");

    /* Doğru parmak iziyle aynı iş geçer. */
    await runStatements([
      write.positionLockSql(userId),
      write.lotStateGuardSql(userId, write.lotFingerprint(lots)),
      write.deleteSymbolLotsSql(userId, "NVDA"),
      write.lotCountGuardSql(userId, 1),
    ]);

    /* Drizzle kurucusuyla: select + update tek işlemde, sonuçlar sırayla. */
    const [selected, updated] = await runBatch((q) => [
      q.select({ id: portfolioPositions.id }).from(portfolioPositions).where(eq(portfolioPositions.userId, userId)).for("update"),
      q
        .update(portfolioPositions)
        .set({ quantity: sql`${portfolioPositions.quantity} + 1` })
        .where(eq(portfolioPositions.userId, userId))
        .returning({ quantity: portfolioPositions.quantity }),
    ]);
    assert.equal(selected.length, 1);
    assert.equal(Number(updated[0]!.quantity), 2);
  } finally {
    await db.delete(users).where(eq(users.id, userId));
  }
});
