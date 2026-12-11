// Mundo 2 (Jardín de Cristal) + paquete final de HUD/reacciones/portales.
//
//   npm run slice-world2
//
// Entradas (raw-assets/, fondo blanco sólido):
//   prismato-sheet-raw.png     3×4: move · attack · hurt/defeat
//   boss-reina-sheet-raw.png   4×4: move · beam · nova · hurt/defeat
//   sprites-final-pack.png     3×4: crystal_violet crystal_emerald btn_shoot btn_rainbow /
//                                   reac_crystal reac_nova reac_acid reac_eclipse /
//                                   portal_luz portal_alquimia portal_tinta prop_fountain
//   tile-crystal.jpg (suelo repetible, 2048²) y prop-crystal.png (alfa real, 2048²): los originales
// pesan ~7 MB y viven en raw-assets para no inflar la PWA; el juego usa sus WebP.
// Salidas: atlas WebP + JSON, 12 WebP sueltos, tile-crystal.webp, prop-crystal.webp y
// raw-assets/debug-world2-check.png para revisar a ojo.
//
// El paquete final usa "color a alfa" solo en el fondo exterior (flood-fill desde los bordes):
// los halos y brillos suaves conservan su transparencia y los blancos internos (reflejos) no se
// perforan porque el contorno oscuro los encierra.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sliceSheet, writeAtlas, debugImage, hue, chroma, lum } from './lib/slice-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'raw-assets');
const SPR = join(ROOT, 'public', 'assets', 'sprites');

// ---------- 1. Atlas de Prismato y de la Reina ----------
const bgLike = (r, g, b) => lum(r, g, b) > 200 && chroma(r, g, b) < 40;
const body = (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 22 && lum(r, g, b) < 170 && h > 225 && h < 320; };
const SHEETS = [
  {
    name: 'prismato', target: 190, rows: [['move', 4], ['attack', 4], ['hurt', 4]],
    // El rayo de esquirlas se recorta: el juego dispara sus propias esquirlas en el frame 3
    fx: { 'attack:2': { side: 'right', extra: 30, feather: 18 } },
  },
  {
    name: 'boss-reina', target: 300, rows: [['move', 4], ['beam', 4], ['nova', 4], ['hurt', 4]],
    // El rayo pintado se recorta cerca de la mano: el juego dibuja su propio rayo
    fx: { 'beam:1': { side: 'right', extra: 60, feather: 24 }, 'beam:2': { side: 'right', extra: 60, feather: 24 } },
  },
];
const debugs = [];
let total = 0;
for (const E of SHEETS) {
  const res = await sliceSheet({
    src: join(RAW, `${E.name}-sheet-raw.png`), rows: E.rows, grid: true,
    bgLike, body, keepComp: (c) => c.area > 90,
    target: E.target, fit: 'all', fx: E.fx, quality: 74, alphaQuality: 85,
    imageName: `${E.name}-atlas.webp`,
  });
  const last = res.meta.states.hurt;
  res.meta.states.hurt = last.slice(0, 2);
  res.meta.states.defeat = last.slice(2);
  await writeAtlas(res, join(SPR, `${E.name}-atlas.webp`), join(SPR, `${E.name}-atlas.json`));
  total += res.webp.length;
  debugs.push(await debugImage(res, E.name));
  console.log(`${E.name.padEnd(12)} ${res.meta.size.w}×${res.meta.size.h} · escala ${res.scale.toFixed(3)} · ${(res.webp.length / 1024).toFixed(1)} KB`);
}

