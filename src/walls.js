// Muros interiores (prop-wall.webp): tramos horizontales y columnas de pilares apilados.
// Colisión rectangular por la "huella" en el piso + Y-sorting por la base de cada pieza.
// El muro perimetral de cada mapa va horneado en los chunks (world.js), no aquí.
import { sprites } from './assets.js';
import { wallBlock, WALL_SEG_W, plaza, onPath } from './world.js';
import { floorShadow } from './render/toon.js';
import { view } from './canvas.js';

const WALL_ASPECT = 768 / 255;
const DEPTH = 20;          // profundidad de la huella (u)
const CELL = 128;

export const walls = [];   // piezas dibujables { kind:'wall', x, y(base), w, h, s0, s1, sortY }
const rects = [];          // colisionadores { x0, y0, x1, y1 }
let grid = new Map();

function addRect(r) {
  rects.push(r);
  for (let gy = Math.floor(r.y0 / CELL); gy <= Math.floor(r.y1 / CELL); gy++) {
    for (let gx = Math.floor(r.x0 / CELL); gx <= Math.floor(r.x1 / CELL); gx++) {
      const k = gy * 1024 + gx;
      let l = grid.get(k);
      if (!l) grid.set(k, (l = []));
      l.push(r);
    }
  }
}

// Colisionador suelto sin dibujo (obstáculos de puzle). Devuelve el rect para poder quitarlo.
export function addCollider(x0, y0, x1, y1) { const r = { x0, y0, x1, y1 }; addRect(r); return r; }
export function removeCollider(r) {
  const i = rects.indexOf(r);
  if (i < 0) return;
  rects.splice(i, 1);
  for (const l of grid.values()) { const j = l.indexOf(r); if (j >= 0) l.splice(j, 1); }
}

// v1.0 Campaña Parte 2 (arenaLayouts.js): pilar circular (colisión suave, bloquea disparos) y foso
// (bloquea el paso por tierra; Kromi lo cruza con Dash, los voladores y los disparos pasan por encima).
export function addCircleCollider(cx, cy, cr) { const r = { x0: cx - cr, y0: cy - cr, x1: cx + cr, y1: cy + cr, c: true, cx, cy, cr }; addRect(r); return r; }
export function addMoat(x0, y0, x1, y1) { const r = { x0, y0, x1, y1, moat: true }; addRect(r); return r; }
const overMoat = (obj) => obj.fly || (obj.kind === 'kromi' && obj.dashT > 0);

export function clearWalls() { walls.length = 0; rects.length = 0; grid = new Map(); }

// Tramo horizontal centrado en x con su base (pie) en y.
export function addWallH(x, y, w = WALL_SEG_W) {
  const h = w / WALL_ASPECT;
  walls.push({ kind: 'wall', x, y, w, h, s0: 0, s1: 1, sortY: y });
  addRect({ x0: x - w / 2 + 6, y0: y - DEPTH, x1: x + w / 2 - 6, y1: y });
}

// Columna vertical de pilares en x, desde y0 hasta y1 (bases).
export function addWallV(x, y0, y1) {
  const pw = 46, ph = 56, step = 28;
  let i = 0;
  for (let y = y0; y <= y1; y += step, i++) {
    const alt = i & 1;
    walls.push({ kind: 'wall', x, y, w: pw, h: ph, s0: alt ? 0.74 : 0, s1: alt ? 1 : 0.26, sortY: y });
  }
  addRect({ x0: x - pw / 2 + 3, y0: y0 - DEPTH, x1: x + pw / 2 - 3, y1: y1 });
}

// Mundo: tramos que enmarcan la plaza de inicio sin bloquear los caminos.
export function initWorldWalls() {
  for (const sy of [-1, 1]) for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = plaza.x + sx * (205 + k * 35), y = plaza.y + sy * 175 + (sy > 0 ? 30 : 0);
      let blocked = false;
      for (let t = -0.5; t <= 0.5; t += 0.125) if (onPath(x + t * WALL_SEG_W, y - 10, -14) || onPath(x + t * WALL_SEG_W, y - 40, -14)) { blocked = true; break; }
      if (!blocked) { addWallH(x, y); break; }
    }
  }
}

// Snapshot para alternar entre mundo y arena.
export function saveWalls() { return { walls: walls.slice(), rects: rects.slice() }; }
export function loadWalls(snap) {
  clearWalls();
  for (const w of snap.walls) walls.push(w);
  for (const r of snap.rects) addRect(r);
}

