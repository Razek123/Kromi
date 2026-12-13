#!/usr/bin/env node
// v1.0 — Máscaras de cuerpo para el teñido de gelatina (npm run build-masks).
//
// Por qué: un umbral HSL global no separa las sombras cian/turquesa del cuerpo de Kromi (173°–195°) de los
// cristales cian del Caballero Cristal o del visor/casco de Astro Prisma, y deja aros verdosos en los bordes
// suavizados. Aquí se calcula, en build y por cuadro, una máscara 0–255 de "cuánto es gelatina" cada píxel:
//
//   1. Barreras: contorno oscuro (L < 24 %) o transparente (alfa < 20) → pared infranqueable.
//   2. Semillas: solo menta inequívoca del cuerpo (tono 132°–168°, S ≥ 26 %, L 30 %–84 %).
//   3. Relleno 4-conexo desde las semillas por gelatina y sus sombras/rebotes turquesa (tono 110°–202°,
//      S ≥ 10 %) y reflejos internos claros (L ≥ 75 %) rodeados de cuerpo; para en contornos y en colores
//      cálidos o ajenos (rojo, dorado, morado, naranja). Solo quedan las regiones del cuerpo: la mayor y las
//      grandes partidas por collar, visor o sombrero (panza baja de Astro, base de Cristal…).
//   4. Protecciones dentro del cuerpo → 0: mejillas rosadas/rojas, ojos/boca oscuros, brillos blancos puros
//      (L > 91 % y S < 14 %) y el resplandor de la boca abierta en las poses de Ulti.
//   5. Anti-halo: 1 px de transición alrededor del cuerpo (sin invadir ropa) con peso 0,4–1,0.
//
// Salida (al lado de cada atlas): kromi-costumes-atlas-mask.webp, season-costumes-atlas-mask.webp y
// kromi-fluid-atlas-mask.webp (gris sin pérdida, mismo tamaño que el atlas).
// Verificación: raw-assets/debug-tint-check.png → los 8 disfraces teñidos en Fresa Coral y Obsidiana Ámbar
// sobre gris medio (fila de arriba: idle; abajo: Ulti), con el mismo recoloreado que usa el juego.
import sharp from 'sharp';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { recolorMasked } from '../src/render/jellyMask.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPR = path.join(ROOT, 'public/assets/sprites');
const RAW = path.join(ROOT, 'raw-assets');

const T = {
  wallL: 0.24, wallA: 20,
  seed: { h0: 132, h1: 168, s: 0.26, l0: 0.30, l1: 0.84 },
  grow: { h0: 110, h1: 202, s: 0.10, lightL: 0.75, glassL: 0.72 },
  keepFrac: 0.12,          // regiones del cuerpo partidas: ≥ 12 % del área de la mayor
  topFrac: 0.006,          // …o ≥ 0,6 % si asoman por arriba (coronilla cortada por casco o corona)
  white: { l: 0.91, s: 0.14 },
  rim: 7,                  // px de rebote turquesa claro que se aceptan junto al cuerpo
};

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = 60 * (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return [h, s, l];
}

