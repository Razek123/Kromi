// Mapas con suelo ilustrado (pradera del mundo y arena de la Grieta) renderizados en chunks cacheados.
// La pintura se "hornea" en los chunks: coste por frame fijo y manchas persistentes nítidas.
// El muro perimetral (prop-wall.webp) también se hornea: es estático y no necesita Y-sort.
import { cosPerk } from './customization.js';
import { WORLD, ARENA, COLORS, OUTLINE_W } from './config.js';
import { mulberry32, hash2, clamp, shade, distToSegment, TAU } from './utils/math.js';
import { smoothClosed } from './render/shapes.js';
import { sparklePath } from './render/toon.js';
import { grassTile, crystalTile, GRASS_TILE_SIZE, stoneTile, STONE_TILE_SIZE, sprites, arenaFloor } from './assets.js';
import { BIOME, fromEdge, mapPt, FLOOR_FRAME } from './data/biomes.js';

const CH = 256;
const MAX_CACHE = 48, MAX_REC = 160;
const PATH_W = 96, SW = 34, SH = 24;

let K = 1.5;               // resolución de chunk (px por unidad lógica)
const freeCanvases = [];
let frameNo = 0;

function makeMap(id, dims) {
  const cols = Math.ceil(dims.w / CH), rows = Math.ceil(dims.h / CH);
  return {
    id, w: dims.w, h: dims.h, wall: dims.wall, cols, rows,
    bins: Array.from({ length: cols * rows }, () => ({ deco: [], paint: [] })),
    cache: new Map(), paths: [], plazas: [], zones: [], border: [],
    // Pintura reciente de Kromi (Deslizamiento): instante de la última salpicadura propia por celda
    fresh: new Float32Array(Math.ceil(dims.w / FRESH_CELL) * Math.ceil(dims.h / FRESH_CELL)).fill(-99),
    fcols: Math.ceil(dims.w / FRESH_CELL), frows: Math.ceil(dims.h / FRESH_CELL),
    // Lienzo Iluminado: celdas (40 px) que Kromi ya pintó en esta sala + cuántas van (sin recorrer la rejilla)
    cover: new Uint8Array(Math.ceil(dims.w / FRESH_CELL) * Math.ceil(dims.h / FRESH_CELL)), covered: 0,
  };
}
// Guerra de Pintura: la salpicadura propia cuenta como "fresca" durante FRESH_T segundos
const FRESH_CELL = 40;
export const FRESH_T = 6;
let paintNow = 0;            // reloj del juego (lo avanza main.js)
export function tickPaint(dt) { paintNow += dt; fadeTick(dt); }

// Desvanecimiento de la pintura propia en la arena: cada mancha vive PAINT_LIFE s y se apaga en los últimos
// PAINT_FADE s (en 5 escalones de opacidad) → en combates largos el suelo no se satura y los proyectiles
// enemigos siempre se leen. La pintura está horneada en los chunks: solo se rehornean los chunks que tienen
// manchas cruzando un escalón (comprobación cada 0,25 s y como mucho 2 chunks por cuadro → 60 FPS).
// El deslizamiento usa FRESH_T (6 s < vida visible) y Lienzo Iluminado usa la cobertura ACUMULADA de la
// pelea (M.cover), que el desvanecimiento no borra.
export const PAINT_LIFE = 13.5, PAINT_FADE = 2.5;
const FADE_STEPS = 5;
const fadeQ = [];
let fadeAcc = 0;
function paintAlpha(rec) {
  if (!rec.fade) return 1;
  const left = PAINT_LIFE - (paintNow - rec.t);
  return left >= PAINT_FADE ? 1 : left <= 0 ? 0 : Math.ceil((left / PAINT_FADE) * FADE_STEPS) / FADE_STEPS;
}
function fadeTick(dt) {
  const m = maps.arena;
  if (fadeQ.length) {   // rehorneo repartido entre cuadros
    for (let n = 0; n < 2 && fadeQ.length; n++) {
      const key = fadeQ.shift(), ch = m.cache.get(key);
      if (!ch) continue;
      m.cache.delete(key); freeCanvases.push(ch.cv);   // se reconstruye al dibujarse (getChunk)
    }
  }
  fadeAcc += dt;
  if (fadeAcc < 0.25 || M !== m) return;
  fadeAcc = 0;
  for (const key of m.cache.keys()) {
    const list = m.bins[key].paint;
    let dirty = false, dead = 0;
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (!r.fade) continue;
      const age = paintNow - r.t;
      if (age >= PAINT_LIFE) dead++;
      if (age >= PAINT_LIFE - PAINT_FADE && paintAlpha(r) !== r.a) dirty = true;
    }
    if (dead) {   // compactación en el sitio (sin splice ni arreglos nuevos)
      let w = 0;
      for (let i = 0; i < list.length; i++) { const r = list[i]; if (!(r.fade && paintNow - r.t >= PAINT_LIFE)) list[w++] = r; }
      list.length = w;
    }
    if (dirty && !fadeQ.includes(key)) fadeQ.push(key);
  }
}
export function freshPaintAt(x, y) {
  const i = (x / FRESH_CELL) | 0, j = (y / FRESH_CELL) | 0;
  if (i < 0 || j < 0 || i >= M.fcols || j >= M.frows) return false;
  return paintNow - M.fresh[j * M.fcols + i] < FRESH_T;
}
const maps = { world: makeMap('world', WORLD), arena: makeMap('arena', ARENA) };
let M = maps.world;

