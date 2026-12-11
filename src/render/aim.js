// Línea guía de puntería (estilo twin-stick): puntos sobre el suelo desde Kromi hacia donde apunta
// el stick derecho (o el mouse), con el color y el alcance del disparo actual. Sin asignaciones por frame.
import { PIGMENT_KEYS, COLORS } from '../config.js';
import { SHOT } from '../projectiles.js';
import { TAU } from '../utils/math.js';
import { OUT } from './toon.js';

// Disparo que saldría ahora (mismo criterio que player.shoot)
function shotType(p) {
  let t = p.current;
  if (t && p.stomach[t] < SHOT[t].cost) t = PIGMENT_KEYS.find((k) => p.stomach[k] >= SHOT[k].cost) || null;
  return t || 'mint';
}

export function drawAimGuide(ctx, p, time, beamOn) {
  if (!(p.aimManual || p.aimHold) || p.dead) return;
  const S = SHOT[shotType(p)];
  const len = beamOn ? 420 : Math.min(520, S.speed * S.life);
  const ox = p.x + p.aimX * p.r * 1.1, oy = p.y + p.r * 0.45 + p.aimY * p.r * 1.1;
  const color = beamOn ? '#FFFFFF' : S.color;
  const gap = 24, off = (time * 70) % gap;     // los puntos "corren" hacia afuera
  ctx.save();
  ctx.lineWidth = 2.5; ctx.strokeStyle = OUT;
  for (let d = off; d < len; d += gap) {
    const k = d / len, r = 6.5 - k * 2.5;
    ctx.globalAlpha = 0.85 * (1 - k * 0.65);
    const x = ox + p.aimX * d, y = oy + p.aimY * d;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  }
  // Remate: anillo de mira al final del alcance
  const ex = ox + p.aimX * len, ey = oy + p.aimY * len;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 5; ctx.strokeStyle = OUT;
  ctx.beginPath(); ctx.ellipse(ex, ey, 17, 11, 0, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.strokeStyle = color === '#FFFFFF' ? COLORS.gold : color;
  ctx.beginPath(); ctx.ellipse(ex, ey, 17, 11, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