// Máscara de un cuadro (W×H, RGBA). mouth: {x, y} centro de la boca abierta (opcional).
export function frameMask(px, W, H, mouth = null) {
  const N = W * H, H_ = new Float32Array(N), S_ = new Float32Array(N), L_ = new Float32Array(N);
  const wall = new Uint8Array(N), seed = new Uint8Array(N), growable = new Uint8Array(N), light = new Uint8Array(N), glass = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    const i = p * 4;
    if (px[i + 3] < T.wallA) { wall[p] = 1; continue; }
    const [h, s, l] = hsl(px[i], px[i + 1], px[i + 2]);
    H_[p] = h; S_[p] = s; L_[p] = l;
    if (l < T.wallL) { wall[p] = 1; continue; }
    if (h >= T.seed.h0 && h <= T.seed.h1 && s >= T.seed.s && l >= T.seed.l0 && l <= T.seed.l1) seed[p] = 1;
    // turquesa muy claro (vidrio del casco, cristales pálidos) no hace crecer: solo entra si queda encerrado
    const pale = h > 172 && l >= T.grow.glassL;
    if (h >= T.grow.h0 && h <= T.grow.h1 && s >= T.grow.s && !pale) growable[p] = 1;
    if (pale && h <= T.grow.h1 && s >= T.grow.s && !(l > T.white.l && s < T.white.s)) glass[p] = 1;
    else if (l >= T.grow.lightL && (s < 0.35 || (h >= 70 && h <= 215))) light[p] = 1;   // reflejo claro (no un dorado vivo)
  }
  // 3) relleno 4-conexo desde las semillas por píxeles "crecibles"; regiones etiquetadas
  const lab = new Int32Array(N), stack = new Int32Array(N);
  const regions = [];   // [área, x0, y0, x1, y1]
  for (let p0 = 0; p0 < N; p0++) {
    if (!seed[p0] || lab[p0]) continue;
    const id = regions.length + 1;
    let top = 0, area = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    lab[p0] = id; stack[top++] = p0;
    while (top) {
      const p = stack[--top], x = p % W, y = (p - x) / W;
      area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && !lab[p - 1] && (growable[p - 1] || seed[p - 1])) { lab[p - 1] = id; stack[top++] = p - 1; }
      if (x < W - 1 && !lab[p + 1] && (growable[p + 1] || seed[p + 1])) { lab[p + 1] = id; stack[top++] = p + 1; }
      if (y > 0 && !lab[p - W] && (growable[p - W] || seed[p - W])) { lab[p - W] = id; stack[top++] = p - W; }
      if (y < H - 1 && !lab[p + W] && (growable[p + W] || seed[p + W])) { lab[p + W] = id; stack[top++] = p + W; }
    }
    regions.push([area, x0, y0, x1, y1]);
  }
  const m = new Float32Array(N);
  if (!regions.length) return toBytes(m);
  // el resplandor de la boca abierta: la región que contiene el centro de la boca (o su vecindad) no es cuerpo
  const drop = new Uint8Array(regions.length + 1);
  if (mouth) {
    const R = 6;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = Math.round(mouth.x) + dx, y = Math.round(mouth.y) + dy;
      if (x >= 0 && y >= 0 && x < W && y < H && lab[y * W + x]) drop[lab[y * W + x]] = 1;
    }
  }
  let big = -1;
  regions.forEach((r, i) => { if (!drop[i + 1] && (big < 0 || r[0] > regions[big][0])) big = i; });
  if (big < 0) return toBytes(m);
  const B = regions[big];
  const keep = new Uint8Array(regions.length + 1);
  regions.forEach((r, i) => {
    if (drop[i + 1]) return;
    // la mayor, y las grandes (cuerpo partido por collar/visor/sombrero) que caen bajo el ancho del cuerpo
    const cx = (r[1] + r[3]) / 2;
    const under = cx >= B[1] - 4 && cx <= B[3] + 4, onTop = r[4] <= B[2] + (B[4] - B[2]) * 0.35;
    keep[i + 1] = i === big || (under && (r[0] >= B[0] * T.keepFrac || (onTop && r[0] >= B[0] * T.topFrac))) ? 1 : 0;
  });
  const body = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (lab[p] && keep[lab[p]]) body[p] = 1;
  // turquesa muy claro pegado al cuerpo (rebote de luz de la base y los bordes): entra solo hasta T.rim px
  // desde la gelatina; el vidrio del casco o un cristal pálido, que se alejan mucho más, quedan fuera
  {
    let front = [];
    for (let p = 0; p < N; p++) if (body[p]) front.push(p);
    for (let step = 0; step < T.rim && front.length; step++) {
      const next = [];
      for (const p of front) {
        const x = p % W;
        for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
          if (q < 0 || q >= N || body[q] || !glass[q]) continue;
          body[q] = 3; next.push(q);
        }
      }
      front = next;
    }
  }
  // reflejos claros encerrados por el cuerpo (≥ 5 de 8 vecinos ya son cuerpo), unas pasadas
  for (let pass = 0; pass < 6; pass++) {
    let added = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const p = y * W + x;
      if (body[p] || !light[p]) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && body[p + dy * W + dx]) n++;
      if (n >= 5) { body[p] = 2; added++; }
    }
    if (!added) break;
  }
  // boca abierta: su pared interior verde-menta/lima (fuera del vórtice central) sí es gelatina
  if (mouth) {
    const R = mouth.r || 30;
    for (let p = 0; p < N; p++) {
      if (body[p] || wall[p]) continue;
      const x = p % W, y = (p - x) / W, dist = Math.hypot(x - mouth.x, y - mouth.y);
      if (dist < R * 0.45 || dist > R * 1.35) continue;
      // reborde lima/menta de la cavidad, iluminado por el vórtice (el centro arcoíris no se toca)
      const h = H_[p], s = S_[p], l = L_[p];
      if (h >= 95 && h <= 178 && s >= 0.3 && l >= 0.3 && l <= 0.86) body[p] = 4;
    }
  }
  for (let p = 0; p < N; p++) {
    if (!body[p]) continue;
    const h = H_[p], s = S_[p], l = L_[p];
    // 4) protecciones: mejillas, ojos/boca oscuros, brillo blanco puro
    if (((h < 35 || h > 315) && s > 0.2) || l < T.wallL || (l > T.white.l && s < T.white.s)) continue;
    m[p] = 1;
  }
  // 5) anti-halo: 1 px de transición alrededor del cuerpo, sin invadir ropa (cálidos/morados vivos)
  const ring = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (m[p] > 0 || body[p] || px[p * 4 + 3] < T.wallA) continue;
    let near = false;
    if (x > 0 && m[p - 1] === 1) near = true; else if (x < W - 1 && m[p + 1] === 1) near = true;
    else if (y > 0 && m[p - W] === 1) near = true; else if (y < H - 1 && m[p + W] === 1) near = true;
    if (!near) continue;
    const h = H_[p], s = S_[p], l = L_[p];
    const warm = s > 0.25 && (h < 90 || h > 215);
    if (warm || (l > T.white.l && s < T.white.s)) continue;
    // más verde/turquesa → más peso; contorno oscuro suavizado → poco
    const green = s < 0.06 ? 0 : Math.max(0, 1 - Math.abs(h - 160) / 60);
    const dark = l < 0.3 ? (l - 0.12) / 0.18 : 1;
    ring[p] = Math.max(0.4, Math.min(1, green)) * Math.max(0, Math.min(1, dark));
  }
  for (let p = 0; p < N; p++) if (ring[p] > 0) m[p] = ring[p] >= 0.4 ? ring[p] : 0;
  return toBytes(m);
}
const toBytes = (m) => Uint8Array.from(m, (v) => Math.round(v * 255));