// Límites del área actual (todos los módulos leen de aquí; cambia al entrar/salir de la Grieta).
export const area = { id: 'world', w: WORLD.w, h: WORLD.h, wall: WORLD.wall };
export const zones = maps.world.zones;
export const plaza = { x: WORLD.w / 2, y: WORLD.h / 2, r: 130 };
export const arenaZones = maps.arena.zones;

// ---------------- Generación ----------------
function catmull(ctrl, steps) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

export function onPath(x, y, margin = 0) {
  for (const pz of M.plazas) if (Math.hypot(x - pz.x, y - pz.y) < pz.r - margin) return true;
  const half = PATH_W / 2 - margin;
  for (const p of M.paths) {
    if (x < p.minx - half || x > p.maxx + half || y < p.miny - half || y > p.maxy + half) continue;
    for (const s of p.segs) if (distToSegment(x, y, s[0], s[1], s[2], s[3]) < half) return true;
  }
  return false;
}

export function zoneAt(x, y) {
  for (const z of M.zones) if (!z.purified && Math.hypot(x - z.x, y - z.y) < z.r * 0.9) return z;
  return null;
}
function anyZoneAt(m, x, y) {
  for (const z of m.zones) if (Math.hypot(x - z.x, y - z.y) < z.r * 0.9) return z;
  return null;
}

function bin(m, item, x, y, ext) {
  const i0 = clamp(Math.floor((x - ext) / CH), 0, m.cols - 1), i1 = clamp(Math.floor((x + ext) / CH), 0, m.cols - 1);
  const j0 = clamp(Math.floor((y - ext) / CH), 0, m.rows - 1), j1 = clamp(Math.floor((y + ext) / CH), 0, m.rows - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) m.bins[j * m.cols + i].deco.push(item);
}

function blob(R, x, y, r, n, jit) {
  const xs = new Float32Array(n), ys = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, rr = r * (1 - jit / 2 + R() * jit);
    xs[i] = x + Math.cos(a) * rr; ys[i] = y + Math.sin(a) * rr;
  }
  return { xs, ys, n };
}

const ORDER = { patch: 0, zone: 1, tuft: 2, flower: 3 };

function addPath(m, ctrl) {
  const pts = catmull(ctrl, 10);
  const segs = [];
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    if (i < pts.length - 1) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
    minx = Math.min(minx, pts[i][0]); maxx = Math.max(maxx, pts[i][0]);
    miny = Math.min(miny, pts[i][1]); maxy = Math.max(maxy, pts[i][1]);
  }
  m.paths.push({ pts, segs, minx, maxx, miny, maxy });
}

function addZone(m, R, x, y, r) {
  const z = { type: 'zone', x, y, r, purified: false, shape: blob(R, x, y, r, 16, 0.3), spots: [], cracks: [] };
  for (let k = 0; k < 3; k++) {
    const a = R() * TAU, d = R() * r * 0.5;
    z.spots.push(blob(R, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.18 + R() * 0.15), 10, 0.4));
  }
  for (let k = 0; k < 6; k++) {
    const pts = [];
    let a = R() * TAU, d = R() * r * 0.6, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, dir = R() * TAU;
    for (let s = 0; s < 6; s++) { pts.push(px, py); dir += (R() - 0.5) * 1.4; px += Math.cos(dir) * (10 + R() * 18); py += Math.sin(dir) * (10 + R() * 18); }
    z.cracks.push(pts);
  }
  m.zones.push(z);
  bin(m, z, x, y, r * 1.35);
}

// Decoración del fallback procedural (solo se dibuja si falta tile-grass.webp)
function decorate(m, R, { patches: nPatch, tufts: nTuft, flowers: nFlower }) {
  const W = m.w, H = m.h, WALL = m.wall;
  const prev = M; M = m; // onPath() trabaja sobre el mapa actual
  for (let i = 0; i < nPatch; i++) {
    const x = R() * W, y = R() * H, r = 30 + R() * 60;
    if (anyZoneAt(m, x, y)) continue;
    bin(m, { type: 'patch', shape: blob(R, x, y, r, 10, 0.45) }, x, y, r * 1.3);
  }
  for (let i = 0; i < nTuft; i++) {
    const x = WALL + R() * (W - 2 * WALL), y = WALL + R() * (H - 2 * WALL);
    if (onPath(x, y, -8)) continue;
    bin(m, { type: 'tuft', x, y, s: 0.8 + R() * 0.5, zone: anyZoneAt(m, x, y), flip: R() < 0.5 }, x, y, 14);
  }
  const FLOWERS = BIOME.flowers;
  for (let i = 0; i < nFlower; i++) {
    const x = WALL + 10 + R() * (W - 2 * WALL - 20), y = WALL + 10 + R() * (H - 2 * WALL - 20);
    if (onPath(x, y, -10) || anyZoneAt(m, x, y)) continue;
    bin(m, { type: 'flower', x, y, s: 0.8 + R() * 0.5, rot: R() * TAU, color: FLOWERS[(R() * FLOWERS.length) | 0] }, x, y, 12);
  }
  for (const b of m.bins) b.deco.sort((a, c) => ORDER[a.type] - ORDER[c.type] || (a.y || 0) - (c.y || 0));
  M = prev;
}

