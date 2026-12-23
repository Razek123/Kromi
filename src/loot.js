// Monedas de Esencia Cromática (item_essence.webp): saltan, rebotan, se imantan a Kromi y se cuentan.
import { LIMITS, TUNING, COLORS } from './config.js';
import { Pool } from './utils/pool.js';
import { TAU, rand, clamp } from './utils/math.js';
import { sprites } from './assets.js';
import { area } from './world.js';
import { burst, sparkles, haptic } from './fx.js';
import { OUT, floorShadow, sparklePath } from './render/toon.js';

const BASE_SIZE = 24;
const pool = new Pool(LIMITS.coins, () => ({
  kind: 'coin', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, delay: 0, sortY: 0, magnet: false, v: 1,
}));
export const coins = pool;

// Suelta n monedas en (x, y). rain: caen desde lo alto (lluvia de victoria). value: Esencia por moneda.
export function dropCoins(x, y, n, rain = false, value = 1) {
  // Más de LIMITS.coinMerge en el piso: lo que falta se funde en UN orbe de mayor valor (nunca se pierde Esencia)
  if (pool.count + n > LIMITS.coinMerge) {
    const free = Math.max(0, LIMITS.coinMerge - pool.count);
    if (free < n) {
      const keep = Math.max(1, free), each = Math.floor((n * value) / keep), rest = n * value - each * keep;
      if (free === 0 && pool.count >= LIMITS.coinMerge) { pool.items[pool.count - 1].v += n * value; return; }
      dropCoins(x, y, keep, rain, each);
      if (rest && pool.count) pool.items[pool.count - 1].v += rest;
      return;
    }
  }
  for (let i = 0; i < n; i++) {
    const c = pool.get();
    if (!c) {   // pool lleno: el valor que falta se suma a una moneda ya en juego (nunca se pierde Esencia)
      if (pool.count) pool.items[pool.count - 1].v += value * (n - i);
      return;
    }
    const a = rand(0, TAU), s = rain ? rand(30, 260) : rand(60, 150);
    c.x = x + (rain ? Math.cos(a) * rand(0, 60) : 0); c.y = y + (rain ? Math.sin(a) * rand(0, 40) : 0);
    c.vx = Math.cos(a) * s; c.vy = Math.sin(a) * s * 0.7;
    c.z = rain ? rand(180, 420) : 6; c.vz = rain ? rand(-60, 60) : rand(220, 320);
    c.t = rand(0, 10); c.delay = rain ? rand(0.7, 1.1) : 0.35; c.magnet = false; c.v = value;
  }
}

export function clearCoins() { pool.clear(); }
// Esencia que queda en el piso (al salir de una arena se cuenta igual)
export function coinsValue() { let n = 0; for (let i = 0; i < pool.count; i++) n += pool.items[i].v; return n; }

// onCollect(n) se llama al recoger cada moneda. allMagnet: todas vuelan hacia Kromi (fin de calabozo).
export function updateCoins(dt, pl, onCollect, allMagnet = false) {
  const it = pool.items, M = area.wall + 20;
  for (let i = pool.count - 1; i >= 0; i--) {
    const c = it[i];
    c.t += dt;
    c.delay -= dt;
    // Caída con rebote (z = altura sobre el piso)
    c.vz -= 900 * dt;
    c.z += c.vz * dt;
    if (c.z <= 0) { c.z = 0; c.vz = Math.abs(c.vz) > 60 ? -c.vz * 0.45 : 0; c.vx *= 0.6; c.vy *= 0.6; }
    const dx = pl.x - c.x, dy = pl.y - c.y, d = Math.hypot(dx, dy) || 1;
    if (!pl.dead && c.delay <= 0 && (allMagnet || d < TUNING.coinMagnetR * pl.magnetMul)) c.magnet = true;
    if (c.magnet && !pl.dead) {
      const acc = 900 + 2400 * Math.max(0, 1 - d / 300);
      c.vx += (dx / d) * acc * dt; c.vy += (dy / d) * acc * dt;
      c.vx *= Math.exp(-3 * dt); c.vy *= Math.exp(-3 * dt);
      c.z = Math.max(0, c.z - 200 * dt);
    } else if (c.z === 0) { c.vx *= Math.exp(-6 * dt); c.vy *= Math.exp(-6 * dt); }
    c.x = clamp(c.x + c.vx * dt, M, area.w - M);
    c.y = clamp(c.y + c.vy * dt, M, area.h - M);
    c.sortY = c.y;
    if (c.magnet && d < pl.r + 6) {
      burst(c.x, c.y - c.z - 8, COLORS.gold, 4, 120, { size: 3.5, life: 0.3 });
      if (Math.random() < 0.5) sparkles(c.x, c.y - 10, 1, 90);
      haptic(4);
      onCollect(c.v);
      pool.kill(i);
    }
  }
}

export function drawCoinShadow(ctx, c) {
  const k = 1 / (1 + c.z / 120);
  floorShadow(ctx, c.x, c.y, 9 * k, 3.5 * k);
}

export function drawCoin(ctx, c) {
  // Orbe fusionado (≥ 10 de valor): se dibuja más grande para que se note que vale más
  const SIZE = c.v >= 10 ? BASE_SIZE * Math.min(1.7, 1 + Math.log10(c.v) * 0.35) : BASE_SIZE;
  const flip = Math.cos(c.t * 6);            // giro de moneda
  const y = c.y - c.z - SIZE * 0.5 - 2 + Math.sin(c.t * 4) * 1.5 * (c.z === 0 ? 1 : 0);
  const s = sprites.essence;
  ctx.save();
  ctx.translate(c.x, y);
  ctx.scale(Math.max(0.15, Math.abs(flip)), 1);
  if (s) ctx.drawImage(s.cv, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
  else {
    ctx.beginPath(); ctx.arc(0, 0, SIZE / 2 - 1, 0, TAU);
    ctx.fillStyle = COLORS.gold; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#FF9F43'; ctx.beginPath(); ctx.arc(0, 1, SIZE * 0.26, 0, TAU); ctx.fill();
  }
  ctx.restore();
  if (Math.sin(c.t * 3 + c.x) > 0.93) { sparklePath(ctx, c.x + 8, y - 8, 5); ctx.fillStyle = '#ffffff'; ctx.fill(); }
}
