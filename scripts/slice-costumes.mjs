// Disfraces de Kromi: recorta las 2 hojas de raw-assets/ (fondo blanco sólido, sin texto).
//
//   npm run slice-costumes
//
// Entradas:
//   costumes-portraits-raw.png  2×3: portrait_painter portrait_cyber portrait_wizard /
//                                    portrait_king portrait_crystal portrait_seraph
//   costumes-parts-raw.png      3×4: hat_beret hat_visor hat_wizard hat_crown /
//                                    hat_crystal hat_halo body_scarf body_headphones /
//                                    body_wizard_cape body_king_cape body_crystal_shoulders body_wings
// Salidas: 18 WebP en public/assets/sprites/costumes/ y raw-assets/debug-costumes-check.png
//
// Fondo: flood-fill desde los bordes de cada celda por píxeles casi blancos ("color a alfa" solo en
// ese fondo exterior). Los blancos internos (reflejos, piel del manto, marco del visor) no se perforan
// porque el contorno oscuro los encierra; los halos y brillos suaves conservan su transparencia.
import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'raw-assets');
const OUT = join(ROOT, 'public', 'assets', 'sprites', 'costumes');

const SHEETS = [
  {
    src: 'costumes-portraits-raw.png', cols: 3, rows: 2, side: 288,
    names: ['portrait_painter', 'portrait_cyber', 'portrait_wizard', 'portrait_king', 'portrait_crystal', 'portrait_seraph'],
  },
  {
    src: 'costumes-parts-raw.png', cols: 4, rows: 3, side: 256,
    names: ['hat_beret', 'hat_visor', 'hat_wizard', 'hat_crown', 'hat_crystal', 'hat_halo', 'body_scarf', 'body_headphones',
      'body_wizard_cape', 'body_king_cape', 'body_crystal_shoulders', 'body_wings'],
    // Piezas pastel sin contorno oscuro: umbral de fondo más bajo para no lavarlas
    soft: { hat_halo: 0.3, body_wings: 0.3 },
  },
];

// Recorta una celda: alfa desde blanco en el fondo exterior, opaco por dentro, caja ajustada.
function cutCell(px, W, X0, Y0, cw, ch, thr) {
  const n = cw * ch, a0 = new Float32Array(n);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = ((Y0 + y) * W + X0 + x) * 3;
    a0[y * cw + x] = Math.max(255 - px[i], 255 - px[i + 1], 255 - px[i + 2]) / 255;
  }
  const ext = new Uint8Array(n), q = new Int32Array(n);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!ext[i] && a0[i] < thr) { ext[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < cw; x++) { seed(x); seed((ch - 1) * cw + x); }
  for (let y = 0; y < ch; y++) { seed(y * cw); seed(y * cw + cw - 1); }
  while (qh < qt) {
    const i = q[qh++], x = i % cw;
    if (x > 0) seed(i - 1); if (x < cw - 1) seed(i + 1);
    if (i >= cw) seed(i - cw); if (i < n - cw) seed(i + cw);
  }
  const out = Buffer.alloc(n * 4);
  let bx0 = cw, by0 = ch, bx1 = -1, by1 = -1;
  for (let i = 0; i < n; i++) {
    const x = i % cw, y = (i / cw) | 0, s = ((Y0 + y) * W + X0 + x) * 3;
    let a = ext[i] ? a0[i] / thr : 1;               // reescala: el borde del umbral queda opaco
    if (a > 1) a = 1;
    if (ext[i] && a0[i] < 0.04) a = 0;              // ruido JPEG del fondo
    const o = i * 4;
    if (a > 0) {
      for (let c = 0; c < 3; c++) {
        // des-premultiplica sobre blanco: c = 255 − (255 − c₀)/a
        out[o + c] = ext[i] ? Math.max(0, Math.min(255, Math.round(255 - (255 - px[s + c]) / a))) : px[s + c];
      }
      out[o + 3] = Math.round(a * 255);
      if (a > 0.08) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    }
  }
  const P = 3, left = Math.max(0, bx0 - P), top = Math.max(0, by0 - P);
  return { out, ext: { left, top, width: Math.min(cw - 1, bx1 + P) - left + 1, height: Math.min(ch - 1, by1 + P) - top + 1 } };
}

await mkdir(OUT, { recursive: true });
const tiles = [];
let total = 0;
for (const S of SHEETS) {
  const { data: px, info } = await sharp(join(RAW, S.src)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, cw = Math.floor(W / S.cols), ch = Math.floor(H / S.rows);
  for (const [k, name] of S.names.entries()) {
    const X0 = (k % S.cols) * cw, Y0 = Math.floor(k / S.cols) * ch;
    const { out, ext } = cutCell(px, W, X0, Y0, cw, ch, S.soft?.[name] ?? 0.5);
    const buf = await sharp(out, { raw: { width: cw, height: ch, channels: 4 } }).extract(ext)
      .resize({ width: S.side, height: S.side, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: 82, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
    await writeFile(join(OUT, name + '.webp'), buf);
    const m = await sharp(buf).metadata();
    total += buf.length;
    tiles.push({ name, buf, w: m.width, h: m.height });
    console.log(`${name.padEnd(24)} ${String(m.width).padStart(3)}×${String(m.height).padEnd(3)} ${(buf.length / 1024).toFixed(1)} KB`);
  }
}

// ---------- Hoja de verificación: tablero + caja (rojo) + centro (azul) ----------
const C = 300, COLS = 6, rows = Math.ceil(tiles.length / COLS), DW = C * COLS, DH = C * rows;
const chk = Buffer.alloc(DW * DH * 4);
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
  const v = ((x >> 4) + (y >> 4)) % 2 ? 200 : 236, i = (y * DW + x) * 4;
  chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 10; chk[i + 3] = 255;
}
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${DW}" height="${DH}">`];
const comp = tiles.map((t, k) => {
  const cx = (k % COLS) * C, cy = Math.floor(k / COLS) * C, left = cx + ((C - t.w) >> 1), top = cy + ((C - t.h) >> 1) + 8;
  svg.push(`<rect x="${left + 0.5}" y="${top + 0.5}" width="${t.w - 1}" height="${t.h - 1}" fill="none" stroke="#FF4D6D"/>`);
  svg.push(`<circle cx="${left + t.w / 2}" cy="${top + t.h / 2}" r="3" fill="#29C5F6"/>`);
  svg.push(`<text x="${cx + 6}" y="${cy + 15}" font-size="13" font-weight="bold" font-family="sans-serif" fill="#232136">${t.name} ${t.w}×${t.h}</text>`);
  return { input: t.buf, left, top };
});
svg.push('</svg>');
comp.push({ input: Buffer.from(svg.join('')), left: 0, top: 0 });
await sharp(chk, { raw: { width: DW, height: DH, channels: 4 } }).composite(comp).png().toFile(join(RAW, 'debug-costumes-check.png'));
console.log(`Total ${(total / 1024).toFixed(1)} KB · verificación: raw-assets/debug-costumes-check.png`);