// Muro perimetral: tramos horizontales del sprite arriba/abajo y "pilares" (recorte del extremo)
// apilados en los lados. Geometría determinista → sin costuras entre chunks.
const WALL_ASPECT = 768 / 255;
export const WALL_SEG_W = 150;
function buildBorder(m) {
  const W = m.w, H = m.h, b = m.border;
  const hw = WALL_SEG_W, hh = hw / WALL_ASPECT, step = hw - 12;
  const n = Math.ceil((W + 10) / step);
  for (let i = 0; i < n; i++) b.push({ x: -6 + i * step, y: m.wall + 6 - hh, w: hw, h: hh, s0: 0, s1: 1 });
  const pw = 46, ph = 56, pStep = 30;
  for (let y = m.wall - 8; y < H - 30; y += pStep) {
    const alt = ((y / pStep) | 0) & 1;
    b.push({ x: 0, y, w: pw, h: ph, s0: alt ? 0.74 : 0, s1: alt ? 1 : 0.26 });
    b.push({ x: W - pw, y, w: pw, h: ph, s0: alt ? 0 : 0.74, s1: alt ? 0.26 : 1 });
  }
  b.sort((a, c) => a.y - c.y);
  for (let i = 0; i < n; i++) b.push({ x: -6 + i * step, y: H - hh - 2, w: hw, h: hh, s0: 0, s1: 1 });
}

function generateWorld() {
  const B = BIOME.map, m = maps.world, R = mulberry32(B.seed);
  const D = B.design, cx = D.w / 2, cy = D.h / 2;
  m.plazas.push(plaza);
  // Caminos y zonas en coordenadas de diseño → escaladas al mapa real
  for (const d of B.paths(D.w, D.h, cx, cy)) addPath(m, d.map(mapPt));
  // Zonas corruptas por la Tinta (desaturadas)
  for (const [zx, zy] of B.zones.map(mapPt)) {
    addZone(m, R, zx + (R() - 0.5) * 80, zy + (R() - 0.5) * 80, 160 + R() * 70);
  }
  decorate(m, R, B.decor);
  buildBorder(m);
}

function generateArena() {
  const A = BIOME.arena, m = maps.arena, R = mulberry32(A.seed);
  const W = m.w, H = m.h, cx = W / 2, cy = H / 2;
  // Piso mixto: pasto + gran círculo de piedra, cruz de caminos y plataforma de entrada
  m.plazas.push({ x: cx, y: cy, r: 220 }, { x: cx, y: H - 170, r: 92 });
  addPath(m, [[cx, 0], [cx - 12, H * 0.25], [cx, cy], [cx + 12, H * 0.75], [cx, H]]);
  addPath(m, [[0, cy], [W * 0.25, cy + 14], [cx, cy], [W * 0.75, cy - 14], [W, cy]]);
  // Charcos de tinta en las esquinas (se purifican al ganar)
  for (const [zx, zy] of A.inkCorners) addZone(m, R, fromEdge(zx, W), fromEdge(zy, H), 120 + R() * 30);
  decorate(m, R, A.decor);
  buildBorder(m);
}
generateWorld();
generateArena();

// ---------------- Dibujo de elementos ----------------
function drawPatch(c, p) { smoothClosed(c, p.shape.xs, p.shape.ys, p.shape.n); c.fillStyle = COLORS.grassPatch; c.fill(); }

function drawZone(c, z) {
  smoothClosed(c, z.shape.xs, z.shape.ys, z.shape.n);
  c.fillStyle = COLORS.corrupt; c.fill();
  c.lineWidth = 4; c.strokeStyle = COLORS.corruptDark; c.stroke();
  c.fillStyle = COLORS.corruptDark;
  for (const s of z.spots) { smoothClosed(c, s.xs, s.ys, s.n); c.fill(); }
  c.strokeStyle = COLORS.corruptLine; c.lineWidth = 2.5; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const k of z.cracks) {
    c.beginPath(); c.moveTo(k[0], k[1]);
    for (let i = 2; i < k.length; i += 2) c.lineTo(k[i], k[i + 1]);
    c.stroke();
  }
}

// Con textura de pasto: capa desaturada lavanda-gris ENCIMA del pasto (se sigue viendo la textura;
// la pintura se dibuja después, así que al pintar vuelve el color vivo).
const SAT_OK = (() => {
  const c = document.createElement('canvas').getContext('2d');
  c.globalCompositeOperation = 'saturation';
  return c.globalCompositeOperation === 'saturation';
})();

