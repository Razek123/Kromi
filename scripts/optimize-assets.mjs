// Optimiza el arte del juego para móvil: PNG/JPG maestros → WebP ligeros (meta: precache < 1.2 MB).
//
//   npm run optimize
//
// - Los originales en alta viven en assets-src/ (fuera de public/, no se publican). Si aún están en
//   public/assets/ (primera ejecución), el script los mueve allí antes de convertir.
// - Cada imagen se ajusta dentro de su caja (sin deformar ni agrandar) y se exporta a .webp con alfa.
//     256×256: sprites, ítems y accesorios       512×512: jefe, pedestal, logo, muro y texturas del piso
//     384×384: Kromi (se ve en grande en el Santuario)
// - Los iconos de la PWA siguen en PNG (lo exige el manifest/iOS) pero se recomprimen con paleta.
// Idempotente: se puede volver a correr cuando llegue arte nuevo.
import sharp from 'sharp';
import { readdir, mkdir, rename, stat, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, extname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const SRC = join(ROOT, 'assets-src');
const ICONS = join(PUB, 'icons');

// Caja máxima por archivo (lado mayor). Lo que no aparece usa DEFAULT_BOX.
const DEFAULT_BOX = 256;
const BOX = {
  'boss-tintero': 512, 'prop-pedestal': 512, 'logo-cartoon': 512,
  'prop-wall': 512, 'tile-grass': 512, 'tile-stone': 512,
  'kromi-idle': 384,
};
// Maestros retirados del juego (v2.3: Kromi usa el atlas kromi-atlas.webp de npm run slice-kromi;
// kromi-idle se conserva solo para la viñeta del prólogo)
const RETIRED = new Set(['kromi-attack']);
// Calidad WebP: el arte caricatura (colores planos) aguanta bien la compresión
const QUALITY = { 'tile-grass': 72, 'tile-stone': 72 };
const DEFAULT_Q = 80;

const kb = (n) => (n / 1024).toFixed(1).padStart(7) + ' KB';

async function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p)); else out.push(p);
  }
  return out;
}

// 1) Mueve los maestros PNG/JPG que sigan en public/assets → assets-src (misma estructura)
async function collectMasters() {
  for (const f of await walk(join(PUB, 'assets'))) {
    if (!/\.(png|jpe?g)$/i.test(f)) continue;
    const dest = join(SRC, relative(join(PUB, 'assets'), f));
    await mkdir(dirname(dest), { recursive: true });
    await rename(f, dest);   // un PNG nuevo en public/ reemplaza al maestro anterior
    console.log('maestro →', relative(ROOT, dest));
  }
}

// 2) Convierte cada maestro a WebP dentro de public/assets
async function convert() {
  let before = 0, after = 0;
  for (const f of await walk(SRC)) {
    if (!/\.(png|jpe?g)$/i.test(f)) continue;
    const name = basename(f, extname(f));
    if (RETIRED.has(name)) continue;
    const box = BOX[name] || DEFAULT_BOX;
    const out = join(PUB, 'assets', relative(SRC, dirname(f)), name + '.webp');
    await mkdir(dirname(out), { recursive: true });
    const buf = await sharp(f)
      .resize({ width: box, height: box, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: QUALITY[name] || DEFAULT_Q, alphaQuality: 90, effort: 6, smartSubsample: true })
      .toBuffer();
    await writeFile(out, buf);
    const { size } = await stat(f);
    const meta = await sharp(buf).metadata();
    before += size; after += buf.length;
    console.log(`${relative(ROOT, out).padEnd(44)} ${String(meta.width + '×' + meta.height).padEnd(9)} ${kb(size)} → ${kb(buf.length)}`);
  }
  return { before, after };
}

// 3) Iconos PWA: PNG con paleta (pngquant vía libimagequant)
async function icons() {
  let before = 0, after = 0;
  for (const f of await walk(ICONS)) {
    if (!f.endsWith('.png')) continue;
    const src = await readFile(f);
    if ((await sharp(src).metadata()).isPalette) { before += src.length; after += src.length; console.log(`${relative(ROOT, f).padEnd(44)} ya optimizado`); continue; }
    const buf = await sharp(src).png({ palette: true, quality: 85, effort: 10, compressionLevel: 9 }).toBuffer();
    before += src.length;
    if (buf.length < src.length) { await writeFile(f, buf); after += buf.length; } else after += src.length;
    console.log(`${relative(ROOT, f).padEnd(44)} ${''.padEnd(9)} ${kb(src.length)} → ${kb(Math.min(buf.length, src.length))}`);
  }
  return { before, after };
}

await collectMasters();
const a = await convert();
const b = await icons();
console.log(`\nArte:   ${kb(a.before)} → ${kb(a.after)}`);
console.log(`Iconos: ${kb(b.before)} → ${kb(b.after)}`);
console.log(`Total:  ${kb(a.before + b.before)} → ${kb(a.after + b.after)}`);
