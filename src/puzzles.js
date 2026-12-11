// Puzles de color en la Pradera Prisma: 3 recintos secretos (muro en "U") con la entrada bloqueada.
//  - Zarza (puzzle-bramble): solo la rompe el Rojo Coral (explosión).
//  - Núcleo de lava (puzzle-core): se enfría con impactos Cian Eléctrico (si dejas de disparar, se recalienta).
//  - Tótem (puzzle-totem): se carga con Oro Solar.
// Color equivocado → vibra y muestra una burbuja con el color correcto. Resuelto → cofre (40 de Esencia).
import { chestEss } from './customization.js';
import { COLORS, OUTLINE_W, RAINBOW, PIGMENTS } from './config.js';
import { BIOME, mapPt } from './data/biomes.js';
import { TAU, rand, pick, easeOutBack } from './utils/math.js';
import { sprites, silhouette } from './assets.js';
import { zones, onPath, plaza, area } from './world.js';
import { addWallH, addWallV, addCollider, removeCollider, hitsWall } from './walls.js';
import { portals } from './portals.js';
import { totems } from './lore.js';
import { save, addTo } from './storage.js';
import { dropCoins } from './loot.js';
import { burst, emit, sparkles, splash, haptic } from './fx.js';
import { addShake } from './camera.js';
import { OUT, floorShadow, sparklePath } from './render/toon.js';
import { sfxPuzzleHit, sfxWrong, sfxFanfare, sfxChest } from './audio.js';

const DEF = {
  bramble: { need: 'red', w: 196, hw: 108, inc: 0.34, sprite: 'bramble', anchor: BIOME.map.anchors.bramble },
  core: { need: 'cyan', w: 118, hw: 76, inc: 0.065, sprite: 'core', anchor: BIOME.map.anchors.core, decay: 0.07 },
  totem: { need: 'gold', w: 96, hw: 76, inc: 0.2, sprite: 'ptotem', anchor: BIOME.map.anchors.totem },
};
export const PUZZLE_IDS = Object.keys(DEF);
const CHEST_ESSENCE = 40;

export const puzzles = [];
export const chests = [];

// ¿Cabe un recinto con su entrada en (x, y)? Lejos de caminos, zonas, portales, tótems, plaza y muros.
function fits(x, y, hw) {
  const x0 = x - hw - 70, x1 = x + hw + 70, y0 = y - 170, y1 = y + 110;
  // + espacio libre al sur para acercarse y disparar (fuera de los botones táctiles)
  if (x0 < area.wall + 20 || x1 > area.w - area.wall - 20 || y0 < area.wall + 40 || y1 + 150 > area.h - area.wall - 20) return false;
  for (let sx = x - hw; sx <= x + hw; sx += 30) for (let sy = y1; sy <= y1 + 150; sy += 30) if (hitsWall(sx, sy, 10)) return false;
  for (let sx = x0; sx <= x1; sx += 30) for (let sy = y0; sy <= y1; sy += 30) {
    if (onPath(sx, sy, -24)) return false;
    if (hitsWall(sx, sy, 10)) return false;
  }
  for (const z of zones) if (Math.hypot(x - z.x, y - z.y) < z.r + hw + 90) return false;
  for (const p of portals) if (Math.hypot(x - p.x, y - p.y) < 320) return false;
  for (const t of totems) if (Math.hypot(x - t.x, y - t.y) < 260) return false;
  return Math.hypot(x - plaza.x, y - plaza.y) > 480;
}

export function initPuzzles() {
  puzzles.length = 0; chests.length = 0;
  for (const id of PUZZLE_IDS) {
    const D = DEF[id];
    const A = mapPt(D.anchor);
    let [x, y] = A;
    for (let k = 0; k < 900; k++) {
      const a = k * 2.4, d = 7 * Math.sqrt(k) * 5;
      const cx = Math.round(A[0] + Math.cos(a) * d), cy = Math.round(A[1] + Math.sin(a) * d);
      if (fits(cx, cy, D.hw)) { x = cx; y = cy; break; }
    }
    // Recinto: muro al fondo y pilares a los lados; la entrada (abajo) la tapa el obstáculo
    addWallH(x, y - 100, 2 * D.hw + 58);
    addWallV(x - D.hw, y - 90, y + 26);
    addWallV(x + D.hw, y - 90, y + 26);
    const solved = save.puzzles.includes(id);
    const pz = {
      kind: 'puzzle', id, type: id, need: D.need, D, x, y: y + 46, sortY: y + 46,
      prog: solved ? 1 : 0, state: solved ? 'open' : 'locked', shake: 0, hintT: 0, openT: 0, t: rand(0, 9),
      idle: 9, fxT: 0, col: null,
    };
    if (!solved) pz.col = addCollider(x - D.hw + 12, y + 16, x + D.hw - 12, y + 52);
    puzzles.push(pz);
    if (!save.chests.includes(id)) chests.push({ kind: 'chest', id, x, y: y - 22, sortY: y - 22, t: rand(0, 9), grow: solved ? 1 : 0, live: solved });
  }
}