function drawZoneOverlay(c, z) {
  smoothClosed(c, z.shape.xs, z.shape.ys, z.shape.n);
  if (SAT_OK) {
    c.globalCompositeOperation = 'saturation';
    c.globalAlpha = 0.85;
    c.fillStyle = '#808080';
    c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  c.globalAlpha = SAT_OK ? 0.32 : 0.55;
  c.fillStyle = COLORS.corrupt;
  c.fill();
  c.globalAlpha = 0.7;
  c.lineWidth = 4; c.strokeStyle = COLORS.corruptDark; c.stroke();
  c.globalAlpha = 0.22;
  c.fillStyle = COLORS.corruptLine;
  for (const sp of z.spots) { smoothClosed(c, sp.xs, sp.ys, sp.n); c.fill(); }
  c.globalAlpha = 0.75;
  c.strokeStyle = COLORS.corruptLine; c.lineWidth = 2.5; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const k of z.cracks) {
    c.beginPath(); c.moveTo(k[0], k[1]);
    for (let i = 2; i < k.length; i += 2) c.lineTo(k[i], k[i + 1]);
    c.stroke();
  }
  c.globalAlpha = 1;
}

function drawTuft(c, t) {
  const s = t.s, x = t.x, y = t.y, f = t.flip ? -1 : 1;
  const dead = t.zone && !t.zone.purified;
  c.lineCap = 'round'; c.lineWidth = 2.6;
  c.strokeStyle = dead ? COLORS.corruptLine : COLORS.grassDark;
  c.beginPath();
  c.moveTo(x - 4 * s * f, y); c.quadraticCurveTo(x - 5 * s * f, y - 6 * s, x - 8 * s * f, y - 9 * s);
  c.moveTo(x, y); c.lineTo(x + 1 * s * f, y - 12 * s);
  c.moveTo(x + 4 * s * f, y); c.quadraticCurveTo(x + 5 * s * f, y - 5 * s, x + 7 * s * f, y - 8 * s);
  c.stroke();
  if (!dead) {
    c.strokeStyle = COLORS.grassLight; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x + 0.5 * f, y - 2); c.lineTo(x + 1 * s * f, y - 10 * s); c.stroke();
  }
}

function drawFlower(c, f) {
  const s = f.s;
  c.lineWidth = 1.4; c.strokeStyle = COLORS.outline; c.fillStyle = f.color;
  for (let i = 0; i < 5; i++) {
    const a = f.rot + (i / 5) * TAU;
    c.beginPath(); c.arc(f.x + Math.cos(a) * 3.4 * s, f.y + Math.sin(a) * 3.4 * s, 3 * s, 0, TAU); c.fill(); c.stroke();
  }
  c.fillStyle = f.color === '#FFD23F' ? '#FF9F43' : '#FFD23F';
  c.beginPath(); c.arc(f.x, f.y, 2.3 * s, 0, TAU); c.fill(); c.stroke();
}

function tilePattern(c, tile, size) {
  const pat = c.createPattern(tile, 'repeat');
  const k = size / tile.width;
  pat.setTransform?.(new DOMMatrix([k, 0, 0, k, 0, 0]));
  return pat;
}

// Caminos y plazas: borde oscuro + adoquines ilustrados (tile-stone.webp) o procedurales de respaldo.
function drawPaths(c, x0, y0) {
  const hits = M.paths.filter((p) => !(p.maxx + PATH_W < x0 || p.minx - PATH_W > x0 + CH || p.maxy + PATH_W < y0 || p.miny - PATH_W > y0 + CH));
  const pz = M.plazas.filter((q) => Math.abs(q.x - (x0 + CH / 2)) < CH / 2 + q.r + 10 && Math.abs(q.y - (y0 + CH / 2)) < CH / 2 + q.r + 10);
  if (!hits.length && !pz.length) return;
  c.lineJoin = 'round'; c.lineCap = 'round';
  const shape = (style, w) => {
    c.strokeStyle = style; c.fillStyle = style; c.lineWidth = w;
    for (const p of hits) {
      c.beginPath(); c.moveTo(p.pts[0][0], p.pts[0][1]);
      for (let i = 1; i < p.pts.length; i++) c.lineTo(p.pts[i][0], p.pts[i][1]);
      c.stroke();
    }
    for (const q of pz) { c.beginPath(); c.arc(q.x, q.y, q.r + (w - PATH_W) / 2, 0, TAU); c.fill(); }
  };
  if (stoneTile) {
    shape(COLORS.outline, PATH_W + 9);
    shape(tilePattern(c, stoneTile, STONE_TILE_SIZE), PATH_W);
    // Sombra interior suave en el borde superior (relieve caricatura)
    shape('rgba(35,33,54,0.12)', PATH_W + 1);
    shape(tilePattern(c, stoneTile, STONE_TILE_SIZE), PATH_W - 7);
    return;
  }
  shape(COLORS.grassDark, PATH_W + 14);
  shape(COLORS.stoneJoint, PATH_W);
  // Adoquines en rejilla mundial (deterministas → sin costuras entre chunks)
  const r0 = Math.floor(y0 / SH) - 1, r1 = Math.ceil((y0 + CH) / SH) + 1;
  for (let row = r0; row <= r1; row++) {
    const off = row & 1 ? SW / 2 : 0;
    const c0 = Math.floor((x0 - off) / SW) - 1, c1 = Math.ceil((x0 + CH - off) / SW) + 1;
    for (let col = c0; col <= c1; col++) {
      const sx = col * SW + off + SW / 2, sy = row * SH + SH / 2;
      if (!onPath(sx, sy, 10)) continue;
      const h = hash2(col, row);
      const w = SW - 5 - (h & 3), hh = SH - 5 - ((h >> 2) & 3);
      const x = sx - w / 2 + (((h >> 4) & 3) - 1.5), y = sy - hh / 2 + (((h >> 6) & 3) - 1.5);
      const base = zoneAt(sx, sy) ? '#A7A1B8' : h & 256 ? COLORS.stone : COLORS.stoneAlt;
      c.fillStyle = base; c.beginPath(); c.roundRect(x, y, w, hh, 6); c.fill();
      c.fillStyle = shade(base, -0.12); c.beginPath(); c.roundRect(x + 2, y + hh - 5, w - 4, 4, 2); c.fill();
      c.fillStyle = COLORS.stoneLight; c.beginPath(); c.roundRect(x + 4, y + 2.5, w - 10, 3.5, 2); c.fill();
    }
  }
}

