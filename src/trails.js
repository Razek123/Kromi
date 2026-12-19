// v1.0 · Estelas de Luz: cinta suave de segmentos interpolados + partículas recicladas detrás de Kromi al
// correr; se intensifica durante el Dash y estalla en un destello al iniciarlo.
// Rendimiento (60 FPS en gama media): búfer circular fijo de puntos y pool fijo de partículas por estela;
// nada se crea por cuadro. Dos instancias: la del juego (player.js → main.js) y la vista previa del
// Santuario (lobby.js, un emisor que orbita el pedestal).
import { RAINBOW } from './config.js';
import { TAU, rand } from './utils/math.js';
import { sparklePath, OUT } from './render/toon.js';

// w: ancho de la cinta · glow/col/core: capas (halo, cuerpo, núcleo) · part: tipo de partícula · pc: sus colores
const STYLE = {
  cyan_comet: { w: 12, glow: '#4CD4FF', col: ['#4CD4FF'], core: '#FFFFFF', part: 'spark', pc: ['#4CD4FF', '#FFFFFF', '#A8EEFF'], life: 0.26 },
  stardust: { w: 11, glow: '#FFE680', col: ['#F8B830'], core: '#FFF3C4', part: 'star', pc: ['#F8B830', '#FFE680', '#FFFFFF'], life: 0.32 },
  solar_fire: { w: 14, glow: '#FF5E3A', col: ['#FF8A3D', '#FFB82E'], core: '#FFE7A3', part: 'ember', pc: ['#FF8A3D', '#FFD23F', '#FF5E3A'], life: 0.28 },
  neon_crystal: { w: 10, glow: '#FF5E7E', col: ['#4CD4FF', '#FF5E7E'], core: '#FFFFFF', part: 'shard', pc: ['#4CD4FF', '#FF5E7E', '#FFFFFF'], life: 0.26 },
  cosmic_galaxy: { w: 16, glow: '#7B5CFF', col: ['#3B2D8F', '#6A45D8'], core: '#C9B8FF', part: 'micro', pc: ['#FFFFFF', '#B9E6FF', '#FFD23F'], life: 0.36 },
  arkaden_prism: { w: 14, glow: '#FFD23F', col: RAINBOW, core: '#FFFFFF', part: 'obsidian', pc: ['#232136', '#FFD23F', '#FFFFFF'], life: 0.32, rainbow: true },
  // Beta · Estelas de Jefe (Drops)
  tinta_pura: { w: 13, glow: '#6C5CE7', col: ['#2E2A6B', '#4A3FA8'], core: '#B9B0FF', part: 'micro', pc: ['#232136', '#4A3FA8', '#B9B0FF'], life: 0.3 },
  prisma_reina: { w: 11, glow: '#B79CFF', col: ['#8E7CE0', '#4CD4FF'], core: '#FFFFFF', part: 'shard', pc: ['#B79CFF', '#4CD4FF', '#FFFFFF'], life: 0.28 },
  obsidiana_lord: { w: 14, glow: '#FFB82E', col: ['#232136', '#3A3550'], core: '#FFD23F', part: 'obsidian', pc: ['#232136', '#FFB82E', '#FFFFFF'], life: 0.32 },
};
// Paleta de la estela (sellos de pintura del Dash en player.js); null = arcoíris de siempre
export const trailColors = (id) => (STYLE[id] ? STYLE[id].pc.concat(STYLE[id].col) : null);

const N = 28, P = 72;
const W2 = 2;   // Pulido Isaac: cinta al doble de grosor
export function makeTrail() {
  const T = { xs: new Float32Array(N), ys: new Float32Array(N), ts: new Float32Array(N), head: 0, n: 0, t: 0, acc: 0, flash: 0, fx: 0, fy: 0, fc: null, boost: 0, con: 0, cn: 0, cq: [], parts: [] };
  for (let i = 0; i < P; i++) T.parts.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, c: '#fff', rot: 0, fl: 0, ph: 0 });
  return T;
}
export function clearTrail(T) { T.n = 0; T.flash = 0; T.con = 0; for (const q of T.parts) q.on = false; }

