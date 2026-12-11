// Recorta raw-assets/sprites-overhaul.png (hoja 4×4 con fondo transparente) en 16 WebP
// para public/assets/sprites/. Cada celda se recorta a su contenido visible (incluye el brillo
// semitransparente) y se reduce a un lado mayor según su uso en pantalla.
// Uso: npm run slice-overhaul   → también deja raw-assets/debug-overhaul-check.png
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'raw-assets/sprites-overhaul.png';
const OUT = 'public/assets/sprites';
const DEBUG = 'raw-assets/debug-overhaul-check.png';

// Orden de la hoja (fila por fila) → archivo y lado mayor en px
const NAMES = [
  ['card_triple_spit', 256], ['card_dash_explosive', 256], ['card_crystals_volatile', 256], ['card_rainbow_360', 256],
  ['card_vampire', 256], ['card_giant_proj', 256], ['card_haste', 256], ['card_shield', 256],
  ['reac_vapor', 256], ['reac_storm', 256], ['reac_solar', 256], ['btn_dash', 192],
  ['prop_barrel', 192], ['prop_barrel_broken', 192], ['item_heart', 128], ['item_essence', 128],
];
const COLS = 4, ROWS = 4;
const ALPHA_MIN = 10;   // píxeles más transparentes que esto no cuentan para el recorte
const PAD = 4;          // margen transparente alrededor del recorte
const QUALITY = 80;

mkdirSync(OUT, { recursive: true });
const img = sharp(SRC).ensureAlpha();
const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;
const cw = Math.floor(W / COLS), ch = Math.floor(H / ROWS);

// Caja del contenido visible dentro de una celda
function bbox(cx, cy) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = cy * ch; y < (cy + 1) * ch; y++) {
    for (let x = cx * cw; x < (cx + 1) * cw; x++) {
      if (data[(y * W + x) * C + 3] > ALPHA_MIN) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(cx * cw, x0 - PAD); y0 = Math.max(cy * ch, y0 - PAD);
  x1 = Math.min((cx + 1) * cw - 1, x1 + PAD); y1 = Math.min((cy + 1) * ch - 1, y1 + PAD);
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

const tiles = [];
let total = 0;
for (let i = 0; i < NAMES.length; i++) {
  const [name, side] = NAMES[i];
  const b = bbox(i % COLS, Math.floor(i / COLS));
  if (!b) { console.warn(`celda ${i} vacía (${name})`); continue; }
  const buf = await sharp(SRC).extract(b).resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: QUALITY, alphaQuality: 90, effort: 6 }).toBuffer();
  await sharp(buf).toFile(join(OUT, name + '.webp'));
  const meta = await sharp(buf).metadata();
  total += buf.length;
  tiles.push({ name, buf, w: meta.width, h: meta.height });
  console.log(`${name.padEnd(24)} ${String(meta.width).padStart(3)}×${String(meta.height).padEnd(3)} ${(buf.length / 1024).toFixed(1)} KB`);
}
console.log(`total ${(total / 1024).toFixed(1)} KB`);

// Hoja de control: cada sprite sobre fondo de cuadros, con su caja
const CELL = 280;
const checker = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CELL * 4}" height="${CELL * 4}"><defs><pattern id="p" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#ddd"/><rect width="10" height="10" fill="#bbb"/><rect x="10" y="10" width="10" height="10" fill="#bbb"/></pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`);
const comps = [];
tiles.forEach((t, i) => {
  const x = (i % 4) * CELL + Math.round((CELL - t.w) / 2), y = Math.floor(i / 4) * CELL + Math.round((CELL - t.h) / 2);
  comps.push({ input: t.buf, left: x, top: y });
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${t.w}" height="${t.h}"><rect x="0.5" y="0.5" width="${t.w - 1}" height="${t.h - 1}" fill="none" stroke="#e33" stroke-width="1"/></svg>`), left: x, top: y });
});
await sharp(checker).composite(comps).png().toFile(DEBUG);
console.log('control:', DEBUG);