// Bloque procedural de muro (respaldo si falta prop-wall.webp)
export function wallBlock(c, x, y, w, h) {
  c.lineWidth = OUTLINE_W; c.strokeStyle = COLORS.outline; c.lineJoin = 'round';
  c.fillStyle = COLORS.wallFront; c.beginPath(); c.roundRect(x, y, w, h, 5); c.fill();
  c.fillStyle = COLORS.wallTop; c.beginPath(); c.roundRect(x, y, w, h * 0.42, 5); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.roundRect(x + 5, y + 4, w * 0.45, 4, 2); c.fill();
  c.beginPath(); c.roundRect(x, y, w, h, 5); c.stroke();
}

function drawBorder(c, x0, y0) {
  const s = sprites.wall;
  // Sombra proyectada del muro superior
  if (y0 < M.wall + 20) { c.fillStyle = COLORS.shadow; c.fillRect(x0, M.wall + 4, CH, 12); }
  for (const b of M.border) {
    if (b.x > x0 + CH || b.x + b.w < x0 || b.y > y0 + CH || b.y + b.h < y0) continue;
    if (s) c.drawImage(s.cv, s.w * b.s0, 0, s.w * (b.s1 - b.s0), s.h, b.x, b.y, b.w, b.h);
    else wallBlock(c, b.x + 1, b.y + 1, b.w - 2, b.h - 2);
  }
}

// ---------------- Pintura ----------------
const sx = new Float32Array(12), sy = new Float32Array(12);

function drawSplat(c, rec) {
  const a = paintAlpha(rec);
  rec.a = a;
  if (a <= 0) return;
  if (a < 1) { c.globalAlpha = a; drawSplatRaw(c, rec); c.globalAlpha = 1; } else drawSplatRaw(c, rec);
}
function drawSplatRaw(c, rec) {
  const { x, y, r, color } = rec;
  const dark = shade(color, -0.2), light = shade(color, 0.5);
  if (rec.type === 1) { // gota del rastro
    c.fillStyle = dark; c.beginPath(); c.arc(x, y + 1.2, r, 0, TAU); c.fill();
    c.fillStyle = color; c.beginPath(); c.arc(x - 0.4, y - 0.4, r * 0.82, 0, TAU); c.fill();
    c.fillStyle = light; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU); c.fill();
    return;
  }
  const R = mulberry32(rec.seed);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.3;
    let rr = r * (0.72 + R() * 0.4);
    if (R() < 0.28) rr *= 1.35; // "brazos" de salpicadura
    sx[i] = x + Math.cos(a) * rr; sy[i] = y + Math.sin(a) * rr * 0.82;
  }
  smoothClosed(c, sx, sy, n); c.fillStyle = dark; c.fill();
  for (let i = 0; i < n; i++) { sx[i] = x + (sx[i] - x) * 0.88; sy[i] = y - r * 0.07 + (sy[i] - y) * 0.86; }
  smoothClosed(c, sx, sy, n); c.fillStyle = color; c.fill();
  const m = 3 + ((R() * 4) | 0);
  for (let i = 0; i < m; i++) {
    const a = R() * TAU, d = r * (1.15 + R() * 0.6), dr = r * (0.08 + R() * 0.13);
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.82;
    c.fillStyle = dark; c.beginPath(); c.arc(px, py + 1, dr, 0, TAU); c.fill();
    c.fillStyle = color; c.beginPath(); c.arc(px, py, dr * 0.85, 0, TAU); c.fill();
  }
  c.fillStyle = light;
  c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.32, r * 0.28, r * 0.11, -0.35, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.arc(x - r * 0.02, y - r * 0.38, r * 0.06, 0, TAU); c.fill();
  if (r > 14 && R() < 0.6) { sparklePath(c, x + r * 0.4, y - r * 0.45, r * 0.22); c.fillStyle = '#ffffff'; c.fill(); }
}

let paintHook = null;
export function setPaintHook(fn) { paintHook = fn; }

