/** Depo kökünde: node .claude/skills/imagegen/webp.mjs kaynak.png bolum-adi */
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const [input, name] = process.argv.slice(2);
if (!input || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name ?? "")) {
  throw new Error("Kaynak dosya ve küçük harfli bölüm adı gerekli.");
}

const source = sharp(input);
if (!(await source.metadata()).hasAlpha) throw new Error("Şeffaf kaynak gerekli.");
const { data: alpha, info } = await source.extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
if (Math.max(alpha[0], alpha[info.width - 1], alpha.at(-1), alpha.at(-info.width)) > 2 || !alpha.includes(255)) {
  throw new Error("Görselin köşelerini ve opak alanını denetle.");
}

// Dar nesne genişletilmez. 4:3 tuvalde kenara 8 piksel güvenlik payı.
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const webp = await sharp(input)
  .resize(464, 344, { fit: "contain", background: clear, withoutEnlargement: true })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: clear })
  .webp({ quality: 88, effort: 6 })
  .toBuffer();
const { width, height, hasAlpha } = await sharp(webp).metadata();
if (width !== 480 || height !== 360 || !hasAlpha || webp.length >= 64 * 1024) {
  throw new Error("480 × 360 şeffaf WebP, 64 KiB altında olmalı.");
}
const output = `public/art/${name}.webp`;
await writeFile(output, webp, { flag: "wx" });
process.stdout.write(`${output} · ${webp.length} bayt\n`);
