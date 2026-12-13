import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { SECTION_ART } from "../components/brand/section-art";
import { LOADER_ART, loaderArt } from "../components/ink/loader-art";
import { sceneForPath } from "../lib/ink/route-scenes";

test("bölüm adresi verilmeyen beklemede sahnenin eski çizimi veya filmi korunur", () => {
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

test("yükleme ve bölüm başlığı alt sayfalarda ve iki dilde aynı görseli seçer", () => {
  for (const [route, file] of Object.entries(SECTION_ART)) {
    for (const path of [route, "/en" + route, route + "/detay"]) {
      assert.equal(loaderArt(sceneForPath(path), path)?.src, `/art/${file}.webp`, path);
    }
  }
  assert.equal(loaderArt("hello", "/ayarlar"), undefined);
  assert.equal(loaderArt("intro", "/temalarim"), LOADER_ART.intro);
});
