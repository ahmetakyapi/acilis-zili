import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { SECTION_ART, isSection, sectionImage } from "../components/brand/section-art";
import { BELL_BODY_PATH, BELL_CLAPPER, BELL_VIEWBOX } from "../components/brand/BellMark";

test("sekme ve başlık aynı zil gövdesini, görüş kutusunu ve tokmağı kullanır", () => {
  const svg = readFileSync("app/icon.svg", "utf8");
  assert.ok(svg.includes(`viewBox="${BELL_VIEWBOX}"`));
  assert.ok(svg.includes(`d="${BELL_BODY_PATH}"`));
  const { cx, cy, r } = BELL_CLAPPER;
  assert.ok(svg.includes(`<circle cx="${cx}" cy="${cy}" r="${r}"`));
});

test("sekme üç boyutta okunur, maske zili kesmez ve bildirim zemin taşımaz", async () => {
  const ico = readFileSync("app/favicon.ico");
  assert.equal(ico.readUInt16LE(4), 3);
  for (const [i, size] of [16, 32, 48].entries()) {
    const offset = 6 + i * 16;
    const start = ico.readUInt32LE(offset + 12);
    const image = sharp(ico.subarray(start, start + ico.readUInt32LE(offset + 8)));
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, size);
    assert.equal(info.height, size);
    assert.equal(info.channels, 4);
    // Merkez sırasındaki beyaz kubbe ve alt sıradaki pirinç tokmak.
    const center = (y: number) => (Math.floor(y * size) * size + size / 2) * 4;
    assert.ok(data[center(.33)] > 210);
    const gold = center(.85);
    assert.ok(data[gold] > data[gold + 2]);
  }
  const pixels = await sharp("public/icon-maskable-192.png").ensureAlpha().raw().toBuffer();
  let foreground = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    assert.equal(pixels[i + 3], 255);
    if (pixels[i] < 170) continue;
    foreground++;
    assert.ok(Math.hypot((i / 4) % 192 - 95.5, Math.floor(i / 768) - 95.5) < .4 * 192);
  }
  assert.ok(foreground > 192 * 192 * .1);
  const alpha = await sharp("public/badge-96.png").extractChannel("alpha").raw().toBuffer();
  assert.equal(alpha[0], 0);
  assert.equal(alpha[96 * 36 + 48], 255);
});

test("bölüm çizimleri şeffaftır ve arayüzde kullanılan en boy oranını korur", async () => {
  const sections = Object.keys(SECTION_ART).filter(isSection);
  assert.equal(sections.length, new Set(Object.values(SECTION_ART)).size);
  for (const name of sections) {
    const { src, width, height } = sectionImage(name);
    const file = readFileSync(`public${src}`);
    const dimensions = [width, height];
    const image = await sharp(file).metadata();
    assert.deepEqual([image.width, image.height], dimensions, name);
    assert.equal(image.hasAlpha, true, name);
    assert.ok(file.length < 64 * 1024, name);
  }
});

test("geri sayım zili ve README kapağı hedef boyutlarda üretilir", async () => {
  const bell = await sharp("public/art/geri-sayim.webp").metadata();
  assert.deepEqual([bell.width, bell.height, bell.hasAlpha], [480, 360, true]);
  const cover = await sharp("docs/acilis-zili.png").metadata();
  assert.deepEqual([cover.width, cover.height, cover.format], [1200, 630, "png"]);
});