// Zona ocupada por un recinto (los props no se colocan ahí).
export const nearPuzzle = (x, y, r) => puzzles.some((p) => Math.abs(x - p.x) < p.D.hw + 60 + r && y > p.y - 190 - r && y < p.y + 70 + r);

// Obstáculo bloqueado en (x, y) para los proyectiles (solo en el mundo).
export function puzzleAt(x, y, r) {
  if (area.id !== 'world') return null;
  for (const p of puzzles) {
    if (p.state !== 'locked') continue;
    if (Math.abs(x - p.x) < p.D.w * 0.5 + r && y > p.y - p.D.w * 0.75 - r && y < p.y + 12 + r) return p;
  }
  return null;
}
export function puzzlesInRadius(x, y, R, out) {
  out.length = 0;
  if (area.id !== 'world') return out;
  for (const p of puzzles) if (p.state === 'locked' && Math.hypot(p.x - x, p.y - 30 - y) < R + p.D.w * 0.45) out.push(p);
  return out;
}

// Impacto de un disparo (type: mint | red | cyan | gold | beam) sobre un obstáculo.
export function hitPuzzle(p, type) {
  if (p.state !== 'locked') return;
  if (type === p.need) {
    p.prog = Math.min(1, p.prog + p.D.inc);
    p.shake = Math.max(p.shake, 0.35);
    p.idle = 0;
    const c = PIGMENTS[p.need].color;
    burst(p.x + rand(-20, 20), p.y - p.D.w * 0.35, c, 6, 170, { size: 4 });
    if (p.type === 'core') for (let i = 0; i < 2; i++) emit(p.x + rand(-30, 30), p.y - p.D.w * 0.7, '#ffffff', { vx: rand(-20, 20), vy: rand(-90, -50), life: 0.8, size: rand(5, 8), drag: 1.5 });
    sfxPuzzleHit(p.prog);
    if (p.prog >= 1) solve(p);
  } else {
    p.shake = 1;
    if (p.hintT < 1.1) { sfxWrong(); haptic(12); }
    p.hintT = 1.8;
    burst(p.x, p.y - p.D.w * 0.4, '#ffffff', 3, 100, { size: 3 });
  }
}

function solve(p) {
  p.state = 'opening';
  p.openT = 0;
  if (p.col) { removeCollider(p.col); p.col = null; }
  addTo('puzzles', p.id);
  const c = PIGMENTS[p.need].color;
  burst(p.x, p.y - 40, c, 22, 320, { size: 5.5, life: 0.7 });
  burst(p.x, p.y - 40, '#ffffff', 1, 0, { kind: 2, size: 150, life: 0.45 });
  for (const col of RAINBOW) burst(p.x, p.y - 40, col, 3, 260, { size: 4.5 });
  sparkles(p.x, p.y - 50, 10, 260);
  splash(p.x, p.y + 10, 40, c);
  addShake(0.45);
  haptic([30, 40, 60]);
  sfxFanfare();
  const ch = chests.find((k) => k.id === p.id);
  if (ch) { ch.live = true; ch.grow = 0; }
}

