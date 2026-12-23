// Charcos de Tinta Oscura (Guerra de Pintura en el Suelo).
//  - Los Brutos van goteando tinta al caminar; las bolas de tinta del Manchador y del Tintero Mayor
//    dejan charco donde caen. En Aventura salen con menos frecuencia.
//  - Pisar un charco ralentiza a Kromi (−25%). Disparar encima lo limpia al instante y da +2% de Arcoíris.
// Array fijo: sin asignaciones durante el combate.
import { COLORS, OUTLINE_W } from './config.js';
import { TAU, rand } from './utils/math.js';
import { enemies } from './enemies.js';
import { burst, sparkles } from './fx.js';
import { OUT } from './render/toon.js';

const MAX = 14;
export const INK_SLOW = 0.75;
// Parche de Balance: vida limitada de los charcos (enemigos 6,5 s · jefes 8,5 s). Los últimos 1,2 s se
// desvanecen (opacidad y escala) y los últimos 0,4 s ya no frenan ni drenan; luego vuelven al pool.
export const INK_LIFE = { foe: 6.5, boss: 8.5, fade: 1.2, safe: 0.4 };
const pools = Array.from({ length: MAX }, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, seed: 0, drain: false }));
let rate = 1;              // 1 = arena; Aventura menos
let onClean = null;        // player.js: +2% de carga Arcoíris
export function setInkRate(k) { rate = k; }
export function setInkCleanHook(fn) { onClean = fn; }

// drain: Tinta Drenante de la Fortaleza (Mundo 3): negro-violeta, frena más y vacía el Medidor Prisma
export function dropInk(x, y, r = rand(34, 46), life = INK_LIFE.foe, drain = false) {
  let s = null, oldest = pools[0];
  for (const p of pools) {
    if (!p.on) { s = p; break; }
    if (p.t / p.life > oldest.t / oldest.life) oldest = p;
    // Se funde con un charco vecino en vez de amontonarse
    if (Math.abs(p.x - x) < p.r * 0.6 && Math.abs(p.y - y) < p.r * 0.4) { p.t = Math.min(p.t, 0.4); p.r = Math.min(84, p.r + 4); p.drain = p.drain || drain; return p; }
  }
  s = s || oldest;
  Object.assign(s, { on: true, x, y, r, t: 0, life, seed: rand(0, TAU), drain });
  return s;
}

// Bola de tinta que revienta en el piso (Manchador, Tintero)
export function inkLanded(x, y) {
  if (Math.random() < 0.55 * rate) dropInk(x, y + 8, rand(30, 40));
}

// Charco que aún hace efecto (formado y fuera de sus últimos 0,4 s)
const active = (p) => p.on && p.t > 0.25 && p.life - p.t > INK_LIFE.safe;
const inside = (p, x, y, pad = 0) => {
  const dx = (x - p.x) / (p.r + pad), dy = (y - p.y) / (p.r * 0.5 + pad);
  return dx * dx + dy * dy < 1;
};

// ¿Kromi está pisando tinta? (x, y = sus pies)
export function inkAt(x, y) {
  for (const p of pools) if (active(p) && inside(p, x, y)) return true;
  return false;
}
// ¿Pisa Tinta Drenante? (Fortaleza de Obsidiana)
export function drainInkAt(x, y) {
  for (const p of pools) if (active(p) && p.drain && inside(p, x, y)) return true;
  return false;
}

// Un disparo o explosión pasa por encima: limpia los charcos que toca
export function cleanInkAt(x, y, r) {
  let n = 0;
  for (const p of pools) {
    if (!p.on || !inside(p, x, y, r)) continue;
    p.on = false; n++;
    burst(p.x, p.y, '#ffffff', 6, 160, { kind: 3, size: 8, life: 0.35 });
    burst(p.x, p.y, COLORS.mint, 6, 200, { size: 4, life: 0.4 });
    sparkles(p.x, p.y, 3, 180);
  }
  if (n) onClean?.(n);
  return n;
}

// Aspiradora de Tinta del Tintero Mayor: arrastra los charcos hacia (x, y); devuelve cuántos se tragó
export function suckInk(x, y, dt, speed, R) {
  let n = 0;
  for (const p of pools) {
    if (!p.on) continue;
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d > R) continue;
    if (d < 46) { p.on = false; n++; burst(x, y, COLORS.ink, 8, 160, { size: 4, life: 0.35 }); continue; }
    const st = Math.min(d, speed * dt);
    p.x += (dx / d) * st; p.y += (dy / d) * st;
    p.r = Math.max(16, p.r - 5 * dt);
    if (Math.random() < 0.3) burst(p.x, p.y, '#9B5DE5', 1, 60, { size: 3, life: 0.3 });
  }
  return n;
}

export function clearInkPools() { for (const p of pools) p.on = false; }

export function updateInkPools(dt) {
  for (const p of pools) if (p.on && (p.t += dt) >= p.life) p.on = false;
  // Los Brutos gotean tinta mientras persiguen
  for (const e of enemies) {
    if (!e.alive || e.type !== 'bruto' || !e.aggro || e.stun > 0) { continue; }
    e.inkT = (e.inkT ?? rand(1, 3)) - dt * rate;
    if (e.inkT <= 0) { e.inkT = e.king ? rand(1.4, 2) : rand(2.6, 3.8); dropInk(e.x, e.y + e.r * 0.7, e.king ? rand(48, 58) : rand(34, 44)); }
  }
}

export function drawInkPools(ctx, time) {
  for (const p of pools) {
    if (!p.on) continue;
    const grow = Math.min(1, p.t * 4), fade = Math.min(1, (p.life - p.t) / INK_LIFE.fade), a = fade;
    const r = p.r * (0.4 + 0.6 * grow) * (0.55 + 0.45 * fade), wob = 1 + 0.05 * Math.sin(time * 4 + p.seed);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * wob, r * 0.5 / wob, 0, 0, TAU);
    const dark = p.drain ? '#120E1E' : COLORS.inkDark;
    ctx.fillStyle = dark; ctx.fill();
    ctx.lineWidth = OUTLINE_W * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    // Gotitas satélite
    for (let i = 0; i < 3; i++) {
      const ang = p.seed + i * 2.1, d = r * 1.12;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d * 0.5, r * 0.1, 0, TAU);
      ctx.fillStyle = dark; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    }
    if (p.drain) {   // remolino violeta que "chupa" el color
      ctx.strokeStyle = '#6B3FA8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.55, r * 0.22, 0, time * 3 + p.seed, time * 3 + p.seed + 4.2); ctx.stroke();
    }
    ctx.fillStyle = p.drain ? '#2B1F45' : '#5B3F86';
    ctx.beginPath(); ctx.ellipse(p.x + r * 0.1, p.y + r * 0.05, r * 0.62, r * 0.26, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9B5DE5';
    ctx.beginPath(); ctx.ellipse(p.x - r * 0.35, p.y - r * 0.15, r * 0.24, r * 0.07, -0.15, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
}
