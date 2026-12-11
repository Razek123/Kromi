// Recolectables: cristales ilustrados (los 3 colores de la PALETA: rojo, azul, oro, violeta, esmeralda) con imán, flotación senoidal y brillo.
// Si faltan los PNG: cristales facetados vectoriales y baya dorada.
import { TUNING, LIMITS, PIGMENTS, PIGMENT_KEYS, OUTLINE_W } from './config.js';
import { area } from './world.js';
import { hitsWall } from './walls.js';
import { TAU, rand, easeOutBack, shade } from './utils/math.js';
import { OUT, floorShadow, sparklePath } from './render/toon.js';
import { sprites, silhouette } from './assets.js';
import { hitsProp } from './props.js';

const SPR = { red: 'crystalRed', cyan: 'crystalCyan', gold: 'crystalGold', violet: 'crystalViolet', emerald: 'crystalEmerald' };
const CRYSTAL_H = 38;   // alto en pantalla (unidades lógicas)
const BASE = 12;        // el "piso" del cristal queda 12 u bajo su centro de recogida

export const nodes = [];
let spawnT = 0;

function spawnNode(type, x, y) {
  if (nodes.length >= LIMITS.nodes) return;
  nodes.push({ kind: 'crystal', type, x, y, vx: 0, vy: 0, r: 13, t: rand(0, 10), born: 0, sortY: y + BASE });
}

// Color equipado con menos cristales en el piso (los 3 de la PALETA)
const cnt = {};
function leastType() {
  for (const k of PIGMENT_KEYS) cnt[k] = 0;
  for (const n of nodes) if (cnt[n.type] !== undefined) cnt[n.type]++;
  let min = 1e9;
  for (const k of PIGMENT_KEYS) min = Math.min(min, cnt[k]);
  const opts = PIGMENT_KEYS.filter((k) => cnt[k] === min);
  return opts[(Math.random() * opts.length) | 0];
}

function spawnRandom(px, py) {
  let x = 0, y = 0;
  const M = area.wall + 50;
  for (let i = 0; i < 12; i++) {
    x = rand(M, area.w - M); y = rand(M, area.h - M);
    const d = Math.hypot(x - px, y - py);
    if (d > 180 && d < 900 && !hitsProp(x, y, 24) && !hitsWall(x, y + BASE, 26)) break;
  }
  spawnNode(leastType(), x, y);
}

export function initPigments(player) {
  nodes.length = 0;
  PIGMENT_KEYS.forEach((k, i) => {
    const a = (i / 3) * TAU - Math.PI / 2;
    let d = 160, x, y;
    do { x = player.x + Math.cos(a) * d; y = player.y + Math.sin(a) * d; d += 20; } while (d < 320 && hitsProp(x, y, 24));
    spawnNode(k, x, y);
  });
  for (let i = 0; i < 9; i++) spawnRandom(player.x, player.y);
}

// Punto seguro para un cristal: dentro del área, lejos de muros/props y a cierta distancia de Kromi.
export function safeSpot(px, py, dMin, dMax) {
  const M = area.wall + 60;
  for (let i = 0; i < 24; i++) {
    const a = rand(0, Math.PI * 2), d = rand(dMin, dMax);
    const x = px + Math.cos(a) * d, y = py + Math.sin(a) * d;
    if (x < M || y < M + 20 || x > area.w - M || y > area.h - M) continue;
    if (hitsProp(x, y, 26) || hitsWall(x, y + BASE, 30)) continue;
    let crowded = false;
    for (const n of nodes) if (Math.abs(n.x - x) < 40 && Math.abs(n.y - y) < 40) { crowded = true; break; }
    if (!crowded) return { x, y };
  }
  return null;
}

export function spawnCrystal(type, x, y) { spawnNode(type, x, y); }
export function clearNodes() { nodes.length = 0; }
export function saveNodes() { const s = nodes.slice(); nodes.length = 0; return s; }
export function loadNodes(list) { nodes.length = 0; for (const n of list) nodes.push(n); }

// autoSpawn: en el mundo aparecen cristales sueltos; en la arena los genera el calabozo.
export function updatePigments(dt, player, onAbsorb, active, autoSpawn = true) {
  spawnT -= dt;
  if (autoSpawn && spawnT <= 0 && nodes.length < LIMITS.nodes) { spawnRandom(player.x, player.y); spawnT = TUNING.nodeRespawn; }
  const R = TUNING.magnetR * player.magnetMul; // Imán Cromático
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    n.t += dt;
    n.born = Math.min(1, n.born + dt * 3);
    if (!active || player.dead) continue;
    const dx = player.x - n.x, dy = player.y - n.y, d = Math.hypot(dx, dy) || 1;
    if (d < R) {
      const f = 1 - d / R, acc = 600 + 2600 * f * f;
      n.vx += (dx / d) * acc * dt; n.vy += (dy / d) * acc * dt;
    }
    const k = Math.exp(-4 * dt);
    n.vx *= k; n.vy *= k;
    n.x += n.vx * dt; n.y += n.vy * dt;
    n.sortY = n.y + BASE;
    if (d < player.r + n.r * 0.5) { onAbsorb(n.type, n.x, n.y); nodes.splice(i, 1); }
  }
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