function spawn(T, S, x, y, vx, vy, big = 1) {
  let q = null;
  for (const o of T.parts) if (!o.on) { q = o; break; }
  if (!q) return;
  q.on = true; q.x = x + rand(-5, 5); q.y = y + rand(-5, 5);
  q.vx = vx; q.vy = vy;
  if (S.part === 'ember') q.vy -= rand(40, 90);     // brasas ascendentes
  q.life = q.max = rand(0.35, 0.6) * (S.part === 'micro' ? 1.4 : 1);
  q.size = rand(2.5, 4.5) * big * (S.part === 'star' || S.part === 'micro' ? 1.6 : 1);
  q.c = S.pc[(Math.random() * S.pc.length) | 0];
  q.rot = rand(0, TAU);
  q.fl = Math.random() < 0.5 ? rand(18, 40) : 0;   // partículas flotantes: suben y ondulan
  q.ph = rand(0, TAU);
  return q;
}

// x, y: punto de emisión (a ras del cuerpo, detrás de Kromi) · speed: px/s · dashing: Dash en curso
export function updateTrail(T, dt, id, x, y, speed, dashing) {
  T.t += dt;
  const S = STYLE[id];
  for (const q of T.parts) if (q.on) {
    q.life -= dt;
    if (q.life <= 0) { q.on = false; continue; }
    const k = Math.exp(-3 * dt);
    q.vx *= k; q.vy *= k;
    q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * 3;
    if (q.fl) { q.y -= q.fl * dt; q.x += Math.sin(T.t * 5 + q.ph) * 14 * dt; }
  }
  if (T.flash > 0) T.flash = Math.max(0, T.flash - dt * 3.5);
  if (T.con > 0) T.con = Math.max(0, T.con - dt);
  T.boost += ((dashing ? 1 : 0) - T.boost) * Math.min(1, dt * 12);
  if (!S) { T.n = 0; return; }
  // Puntos: uno cada ~6 px de avance (búfer circular)
  const li = (T.head - 1 + N) % N;
  if (!T.n || Math.hypot(x - T.xs[li], y - T.ys[li]) > 6) {
    T.xs[T.head] = x; T.ys[T.head] = y; T.ts[T.head] = T.t;
    T.head = (T.head + 1) % N; T.n = Math.min(N, T.n + 1);
  }
  // Partículas: según lo recorrido (el Dash suelta el triple)
  T.acc += speed * dt * (dashing ? 3 : 1);
  const every = dashing ? 9 : 26;
  while (T.acc > every) {
    T.acc -= every;
    if (speed > 40) spawn(T, S, x, y, rand(-30, 30), rand(-30, 20), dashing ? 1.3 : 1);
  }
}

// Destello al iniciar el Dash
export function trailBurst(T, id, x, y) {
  const S = STYLE[id];
  if (!S) return;
  T.flash = 1; T.fx = x; T.fy = y; T.fc = null;
  for (let i = 0; i < 14; i++) { const a = rand(0, TAU), s = rand(80, 240); spawn(T, S, x, y, Math.cos(a) * s, Math.sin(a) * s, 1.3); }
}

