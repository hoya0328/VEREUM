// One-time development helper; runtime has no Sharp dependency.
import { mkdir, copyFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require('C:/Users/letsh/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp');
const source = 'C:/Users/letsh/.codex/generated_images/01a1877c-55d2-7fd2-ad5e-ee4a0167d6bc';
const generated = { male: 'exec-11e44fce-eb52-4fc0-a42b-b7d6be09e30e.png', female: 'exec-a31f9878-fd8c-4ec7-baef-e4c9bd77480f.png' };
await mkdir('public/assets', { recursive: true });
for (const gender of ['male', 'female']) {
  const prefix = `design/assets/characters/wind-trail-${gender}`;
  await copyFile(resolve(source, generated[gender]), `${prefix}-ocean-v1.png`);
  // Tiny detached generation marks are outside the body crop. Preserve source PNGs.
  const image = sharp(`${prefix}-ocean-v1.png`), meta = await image.metadata();
  const cropped = await image.extract({ left: Math.floor(meta.width * .05), top: 0, width: meta.width - Math.floor(meta.width * .05), height: meta.height }).toBuffer();
  await sharp(cropped).trim().resize({ height: 600 }).webp({ quality: 88, alphaQuality: 100 }).toFile(`${prefix}-ocean-v1.webp`);
  await copyFile(`${prefix}-ocean-v1.webp`, `public/assets/${gender}-ocean.webp`);
  await copyFile(`${prefix}-v1.webp`, `public/assets/${gender}-base.webp`);
}
for (const [from, to] of [['knowledge-island-v1','village'],['harbor-island-v1','harbor'],['civic-island-v1','civic'],['science-island-v1','science']]) await copyFile(`design/assets/${from}.webp`, `public/assets/${to}.webp`);
console.log('Runtime assets prepared; original images retained.');