const RED_GEM = [0, -18, 9, -9, 9, 9, 0, 18, -9, 9, -9, -9];
const BLUE_GEM = [0, -17, 11, -3, 0, 16, -11, -3];

function drawGem(ctx, type, c) {
  ctx.lineJoin = 'round';
  if (type === 'red') {
    poly(ctx, RED_GEM); ctx.fillStyle = c; ctx.fill();
    poly(ctx, [0, -18, 9, -9, 9, 9, 0, 18]); ctx.fillStyle = shade(c, -0.2); ctx.fill();
    poly(ctx, [0, -18, -9, -9, -3, -6]); ctx.fillStyle = shade(c, 0.45); ctx.fill();
    poly(ctx, [-9, -9, -9, 9, -4, 6, -3, -6]); ctx.fillStyle = shade(c, 0.15); ctx.fill();
    poly(ctx, RED_GEM);
  } else {
    poly(ctx, BLUE_GEM); ctx.fillStyle = c; ctx.fill();
    poly(ctx, [0, -17, 11, -3, 0, 16, 2, -3]); ctx.fillStyle = shade(c, -0.18); ctx.fill();
    poly(ctx, [0, -17, -11, -3, -2, -3]); ctx.fillStyle = shade(c, 0.5); ctx.fill();
    poly(ctx, BLUE_GEM);
  }
  ctx.lineWidth = OUTLINE_W; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(-4, -7, 2, 4.5, 0.5, 0, TAU); ctx.fill();
}

function drawBerry(ctx, c) {
  const balls = [[-6, 3, 7.5], [6, 3, 7.5], [0, -5, 8]];
  ctx.fillStyle = OUT;
  for (const [x, y, r] of balls) { ctx.beginPath(); ctx.arc(x, y, r + OUTLINE_W * 0.55, 0, TAU); ctx.fill(); }
  for (const [x, y, r] of balls) {
    ctx.fillStyle = shade(c, -0.15); ctx.beginPath(); ctx.arc(x, y, r - 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - 1, y - 1.2, r * 0.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#57B34B'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(4, -14, 6, 3, -0.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-3, -14, 5, 2.6, 0.6, 0, TAU); ctx.fill(); ctx.stroke();
}

const hoverOf = (n) => 9 + Math.sin(n.t * 3) * 4;

export function drawCrystalShadow(ctx, n) {
  const s = Math.max(0.01, easeOutBack(n.born)), h = hoverOf(n);
  floorShadow(ctx, n.x, n.y + BASE, 11 * s * (1.15 - h / 40), 4.2 * s);
}

export function drawCrystal(ctx, n) {
  const c = PIGMENTS[n.type].color;
  const s = Math.max(0.01, easeOutBack(n.born));
  const spr = sprites[SPR[n.type]];
  ctx.save();
  ctx.translate(n.x, n.y - hoverOf(n));
  ctx.scale(s, s);
  ctx.rotate(Math.sin(n.t * 2) * 0.1);
  if (spr) {
    const H = CRYSTAL_H, W = H * spr.aspect;
    ctx.drawImage(spr.cv, -W / 2, -H * 0.58, W, H);
    // Brillo sutil: un pulso aditivo de la propia silueta (barato, sin blur)
    const pulse = 0.5 + 0.5 * Math.sin(n.t * 3.4);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.1 + 0.16 * pulse;
    ctx.drawImage(silhouette(spr, c), -W / 2, -H * 0.58, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  } else if (n.type === 'gold') drawBerry(ctx, c);
  else drawGem(ctx, n.type, c);
  // Estrellitas titilantes
  for (let k = 0; k < 2; k++) {
    const ph = n.t * 2.2 + k * 3.1;
    const a = Math.max(0, Math.sin(ph));
    if (a < 0.05) continue;
    sparklePath(ctx, Math.cos(k * 2.4 + 0.6) * 20, Math.sin(k * 2.4 + 0.6) * 18 - 4, 6 * a, 0);
    ctx.fillStyle = k ? '#ffffff' : '#FFF3B0'; ctx.fill();
  }
  ctx.restore();
}