// El cofre explota en Esencia al tocarlo.
export function updatePuzzles(dt, pl) {
  for (const p of puzzles) {
    p.t += dt;
    p.shake = Math.max(0, p.shake - dt * 3);
    p.hintT = Math.max(0, p.hintT - dt);
    p.idle += dt;
    if (p.state === 'locked' && p.D.decay && p.idle > 1 && p.prog > 0) p.prog = Math.max(0, p.prog - p.D.decay * dt);
    if (p.state === 'opening') { p.openT += dt; if (p.openT > 0.6) p.state = 'open'; }
    // Ambientación: vapor del núcleo, chispas del tótem, gotas de la zarza
    p.fxT -= dt;
    if (p.state === 'locked' && p.fxT <= 0) {
      p.fxT = p.type === 'core' ? 0.3 : 0.5;
      if (p.type === 'core') emit(p.x + rand(-25, 25), p.y - p.D.w * 0.8, p.prog > 0.5 ? '#E8FBFF' : '#ffffff', { vx: rand(-10, 10), vy: rand(-60, -30), life: 1, size: rand(4, 7), drag: 1 });
      else if (p.type === 'totem') emit(p.x + rand(-14, 14), p.y - p.D.w * 1.25, p.prog > 0 ? COLORS.gold : '#FFF6C2', { vx: rand(-10, 10), vy: rand(-40, -15), life: 0.9, size: 3, kind: 1 });
      else emit(p.x + rand(-80, 80), p.y - rand(10, 60), COLORS.ink, { vx: 0, vy: 20, grav: 200, life: 0.5, size: 3 });
    }
  }
  for (let i = chests.length - 1; i >= 0; i--) {
    const c = chests[i];
    if (!c.live) continue;
    c.t += dt;
    c.grow = Math.min(1, c.grow + dt * 1.8);
    if (!pl.dead && c.grow > 0.6 && Math.hypot(pl.x - c.x, pl.y - c.y) < 54) openChest(c, i);
  }
}

function openChest(c, i) {
  chests.splice(i, 1);
  addTo('chests', c.id);
  dropCoins(c.x, c.y - 24, chestEss(CHEST_ESSENCE / 2), false, 2);   // + Rey de Cromalia
  for (const col of RAINBOW) burst(c.x, c.y - 30, col, 5, 320, { size: 5, up: 120 });
  burst(c.x, c.y - 30, COLORS.gold, 12, 260, { size: 5 });
  burst(c.x, c.y - 30, '#ffffff', 1, 0, { kind: 2, size: 120, life: 0.4 });
  sparkles(c.x, c.y - 30, 10, 280);
  addShake(0.4);
  haptic([20, 30, 50]);
  sfxChest();
}

// ---------- Dibujo ----------
export function puzzleVisible(p, cx, cy, vw, vh) {
  return p.state !== 'open' && Math.abs(p.x - cx) < vw / 2 + 140 && Math.abs(p.y - cy) < vh / 2 + 220;
}
export function chestVisible(c, cx, cy, vw, vh) {
  return c.live && Math.abs(c.x - cx) < vw / 2 + 80 && Math.abs(c.y - cy) < vh / 2 + 120;
}

export function drawPuzzleShadow(ctx, p) {
  const k = p.state === 'opening' ? 1 - p.openT / 0.6 : 1;
  floorShadow(ctx, p.x, p.y, p.D.w * 0.5 * k, 12 * k);
}

export function drawPuzzle(ctx, p) {
  const spr = sprites[p.D.sprite];
  const W = p.D.w, open = p.state === 'opening' ? p.openT / 0.6 : 0;
  const sh = Math.sin(p.t * 60) * 5 * p.shake;
  const sc = 1 - open * 0.7;
  ctx.save();
  ctx.translate(p.x + sh, p.y);
  ctx.scale(sc * (1 + 0.04 * p.shake), sc * (1 - 0.03 * p.shake));
  ctx.globalAlpha = 1 - open;
  if (spr) {
    const H = W / spr.aspect;
    ctx.drawImage(spr.cv, -W / 2, -H, W, H);
    // Tinte de progreso: el núcleo se enfría (cian), el tótem se carga (oro), la zarza se agrieta (rojo)
    const tint = p.type === 'core' ? COLORS.cyan : p.type === 'totem' ? COLORS.gold : COLORS.red;
    const a = (p.type === 'bramble' ? 0.25 : 0.55) * p.prog + (p.shake > 0.3 && p.hintT === 0 ? 0.3 : 0);
    if (a > 0.01) { ctx.globalAlpha = Math.min(1, a) * (1 - open); ctx.drawImage(silhouette(spr, tint), -W / 2, -H, W, H); }
  } else drawFallback(ctx, p, W);
  ctx.restore();
  if (p.state !== 'locked') return;
  // Medidor de progreso del color correcto
  if (p.prog > 0.001) {
    const bw = 64, bx = p.x - bw / 2, by = p.y - (spr ? W / spr.aspect : W) - 18;
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, 11, 5); ctx.fill();
    ctx.fillStyle = PIGMENTS[p.need].color; ctx.beginPath(); ctx.roundRect(bx, by, bw * p.prog, 7, 3.5); ctx.fill();
  }
  // Burbuja con el color correcto (tras un disparo equivocado)
  if (p.hintT > 0) drawHint(ctx, p, spr);
}