export function drawTrail(ctx, T, id) {
  const S = STYLE[id];
  if (!S) return;
  const life = S.life * (1 + T.boost * 0.7), wMul = W2 * (1 + T.boost * 0.55);
  // Cinta: del punto más viejo vigente al más nuevo, con ancho y alfa crecientes
  let cnt = 0;
  for (let k = 0; k < T.n; k++) { const i = (T.head - 1 - k + N * 2) % N; if (T.t - T.ts[i] > life) break; cnt++; }
  if (cnt >= 2) {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let pass = 0; pass < 3; pass++) {
      for (let k = cnt - 1; k >= 1; k--) {
        const i = (T.head - 1 - k + N * 2) % N, j = (T.head - k + N * 2) % N;
        const f = 1 - (T.t - T.ts[j]) / life;   // 1 = recién puesto
        if (f <= 0) continue;
        const w = S.w * wMul * (0.25 + 0.75 * f);
        // Halo y núcleo en mezcla aditiva ('screen'): la estela brilla sobre el piso en vez de taparlo
        ctx.globalCompositeOperation = pass === 1 ? 'source-over' : 'screen';
        if (pass === 0) { ctx.globalAlpha = 0.45 * f; ctx.strokeStyle = S.glow; ctx.lineWidth = w * 1.6; }
        else if (pass === 1) { ctx.globalAlpha = 0.85 * f; ctx.strokeStyle = S.col[(S.rainbow ? k : (k >> 1)) % S.col.length]; ctx.lineWidth = w; }
        else { ctx.globalAlpha = 0.9 * f * f; ctx.strokeStyle = S.core; ctx.lineWidth = w * 0.3; }
        ctx.beginPath(); ctx.moveTo(T.xs[i], T.ys[i]); ctx.lineTo(T.xs[j], T.ys[j]); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Destello del Dash / reacciones
  if (T.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = T.flash * 0.8;
    ctx.strokeStyle = T.fc || S.glow; ctx.lineWidth = 6 * T.flash + 2;
    ctx.beginPath(); ctx.arc(T.fx, T.fy, 70 * (1 - T.flash) + 14, 0, TAU); ctx.stroke();
    ctx.globalAlpha = T.flash * 0.5; ctx.fillStyle = S.core;
    ctx.beginPath(); ctx.arc(T.fx, T.fy, 26 * T.flash, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // Partículas (aditivas)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const q of T.parts) {
    if (!q.on) continue;
    const f = q.life / q.max;
    ctx.globalAlpha = Math.min(1, f * 1.6);
    ctx.fillStyle = q.c;
    switch (S.part) {
      case 'star': case 'micro': sparklePath(ctx, q.x, q.y, q.size * (0.5 + 0.5 * Math.sin(Math.PI * f)), q.rot * 0.2); ctx.fill(); break;
      case 'shard': case 'obsidian': {
        const s = q.size * 1.2, c = Math.cos(q.rot) * s, sn = Math.sin(q.rot) * s;
        ctx.beginPath(); ctx.moveTo(q.x + c, q.y + sn); ctx.lineTo(q.x - sn * 0.5, q.y + c * 0.5); ctx.lineTo(q.x - c, q.y - sn); ctx.lineTo(q.x + sn * 0.5, q.y - c * 0.5); ctx.closePath(); ctx.fill();
        if (S.part === 'obsidian') { ctx.lineWidth = 1.5; ctx.strokeStyle = '#FFD23F'; ctx.stroke(); }
        break;
      }
      default:
        ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (0.4 + 0.6 * f), 0, TAU); ctx.fill();
        if (S.part === 'spark') { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * 0.35 * f, 0, TAU); ctx.fill(); }
    }
  }
  // Constelación (Galaxia Cósmica al derrotar): líneas finas entre las estrellas del estallido
  if (T.con > 0) {
    ctx.globalAlpha = Math.min(1, T.con * 1.4) * 0.8; ctx.strokeStyle = '#B9E6FF'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < T.cn; i++) { const a = T.cq[i], b = T.cq[(i + 1) % T.cn]; if (a.on && b.on) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } }
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = OUT;
}

// Reacciones de la Estela (main.js / player.js): cada estela premium responde a una acción.
//  dash → Fuego Solar suelta micro-chispas · kill → Galaxia Cósmica dibuja una constelación
//  parry → Cristal Neón destello prismático · absorb → Polvo Estelar (Ámbar) destellos dorados (+1% Rayo en player.js)
const REACT = { dash: 'solar_fire', kill: 'cosmic_galaxy', parry: 'neon_crystal', absorb: 'stardust' };
export const trailReacts = (id, ev) => REACT[ev] === id;
export function trailReact(T, id, ev, x, y) {
  if (!trailReacts(id, ev)) return false;
  const S = STYLE[id];
  if (ev === 'dash') {
    for (let i = 0; i < 10; i++) { const a = rand(0, TAU), s = rand(160, 320); const q = spawn(T, S, x, y, Math.cos(a) * s, Math.sin(a) * s, 0.6); if (q) { q.c = i & 1 ? '#FFFFFF' : '#FFD23F'; q.fl = 0; q.life = q.max = rand(0.18, 0.3); } }
  } else if (ev === 'kill') {
    T.cq = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rand(-0.3, 0.3), s = rand(70, 120); const q = spawn(T, S, x, y, Math.cos(a) * s, Math.sin(a) * s, 1.5); if (q) { q.fl = 0; q.c = '#FFFFFF'; q.life = q.max = 0.7; T.cq.push(q); } }
    T.cn = T.cq.length; T.con = 0.7;
  } else if (ev === 'parry') {
    T.flash = 1; T.fx = x; T.fy = y; T.fc = RAINBOW[(Math.random() * RAINBOW.length) | 0];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = 230; const q = spawn(T, S, x, y, Math.cos(a) * s, Math.sin(a) * s, 1.4); if (q) { q.c = RAINBOW[i % RAINBOW.length]; q.fl = 0; } }
  } else if (ev === 'absorb') {
    for (let i = 0; i < 9; i++) { const q = spawn(T, S, x, y, rand(-70, 70), rand(-90, 10), 1.2); if (q) { q.c = i % 3 ? '#FFD23F' : '#FFFFFF'; q.fl = rand(30, 50); } }
  }
  return true;
}
