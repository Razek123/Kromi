// Props de escenario (arbustos y barriles): sprites con colisión circular en la base y Y-sorting.
import { WORLD, COLORS, OUTLINE_W } from './config.js';
import { hitsWall } from './walls.js';
import { portals } from './portals.js';
import { hitsTotem } from './lore.js';
import { nearPuzzle } from './puzzles.js';
import { mulberry32, TAU, rand } from './utils/math.js';
import { onPath, zoneAt, plaza } from './world.js';
import { sprites } from './assets.js';
import { OUT, floorShadow } from './render/toon.js';
import { view } from './canvas.js';

export const props = [];
const WALL = WORLD.wall;

// Proporciones por tipo (si falta el sprite se usan las de los PNG originales).
const KIND = {
  bush: { w: 96, aspect: 512 / 451, col: 0.36, colY: 0.2 },
  barrel: { w: 48, aspect: 416 / 512, col: 0.42, colY: 0.26 },
  crystalProp: { w: 104, aspect: 1, col: 0.3, colY: 0.18 },   // cobertura del Jardín de Cristal
};

export function makeProp(type, x, y, scale = 1) { return make(type, x, y, scale); }
export function saveProps() { const s = props.slice(); props.length = 0; return s; }
export function loadProps(list) { props.length = 0; for (const p of list) props.push(p); }

function make(type, x, y, scale) {
  const k = KIND[type];
  const aspect = sprites[type]?.aspect || k.aspect;
  const w = k.w * scale, h = w / aspect;
  return { kind: 'prop', type, x, y, w, h, colR: w * k.col, colY: y - h * k.colY, sortY: y, flip: Math.random() < 0.5 };
}

function free(x, y, r) {
  if (onPath(x, y, -r - 8) || zoneAt(x, y)) return false;
  if (x < WALL + r || x > WORLD.w - WALL - r || y < WALL + r * 2 || y > WORLD.h - WALL - 4) return false;
  for (const p of props) if (Math.hypot(p.x - x, p.y - y) < p.colR + r + 18) return false;
  if (hitsWall(x, y, r + 30)) return false;
  for (const q of portals) if (Math.hypot(q.x - x, q.y - y) < 190) return false;
  if (hitsTotem(x, y, r + 50) || nearPuzzle(x, y, r)) return false;
  return true;
}

export function initProps() {
  props.length = 0;
  const R = mulberry32(777);
  const W = WORLD.w, H = WORLD.h;
  // Junto a la plaza de inicio: para ver de inmediato el paso por delante/detrás
  const near = [['bush', 1], ['barrel', 1], ['barrel', 0.9], ['bush', 0.85], ['barrel', 1]];
  let tries = 0;
  for (const [type, sc] of near) {
    while (tries++ < 400) {
      const a = R() * TAU, d = plaza.r + 70 + R() * 120;
      const x = plaza.x + Math.cos(a) * d, y = plaza.y + Math.sin(a) * d;
      if (free(x, y, KIND[type].w * sc * 0.45)) { props.push(make(type, x, y, sc)); break; }
    }
  }
  // Arbustos: la mayoría a lo largo de los muros, algunos dispersos
  for (let i = 0; i < 250 && props.length < 104; i++) {
    let x, y;
    if (R() < 0.65) {
      const side = (R() * 4) | 0, t = R();
      x = side === 0 ? WALL + 48 : side === 1 ? W - WALL - 48 : WALL + 60 + t * (W - 2 * WALL - 120);
      y = side >= 2 ? (side === 2 ? WALL + 90 : H - WALL - 14) : WALL + 90 + t * (H - 2 * WALL - 110);
    } else { x = WALL + 80 + R() * (W - 2 * WALL - 160); y = WALL + 120 + R() * (H - 2 * WALL - 180); }
    const sc = 0.8 + R() * 0.4;
    if (Math.hypot(x - plaza.x, y - plaza.y) > 320 && free(x, y, KIND.bush.w * sc * 0.45)) props.push(make('bush', x, y, sc));
  }
  // Grupos de barriles junto a los caminos
  for (let g = 0; g < 135 && props.length < 158; g++) {
    const x = WALL + 80 + R() * (W - 2 * WALL - 160), y = WALL + 120 + R() * (H - 2 * WALL - 180);
    if (!onPath(x, y, -90) || Math.hypot(x - plaza.x, y - plaza.y) < 320) continue; // cerca, pero fuera del camino
    const n = 1 + ((R() * 3) | 0);
    for (let k = 0; k < n; k++) {
      const px = x + (k - (n - 1) / 2) * 44 + (R() - 0.5) * 10, py = y + (k % 2) * 22;
      const sc = 0.9 + R() * 0.2;
      if (free(px, py, KIND.barrel.w * sc * 0.45)) props.push(make('barrel', px, py, sc));
    }
  }
}

