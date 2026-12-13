// v1.0 — Recorte y empaquetado de las 7 hojas nuevas (Ulti limpia, movimiento fluido, Santuario Vivo y
// Mundo 3) → 3 atlases WebP + JSON y una hoja de verificación sobre tablero.
//
//   npm run slice-v1
//
// Entradas (raw-assets/, fondo blanco sólido, sin texto ni rejilla):
//   kromi-ult-mouth-raw.png        3×6 · 9 pares [inhale, mouth] (none painter cyber / wizard king crystal / seraph astro arkaden)
//   kromi-motion-extra-1-raw.png   4×6 · none painter cyber wizard × run_lean leap_up air_apex dive_fall brake_skid shot_recoil
//   kromi-motion-extra-2-raw.png   5×6 · king crystal seraph astro arkaden × (mismas columnas)
//   sanctuary-npcs-anim-raw.png    4×5 · brush_elder mini_slimes prism_flower crystal_owl × breathe takeoff hop wave celebrate
//   world3-enemies-anim-raw.png    3×6 · escudero_bisel tejedor_cromatico cazador_relampago × move_a move_b telegraph attack special defeat
//   world3-boss-monocromo-raw.png  2×4 · hover_a hover_b hammer_windup hammer_slam / dash barrier stunned defeat
//   world3-base-poses-raw.png      4×3 · (OPCIONAL) col 2 de filas 1–3 = hurt de los 3 enemigos; fila 4 = spear_summon golden_forge phase3_cracked
//     Si falta la hoja 7: hurt = move_a (el motor le pone el destello blanco), spear_summon = hover_b,
//     golden_forge = barrier, phase3_cracked = defeat (armadura agrietada con vórtice).
// Salidas (public/assets/sprites/):
//   kromi-fluid-atlas.webp/.json    { refSide, rows: { none: { inhale: [f], mouth: [f], run_lean: [f], … } } }
//   sanctuary-npcs-atlas.webp/.json { chars: { npc_brush_elder: { breathe: [f], … } } }
//   world3-atlas.webp/.json         { chars: { escudero_bisel: { states: { move: [a, b], … } }, lord_monocromo: {…} } }
//   raw-assets/debug-v1-sprites-check.png (tablero + cajas + pivotes + boca)
//
// Algoritmo:
//  1. Fondo: flood-fill desde los bordes EXTERIORES por píxeles claros y casi grises. El contorno oscuro hace
//     de muro: ojos, brillos blancos, el casco transparente de Astro y el resplandor interior de la boca nunca
//     se perforan (están encerrados). Solo se vacían huecos encerrados muy concretos: el interior del halo del
//     Serafín (borde de color, sin contorno) y los huecos grandes de fondo entre brazos/capa (borde oscuro,
//     blanco puro y grandes). Dos pasadas comen el antialias gris pegado al fondo (sin halos blancos).
//  2. Filas por huecos horizontales; columnas por huecos verticales dentro de la fila (si se tocan, rejilla
//     uniforme). Cada pieza suelta (gotitas, chispas, estelas) va a la celda de su centroide.
//  3. Pivote inferior-centro: x = centro de la gelatina (Kromi) o del cuerpo; y = base del cuerpo.
//  4. Escala uniforme por hoja: √(área de gelatina) mediana de cada hoja de Kromi se iguala a REF_SIDE,
//     así todas las poses (y las 3 hojas) miden lo mismo en pantalla.
import sharp from 'sharp';
import { writeFile, mkdir, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hue, chroma, lum } from './lib/slice-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'raw-assets');
const OUT = join(ROOT, 'public', 'assets', 'sprites');
const DEBUG = join(RAW, 'debug-v1-sprites-check.png');
const PAD = 3, GAP = 2;
// Tamaño de referencia de Kromi en el atlas: raíz del ÁREA de gelatina (se conserva con el squash & stretch,
// a diferencia del ancho): la mediana de cada hoja se iguala a REF_SIDE px.
const REF_SIDE = 90;

const exists = (p) => access(p).then(() => true, () => false);
const bgLike = (r, g, b) => lum(r, g, b) > 196 && chroma(r, g, b) < 30;
const edgeLike = (r, g, b) => lum(r, g, b) > 150 && chroma(r, g, b) < 26;
const isWhite = (r, g, b) => lum(r, g, b) > 228 && chroma(r, g, b) < 20;
const isMint = (r, g, b) => { const h = hue(r, g, b); return chroma(r, g, b) > 40 && h > 120 && h < 185 && lum(r, g, b) > 80; };

