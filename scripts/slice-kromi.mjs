// Recorta y empaqueta la hoja de animación de Kromi → atlas WebP + JSON (frame-by-frame).
//
//   npm run slice-kromi
//
// Entrada: raw-assets/kromi-sheet-raw.png (6 filas: idle 6, move 6, dash 6, attack 6, hurt 5, rainbow 5;
//          textos en la franja izquierda ~9 %; fondo claro/gris con halo tipo sticker).
// Salida:  public/assets/sprites/kromi-atlas.webp + kromi-atlas.json
//          raw-assets/debug-slice-check.png (recortes sobre cuadrícula, cajas y pivotes).
//
// Pasos:
//  1. Fondo: flood-fill desde los bordes sobre píxeles claros/poco saturados. El contorno oscuro de Kromi
//     hace de muro, así que nunca se perforan los blancos internos (ojos, brillos).
//  2. Componentes conectados → se descartan motas sueltas; cada fila se parte en N frames por los N−1
//     huecos de columna más anchos (así las gotitas quedan con su frame).
//  3. Efectos pintados (bola del ataque, chorro arcoíris): se recorta lo que queda fuera del cuerpo
//     gelatinoso (columnas con verde) — el juego dibuja sus propios efectos en la dirección real.
//  4. Pivote inferior-centro del cuerpo, celdas consistentes por estado (más anchas donde haga falta),
//     escala uniforme (~200 px por celda base) y borde suavizado.
import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sliceSheet, writeAtlas, debugImage, hue, chroma, lum } from './lib/slice-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPR = join(ROOT, 'public', 'assets', 'sprites');
const DEBUG = join(ROOT, 'raw-assets', 'debug-slice-check.png');
const ROWS = [['idle', 6], ['move', 6], ['dash', 6], ['attack', 6], ['hurt', 5], ['rainbow', 5]];

const res = await sliceSheet({
  src: join(ROOT, 'raw-assets', 'kromi-sheet-raw.png'),
  rows: ROWS,
  labelFrac: 0.09,                                            // franja de textos
  bgLike: (r, g, b) => chroma(r, g, b) < 58 && lum(r, g, b) > 78,   // piedra gris + halo del sticker
  body: (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 45 && h > 115 && h < 190; },  // gelatina
  keepComp: (c) => c.area > 1500 || (c.body > 40 && c.body / c.area > 0.2),   // fuera motas de la textura
  target: 200, fit: 'first',
  // Bola del ataque y chorro arcoíris fuera (el juego dibuja sus efectos). La estela del dash 4 está
  // fundida con el cuerpo: se conserva (el animador voltea a Kromi hacia el dash: queda detrás).
  extent: true,
  imageName: 'kromi-atlas.webp',
});
await writeAtlas(res, join(SPR, 'kromi-atlas.webp'), join(SPR, 'kromi-atlas.json'));
await writeFile(DEBUG, await debugImage(res));
const { w, h } = res.meta.size;
console.log(`Atlas ${w}×${h} · escala ${res.scale.toFixed(3)} · ${(res.webp.length / 1024).toFixed(1)} KB`);
for (const [state] of ROWS) console.log(`  ${state.padEnd(8)} ${res.frames[state].length} frames · celda ${res.cells[state].w}×${res.cells[state].h}`);
console.log('Verificación:', DEBUG.replace(ROOT + '/', ''));
