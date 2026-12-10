// Recorta y empaqueta las 4 hojas de animación de enemigos → atlas WebP + JSON (frame-by-frame).
//
//   npm run slice-enemies
//
// Entradas (raw-assets/, fondo blanco sólido, sin textos, filas de 4 cuadros):
//   gotero-sheet-raw.png        move · attack · hurt/defeat
//   manchador-sheet-raw.png     move · attack · hurt/defeat
//   bruto-sheet-raw.png         move · attack · hurt/defeat
//   boss-tintero-sheet-raw.png  move · slam · barrage · hurt/defeat
// La última fila se parte en hurt (cuadros 1–2: golpe y mareo) y defeat (3–4: salpicadura y charco).
// Salidas: public/assets/sprites/<nombre>-atlas.webp + .json y raw-assets/debug-enemies-check.png.
// Mismo algoritmo que slice-kromi (scripts/lib/slice-core.mjs). Los proyectiles pintados (bola del
// Manchador, chorro de la ráfaga del Tintero) se recortan: el juego dispara los suyos en el frame 3.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sliceSheet, writeAtlas, debugImage, hue, chroma, lum } from './lib/slice-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'raw-assets');
const SPR = join(ROOT, 'public', 'assets', 'sprites');
const DEBUG = join(RAW, 'debug-enemies-check.png');

const ENEMIES = [
  { name: 'gotero', target: 160, rows: [['move', 4], ['attack', 4], ['hurt', 4]] },
  {
    name: 'manchador', target: 180, rows: [['move', 4], ['attack', 4], ['hurt', 4]],
    // La bola escupida está unida a la boca por el chorro: corte manual justo después de los labios
    fx: { 'attack:2': { side: 'right', cutAt: 0.755, feather: 10 }, 'attack:3': { detach: true, detachGap: 3, feather: 0 } },
  },
  { name: 'bruto', target: 200, rows: [['move', 4], ['attack', 4], ['hurt', 4]] },
  {
    name: 'boss-tintero', target: 280, rows: [['move', 4], ['slam', 4], ['barrage', 4], ['hurt', 4]],
    fx: { 'barrage:1': { side: 'right', detach: true, detachGap: 12 }, 'barrage:2': { side: 'right', detach: true, detachGap: 12, extra: 40 } },
  },
];

// Fondo blanco (con ruido JPEG); cuerpo = tinta morada/índigo
const bgLike = (r, g, b) => lum(r, g, b) > 185 && chroma(r, g, b) < 45;
const body = (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 22 && lum(r, g, b) < 190 && h > 225 && h < 320; };

const debugs = [];
let total = 0;
for (const E of ENEMIES) {
  const res = await sliceSheet({
    src: join(RAW, `${E.name}-sheet-raw.png`), rows: E.rows,
    bgLike, body, keepComp: (c) => c.area > 90,     // sudor, chispas y estrellitas se quedan; ruido JPEG fuera
    target: E.target, fit: 'all', fx: E.fx, quality: 74, alphaQuality: 85,
    imageName: `${E.name}-atlas.webp`,
  });
  // hurt (golpe, mareo) + defeat (salpicadura, charco)
  const last = res.meta.states.hurt;
  res.meta.states.hurt = last.slice(0, 2);
  res.meta.states.defeat = last.slice(2);
  await writeAtlas(res, join(SPR, `${E.name}-atlas.webp`), join(SPR, `${E.name}-atlas.json`));
  total += res.webp.length;
  debugs.push(await debugImage(res, E.name));
  const big = Math.max(...Object.values(res.cells).map((c) => Math.max(c.w, c.h)));
  console.log(`${E.name.padEnd(13)} ${res.meta.size.w}×${res.meta.size.h} · escala ${res.scale.toFixed(3)} · celda máx ${big} px · ${(res.webp.length / 1024).toFixed(1)} KB`);
}

// Hoja de verificación: los 4 atlas apilados
const metas = await Promise.all(debugs.map((b) => sharp(b).metadata()));
const W = Math.max(...metas.map((m) => m.width)), H = metas.reduce((a, m) => a + m.height + 8, 0);
let y = 0;
const comp = debugs.map((input, k) => { const c = { input, left: 0, top: y }; y += metas[k].height + 8; return c; });
await sharp({ create: { width: W, height: H, channels: 4, background: '#ffffff' } }).composite(comp).png().toFile(DEBUG);
console.log(`Total ${(total / 1024).toFixed(1)} KB · verificación: ${DEBUG.replace(ROOT + '/', '')}`);