// ---------------------------------------------------------------------------------------------------
// Lectura y segmentación de una hoja
// o = { file, rows, cols, ringRows: [índices de fila con halo], body(r,g,b) → cuerpo para el pivote }
async function segment(o) {
  const { data: px, info } = await sharp(join(RAW, o.file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const at = (i) => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
  const nb = (i, fn) => { const x = i % W; if (x > 0) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };

  // 1. Fondo exterior
  const bg = new Uint8Array(N), q = new Int32Array(N);
  let qh = 0, qt = 0;
  const seed = (i) => { if (!bg[i] && bgLike(...at(i))) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (qh < qt) nb(q[qh++], seed);

  // Filas aproximadas (para saber si un hueco cae en una fila con halo)
  const rowOn = new Int32Array(H);
  for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) if (!bg[y * W + x]) n++; rowOn[y] = n; }
  const rowRuns = splitRuns(rowOn, 0, H, o.rows, 30, 2);
  const rowOf = (y) => rowRuns.findIndex(([a, b]) => y >= a - 20 && y <= b + 20);

  // Huecos encerrados de fondo
  let holesRing = 0, holesBig = 0;
  {
    const hl = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (bg[s] || hl[s] || !isWhite(...at(s))) continue;
      const pix = [s]; hl[s] = 1;
      let tot = 0, dark = 0, col = 0, mint = 0, sc = 0;
      for (let k = 0; k < pix.length; k++) {
        const p = pix[k];
        sc += chroma(...at(p));
        nb(p, (j) => {
          if (hl[j]) return;
          if (!bg[j] && isWhite(...at(j))) { hl[j] = 1; pix.push(j); return; }
          if (bg[j]) return;
          tot++;
          const c = at(j), l = lum(...c), ch = chroma(...c);
          if (l < 110) dark++; else if (isMint(...c)) mint++; else if (ch > 24) col++;
        });
      }
      const area = pix.length, fd = tot ? dark / tot : 0, fc = tot ? col / tot : 0, fm = tot ? mint / tot : 0, chr = sc / area;
      const r = rowOf((pix[0] / W) | 0);
      const ring = (o.ringRows || []).includes(r) && area >= 260 && fd < 0.05 && fc >= 0.45 && fm < 0.2 && chr < 12;
      const big = area >= (o.bigHole ?? 2600) && fd >= 0.35 && fm < 0.15 && chr < 8;
      if (ring || big) { for (const p of pix) bg[p] = 1; if (ring) holesRing++; else holesBig++; }
    }
  }
  // Antialias gris pegado al fondo
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (let i = 0; i < N; i++) {
      if (bg[i] || !edgeLike(...at(i))) continue;
      let t = false; nb(i, (j) => { if (bg[j]) t = true; });
      if (t) add.push(i);
    }
    for (const i of add) bg[i] = 1;
  }

  // Componentes (sin motas)
  const lab = new Int32Array(N), comps = [null];
  for (let s = 0; s < N; s++) {
    if (bg[s] || lab[s]) continue;
    const id = comps.length;
    let area = 0, sx = 0, sy = 0, minX = W, maxX = 0, minY = H, maxY = 0;
    qh = qt = 0; q[qt++] = s; lab[s] = id;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i / W) | 0;
      area++; sx += x; sy += y;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      nb(i, (j) => { if (!bg[j] && !lab[j]) { lab[j] = id; q[qt++] = j; } });
    }
    comps.push({ id, area, cx: sx / area, cy: sy / area, minX, maxX, minY, maxY, keep: area >= 30 });
  }
  const fg = (i) => !bg[i] && comps[lab[i]].keep;

  // 2. Filas y columnas
  const rn = new Int32Array(H);
  for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) if (fg(y * W + x)) n++; rn[y] = n; }
  let rows = splitRuns(rn, 0, H, o.rows, 30, 2);
  if (rows.length !== o.rows) rows = uniform(0, H, o.rows);
  const cells = [];
  for (let r = 0; r < o.rows; r++) {
    const [y0, y1] = rows[r];
    const cn = new Int32Array(W);
    for (let x = 0; x < W; x++) { let n = 0; for (let y = y0; y <= y1; y++) if (fg(y * W + x)) n++; cn[x] = n; }
    let cols = splitRuns(cn, 0, W, o.cols, 24, 2);
    if (cols.length !== o.cols) cols = uniform(0, W, o.cols);
    const mids = cols.map(([a, b]) => (a + b) / 2);
    const owner = new Map();
    for (const c of comps) {
      if (!c || !c.keep || c.cy < y0 - 4 || c.cy > y1 + 4) continue;
      let best = 0, bd = Infinity;
      for (let k = 0; k < o.cols; k++) { const d = Math.abs(c.cx - mids[k]); if (d < bd) { bd = d; best = k; } }
      owner.set(c.id, best);
    }
    for (let k = 0; k < o.cols; k++) {
      const ids = [...owner].filter(([, v]) => v === k).map(([id]) => id);
      let minX = W, maxX = 0, minY = H, maxY = 0, main = null;
      for (const id of ids) {
        const c = comps[id];
        minX = Math.min(minX, c.minX); maxX = Math.max(maxX, c.maxX); minY = Math.min(minY, c.minY); maxY = Math.max(maxY, c.maxY);
        if (!main || c.area > main.area) main = c;
      }
      if (!main) throw new Error(`${o.file}: celda vacía fila ${r} col ${k}`);
      // Pivote: columnas de "cuerpo" (gelatina o lo que diga o.body) dentro del componente mayor
      const body = o.body || (() => true);
      const gc = new Int32Array(maxX - minX + 1);
      let bottom = 0, top = H, ga = 0;
      for (let y = main.minY; y <= main.maxY; y++) for (let x = main.minX; x <= main.maxX; x++) {
        const i = y * W + x;
        if (lab[i] !== main.id || !body(...at(i))) continue;
        gc[x - minX]++; ga++;
        if (y > bottom) bottom = y; if (y < top) top = y;
      }
      let gmax = 0; for (const v of gc) gmax = Math.max(gmax, v);
      let mL = -1, mR = -1;
      for (let x = 0; x < gc.length; x++) if (gmax && gc[x] >= gmax * 0.3) { if (mL < 0) mL = x; mR = x; }
      if (mL < 0) { mL = main.minX - minX; mR = main.maxX - minX; bottom = main.maxY; top = main.minY; }
      if (!o.body) bottom = main.maxY;
      cells.push({ r, k, ids, minX, maxX, minY, maxY, ax: minX + (mL + mR) / 2, ay: bottom + 3, bw: mR - mL + 1, ga, topY: top, mainId: main.id });
    }
  }
  console.log(`${o.file}: ${W}×${H} · ${cells.length} cuadros · huecos de halo ${holesRing} · huecos de fondo ${holesBig}`);
  return { px, W, H, N, bg, lab, comps, cells, at };
}