// type 0 = charco/salpicadura, 1 = gota de rastro
export function paintSplat(x, y, r, color, type = 0) {
  if (type === 0 && color !== COLORS.ink && color !== COLORS.inkDark) r *= cosPerk.paintMul();   // + Pintor Maestro
  if (paintHook && type === 0 && color !== COLORS.ink && color !== COLORS.inkDark && zoneAt(x, y)) paintHook();
  const own = color !== COLORS.ink && color !== COLORS.inkDark;
  const rec = { x, y, r, color, type, seed: (Math.random() * 2147483647) | 0, t: paintNow, fade: own && M.id === 'arena', a: 1 };
  // Charcos propios (no gotas de rastro ni tinta enemiga) → pintura fresca para deslizarse
  if (type === 0 && color !== COLORS.ink && color !== COLORS.inkDark && r >= 8) {
    const R = r * 1.1, c0 = Math.max(0, ((x - R) / FRESH_CELL) | 0), c1 = Math.min(M.fcols - 1, ((x + R) / FRESH_CELL) | 0);
    const r0 = Math.max(0, ((y - R) / FRESH_CELL) | 0), r1 = Math.min(M.frows - 1, ((y + R) / FRESH_CELL) | 0);
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
      const k = j * M.fcols + i;
      M.fresh[k] = paintNow;
      if (!M.cover[k]) { M.cover[k] = 1; M.covered++; }
    }
  }
  const ext = type ? r + 2 : r * 2;
  const i0 = clamp(Math.floor((x - ext) / CH), 0, M.cols - 1), i1 = clamp(Math.floor((x + ext) / CH), 0, M.cols - 1);
  const j0 = clamp(Math.floor((y - ext) / CH), 0, M.rows - 1), j1 = clamp(Math.floor((y + ext) / CH), 0, M.rows - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const key = j * M.cols + i, list = M.bins[key].paint;
    list.push(rec);
    if (list.length > MAX_REC) list.shift();
    const ch = M.cache.get(key);
    if (ch) drawSplat(ch.ctx, rec);
  }
}

// ---------------- Cache de chunks ----------------
function buildChunk(i, j) {
  const x0 = i * CH, y0 = j * CH, px = Math.ceil(CH * K);
  const cv = freeCanvases.pop() || document.createElement('canvas');
  if (cv.width !== px) { cv.width = px; cv.height = px; }
  const c = cv.getContext('2d');
  c.setTransform(K, 0, 0, K, -x0 * K, -y0 * K);
  const b = M.bins[j * M.cols + i];
  const deco = b.deco;
  const ground = groundTile();
  const floor = curFloor();
  if (floor) {
    // Arenas de los 3 Mundos: suelo ilustrado con su muro perimetral, calibrado al muro de colisión
    const R = floorRect();
    c.fillStyle = FLOOR_BG[arenaSkin]; c.fillRect(x0, y0, CH, CH);
    c.drawImage(floor, R.x, R.y, R.w, R.h);
  } else if (ground) {
    // Suelo pintado: patrón anclado al origen del mundo (sin costuras entre chunks)
    c.fillStyle = tilePattern(c, ground, groundSize());
    c.fillRect(x0, y0, CH, CH);
    if (!obsidianSkin()) drawPaths(c, x0, y0);   // la Fortaleza no tiene caminos de piedra con musgo
    // Capa corrupta ENCIMA del pasto y la piedra: la textura se sigue viendo
    for (const d of deco) if (d.type === 'zone' && !d.purified) drawZoneOverlay(c, d);
  } else {
    // Fallback procedural (sin tile-grass.webp / tile-crystal.webp)
    c.fillStyle = crystalSkin() ? CRYSTAL_FLOOR : COLORS.grass;
    c.fillRect(x0, y0, CH, CH);
    let k = 0;
    while (k < deco.length && deco[k].type === 'patch') drawPatch(c, deco[k++]);
    while (k < deco.length && deco[k].type === 'zone') { if (!deco[k].purified) drawZone(c, deco[k]); k++; }
    drawPaths(c, x0, y0);
    for (; k < deco.length; k++) {
      if (deco[k].type === 'tuft') drawTuft(c, deco[k]);
      else if (deco[k].type === 'flower') drawFlower(c, deco[k]);
    }
  }
  for (const rec of b.paint) drawSplat(c, rec);
  if (!floor) drawBorder(c, x0, y0);   // el suelo ilustrado ya trae su muro
  return { cv, ctx: c, last: frameNo };
}

function getChunk(i, j) {
  const key = j * M.cols + i;
  let ch = M.cache.get(key);
  if (!ch) {
    ch = buildChunk(i, j);
    M.cache.set(key, ch);
    if (M.cache.size > MAX_CACHE) evict();
  }
  ch.last = frameNo;
  return ch;
}

function evict() {
  let worst = null, wk = -1;
  for (const [key, ch] of M.cache) if (ch.last < frameNo && (!worst || ch.last < worst.last)) { worst = ch; wk = key; }
  if (worst) { M.cache.delete(wk); freeCanvases.push(worst.cv); }
}

function flushCache(m) {
  for (const ch of m.cache.values()) freeCanvases.push(ch.cv);
  m.cache.clear();
}

export function setWorldResolution(k) {
  const nk = clamp(Math.round(k * 4) / 4, 1, 1.5);
  if (nk === K) return;
  K = nk;
  flushCache(maps.world); flushCache(maps.arena);
}

