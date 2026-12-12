import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { LOADER_ART } from "../components/ink/loader-art";
import { sceneForPath } from "../lib/ink/route-scenes";

test("bekleme çizimi iki dilde de hedefe aittir, diğer hedefler kısa filmi korur", () => {
  const art = (path: string | null) => LOADER_ART[sceneForPath(path)]?.src;
  assert.equal(art(null), "/art/seans-zili.webp");
  for (const prefix of ["", "/en"]) {
    assert.equal(art(prefix + "/takvim"), "/art/takvim.webp");
    assert.equal(art(prefix + "/"), "/art/seans-zili.webp");
    assert.equal(art(prefix + "/hisse/MU"), "/art/acilis-zili-wall-street.webp");
    assert.equal(art(prefix + "/piyasalar"), "/art/acilis-zili-wall-street.webp");
    assert.equal(art(prefix + "/sirketler"), "/art/sirketler.webp");
    assert.equal(art(prefix + "/hisse-secimi"), "/art/sirketler.webp");
    assert.equal(art(prefix + "/mercek/yazi"), "/art/mercek.webp");
    assert.equal(art(prefix + "/rehber"), "/art/mercek.webp");
    for (const path of ["/haberler", "/bilancolar", "/bilancolar/hafta", "/bilancolar/MU", "/ayarlar"]) {
      assert.equal(art(prefix + path), undefined);
    }
  }
});

test("WebP ölçüsü SVG ile eşleşir ve ışık saydam zemine düşmez", async () => {
  for (const art of new Set(Object.values(LOADER_ART))) {
    const image = sharp("public" + art.src);
    const { width, height, hasAlpha } = await image.metadata();
    assert.deepEqual([width, height, hasAlpha], [art.width, art.height, true], art.src);
    const alpha = await image.extractChannel("alpha").raw().toBuffer();
    for (const [x, y] of art.highlights) {
      assert.ok(x >= 0 && x < width && y >= 0 && y < height);
      assert.ok(alpha[y * width + x] >= 200, `${art.src} (${x}, ${y})`);
    }
  }
});