function splitRuns(counts, from, to, parts, minRun, thr) {
  const runs = [];
  let s = -1;
  for (let k = from; k <= to; k++) {
    const on = k < to && counts[k] > thr;
    if (on && s < 0) s = k;
    if (!on && s >= 0) { if (k - s >= minRun) runs.push([s, k - 1]); s = -1; }
  }
  while (runs.length > parts) {
    let bi = 0, bg = Infinity;
    for (let k = 0; k < runs.length - 1; k++) { const g = runs[k + 1][0] - runs[k][1]; if (g < bg) { bg = g; bi = k; } }
    runs.splice(bi, 2, [runs[bi][0], runs[bi + 1][1]]);
  }
  return runs;
}
const uniform = (a, b, n) => Array.from({ length: n }, (_, k) => [a + Math.round(((b - a) * k) / n), a + Math.round(((b - a) * (k + 1)) / n) - 1]);

// Boca abierta: centro de la cavidad granate (con el resplandor dentro) dentro de la gelatina. Se toma el
// punto medio de los percentiles 10–90 de los píxeles de cavidad (robusto a dientes, lengua y mejillas).
function mouthOf(S, c) {
  const { W, at, lab } = S;
  const xs = [], ys = [];
  const gx0 = c.ax - c.bw * 0.55, gx1 = c.ax + c.bw * 0.6;
  for (let y = c.minY; y <= c.maxY; y++) for (let x = c.minX; x <= c.maxX; x++) {
    const i = y * W + x;
    if (!c.ids.includes(lab[i]) || x < gx0 || x > gx1 || y < c.ay - c.bw * 0.68) continue;   // bajo los ojos (sin sombrero/capa)
    const [r, g, b] = at(i), h = hue(r, g, b), l = lum(r, g, b), ch = chroma(r, g, b);
    if (l < 120 && ch > 28 && (h > 290 || h < 25)) { xs.push(x); ys.push(y); }
  }
  if (xs.length < 40) return null;
  const pc = (a, p) => { const s = [...a].sort((u, v) => u - v); return s[Math.floor((s.length - 1) * p)]; };
  const bx0 = pc(xs, 0.04), bx1 = pc(xs, 0.96), by0 = pc(ys, 0.04), by1 = pc(ys, 0.96);
  // Núcleo del resplandor (vórtice blanco) dentro de la cavidad: el componente claro más grande
  const w = bx1 - bx0 + 1, h = by1 - by0 + 1, core = new Uint8Array(w * h);
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * W + x;
    if (c.ids.includes(lab[i]) && lum(...at(i)) > 232) core[(y - by0) * w + (x - bx0)] = 1;
  }
  let best = null;
  const seen = new Uint8Array(core.length);
  for (let s0 = 0; s0 < core.length; s0++) {
    if (!core[s0] || seen[s0]) continue;
    const st = [s0]; seen[s0] = 1; let n = 0, sx = 0, sy = 0;
    while (st.length) {
      const p = st.pop(), x = p % w, y = (p / w) | 0; n++; sx += x; sy += y;
      if (x > 0 && core[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; st.push(p - 1); }
      if (x < w - 1 && core[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; st.push(p + 1); }
      if (y > 0 && core[p - w] && !seen[p - w]) { seen[p - w] = 1; st.push(p - w); }
      if (y < h - 1 && core[p + w] && !seen[p + w]) { seen[p + w] = 1; st.push(p + w); }
    }
    // el vórtice es grande y está al centro de la cavidad (los dientes, en el borde)
    const cx = sx / n, cy = sy / n, score = n / (1 + Math.hypot(cx - w / 2, cy - h / 2) / (0.12 * (w + h)));
    if (n >= 30 && (!best || score > best.score)) best = { n, score, x: bx0 + cx, y: by0 + cy };
  }
  if (best) return best;
  return { n: xs.length, x: (bx0 + bx1) / 2, y: (by0 + by1) / 2 };
}

// ---------------------------------------------------------------------------------------------------
// Recorte de un cuadro → PNG RGBA reescalado (alfa suave: máscara erosionada + desenfoque)
async function cropFrame(S, c, scale) {
  const { px, W, bg, lab, comps } = S;
  const sw = c.maxX - c.minX + 1, sh = c.maxY - c.minY + 1;
  const ids = new Set(c.ids);
  const inside = (x, y) => { if (x < c.minX || x > c.maxX || y < c.minY || y > c.maxY) return false; const i = y * W + x; return !bg[i] && ids.has(lab[i]) && comps[lab[i]].keep; };
  const mask = Buffer.alloc(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const X = c.minX + x, Y = c.minY + y;
    mask[y * sw + x] = inside(X, Y) && inside(X - 1, Y) && inside(X + 1, Y) && inside(X, Y - 1) && inside(X, Y + 1) ? 255 : 0;
  }
  const soft = await sharp(mask, { raw: { width: sw, height: sh, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();
  const crop = Buffer.alloc(sw * sh * 4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const X = c.minX + x, Y = c.minY + y;
    if (!inside(X, Y)) continue;
    const m = y * sw + x, a = mask[m] ? Math.max(soft[m], 200) : Math.min(soft[m], 110);
    if (!a) continue;
    const i = Y * W + X, o = m * 4;
    crop[o] = px[i * 3]; crop[o + 1] = px[i * 3 + 1]; crop[o + 2] = px[i * 3 + 2]; crop[o + 3] = a;
  }
  const tw = Math.max(1, Math.round(sw * scale)), th = Math.max(1, Math.round(sh * scale));
  const img = sharp(crop, { raw: { width: sw, height: sh, channels: 4 } });
  const png = await (scale !== 1 ? img.resize(tw, th, { kernel: 'lanczos3' }) : img).png().toBuffer();
  return { png, w: tw + PAD * 2, h: th + PAD * 2 };
}

// Empaquetador por estantes (filas de ancho máximo MAXW)
async function pack(name, items, MAXW = 2048) {
  let x = 0, y = 0, rowH = 0, atlasW = 0;
  const layers = [];
  for (const it of items) {
    if (x + it.w > MAXW) { x = 0; y += rowH + GAP; rowH = 0; }
    it.x = x; it.y = y;
    layers.push({ input: it.png, left: x + PAD, top: y + PAD });
    x += it.w + GAP; rowH = Math.max(rowH, it.h); atlasW = Math.max(atlasW, x);
  }
  const atlasH = y + rowH;
  const png = await sharp({ create: { width: atlasW, height: atlasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
  const webp = await sharp(png).webp({ quality: 80, alphaQuality: 88, effort: 6, smartSubsample: true }).toBuffer();
  await writeFile(join(OUT, name + '.webp'), webp);
  return { png, webp, w: atlasW, h: atlasH };
}
const frameMeta = (it) => {
  const f = { x: it.x, y: it.y, w: it.w, h: it.h, anchorX: it.anchorX, anchorY: it.anchorY, top: it.top, bw: it.bw };
  if (it.mouthX !== undefined) { f.mouthX = it.mouthX; f.mouthY = it.mouthY; }
  return f;
};
async function item(S, c, scale, extra = {}) {
  const fr = await cropFrame(S, c, scale);
  return {
    ...fr, ...extra,
    anchorX: Math.round((c.ax - c.minX) * scale) + PAD, anchorY: Math.round((c.ay - c.minY) * scale) + PAD,
    top: Math.round((c.topY - c.ay) * scale), bw: Math.round(c.bw * scale),
  };
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

await mkdir(OUT, { recursive: true });
const debugParts = [];

// =================================== 1. kromi-fluid-atlas ===================================
const COS = ['none', 'painter', 'cyber', 'wizard', 'king', 'crystal', 'seraph', 'astro', 'arkaden'];
const MOTION = ['run_lean', 'leap_up', 'air_apex', 'dive_fall', 'brake_skid', 'shot_recoil'];
{
  const mouth = await segment({ file: 'kromi-ult-mouth-raw.png', rows: 3, cols: 6, ringRows: [2], body: isMint });
  const m1 = await segment({ file: 'kromi-motion-extra-1-raw.png', rows: 4, cols: 6, ringRows: [], body: isMint });
  const m2 = await segment({ file: 'kromi-motion-extra-2-raw.png', rows: 5, cols: 6, ringRows: [2], body: isMint });
  // Escala por hoja: mediana de √(área de gelatina) → REF_SIDE
  const side = (S) => median(S.cells.map((c) => Math.sqrt(c.ga)));
  const kMouth = REF_SIDE / side(mouth), kM1 = REF_SIDE / side(m1), kM2 = REF_SIDE / side(m2);
  console.log(`  escalas: boca ${kMouth.toFixed(3)} · movimiento 1 ${kM1.toFixed(3)} · movimiento 2 ${kM2.toFixed(3)}`);
  const items = [];
  for (const [ci, cos] of COS.entries()) {
    const r = Math.floor(ci / 3), k0 = (ci % 3) * 2;
    const cIn = mouth.cells.find((c) => c.r === r && c.k === k0), cOpen = mouth.cells.find((c) => c.r === r && c.k === k0 + 1);
    items.push(await item(mouth, cIn, kMouth, { cos, state: 'inhale' }));
    const mo = mouthOf(mouth, cOpen);
    const it = await item(mouth, cOpen, kMouth, { cos, state: 'mouth' });
    const mx = mo ? mo.x : cOpen.ax + cOpen.bw * 0.25, my = mo ? mo.y : cOpen.ay - cOpen.bw * 0.5;
    if (!mo) console.warn(`  ⚠ ${cos}: no se detectó la boca, se usa la posición por defecto`);
    it.mouthX = Math.round((mx - cOpen.ax) * kMouth); it.mouthY = Math.round((my - cOpen.ay) * kMouth);   // relativo al pivote
    items.push(it);
    const S = ci < 4 ? m1 : m2, rr = ci < 4 ? ci : ci - 4, km = ci < 4 ? kM1 : kM2;
    for (const [k, st] of MOTION.entries()) items.push(await item(S, S.cells.find((c) => c.r === rr && c.k === k), km, { cos, state: st }));
  }
  const A = await pack('kromi-fluid-atlas', items);
  const meta = { image: 'kromi-fluid-atlas.webp', refSide: REF_SIDE, size: { w: A.w, h: A.h }, rows: {} };
  for (const it of items) ((meta.rows[it.cos] ||= {})[it.state] ||= []).push(frameMeta(it));
  await writeFile(join(OUT, 'kromi-fluid-atlas.json'), JSON.stringify(meta));
  debugParts.push({ name: 'kromi-fluid', A, items, label: (it) => `${it.cos} ${it.state}` });
  console.log(`→ kromi-fluid-atlas ${A.w}×${A.h} · ${(A.webp.length / 1024).toFixed(1)} KB`);
}

// =================================== 2. sanctuary-npcs-atlas ===================================
{
  const NPC = ['npc_brush_elder', 'npc_mini_slimes', 'npc_prism_flower', 'npc_crystal_owl'];
  const ST = ['breathe', 'takeoff', 'hop', 'wave', 'celebrate'];
  const S = await segment({ file: 'sanctuary-npcs-anim-raw.png', rows: 4, cols: 5 });
  const MAXH = 180;
  const items = [];
  for (const [r, id] of NPC.entries()) {
    const row = S.cells.filter((c) => c.r === r);
    const hMax = Math.max(...row.map((c) => c.maxY - c.minY + 1));
    const k = Math.min(1, MAXH / hMax);
    for (const [kk, st] of ST.entries()) items.push(await item(S, row[kk], k, { id, state: st }));
  }
  const A = await pack('sanctuary-npcs-atlas', items);
  const meta = { image: 'sanctuary-npcs-atlas.webp', size: { w: A.w, h: A.h }, chars: {} };
  for (const it of items) ((meta.chars[it.id] ||= {})[it.state] ||= []).push(frameMeta(it));
  await writeFile(join(OUT, 'sanctuary-npcs-atlas.json'), JSON.stringify(meta));
  debugParts.push({ name: 'sanctuary-npcs', A, items, label: (it) => `${it.id.slice(4)} ${it.state}` });
  console.log(`→ sanctuary-npcs-atlas ${A.w}×${A.h} · ${(A.webp.length / 1024).toFixed(1)} KB`);
}

// =================================== 3. world3-atlas ===================================
{
  const EN = ['escudero_bisel', 'tejedor_cromatico', 'cazador_relampago'];
  const ECOL = ['move', 'move', 'telegraph', 'attack', 'special', 'defeat'];
  const E = await segment({ file: 'world3-enemies-anim-raw.png', rows: 3, cols: 6 });
  const B = await segment({ file: 'world3-boss-monocromo-raw.png', rows: 2, cols: 4 });
  const has7 = await exists(join(RAW, 'world3-base-poses-raw.png'));
  const P = has7 ? await segment({ file: 'world3-base-poses-raw.png', rows: 4, cols: 3 }) : null;
  if (!has7) console.warn('  ⚠ falta raw-assets/world3-base-poses-raw.png: hurt/spear_summon/golden_forge/phase3_cracked usan poses de respaldo');
  const items = [];
  const EMAX = 170, BMAX = 300;
  for (const [r, id] of EN.entries()) {
    const row = E.cells.filter((c) => c.r === r);
    const k = Math.min(1, EMAX / median(row.map((c) => c.maxY - c.minY + 1)));
    for (const [kk, st] of ECOL.entries()) items.push(await item(E, row[kk], k, { id, state: st }));
    if (P) {
      const pr = P.cells.filter((c) => c.r === r);
      const kp = Math.min(1, EMAX / (pr[2].maxY - pr[2].minY + 1));
      items.push(await item(P, pr[2], kp, { id, state: 'hurt' }));
    } else items.push(await item(E, row[0], k, { id, state: 'hurt' }));
  }
  const BST = ['hover', 'hover', 'hammer_windup', 'hammer_slam', 'dash', 'barrier', 'stunned', 'defeat'];
  const kb = Math.min(1, BMAX / median(B.cells.map((c) => c.maxY - c.minY + 1)));
  for (const [i, c] of B.cells.entries()) items.push(await item(B, c, kb, { id: 'lord_monocromo', state: BST[i] }));
  if (P) {
    const pr = P.cells.filter((c) => c.r === 3);
    const kp = Math.min(1, BMAX / median(pr.map((c) => c.maxY - c.minY + 1)));
    for (const [i, st] of ['spear_summon', 'golden_forge', 'phase3_cracked'].entries()) items.push(await item(P, pr[i], kp, { id: 'lord_monocromo', state: st }));
  } else {
    items.push(await item(B, B.cells[1], kb, { id: 'lord_monocromo', state: 'spear_summon' }));
    items.push(await item(B, B.cells[5], kb, { id: 'lord_monocromo', state: 'golden_forge' }));
    items.push(await item(B, B.cells[7], kb, { id: 'lord_monocromo', state: 'phase3_cracked' }));
  }
  const A = await pack('world3-atlas', items);
  const meta = { image: 'world3-atlas.webp', size: { w: A.w, h: A.h }, fallbackPoses: !has7, chars: {} };
  for (const it of items) (((meta.chars[it.id] ||= { states: {} }).states)[it.state] ||= []).push(frameMeta(it));
  await writeFile(join(OUT, 'world3-atlas.json'), JSON.stringify(meta));
  debugParts.push({ name: 'world3', A, items, label: (it) => `${it.id.split('_')[0]} ${it.state}` });
  console.log(`→ world3-atlas ${A.w}×${A.h} · ${(A.webp.length / 1024).toFixed(1)} KB`);
}

// =================================== Hoja de verificación ===================================
{
  const totalW = Math.max(...debugParts.map((d) => d.A.w)), totalH = debugParts.reduce((s, d) => s + d.A.h + 24, 0);
  const CH = 14, chk = Buffer.alloc(totalW * totalH * 4);
  for (let y = 0; y < totalH; y++) for (let x = 0; x < totalW; x++) {
    const v = ((x / CH | 0) + (y / CH | 0)) % 2 ? 150 : 226, i = (y * totalW + x) * 4;   // tablero contrastado: delata halos blancos
    chk[i] = v; chk[i + 1] = v; chk[i + 2] = v + 14; chk[i + 3] = 255;
  }
  const layers = [], svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}">`];
  let oy = 0;
  for (const d of debugParts) {
    svg.push(`<text x="4" y="${oy + 17}" font-size="16" font-weight="bold" font-family="sans-serif" fill="#232136">${d.name}</text>`);
    oy += 24;
    layers.push({ input: d.A.png, left: 0, top: oy });
    for (const it of d.items) {
      const X = it.x, Y = it.y + oy;
      svg.push(`<rect x="${X + 0.5}" y="${Y + 0.5}" width="${it.w - 1}" height="${it.h - 1}" fill="none" stroke="#FF4D6D"/>`);
      svg.push(`<line x1="${X + it.anchorX - it.bw / 2}" x2="${X + it.anchorX + it.bw / 2}" y1="${Y + it.anchorY}" y2="${Y + it.anchorY}" stroke="#29C5F6" stroke-width="2"/>`);
      svg.push(`<circle cx="${X + it.anchorX}" cy="${Y + it.anchorY}" r="3" fill="#29C5F6"/>`);
      if (it.mouthX !== undefined) svg.push(`<circle cx="${X + it.anchorX + it.mouthX}" cy="${Y + it.anchorY + it.mouthY}" r="5" fill="none" stroke="#FFD23F" stroke-width="2.5"/>`);
      svg.push(`<text x="${X + 3}" y="${Y + 11}" font-size="10" font-family="sans-serif" fill="#232136">${d.label(it)}</text>`);
    }
    oy += d.A.h;
  }
  svg.push('</svg>');
  await sharp(chk, { raw: { width: totalW, height: totalH, channels: 4 } })
    .composite([...layers, { input: Buffer.from(svg.join('')), left: 0, top: 0 }]).png().toFile(DEBUG);
  console.log('Verificación:', DEBUG.replace(ROOT + '/', ''));
}