// ---------- Piel de la arena (Mundo 2: Jardín de Cristal) ----------
// La arena es una sola: el Jardín la "viste" con suelo de cristal y cristales en lugar de arbustos.
// Mundo 3 (Fortaleza de Obsidiana): baldosas hexagonales de pizarra/obsidiana (#161426, #232136,
// #4A496A) con canales de ámbar-oro (#FFB82E) entre ellas. Tile procedural sin costuras, se genera una vez.
let arenaSkin = 'pradera';
const CRYSTAL_FLOOR = '#B9AEE0';
const crystalSkin = () => M.id === 'arena' && arenaSkin === 'crystal';
const obsidianSkin = () => M.id === 'arena' && arenaSkin === 'obsidian';
const groundTile = () => (obsidianSkin() ? obsidianTile() : crystalSkin() ? crystalTile : grassTile);
const groundSize = () => (obsidianSkin() ? HEX.s * 3 : GRASS_TILE_SIZE);
const HEX = { s: 36, px: 2 };   // lado del hexágono (unidades del mundo) y resolución del tile
let obsTile = null;
function obsidianTile() {
  if (obsTile) return obsTile;
  const s = HEX.s * HEX.px, W = s * 3, H = Math.round(Math.sqrt(3) * s), h = H / 2;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#C27A10'; c.fillRect(0, 0, W, H);   // canal de ámbar (fondo entre baldosas)
  const hex = (cx, cy, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.closePath(); };
  // Hexágonos de lado plano: columnas cada 1,5 s, las impares desplazadas media altura
  const cells = [];
  for (let col = -1; col <= 2; col++) for (let row = -1; row <= 1; row++) cells.push([col * 1.5 * s, row * H + (col & 1 ? h : 0), col & 1]);   // 2 tonos: el tile repite cada 2 columnas
  for (const [x, y] of cells) { hex(x, y, s - 2 * HEX.px); c.fillStyle = '#FFB82E'; c.fill(); }   // brillo del canal
  for (const [x, y, k] of cells) {
    hex(x, y, s - 5 * HEX.px);
    c.fillStyle = k === 0 ? '#232136' : '#161426'; c.fill();
    c.lineWidth = 3 * HEX.px; c.strokeStyle = '#0E0C1A'; c.stroke();
    // bisel claro arriba a la izquierda y faceta
    c.beginPath();
    for (let i = 3; i <= 5; i++) { const a = (i / 6) * TAU; c.lineTo(x + Math.cos(a) * (s - 9 * HEX.px), y + Math.sin(a) * (s - 9 * HEX.px)); }
    c.lineWidth = 2.5 * HEX.px; c.strokeStyle = '#4A496A'; c.stroke();
    if (k === 1) { c.fillStyle = 'rgba(74,73,106,0.35)'; c.beginPath(); c.moveTo(x - s * 0.35, y - s * 0.1); c.lineTo(x, y - s * 0.45); c.lineTo(x + s * 0.12, y - s * 0.3); c.closePath(); c.fill(); }
  }
  obsTile = cv;
  return cv;
}
export function setArenaSkin(id) {
  if (arenaSkin === id) return;
  arenaSkin = id;
  flushCache(maps.arena);
  arenaFloor(id, () => flushCache(maps.arena));   // empieza a cargar el suelo ilustrado del mundo
}
// ---------- Suelo ilustrado (world1/2/3-floor.webp) ----------
const FLOOR_BG = { pradera: '#2E3B2C', crystal: '#2B2A44', obsidian: '#161426' };
const curFloor = () => (M.id === 'arena' ? arenaFloor(arenaSkin, () => flushCache(maps.arena)) : null);
// Rectángulo (en el mundo) donde se estira el fondo: su borde interior ilustrado cae justo en area.wall
const FR = { x: 0, y: 0, w: 0, h: 0 };
export function floorRect(m = maps.arena) {
  const F = FLOOR_FRAME, wl = m.wall;
  FR.w = (m.w - 2 * wl) / (1 - F.l - F.r); FR.h = (m.h - 2 * wl) / (1 - F.t - F.b);
  FR.x = wl - F.l * FR.w; FR.y = wl - F.t * FR.h;
  return FR;
}
// Punto de la imagen del panorama (fracción 0..1) → coordenadas del mundo de la arena (balcones de portales)
export function floorPt(fx, fy) { const R = floorRect(); return { x: R.x + fx * R.w, y: R.y + fy * R.h }; }
export const hasArenaFloor = () => !!curFloor();
export const arenaSkinId = () => arenaSkin;