// Empuja un círculo (x, y, r) fuera de las bases de los props. obj.x/obj.y se modifican.
export function collideProps(obj, offY, r) {
  for (const p of props) {
    const dx = obj.x - p.x, dy = obj.y + offY - p.colY;
    const m = r + p.colR;
    if (dx * dx + dy * dy >= m * m) continue;
    const d = Math.hypot(dx, dy) || 0.001;
    obj.x += (dx / d) * (m - d);
    obj.y += (dy / d) * (m - d);
  }
}

export function hitsProp(x, y, r) {
  for (const p of props) {
    const dx = x - p.x, dy = y - p.colY, m = r + p.colR;
    if (dx * dx + dy * dy < m * m) return true;
  }
  return false;
}

export function propVisible(p, cx, cy) {
  return Math.abs(p.x - cx) < view.w / 2 + p.w && p.y > cy - view.h / 2 - 20 && p.y - p.h < cy + view.h / 2 + 20;
}

export function drawPropShadow(ctx, p) {
  floorShadow(ctx, p.x, p.y - p.h * 0.03, p.w * (p.type === 'bush' ? 0.5 : 0.52), p.w * (p.type === 'bush' ? 0.15 : 0.17));
}

export function drawProp(ctx, p) {
  const s = sprites[p.type];
  if (s) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.flip && p.type === 'bush') ctx.scale(-1, 1);
    ctx.drawImage(s.cv, -p.w / 2, -p.h, p.w, p.h);
    ctx.restore();
    return;
  }
  if (p.type === 'bush') drawBushFallback(ctx, p);
  else if (p.type === 'crystalProp') drawCrystalFallback(ctx, p);
  else drawBarrelFallback(ctx, p);
}

// ---------- Fallback procedural (si falta el PNG) ----------
function drawBushFallback(c, p) {
  const r = p.w * 0.3, x = p.x, y = p.y - r * 0.9;
  const lobes = [[-r * 0.6, r * 0.1, r * 0.66], [r * 0.6, r * 0.12, r * 0.64], [0, -r * 0.35, r * 0.78]];
  c.fillStyle = OUT;
  for (const [dx, dy, rr] of lobes) { c.beginPath(); c.arc(x + dx, y + dy, rr + OUTLINE_W * 0.6, 0, TAU); c.fill(); }
  c.fillStyle = '#4FA845';
  for (const [dx, dy, rr] of lobes) { c.beginPath(); c.arc(x + dx, y + dy, rr - 1, 0, TAU); c.fill(); }
  c.fillStyle = '#74CF62';
  for (const [dx, dy, rr] of lobes) { c.beginPath(); c.arc(x + dx - rr * 0.2, y + dy - rr * 0.25, rr * 0.55, 0, TAU); c.fill(); }
}

function drawCrystalFallback(c, p) {
  c.lineWidth = OUTLINE_W; c.strokeStyle = OUT; c.lineJoin = 'round';
  for (const [dx, h, w, col] of [[-0.22, 0.62, 0.2, '#B79CFF'], [0.2, 0.5, 0.18, '#8FE3FF'], [0, 0.9, 0.24, '#D7C8FF']]) {
    const x = p.x + dx * p.w, y = p.y, W = w * p.w, H = h * p.h;
    c.beginPath(); c.moveTo(x - W / 2, y); c.lineTo(x - W / 2, y - H * 0.75); c.lineTo(x, y - H); c.lineTo(x + W / 2, y - H * 0.75); c.lineTo(x + W / 2, y); c.closePath();
    c.fillStyle = col; c.fill(); c.stroke();
  }
}

function drawBarrelFallback(c, p) {
  const w = p.w, h = p.h, x = p.x - w / 2, y = p.y - h;
  c.lineWidth = OUTLINE_W; c.strokeStyle = OUT;
  c.fillStyle = '#C47A3A'; c.beginPath(); c.roundRect(x, y, w, h, w * 0.3); c.fill(); c.stroke();
  c.fillStyle = '#E0A060'; c.beginPath(); c.ellipse(p.x, y + h * 0.12, w * 0.42, h * 0.1, 0, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#4A4E66';
  for (const f of [0.38, 0.72]) { c.beginPath(); c.rect(x, y + h * f, w, h * 0.09); c.fill(); c.stroke(); }
}