// Recorre un atlas: frames = [{ x, y, w, h, mouth? }] → máscara del atlas entero (W×H, 1 canal)
async function buildAtlas(name, frames) {
  const file = path.join(SPR, name + '.webp');
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height);
  for (const f of frames) {
    const px = Buffer.alloc(f.w * f.h * 4);
    for (let y = 0; y < f.h; y++) data.copy(px, y * f.w * 4, ((f.y + y) * info.width + f.x) * 4, ((f.y + y) * info.width + f.x + f.w) * 4);
    const m = frameMask(px, f.w, f.h, f.mouth);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) out[(f.y + y) * info.width + f.x + x] = m[y * f.w + x];
  }
  const dst = path.join(SPR, name + '-mask.webp');
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } }).webp({ lossless: true }).toFile(dst);
  return { atlas: data, info, mask: out, dst };
}

const json = async (n) => JSON.parse(await readFile(path.join(SPR, n + '.json'), 'utf8'));
const rect = (f, mouth) => ({ x: f.x, y: f.y, w: f.w, h: f.h, mouth });

const built = {};
for (const name of ['kromi-costumes-atlas', 'season-costumes-atlas']) {
  const meta = await json(name);
  const frames = [];
  for (const states of Object.values(meta.costumes)) {
    for (const [st, list] of Object.entries(states)) {
      if (st === 'portrait') continue;   // el retrato del Vestidor no se tiñe
      for (const f of list) frames.push(rect(f));
    }
  }
  built[name] = { meta, ...(await buildAtlas(name, frames)) };
  console.log(`✓ ${name}-mask.webp · ${frames.length} cuadros`);
}
{
  const meta = await json('kromi-fluid-atlas');
  const frames = [];
  for (const states of Object.values(meta.rows)) {
    for (const list of Object.values(states)) {
      for (const f of list) frames.push(rect(f, f.mouthX !== undefined ? { x: f.anchorX + f.mouthX, y: f.anchorY + f.mouthY, r: f.bw * 0.3 } : null));
    }
  }
  built['kromi-fluid-atlas'] = { meta, ...(await buildAtlas('kromi-fluid-atlas', frames)) };
  console.log(`✓ kromi-fluid-atlas-mask.webp · ${frames.length} cuadros`);
}