function near(x, y) { return grid.get(Math.floor(y / CELL) * 1024 + Math.floor(x / CELL)); }

// Empuja un círculo (obj.x, obj.y + offY, r) fuera de los muros.
export function collideWalls(obj, offY, r) {
  for (let pass = 0; pass < 2; pass++) {
    const cx = obj.x, cy = obj.y + offY;
    let hit = false;
    for (let gy = Math.floor((cy - r) / CELL); gy <= Math.floor((cy + r) / CELL); gy++) {
      for (let gx = Math.floor((cx - r) / CELL); gx <= Math.floor((cx + r) / CELL); gx++) {
        const l = grid.get(gy * 1024 + gx);
        if (!l) continue;
        for (const q of l) {
          if (q.moat && overMoat(obj)) continue;
          if (q.c) {   // pilar circular: empujón radial (se desliza alrededor)
            const dx = obj.x - q.cx, dy = obj.y + offY - q.cy, d = Math.hypot(dx, dy), m = r + q.cr;
            if (d >= m) continue;
            hit = true;
            if (d > 1e-3) { obj.x += (dx / d) * (m - d); obj.y += (dy / d) * (m - d); } else obj.y += m;
            continue;
          }
          const px = Math.max(q.x0, Math.min(obj.x, q.x1)), py = Math.max(q.y0, Math.min(obj.y + offY, q.y1));
          const dx = obj.x - px, dy = obj.y + offY - py, d2 = dx * dx + dy * dy;
          if (d2 >= r * r) continue;
          hit = true;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2), push = r - d;
            obj.x += (dx / d) * push; obj.y += (dy / d) * push;
          } else { // centro dentro del rectángulo: salir por el lado más cercano
            const l0 = obj.x - q.x0, r0 = q.x1 - obj.x, t0 = obj.y + offY - q.y0, b0 = q.y1 - (obj.y + offY);
            const m = Math.min(l0, r0, t0, b0);
            if (m === l0) obj.x = q.x0 - r; else if (m === r0) obj.x = q.x1 + r;
            else if (m === t0) obj.y = q.y0 - r - offY; else obj.y = q.y1 + r - offY;
          }
        }
      }
    }
    if (!hit) return false;
  }
  return true;
}

// shot: un disparo vuela por encima de los fosos (solo lo paran muros y pilares)
export function hitsWall(x, y, r = 0, shot = false) {
  for (let gy = Math.floor((y - r) / CELL); gy <= Math.floor((y + r) / CELL); gy++) {
    for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++) {
      const l = grid.get(gy * 1024 + gx);
      if (!l) continue;
      for (const q of l) {
        if (q.moat && shot) continue;
        if (q.c) { if ((x - q.cx) ** 2 + (y - q.cy) ** 2 < (r + q.cr) ** 2) return true; continue; }
        const px = Math.max(q.x0, Math.min(x, q.x1)), py = Math.max(q.y0, Math.min(y, q.y1));
        if ((x - px) ** 2 + (y - py) ** 2 < r * r || (r === 0 && px === x && py === y)) return true;
      }
    }
  }
  return false;
}

export { near as wallsNear };

export function wallVisible(w, cx, cy) {
  return Math.abs(w.x - cx) < view.w / 2 + w.w && w.y > cy - view.h / 2 - 20 && w.y - w.h < cy + view.h / 2 + 20;
}

export function drawWallShadow(ctx, w) {
  if (w.shadow) { w.shadow(ctx, w); return; }
  if (w.w > 60) { ctx.fillStyle = 'rgba(28,22,48,0.28)'; ctx.beginPath(); ctx.roundRect(w.x - w.w / 2 + 4, w.y - 4, w.w - 8, 12, 6); ctx.fill(); }
  else floorShadow(ctx, w.x, w.y + 2, w.w * 0.55, 7);
}

export function drawWall(ctx, w) {
  if (w.draw) { w.draw(ctx, w); return; }
  const s = sprites.wall;
  const x = w.x - w.w / 2, y = w.y - w.h;
  if (s) ctx.drawImage(s.cv, s.w * w.s0, 0, s.w * (w.s1 - w.s0), s.h, x, y, w.w, w.h);
  else wallBlock(ctx, x + 1, y + 1, w.w - 2, w.h - 2);
}