// ---------- 2. Paquete final (12 sprites sueltos) ----------
const PACK = [
  ['crystal_violet', 160], ['crystal_emerald', 160], ['btn_shoot', 192], ['btn_rainbow', 192],
  ['reac_crystal', 256], ['reac_nova', 256], ['reac_acid', 256], ['reac_eclipse', 256],
  ['portal_luz', 320], ['portal_alquimia', 320], ['portal_tinta', 320], ['prop_fountain', 320],
];
{
  const { data: px, info } = await sharp(join(RAW, 'sprites-final-pack.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, COLS = 4, ROWS = 3;
  const cw = Math.floor(W / COLS), ch = Math.floor(H / ROWS);
  for (let k = 0; k < PACK.length; k++) {
    const [name, side] = PACK[k];
    const X0 = (k % COLS) * cw, Y0 = Math.floor(k / COLS) * ch, n = cw * ch;
    // alfa "desde blanco": cuánto se aleja el píxel del blanco puro
    const a0 = new Float32Array(n);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = ((Y0 + y) * W + X0 + x) * 3;
      a0[y * cw + x] = Math.max(255 - px[i], 255 - px[i + 1], 255 - px[i + 2]) / 255;
    }
    // Fondo exterior: flood-fill desde el borde de la celda por píxeles casi transparentes
    const ext = new Uint8Array(n), q = new Int32Array(n);
    let qh = 0, qt = 0;
    const seed = (i) => { if (!ext[i] && a0[i] < 0.55) { ext[i] = 1; q[qt++] = i; } };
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
      let a = ext[i] ? a0[i] : 1;
      if (ext[i] && a < 0.035) a = 0;                 // ruido JPEG del fondo
      const o = i * 4;
      if (a > 0) {
        for (let c = 0; c < 3; c++) {
          // des-premultiplica sobre blanco: c = 255 − (255 − c₀)/a
          out[o + c] = ext[i] ? Math.max(0, Math.min(255, Math.round(255 - (255 - px[s + c]) / a))) : px[s + c];
        }
        out[o + 3] = Math.round(a * 255);
        if (a > 0.06) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
      }
    }
    const P = 4;
    const ext2 = { left: Math.max(0, bx0 - P), top: Math.max(0, by0 - P) };
    ext2.width = Math.min(cw - 1, bx1 + P) - ext2.left + 1; ext2.height = Math.min(ch - 1, by1 + P) - ext2.top + 1;
    const buf = await sharp(out, { raw: { width: cw, height: ch, channels: 4 } }).extract(ext2)
      .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80, alphaQuality: 90, effort: 6 }).toBuffer();
    await writeFile(join(SPR, name + '.webp'), buf);
    const m = await sharp(buf).metadata();
    total += buf.length;
    debugs.push(await sharp({ create: { width: 340, height: 340, channels: 4, background: '#cfd0e6' } })
      .composite([{ input: buf, left: (340 - m.width) >> 1, top: (340 - m.height) >> 1 }]).png().toBuffer());
    console.log(`${name.padEnd(16)} ${m.width}×${m.height} ${(buf.length / 1024).toFixed(1)} KB`);
  }
}

// ---------- 3. Suelo y prop del bioma ----------
{
  const buf = await sharp(join(RAW, 'tile-crystal.jpg')).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 78, effort: 6 }).toBuffer();
  await writeFile(join(SPR, 'tile-crystal.webp'), buf);
  total += buf.length;
  console.log(`tile-crystal     512×512 ${(buf.length / 1024).toFixed(1)} KB`);
  const pb = await sharp(join(RAW, 'prop-crystal.png')).trim({ threshold: 1 })
    .resize({ width: 320, height: 320, fit: 'inside' }).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toBuffer();
  await writeFile(join(SPR, 'prop-crystal.webp'), pb);
  total += pb.length;
  const m = await sharp(pb).metadata();
  console.log(`prop-crystal     ${m.width}×${m.height} ${(pb.length / 1024).toFixed(1)} KB`);
  debugs.push(await sharp({ create: { width: 340, height: 340, channels: 4, background: '#cfd0e6' } })
    .composite([{ input: pb, left: (340 - m.width) >> 1, top: (340 - m.height) >> 1 }]).png().toBuffer());
}

// ---------- Hoja de verificación ----------
const metas = await Promise.all(debugs.map((b) => sharp(b).metadata()));
const atl = debugs.slice(0, 2), tiles = debugs.slice(2);
const AW = Math.max(metas[0].width, metas[1].width, 340 * 7);
let y = 0;
const comp = [];
for (let k = 0; k < 2; k++) { comp.push({ input: atl[k], left: 0, top: y }); y += metas[k].height + 8; }
tiles.forEach((input, k) => comp.push({ input, left: (k % 7) * 340, top: y + Math.floor(k / 7) * 340 }));
y += Math.ceil(tiles.length / 7) * 340;
await sharp({ create: { width: AW, height: y, channels: 4, background: '#ffffff' } }).composite(comp).png()
  .toFile(join(RAW, 'debug-world2-check.png'));
console.log(`Total ${(total / 1024).toFixed(1)} KB · verificación: raw-assets/debug-world2-check.png`);