// ---------- raw-assets/debug-tint-check.png ----------
// Paleta: las mismas gelatinas del juego (customization.js necesita un localStorage: se simula vacío).
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.addEventListener ??= () => {};
globalThis.document ??= { hidden: false };
const { JELLY, jellyPalette } = await import('../src/customization.js');
const jellies = ['coral', 'obsidiana_ambar'].map((id) => JELLY.find((j) => j.id === id));
const COS = [
  ['kromi-costumes-atlas', 'painter'], ['kromi-costumes-atlas', 'cyber'], ['kromi-costumes-atlas', 'wizard'],
  ['kromi-costumes-atlas', 'king'], ['kromi-costumes-atlas', 'crystal'], ['kromi-costumes-atlas', 'seraph'],
  ['season-costumes-atlas', 'astro'], ['season-costumes-atlas', 'arkaden'],
];
const CW = 200, CH = 200, rows = [];
const cut = (b, f) => {
  const px = Buffer.alloc(f.w * f.h * 4), mk = new Uint8Array(f.w * f.h);
  for (let y = 0; y < f.h; y++) {
    b.atlas.copy(px, y * f.w * 4, ((f.y + y) * b.info.width + f.x) * 4, ((f.y + y) * b.info.width + f.x + f.w) * 4);
    for (let x = 0; x < f.w; x++) mk[y * f.w + x] = b.mask[(f.y + y) * b.info.width + f.x + x];
  }
  return { px, mk };
};
const cells = [];
// filas: [idle, rainbow] × [original, coral, obsidiana] ; columnas: 8 disfraces (+ fluido mouth del mismo disfraz)
const variants = [null, ...jellies];
for (let vi = 0; vi < variants.length; vi++) {
  for (const [stI, st] of ['idle', 'rainbow', 'fluid'].entries()) {
    COS.forEach(([sheet, id], ci) => {
      let b, f;
      if (st === 'fluid') { b = built['kromi-fluid-atlas']; f = b.meta.rows[id]?.mouth?.[0] || b.meta.rows[id]?.run_lean?.[0]; }
      else { b = built[sheet]; f = b.meta.costumes[id][st][0]; }
      if (!f) return;
      const { px, mk } = cut(b, f);
      const J = variants[vi];
      if (J) recolorMasked(px, mk, jellyPalette(J));
      const s = Math.min(1, (CW - 8) / f.w, (CH - 8) / f.h);
      cells.push({ px, w: f.w, h: f.h, s, left: ci * CW, top: (vi * 3 + stI) * CH });
    });
  }
}
const W = CW * COS.length, H = CH * variants.length * 3;
const comps = await Promise.all(cells.map(async (c) => ({
  input: await sharp(c.px, { raw: { width: c.w, height: c.h, channels: 4 } }).resize(Math.round(c.w * c.s), Math.round(c.h * c.s)).png().toBuffer(),
  left: c.left + Math.round((CW - c.w * c.s) / 2), top: c.top + Math.round((CH - c.h * c.s) / 2),
})));
await mkdir(RAW, { recursive: true });
const dbg = path.join(RAW, 'debug-tint-check.png');
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 128, g: 128, b: 128, alpha: 1 } } })
  .composite(comps).png().toFile(dbg);
console.log(`✓ ${path.relative(ROOT, dbg)} (filas: original · Fresa Coral · Obsidiana Ámbar; idle / Ulti / Ulti fluida)`);