// ---------- Fuera de los muros (la cámara ya no se detiene en el borde) ----------
// Pasto del bioma algo oscurecido + matorrales deterministas: el borde del mapa nunca muestra vacío.
const OUT_CELL = 150;
let outPat = null, outPatSrc = null;
function drawOutside(ctx, x0, y0, x1, y1) {
  const floor = curFloor();
  if (floor) {   // fuera de la arena ilustrada: el resto de su muro perimetral y luego penumbra lisa
    const R = floorRect();
    ctx.fillStyle = FLOOR_BG[arenaSkin]; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.drawImage(floor, R.x, R.y, R.w, R.h);
    ctx.fillStyle = 'rgba(10,8,20,0.35)';
    ctx.fillRect(x0, y0, x1 - x0, R.y - y0); ctx.fillRect(x0, R.y + R.h, x1 - x0, y1 - R.y - R.h);
    ctx.fillRect(x0, R.y, R.x - x0, R.h); ctx.fillRect(R.x + R.w, R.y, x1 - R.x - R.w, R.h);
    return;
  }
  const ground = groundTile();
  if (ground && outPatSrc !== ground) { outPatSrc = ground; outPat = tilePattern(ctx, ground, groundSize()); }
  ctx.fillStyle = (ground && outPat) || (crystalSkin() ? CRYSTAL_FLOOR : COLORS.hedge);
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = obsidianSkin() ? 'rgba(10,8,20,0.55)' : 'rgba(35,33,54,0.34)';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (obsidianSkin()) return;   // la Fortaleza: solo obsidiana apagada fuera de los muros
  const bush = sprites[crystalSkin() ? 'crystalProp' : BIOME.props.cover];
  const i0 = Math.floor((x0 - 80) / OUT_CELL), i1 = Math.floor((x1 + 80) / OUT_CELL);
  const j0 = Math.floor((y0 - 40) / OUT_CELL), j1 = Math.floor((y1 + 140) / OUT_CELL);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const h = hash2(i + 913, j + 377);
    const x = i * OUT_CELL + (h & 63) + 40, y = j * OUT_CELL + ((h >> 6) & 63) + 50;
    // Solo fuera del mapa y con un margen para no tapar el muro
    if (x > -50 && x < M.w + 50 && y > -30 && y < M.h + 90) continue;
    if ((h >> 12) % 3 === 0) continue;
    const sc = 0.75 + ((h >> 15) & 7) / 14;
    if (bush) {
      const w = 120 * sc, hh = w / bush.aspect;
      ctx.drawImage(bush.cv, x - w / 2, y - hh, w, hh);
    } else {
      ctx.fillStyle = COLORS.hedge; ctx.strokeStyle = COLORS.outline; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y - 26 * sc, 46 * sc, 32 * sc, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
  }
}

// Lienzo Iluminado: fracción aproximada (0..1) del suelo caminable de la arena que Kromi ha pintado.
// Cuenta celdas de 40 px (contador incremental: O(1) por consulta); el total es el interior entre muros.
// Lienzo Iluminado cuenta solo las celdas pintadas en la pelea actual (dungeon.roomStart)
export function resetCoverage() { const m = maps.arena; m.cover.fill(0); m.covered = 0; }
export function paintCoverage() {
  const m = maps.arena, inner = Math.max(1, Math.floor((m.w - 2 * m.wall) / FRESH_CELL) * Math.floor((m.h - 2 * m.wall) / FRESH_CELL));
  return Math.min(1, m.covered / inner);
}

// Cambia de mapa ('world' | 'arena'). Los canvases del mapa anterior se reciclan.
export function setArea(id) {
  if (M.id === id) return;
  flushCache(M);
  M = maps[id];
  area.id = id; area.w = M.w; area.h = M.h; area.wall = M.wall;
}

// La arena empieza limpia en cada intento: sin pintura y con sus charcos de tinta.
export function resetArena() {
  const m = maps.arena;
  for (const b of m.bins) b.paint.length = 0;
  m.fresh.fill(-99);
  m.cover.fill(0); m.covered = 0;
  for (const z of m.zones) z.purified = false;
  fadeQ.length = 0;
  flushCache(m);
}

// Purifica una zona: se rehornean solo los chunks que toca (vuelve el color vivo).
export function purifyZone(z) {
  z.purified = true;
  const m = maps.world.zones.includes(z) ? maps.world : maps.arena;
  const ext = z.r * 1.4;
  const i0 = clamp(Math.floor((z.x - ext) / CH), 0, m.cols - 1), i1 = clamp(Math.floor((z.x + ext) / CH), 0, m.cols - 1);
  const j0 = clamp(Math.floor((z.y - ext) / CH), 0, m.rows - 1), j1 = clamp(Math.floor((z.y + ext) / CH), 0, m.rows - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const key = j * m.cols + i, ch = m.cache.get(key);
    if (ch) { m.cache.delete(key); freeCanvases.push(ch.cv); }
  }
}

export function drawWorld(ctx, cx, cy, vw, vh) {
  frameNo++;
  const x0 = cx - vw / 2 - 24, y0 = cy - vh / 2 - 24, x1 = cx + vw / 2 + 24, y1 = cy + vh / 2 + 24;
  if (x0 < 0 || y0 < 0 || x1 > M.w || y1 > M.h) drawOutside(ctx, x0, y0, x1, y1);
  else { ctx.fillStyle = COLORS.hedge; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
  const C = M.cols, Rw = M.rows;
  const i0 = clamp(Math.floor(x0 / CH), 0, C - 1), i1 = clamp(Math.floor(x1 / CH), 0, C - 1);
  const j0 = clamp(Math.floor(y0 / CH), 0, Rw - 1), j1 = clamp(Math.floor(y1 / CH), 0, Rw - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    ctx.drawImage(getChunk(i, j).cv, i * CH, j * CH, CH + 0.75, CH + 0.75);
  }
  // Pre-calienta el anillo exterior (máx. 2 chunks por frame)
  let built = 0;
  for (let j = Math.max(0, j0 - 1); j <= Math.min(Rw - 1, j1 + 1) && built < 2; j++) {
    for (let i = Math.max(0, i0 - 1); i <= Math.min(C - 1, i1 + 1) && built < 2; i++) {
      if (!M.cache.has(j * C + i)) { getChunk(i, j); built++; }
    }
  }
}