function gemPath(ctx, type, s) {
  ctx.beginPath();
  if (type === 'red') { ctx.moveTo(0, -s); ctx.lineTo(s * 0.55, -s * 0.45); ctx.lineTo(s * 0.55, s * 0.45); ctx.lineTo(0, s); ctx.lineTo(-s * 0.55, s * 0.45); ctx.lineTo(-s * 0.55, -s * 0.45); }
  else if (type === 'cyan') { ctx.moveTo(0, -s); ctx.lineTo(s * 0.65, -s * 0.15); ctx.lineTo(0, s); ctx.lineTo(-s * 0.65, -s * 0.15); }
  else { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; ctx.moveTo(Math.cos(a) * s * 0.45 + s * 0.42, Math.sin(a) * s * 0.45); ctx.arc(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45, s * 0.42, 0, TAU); } }
  ctx.closePath();
}

function drawHint(ctx, p, spr) {
  const a = Math.min(1, p.hintT * 3), pop = easeOutBack(Math.min(1, (1.8 - p.hintT) * 5));
  const top = p.y - (spr ? p.D.w / spr.aspect : p.D.w) - 46 + Math.sin(p.t * 5) * 3;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(p.x, top);
  ctx.scale(pop, pop);
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  // Globo con colita
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0.62 * Math.PI, 0.38 * Math.PI);
  ctx.lineTo(0, 30);
  ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
  gemPath(ctx, p.need, 12);
  ctx.fillStyle = PIGMENTS[p.need].color; ctx.fill();
  ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

function drawFallback(ctx, p, W) {
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  if (p.type === 'bramble') {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      for (let x = -W / 2; x <= W / 2; x += 8) { const y = -22 - i * 14 + Math.sin(x * 0.07 + i * 2) * 12; x === -W / 2 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.lineWidth = 11; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = '#7A5230'; ctx.stroke();
    }
    ctx.fillStyle = '#9B5DE5';
    for (let x = -W / 2 + 10; x < W / 2; x += 22) { ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x + 5, -56); ctx.lineTo(x + 10, -40); ctx.fill(); }
  } else if (p.type === 'core') {
    ctx.fillStyle = '#4A4458'; ctx.beginPath(); ctx.roundRect(-W / 2, -W * 0.9, W, W * 0.9, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FF7A2E'; ctx.beginPath(); ctx.ellipse(0, -W * 0.82, W * 0.34, W * 0.18, 0, 0, TAU); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#B9B2D6'; ctx.beginPath(); ctx.roundRect(-W * 0.32, -W * 1.4, W * 0.64, W * 1.4, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9A93B8'; ctx.beginPath(); ctx.roundRect(-W / 2, -18, W, 18, 6); ctx.fill(); ctx.stroke();
  }
}

export function drawChestShadow(ctx, c) {
  const g = easeOutBack(c.grow);
  floorShadow(ctx, c.x, c.y, 34 * g, 11 * g);
}

export function drawChest(ctx, c) {
  const spr = sprites.chest;
  const g = Math.max(0.01, easeOutBack(c.grow));
  const bob = Math.abs(Math.sin(c.t * 3)) * 4;   // saltito de "¡tócame!"
  const W = 72;
  ctx.save();
  ctx.translate(c.x, c.y - bob);
  ctx.scale(g * (1 + 0.04 * Math.sin(c.t * 6)), g);
  if (spr) { const H = W / spr.aspect; ctx.drawImage(spr.cv, -W / 2, -H, W, H); }
  else {
    ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT;
    ctx.fillStyle = '#A0652E'; ctx.beginPath(); ctx.roundRect(-W / 2, -56, W, 56, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.gold; ctx.fillRect(-W / 2, -34, W, 9); ctx.strokeRect(-W / 2, -34, W, 9);
    ctx.fillStyle = pick(RAINBOW); ctx.beginPath(); ctx.arc(0, -30, 8, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  const tw = Math.sin(c.t * 2.6);
  if (tw > 0.5) { sparklePath(ctx, c.x + 26, c.y - 58 - bob, 8 * tw); ctx.fillStyle = '#ffffff'; ctx.fill(); }
}

