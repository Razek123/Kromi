// Partículas caricatura (pool), números de daño flotantes y API de pintura.
import { save } from './storage.js';
import { Pool } from './utils/pool.js';
import { LIMITS, COLORS } from './config.js';
import { TAU, rand } from './utils/math.js';
import { paintSplat } from './world.js';
import { sparklePath, OUT } from './render/toon.js';

// kind: 0 = gota con contorno, 1 = destello (+), 2 = anillo de impacto, 3 = puff blanco,
//       4 = punto de luz suave sin contorno (halo + núcleo; partículas ambientales de los aspectos míticos)
//       5 = trazo de grafito/tinta orientado a su velocidad (líneas de boceto, líneas de velocidad de cómic)
//       6 = mota de papel (cuadradito crema con contorno #232136) · Fundadores (aspectFx.js)
const parts = new Pool(LIMITS.particles, () => ({
  x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#ffffff', drag: 4, grav: 0, kind: 0, rot: 0,
}));
const NO_OPTS = {};

export function emit(x, y, color, o = NO_OPTS) {
  const p = parts.take();   // tope 160: al llenarse recicla una partícula vieja
  if (!p) return null;
  p.x = x; p.y = y;
  p.vx = o.vx || 0; p.vy = o.vy || 0;
  p.life = p.max = o.life || 0.5;
  p.size = o.size || 3;
  p.color = color;
  p.drag = o.drag ?? 4;
  p.grav = o.grav || 0;
  p.kind = o.kind || 0;
  p.rot = Math.random() * TAU;
  return p;
}

export function burst(x, y, color, n = 12, speed = 180, o = NO_OPTS) {
  for (let i = 0; i < n; i++) {
    const p = parts.take();
    if (!p) return;
    const a = Math.random() * TAU, s = speed * rand(0.35, 1);
    p.x = x; p.y = y;
    p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - (o.up || 0);
    p.life = p.max = o.life ?? rand(0.35, 0.7);
    p.size = o.size ?? rand(2.5, 5);
    p.color = color;
    p.drag = o.drag ?? 4;
    p.grav = o.grav ?? 0;
    p.kind = o.kind || 0;
    p.rot = Math.random() * TAU;
  }
}

export const sparkles = (x, y, n = 4, speed = 160) => burst(x, y, '#ffffff', n, speed, { kind: 1, life: 0.45, size: 7 });

export function updateParticles(dt) {
  const it = parts.items;
  for (let i = parts.count - 1; i >= 0; i--) {
    const p = it[i];
    p.life -= dt;
    if (p.life <= 0) { parts.kill(i); continue; }
    const k = Math.exp(-p.drag * dt);
    p.vx *= k;
    p.vy = p.vy * k + p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.rot += dt * 4;
  }
  updateNumbers(dt);
}

export function drawParticles(ctx) {
  const it = parts.items;
  ctx.lineJoin = 'round';
  for (let i = 0; i < parts.count; i++) {
    const p = it[i];
    const f = p.life / p.max;
    if (p.kind === 1) {
      const s = p.size * Math.sin(Math.PI * Math.min(1, f * 1.2));
      sparklePath(ctx, p.x, p.y, s, p.rot * 0.3);
      ctx.fillStyle = p.color; ctx.fill();
    } else if (p.kind === 2) {
      ctx.globalAlpha = f;
      ctx.lineWidth = 5 * f + 1; ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - f * f) + 6, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (p.kind === 3) {
      ctx.globalAlpha = f * 0.8; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - f), 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (p.kind === 4) {
      const a = Math.sin(Math.PI * Math.min(1, f * 1.15));
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a * 0.3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 2, 0, TAU); ctx.fill();
      ctx.globalAlpha = a * 0.95;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.7, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (p.kind === 5) {
      const sp = Math.hypot(p.vx, p.vy), a = sp > 4 ? Math.atan2(p.vy, p.vx) : p.rot;
      const L = p.size * (0.55 + 0.45 * f), cx = Math.cos(a) * L, cy = Math.sin(a) * L;
      ctx.globalAlpha = Math.min(1, f * 1.6);
      ctx.lineCap = 'round'; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(2.2, p.size * 0.26);
      ctx.beginPath(); ctx.moveTo(p.x - cx, p.y - cy); ctx.lineTo(p.x + cx, p.y + cy); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (p.kind === 6) {
      const s = p.size * (0.5 + 0.5 * f);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    } else {
      const r = p.size * (0.4 + 0.6 * f);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      if (r > 2) { ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke(); }
    }
  }
}

// ---------- Números de daño ----------
const nums = new Pool(LIMITS.numbers, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, text: '', color: '#ffffff', size: 22 }));

export function damageNumber(x, y, value, color = '#ffffff', big = false) {
  let n = nums.get();
  if (!n) {   // tope 28: reemplaza el número más viejo (el de menos vida restante)
    const it = nums.items;
    n = it[0];
    for (let i = 1; i < nums.count; i++) if (it[i].life < n.life) n = it[i];
  }
  n.x = x + rand(-8, 8); n.y = y;
  n.vx = rand(-30, 30); n.vy = -150;
  n.life = n.max = 0.8;
  n.text = '-' + Math.max(1, Math.round(value));
  n.color = color;
  n.size = big ? 28 : 22;
}

function updateNumbers(dt) {
  const it = nums.items;
  for (let i = nums.count - 1; i >= 0; i--) {
    const n = it[i];
    n.life -= dt;
    if (n.life <= 0) { nums.kill(i); continue; }
    n.vy += 260 * dt;
    n.x += n.vx * dt; n.y += n.vy * dt;
  }
}

export function drawNumbers(ctx) {
  const it = nums.items;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < nums.count; i++) {
    const n = it[i];
    const f = n.life / n.max;
    const pop = 1 + 0.6 * Math.max(0, (f - 0.8) / 0.2);
    ctx.globalAlpha = Math.min(1, f / 0.3);
    ctx.font = `900 ${Math.round(n.size * pop)}px system-ui, -apple-system, sans-serif`;
    ctx.lineWidth = 6; ctx.strokeStyle = OUT;
    ctx.strokeText(n.text, n.x, n.y);
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

// ---------- Pintura (se hornea en el mapa) ----------
export const splash = (x, y, r, color) => paintSplat(x, y, r, color, 0);
export const stamp = (x, y, r, color) => paintSplat(x, y, r, color, 1);

// ---------- Háptica ----------
export function haptic(pattern) {
  if (!save.vibration) return;
  try { navigator.vibrate?.(pattern); } catch { /* no soportado (iOS) */ }
}

export { COLORS };

// Al cambiar de mapa: fuera partículas y números (sus coordenadas pertenecen al mapa anterior).
export function clearFx() { parts.clear(); nums.clear(); }

// Hit-stop: micro-pausa de impacto. La simulación se congela unos ms (el dibujo sigue).
// minGap evita que golpes seguidos (rayo sobre el jefe) traben el juego.
export const clock = { stop: 0 };
let lastStop = 0;
export function hitStop(s, minGap = 0) {
  const now = performance.now();
  if (minGap && now - lastStop < minGap * 1000) return;
  lastStop = now;
  clock.stop = Math.max(clock.stop, s);
}
